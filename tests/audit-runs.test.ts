import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  analyzeAndRankRuns,
  compareEffectiveCost,
  computeGroupSampleStats,
  filterRunsByCategory,
  computeLensFrontier,
  computePairedValueBars,
  computeStageBottleneckMatrix,
  discoverAblationPresets,
  getEffectiveCostSortKey,
  getRunLensCost,
  isZeroCostPromoRun,
  type PricingLens,
  type RunRecordData,
} from '../src/utils/telemetry.ts';
import { buildFrontierPlotModel } from '../src/utils/frontier-chart.ts';
import { computeCostEconometrics } from '../src/data/pricing.ts';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import {
  MAX_COMMIT_LOG_ENTRIES,
  buildRunRecordFromEvents,
  enrichRunRecord,
  parseRawTranscriptJsonl,
  readGitCommitsFromRepo,
  resolveIngestTargetFromArgs,
} from '../scripts/ingest-run.ts';
import {
  BENCHMARKS,
  BENCHMARK_AGENTS_MD,
  BENCHMARK_CATEGORIES,
  BENCHMARK_CATEGORY_IDS,
  BENCHMARK_PLAN,
  BENCHMARK_PROMPT,
  BENCHMARK_README_CONTRACT,
  BENCHMARK_STAGES,
} from '../src/data/benchmark.ts';

const RUNS_DIR = path.resolve(process.cwd(), 'src/content/runs');

