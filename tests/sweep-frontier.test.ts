import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { analyzeAndRankRuns, type AnalyzedRun } from '../src/utils/telemetry.ts';
import {
  buildSweepPlotModel,
  computeSweepAnalysis,
  formatCostPerSlice,
  formatDominanceSummary,
  strictlyDominates3D,
} from '../src/utils/sweep-frontier.ts';
import { ACTIVE_BENCHMARK_CATEGORIES } from '../src/data/benchmark.ts';

function loadAllAnalyzedRuns(): AnalyzedRun[] {
  const dir = path.resolve('src/content/runs');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
  const entries = files.map((f) => ({
    id: f.replace(/\.json$/, ''),
    data: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')),
  }));
  return analyzeAndRankRuns(entries.filter((e) => e.data.published !== false));
}

test('3D M1-M5 Sweep Pareto frontier identifies exact 4 leaders and 5 dominated sweeps on published runs', () => {
  const allRuns = loadAllAnalyzedRuns();
  const analysis = computeSweepAnalysis(allRuns, 'billed');

  assert.equal(analysis.sweeps.length, 9);
  assert.equal(analysis.frontierSweeps.length, 4);
  assert.equal(analysis.dominatedSweeps.length, 5);

  const frontierModels = new Set(analysis.frontierSweeps.map((s) => s.model));
  assert.deepEqual(
    frontierModels,
    new Set(['subq-savant-1.5', 'gemini-4-neon', 'muse-ember-1.1', 'gemini-helium'])
  );

  const dominatedModels = new Set(analysis.dominatedSweeps.map((s) => s.model));
  assert.deepEqual(
    dominatedModels,
    new Set(['deepseek-v4-flash', 'qwen4-max', 'gemini-4-carbon', 'claude-haiku-5-5', 'glm-5.4'])
  );

  // gemini-4-carbon is strictly dominated by 4 peers: muse-ember-1.1, gemini-4-neon, deepseek-v4-flash, qwen4-max
  const carbon = analysis.sweeps.find((s) => s.model === 'gemini-4-carbon')!;
  assert.equal(carbon.isFrontier, false);
  assert.equal(carbon.dominatedBy.length, 4);
  assert.deepEqual(
    new Set(carbon.dominatedBy.map((d) => d.dominatorModel)),
    new Set(['muse-ember-1.1', 'gemini-4-neon', 'deepseek-v4-flash', 'qwen4-max'])
  );
  // Frontier dominators sort before intermediate dominators, and lowest cost/slice first
  assert.equal(carbon.dominatedBy[0].dominatorModel, 'muse-ember-1.1');
  assert.equal(carbon.dominatedBy[0].dominatorIsFrontier, true);
  assert.equal(carbon.dominatedBy[1].dominatorModel, 'gemini-4-neon');
  assert.equal(carbon.dominatedBy[1].dominatorIsFrontier, true);
});

test('Crown assignment maps all 4 frontier crowns cleanly to the 4 leaders', () => {
  const allRuns = loadAllAnalyzedRuns();
  const analysis = computeSweepAnalysis(allRuns, 'billed');

  assert.equal(analysis.crowns.length, 4);
  const byKey = Object.fromEntries(analysis.crowns.map((c) => [c.keys[0], c.model]));
  assert.equal(byKey['accuracy'], 'subq-savant-1.5');
  assert.equal(byKey['high-accuracy-speed'], 'gemini-4-neon');
  assert.equal(byKey['value'], 'muse-ember-1.1');
  assert.equal(byKey['raw-speed'], 'gemini-helium');
});

test('2D active-plane stepped envelopes stay monotonic (no backward zig-zag) across all 3 axis views', () => {
  const allRuns = loadAllAnalyzedRuns();
  const analysis = computeSweepAnalysis(allRuns, 'billed');

  for (const view of ['cost-slices', 'duration-slices', 'cost-duration'] as const) {
    const plot = buildSweepPlotModel(analysis, view);
    assert.equal(plot.points.length, 9);
    assert.ok(plot.envelopeIds.length >= 2);
    assert.ok(plot.envelopeStepPath.startsWith('M '));

    const envPoints = plot.envelopeIds.map((id) => plot.points.find((p) => p.id === id)!);
    for (let i = 1; i < envPoints.length; i++) {
      assert.ok(
        envPoints[i].cx >= envPoints[i - 1].cx,
        `${view}: envelope cx must be non-decreasing (${envPoints[i - 1].cx} -> ${envPoints[i].cx})`
      );
      assert.ok(
        envPoints[i].cy <= envPoints[i - 1].cy,
        `${view}: envelope cy must be non-increasing (higher = better: ${envPoints[i - 1].cy} -> ${envPoints[i].cy})`
      );
    }
  }

  // On cost-slices, muse-ember-1.1 ($0.27, 24/27) and subq-savant-1.5 ($5.87, 27/27) form the 2D envelope;
  // gemini-4-neon and gemini-helium are 3D leaders OFF the active 2D envelope (bullseye markers).
  const costSlicesPlot = buildSweepPlotModel(analysis, 'cost-slices');
  const neonPt = costSlicesPlot.points.find((p) => p.sweep.model === 'gemini-4-neon')!;
  const heliumPt = costSlicesPlot.points.find((p) => p.sweep.model === 'gemini-helium')!;
  assert.equal(neonPt.sweep.isFrontier, true);
  assert.equal(neonPt.onActiveEnvelope, false);
  assert.equal(heliumPt.sweep.isFrontier, true);
  assert.equal(heliumPt.onActiveEnvelope, false);
});

