import {
  ACTIVE_BENCHMARK_CATEGORIES,
  BENCHMARK_CATEGORIES,
  type BenchmarkCategoryDefinition,
  type BenchmarkCategoryId,
} from '../data/benchmark.ts';
import {
  getRunLensCost,
  placeScatterLabels,
  type AnalyzedRun,
  type PlacedScatterLabel,
  type PricingLens,
  type ScatterLabelInput,
} from './telemetry.ts';
import { formatShortCostTick } from './frontier-chart.ts';

export type SweepAxisView = 'cost-slices' | 'duration-slices' | 'cost-duration';

export type SweepCrownKey =
  | 'accuracy'
  | 'high-accuracy-speed'
  | 'value'
  | 'raw-speed';

export interface SweepTrackCell {
  categoryId: BenchmarkCategoryId;
  milestone: string;
  label: string;
  accent: BenchmarkCategoryDefinition['accent'];
  runId: string;
  completed: number;
  total: number;
  ratio: number;
  durationMinutes: number;
  billedCostUsd: number;
  standardCostUsd: number;
  uncachedCostUsd: number;
  lensCostUsd: number;
  effort: string;
  timestamp: string;
}

export interface SweepDominanceEdge {
  dominatorId: string;
  dominatorModel: string;
  dominatorIsFrontier: boolean;
  dominatorCostPerSlice: number;
  victimId: string;
  victimModel: string;
  slicesDelta: number;
  speedRatio: number;
  costRatio: number;
  costPerSliceRatio: number;
  summaryLabel: string;
}

export interface SweepRecord {
  id: string;
  key: string;
  model: string;
  harness: string;
  harnessSlug: string;
  effort: string;
  provider: string;
  tracks: Record<BenchmarkCategoryId, SweepTrackCell>;
  totalPassed: number;
  totalStages: number;
  completionRatio: number;
  totalDurationMinutes: number;
  billedCostUsd: number;
  standardCostUsd: number;
  uncachedCostUsd: number;
  lensCostUsd: number;
  costPerSlice: number;
  isZeroCostPromo: boolean;
  isFrontier: boolean;
  dominatedBy: SweepDominanceEdge[];
  dominates: SweepDominanceEdge[];
  crowns: SweepCrownKey[];
}

export interface SweepCrownCard {
  keys: SweepCrownKey[];
  sweepId: string;
  model: string;
  harness: string;
  effort: string;
  accent: 'acid' | 'violet' | 'mint' | 'sky';
  badgeLabel: string;
  proofHook: string;
  totalPassed: number;
  totalStages: number;
  totalDurationMinutes: number;
  lensCostUsd: number;
  costPerSlice: number;
  tracks: SweepTrackCell[];
}

export interface SweepAnalysis {
  lens: PricingLens;
  sweeps: SweepRecord[];
  frontierSweeps: SweepRecord[];
  dominatedSweeps: SweepRecord[];
  crowns: SweepCrownCard[];
  partialMultiTrackCount: number;
}

export interface SweepPlotPoint {
  id: string;
  sweep: SweepRecord;
  cx: number;
  cy: number;
  inPromoGutter: boolean;
  onActiveEnvelope: boolean;
  thirdAxisTag: string;
}

export interface SweepAxisTick {
  value: number;
  pos: number;
  label: string;
}

export interface SweepPlotModel {
  width: number;
  height: number;
  padL: number;
  padR: number;
  padT: number;
  padB: number;
  paidXStart: number;
  promoGutterCenter: number | null;
  promoBreakX: number | null;
  view: SweepAxisView;
  lens: PricingLens;
  xLabel: string;
  yLabel: string;
  idealHint: string;
  points: SweepPlotPoint[];
  envelopeIds: string[];
  envelopeStepPath: string;
  xTicks: SweepAxisTick[];
  yTicks: SweepAxisTick[];
  labels: PlacedScatterLabel[];
}

const CHART_W = 960;
const CHART_H = 480;
const PAD_L = 78;
const PAD_R = 36;
const PAD_T = 40;
const PAD_B = 58;

