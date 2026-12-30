#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  extractContextTelemetry,
  extractExactTokens,
  resolveRunCategory,
  resolveRunTaskId,
  type RunRecordData,
} from '../src/utils/telemetry.ts';
import {
  computeCostEconometrics,
  getModelPricingProfile,
} from '../src/data/pricing.ts';
import {
  BENCHMARK_CATEGORY_IDS,
  DEFAULT_BENCHMARK_TASK_ID,
  getStageIdsForTask,
  isBenchmarkCategoryId,
  type BenchmarkCategoryId,
} from '../src/data/benchmark.ts';
import { getPlanStats, matchCommitStageId } from '../src/utils/format.ts';

export interface RawTurnEvent {
  stepIndex: number;
  timestamp?: string;
  role: 'assistant' | 'tool' | 'user' | 'system';
  uncachedInputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  toolName?: string;
  toolError?: boolean;
  commitMessage?: string;
}

function rawLexTokenEstimate(text: string): number {
  if (!text) return 0;
  let tokens = 0;
  const re = / ?[A-Za-z]+|\d{1,3}|[ \t]+|\n|[^\sA-Za-z\d]/g;
  for (const m of text.matchAll(re)) {
    const tok = m[0];
    const trimmed = tok.startsWith(' ') ? tok.slice(1) : tok;
    const len = trimmed.length;
    const lastCode = trimmed.charCodeAt(len - 1);
    const isAlpha =
      (lastCode >= 65 && lastCode <= 90) || (lastCode >= 97 && lastCode <= 122);
    if (len > 7 && isAlpha) {
      tokens += 1 + Math.floor((len - 3) / 5);
    } else {
      tokens += 1;
    }
  }
  return tokens;
}

/**
 * Reconstructs turn-by-turn token usage for omp transcripts where a custom OpenAI-compatible
 * proxy omitted SSE `usage` chunks (`input: 0, output: 0, cacheRead: 0` across all assistant turns),
 * calibrated against SubQ Savant 1.4 ground-truth BPE counts and 64-token KV-cache block alignment.
 */