test('Guards handle $0.00 promotional sweeps and 0/27 zero-slice sweeps without NaN or Infinity leaks', () => {
  const mkRun = (cat: (typeof ACTIVE_BENCHMARK_CATEGORIES)[number], model: string, passed: number, cost: number, dur: number): AnalyzedRun => {
    const stageIds = Array.from({ length: cat.id === 'systems' ? 7 : cat.id === 'scaling' ? 6 : cat.id === 'design' ? 4 : 5 }, (_, i) => `S${i + 1}`);
    const planCompletion = Object.fromEntries(stageIds.map((s, idx) => [s, idx < passed]));
    return {
      id: `${cat.id}-omp-${model}`,
      category: cat.id,
      taskId: cat.defaultTaskId!,
      displayHarness: 'omp',
      displayProvider: 'Test',
      plan: {
        completed: Math.min(passed, stageIds.length),
        total: stageIds.length,
        ratio: Math.min(passed, stageIds.length) / stageIds.length,
      },
      tokens: { uncachedInput: 1000, cachedInput: 9000, output: 500, thinking: 0, total: 10500, cacheHitRatePct: 90 },
      costMetrics: {
        billedCostUsd: cost,
        standardApiCostUsd: cost,
        uncachedCounterfactualCostUsd: cost * 2,
        cacheSavingsUsd: cost,
        cacheSavingsPct: 50,
        comparisonCostUsd: cost,
        comparisonLabel: 'billed',
        profile: null,
      },
      data: {
        category: cat.id,
        taskId: cat.defaultTaskId!,
        timestamp: '2026-12-31T00:00:00Z',
        codingHarness: 'omp',
        model,
        effort: 'High',
        provider: 'Test',
        durationMinutes: dur,
        costUsd: cost,
        planCompletion,
      },
    } as unknown as AnalyzedRun;
  };

  const synthRuns: AnalyzedRun[] = [];
  for (const cat of ACTIVE_BENCHMARK_CATEGORIES) {
    synthRuns.push(mkRun(cat, 'promo-zero', 4, 0, 20));
    synthRuns.push(mkRun(cat, 'zero-slices', 0, 1, 30));
    synthRuns.push(mkRun(cat, 'paid-top', 7, 2, 15));
  }

  const analysis = computeSweepAnalysis(synthRuns, 'billed');
  assert.equal(analysis.sweeps.length, 3);
  const zeroSlice = analysis.sweeps.find((s) => s.model === 'zero-slices')!;
  assert.equal(zeroSlice.totalPassed, 0);
  assert.equal(zeroSlice.costPerSlice, Infinity);
  assert.equal(formatCostPerSlice(zeroSlice.costPerSlice), 'n/a');

  const plot = buildSweepPlotModel(analysis, 'cost-slices');
  assert.ok(plot.promoGutterCenter !== null);
  for (const p of plot.points) {
    assert.ok(Number.isFinite(p.cx), `cx finite for ${p.id}`);
    assert.ok(Number.isFinite(p.cy), `cy finite for ${p.id}`);
  }

  assert.equal(
    strictlyDominates3D(
      { totalPassed: 24, totalDurationMinutes: 93, lensCostUsd: 0.27 },
      { totalPassed: 22, totalDurationMinutes: 317, lensCostUsd: 40.67 }
    ),
    true
  );
  assert.equal(
    formatDominanceSummary({ slicesDelta: 2, speedRatio: 3.4, costRatio: 150.6, costPerSliceRatio: 168.1 }),
    '+2 slices · 3.4× faster · 168× cheaper/slice'
  );
});