const LOG_COST_TICKS = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 50, 100];
const LOG_DUR_TICKS = [30, 60, 90, 120, 180, 240, 360, 600];

const CROWN_META: Record<
  SweepCrownKey,
  { label: string; accent: 'acid' | 'violet' | 'mint' | 'sky' }
> = {
  accuracy: { label: 'Accuracy', accent: 'acid' },
  'high-accuracy-speed': { label: 'High-Accuracy Speed', accent: 'violet' },
  value: { label: 'Cost / Value', accent: 'mint' },
  'raw-speed': { label: 'Raw Speed', accent: 'sky' },
};

function normalizeEffort(effort: string | undefined): string {
  const raw = (effort ?? 'Standard').trim();
  if (!raw) return 'Standard';
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function formatRatio(ratio: number): string {
  if (!Number.isFinite(ratio)) return '∞';
  if (ratio >= 100) return `${Math.round(ratio)}×`;
  if (ratio >= 10) return `${ratio.toFixed(1).replace(/\.0$/, '')}×`;
  return `${ratio.toFixed(1)}×`;
}

export function formatCostPerSlice(costPerSlice: number): string {
  if (!Number.isFinite(costPerSlice)) return 'n/a';
  if (costPerSlice === 0) return '$0.00/slice';
  if (costPerSlice < 0.1) return `$${costPerSlice.toFixed(3)}/slice`;
  return `$${costPerSlice.toFixed(2)}/slice`;
}

export function formatDominanceSummary(edge: {
  slicesDelta: number;
  speedRatio: number;
  costRatio: number;
  costPerSliceRatio: number;
}): string {
  const parts: string[] = [];
  if (edge.slicesDelta > 0) {
    parts.push(`+${edge.slicesDelta} ${edge.slicesDelta === 1 ? 'slice' : 'slices'}`);
  }
  if (Number.isFinite(edge.speedRatio) && edge.speedRatio >= 1.05) {
    parts.push(`${formatRatio(edge.speedRatio)} faster`);
  }
  if (Number.isFinite(edge.costPerSliceRatio) && edge.costPerSliceRatio >= 1.05) {
    parts.push(`${formatRatio(edge.costPerSliceRatio)} cheaper/slice`);
  } else if (Number.isFinite(edge.costRatio) && edge.costRatio >= 1.05) {
    parts.push(`${formatRatio(edge.costRatio)} cheaper`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'Matches or beats on all 3 axes';
}

export function strictlyDominates3D(
  a: Pick<SweepRecord, 'totalPassed' | 'totalDurationMinutes' | 'lensCostUsd'>,
  b: Pick<SweepRecord, 'totalPassed' | 'totalDurationMinutes' | 'lensCostUsd'>
): boolean {
  const noWorse =
    a.totalPassed >= b.totalPassed &&
    a.totalDurationMinutes <= b.totalDurationMinutes &&
    a.lensCostUsd <= b.lensCostUsd;
  if (!noWorse) return false;
  return (
    a.totalPassed > b.totalPassed ||
    a.totalDurationMinutes < b.totalDurationMinutes ||
    a.lensCostUsd < b.lensCostUsd
  );
}

function buildDominanceEdge(
  dominator: SweepRecord,
  victim: SweepRecord
): SweepDominanceEdge {
  const slicesDelta = dominator.totalPassed - victim.totalPassed;
  const speedRatio =
    dominator.totalDurationMinutes > 0
      ? victim.totalDurationMinutes / dominator.totalDurationMinutes
      : Infinity;
  const costRatio =
    dominator.lensCostUsd > 0
      ? victim.lensCostUsd / dominator.lensCostUsd
      : victim.lensCostUsd > 0
        ? Infinity
        : 1;
  const costPerSliceRatio =
    Number.isFinite(dominator.costPerSlice) &&
    dominator.costPerSlice > 0 &&
    Number.isFinite(victim.costPerSlice)
      ? victim.costPerSlice / dominator.costPerSlice
      : Infinity;

  return {
    dominatorId: dominator.id,
    dominatorModel: dominator.model,
    dominatorIsFrontier: dominator.isFrontier,
    dominatorCostPerSlice: dominator.costPerSlice,
    victimId: victim.id,
    victimModel: victim.model,
    slicesDelta,
    speedRatio,
    costRatio,
    costPerSliceRatio,
    summaryLabel: formatDominanceSummary({
      slicesDelta,
      speedRatio,
      costRatio,
      costPerSliceRatio,
    }),
  };
}

function buildProofHook(keys: SweepCrownKey[], sweep: SweepRecord, allSweeps: SweepRecord[]): string {
  const primary = keys[0];
  if (primary === 'accuracy') {
    const perfect = sweep.totalPassed === sweep.totalStages;
    return perfect
      ? `Only ${sweep.totalPassed}/${sweep.totalStages} zero-miss sweep across all 5 milestones.`
      : `Highest verified accuracy at ${sweep.totalPassed}/${sweep.totalStages} slices.`;
  }
  if (primary === 'high-accuracy-speed') {
    const accLeader = [...allSweeps].sort(
      (a, b) => b.totalPassed - a.totalPassed || a.totalDurationMinutes - b.totalDurationMinutes
    )[0];
    if (accLeader && accLeader.id !== sweep.id && sweep.totalDurationMinutes > 0) {
      const speedup = accLeader.totalDurationMinutes / sweep.totalDurationMinutes;
      return `${formatRatio(speedup)} faster than ${accLeader.model} with only ${accLeader.totalPassed - sweep.totalPassed} fewer slice${accLeader.totalPassed - sweep.totalPassed === 1 ? '' : 's'}.`;
    }
    return `Fastest high-accuracy sweep at ${sweep.totalDurationMinutes}m.`;
  }
  if (primary === 'value') {
    const priciest = [...allSweeps]
      .filter((s) => Number.isFinite(s.costPerSlice))
      .sort((a, b) => b.costPerSlice - a.costPerSlice)[0];
    if (
      priciest &&
      priciest.id !== sweep.id &&
      Number.isFinite(sweep.costPerSlice) &&
      sweep.costPerSlice > 0
    ) {
      const ratio = priciest.costPerSlice / sweep.costPerSlice;
      return `${formatRatio(ratio)} cheaper per passed slice than ${priciest.model}.`;
    }
    return `Lowest cost per passed slice at ${formatCostPerSlice(sweep.costPerSlice)}.`;
  }
  const slowest = [...allSweeps].sort(
    (a, b) => b.totalDurationMinutes - a.totalDurationMinutes
  )[0];
  if (slowest && slowest.id !== sweep.id && sweep.totalDurationMinutes > 0) {
    return `Fastest 5-track clock overall (${formatRatio(slowest.totalDurationMinutes / sweep.totalDurationMinutes)} faster than ${slowest.model}).`;
  }
  return `Shortest combined wall-clock at ${sweep.totalDurationMinutes}m.`;
}

export function computeSweepAnalysis(
  allAnalyzedRuns: AnalyzedRun[],
  lens: PricingLens = 'billed'
): SweepAnalysis {
  const activeIds = ACTIVE_BENCHMARK_CATEGORIES.map((c) => c.id);
  const activeSet = new Set<BenchmarkCategoryId>(activeIds);

  const grouped = new Map<
    string,
    {
      model: string;
      harness: string;
      harnessSlug: string;
      effort: string;
      provider: string;
      byCat: Map<BenchmarkCategoryId, AnalyzedRun[]>;
    }
  >();

  for (const run of allAnalyzedRuns) {
    if (!activeSet.has(run.category)) continue;
    const effortNorm = normalizeEffort(run.data.effort);
    const key = `${run.data.codingHarness.toLowerCase()}::${run.data.model.toLowerCase()}::${effortNorm.toLowerCase()}`;
    let entry = grouped.get(key);
    if (!entry) {
      entry = {
        model: run.data.model,
        harness: run.displayHarness,
        harnessSlug: run.data.codingHarness,
        effort: effortNorm,
        provider: run.displayProvider,
        byCat: new Map(),
      };
      grouped.set(key, entry);
    }
    const list = entry.byCat.get(run.category) ?? [];
    list.push(run);
    entry.byCat.set(run.category, list);
  }

  let partialMultiTrackCount = 0;
  const sweeps: SweepRecord[] = [];

  for (const [key, entry] of grouped.entries()) {
    if (entry.byCat.size < activeIds.length) {
      if (entry.byCat.size >= 2) partialMultiTrackCount += 1;
      continue;
    }

    const tracks = {} as Record<BenchmarkCategoryId, SweepTrackCell>;
    let totalPassed = 0;
    let totalStages = 0;
    let totalDurationMinutes = 0;
    let billedCostUsd = 0;
    let standardCostUsd = 0;
    let uncachedCostUsd = 0;
    let lensCostUsd = 0;

    for (const catDef of ACTIVE_BENCHMARK_CATEGORIES) {
      const candidates = entry.byCat.get(catDef.id)!;
      // Pick best-ranked run (already ranked by analyzeAndRankRuns)
      const picked = candidates[0];
      const cellLensCost = getRunLensCost(picked, lens);
      tracks[catDef.id] = {
        categoryId: catDef.id,
        milestone: catDef.milestone,
        label: catDef.label,
        accent: catDef.accent,
        runId: picked.id,
        completed: picked.plan.completed,
        total: picked.plan.total,
        ratio: picked.plan.ratio,
        durationMinutes: picked.data.durationMinutes,
        billedCostUsd: picked.costMetrics.billedCostUsd,
        standardCostUsd: picked.costMetrics.standardApiCostUsd,
        uncachedCostUsd: picked.costMetrics.uncachedCounterfactualCostUsd,
        lensCostUsd: cellLensCost,
        effort: normalizeEffort(picked.data.effort),
        timestamp: picked.data.timestamp,
      };
      totalPassed += picked.plan.completed;
      totalStages += picked.plan.total;
      totalDurationMinutes += picked.data.durationMinutes;
      billedCostUsd += picked.costMetrics.billedCostUsd;
      standardCostUsd += picked.costMetrics.standardApiCostUsd;
      uncachedCostUsd += picked.costMetrics.uncachedCounterfactualCostUsd;
      lensCostUsd += cellLensCost;
    }

    const costPerSlice = totalPassed > 0 ? lensCostUsd / totalPassed : Infinity;

    sweeps.push({
      id: slugify(`${entry.harnessSlug}-${entry.model}-${entry.effort}`),
      key,
      model: entry.model,
      harness: entry.harness,
      harnessSlug: entry.harnessSlug,
      effort: entry.effort,
      provider: entry.provider,
      tracks,
      totalPassed,
      totalStages,
      completionRatio: totalStages > 0 ? totalPassed / totalStages : 0,
      totalDurationMinutes,
      billedCostUsd,
      standardCostUsd,
      uncachedCostUsd,
      lensCostUsd,
      costPerSlice,
      isZeroCostPromo: lensCostUsd <= 0,
      isFrontier: true,
      dominatedBy: [],
      dominates: [],
      crowns: [],
    });
  }

  // 1. Determine 3D Pareto frontier membership
  for (const s of sweeps) {
    const hasDominator = sweeps.some((other) => other.id !== s.id && strictlyDominates3D(other, s));
    s.isFrontier = !hasDominator;
  }

  // 2. Populate pairwise dominance edges
  for (const victim of sweeps) {
    const edges: SweepDominanceEdge[] = [];
    for (const dominator of sweeps) {
      if (dominator.id === victim.id) continue;
      if (strictlyDominates3D(dominator, victim)) {
        edges.push(buildDominanceEdge(dominator, victim));
      }
    }
    edges.sort(
      (a, b) =>
        Number(b.dominatorIsFrontier) - Number(a.dominatorIsFrontier) ||
        a.dominatorCostPerSlice - b.dominatorCostPerSlice ||
        b.slicesDelta - a.slicesDelta ||
        a.dominatorModel.localeCompare(b.dominatorModel)
    );
    victim.dominatedBy = edges;
  }

  for (const dominator of sweeps) {
    const victims: SweepDominanceEdge[] = [];
    for (const victim of sweeps) {
      if (victim.id === dominator.id) continue;
      if (strictlyDominates3D(dominator, victim)) {
        victims.push(buildDominanceEdge(dominator, victim));
      }
    }
    victims.sort(
      (a, b) =>
        b.costPerSliceRatio - a.costPerSliceRatio ||
        a.victimModel.localeCompare(b.victimModel)
    );
    dominator.dominates = victims;
  }

  // 3. Assign 4 Frontier Crowns (merging badges if one sweep wins multiple)
  const frontierPool = sweeps.filter((s) => s.isFrontier);
  const crownAssignments = new Map<string, SweepCrownKey[]>();
  const assignCrown = (sweep: SweepRecord | undefined, key: SweepCrownKey) => {
    if (!sweep) return;
    const list = crownAssignments.get(sweep.id) ?? [];
    if (!list.includes(key)) list.push(key);
    crownAssignments.set(sweep.id, list);
  };

  if (frontierPool.length > 0) {
    const accuracyLeader = [...frontierPool].sort(
      (a, b) =>
        b.totalPassed - a.totalPassed ||
        a.totalDurationMinutes - b.totalDurationMinutes ||
        a.lensCostUsd - b.lensCostUsd
    )[0];
    assignCrown(accuracyLeader, 'accuracy');

    const highAccFloor = Math.max(1, accuracyLeader.totalPassed - 2);
    const highAccCandidates = frontierPool.filter(
      (s) => s.totalPassed >= highAccFloor && s.id !== accuracyLeader.id
    );
    const highAccSpeedLeader =
      (highAccCandidates.length > 0 ? highAccCandidates : frontierPool)
        .slice()
        .sort(
          (a, b) =>
            a.totalDurationMinutes - b.totalDurationMinutes ||
            b.totalPassed - a.totalPassed ||
            a.lensCostUsd - b.lensCostUsd
        )[0];
    assignCrown(highAccSpeedLeader, 'high-accuracy-speed');

    const valueLeader = [...frontierPool].sort(
      (a, b) =>
        a.costPerSlice - b.costPerSlice ||
        b.totalPassed - a.totalPassed ||
        a.lensCostUsd - b.lensCostUsd ||
        a.totalDurationMinutes - b.totalDurationMinutes
    )[0];
    assignCrown(valueLeader, 'value');

    const rawSpeedLeader = [...frontierPool].sort(
      (a, b) =>
        a.totalDurationMinutes - b.totalDurationMinutes ||
        b.totalPassed - a.totalPassed ||
        a.lensCostUsd - b.lensCostUsd
    )[0];
    assignCrown(rawSpeedLeader, 'raw-speed');
  }

  for (const s of sweeps) {
    s.crowns = crownAssignments.get(s.id) ?? [];
  }

  const crownOrder: SweepCrownKey[] = [
    'accuracy',
    'high-accuracy-speed',
    'value',
    'raw-speed',
  ];

  const crowns: SweepCrownCard[] = [];
  const emittedIds = new Set<string>();
  for (const key of crownOrder) {
    const winner = frontierPool.find((s) => s.crowns.includes(key));
    if (!winner || emittedIds.has(winner.id)) continue;
    emittedIds.add(winner.id);
    const keys = winner.crowns;
    const primaryMeta = CROWN_META[keys[0]];
    crowns.push({
      keys,
      sweepId: winner.id,
      model: winner.model,
      harness: winner.harness,
      effort: winner.effort,
      accent: primaryMeta.accent,
      badgeLabel: keys.map((k) => CROWN_META[k].label).join(' · '),
      proofHook: buildProofHook(keys, winner, sweeps),
      totalPassed: winner.totalPassed,
      totalStages: winner.totalStages,
      totalDurationMinutes: winner.totalDurationMinutes,
      lensCostUsd: winner.lensCostUsd,
      costPerSlice: winner.costPerSlice,
      tracks: ACTIVE_BENCHMARK_CATEGORIES.map((c) => winner.tracks[c.id]),
    });
  }

  const sortSweeps = (a: SweepRecord, b: SweepRecord) =>
    b.totalPassed - a.totalPassed ||
    a.totalDurationMinutes - b.totalDurationMinutes ||
    a.lensCostUsd - b.lensCostUsd ||
    a.model.localeCompare(b.model);

  const frontierSweeps = sweeps.filter((s) => s.isFrontier).sort(sortSweeps);
  const dominatedSweeps = sweeps.filter((s) => !s.isFrontier).sort(sortSweeps);
  const orderedSweeps = [...frontierSweeps, ...dominatedSweeps];

  return {
    lens,
    sweeps: orderedSweeps,
    frontierSweeps,
    dominatedSweeps,
    crowns,
    partialMultiTrackCount,
  };
}

function lensLabel(lens: PricingLens): string {
  if (lens === 'standard') return 'Standard API';
  if (lens === 'uncached') return 'Uncached';
  return 'Billed';
}

export function buildSweepPlotModel(
  analysis: SweepAnalysis,
  view: SweepAxisView = 'cost-slices',
  highlightedId: string | null = null
): SweepPlotModel {
  const { sweeps, lens } = analysis;
  const usesCostX = view === 'cost-slices' || view === 'cost-duration';
  const hasPromo = usesCostX && sweeps.some((s) => s.isZeroCostPromo);
  const promoGutterW = hasPromo ? 76 : 0;
  const paidXStart = PAD_L + promoGutterW;
  const paidXEnd = CHART_W - PAD_R;
  const paidPlotW = paidXEnd - paidXStart;
  const plotH = CHART_H - PAD_T - PAD_B;

  const promoGutterCenter = hasPromo ? Number((PAD_L + 34).toFixed(1)) : null;
  const promoBreakX = hasPromo ? Number((PAD_L + 66).toFixed(1)) : null;

  // X scale
  let toX: (s: SweepRecord) => number;
  let xTicks: SweepAxisTick[] = [];
  let xLabel = '';

  if (usesCostX) {
    const paidCosts = sweeps.map((s) => s.lensCostUsd).filter((c) => c > 0);
    const minCost = paidCosts.length > 0 ? Math.min(...paidCosts) : 0.1;
    const maxCost = paidCosts.length > 0 ? Math.max(...paidCosts) : 50;
    const minLog = Math.log10(Math.max(1e-4, minCost * 0.72));
    const maxLog = Math.log10(Math.max(maxCost * 1.35, minCost * 2));
    const span = Math.max(0.25, maxLog - minLog);
    const mapCost = (c: number) => {
      const safe = Math.max(1e-4, c);
      const t = (Math.log10(safe) - minLog) / span;
      return Number((paidXStart + Math.max(0, Math.min(1, t)) * paidPlotW).toFixed(1));
    };
    toX = (s) => (s.isZeroCostPromo && promoGutterCenter !== null ? promoGutterCenter : mapCost(s.lensCostUsd));
    xTicks = LOG_COST_TICKS.filter((t) => {
      const lt = Math.log10(t);
      return lt >= minLog - 0.02 && lt <= maxLog + 0.02;
    }).map((val) => ({
      value: val,
      pos: mapCost(val),
      label: formatShortCostTick(val),
    }));
    xLabel = `Combined M1-M5 cost (USD, log scale · ${lensLabel(lens)})`;
  } else {
    const durs = sweeps.map((s) => Math.max(1, s.totalDurationMinutes));
    const minDur = durs.length > 0 ? Math.min(...durs) : 60;
    const maxDur = durs.length > 0 ? Math.max(...durs) : 600;
    const minLog = Math.log10(Math.max(10, minDur * 0.8));
    const maxLog = Math.log10(Math.max(maxDur * 1.2, minDur * 1.6));
    const span = Math.max(0.2, maxLog - minLog);
    const mapDur = (d: number) => {
      const t = (Math.log10(Math.max(1, d)) - minLog) / span;
      return Number((paidXStart + Math.max(0, Math.min(1, t)) * paidPlotW).toFixed(1));
    };
    toX = (s) => mapDur(s.totalDurationMinutes);
    xTicks = LOG_DUR_TICKS.filter((t) => {
      const lt = Math.log10(t);
      return lt >= minLog - 0.02 && lt <= maxLog + 0.02;
    }).map((val) => ({
      value: val,
      pos: mapDur(val),
      label: `${val}m`,
    }));
    xLabel = 'Combined M1-M5 wall-clock time (minutes, log scale)';
  }

  // Y scale (always: BETTER is HIGHER / smaller SVG y)
  let toY: (s: SweepRecord) => number;
  let yTicks: SweepAxisTick[] = [];
  let yLabel = '';
  let idealHint = '';

  if (view === 'cost-duration') {
    const durs = sweeps.map((s) => Math.max(1, s.totalDurationMinutes));
    const minDur = durs.length > 0 ? Math.min(...durs) : 60;
    const maxDur = durs.length > 0 ? Math.max(...durs) : 600;
    const minLog = Math.log10(Math.max(10, minDur * 0.82));
    const maxLog = Math.log10(Math.max(maxDur * 1.18, minDur * 1.6));
    const span = Math.max(0.2, maxLog - minLog);
    const mapInvDur = (d: number) => {
      // Smaller duration -> closer to PAD_T (higher on screen)
      const t = (Math.log10(Math.max(1, d)) - minLog) / span;
      return Number((PAD_T + Math.max(0, Math.min(1, t)) * plotH).toFixed(1));
    };
    toY = (s) => mapInvDur(s.totalDurationMinutes);
    yTicks = LOG_DUR_TICKS.filter((t) => {
      const lt = Math.log10(t);
      return lt >= minLog - 0.02 && lt <= maxLog + 0.02;
    }).map((val) => ({
      value: val,
      pos: mapInvDur(val),
      label: `${val}m`,
    }));
    yLabel = 'Time (faster ↑, log)';
    idealHint = '↖ Faster & cheaper';
  } else {
    const minSlices = Math.max(0, Math.min(...sweeps.map((s) => s.totalPassed), 12) - 2);
    const maxSlices = Math.max(27, ...sweeps.map((s) => s.totalStages));
    const yTopVal = maxSlices + 1;
    const span = Math.max(5, yTopVal - minSlices);
    const mapSlices = (v: number) => {
      const t = (yTopVal - v) / span;
      return Number((PAD_T + Math.max(0, Math.min(1, t)) * plotH).toFixed(1));
    };
    toY = (s) => mapSlices(s.totalPassed);
    const candidates = [27, 24, 21, 18, 15, 12, 9, 6, 3, 0].filter(
      (v) => v >= minSlices && v <= maxSlices
    );
    yTicks = candidates.map((val) => ({
      value: val,
      pos: mapSlices(val),
      label: `${val}/27`,
    }));
    yLabel = 'Slices passed (↑)';
    idealHint = view === 'cost-slices' ? '↖ More slices & cheaper' : '↖ More slices & faster';
  }

  // 2D active-plane undominated envelope (ONLY sweeps undominated on the currently visible 2D axes)
  const is2DDominated = (candidate: SweepRecord): boolean => {
    return sweeps.some((other) => {
      if (other.id === candidate.id) return false;
      if (view === 'cost-slices') {
        return (
          other.lensCostUsd <= candidate.lensCostUsd &&
          other.totalPassed >= candidate.totalPassed &&
          (other.lensCostUsd < candidate.lensCostUsd || other.totalPassed > candidate.totalPassed)
        );
      }
      if (view === 'duration-slices') {
        return (
          other.totalDurationMinutes <= candidate.totalDurationMinutes &&
          other.totalPassed >= candidate.totalPassed &&
          (other.totalDurationMinutes < candidate.totalDurationMinutes ||
            other.totalPassed > candidate.totalPassed)
        );
      }
      // cost-duration: lower cost & lower duration
      return (
        other.lensCostUsd <= candidate.lensCostUsd &&
        other.totalDurationMinutes <= candidate.totalDurationMinutes &&
        (other.lensCostUsd < candidate.lensCostUsd ||
          other.totalDurationMinutes < candidate.totalDurationMinutes)
      );
    });
  };

  const envelopeSweeps = sweeps
    .filter((s) => !is2DDominated(s))
    .sort((a, b) => {
      if (view === 'duration-slices') {
        return a.totalDurationMinutes - b.totalDurationMinutes || b.totalPassed - a.totalPassed;
      }
      return (
        a.lensCostUsd - b.lensCostUsd ||
        b.totalPassed - a.totalPassed ||
        a.totalDurationMinutes - b.totalDurationMinutes
      );
    });
  const envelopeSet = new Set(envelopeSweeps.map((s) => s.id));

  const thirdAxisTagFor = (s: SweepRecord): string => {
    if (view === 'cost-slices') return `⚡ ${s.totalDurationMinutes}m`;
    if (view === 'duration-slices') return s.isZeroCostPromo ? '$0' : formatShortCostTick(s.lensCostUsd);
    return `${s.totalPassed}/${s.totalStages}`;
  };

  const points: SweepPlotPoint[] = sweeps.map((s) => ({
    id: s.id,
    sweep: s,
    cx: toX(s),
    cy: toY(s),
    inPromoGutter: usesCostX && s.isZeroCostPromo,
    onActiveEnvelope: envelopeSet.has(s.id),
    thirdAxisTag: thirdAxisTagFor(s),
  }));

  const pointById = new Map(points.map((p) => [p.id, p]));
  const envPoints = envelopeSweeps
    .map((s) => pointById.get(s.id))
    .filter((p): p is SweepPlotPoint => Boolean(p));

  let envelopeStepPath = '';
  if (envPoints.length >= 2) {
    const segs: string[] = [`M ${envPoints[0].cx} ${envPoints[0].cy}`];
    for (let i = 1; i < envPoints.length; i++) {
      // Step horizontally along X, then vertically upward to better Y
      segs.push(`L ${envPoints[i].cx} ${envPoints[i - 1].cy}`);
      segs.push(`L ${envPoints[i].cx} ${envPoints[i].cy}`);
    }
    envelopeStepPath = segs.join(' ');
  }

  const labelInputs: ScatterLabelInput[] = points.map((p) => {
    const isHl = highlightedId === p.id;
    const suffix =
      p.sweep.isFrontier && !p.onActiveEnvelope
        ? ` (${p.thirdAxisTag})`
        : view === 'cost-duration'
          ? ` (${p.sweep.totalPassed}/${p.sweep.totalStages})`
          : '';
    return {
      id: p.id,
      text: `${p.sweep.model}${suffix}`,
      cx: p.cx,
      cy: p.cy,
      priority: isHl ? 100 : p.sweep.isFrontier ? (p.onActiveEnvelope ? 80 : 75) : 30,
      required: isHl || p.sweep.isFrontier,
    };
  });

  const labels = placeScatterLabels(
    labelInputs,
    {
      xMin: PAD_L + 8,
      xMax: CHART_W - PAD_R - 4,
      yMin: PAD_T + 14,
      yMax: CHART_H - PAD_B - 8,
    },
    points.map((p) => ({ cx: p.cx, cy: p.cy, r: p.sweep.isFrontier ? 10 : 7 }))
  );

  return {
    width: CHART_W,
    height: CHART_H,
    padL: PAD_L,
    padR: PAD_R,
    padT: PAD_T,
    padB: PAD_B,
    paidXStart,
    promoGutterCenter,
    promoBreakX,
    view,
    lens,
    xLabel,
    yLabel,
    idealHint,
    points,
    envelopeIds: envelopeSweeps.map((s) => s.id),
    envelopeStepPath,
    xTicks,
    yTicks,
    labels,
  };
}
