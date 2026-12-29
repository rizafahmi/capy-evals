import {
  ACTIVE_BENCHMARK_CATEGORIES,
  BENCHMARK_CATEGORIES,
  BENCHMARKS,
  type BenchmarkCategoryDefinition,
  type BenchmarkCategoryId,
} from '../data/benchmark.ts';
import {
  filterRunsByCategory,
  type AnalyzedRun,
} from './telemetry.ts';

export interface TrackPaceRun {
  id: string;
  model: string;
  harness: string;
  effort: string;
  durationMinutes: number;
  costUsd: number;
  completed: number;
  total: number;
}

export interface TrackSummary {
  category: BenchmarkCategoryDefinition;
  taskId: string;
  taskTitle: string;
  stageCount: number;
  totalRuns: number;
  fullPassCount: number;
  paidFullPassCount: number;
  fastestFull: TrackPaceRun | null;
  cheapestPaidFull: TrackPaceRun | null;
}

export interface CrossMilestoneCell {
  category: BenchmarkCategoryDefinition;
  runId: string;
  completed: number;
  total: number;
  durationMinutes: number;
  costUsd: number;
  effort: string;
  timestamp: string;
}

export interface CrossMilestoneCohortRow {
  pairKey: string;
  model: string;
  harness: string;
  cells: Partial<Record<BenchmarkCategoryId, CrossMilestoneCell>>;
  trackCount: number;
  totalPassed: number;
  totalStages: number;
  completionRatio: number;
  totalDurationMinutes: number;
  totalCostUsd: number;
}

export interface ForensicDispatchItem {
  id: string;
  kind: 'insight' | 'forensic';
  kicker: string;
  accent: BenchmarkCategoryDefinition['accent'];
  title: string;
  summary: string;
  href: string;
  meta: string;
}

function toPaceRun(run: AnalyzedRun): TrackPaceRun {
  return {
    id: run.id,
    model: run.data.model,
    harness: run.displayHarness,
    effort: run.data.effort ?? '',
    durationMinutes: run.data.durationMinutes,
    costUsd: run.data.costUsd,
    completed: run.plan.completed,
    total: run.plan.total,
  };
}

export function computeTrackSummaries(allAnalyzedRuns: AnalyzedRun[]): TrackSummary[] {
  return ACTIVE_BENCHMARK_CATEGORIES.map((category) => {
    const taskId = category.defaultTaskId!;
    const task = BENCHMARKS[taskId];
    const runs = filterRunsByCategory(allAnalyzedRuns, category.id);
    const fullPassRuns = runs.filter((r) => r.plan.ratio === 1);
    const paidFullPassRuns = fullPassRuns.filter((r) => r.data.costUsd > 0);

    const fastestFull = fullPassRuns.length
      ? toPaceRun(
          [...fullPassRuns].sort(
            (a, b) => a.data.durationMinutes - b.data.durationMinutes || a.data.costUsd - b.data.costUsd
          )[0]
        )
      : null;

    const cheapestPaidFull = paidFullPassRuns.length
      ? toPaceRun(
          [...paidFullPassRuns].sort(
            (a, b) => a.data.costUsd - b.data.costUsd || a.data.durationMinutes - b.data.durationMinutes
          )[0]
        )
      : null;

    return {
      category,
      taskId,
      taskTitle: task?.title ?? category.label,
      stageCount: task?.stages.length ?? 0,
      totalRuns: runs.length,
      fullPassCount: fullPassRuns.length,
      paidFullPassCount: paidFullPassRuns.length,
      fastestFull,
      cheapestPaidFull,
    };
  });
}