function loadAllRunRecords(): Array<{ id: string; file: string; data: RunRecordData }> {
  const files = fs
    .readdirSync(RUNS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();
  return files.map((file) => {
    const raw = fs.readFileSync(path.join(RUNS_DIR, file), 'utf8');
    return {
      id: file.replace(/\.json$/, ''),
      file,
      data: JSON.parse(raw) as RunRecordData,
    };
  });
}

test('All benchmark run JSONs satisfy token, slice, step-range, and cost conservation laws', async (t) => {
  const runs = loadAllRunRecords();
  assert.ok(runs.length >= 12, `Expected at least 12 runs, found ${runs.length}`);

  for (const run of runs) {
    await t.test(`Run conservation audit: ${run.id}`, () => {
      const { data } = run;

      // 1. Exact numeric tokenCounts must exist and satisfy uncached + cached + output === total
      assert.ok(data.tokenCounts, `${run.id}: missing tokenCounts`);
      const tc = data.tokenCounts!;
      assert.equal(
        tc.uncachedInput + tc.cachedInput + tc.output,
        tc.total,
        `${run.id}: uncachedInput (${tc.uncachedInput}) + cachedInput (${tc.cachedInput}) + output (${tc.output}) !== total (${tc.total})`
      );

      // 2. Cache hit rate must equal cachedInput / (uncachedInput + cachedInput) within 0.05%
      const promptTotal = tc.uncachedInput + tc.cachedInput;
      const expectedCacheHitPct = (tc.cachedInput / promptTotal) * 100;
      assert.ok(
        Math.abs(expectedCacheHitPct - tc.cacheHitRatePct) <= 0.05,
        `${run.id}: cacheHitRatePct ${tc.cacheHitRatePct} diverges from computed ${expectedCacheHitPct.toFixed(2)}`
      );

      // 3. Verification holdout summary must match planCompletion S1..S7 and track agentPlanCompletion divergences
      assert.ok(data.verification, `${run.id}: missing verification block`);
      const sKeys = Object.keys(data.planCompletion);
      const passedCount = Object.values(data.planCompletion).filter(Boolean).length;
      assert.equal(data.verification!.holdoutPassed, passedCount);
      assert.equal(data.verification!.holdoutTotal, sKeys.length);
      if (data.agentPlanCompletion) {
        const claimedCount = Object.values(data.agentPlanCompletion).filter(Boolean).length;
        assert.equal(data.verification!.agentClaimedPassed, claimedCount);
        const expectedUnverified = sKeys.filter(
          (k) => Boolean(data.agentPlanCompletion?.[k]) && !data.planCompletion[k]
        );
        assert.deepEqual(data.verification!.unverifiedSlices ?? [], expectedUnverified);
      }
      if (data.commitLog && data.commits !== undefined) {
        const nonInitCommits = data.commitLog.filter(
          (c, idx, arr) => !(idx === arr.length - 1 && /^init$/i.test(c.message.trim()))
        ).length;
        if (data.commitLog.length < MAX_COMMIT_LOG_ENTRIES) {
          assert.equal(
            data.commits,
            nonInitCommits,
            `${run.id}: commits (${data.commits}) !== non-init commitLog count (${nonInitCommits})`
          );
        } else {
          assert.ok(
            data.commits >= nonInitCommits,
            `${run.id}: commits (${data.commits}) < truncated non-init commitLog count (${nonInitCommits})`
          );
        }
      }

      // 4. Pricing catalog consistency: billedCostUsd from pricing catalog matches recorded costUsd within $0.02
      const econ = computeCostEconometrics(tc, data.model, data.costUsd, data.timestamp, data.provider);
      assert.ok(econ.profile, `${run.id}: model "${data.model}" missing from pricing catalog`);
      assert.ok(
        Math.abs(econ.billedCostUsd - data.costUsd) <= 0.02,
        `${run.id}: catalog billedCostUsd ($${econ.billedCostUsd}) diverges from recorded costUsd ($${data.costUsd})`
      );

      // 5. Slice breakdown conservation: LLM calls, contiguous step ranges, and slice cost sum
      if (data.sliceBreakdown && data.sliceBreakdown.length > 0) {
        const sliceCallsSum = data.sliceBreakdown.reduce((sum, s) => sum + s.llmCalls, 0);
        if (data.calls?.llmCalls !== undefined) {
          assert.equal(
            sliceCallsSum,
            data.calls.llmCalls,
            `${run.id}: slice llmCalls sum (${sliceCallsSum}) !== calls.llmCalls (${data.calls.llmCalls})`
          );
        }

        const sliceCostSum = data.sliceBreakdown.reduce((sum, s) => sum + s.costUsd, 0);
        assert.ok(
          Math.abs(sliceCostSum - data.costUsd) <= 0.03,
          `${run.id}: slice costUsd sum ($${sliceCostSum.toFixed(2)}) diverges from recorded costUsd ($${data.costUsd.toFixed(2)})`
        );

        // Verify stepRange contiguity [1..N]
        let expectedNextStart = 1;
        for (const slice of data.sliceBreakdown) {
          const match = slice.stepRange.trim().match(/^(\d+)\s*[–-]\s*(\d+)$/);
          assert.ok(match, `${run.id}: invalid stepRange format "${slice.stepRange}"`);
          const start = Number(match[1]);
          const end = Number(match[2]);
          assert.ok(end >= start, `${run.id}: stepRange end (${end}) < start (${start})`);
          assert.equal(
            start,
            expectedNextStart,
            `${run.id}: stepRange "${slice.stepRange}" starts at ${start}, expected ${expectedNextStart} (gap or overlap)`
          );
          expectedNextStart = end + 1;
        }
      }
    });
  }
});

test('Pareto frontier, stage bottleneck matrix, and ablation presets compute deterministically', () => {
  const rawRuns = loadAllRunRecords();
  const publishedRuns = rawRuns.filter((r) => r.data.published !== false);
  const analyzed = analyzeAndRankRuns(publishedRuns);
  const byId = new Map(analyzed.map((r) => [r.id, r]));

  const frontier = analyzed.filter((r) => r.isParetoFrontier);
  assert.ok(frontier.length >= 2, 'Expected at least 2 runs on the 7/7 Pareto frontier');

  // Every frontier run must be a 7/7 full pass and non-dominated by any other 7/7 run
  for (const fRun of frontier) {
    assert.equal(fRun.plan.ratio, 1, `Frontier run ${fRun.id} must be 7/7 full pass`);
    assert.equal(fRun.dominatedBy.length, 0);
  }

  // omp tinsel-alpha ($0.00, 41m) and omp muse-ember-1.1 ($0.06, 13m) must both be on the frontier
  const frontierIds = new Set(frontier.map((r) => r.id));
  assert.ok(
    frontierIds.has('omp-tinsel-alpha-high-20261205-0955'),
    'Lowest cost 7/7 run (omp tinsel-alpha: $0.00, 41m) must be on the Pareto frontier'
  );
  assert.ok(
    frontierIds.has('omp-muse-ember-1-1-high-20261218-1334'),
    'Fastest 7/7 run (omp muse-ember-1.1: $0.06, 13m) must be on the Pareto frontier'
  );

  const matrix = computeStageBottleneckMatrix(analyzed);
  assert.equal(matrix.length, 7);
  assert.deepEqual(
    matrix.map((m) => m.stageId),
    ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7']
  );

  const ablations = discoverAblationPresets(analyzed);
  assert.ok(ablations.length >= 8, `Expected at least 8 published ablation presets, found ${ablations.length}`);

  for (const preset of ablations) {
    assert.ok(byId.has(preset.runAId), `Preset ${preset.id} references missing/unpublished runAId ${preset.runAId}`);
    assert.ok(byId.has(preset.runBId), `Preset ${preset.id} references missing/unpublished runBId ${preset.runBId}`);
  }

  // Both muse-spark-1.3-contributor runs are unpublished, so the harness
  // ablation preset derived from them must not appear among published presets.
  const musePreset = ablations.find((p) => p.id === 'harness-muse-spark-1-3-contrib');
  assert.equal(musePreset, undefined, 'harness-muse-spark-1-3-contrib preset must be absent while its runs are unpublished');

  const paretoPreset = ablations.find((p) => p.id === 'pareto-cost-vs-speed');
  assert.ok(paretoPreset, 'Missing pareto-cost-vs-speed preset');
  assert.ok(
    frontierIds.has(paretoPreset.runAId) && frontierIds.has(paretoPreset.runBId),
    `pareto-cost-vs-speed runs (${paretoPreset.runAId}, ${paretoPreset.runBId}) must both lie on the Pareto frontier`
  );
});

test('Default ranking prioritizes completion, then time, with tests and cost breaking ties', () => {
  const makeRun = (
    id: string,
    completed: number,
    durationMinutes: number,
    costUsd: number,
    passed: number
  ): { id: string; data: RunRecordData } => ({
    id,
    data: {
      timestamp: '2026-11-12T00:00:00Z',
      codingHarness: 'Pi',
      model: 'gpt-6-sol',
      provider: 'OpenAI',
      durationMinutes,
      costUsd,
      tests: { passed, total: 10 },
      planCompletion: Object.fromEntries(
        Array.from({ length: 7 }, (_, index) => [`S${index + 1}`, index < completed])
      ),
    },
  });
  const ranked = analyzeAndRankRuns([
    makeRun('fast-four-stages', 4, 0.5, 0, 10),
    makeRun('slow-complete', 7, 100, 0, 10),
    makeRun('equal-time-costly', 7, 40, 5, 5),
    makeRun('fast-six-stages', 6, 1, 0, 10),
    makeRun('equal-time-cheap', 7, 40, 1, 5),
    makeRun('fast-complete', 7, 25, 5, 5),
    makeRun('equal-time-strong-tests', 7, 40, 5, 10),
  ]);

  assert.deepEqual(ranked.map((run) => run.id), [
    'fast-complete',
    'equal-time-strong-tests',
    'equal-time-cheap',
    'equal-time-costly',
    'slow-complete',
    'fast-six-stages',
    'fast-four-stages',
  ]);
});

test('Raw JSONL transcript ingestion parses turns and builds a valid RunRecordData entry', () => {
  const sampleJsonl = [
    JSON.stringify({
      step_index: 1,
      type: 'PLANNER_RESPONSE',
      usage: {
        uncached_input_tokens: 10000,
        cache_read_input_tokens: 0,
        output_tokens: 500,
        thinking_tokens: 200,
      },
    }),
    JSON.stringify({
      step_index: 2,
      type: 'TOOL_RESULT',
      tool_name: 'run_command',
      status: 'DONE',
    }),
    JSON.stringify({
      step_index: 3,
      type: 'PLANNER_RESPONSE',
      usage: {
        uncached_input_tokens: 2000,
        cache_read_input_tokens: 10000,
        output_tokens: 300,
        thinking_tokens: 100,
      },
    }),
  ].join('\n');

  const events = parseRawTranscriptJsonl(sampleJsonl);
  assert.equal(events.length, 3);

  const record = buildRunRecordFromEvents({
    events,
    codingHarness: 'Antigravity CLI',
    model: 'gemini-3.8-flash-high',
    effort: 'High',
    provider: 'Gemini',
    timestamp: '2026-10-26T10:00:00Z',
    durationMinutes: 12,
    planCompletion: {
      S1: true,
      S2: true,
      S3: false,
      S4: false,
      S5: false,
      S6: false,
      S7: false,
    },
  });

  assert.equal(record.tokenCounts?.uncachedInput, 12000);
  assert.equal(record.tokenCounts?.cachedInput, 10000);
  assert.equal(record.tokenCounts?.output, 800);
  assert.equal(record.tokenCounts?.thinking, 300);
  assert.equal(record.tokenCounts?.total, 22800);
  assert.equal(record.calls?.llmCalls, 2);
  assert.equal(record.calls?.toolCalls?.total, 1);
  assert.equal(record.verification?.holdoutPassed, 2);
  assert.equal(record.verification?.holdoutVerdict, 'partial-pass');
});

test('DeepSeek Harness session.v4.jsonl ingestion and Off-Peak vs Peak pricing resolve accurately', () => {
  const dshJsonl = [
    JSON.stringify({ type: 'session', version: 4, id: 'session-test', createdAt: 1795129703038 }),
    JSON.stringify({
      type: 'assistant/message',
      seq: 19,
      data: {
        turn: 1,
        step: 1,
        message: { role: 'assistant', content: [] },
        usage: {
          inputTokens: 6648,
          outputTokens: 103,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          totalTokens: 6751,
        },
      },
    }),
    JSON.stringify({
      type: 'tool/call',
      seq: 20,
      data: { turn: 1, step: 1, callId: 'c1', name: 'bash', arguments: '{}' },
    }),
    JSON.stringify({
      type: 'tool/result',
      seq: 23,
      data: { turn: 1, step: 1, message: { role: 'tool', toolCallId: 'c1', isError: false } },
    }),
    JSON.stringify({
      type: 'tool/call',
      seq: 24,
      data: { turn: 1, step: 1, callId: 'c2', name: 'bash', arguments: '{}' },
    }),
    JSON.stringify({
      type: 'tool/result',
      seq: 25,
      data: { turn: 1, step: 1, message: { role: 'tool', toolCallId: 'c2', isError: true } },
    }),
    JSON.stringify({
      type: 'assistant/message',
      seq: 30,
      data: {
        turn: 1,
        step: 2,
        message: { role: 'assistant', content: [] },
        usage: {
          inputTokens: 941,
          outputTokens: 100,
          cacheReadTokens: 6656,
          cacheWriteTokens: 0,
          totalTokens: 7697,
        },
      },
    }),
  ].join('\n');

  const events = parseRawTranscriptJsonl(dshJsonl);
  const offPeakRecord = buildRunRecordFromEvents({
    events,
    codingHarness: 'DeepSeek Harness',
    model: 'deepseek-flash',
    effort: 'High',
    provider: 'DeepSeek',
    timestamp: '2026-11-20T06:08:23+07:00', // Thu 23:08 UTC -> Off-Peak
    durationMinutes: 31,
    planCompletion: { S1: true, S2: true, S3: false, S4: true, S5: true, S6: false, S7: true },
  });
  assert.equal(offPeakRecord.tokenCounts?.uncachedInput, 7589);
  assert.equal(offPeakRecord.tokenCounts?.cachedInput, 6656);
  assert.equal(offPeakRecord.tokenCounts?.output, 203);
  assert.equal(offPeakRecord.tokenCounts?.total, 14448);
  assert.equal(offPeakRecord.calls?.llmCalls, 2);
  assert.equal(offPeakRecord.calls?.toolCalls?.total, 2);
  assert.equal(offPeakRecord.calls?.toolCalls?.done, 1);
  assert.equal(offPeakRecord.calls?.toolCalls?.error, 1);

  // Also verify projected *.events.jsonl tool_call/tool_result error correlation + step_end usage
  const dshEventsJsonl = [
    JSON.stringify({ type: 'tool_call', callId: 'e1', tool: 'bash', input: {} }),
    JSON.stringify({ type: 'tool_result', callId: 'e1', status: 'error', result: 'boom' }),
    JSON.stringify({
      type: 'status',
      phase: 'step_end',
      turn: 1,
      step: 1,
      usage: { inputTokens: 1000, cacheReadTokens: 2000, outputTokens: 100, totalTokens: 3100 },
    }),
  ].join('\n');
  const projRecord = buildRunRecordFromEvents({
    events: parseRawTranscriptJsonl(dshEventsJsonl),
    codingHarness: 'DeepSeek Harness',
    model: 'deepseek-flash',
    effort: 'High',
    provider: 'DeepSeek',
    timestamp: '2026-11-20T06:08:23+07:00',
    durationMinutes: 1,
    planCompletion: { S1: true, S2: false, S3: false, S4: false, S5: false, S6: false, S7: false },
  });
  assert.equal(projRecord.tokenCounts?.total, 3100);
  assert.equal(projRecord.calls?.toolCalls?.total, 1);
  assert.equal(projRecord.calls?.toolCalls?.error, 1);
  const bag = {
    uncachedInput: 67508,
    cachedInput: 13144832,
    output: 151208,
    total: 13363548,
  };
  const offPeakEcon = computeCostEconometrics(bag, 'deepseek-flash', 0.14, '2026-11-20T06:08:23+07:00');
  const peakEcon = computeCostEconometrics(bag, 'deepseek-flash', 0.28, '2026-11-06T08:18:37+07:00');
  assert.equal(Number(offPeakEcon.billedCostUsd.toFixed(2)), 0.14);
  assert.equal(Number(peakEcon.billedCostUsd.toFixed(2)), 0.28);
});

test('buildRunRecordFromEvents rejects uncataloged models without explicit costUsd and accepts explicit costUsd override', () => {
  const events = parseRawTranscriptJsonl(
    JSON.stringify({
      step_index: 1,
      type: 'PLANNER_RESPONSE',
      usage: {
        uncached_input_tokens: 5000,
        cache_read_input_tokens: 0,
        output_tokens: 250,
      },
    })
  );

  assert.throws(
    () =>
      buildRunRecordFromEvents({
        events,
        codingHarness: 'Pi',
        model: 'unknown-model',
        provider: 'Unknown',
        timestamp: '2026-11-18T00:00:00Z',
        durationMinutes: 10,
      }),
    /not in MODEL_PRICING_CATALOG/
  );

  const pricedRecord = buildRunRecordFromEvents({
    events,
    codingHarness: 'Pi',
    model: 'unknown-model',
    provider: 'Unknown',
    timestamp: '2026-11-18T00:00:00Z',
    durationMinutes: 10,
    costUsd: 1.75,
  });
  assert.equal(pricedRecord.costUsd, 1.75);
});

test('readGitCommitsFromRepo and buildRunRecordFromEvents preserve early slices and full commit count beyond 25 commits', () => {
  const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'capybench-git-test-'));
  try {
    execFileSync('git', ['init'], { cwd: tmpRepo });
    execFileSync('git', ['config', 'user.name', 'Test Agent'], { cwd: tmpRepo });
    execFileSync('git', ['config', 'user.email', 'agent@example.com'], { cwd: tmpRepo });

    const makeCommit = (message: string) => {
      execFileSync('git', ['commit', '--allow-empty', '-m', message], { cwd: tmpRepo });
    };

    makeCommit('init');
    makeCommit('S1: URL normalization and parsing');
    makeCommit('S2: HTTP client and redirect handling');
    for (let i = 1; i <= 28; i += 1) {
      makeCommit(`chore: intermediate refactor step ${i}`);
    }

    const commits = readGitCommitsFromRepo(tmpRepo);
    assert.ok(commits, 'Expected commits array from readGitCommitsFromRepo');
    assert.equal(commits.length, 31, 'Expected all 31 commits (init + 30 agent commits)');

    const record = buildRunRecordFromEvents({
      events: [],
      codingHarness: 'Codex CLI',
      model: 'gpt-6-sol',
      provider: 'OpenAI Codex',
      timestamp: '2026-11-18T00:00:00Z',
      durationMinutes: 30,
      commits,
    });

    assert.equal(record.commits, 30, 'Full non-init agent commit count must be preserved');
    assert.equal(record.planCompletion.S1, true, 'Early S1 commit beyond top 25 must be matched');
    assert.equal(record.planCompletion.S2, true, 'Early S2 commit beyond top 25 must be matched');
    assert.equal(
      record.commitLog?.length,
      MAX_COMMIT_LOG_ENTRIES,
      `Stored commitLog must be truncated to ${MAX_COMMIT_LOG_ENTRIES} entries`
    );
  } finally {
    fs.rmSync(tmpRepo, { recursive: true, force: true });
  }
});