function estimateOmpZeroUsageTurnTokens(
  parsedLines: Array<Record<string, unknown>>
): Map<number, { uncachedInput: number; cachedInput: number; output: number; thinking: number }> {
  const SCALE_THINK = 0.830123;
  const SCALE_VIS = 0.966662;
  const SCALE_TOOL = 0.858;

  const entries: Array<{ id?: string; toolCallId?: string; tokens: number }> = [];
  const byLineIndex = new Map<
    number,
    { uncachedInput: number; cachedInput: number; output: number; thinking: number }
  >();
  let prevCachedPrefixHorizon = 0;
  let turn = 0;
  let baseSysLast = 0;

  for (let idx = 0; idx < parsedLines.length; idx += 1) {
    const d = parsedLines[idx];
    const t = d.type;
    const eid = typeof d.id === 'string' ? d.id : undefined;

    if (t === 'custom') {
      const ct = d.customType;
      const data = (d.data as Record<string, unknown> | undefined) ?? {};
      if (ct === 'date-cwd-reminder') {
        const rem = typeof data.reminder === 'string' ? data.reminder : '';
        entries.push({
          id: eid,
          tokens: Math.round(rawLexTokenEstimate(rem) * SCALE_TOOL) + 4,
        });
      } else if (ct === 'shake-delta-v1' && Array.isArray(data.ops)) {
        for (const rawOp of data.ops) {
          const op = rawOp as Record<string, unknown>;
          if (op.kind === 'prune') {
            const tcid = typeof op.toolCallId === 'string' ? op.toolCallId : undefined;
            const targetEid = typeof op.entryId === 'string' ? op.entryId : undefined;
            const notice = typeof op.notice === 'string' ? op.notice : '';
            const newTok = Math.round(rawLexTokenEstimate(notice) * SCALE_TOOL) + 6;
            let prefixBeforePrune = baseSysLast;
            let pruned = false;
            for (const e of entries) {
              if ((targetEid && e.id === targetEid) || (tcid && e.toolCallId === tcid)) {
                e.tokens = newTok;
                pruned = true;
                break;
              }
              prefixBeforePrune += e.tokens;
            }
            if (pruned) {
              prevCachedPrefixHorizon = Math.min(prevCachedPrefixHorizon, prefixBeforePrune);
            }
          }
        }
      }
    } else if (t === 'custom_message') {
      const detStr = JSON.stringify(d.details ?? {});
      entries.push({
        id: eid,
        tokens: Math.round(rawLexTokenEstimate(detStr) * SCALE_TOOL) + 6,
      });
    } else if (t === 'message') {
      const m = (d.message as Record<string, unknown> | undefined) ?? {};
      const r = m.role;
      const contentArr = Array.isArray(m.content)
        ? (m.content as Array<Record<string, unknown>>)
        : [];
      if (r === 'user') {
        const tx = contentArr
          .filter((c) => c.type === 'text' && typeof c.text === 'string')
          .map((c) => c.text as string)
          .join('');
        entries.push({
          id: eid,
          tokens: Math.round(rawLexTokenEstimate(tx) * SCALE_TOOL) + 6,
        });
      } else if (r === 'fileMention') {
        const fmStr = JSON.stringify(m.files ?? m.content ?? '');
        entries.push({
          id: eid,
          tokens: Math.round(rawLexTokenEstimate(fmStr) * SCALE_TOOL) + 8,
        });
      } else if (r === 'toolResult') {
        const tx = contentArr
          .filter((c) => c.type === 'text' && typeof c.text === 'string')
          .map((c) => c.text as string)
          .join('');
        entries.push({
          id: eid,
          toolCallId: typeof m.toolCallId === 'string' ? m.toolCallId : undefined,
          tokens: Math.round(rawLexTokenEstimate(tx) * SCALE_TOOL) + 6,
        });
      } else if (r === 'assistant') {
        turn += 1;
        const cs = (m.contextSnapshot as Record<string, unknown> | undefined) ?? {};
        const nonMsg = typeof cs.nonMessageTokens === 'number' ? cs.nonMessageTokens : 0;
        const baseSys = nonMsg > 0 ? nonMsg + 492 : 500;
        baseSysLast = baseSys;
        const msgSum = entries.reduce((s, e) => s + e.tokens, 0);
        const promptTokens = baseSys + msgSum;

        const cacheRead =
          turn === 1
            ? 0
            : Math.floor(Math.min(promptTokens, prevCachedPrefixHorizon) / 64) * 64;
        const uncachedInput = promptTokens - cacheRead;
        prevCachedPrefixHorizon = promptTokens;

        const thStr = contentArr
          .filter((c) => c.type === 'thinking' && typeof c.thinking === 'string')
          .map((c) => c.thinking as string)
          .join('');
        const txStr = contentArr
          .filter((c) => c.type === 'text' && typeof c.text === 'string')
          .map((c) => c.text as string)
          .join('');
        const tcLex = contentArr
          .filter((c) => c.type === 'toolCall')
          .reduce((acc, c) => {
            const nm = typeof c.name === 'string' ? c.name : '';
            const argsStr = JSON.stringify(c.arguments ?? {});
            return acc + rawLexTokenEstimate(nm) + rawLexTokenEstimate(argsStr) + 12;
          }, 0);

        const thinking = thStr ? Math.round(rawLexTokenEstimate(thStr) * SCALE_THINK) : 0;
        const visTok = Math.max(
          1,
          Math.round((rawLexTokenEstimate(txStr) + tcLex + 4) * SCALE_VIS)
        );
        const output = thinking + visTok;

        byLineIndex.set(idx, {
          uncachedInput,
          cachedInput: cacheRead,
          output,
          thinking,
        });
        entries.push({ id: eid, tokens: visTok });
      }
    }
  }
  return byLineIndex;
}

/**
 * Parses a raw JSONL session transcript from Antigravity CLI, Codex CLI, Pi, omp, Cursor CLI, or ZCode
 * into normalized turn events for deterministic slice and token accounting.
 */
