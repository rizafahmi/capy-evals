import { readFile } from 'node:fs/promises';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { formatCost, formatDuration } from './format';

interface SatoriNode {
  type: string;
  props: Record<string, unknown> & {
    style?: Record<string, string | number>;
    children?: unknown;
  };
}

type Child = SatoriNode | string | number | null;

const COLORS = {
  obsidian: '#121519',
  ebony: '#0a0b0d',
  silver: '#e7ecf2',
  secondary: '#c2cad6',
  muted: '#8c96a3',
  borderStrong: '#434a56',
  acid: '#c5f82a',
  mint: '#5ae67a',
  violet: '#a984ff',
} as const;

interface FontSpec {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 700 | 800;
  style: 'normal';
}

let cachedFonts: Promise<FontSpec[]> | null = null;

function loadFonts(): Promise<FontSpec[]> {
  if (!cachedFonts) {
    const files: Array<{ name: string; weight: 400 | 700 | 800; relPath: string }> = [
      { name: 'Unbounded', weight: 800, relPath: 'node_modules/@fontsource/unbounded/files/unbounded-latin-800-normal.woff' },
      { name: 'Schibsted Grotesk', weight: 400, relPath: 'node_modules/@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-400-normal.woff' },
      { name: 'Schibsted Grotesk', weight: 700, relPath: 'node_modules/@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-700-normal.woff' },
      { name: 'Martian Mono', weight: 400, relPath: 'node_modules/@fontsource/martian-mono/files/martian-mono-latin-400-normal.woff' },
      { name: 'Martian Mono', weight: 700, relPath: 'node_modules/@fontsource/martian-mono/files/martian-mono-latin-700-normal.woff' },
    ];
    cachedFonts = Promise.all(
      files.map(async (f) => {
        const buf = await readFile(path.resolve(process.cwd(), f.relPath));
        return {
          name: f.name,
          data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer,
          weight: f.weight,
          style: 'normal' as const,
        };
      })
    );
  }
  return cachedFonts;
}

function h(type: string, style: Record<string, string | number>, children?: Child | Child[]): SatoriNode {
  return { type, props: { style: { boxSizing: 'border-box', ...style }, ...(children !== undefined ? { children } : {}) } };
}

export interface RunOgInput {
  model: string;
  harness: string;
  completed: number;
  total: number;
  durationMinutes: number;
  costUsd: number;
}

export async function renderRunOgPng(run: RunOgInput): Promise<Uint8Array> {
  const fonts = await loadFonts();
  const metric = (label: string, value: string) =>
    h('div', { display: 'flex', flexDirection: 'column', gap: 6, padding: '18px 22px', border: `2px solid ${COLORS.borderStrong}`, backgroundColor: '#1b2026' }, [
      h('div', { display: 'flex', fontFamily: 'Martian Mono', fontWeight: 700, fontSize: 14, letterSpacing: '0.08em', textTransform: 'uppercase', color: COLORS.muted }, label),
      h('div', { display: 'flex', fontFamily: 'Martian Mono', fontWeight: 700, fontSize: 34, color: COLORS.silver }, value),
    ]);

  const tree = h(
    'div',
    {
      display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      width: '100%', height: '100%', backgroundColor: COLORS.obsidian, color: COLORS.silver,
      padding: '42px 56px 36px', fontFamily: 'Schibsted Grotesk',
    },
    [
      h('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', paddingBottom: 18, borderBottom: `4px solid ${COLORS.borderStrong}` }, [
        h('div', { display: 'flex', fontFamily: 'Martian Mono', fontWeight: 700, fontSize: 18, letterSpacing: '0.08em', textTransform: 'uppercase' }, 'Capy Bench'),
        h('div', { display: 'flex', fontFamily: 'Martian Mono', fontWeight: 700, fontSize: 15, letterSpacing: '0.06em', textTransform: 'uppercase', color: COLORS.ebony, backgroundColor: COLORS.acid, padding: '7px 13px' }, `${run.completed}/${run.total} stages`),
      ]),
      h('div', { display: 'flex', flexDirection: 'column', gap: 14 }, [
        h('div', { display: 'flex', fontFamily: 'Unbounded', fontWeight: 800, fontSize: run.model.length > 22 ? 44 : 56, lineHeight: 1.1, color: COLORS.silver }, run.model),
        h('div', { display: 'flex', fontSize: 28, color: COLORS.secondary }, `${run.harness} on the 7-stage Elixir/OTP CLI task`),
      ]),
      h('div', { display: 'flex', gap: 18, width: '100%' }, [
        metric('Result', `${run.completed}/${run.total}`),
        metric('Time', formatDuration(run.durationMinutes)),
        metric('Cost', formatCost(run.costUsd)),
      ]),
      h('div', { display: 'flex', justifyContent: 'space-between', width: '100%' }, [
        h('div', { display: 'flex', fontFamily: 'Martian Mono', fontWeight: 400, fontSize: 15, color: COLORS.muted }, new URL(import.meta.env.SITE || 'https://capy.ai.id').hostname),
        h('div', { display: 'flex', fontFamily: 'Martian Mono', fontWeight: 400, fontSize: 15, color: COLORS.muted }, 'Speed · Cost'),
      ]),
    ]
  );

  const svg = await satori(tree as unknown as Parameters<typeof satori>[0], { width: 1200, height: 630, fonts });
  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 }, font: { loadSystemFonts: false } });
  return resvg.render().asPng();
}