test('Benchmark specification constants match starter repository artifacts when present', () => {
  assert.ok(BENCHMARK_AGENTS_MD.includes('Elixir 1.20.x'));
  assert.ok(BENCHMARK_PROMPT.includes('@AGENTS.md'));
  assert.ok(BENCHMARK_PLAN.includes('## Implementation slices'));
  assert.ok(BENCHMARK_README_CONTRACT.includes('cb <http-or-https-url>'));

  const starterDir = path.resolve(process.cwd(), '../capybench_runs/starter');
  if (fs.existsSync(starterDir)) {
    const normalize = (s: string) => s.replace(/\r\n/g, '\n').trim();
    const stripFencesAndBackticks = (s: string) =>
      normalize(s).replace(/```[a-z]*\n?/g, '').replace(/`/g, '').replace(/\s+/g, ' ');

    const agentsMd = normalize(fs.readFileSync(path.join(starterDir, 'AGENTS.md'), 'utf8'));
    const promptMd = normalize(fs.readFileSync(path.join(starterDir, 'PROMPT.md'), 'utf8'));
    const planMd = normalize(fs.readFileSync(path.join(starterDir, 'PLAN.md'), 'utf8'));
    const readmeMd = normalize(fs.readFileSync(path.join(starterDir, 'README.md'), 'utf8'));

    assert.equal(normalize(BENCHMARK_AGENTS_MD), agentsMd);
    assert.equal(normalize(BENCHMARK_PROMPT), promptMd);
    assert.equal(normalize(BENCHMARK_PLAN), planMd);
    assert.ok(
      stripFencesAndBackticks(readmeMd).includes(stripFencesAndBackticks(BENCHMARK_README_CONTRACT)),
      'starter/README.md must contain BENCHMARK_README_CONTRACT'
    );
  }
});