export function parseRawTranscriptJsonl(jsonlContent: string): RawTurnEvent[] {
  const lines = jsonlContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsedRecords: Array<{ idx: number; obj: Record<string, unknown> }> = [];
  for (let i = 0; i < lines.length; i += 1) {
    try {
      parsedRecords.push({ idx: i, obj: JSON.parse(lines[i]) as Record<string, unknown> });
    } catch {
      continue;
    }
  }

  // Detect omp transcripts where custom proxy omitted SSE usage chunks across all assistant messages
  const ompAssistantRecords = parsedRecords.filter(
    ({ obj }) =>
      obj.type === 'message' &&
      typeof obj.message === 'object' &&
      obj.message !== null &&
      (obj.message as Record<string, unknown>).role === 'assistant'
  );
  const needsOmpUsageEstimation =
    ompAssistantRecords.length > 0 &&
    ompAssistantRecords.every(({ obj }) => {
      const m = obj.message as Record<string, unknown>;
      const u = (m.usage as Record<string, unknown> | undefined) ?? {};
      return (
        Number(u.input ?? 0) === 0 &&
        Number(u.cacheRead ?? 0) === 0 &&
        Number(u.output ?? 0) === 0
      );
    });
  const estimatedByIdx = needsOmpUsageEstimation
    ? estimateOmpZeroUsageTurnTokens(parsedRecords.map((r) => r.obj))
    : null;

  const events: RawTurnEvent[] = [];
  const pendingToolEventsByCallId = new Map<string, RawTurnEvent>();
  let stepCounter = 0;
  for (let recPos = 0; recPos < parsedRecords.length; recPos += 1) {
    const parsed = parsedRecords[recPos].obj;

    const stepUpdate = parsed.step_update as Record<string, unknown> | undefined;
    if (
      parsed.event === 'init' ||
      parsed.event === 'result' ||
      parsed.type === 'title' ||
      parsed.type === 'model_change' ||
      parsed.type === 'thinking_level_change' ||
      parsed.type === 'model_preset' ||
      parsed.type === 'custom' ||
      parsed.type === 'custom_message' ||
      parsed.type === 'model_usage' ||
      parsed.type === 'session' ||
      parsed.type === 'turn/start' ||
      parsed.type === 'turn/end' ||
      parsed.type === 'step/start' ||
      parsed.type === 'step/end' ||
      parsed.type === 'permission/preset' ||
      parsed.type === 'sandbox/mode' ||
      parsed.type === 'approval/policy' ||
      parsed.type === 'request/header' ||
      parsed.type === 'request/context' ||
      parsed.type === 'session/title' ||
      parsed.type === 'session-log-deepseek/delivery-accepted' ||
      parsed.type === 'job/registered' ||
      parsed.type === 'job/settled' ||
      parsed.type === 'agent/inbox/spliced'
    ) {
      continue;
    }
    if (parsed.type === 'tool/result') {
      const resData =
        parsed.data && typeof parsed.data === 'object'
          ? (parsed.data as Record<string, unknown>)
          : undefined;
      const resMsg = resData?.message as Record<string, unknown> | undefined;
      const callId =
        typeof resMsg?.toolCallId === 'string'
          ? resMsg.toolCallId
          : typeof resData?.callId === 'string'
            ? resData.callId
            : undefined;
      const isResultError = Boolean(
        resMsg?.isError === true ||
          resData?.isError === true ||
          String(resData?.status ?? '').toLowerCase() === 'error'
      );
      if (callId) {
        const pending = pendingToolEventsByCallId.get(callId);
        if (pending && isResultError) {
          pending.toolError = true;
        }
        pendingToolEventsByCallId.delete(callId);
      }
      continue;
    }
    if (parsed.type === 'tool_result' && typeof parsed.callId === 'string') {
      const pending = pendingToolEventsByCallId.get(parsed.callId);
      if (pending) {
        const st = String(parsed.status ?? '').toLowerCase();
        if (parsed.isError === true || st === 'error' || st === 'failed') {
          pending.toolError = true;
        }
        pendingToolEventsByCallId.delete(parsed.callId);
        continue;
      }
    }
    if (stepUpdate && stepUpdate.state === 'ACTIVE') {
      continue;
    }

    const evObj = stepUpdate ?? parsed;

    stepCounter += 1;
    const stepIndex =
      typeof evObj.step_index === 'number'
        ? evObj.step_index
        : typeof evObj.stepIndex === 'number'
          ? evObj.stepIndex
          : stepCounter;

    const dshData =
      parsed.data && typeof parsed.data === 'object'
        ? (parsed.data as Record<string, unknown>)
        : undefined;
    const msg =
      (evObj.message as Record<string, unknown> | undefined) ??
      (dshData?.message as Record<string, unknown> | undefined);
    const resp = evObj.response as Record<string, unknown> | undefined;
    const payload = evObj.payload as Record<string, unknown> | undefined;
    const payloadModels = Array.isArray(payload?.models)
      ? (payload.models[0] as Record<string, unknown> | undefined)
      : undefined;
    const part = evObj.part as Record<string, unknown> | undefined;
    const partTokens = part?.tokens as Record<string, unknown> | undefined;
    const partCache = partTokens?.cache as Record<string, unknown> | undefined;
    const partState = part?.state as Record<string, unknown> | undefined;
    const toolInfo = evObj.tool_info as Record<string, unknown> | undefined;
    const usage =
      (evObj.usage as Record<string, unknown> | undefined) ??
      (dshData?.usage as Record<string, unknown> | undefined) ??
      (msg?.usage as Record<string, unknown> | undefined) ??
      (resp?.usage as Record<string, unknown> | undefined) ??
      payloadModels ??
      partTokens ??
      {};
    const estimatedTurn = estimatedByIdx?.get(recPos);
    const cachedInputTokens =
      estimatedTurn?.cachedInput ??
      Number(
        usage.cache_read_input_tokens ??
          usage.cached_input_tokens ??
          usage.cached_tokens ??
          usage.cacheReadTokens ??
          usage.cacheRead ??
          usage.cache_read_tokens ??
          partCache?.read ??
          evObj.cache_read_tokens ??
          0
      );

    const rawInput = Number(
      usage.input_tokens ??
        usage.inputTokens ??
        usage.prompt_tokens ??
        usage.uncachedInputTokens ??
        usage.input ??
        0
    );
    const rawOutputForTotalCheck = Number(
      usage.output_tokens ??
        usage.completion_tokens ??
        usage.outputTokens ??
        usage.output ??
        0
    );
    const reportedTotalTokens = Number(usage.totalTokens ?? usage.total_tokens ?? NaN);
    const inputAlreadyUncached =
      Number.isFinite(reportedTotalTokens) &&
      reportedTotalTokens === rawInput + cachedInputTokens + rawOutputForTotalCheck;
    const hasInclusiveInput =
      !inputAlreadyUncached &&
      (usage.cached_input_tokens !== undefined ||
        usage.cached_tokens !== undefined ||
        usage.cacheReadTokens !== undefined);
    const uncachedInputTokens =
      estimatedTurn?.uncachedInput ??
      Number(
        usage.uncached_input_tokens ??
          (hasInclusiveInput && rawInput >= cachedInputTokens
            ? rawInput - cachedInputTokens
            : rawInput)
      );

    const thinkingTokens =
      estimatedTurn?.thinking ??
      Number(
        usage.reasoning_tokens ??
          usage.reasoningTokens ??
          usage.thinking_tokens ??
          usage.thinkingTokens ??
          usage.reasoning ??
          (
            usage.output_tokens_details as Record<string, unknown> | undefined
          )?.reasoning_tokens ??
          0
      );

    const rawOutput = Number(
      usage.output_tokens ??
        usage.completion_tokens ??
        usage.outputTokens ??
        usage.output ??
        0
    );
    // OpenCode step_finish reports visible output and reasoning tokens separately
    const outputTokens =
      estimatedTurn?.output ??
      (String(evObj.type ?? '') === 'step_finish' ? rawOutput + thinkingTokens : rawOutput);

    let role: RawTurnEvent['role'] = 'system';
    const rawType = String(
      msg?.role ?? evObj.payload_type ?? evObj.step_type ?? evObj.type ?? evObj.role ?? ''
    ).toLowerCase();
    if (
      rawType.includes('assistant') ||
      rawType.includes('agent_response') ||
      rawType.includes('planner_response') ||
      rawType.includes('turn.completed') ||
      rawType.includes('run.usage') ||
      rawType === 'step_finish' ||
      outputTokens > 0 ||
      uncachedInputTokens > 0
    ) {
      role = 'assistant';
    } else if (rawType.includes('tool')) {
      role = 'tool';
    } else if (rawType.includes('user')) {
      role = 'user';
    }

    const toolName =
      typeof evObj.tool_name === 'string'
        ? evObj.tool_name
        : typeof evObj.tool === 'string'
          ? evObj.tool
          : parsed.type === 'tool/call' && typeof dshData?.name === 'string'
            ? dshData.name
            : typeof part?.tool === 'string'
              ? part.tool
              : typeof msg?.toolName === 'string'
                ? msg.toolName
                : undefined;
    const toolOutput = typeof toolInfo?.output === 'string' ? toolInfo.output : '';
    const toolExitMatch = toolOutput.match(/Command exited with code (\d+)/);
    const hasNonZeroCommandExit = Boolean(toolExitMatch && toolExitMatch[1] !== '0');
    const toolError = Boolean(
      evObj.isError === true ||
        evObj.is_error === true ||
        msg?.isError === true ||
        String(evObj.status ?? '').toLowerCase() === 'error' ||
        String(evObj.state ?? '').toLowerCase() === 'error' ||
        Boolean(toolInfo?.error) ||
        String(partState?.status ?? '').toLowerCase() === 'error' ||
        hasNonZeroCommandExit
    );
    const turnEvent: RawTurnEvent = {
      stepIndex,
      timestamp: typeof evObj.timestamp === 'string' ? evObj.timestamp : undefined,
      role,
      uncachedInputTokens,
      cachedInputTokens,
      outputTokens,
      thinkingTokens,
      toolName,
      toolError,
      commitMessage:
        typeof evObj.commitMessage === 'string' ? evObj.commitMessage : undefined,
    };
    if (parsed.type === 'tool/call' && typeof dshData?.callId === 'string') {
      pendingToolEventsByCallId.set(dshData.callId, turnEvent);
    } else if (parsed.type === 'tool_call' && typeof parsed.callId === 'string') {
      pendingToolEventsByCallId.set(parsed.callId, turnEvent);
    }
    events.push(turnEvent);
  }

  return events;
}