export function computeCrossMilestoneCohorts(
  allAnalyzedRuns: AnalyzedRun[]
): CrossMilestoneCohortRow[] {
  const activeIds = new Set(ACTIVE_BENCHMARK_CATEGORIES.map((c) => c.id));
  const grouped = new Map<string, { model: string; harness: string; byCat: Map<BenchmarkCategoryId, AnalyzedRun[]> }>();

  for (const run of allAnalyzedRuns) {
    if (!activeIds.has(run.category)) continue;
    const key = `${run.data.codingHarness.toLowerCase()}::${run.data.model.toLowerCase()}`;
    let entry = grouped.get(key);
    if (!entry) {
      entry = {
        model: run.data.model,
        harness: run.displayHarness,
        byCat: new Map(),
      };
      grouped.set(key, entry);
    }
    const list = entry.byCat.get(run.category) ?? [];
    list.push(run);
    entry.byCat.set(run.category, list);
  }

  const rows: CrossMilestoneCohortRow[] = [];
  for (const [pairKey, entry] of grouped.entries()) {
    if (entry.byCat.size < 2) continue;
    const cells: Partial<Record<BenchmarkCategoryId, CrossMilestoneCell>> = {};
    for (const [catId, list] of entry.byCat.entries()) {
      // Pick the best-ranked (already sorted by analyzeAndRankRuns) run for that milestone
      const picked = list[0];
      cells[catId] = {
        category: BENCHMARK_CATEGORIES[catId],
        runId: picked.id,
        completed: picked.plan.completed,
        total: picked.plan.total,
        durationMinutes: picked.data.durationMinutes,
        costUsd: picked.data.costUsd,
        effort: picked.data.effort ?? '',
        timestamp: picked.data.timestamp,
      };
    }
    const cellList = Object.values(cells);
    const totalPassed = cellList.reduce((sum, cell) => sum + cell.completed, 0);
    const totalStages = cellList.reduce((sum, cell) => sum + cell.total, 0);
    rows.push({
      pairKey,
      model: entry.model,
      harness: entry.harness,
      cells,
      trackCount: entry.byCat.size,
      totalPassed,
      totalStages,
      completionRatio: totalStages > 0 ? totalPassed / totalStages : 0,
      totalDurationMinutes: cellList.reduce((sum, cell) => sum + cell.durationMinutes, 0),
      totalCostUsd: cellList.reduce((sum, cell) => sum + cell.costUsd, 0),
    });
  }

  // Ranked leaderboard: most total stages passed, then highest completion
  // ratio, then fastest combined duration, then lowest combined cost.
  return rows.sort(
    (a, b) =>
      b.totalPassed - a.totalPassed ||
      b.completionRatio - a.completionRatio ||
      a.totalDurationMinutes - b.totalDurationMinutes ||
      a.totalCostUsd - b.totalCostUsd ||
      a.model.localeCompare(b.model)
  );
}

export function findCrossTrackRuns(
  allAnalyzedRuns: AnalyzedRun[],
  currentRun: AnalyzedRun
): AnalyzedRun[] {
  const targetHarness = currentRun.data.codingHarness.toLowerCase();
  const targetModel = currentRun.data.model.toLowerCase();
  const seenCats = new Set<BenchmarkCategoryId>([currentRun.category]);
  const matches: AnalyzedRun[] = [];

  for (const run of allAnalyzedRuns) {
    if (run.id === currentRun.id) continue;
    if (seenCats.has(run.category)) continue;
    if (
      run.data.codingHarness.toLowerCase() === targetHarness &&
      run.data.model.toLowerCase() === targetModel
    ) {
      seenCats.add(run.category);
      matches.push(run);
    }
  }
  return matches;
}

function truncateLine(input: string, maxLen = 175): string {
  const clean = input.replace(/`/g, '').replace(/—/g, '-').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3).trimEnd()}...`;
}

export interface InsightSummaryInput {
  id: string;
  date: string;
  order: number;
  title: string;
  subtitle: string;
}

export function computeLatestForensicDispatches(
  allAnalyzedRuns: AnalyzedRun[],
  insights: InsightSummaryInput[]
): ForensicDispatchItem[] {
  const items: ForensicDispatchItem[] = [];

  // 1. Latest published Insight deck
  const latestInsight = [...insights].sort(
    (a, b) => b.order - a.order || b.date.localeCompare(a.date)
  )[0];
  if (latestInsight) {
    items.push({
      id: `insight-${latestInsight.id}`,
      kind: 'insight',
      kicker: 'Latest Insight Deck',
      accent: 'acid',
      title: latestInsight.title.replace(/—/g, '-'),
      summary: truncateLine(latestInsight.subtitle, 160),
      href: `/insight/${latestInsight.id}/`,
      meta: `${latestInsight.date} · Visual deck`,
    });
  }

  // 2. Two sharpest forensic findings from the most recent runs that carry notesDetails
  const recentForensicRuns = [...allAnalyzedRuns]
    .filter((r) => (r.data.notesDetails?.length ?? 0) > 0)
    .sort((a, b) => new Date(b.data.timestamp).getTime() - new Date(a.data.timestamp).getTime());

  const seenModels = new Set<string>();
  for (const run of recentForensicRuns) {
    if (items.length >= 3) break;
    const modelKey = `${run.category}:${run.data.model.toLowerCase()}`;
    if (seenModels.has(modelKey)) continue;
    seenModels.add(modelKey);

    const cat = BENCHMARK_CATEGORIES[run.category];
    const forensicSection =
      run.data.notesDetails!.find((s) => /forensics|where the time|architecture|tdd/i.test(s.title)) ??
      run.data.notesDetails![0];
    const bullet = forensicSection?.bullets?.[0] ?? run.data.notes?.[0] ?? '';
    const dateLabel = run.data.timestamp.slice(0, 10);
    items.push({
      id: `forensic-${run.id}`,
      kind: 'forensic',
      kicker: `${cat.milestone} ${cat.label} Forensic`,
      accent: cat.accent,
      title: `${run.data.model} on ${run.displayHarness}: ${forensicSection.title.replace(/—/g, '-')}`,
      summary: truncateLine(bullet, 165),
      href: `/runs/${run.id}/#forensics`,
      meta: `${dateLabel} · ${run.plan.completed}/${run.plan.total} · ${run.data.durationMinutes}m`,
    });
  }

  return items.slice(0, 3);
}