test('Value & Execution Frontier separates paid vs $0 promos cleanly across all 3 pricing lenses', () => {
  const publishedRuns = loadAllRunRecords().filter((r) => r.data.published !== false);
  const analyzed = analyzeAndRankRuns(publishedRuns);

  const lenses: PricingLens[] = ['billed', 'standard', 'uncached'];
  for (const lens of lenses) {
    // 1. Default paid frontier excludes $0.00 limited-time promos
    const paidFrontier = computeLensFrontier(analyzed, { lens, includeZeroCostPromos: false });
    assert.ok(paidFrontier.frontierIds.length >= 1, `${lens}: expected >= 1 paid frontier run`);
    assert.ok(
      !paidFrontier.frontierIds.includes('omp-tinsel-alpha-high-20261205-0955'),
      `${lens}: $0 promo tinsel-alpha must not be in default paid frontier`
    );
    assert.ok(
      !paidFrontier.frontierIds.includes('opencode-hy4-flash-free-high-20261117-0755'),
      `${lens}: $0 promo hy4-flash must not be in default paid frontier`
    );
    assert.ok(
      !paidFrontier.frontierIds.includes('opencode-inkling-2-small-free-high-20261111-0745'),
      `${lens}: $0 promo inkling-2-small must not be in default paid frontier`
    );
    assert.ok(
      paidFrontier.frontierIds.includes('omp-muse-ember-1-1-high-20261218-1334'),
      `${lens}: fastest & cheapest paid 7/7 run omp muse-ember-1.1 must be on paid frontier`
    );
    assert.equal(paidFrontier.promoFullPassIds.length, 4, `${lens}: expected 4 promo 7/7 runs`);
    assert.ok(
      paidFrontier.thresholds.medianPaid7of7CostUsd !== null &&
        Number.isFinite(paidFrontier.thresholds.medianPaid7of7CostUsd) &&
        paidFrontier.thresholds.medianPaid7of7CostUsd > 0,
      `${lens}: median paid 7/7 cost must be finite and > 0`
    );

    // 2. Including $0 promos puts omp tinsel-alpha ($0, 41m) on the frontier and dominates slower paid runs
    const withPromos = computeLensFrontier(analyzed, { lens, includeZeroCostPromos: true });
    assert.ok(
      withPromos.frontierIds.includes('omp-tinsel-alpha-high-20261205-0955'),
      `${lens}: tinsel-alpha must enter frontier when promos included`
    );
    assert.ok(
      !withPromos.frontierIds.includes('pi-muse-spark-1-3-contrib-high-20261026-0535'),
      `${lens}: tinsel-alpha ($0, 41m) must dominate pi-muse-spark (56m) when promos included`
    );

    // 3. Paired value bars have zero NaN/Infinity and separate $0 promo runs cleanly per task
    const systemsAnalyzed = analyzed.filter((r) => r.taskId === 'capy-bench-cli-v1');
    const bars = computePairedValueBars(analyzed, lens);
    const expectedPromoCount = systemsAnalyzed.filter((r) => isZeroCostPromoRun(r, lens)).length;
    assert.ok(expectedPromoCount >= 3, `${lens}: expected >= 3 $0 promo runs`);
    assert.equal(bars.executionRows.length, systemsAnalyzed.length);
    assert.equal(bars.promoRows.length, expectedPromoCount);
    assert.equal(bars.paidValueRows.length, systemsAnalyzed.length - expectedPromoCount);

    const scalingAnalyzed = analyzed.filter((r) => r.taskId === 'capy-bench-scaling-v1');
    const scalingBars = computePairedValueBars(analyzed, lens, 'capy-bench-scaling-v1');
    assert.equal(scalingBars.executionRows.length, scalingAnalyzed.length);
    for (const row of [...bars.executionRows, ...bars.paidValueRows, ...bars.promoRows]) {
      assert.ok(Number.isFinite(row.lensCostUsd), `${lens}/${row.id}: lensCostUsd must be finite`);
      assert.ok(Number.isFinite(row.executionBarPct), `${lens}/${row.id}: executionBarPct must be finite`);
      if (row.isZeroCostPromo) {
        assert.equal(row.costPerCompletedStageUsd, null, `${lens}/${row.id}: promo cost/stage must be null, not Infinity`);
        assert.equal(row.valueBarPct, null, `${lens}/${row.id}: promo valueBarPct must be null`);
      } else {
        assert.ok(
          row.costPerCompletedStageUsd !== null && Number.isFinite(row.costPerCompletedStageUsd) && row.costPerCompletedStageUsd > 0,
          `${lens}/${row.id}: paid costPerCompletedStageUsd must be finite > 0`
        );
        assert.ok(
          row.valueBarPct !== null && Number.isFinite(row.valueBarPct),
          `${lens}/${row.id}: paid valueBarPct must be finite`
        );
      }
    }

    // 4. Plot model produces finite SVG coordinates and non-overlapping placed labels across modes
    for (const mode of ['speed-7-of-7', 'all-outcomes'] as const) {
      for (const includeZeroCostPromos of [false, true]) {
        const model = buildFrontierPlotModel(analyzed, { lens, mode, includeZeroCostPromos });
        for (const pt of model.points) {
          assert.ok(Number.isFinite(pt.cx) && Number.isFinite(pt.cy), `${lens}/${mode}/${pt.id}: non-finite coordinates`);
        }
        // Verify zero label bounding-box collisions
        for (let i = 0; i < model.labels.length; i++) {
          for (let j = i + 1; j < model.labels.length; j++) {
            const a = model.labels[i].box;
            const b = model.labels[j].box;
            const overlaps = !(a.x2 <= b.x1 || a.x1 >= b.x2 || a.y2 <= b.y1 || a.y1 >= b.y2);
            assert.equal(
              overlaps,
              false,
              `${lens}/${mode} (promos=${includeZeroCostPromos}): labels "${model.labels[i].text}" and "${model.labels[j].text}" overlap`
            );
          }
        }
      }
    }
  }
});