function formatCompactTokens(n: number): string {
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(2)}M`;
  }
  if (n >= 1_000) {
    return `${(n / 1_000).toFixed(1)}k`;
  }
  return `${n}`;
}

export const MAX_COMMIT_LOG_ENTRIES = 25;

export function countNonInitCommits(
  commits: Array<{ hash: string; relativeTime?: string; author?: string; message: string }>
): number {
  return commits.filter(
    (c, idx, arr) => !(idx === arr.length - 1 && /^init$/i.test(c.message.trim()))
  ).length;
}

export function derivePlanCompletionFromCommits(
  commits?: Array<{ hash: string; relativeTime?: string; author?: string; message: string }>,
  taskId: string = DEFAULT_BENCHMARK_TASK_ID
): Record<string, boolean> {
  const stageIds = getStageIdsForTask(taskId);
  const resolvedStageIds =
    stageIds.length > 0 ? stageIds : ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7'];
  const planCompletion: Record<string, boolean> = Object.fromEntries(
    resolvedStageIds.map((id) => [id, false])
  );
  if (commits) {
    for (const c of commits) {
      const st = matchCommitStageId(c.message, resolvedStageIds);
      if (st && st in planCompletion) {
        planCompletion[st] = true;
      }
    }
  }
  return planCompletion;
}

export function buildRunRecordFromEvents(opts: {
  events: RawTurnEvent[];
  category?: BenchmarkCategoryId | string;
  taskId?: string;
  codingHarness: string;
  model: string;
  effort?: string;
  provider: string;
  timestamp: string;
  durationMinutes: number;
  costUsd?: number;
  planCompletion?: Record<string, boolean>;
  agentPlanCompletion?: Record<string, boolean>;
  commits?: Array<{ hash: string; relativeTime?: string; author?: string; message: string }>;
}): RunRecordData {
  const { events, codingHarness, model, effort, provider, timestamp, durationMinutes } = opts;
  if (opts.category !== undefined && !isBenchmarkCategoryId(opts.category)) {
    throw new Error(
      `Invalid category "${opts.category}": expected one of ${BENCHMARK_CATEGORY_IDS.join(', ')}.`
    );
  }
  const taskId = resolveRunTaskId({ taskId: opts.taskId });
  const category = resolveRunCategory(
    { category: opts.category as BenchmarkCategoryId | undefined, taskId },
    taskId
  );
  const planCompletion =
    opts.planCompletion ?? derivePlanCompletionFromCommits(opts.commits, taskId);

  let uncachedInput = 0;
  let cachedInput = 0;
  let output = 0;
  let thinking = 0;
  let llmCalls = 0;
  let peakTokens = 0;
  let minTokens = Infinity;

  const toolCounts = new Map<string, { total: number; done: number; error: number }>();

  for (const ev of events) {
    if (ev.role === 'assistant' && (ev.uncachedInputTokens > 0 || ev.cachedInputTokens > 0 || ev.outputTokens > 0)) {
      llmCalls += 1;
      uncachedInput += ev.uncachedInputTokens;
      cachedInput += ev.cachedInputTokens;
      output += ev.outputTokens;
      thinking += ev.thinkingTokens;
      const turnPrompt = ev.uncachedInputTokens + ev.cachedInputTokens;
      if (turnPrompt > peakTokens) peakTokens = turnPrompt;
      if (turnPrompt > 0 && turnPrompt < minTokens) minTokens = turnPrompt;
    }
    if (ev.toolName) {
      const cur = toolCounts.get(ev.toolName) ?? { total: 0, done: 0, error: 0 };
      cur.total += 1;
      if (ev.toolError) cur.error += 1;
      else cur.done += 1;
      toolCounts.set(ev.toolName, cur);
    }
  }

  const total = uncachedInput + cachedInput + output;
  const totalPrompt = uncachedInput + cachedInput;
  const cacheHitRatePct =
    totalPrompt > 0 ? Number(((cachedInput / totalPrompt) * 100).toFixed(2)) : 0;

  if (opts.costUsd !== undefined && (!Number.isFinite(opts.costUsd) || opts.costUsd < 0)) {
    throw new Error(`Invalid costUsd "${opts.costUsd}": expected a non-negative finite number.`);
  }

  const econ = computeCostEconometrics(
    { uncachedInput, cachedInput, output, thinking, total },
    model,
    opts.costUsd ?? 0,
    timestamp
  );
  if (!econ.profile && opts.costUsd === undefined) {
    throw new Error(
      `Model "${model}" is not in MODEL_PRICING_CATALOG. Add its pricing profile to src/data/pricing.ts or pass an explicit costUsd (CLI: --cost <usd>).`
    );
  }
  const costUsd = Number((opts.costUsd ?? econ.billedCostUsd).toFixed(2));
  const plan = getPlanStats(planCompletion);

  const toolBreakdown = [...toolCounts.entries()]
    .map(([tool, stats]) => ({ tool, ...stats }))
    .sort((a, b) => b.total - a.total);
  const toolTotal = toolBreakdown.reduce((s, b) => s + b.total, 0);
  const toolDone = toolBreakdown.reduce((s, b) => s + b.done, 0);
  const toolError = toolBreakdown.reduce((s, b) => s + b.error, 0);

  const agentCommitsCount = opts.commits ? countNonInitCommits(opts.commits) : undefined;
  const storedCommitLog = opts.commits
    ? opts.commits.slice(0, MAX_COMMIT_LOG_ENTRIES)
    : undefined;
  const claimedPlan = opts.agentPlanCompletion
    ? getPlanStats(opts.agentPlanCompletion)
    : plan;
  const unverifiedSlices = opts.agentPlanCompletion
    ? Object.keys(planCompletion).filter(
        (k) => Boolean(opts.agentPlanCompletion?.[k]) && !planCompletion[k]
      )
    : [];

  return {
    category,
    taskId,
    timestamp,
    codingHarness,
    model,
    ...(effort ? { effort } : {}),
    provider,
    durationMinutes,
    costUsd,
    commits: agentCommitsCount,
    planCompletion,
    ...(opts.agentPlanCompletion ? { agentPlanCompletion: opts.agentPlanCompletion } : {}),
    tokens: {
      input: formatCompactTokens(uncachedInput),
      cachedInput: formatCompactTokens(cachedInput),
      output: formatCompactTokens(output),
      ...(thinking > 0 ? { thinking: formatCompactTokens(thinking) } : {}),
      total: formatCompactTokens(total),
      cacheHitRate: `${cacheHitRatePct.toFixed(2)}%`,
    },
    tokenCounts: {
      uncachedInput,
      cachedInput,
      output,
      ...(thinking > 0 ? { thinking } : {}),
      total,
      cacheHitRatePct,
    },
    contextWindow: `${formatCompactTokens(peakTokens)} peak (${minTokens < Infinity ? minTokens.toLocaleString('en-US') : 0} → ${peakTokens.toLocaleString('en-US')} tokens)`,
    contextMetrics: {
      ...(minTokens < Infinity ? { minTokens } : {}),
      peakTokens,
    },
    verification: {
      holdoutPassed: plan.completed,
      holdoutTotal: plan.total,
      holdoutVerdict:
        plan.ratio === 1 ? 'full-pass' : plan.completed > 0 ? 'partial-pass' : 'zero-pass',
      agentClaimedPassed: claimedPlan.completed,
      agentClaimedTotal: claimedPlan.total,
      ...(unverifiedSlices.length > 0 ? { unverifiedSlices } : {}),
    },
    calls: {
      llmCalls,
      toolCalls: {
        total: toolTotal,
        done: toolDone,
        error: toolError,
        breakdown: toolBreakdown,
      },
    },
    ...(storedCommitLog ? { commitLog: storedCommitLog } : {}),
  };
}

/**
 * Enriches an existing RunRecordData object with exact numeric `tokenCounts`,
 * `contextMetrics`, and `verification` fields while preserving all existing keys.
 */
export function enrichRunRecord(d: RunRecordData): RunRecordData {
  const exactTokens = extractExactTokens(d);
  const context = extractContextTelemetry(d);
  const plan = getPlanStats(d.planCompletion);
  const claimedPlan = d.agentPlanCompletion
    ? getPlanStats(d.agentPlanCompletion)
    : plan;
  const unverifiedSlices = d.agentPlanCompletion
    ? Object.keys(d.planCompletion).filter(
        (k) => Boolean(d.agentPlanCompletion?.[k]) && !d.planCompletion[k]
      )
    : d.verification?.unverifiedSlices ?? [];

  const tokenCounts: NonNullable<RunRecordData['tokenCounts']> = {
    uncachedInput: exactTokens.uncachedInput,
    cachedInput: exactTokens.cachedInput,
    output: exactTokens.output,
    ...(exactTokens.thinking > 0 ? { thinking: exactTokens.thinking } : {}),
    total: exactTokens.total,
    cacheHitRatePct: exactTokens.cacheHitRatePct,
  };

  const contextMetrics: RunRecordData['contextMetrics'] =
    context.peakTokens !== null
      ? {
          ...(context.minTokens !== null ? { minTokens: context.minTokens } : {}),
          ...(context.avgTokens !== null ? { avgTokens: context.avgTokens } : {}),
          peakTokens: context.peakTokens,
          ...(context.windowLimitTokens !== null
            ? { windowLimitTokens: context.windowLimitTokens }
            : {}),
          ...(context.peakUtilizationPct !== null
            ? { peakUtilizationPct: context.peakUtilizationPct }
            : {}),
        }
      : undefined;

  const verification: NonNullable<RunRecordData['verification']> = {
    holdoutPassed: plan.completed,
    holdoutTotal: plan.total,
    holdoutVerdict:
      plan.ratio === 1 ? 'full-pass' : plan.completed > 0 ? 'partial-pass' : 'zero-pass',
    agentClaimedPassed: d.verification?.agentClaimedPassed ?? claimedPlan.completed,
    agentClaimedTotal: d.verification?.agentClaimedTotal ?? claimedPlan.total,
    ...(unverifiedSlices.length > 0 ? { unverifiedSlices } : {}),
    ...(d.tests
      ? {
          agentSuitePassed: d.tests.passed,
          agentSuiteTotal: d.tests.total,
        }
      : {}),
  };

  // Preserve logical key order for readable git diffs (only emit category/taskId if already present on disk)
  const result: RunRecordData = {
    ...(d.published !== undefined ? { published: d.published } : {}),
    ...(d.category !== undefined ? { category: d.category } : {}),
    ...(d.taskId !== undefined ? { taskId: d.taskId } : {}),
    timestamp: d.timestamp,
    codingHarness: d.codingHarness,
    model: d.model,
    ...(d.effort !== undefined ? { effort: d.effort } : {}),
    provider: d.provider,
    durationMinutes: d.durationMinutes,
    costUsd: d.costUsd,
    ...(d.commits !== undefined ? { commits: d.commits } : {}),
    ...(d.tests !== undefined ? { tests: d.tests } : {}),
    planCompletion: d.planCompletion,
    ...(d.agentPlanCompletion !== undefined
      ? { agentPlanCompletion: d.agentPlanCompletion }
      : {}),
    verification,
    ...(d.interface !== undefined ? { interface: d.interface } : {}),
    ...(d.tokens !== undefined ? { tokens: d.tokens } : {}),
    tokenCounts,
    ...(d.contextWindow !== undefined ? { contextWindow: d.contextWindow } : {}),
    ...(contextMetrics !== undefined ? { contextMetrics } : {}),
    ...(d.calls !== undefined ? { calls: d.calls } : {}),
    ...(d.commitLog !== undefined ? { commitLog: d.commitLog } : {}),
    ...(d.costBreakdown !== undefined ? { costBreakdown: d.costBreakdown } : {}),
    ...(d.sliceBreakdown !== undefined ? { sliceBreakdown: d.sliceBreakdown } : {}),
    ...(d.notes !== undefined ? { notes: d.notes } : {}),
    ...(d.notesDetails !== undefined ? { notesDetails: d.notesDetails } : {}),
    ...(d.screenshots !== undefined ? { screenshots: d.screenshots } : {}),
  };

  return result;
}

export function syncRunsDirectory(runsDir: string): { updated: number; files: string[] } {
  const files = fs
    .readdirSync(runsDir)
    .filter((f) => f.endsWith('.json'))
    .sort();
  let updated = 0;

  for (const file of files) {
    const fullPath = path.join(runsDir, file);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const data = JSON.parse(raw) as RunRecordData;
    const enriched = enrichRunRecord(data);
    const formatted = `${JSON.stringify(enriched, null, 2)}\n`;
    if (formatted !== raw) {
      fs.writeFileSync(fullPath, formatted, 'utf8');
      updated += 1;
    }
  }

  return { updated, files };
}

export function readGitCommitsFromRepo(repoDir: string) {
  try {
    const out = execFileSync(
      'git',
      ['-C', repoDir, 'log', '--pretty=format:%h|%cr|%an|%s'],
      { encoding: 'utf8' }
    );
    return out
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const [hash, relativeTime, author, ...msgParts] = line.split('|');
        return {
          hash: hash.trim(),
          relativeTime: relativeTime.trim(),
          author: author.trim(),
          message: msgParts.join('|').trim(),
        };
      });
  } catch {
    return undefined;
  }
}

export function readPlanCheckboxesFromRepo(
  repoDir: string,
  taskId: string = DEFAULT_BENCHMARK_TASK_ID
): Record<string, boolean> | undefined {
  try {
    const candidateRelPaths =
      taskId === 'capy-bench-scaling-v1'
        ? ['docs/milestones/milestone-2/PLAN.md', 'PLAN.md']
        : ['PLAN.md', 'docs/milestones/milestone-1/PLAN.md'];
    const planPath = candidateRelPaths
      .map((rel) => path.join(repoDir, rel))
      .find((full) => fs.existsSync(full));
    if (!planPath) return undefined;
    const raw = fs.readFileSync(planPath, 'utf8');
    const stageIds = getStageIdsForTask(taskId);
    const resolvedStageIds =
      stageIds.length > 0 ? stageIds : ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7'];
    const result: Record<string, boolean> = {};
    for (const key of resolvedStageIds) {
      const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      result[key] = new RegExp(`- \\[[xX]\\] \\*\\*${escapedKey}\\.`).test(raw);
    }
    return result;
  } catch {
    return undefined;
  }
}

export function resolveIngestTargetFromArgs(args: readonly string[]): {
  category: BenchmarkCategoryId;
  taskId: string;
} {
  const getArg = (flag: string): string | undefined => {
    const idx = args.indexOf(flag);
    return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : undefined;
  };
  const rawCategory = getArg('--category');
  if (rawCategory !== undefined && !isBenchmarkCategoryId(rawCategory)) {
    throw new Error(
      `Invalid --category "${rawCategory}": expected one of ${BENCHMARK_CATEGORY_IDS.join(', ')}.`
    );
  }
  const taskId = resolveRunTaskId({ taskId: getArg('--task') });
  const category = resolveRunCategory({ category: rawCategory, taskId }, taskId);
  return { category, taskId };
}

// CLI entry point
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const runsDir = path.resolve(process.cwd(), 'src/content/runs');

  if (args.includes('--sync') || args.includes('--backfill') || args.length === 0) {
    const res = syncRunsDirectory(runsDir);
    console.log(
      `[ingest-run] Synced ${res.files.length} run records (${res.updated} updated with exact numeric telemetry).`
    );
    process.exit(0);
  }

  const getArg = (flag: string): string | undefined => {
    const idx = args.indexOf(flag);
    return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : undefined;
  };

  const transcriptPath = getArg('--transcript');
  if (!transcriptPath) {
    console.error(
      'Usage: node --experimental-strip-types scripts/ingest-run.ts [--sync] | [--transcript <events.jsonl> --harness <name> --model <name> --provider <name> --duration <min> [--category <systems|scaling|backend|frontend|design>] [--task <taskId>] [--cost <usd>] [--repo <dir>] [--out <file.json>]]'
    );
    process.exit(2);
  }

  const { category, taskId } = resolveIngestTargetFromArgs(args);
  const content = fs.readFileSync(path.resolve(transcriptPath), 'utf8');
  const events = parseRawTranscriptJsonl(content);
  const repoDir = getArg('--repo');
  const commits = repoDir ? readGitCommitsFromRepo(path.resolve(repoDir)) : undefined;
  const agentPlanCompletion = repoDir
    ? readPlanCheckboxesFromRepo(path.resolve(repoDir), taskId)
    : undefined;
  const planCompletion = derivePlanCompletionFromCommits(commits, taskId);
  const costArg = getArg('--cost');
  const costUsd = costArg !== undefined ? Number(costArg) : undefined;

  const record = buildRunRecordFromEvents({
    events,
    category,
    taskId,
    codingHarness: getArg('--harness') ?? 'Unknown Harness',
    model: getArg('--model') ?? 'unknown-model',
    effort: getArg('--effort'),
    provider: getArg('--provider') ?? 'Unknown',
    timestamp: getArg('--timestamp') ?? new Date().toISOString(),
    durationMinutes: Number(getArg('--duration') ?? 0),
    ...(costUsd !== undefined ? { costUsd } : {}),
    planCompletion,
    ...(agentPlanCompletion ? { agentPlanCompletion } : {}),
    commits,
  });

  const outPath = getArg('--out');
  if (outPath) {
    const resolvedOut = path.resolve(outPath);
    fs.writeFileSync(resolvedOut, `${JSON.stringify(record, null, 2)}\n`, 'utf8');
    console.log(`[ingest-run] Wrote ingested run record to ${outPath}`);

    if (args.includes('--capture-screenshots') && category === 'design' && repoDir) {
      const runId = path.basename(resolvedOut, '.json');
      const captureScript = path.resolve(process.cwd(), 'scripts/capture-m5-screenshots.py');
      execFileSync(
        'python3',
        [
          captureScript,
          '--run-dir',
          path.resolve(repoDir),
          '--run-id',
          runId,
          '--update-json',
          resolvedOut,
        ],
        { stdio: 'inherit' }
      );
    }
  } else {
    console.log(JSON.stringify(record, null, 2));
  }
}
