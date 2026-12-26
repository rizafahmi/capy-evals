import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import { renderRunOgPng } from '../../../utils/og-run';
import { formatHarnessName, getPlanStats } from '../../../utils/format';

export const getStaticPaths: GetStaticPaths = async () => {
  const runs = await getCollection('runs', ({ data }) => data.published !== false);

  return runs.map((entry) => ({
    params: { id: entry.id },
    props: { entry },
  }));
};

export const GET: APIRoute = async ({ props }) => {
  const entry = props.entry as CollectionEntry<'runs'>;
  const d = entry.data;
  const plan = getPlanStats(d.planCompletion);
  const png = await renderRunOgPng({
    model: d.model,
    harness: formatHarnessName(d.codingHarness),
    completed: plan.completed,
    total: plan.total,
    durationMinutes: d.durationMinutes,
    costUsd: d.costUsd,
  });

  return new Response(Buffer.from(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