test('Frontier dominance tie-breaking and group sample-size stats are deterministic and exact', () => {
  const makeRun = (
    id: string,
    harness: string,
    model: string,
    durationMinutes: number,
    costUsd: number,
    passed: number,
    total = 10
  ): { id: string; data: RunRecordData } => ({
    id,
    data: {
      timestamp: '2026-11-12T00:00:00Z',
      codingHarness: harness,
      model,
      provider: 'Test',
      durationMinutes,
      costUsd,
      tests: { passed, total },
      planCompletion: { S1: true, S2: true, S3: true, S4: true, S5: true, S6: true, S7: true },
    },
  });

  const synth = analyzeAndRankRuns([
    makeRun('tie-b-lower-tests', 'Pi', 'model-a', 30, 1.0, 8, 10),
    makeRun('tie-a-higher-tests', 'Pi', 'model-a', 30, 1.0, 10, 10),
    makeRun('tie-c-same-tests-z', 'Codex CLI', 'model-b', 30, 1.0, 10, 10),
    makeRun('promo-zero', 'OpenCode', 'model-free', 25, 0.0, 10, 10),
  ]);

  const paid = computeLensFrontier(synth, { lens: 'billed', includeZeroCostPromos: false });
  // Higher tests dominates lower tests on identical (cost, duration); equal tests keep both sorted by id
  assert.deepEqual(paid.frontierIds, ['tie-a-higher-tests', 'tie-c-same-tests-z']);
  assert.ok(paid.dominatedByById['tie-b-lower-tests'].includes('tie-a-higher-tests'));

  const stats = computeGroupSampleStats(synth);
  assert.equal(stats.byModel['model-a'].n, 2);
  assert.equal(stats.byModel['model-a'].singlePeerCaveat, true);
  assert.equal(stats.byHarness['Codex CLI'].n, 1);
  assert.equal(stats.byHarness['Codex CLI'].singlePeerCaveat, true);

  // Verify exact n counts on published runs
  const published = analyzeAndRankRuns(
    loadAllRunRecords().filter((r) => r.data.published !== false)
  );
  const pubStats = computeGroupSampleStats(published);
  const totalModelN = Object.values(pubStats.byModel).reduce((s, e) => s + e.n, 0);
  const totalHarnessN = Object.values(pubStats.byHarness).reduce((s, e) => s + e.n, 0);
  assert.equal(totalModelN, published.length);
  assert.equal(totalHarnessN, published.length);
  assert.equal(pubStats.byHarness['Pi']?.singlePeerCaveat, true);
  assert.equal(isZeroCostPromoRun(published.find((r) => r.id === 'opencode-hy4-flash-free-high-20261117-0755')!, 'billed'), true);
  assert.equal(getRunLensCost(published.find((r) => r.id === 'opencode-hy4-flash-free-high-20261117-0755')!, 'uncached'), 0);
});

test('omp custom-proxy zero-SSE-usage transcripts reconstruct turn tokens and SubQ Savant 1.5 pricing cleanly', () => {
  const ompZeroUsageJsonl = [
    JSON.stringify({ type: 'session', version: 3, id: 's-test', timestamp: '2026-12-26T00:29:32.022Z' }),
    JSON.stringify({ type: 'model_change', id: 'm1', model: 'crux/subq-savant-1.5' }),
    JSON.stringify({
      type: 'custom',
      customType: 'date-cwd-reminder',
      id: 'c1',
      data: { reminder: '<system-reminder>Today: 2026-12-26</system-reminder>' },
    }),
    JSON.stringify({
      type: 'message',
      id: 'u1',
      message: { role: 'user', content: [{ type: 'text', text: 'Implement Capy Bench V1.' }] },
    }),
    JSON.stringify({
      type: 'message',
      id: 'a1',
      message: {
        role: 'assistant',
        model: 'subq-savant-1.5',
        provider: 'crux',
        usage: { input: 0, output: 0, cacheRead: 0, totalTokens: 0 },
        contextSnapshot: { promptTokens: 0, nonMessageTokens: 4316, toolSchemaTokens: 1887 },
        content: [
          { type: 'thinking', thinking: 'Inspecting repository files and Elixir version first.' },
          { type: 'toolCall', id: 'call_1', name: 'bash', arguments: { command: 'mix --version' } },
        ],
      },
    }),
    JSON.stringify({
      type: 'message',
      id: 'tr1',
      message: {
        role: 'toolResult',
        toolCallId: 'call_1',
        toolName: 'bash',
        isError: false,
        content: [{ type: 'text', text: 'Mix 1.20.4 (compiled with Erlang/OTP 28)' }],
      },
    }),
    JSON.stringify({
      type: 'message',
      id: 'a2',
      message: {
        role: 'assistant',
        model: 'subq-savant-1.5',
        provider: 'crux',
        usage: { input: 0, output: 0, cacheRead: 0, totalTokens: 0 },
        contextSnapshot: { promptTokens: 0, nonMessageTokens: 4316, toolSchemaTokens: 1887 },
        content: [{ type: 'text', text: 'Done.' }],
      },
    }),
  ].join('\n');

  const events = parseRawTranscriptJsonl(ompZeroUsageJsonl);
  const record = buildRunRecordFromEvents({
    events,
    codingHarness: 'omp',
    model: 'subq-savant-1.5',
    effort: 'High',
    provider: 'SubQ via custom proxy',
    timestamp: '2026-12-26T07:29:32+07:00',
    durationMinutes: 166,
    planCompletion: { S1: true, S2: true, S3: true, S4: true, S5: true, S6: true, S7: true },
  });

  assert.equal(record.calls?.llmCalls, 2);
  assert.equal(record.calls?.toolCalls?.total, 1);
  assert.ok((record.tokenCounts?.uncachedInput ?? 0) >= 4800);
  assert.ok((record.tokenCounts?.cachedInput ?? 0) >= 4800);
  assert.equal((record.tokenCounts?.cachedInput ?? 0) % 64, 0, 'SubQ cacheRead aligns to 64-token blocks');
  assert.ok((record.tokenCounts?.thinking ?? 0) > 0);
  assert.equal(
    (record.tokenCounts?.uncachedInput ?? 0) +
      (record.tokenCounts?.cachedInput ?? 0) +
      (record.tokenCounts?.output ?? 0),
    record.tokenCounts?.total
  );
});

