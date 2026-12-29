# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Evaluator & Maintainer (Riza Fahmi)**: Runs progressive coding-agent evaluations against the Capy Bench starter repository and publishes verified telemetry, forensic notes, and M5 screenshots.
- **Developers, Engineering Leads, and AI Practitioners**: Inspect and compare coding harnesses (CLI, Desktop, Web) and language models across five engineering layers (`M1-M5`) to inform tool and model selection.

## Product Purpose

Capy Bench (`capy.ai.id`, with `eval.rizafahmi.com` as fallback mirror and `preview.capy.ai.id` as `noindex` staging) is Riza Fahmi's personal coding-agent evaluation and technical field-note archive. It tests how coding harnesses and LLMs execute five progressive Outside-In TDD milestones (`M1-M5`) on one Elixir/OTP and Phoenix codebase. Readers compare completion, test rigor, duration, token/cache usage, and real billed cost independently per track - never as a universal ranking of coding agents.

## Positioning

Unlike synthetic single-function puzzles or isolated UI mocks, Capy Bench evaluates disciplined Outside-In TDD across five stacked milestones:
- **M1 Systems (`systems`, 7 stages `S1-S7`):** Bounded Elixir/OTP HTTP benchmark CLI (`./cb`) with TLS verification, monotonic rate pacing, total timeouts, `p50`/`p95` latencies, and foreground `SIGINT` handling.
- **M2 Scaling (`scaling`, 6 stages `S1-S6`):** Constant-rate load generator, bounded concurrency, 1 ms histogram, and JSON/text reporting.
- **M3 Backend (`backend`, 5 stages `S1-S5`):** Supervised OTP engine, `CapyBench.Session` API, live snapshots, fault isolation, and bounded FIFO history.
- **M4 Frontend (`frontend`, 5 stages `S1-S5`):** Loopback Phoenix LiveView UI with CSRF/Origin/loopback security guards, live telemetry, and byte-exact `.txt`/`.json` exports.
- **M5 Design (`design`, 4 stages `S1-S4`):** Bundler-free `@layer` telemetry console replacing `default.css`, rate steppers, duration presets, KPI/saturation telemetry, and desktop/mobile Visual Showcase screenshots.

## Operating Context

- Each milestone starts from a clean baseline repository containing `README.md`, `PLAN.md`, `AGENTS.md`, and `PROMPT.md`.
- Agents work sequentially from `@PROMPT.md`: red-phase failing behavior test, minimal green implementation, formatting/lint/checks, and concise slice commit.
- Run records live in `src/content/runs/*.json` and are validated at build time via Astro Content Collections (`src/content.config.ts`) and `tests/audit-runs.test.ts`.
- Main reading surfaces:
  - **Atlas & Cross-Milestone Leaderboard (`/`):** Five-track progression rail (`M1-M5`), latest forensic dispatches, and exact `(model, harness)` cohort matrix.
  - **Track Leaderboard (`/[track]/`):** Per-track ranking, search/filter/sort, pricing lenses, and (on M5) side-by-side Visual Showcase.
  - **Track Frontier (`/[track]/frontier/`):** Speed-vs-cost Pareto frontier plot and picks across Billed, Standard API, and Uncached lenses.
  - **Track Compare (`/[track]/compare/`):** Head-to-head run comparison with guided presets and stage-by-stage breakdown.
  - **Track Spec (`/[track]/spec/`):** Stage list, judging rubric, illustrative output, and copyable contract artifacts.
  - **Run Dossier (`/runs/<id>/`):** Verification stamps, telemetry, forensic field notes, commits, and (for M5) Visual Showcase lightbox.
  - **Insight Decks (`/insight/`):** Visual slide decks and cross-run syntheses.
  - **Methodology (`/about/`):** Protocol, holdout verification, pricing lenses, and track links.

## Capabilities and Constraints

- **Static Architecture**: Built with Astro 7 (`output: 'static'`), TypeScript (`strict`), and zero external UI runtime dependencies.
- **Schema-Validated Telemetry**: Every run entry conforms to the Zod schema in `src/content.config.ts`. Optional telemetry fields degrade gracefully when a harness omits them.
- **Ranking Order**: Runs sort per track by holdout stage completion (descending), then fastest wall-clock duration (`durationMinutes`, ascending), with test pass ratio and lowest cost breaking ties.
- **Domain & Hosting**: Primary host is `https://capy.ai.id` (`astro.config.mjs`). `https://eval.rizafahmi.com` mirrors the same static build via GitHub Pages (`.github/workflows/ci.yml`), and `https://preview.capy.ai.id` serves `noindex, nofollow` staging via Cloudflare Workers (`wrangler.jsonc`).
- **Transferability**: Different languages, frameworks, projects, or workflows may produce different results and rankings. Make this boundary visible on `/` and `/about/`.

## Brand Commitments

- **Identity**: Personal engineering benchmark by Riza Fahmi (`rizafahmi.com`), hosted at `capy.ai.id` under the brand mark `CAPY.BENCH`.
- **Visual System**: Neo-Acid foundation: dark-first Obsidian/Plaster, Unbounded two-tone headings, Schibsted prose and controls, Martian Mono measurements, square corners (`0px`), 2px/1px borders, zero shadows/gradients.
- **Voice**: First-person where explaining the evaluator's choices; direct, empirical field notes elsewhere. Plain hyphens only.

## Evidence on Hand

- **Verified Run Dataset**: 58 run JSON files in `src/content/runs/` (47 published: 31 M1 Systems, 7 M2 Scaling, 3 M3 Backend, 3 M4 Frontend, 3 M5 Design; 11 unpublished draft records), plus 9 M5 showcase PNGs under `public/screenshots/runs/`.
- **Benchmark Artifacts**: All five milestone specifications (`M1-M5`) live in `src/data/benchmark.ts`.
- **No Fabricated Claims**: Never invent synthetic runs, unverified model scores, testimonials, or external endorsements.

## Product Principles

1. **Empirical Telemetry Over Hype**: Lead with verifiable outcomes - holdout stage completion, test counts, wall-clock minutes, token/cache breakdowns, and exact dollar cost.
2. **Graceful Partial Telemetry**: Harnesses expose different levels of observability; keep views clean and comparable when optional fields are absent.
3. **Comfort Before Density**: Surface the outcome first and disclose deep telemetry on demand without hiding verification discrepancies.
4. **Reproducible Specification**: Keep the exact prompt, TDD plan, and contract first-class citizens of every track's `/[track]/spec/` page.
