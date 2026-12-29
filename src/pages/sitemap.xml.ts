import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { ACTIVE_BENCHMARK_CATEGORIES } from '../data/benchmark';

const SITE = (import.meta.env.SITE || 'https://capy.ai.id').replace(/\/+$/, '');

function isoDate(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value.slice(0, 10) : d.toISOString().slice(0, 10);
}

export const GET: APIRoute = async () => {
  const runs = await getCollection('runs', ({ data }) => data.published !== false);
  const insights = await getCollection(
    'insight',
    ({ data }) => data.published !== false,
  );

  const staticRoutes: { path: string; priority: string }[] = [
    { path: '/', priority: '1.0' },
    { path: '/insight/', priority: '0.8' },
    { path: '/about/', priority: '0.7' },
  ];

  for (const cat of ACTIVE_BENCHMARK_CATEGORIES) {
    staticRoutes.push(
      { path: `/${cat.id}/`, priority: '0.95' },
      { path: `/${cat.id}/frontier/`, priority: '0.9' },
      { path: `/${cat.id}/compare/`, priority: '0.85' },
      { path: `/${cat.id}/spec/`, priority: '0.8' },
    );
  }

  const urls: string[] = staticRoutes.map(
    ({ path, priority }) =>
      `  <url><loc>${SITE}${path}</loc><priority>${priority}</priority></url>`,
  );

  for (const run of runs) {
    urls.push(
      `  <url><loc>${SITE}/runs/${run.id}/</loc><lastmod>${isoDate(run.data.timestamp)}</lastmod><priority>0.7</priority></url>`,
    );
  }

  for (const entry of insights) {
    urls.push(
      `  <url><loc>${SITE}/insight/${entry.id}/</loc><lastmod>${isoDate(entry.data.date)}</lastmod><priority>0.7</priority></url>`,
    );
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