test('Existing flat runs default to category=systems and taskId=capy-bench-cli-v1 without modifying JSON files', () => {
  // Verify category and task registry metadata and backward-compatible aliases
  assert.deepEqual(Object.keys(BENCHMARK_CATEGORIES), [...BENCHMARK_CATEGORY_IDS]);
  assert.deepEqual([...BENCHMARK_CATEGORY_IDS], ['systems', 'scaling', 'backend', 'frontend', 'design']);
  assert.equal(BENCHMARK_CATEGORIES.scaling.label, 'Scaling');
  assert.equal(BENCHMARK_CATEGORIES.design.label, 'Design');
  assert.equal(BENCHMARK_CATEGORIES.systems.milestone, 'M1');
  assert.equal(BENCHMARK_CATEGORIES.scaling.milestone, 'M2');
  assert.equal(BENCHMARK_CATEGORIES.backend.milestone, 'M3');
  assert.equal(BENCHMARK_CATEGORIES.frontend.milestone, 'M4');
  assert.equal(BENCHMARK_CATEGORIES.design.milestone, 'M5');
  const systemsCli = BENCHMARKS['capy-bench-cli-v1'];
  assert.ok(systemsCli, 'capy-bench-cli-v1 must be registered in BENCHMARKS');
  assert.equal(systemsCli.category, 'systems');
  assert.equal(systemsCli.status, 'active');
  assert.equal(systemsCli.gradingType, 'deterministic');
  assert.deepEqual(systemsCli.capabilityTags, [
    'cli',
    'networking',
    'timeouts',
    'signals',
    'elixir-otp',
  ]);
  assert.equal(BENCHMARK_STAGES, systemsCli.stages);
  assert.equal(BENCHMARK_PLAN, systemsCli.plan);
  assert.equal(BENCHMARK_README_CONTRACT, systemsCli.readmeContract);
  assert.equal(BENCHMARK_PROMPT, systemsCli.prompt);
  assert.equal(BENCHMARK_AGENTS_MD, systemsCli.agentsMd);

  assert.equal(BENCHMARK_CATEGORIES.scaling.defaultTaskId, 'capy-bench-scaling-v1');
  const scalingTask = BENCHMARKS['capy-bench-scaling-v1'];
  assert.ok(scalingTask, 'capy-bench-scaling-v1 must be registered in BENCHMARKS');
  assert.equal(scalingTask.category, 'scaling');
  assert.equal(scalingTask.status, 'active');
  assert.equal(scalingTask.gradingType, 'deterministic');
  assert.deepEqual(
    scalingTask.stages.map((s) => s.id),
    ['S1', 'S2', 'S3', 'S4', 'S5', 'S6']
  );

  const rawRecords = loadAllRunRecords();
  const legacyM1Records = rawRecords.filter((r) => r.data.category === undefined);
  assert.equal(legacyM1Records.length, 40, 'All 40 existing M1 run JSONs must remain untouched without explicit category');

  for (const rec of legacyM1Records) {
    // Existing M1 on-disk JSONs omit category/taskId and enrichRunRecord leaves them clean
    assert.equal(rec.data.category, undefined, `${rec.id}: on-disk JSON should stay untouched`);
    assert.equal(rec.data.taskId, undefined, `${rec.id}: on-disk JSON should stay untouched`);
    const reEnriched = enrichRunRecord(rec.data);
    assert.equal(reEnriched.category, undefined);
    assert.equal(reEnriched.taskId, undefined);
  }

  const analyzedLegacy = analyzeAndRankRuns(legacyM1Records);
  for (const run of analyzedLegacy) {
    assert.equal(run.category, 'systems', `${run.id}: expected default category 'systems'`);
    assert.equal(
      run.taskId,
      'capy-bench-cli-v1',
      `${run.id}: expected default taskId 'capy-bench-cli-v1'`
    );
    assert.equal(run.data.category, 'systems');
    assert.equal(run.data.taskId, 'capy-bench-cli-v1');
  }

  const scalingRecords = rawRecords.filter((r) => r.data.category === 'scaling');
  assert.ok(scalingRecords.length >= 1, 'Expected at least 1 ingested M2 scaling run');
  for (const rec of scalingRecords) {
    assert.equal(rec.data.taskId, 'capy-bench-scaling-v1');
    assert.equal(rec.data.verification?.holdoutTotal, 6);
  }
});

test('Synthetic runs in other categories/tasks do not contaminate systems Pareto frontier, S1..S7 bottleneck matrix, or ablation presets', () => {
  const systemsRaw = loadAllRunRecords().filter(
    (r) => r.data.published !== false && (r.data.category ?? 'systems') === 'systems'
  );
  const systemsOnly = analyzeAndRankRuns(systemsRaw);

  // Synthetic ultra-fast, ultra-cheap full-pass runs in scaling and frontend
  // deliberately reusing model/harness names to verify strict taskId isolation.
  const syntheticOtherTasks: Array<{ id: string; data: RunRecordData }> = [
    {
      id: 'synth-scaling-astra-1m',
      data: {
        published: true,
        category: 'scaling',
        taskId: 'capy-bench-scaling-v1',
        timestamp: '2026-12-28T00:00:00Z',
        codingHarness: 'omp',
        model: 'gpt-6.3-astra',
        effort: 'High',
        provider: 'OpenAI Codex',
        durationMinutes: 1,
        costUsd: 0.01,
        tests: { passed: 40, total: 40 },
        planCompletion: { S1: true, S2: true, S3: true, S4: true, S5: true, S6: true },
        sliceBreakdown: [
          { slice: 'S1: 1 ms histogram', stepRange: '1-3', llmCalls: 2, thinkingTokens: 300, costUsd: 0.001 },
          { slice: 'S2: Nonblocking pacing', stepRange: '4-9', llmCalls: 5, thinkingTokens: 900, costUsd: 0.005 },
          { slice: 'S3: Bounded concurrency', stepRange: '10-12', llmCalls: 2, thinkingTokens: 300, costUsd: 0.002 },
          { slice: 'S4: Delivered load', stepRange: '13-14', llmCalls: 2, thinkingTokens: 100, costUsd: 0.001 },
          { slice: 'S5: JSON output', stepRange: '15-16', llmCalls: 1, thinkingTokens: 100, costUsd: 0.001 },
          { slice: 'S6: Load experiments', stepRange: '17-17', llmCalls: 1, thinkingTokens: 100, costUsd: 0.0 },
        ],
      },
    },
    {
      id: 'synth-scaling-sol-partial',
      data: {
        published: true,
        category: 'scaling',
        taskId: 'capy-bench-scaling-v1',
        timestamp: '2026-12-28T01:00:00Z',
        codingHarness: 'Pi',
        model: 'gpt-6.1-sol',
        effort: 'High',
        provider: 'OpenAI Codex',
        durationMinutes: 4,
        costUsd: 0.05,
        tests: { passed: 28, total: 32 },
        planCompletion: { S1: true, S2: true, S3: true, S4: true, S5: true, S6: false },
      },
    },
    {
      id: 'synth-frontend-free-promo',
      data: {
        published: true,
        category: 'frontend',
        taskId: 'kanban-a11y-v1',
        timestamp: '2026-12-28T02:00:00Z',
        codingHarness: 'Codex CLI',
        model: 'gpt-6-sol',
        effort: 'High',
        provider: 'OpenAI Codex',
        durationMinutes: 2,
        costUsd: 0.0,
        tests: { passed: 30, total: 30 },
        planCompletion: { F1: true, F2: true, F3: true, F4: true, F5: true },
      },
    },
  ];

  const mixed = analyzeAndRankRuns([...systemsRaw, ...syntheticOtherTasks]);

  // 1. Systems runs in mixed analysis keep identical Pareto status, order, and dominators
  const mixedSystems = mixed.filter((r) => r.taskId === 'capy-bench-cli-v1');
  assert.equal(mixedSystems.length, systemsOnly.length);
  assert.deepEqual(
    mixedSystems.map((r) => ({
      id: r.id,
      isParetoFrontier: r.isParetoFrontier,
      paretoOrder: r.paretoOrder,
      dominatedBy: r.dominatedBy,
    })),
    systemsOnly.map((r) => ({
      id: r.id,
      isParetoFrontier: r.isParetoFrontier,
      paretoOrder: r.paretoOrder,
      dominatedBy: r.dominatedBy,
    }))
  );

  // 2. Lens frontier, paired value bars, and frontier plot model stay uncontaminated
  for (const lens of ['billed', 'standard', 'uncached'] as const) {
    assert.deepEqual(
      computeLensFrontier(mixed, { lens, includeZeroCostPromos: false }),
      computeLensFrontier(systemsOnly, { lens, includeZeroCostPromos: false })
    );
    assert.deepEqual(
      computeLensFrontier(mixed, { lens, includeZeroCostPromos: true }),
      computeLensFrontier(systemsOnly, { lens, includeZeroCostPromos: true })
    );
    assert.deepEqual(
      computePairedValueBars(mixed, lens),
      computePairedValueBars(systemsOnly, lens)
    );
    const mixedPlot = buildFrontierPlotModel(mixed, { lens, mode: 'speed-7-of-7' });
    const sysPlot = buildFrontierPlotModel(systemsOnly, { lens, mode: 'speed-7-of-7' });
    assert.deepEqual(
      mixedPlot.points.map((p) => p.id),
      sysPlot.points.map((p) => p.id)
    );
  }

  // 3. S1..S7 stage bottleneck matrix is untouched, while task-scoped matrix resolves C1..C4
  assert.deepEqual(
    computeStageBottleneckMatrix(mixed),
    computeStageBottleneckMatrix(systemsOnly)
  );
  const scalingMatrix = computeStageBottleneckMatrix(mixed, 'capy-bench-scaling-v1');
  assert.deepEqual(
    scalingMatrix.map((m) => m.stageId),
    ['S1', 'S2', 'S3', 'S4', 'S5', 'S6']
  );
  assert.equal(scalingMatrix[0].passCount, 2);
  assert.equal(scalingMatrix[5].passCount, 1);
  assert.equal(scalingMatrix[1].peakCostCount, 1);

  // 4. Ablation presets for systems are uncontaminated even when synthetic runs reuse Codex CLI / gpt-6-sol
  assert.deepEqual(
    discoverAblationPresets(mixed),
    discoverAblationPresets(systemsOnly)
  );
});

test('ingest-run.ts CLI and programmatic API respect --category and --task flags with backward-compatible defaults', () => {
  assert.deepEqual(resolveIngestTargetFromArgs([]), {
    category: 'systems',
    taskId: 'capy-bench-cli-v1',
  });
  assert.deepEqual(
    resolveIngestTargetFromArgs(['--category', 'scaling', '--task', 'capy-bench-scaling-v1']),
    {
      category: 'scaling',
      taskId: 'capy-bench-scaling-v1',
    }
  );
  assert.deepEqual(
    resolveIngestTargetFromArgs(['--category', 'scaling', '--task', 'capy-bench-scaling-v1']),
    { category: 'scaling', taskId: 'capy-bench-scaling-v1' }
  );
  assert.deepEqual(
    resolveIngestTargetFromArgs(['--category', 'design', '--task', 'capy-bench-design-v1']),
    { category: 'design', taskId: 'capy-bench-design-v1' }
  );
  assert.throws(
    () => resolveIngestTargetFromArgs(['--category', 'concurrency']),
    /Invalid --category "concurrency"/
  );
  assert.throws(
    () => resolveIngestTargetFromArgs(['--category', 'quantum']),
    /Invalid --category "quantum"/
  );

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'capybench-ingest-cli-'));
  try {
    const transcriptFile = path.join(tmpDir, 'events.jsonl');
    const outCustom = path.join(tmpDir, 'custom-run.json');
    const outDefault = path.join(tmpDir, 'default-run.json');
    fs.writeFileSync(
      transcriptFile,
      [
        JSON.stringify({
          step_index: 1,
          type: 'PLANNER_RESPONSE',
          usage: {
            uncached_input_tokens: 4000,
            cache_read_input_tokens: 0,
            output_tokens: 200,
            thinking_tokens: 50,
          },
        }),
      ].join('\n'),
      'utf8'
    );

    const scriptPath = path.resolve(process.cwd(), 'scripts/ingest-run.ts');

    execFileSync(
      process.execPath,
      [
        '--experimental-strip-types',
        scriptPath,
        '--transcript',
        transcriptFile,
        '--harness',
        'omp',
        '--model',
        'gpt-6.2-sol',
        '--provider',
        'OpenAI Codex',
        '--duration',
        '9',
        '--category',
        'frontend',
        '--task',
        'kanban-a11y-v1',
        '--out',
        outCustom,
      ],
      { encoding: 'utf8' }
    );

    const parsedCustom = JSON.parse(fs.readFileSync(outCustom, 'utf8')) as RunRecordData;
    assert.equal(parsedCustom.category, 'frontend');
    assert.equal(parsedCustom.taskId, 'kanban-a11y-v1');

    execFileSync(
      process.execPath,
      [
        '--experimental-strip-types',
        scriptPath,
        '--transcript',
        transcriptFile,
        '--harness',
        'omp',
        '--model',
        'gpt-6.2-sol',
        '--provider',
        'OpenAI Codex',
        '--duration',
        '15',
        '--out',
        outDefault,
      ],
      { encoding: 'utf8' }
    );

    const parsedDefault = JSON.parse(fs.readFileSync(outDefault, 'utf8')) as RunRecordData;
    assert.equal(parsedDefault.category, 'systems');
    assert.equal(parsedDefault.taskId, 'capy-bench-cli-v1');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});




test('Categories stay separate: published systems and scaling runs are never merged', () => {
  const published = loadAllRunRecords().filter((r) => r.data.published !== false);
  const analyzed = analyzeAndRankRuns(published);
  const systemsRuns = filterRunsByCategory(analyzed, 'systems');
  const scalingRuns = filterRunsByCategory(analyzed, 'scaling');

  const backendRuns = filterRunsByCategory(analyzed, 'backend');
  const frontendRuns = filterRunsByCategory(analyzed, 'frontend');
  const designRuns = filterRunsByCategory(analyzed, 'design');

  assert.equal(systemsRuns.length, 34);
  assert.equal(scalingRuns.length, 11);
  assert.equal(backendRuns.length, 5);
  assert.equal(frontendRuns.length, 5);
  assert.equal(designRuns.length, 5);
  assert.ok(scalingRuns.every((r) => r.taskId === 'capy-bench-scaling-v1'));
  assert.ok(backendRuns.every((r) => r.taskId === 'capy-bench-backend-v1'));
  assert.ok(frontendRuns.every((r) => r.taskId === 'capy-bench-frontend-v1'));
  assert.ok(designRuns.every((r) => r.taskId === 'capy-bench-design-v1'));
  assert.ok(systemsRuns.every((r) => r.taskId === 'capy-bench-cli-v1'));
});

test('Every run screenshot src points to an existing file under public/', () => {
  const publicDir = path.resolve(process.cwd(), 'public');
  const runs = loadAllRunRecords();
  let screenshotCount = 0;
  for (const run of runs) {
    const shots = run.data.screenshots ?? [];
    for (const shot of shots) {
      assert.ok(
        shot.src.startsWith('/'),
        `${run.id}: screenshot src must be root-relative, got ${shot.src}`
      );
      const diskPath = path.join(publicDir, shot.src.replace(/^\/+/, ''));
      assert.ok(
        fs.existsSync(diskPath),
        `${run.id}: missing screenshot file ${diskPath}`
      );
      screenshotCount++;
    }
  }
  assert.ok(screenshotCount > 0, 'Expected at least one screenshot file in public/');
});

test('Fair cost ranking keeps $0 promos from jumping ahead of paid models', () => {
  // Paid run uses its billed/lens cost
  assert.equal(getEffectiveCostSortKey(0.06, 0.06), 0.06);
  // $0 promo with Standard API equivalent ranks by standardCost on billed lens, and lensCost when positive
  assert.equal(getEffectiveCostSortKey(0, 0.4048), 0.4048);
  assert.equal(getEffectiveCostSortKey(0, 0.4048, 4.3137), 4.3137);
  // Unpriced/stealth $0 promo has Infinity sort key so it always sorts after priced runs
  assert.equal(getEffectiveCostSortKey(0, 0), Number.POSITIVE_INFINITY);
  assert.equal(getEffectiveCostSortKey(0, 0, 0), Number.POSITIVE_INFINITY);

  // Ordering checks across both ascending and descending Cost sorts
  const cheapPaid = getEffectiveCostSortKey(0.06, 0.06);
  const pricedPromo = getEffectiveCostSortKey(0, 0.4048);
  const expensivePaid = getEffectiveCostSortKey(1.25, 1.25);
  const unpricedPromo = getEffectiveCostSortKey(0, 0);

  const asc = [unpricedPromo, expensivePaid, cheapPaid, pricedPromo].sort((a, b) =>
    compareEffectiveCost(a, b, 'asc')
  );
  assert.deepEqual(asc, [0.06, 0.4048, 1.25, Number.POSITIVE_INFINITY]);

  const desc = [unpricedPromo, expensivePaid, cheapPaid, pricedPromo].sort((a, b) =>
    compareEffectiveCost(a, b, 'desc')
  );
  assert.deepEqual(desc, [1.25, 0.4048, 0.06, Number.POSITIVE_INFINITY]);

  // Two unpriced promos tie cleanly (never NaN)
  assert.equal(compareEffectiveCost(unpricedPromo, unpricedPromo, 'asc'), 0);
  assert.equal(compareEffectiveCost(unpricedPromo, unpricedPromo, 'desc'), 0);

  // Verify against real published $0 promo runs
  const published = loadAllRunRecords().filter((r) => r.data.published !== false);
  const analyzed = analyzeAndRankRuns(published);

  const deepseekFree = analyzed.find(
    (r) => r.id === 'scaling-opencode-deepseek-v4-1-flash-free-default-20261228-1156'
  );
  assert.ok(deepseekFree, 'Expected scaling deepseek-v4.1-flash run');
  assert.equal(deepseekFree.data.model, 'deepseek-v4.1-flash');
  assert.equal(deepseekFree.data.costUsd, 0);
  assert.equal(deepseekFree.costMetrics.standardApiCostUsd, 0.4048);
  assert.equal(
    getEffectiveCostSortKey(deepseekFree.data.costUsd, deepseekFree.costMetrics.standardApiCostUsd),
    deepseekFree.costMetrics.standardApiCostUsd
  );

  // Paid deepseek-v4.1-flash (Netra) must still keep its Netra pricing profile untouched
  const deepseekNetra = analyzed.find(
    (r) => r.id === 'omp-deepseek-v4-1-flash-high-20261129-1949'
  );
  assert.ok(deepseekNetra, 'Expected Netra deepseek-v4.1-flash run');
  assert.equal(deepseekNetra.data.costUsd, 1.17);
  assert.equal(deepseekNetra.costMetrics.profile?.provider, 'Netra');

  const tinselAlpha = analyzed.find((r) => r.id === 'omp-tinsel-alpha-high-20261205-0955');
  assert.ok(tinselAlpha, 'Expected tinsel-alpha run');
  assert.equal(tinselAlpha.data.costUsd, 0);
  assert.equal(tinselAlpha.costMetrics.standardApiCostUsd, 0);
  assert.equal(
    getEffectiveCostSortKey(tinselAlpha.data.costUsd, tinselAlpha.costMetrics.standardApiCostUsd),
    Number.POSITIVE_INFINITY
  );
});
