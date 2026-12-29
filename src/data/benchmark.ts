export const BENCHMARK_CATEGORY_IDS = [
  'systems',
  'scaling',
  'backend',
  'frontend',
  'design',
] as const;

export type BenchmarkCategoryId = (typeof BENCHMARK_CATEGORY_IDS)[number];

export const DEFAULT_BENCHMARK_CATEGORY: BenchmarkCategoryId = 'systems';
export const DEFAULT_BENCHMARK_TASK_ID = 'capy-bench-cli-v1';

export type MilestoneAccent = 'acid' | 'sky' | 'violet' | 'mint' | 'magenta';

export interface BenchmarkCategoryDefinition {
  id: BenchmarkCategoryId;
  label: string;
  shortLabel: string;
  milestone: string;
  accent: MilestoneAccent;
  accentVar: `--hl-${MilestoneAccent}`;
  blurb: string;
  description: string;
  status: 'active' | 'spec';
  specNote?: string;
  defaultTaskId: string | null;
}

export type BenchmarkTaskStatus = 'active' | 'planned' | 'archived';
export type BenchmarkGradingType = 'deterministic' | 'hybrid' | 'rubric';

export interface StageDefinition {
  id: string;
  title: string;
  description: string;
  deliverables: string[];
}

export interface BenchmarkTaskDefinition {
  id: string;
  category: BenchmarkCategoryId;
  title: string;
  shortTitle: string;
  summary: string;
  capabilityTags: readonly string[];
  status: BenchmarkTaskStatus;
  gradingType: BenchmarkGradingType;
  runtimeLabel: string;
  stages: StageDefinition[];
  plan: string;
  readmeContract: string;
  prompt: string;
  agentsMd: string;
}

export const BENCHMARK_CATEGORIES: Record<BenchmarkCategoryId, BenchmarkCategoryDefinition> = {
  systems: {
    id: 'systems',
    label: 'Systems',
    shortLabel: 'Systems',
    milestone: 'M1',
    accent: 'acid',
    accentVar: '--hl-acid',
    blurb: 'Single-request HTTP CLI, TLS trust, 2s total timeouts, and foreground Ctrl-C.',
    description:
      'Bounded sequential HTTP CLI, TLS trust, 2s cancellation, monotonic pacing, foreground SIGINT.',
    status: 'active',
    defaultTaskId: DEFAULT_BENCHMARK_TASK_ID,
  },
  scaling: {
    id: 'scaling',
    label: 'Scaling',
    shortLabel: 'Scaling',
    milestone: 'M2',
    accent: 'sky',
    accentVar: '--hl-sky',
    blurb: 'Constant-rate load, bounded concurrency, 1 ms histograms, and skip/miss math.',
    description:
      'Constant-rate load, bounded concurrency, 1 ms latency histograms, connection reuse, skip/miss accounting.',
    status: 'active',
    defaultTaskId: 'capy-bench-scaling-v1',
  },
  backend: {
    id: 'backend',
    label: 'Backend',
    shortLabel: 'Backend',
    milestone: 'M3',
    accent: 'violet',
    accentVar: '--hl-violet',
    blurb: 'Supervised OTP engine, CapyBench.Session API, live snapshots, and fault isolation.',
    description:
      'Supervised OTP engine, CapyBench.Session API, live snapshots, fault isolation, bounded history.',
    status: 'active',
    defaultTaskId: 'capy-bench-backend-v1',
  },
  frontend: {
    id: 'frontend',
    label: 'Frontend',
    shortLabel: 'Frontend',
    milestone: 'M4',
    accent: 'mint',
    accentVar: '--hl-mint',
    blurb: 'Phoenix LiveView UI, loopback/CSRF/origin guards, live telemetry, and exports.',
    description:
      'Local Phoenix LiveView UI, loopback/CSRF/origin security, live telemetry, canonical exports.',
    status: 'active',
    defaultTaskId: 'capy-bench-frontend-v1',
  },
  design: {
    id: 'design',
    label: 'Design',
    shortLabel: 'Design',
    milestone: 'M5',
    accent: 'magenta',
    accentVar: '--hl-magenta',
    blurb: 'Bundler-free CSS cascade layers, telemetry console layout, and operator UX.',
    description:
      'Bundler-free CSS cascade layers, telemetry console layout, stepped-rate controls, operator UX.',
    status: 'active',
    defaultTaskId: 'capy-bench-design-v1',
  },
};

export const BENCHMARK_CATEGORY_LIST: readonly BenchmarkCategoryDefinition[] =
  BENCHMARK_CATEGORY_IDS.map((id) => BENCHMARK_CATEGORIES[id]);

export const ACTIVE_BENCHMARK_CATEGORIES: readonly BenchmarkCategoryDefinition[] =
  BENCHMARK_CATEGORY_LIST.filter((cat) => cat.status === 'active' && cat.defaultTaskId !== null);

const CAPY_BENCH_CLI_V1_STAGES: StageDefinition[] = [
  {
    id: 'S1',
    title: 'Launch the CLI',
    description:
      'Create the smallest Elixir project and executable cb. Test that cb --help and cb -h print usage to stdout and exit 0, and use a disposable foreground-terminal probe to confirm application code handles Ctrl-C.',
    deliverables: [
      'Executable cb printing usage to stdout with exit 0 on --help and -h',
      'Document build, run, test, and lint commands in README.md',
      'Confirm foreground-terminal Ctrl-C reaches application code (resolve entry-point choice if not)',
    ],
  },
  {
    id: 'S2',
    title: 'Validate arguments',
    description:
      'Test missing and malformed URLs, unsupported schemes, missing hosts, unknown flags, and extra arguments through the CLI.',
    deliverables: [
      'CLI tests for missing/malformed URLs, bad schemes, missing hosts, unknown flags, and extra args',
      'Require argument errors on stderr and exit code 2',
      'Ensure zero network requests are made on invalid input',
    ],
  },
  {
    id: 'S3',
    title: 'Send one bounded GET',
    description:
      'Test one CLI GET against local HTTP and HTTPS servers, verifying TLS certificates, streaming and discarding bodies, and enforcing the 2-second total timeout and cancellation.',
    deliverables: [
      'Accept trusted HTTPS test certs; reject untrusted and hostname-mismatched certs without disabling verification',
      'Test total timeout & cancellation for stalls before headers, during body, and trickling body',
      'Stream and discard bodies; verify no redirects (including cross-host) or retries after dropped connections',
    ],
  },
  {
    id: 'S4',
    title: 'Run a paced five-second loop',
    description:
      'Deterministically test at least 100 ms between dispatches, no catch-up, no dispatch at or after the deadline, and at most 50 starts across fast, delayed, and timed-out responses.',
    deliverables: [
      'Deterministic tests for >= 100 ms spacing, no catch-up bursts, deadline cutoff, and <= 50 starts',
      'Verify timed-out operations are cancelled before next start and final in-flight request settles before exit',
      'Exercise dropped connections on the connection reuse path to verify no automatic retries',
    ],
  },
  {
    id: 'S5',
    title: 'Report outcomes and exit codes',
    description:
      'Count completed HTTP responses by status (including 3xx, 4xx, and 5xx) and transport failures separately, verifying outcome invariants and CLI exit codes.',
    deliverables: [
      'Count completed HTTP responses by status code (2xx, 3xx, 4xx, 5xx) and transport failures separately',
      'Verify body timeouts count only as transport failures and started = responses + failures',
      'Verify CLI exits 0 with at least one completed response and exits 1 with none',
    ],
  },
  {
    id: 'S6',
    title: 'Report timing',
    description:
      'Add elapsed time and completed-response p50/p95 latency percentiles, testing exact ranks, setup inclusion, and post-deadline settlement.',
    deliverables: [
      'Deterministically test p50/p95 one-based ceil(p * count) ranks and the n/a case',
      'Verify request latency includes connection setup when needed, excludes pacing waits, and ends at body completion',
      'Test total elapsed time when the last in-flight request settles after the 5-second start deadline',
    ],
  },
  {
    id: 'S7',
    title: 'Handle Ctrl-C',
    description:
      'Test terminal-generated Ctrl-C against the actual foreground CLI both while pacing and during an in-flight request.',
    deliverables: [
      'Foreground terminal Ctrl-C tests both while pacing and during an active in-flight request',
      'Stop new starts immediately; let in-flight request complete or cancel within its original 2s timeout',
      'Print partial summary to stdout, preserve started = responses + failures invariant, and exit 130',
    ],
  },
];

const CAPY_BENCH_CLI_V1_PLAN = `# Capy Bench

Capy Bench's product contract and example output are in the
[README's V1 CLI contract](README.md#v1-cli-contract). Document that contract
first, then build outside-in against local test servers.

## Implementation slices

Complete Preparation first, then S1 through S7 in order. Mark a task complete
only after verifying its requirements. Implementation slices must pass
acceptance tests and all existing tests. Record verification commands and
blockers beneath each task. Completion does not authorize a commit.

Within each slice, add one failing behavior test at a time, implement only what
passes it. Documentation changes need no failing test. Keep the CLI runnable
after S1; intermediate output may be simpler than the final contract. Review
touched code and tests for simplification after each green step.

Use deterministic tests for exact timing rules and percentile ranks. Use the
actual CLI against local servers for HTTP behavior and bounded completion.
Server arrival times cannot prove exact dispatch spacing. Give integration tests
an outer timeout and allow scheduling tolerance without weakening deterministic
boundary assertions.

- [x] **Preparation: establish the README contract.** Move the product contract
      and example output into \`README.md\`. Replace the contract section in this
      plan with a link to the README section; do not retain a duplicate.

- [ ] **S1. Launch the CLI.** Create the smallest Elixir project and executable
      \`cb\`. Test that \`cb --help\` and \`cb -h\` print usage to stdout and exit 0.
      Document build, run, test, and lint commands in the README. Use a
      disposable foreground-terminal probe to confirm application code handles
      Ctrl-C. Resolve the entry-point choice if it does not. Leave partial
      summaries for S7.

- [ ] **S2. Validate arguments.** Test missing and malformed URLs, unsupported
      schemes, missing hosts, unknown flags, and extra arguments through the
      CLI. Require stderr errors, exit 2, and no network requests.

- [ ] **S3. Send one bounded GET.** Test one CLI GET against local HTTP and
      HTTPS servers. For HTTPS, accept a trusted test certificate. Reject
      untrusted and hostname-mismatched certificates without disabling
      verification. Test total timeout and cancellation for stalls before
      headers, during the body, and a trickling body. Stream and discard bodies.
      Verify no redirects, including cross-host redirects, or retries after
      dropped connections.

- [ ] **S4. Run a paced five-second loop.** Deterministically test at least 100
      ms between dispatches, no catch-up, no dispatch at or after the deadline,
      and at most 50 starts. Test the CLI with fast, delayed, and timed-out
      responses. Verify that a timed-out operation is cancelled before another
      starts and that the final in-flight request settles before exit. Exercise
      dropped connections on the reuse path to check for automatic retries.

- [ ] **S5. Report outcomes and exit codes.** Count completed HTTP responses by
      status, including 3xx, 4xx, and 5xx. Count transport failures separately.
      Test that a body timeout is only a failure and that started equals
      responses plus failures. Through the CLI, verify exit 0 with at least one
      completed response and exit 1 with none.

- [ ] **S6. Report timing.** Add elapsed time and completed-response p50/p95.
      Deterministically test the specified ranks and \`n/a\` case. Verify that
      request latency includes setup when needed, excludes pacing waits, and
      ends at body completion. Test elapsed time when the last request settles
      after the start deadline.

- [ ] **S7. Handle Ctrl-C.** Test terminal-generated Ctrl-C against the actual
      foreground CLI, both while pacing and during an in-flight request. Require
      no new starts, completion or cancellation within the request's original
      timeout, a partial summary on stdout, and exit 130. Check the
      outcome-count invariant for interrupted runs too.

## Release verification

After slice 7, run \`mix format --check-formatted\`, \`mix test\`, the lint command
documented in slice 1, and the built \`cb\` executable against local HTTP and
HTTPS servers. Repeat the foreground-terminal Ctrl-C check. Confirm that help
and results go to stdout, while errors and diagnostics go to stderr. Formatting
and compilation do not substitute for linting. Report any unverified checks
before handoff.

## Non-goals

V1 excludes configurable duration, timeout, or concurrency; distributed
execution; remote control; non-GET workloads; and dashboards. Do not introduce
architecture for these features yet.

A future remote service accepting untrusted targets requires a separate
network-security design covering IPv4, IPv6, redirects, and DNS changes.`;

const CAPY_BENCH_CLI_V1_README_CONTRACT = `cb <http-or-https-url>
cb --help
cb -h

- Accept exactly one absolute HTTP or HTTPS URL, or one of --help and -h
  alone. Reject malformed URLs, missing hosts, unsupported schemes, unknown
  flags, and extra arguments before making any request. Print help to stdout and
  exit 0; print argument errors to stderr and exit 2.
- Send GET requests during a five-second start window. Start the run clock after
  validation and application initialization, immediately before the first
  dispatch. Start no request at or after the deadline. Use monotonic time for
  scheduling and measurements.
- Allow only one request in flight, with at least 100 ms between dispatches.
  Never accumulate unused rate allowance or send catch-up bursts. The run can
  start at most 50 requests. Count a request as started when it is dispatched to
  the HTTP client.
- Give each request a two-second total timeout from dispatch through complete
  body receipt, including client queuing, DNS, connection establishment, and
  TLS. On expiry, cancel the underlying operation before starting another
  request or reporting results. Receiving headers or body chunks must not reset
  this timeout.
- Verify HTTPS certificate trust and hostname. Do not follow redirects or retry
  requests, including automatic client retries. A completed 3xx response counts
  as an HTTP response. Connection reuse is allowed; document the chosen client's
  reuse policy. Send no warm-up requests.
- Stream and discard response-body chunks rather than buffering complete bodies.
  A response counts only when its body completes. A timeout or other transport
  error before completion counts as a transport failure, even if headers have
  arrived.
- Print a final summary to stdout: elapsed time, requests started, completed
  HTTP responses by status code, transport failures, and latency p50/p95.
  Include 4xx and 5xx responses in HTTP counts and latency statistics. Require
  started = completed HTTP responses + transport failures.
- Measure request latency from dispatch through complete body receipt, including
  any queuing or connection setup for that request. Exclude failed requests from
  percentiles and print n/a when no response completed. Sort latencies and
  select the one-based rank ceil(p * count), using p = 0.50 and p = 0.95.
  These are completed-response percentiles, not a latency distribution that
  includes timeouts.
- Measure elapsed time from the run clock's start until the start window ends
  and all started requests have completed or failed. It can exceed five seconds.
  Exit 0 if at least one HTTP response completed, otherwise exit 1. Write
  diagnostics to stderr.
- On Ctrl-C, stop starting requests immediately. If a request is in flight, wait
  for it to complete or reach its original timeout. Print a partial summary to
  stdout and exit 130. End elapsed time at interruption if idle, or when the
  request settles; do not wait for the five-second deadline.
- Allow localhost. Require the operator to have permission to test any target.
  Traffic limits neither grant authorization nor establish that a target is safe
  to test. This local CLI provides no SSRF protection for a future remote
  service.`;

const CAPY_BENCH_CLI_V1_PROMPT = `Start by reviewing @AGENTS.md to align with the project's objectives.

Process the implementation in @PLAN.md one task at a time until all done. For
each unchecked task ([ ]): implement the logic, run the code formatter, mark the
implementation as complete ([x]), validate, proof of completion then commit your
changes with a concise message.

Complete all @PLAN.md work in this conversation.`;

const CAPY_BENCH_CLI_V1_AGENTS_MD = `## Agent instructions

Capy Bench is a planned Elixir/OTP command-line HTTP benchmark. \`README.md\`
defines the V1 product contract; \`PLAN.md\` defines the implementation order. Do
not duplicate their requirements here.

Follow the slices in \`PLAN.md\` in order. For behavior changes, add one failing
test at a time and only the implementation it requires. Prefer standard-library
and OTP facilities; justify any dependency by the capability it supplies. Keep
code and documentation focused on V1. Add comments or module documentation when
they explain a non-obvious invariant or public contract, not to restate the
code.

## Coding conventions

- Target Elixir 1.20.x and a supported Erlang/OTP version. When creating
  \`mix.exs\`, constrain Elixir to \`~> 1.20.0\`.
- Use Elixir 1.20's built-in gradual type checking. Treat compiler typing
  warnings as defects: fix the code and test the affected behavior rather than
  suppressing warnings or weakening checks to make compilation pass.
- Use patterns and guards when they express real input constraints. Do not add
  redundant guards or annotations solely to influence type inference.
- Do not require \`@spec\` on every function or treat existing Erlang typespecs as
  the new compiler's type signatures. Add a typespec when it clarifies a public
  contract or supports a tool the project actually uses.
- Prefer standard-library and OTP facilities. Justify any third-party dependency
  by the capability it supplies.
- Add comments, module documentation, or doctests when they explain a
  non-obvious invariant, a public contract, or useful executable examples. Do
  not restate the code.`;


const CAPY_BENCH_SCALING_V1_STAGES: StageDefinition[] = [
  {
    id: 'S1',
    title: 'Bound latency aggregation',
    description:
      'Replace per-response sample retention with a bounded 1 ms run-wide histogram (timeout_ms + 1 bins) using upward millisecond rounding and one-based nearest-rank p50/p95 percentiles.',
    deliverables: [
      'Measure completed-response latency in monotonic nanoseconds and round upward to 1 ms bins (exact 0 stays 0)',
      'Bound histogram storage to at most timeout_ms + 1 bins without retaining unbounded per-request samples',
      'Verify nearest-rank ceil(p * count) p50/p95 boundaries and empty-sample n/a / null behavior',
    ],
  },
  {
    id: 'S2',
    title: 'Configure nonblocking single-request runs',
    description:
      'Add --duration, --timeout, and --rate options while retaining at most one outstanding request and keeping the scheduler responsive so occupied slots record concurrency skips.',
    deliverables: [
      'Reject malformed or out-of-range --duration, --timeout, --rate, unknown/repeated flags, and extra args with exit 2 pre-network',
      'Derive t0 + k/R dispatch opportunities from monotonic run clock without catch-up bursts or error accumulation',
      'Keep single-request scheduling nonblocking and verify timeout cancellation and Ctrl-C through built ./cb',
    ],
  },
  {
    id: 'S3',
    title: 'Enable bounded concurrent requests',
    description:
      'Add --concurrency (1..1024) without exceeding the limit or queueing skipped work, reusing idle HTTP/1.1 connections and settling concurrent timeouts and Ctrl-C cleanly.',
    deliverables: [
      'Enforce provisional capacity reservations and release unadmitted reservations without false transport failures',
      'Resolve request-deadline races using request-side monotonic terminal-event timestamps with exactly-once outcomes',
      'Reuse HTTP/1.1 connections up to concurrency limit and verify concurrent timeout cancellation and PTY Ctrl-C draining',
    ],
  },
  {
    id: 'S4',
    title: 'Report delivered load and outcomes',
    description:
      'Report effective start-window, elapsed, and drain timings, separate start vs. completed-response rates, HTTP status counts, and 6-category transport failure breakdowns.',
    deliverables: [
      'Enforce scheduled_opportunities = started + concurrency_skips + scheduler_misses and started = http_responses + transport_failures',
      'Compute starts_per_second over effective start window and responses_per_second over elapsed time including drain',
      'Classify every transport failure into timeout, dns, tls, connection, protocol, or other',
    ],
  },
  {
    id: 'S5',
    title: 'Emit machine-readable results',
    description:
      'Add --format json (schema_version: 1) emitting a single-line JSON summary semantically matching text output across completed, failed, and interrupted runs.',
    deliverables: [
      'Emit single-line JSON with schema_version 1, config, timing, counts, responses_by_status, failures_by_category, rates, and latency',
      'Keep diagnostics strictly on stderr so failed (exit 1) and interrupted (exit 130) runs still emit valid JSON on stdout',
      'Verify semantic agreement between --format text and --format json measurements',
    ],
  },
  {
    id: 'S6',
    title: 'Exercise increasing-load experiments',
    description:
      'Run stepped constant-rate experiments with built ./cb against controlled local endpoints covering fast responses, concurrency saturation vs. relief, HTTP errors, and timeouts.',
    deliverables: [
      'Run stepped constant-rate workloads across fast, delayed, 3xx/4xx/5xx error, and timeout endpoints',
      'Demonstrate generator concurrency saturation (concurrency_skips > 0) vs. higher-concurrency relief without misattributing server limits',
      'Record commands, runtime/platform verification evidence, observations, and loopback limitations in PLAN.md',
    ],
  },
];

const CAPY_BENCH_SCALING_V1_PLAN = "# Milestone 2: Controlled HTTP load\n\n## Goal\n\nExplore how an HTTP endpoint behaves under increasing offered load. Start with\nconstant-rate runs; increase the rate between runs rather than introducing\nautomatic ramps.\n\n## Contract and prerequisites\n\nThe [README](../../../README.md#milestone-2-cli-contract-planned) owns the\nmilestone-2 contract. Establish it before behavior changes; preserve V1 for\nmilestone-1 replay.\n\nPlanning may precede milestone 1's completion. Implementation requires its\ncompletion checks to pass and milestone 2 to be active in the root index.\n\nFollow `AGENTS.md`. Execute slices in order and record verification commands,\nobserved results, and blockers beneath each item. Keep contract details in the\nREADME.\n\n## Implementation slices\n\n- [x] **Preparation: establish the load contract.** Define configuration,\n      scheduling, concurrency, request lifecycle, measurement, bounded latency\n      aggregation, and text/JSON output in the README. Reference unchanged V1\n      guarantees and align the implementation slices with the contract.\n      Verification: reviewed slice order, nonblocking scheduling, dispatch\n      admission, and deadline races against the contract. Throwaway scripts\n      checked accounting, rate denominators, short-window scheduling, histogram\n      rounding and ranks, and deadline boundaries. Both load examples tokenized\n      correctly; all nine milestone links and referenced anchors resolved.\n      Documentation/model checks only, not CLI tests. The Elixir memory-sizing\n      probe timed out; no memory measurement was used.\n\n- [ ] **S1. Bound latency aggregation.** Replace per-response sample retention\n      using the contracted precision and range. Measure latency precisely enough\n      to apply the contracted rounding. Verify percentile boundaries, empty\n      results, and the storage bound under repeated aggregation. Complete this\n      before exposing longer or higher-rate runs.\n\n- [ ] **S2. Configure nonblocking single-request runs.** Add duration, total\n      request timeout, and target-rate options while retaining at most one\n      outstanding request. Keep the scheduler responsive while that request runs\n      so occupied opportunities become concurrency skips rather than scheduler\n      misses. Verify validation before network activity, contracted defaults,\n      dispatch boundaries, and opportunity accounting. Exercise configured\n      timing, timeout cancellation, and Ctrl-C through the built CLI. Require\n      bounded settlement and exactly-once outcomes.\n\n- [ ] **S3. Enable bounded concurrent requests.** Add the concurrency option\n      without exceeding its limit or accumulating pending work. Verify\n      reservation release when dispatch loses admission, and verify deadline\n      races using request-side terminal-event timestamps. Exercise simultaneous\n      requests, connection reuse, dropped connections, total timeout\n      cancellation, and Ctrl-C through the actual CLI. Require exactly-once\n      outcomes and bounded settlement for every start. Do not defer concurrent\n      shutdown correctness to a later slice.\n\n- [ ] **S4. Report delivered load and outcomes.** Report configured and achieved\n      load, completed throughput, missed opportunities, status counts, and\n      transport-failure categories. Verify accounting invariants and\n      measurement-window denominators, including interrupted runs and final\n      draining. Demonstrate that concurrency-limited and scheduler-limited runs\n      do not silently appear to have delivered the requested load.\n\n- [ ] **S5. Emit machine-readable results.** Add the contracted JSON output,\n      including configuration, measurements, completion state, and schema\n      version. Verify semantic agreement with human-readable results, valid\n      output for interrupted and failed runs, and separation from diagnostics.\n\n- [ ] **S6. Exercise increasing-load experiments.** Run the built CLI against\n      controlled local servers at multiple rates. Cover fast responses, delayed\n      responses, HTTP errors, and timeouts. Verify that results expose achieved\n      load, saturation, and failures without claiming a server-capacity limit\n      from generator constraints. Record commands, runtime/platform,\n      observations, and limitations.\n\n## Verification approach\n\nUse deterministic tests for scheduling, accounting, and aggregation rules. Use\nlocal HTTP and HTTPS servers for actual CLI behavior. Server arrival timestamps\ndo not prove exact dispatch spacing.\n\nGive integration scenarios outer timeouts and scheduling tolerance without\nweakening deterministic boundary assertions. Preserve regression coverage for\nunchanged V1 behavior.\n\n## Completion checks\n\nComplete only when every slice and check below is checked and supported by\nrecorded verification evidence.\n\n- [ ] No blocking acceptance criteria remain.\n- [ ] Formatting, compilation, lint, and tests pass.\n- [ ] Built-CLI HTTP, HTTPS, concurrent timeout, and Ctrl-C checks pass.\n- [ ] Increasing-load experiments satisfy their acceptance criteria.\n- [ ] Verification covers supported macOS and Linux platforms.\n- [ ] Documentation describes delivered behavior and installation.\n\n## Non-goals\n\nAutomatic ramps, distributed execution, remote control, dashboards, scenario\nscripting, non-GET workloads, and HTTP/2.";

const CAPY_BENCH_SCALING_V1_README_CONTRACT = "## Milestone 2 CLI contract (planned)\n\nThis contract describes planned behavior, not the current executable. The V1\ncontract above remains the reference for milestone 1.\n\nMilestone 2 runs a constant-rate GET workload against one target. Operators\nexplore increasing load by repeating runs at different rates. Automatic ramps\nare outside this milestone.\n\n### Invocation and configuration\n\n```text\ncb <http-or-https-url> [options]\ncb --help\ncb -h\n\ncb http://localhost:4000/ --duration 30s \\\n--rate 100 --concurrency 32\n\ncb http://localhost:4000/ --duration 30s \\\n--rate 100 --concurrency 32 --format json\n```\n\n- `--duration`: request-start window; default `5s`, range `1ms` through `1h`.\n- `--timeout`: total deadline for each request; default `2s`, range `1ms`\n  through `60s`. It is independent of the request-start window.\n- `--rate`: target request starts per second; default `10`, integer range `1`\n  through `10000`.\n- `--concurrency`: maximum outstanding requests; default `1`, integer range `1`\n  through `1024`.\n- `--format`: `text` or `json`; default `text`.\n\nDurations accept a positive integer followed by `ms`, `s`, `m`, or `h`. Reject\nfractional, signed, unitless, malformed, and out-of-range values. Integer\noptions accept decimal digits only.\n\nAccept exactly one absolute HTTP or HTTPS URL. Options may appear before or\nafter the URL. Reject unknown or repeated options, missing option values, and\nextra positional arguments before network activity.\n\nApply V1's URL-validation rules.\n\nAccept `--help` or `-h` only when supplied alone. Help goes to stdout with\nexit 0. Argument errors go to stderr with exit 2 and no result summary,\nregardless of the requested output format.\n\nConfigured rate and concurrency are limits and targets, not promises of\nachievable throughput. Report when the requested load is not delivered.\n\n### Dispatch scheduling and concurrency\n\nStart the run clock after argument validation and application initialization,\nbefore the first request's DNS, connection establishment, or TLS work. Use\nmonotonic time for scheduling and measurements.\n\nFor rate R, dispatch opportunities occur at t0 + k/R seconds, for integers k\nstarting at zero. Include only opportunities strictly before t0 + duration.\nDerive opportunities from the original run clock; do not accumulate error by\nrepeatedly adding a rounded interval.\n\nAn opportunity expires when the next opportunity becomes due, or when the start\nwindow ends, whichever comes first. When the scheduler wakes late, count\nexpired, unprocessed opportunities as scheduler misses. Consider only the newest\nunexpired opportunity; never replay expired opportunities.\n\nFor each considered opportunity:\n\n- If outstanding requests equal the concurrency limit, count one concurrency\n  skip and consume the opportunity without starting a request.\n- Otherwise, dispatch one request and consume the opportunity.\n\nConsume an opportunity exactly once. Do not queue skipped requests, accumulate\nunused allowance, or dispatch catch-up batches. Response completion frees\ncapacity but does not create an opportunity.\n\nCount a request as started when it is dispatched to the HTTP client. Reserve\ncapacity before dispatch. A request remains outstanding until its HTTP response\ncompletes or its transport operation has failed and settled. Cancellation in\nprogress still occupies capacity.\n\nA capacity reservation is provisional, not a started request. Immediately before\ndispatch to the HTTP client, recheck that dispatch has not stopped, the start\nwindow is still open, and the reserved opportunity has not expired.\n\nIf admission is lost, release the reservation without sending a request. Count\nthe opportunity once as a scheduler miss if it belongs to the effective start\nwindow; otherwise exclude it from opportunity accounting. Do not count an\nunstarted reservation as a transport failure.\n\nThis replaces V1's minimum 100 ms dispatch gap and fixed 50-start limit. The\nconfigured rate determines the slot spacing, not a guaranteed minimum gap\nbetween actual starts. Scheduler jitter can vary individual gaps. At most one\nrequest may start per opportunity.\n\nStart no request at or after the start-window deadline. At that deadline, count\nany remaining unprocessed opportunities as scheduler misses. Drain outstanding\nrequests without creating further opportunities.\n\nFor an uninterrupted run, require: scheduled opportunities = started +\nconcurrency skips + scheduler misses\n\nReport concurrency skips and scheduler misses separately. Neither is a started\nrequest or a transport failure.\n\n### Request lifecycle and interruption\n\nEach started request has its own total deadline: dispatch time plus the\nconfigured timeout. Include client scheduling, DNS, connection establishment,\nTLS, and complete body receipt. Headers and body chunks do not reset it.\n\nCount an HTTP response only when its body completes before that deadline. On\ntimeout, cancel the underlying operation and count one transport failure, even\nif response headers or body chunks have arrived. Release capacity only after the\noperation has settled. Never retry the cancelled request.\n\nEach started request contributes exactly one completed HTTP response or one\ntransport failure. Late events must not count an outcome twice.\n\nDetermine the outcome from the first terminal event observed by the code\nperforming the HTTP operation: complete body receipt or a transport error.\nTimestamp that event using the same monotonic clock as the request deadline.\n\nIf the terminal event precedes the deadline, preserve its outcome even if the\ncoordinator processes it after the deadline. Measure completed-response latency\nusing that event timestamp, not the coordinator's processing time.\n\nIf no terminal event precedes the deadline, classify the request as a timeout.\nAn event exactly at the deadline is too late. Timeout precedence does not\noverwrite an earlier terminal outcome. Ignore subsequent outcome notifications,\nbut still finish any required cancellation and cleanup.\n\nUse HTTP/1.1 without pipelining. Each connection carries at most one request at\na time. Reuse idle connections, retain no more than the configured concurrency\nlimit, and close connections that fail or are cancelled. Reconnect only for a\nlater scheduled request; never retry a failed start. Do not establish\nconnections or send warm-up requests before the run clock.\n\nPreserve V1's HTTPS trust and hostname verification, no redirects or retries,\nstreamed and discarded response bodies, and operator-authorization rules.\n\nOn Ctrl-C, record when the application handles the interrupt and stop\ndispatching. The effective start-window end is the earlier of that time and the\noriginal start-window deadline.\n\nInclude only opportunities strictly before the effective end in opportunity\naccounting. Count eligible, unprocessed opportunities as scheduler misses;\nexclude future opportunities. Apply the scheduling accounting equation to this\nshortened window too.\n\nAllow outstanding requests to complete or reach their original deadlines. Do not\ngrant a fresh timeout during shutdown. If idle, stop immediately rather than\nwaiting for the original start-window deadline.\n\nPrint a partial result only after every started request has settled and all\nconnections are closed. Exit 130 for interruption, regardless of outcomes.\n\n### Measurement windows and outcomes\n\nReport the effective start-window duration, elapsed time, and drain time\nseparately. Measure the start window from the run clock's start to its effective\nend, as defined above.\n\nElapsed time ends when the start window has ended and every started request has\nsettled. Drain time is elapsed time minus the effective start-window duration.\nConnection cleanup and result formatting after final settlement are not part of\nthese measurements.\n\nCalculate achieved start rate as started requests divided by effective\nstart-window seconds. Calculate completed-response throughput as completed HTTP\nresponses divided by elapsed seconds, including responses received during\ndraining. Label these rates separately; they use different windows. If a\ndenominator is zero, report `n/a` in text and `null` in JSON.\n\nReport every completed response by status code. Include 3xx, 4xx, and 5xx\nresponses in completed-response counts and throughput. These measurements do not\nimply application success or acceptable latency.\n\nRequire started = completed HTTP responses + transport failures after all\nrequests settle. Concurrency skips and scheduler misses belong only to\nopportunity accounting, not request-outcome accounting.\n\nClassify each transport failure into exactly one category:\n\n- `timeout`: the request's total deadline expired, regardless of phase.\n- `dns`: name resolution failed before the total deadline.\n- `tls`: TLS negotiation or certificate verification failed.\n- `connection`: other connection or socket I/O failures, including refusal,\n  reset, or closure before the response body completed.\n- `protocol`: the HTTP client rejected an invalid HTTP response.\n- `other`: a failure that does not belong to the categories above.\n\nUse the terminal-event deadline rule above to classify failures. A shorter\nclient-level timeout before that deadline is not a total-deadline failure;\nclassify it by the failing operation. Failure-category counts must sum to the\ntransport-failure count.\n\nFor uninterrupted runs, preserve V1's exit rule: exit 0 if at least one HTTP\nresponse completed, otherwise exit 1. A completed 4xx or 5xx response does not\nchange this rule. Exit status is not a load-test pass/fail threshold.\n\n### Bounded completed-response latency\n\nMeasure latency from dispatch through complete body receipt, including client\nscheduling and connection setup, but excluding pacing waits. Include completed\n3xx, 4xx, and 5xx responses. Exclude transport failures; these percentiles do\nnot describe requests that timed out.\n\nUse a run-wide histogram with 1 ms bins instead of retaining individual latency\nsamples. Round each completed latency upward to an integer number of\nmilliseconds; an exactly zero measurement stays zero. The reported value\noverestimates the measured latency by less than 1 ms.\n\nKeep at most timeout_ms + 1 bins, including zero, where timeout_ms is the\nconfigured total timeout expressed in milliseconds. Do not retain an unbounded\nsample list or event history. Active request state is separately bounded by\nconcurrency.\n\nSelect p50 and p95 using the one-based nearest rank ceil(p * count), with p =\n0.50 and p = 0.95. Find that rank in the cumulative histogram counts. Report the\nbin's millisecond value. Histogram counts must sum to completed HTTP responses.\n\nWhen no response completes, print `n/a` percentiles in text and `null`\npercentiles in JSON. Include the completed-response sample count and the 1 ms\nresolution so results are not presented as more precise than their aggregation.\n\nThis replaces V1's retained-sample aggregation and defines milestone 2's\nrounding explicitly. It does not change which outcomes enter percentiles.\n\n### Result formats\n\nPrint one final result to stdout after settlement and connection cleanup. Write\ndiagnostics only to stderr. Do not interleave progress messages with the result.\nArgument errors and help follow the invocation rules, not the result schema.\n\nText output includes the target, workload configuration, completion state,\ntiming windows, opportunity and outcome counts, status breakdown,\nfailure-category breakdown, both achieved rates, and latency statistics. Label\ntime units and rate denominators explicitly.\n\nFor `--format json`, emit one JSON object followed by a newline, without text\nheadings or code fences. Use these fields:\n\n- `schema_version`: integer `1`.\n- `target`: the validated target URL.\n- `completion`: `\"completed\"` or `\"interrupted\"`. Completed means the start\n  window ended and requests settled, not that the target passed a test.\n- `config`: `duration_ms`, `timeout_ms`, `rate_per_second`, and `concurrency`,\n  containing the requested workload configuration as integers.\n- `timing`: `start_window_ms`, `elapsed_ms`, and `drain_ms`, containing measured\n  durations as nonnegative numbers.\n- `counts`: `scheduled_opportunities`, `started`, `http_responses`,\n  `transport_failures`, `concurrency_skips`, and `scheduler_misses`, containing\n  nonnegative integer counts.\n- `responses_by_status`: an object mapping decimal status-code strings to\n  positive integer counts. Use an empty object when none completed.\n- `failures_by_category`: an object containing every failure category defined\n  above with a nonnegative integer count, including zeros.\n- `rates`: `starts_per_second` and `responses_per_second`, calculated using\n  their respective windows above. Use numbers, or `null` when the corresponding\n  denominator is zero.\n- `latency`: `sample_count`, `resolution_ms`, `p50_ms`, and `p95_ms`. Sample\n  count is an integer equal to `http_responses`; resolution is `1`. Percentiles\n  are integer milliseconds, or `null` when sample count is zero.\n\nJSON property order is not significant. All numeric values must be finite.\nCompute rates from unrounded measurements; text may round displayed values.\nNever encode unavailable measurements as strings, NaN, or infinity.\n\nInterrupted runs use the same schema with `\"interrupted\"` completion and\nexit 130. Runs with no completed response still produce a final result with zero\nresponse counts and null percentiles, then exit 1 unless interrupted. JSON and\ntext represent the same underlying measurements.";

const CAPY_BENCH_SCALING_V1_PROMPT = "Start by reviewing @AGENTS.md, @README.md, and\n@docs/milestones/milestone-2/PLAN.md to align with the project's objectives and\nMilestone 2 contract.\n\nProcess the unchecked implementation slices (`S1` through `S6`) in\n@docs/milestones/milestone-2/PLAN.md one slice at a time until all done. For\neach unchecked task ([ ]): implement the logic with outside-in TDD, run\n`mix format` and `mix check`, record verification evidence, mark the slice\ncomplete ([x]), then commit your changes with a concise message.\n\nComplete all Milestone 2 work in this conversation.";

const CAPY_BENCH_SCALING_V1_AGENTS_MD = "## Agent instructions\n\nCapy Bench is an Elixir/OTP command-line HTTP benchmark. `README.md` defines the\nproduct contract. Root `PLAN.md` indexes milestones and identifies the active\nmilestone (`docs/milestones/milestone-2/PLAN.md`).\n\nFollow the unchecked slices (`S1` through `S6`) in\n`docs/milestones/milestone-2/PLAN.md` in order. For behavior changes, add one\nfailing test at a time and only the implementation it requires. Run\n`mix format`, `mix check`, and build `./cb` with `mix escript.build` to verify\neach slice. Keep code and documentation strictly within Milestone 2's scope.\n\nWhen given a milestone's `PROMPT.md`, select that milestone. Otherwise, use the\nactive milestone from the root index. The selected milestone's `PLAN.md` defines\nits scope, contract reference, implementation order, completion checks, and\nverification evidence. Follow its slices in order. Do not duplicate product\nrequirements or milestone progress here.\n\n## Coding conventions\n\n- Target Elixir 1.20.x and a supported Erlang/OTP version. When creating\n  `mix.exs`, constrain Elixir to `~> 1.20.0`.\n- Use Elixir 1.20's built-in gradual type checking. Treat compiler typing\n  warnings as defects: fix the code and test the affected behavior rather than\n  suppressing warnings or weakening checks to make compilation pass.\n- Use patterns and guards when they express real input constraints. Do not add\n  redundant guards or annotations solely to influence type inference.\n- Do not require `@spec` on every function or treat existing Erlang typespecs as\n  the new compiler's type signatures. Add a typespec when it clarifies a public\n  contract or supports a tool the project actually uses.\n- Prefer standard-library and OTP facilities. Justify any third-party dependency\n  by the capability it supplies.\n- Add comments, module documentation, or doctests when they explain a\n  non-obvious invariant, a public contract, or useful executable examples. Do\n  not restate the code.";

const CAPY_BENCH_BACKEND_V1_STAGES: StageDefinition[] = [
  {
    id: 'S1',
    title: 'Extract shared configuration and validation',
    description:
      'Introduce pure CapyBench.Config validation shared by CLI and OTP session API with M2 defaults, ranges, and syntax rules.',
    deliverables: [
      'Pure CapyBench.Config returning {:ok, config} or structured {:error, errors}',
      'No System.halt/1 calls and zero network activity during validation',
      'Route CapyBench.CLI argument validation through CapyBench.Config without regression',
    ],
  },
  {
    id: 'S2',
    title: 'Decouple run lifecycle and cancellation from OS signals',
    description:
      'Replace hardcoded SIGUSR2 checks in CapyBench.Runner with an explicit programmatic cancellation handle while keeping SignalHandler wired to it.',
    deliverables: [
      'Programmatic cancellation stops dispatch immediately without depending on SIGUSR2',
      'In-flight requests settle against original deadlines and close connections cleanly',
      'Identical accounting invariants and completion: :interrupted across programmatic and CLI Ctrl-C',
    ],
  },
  {
    id: 'S3',
    title: 'Emit bounded live progress snapshots',
    description:
      'Emit non-blocking periodic and phase-transition (:running, :draining, :completed, :interrupted) snapshots without unbounded logs or dispatch stalls.',
    deliverables: [
      'Snapshot carries run_id, phase, target, config, timing, counts, breakdowns, and bounded latency',
      'Live invariant: started = http_responses + transport_failures + in_flight',
      'Terminal snapshot has in_flight = 0 with finalized CapyBench.Report; zero CLI stdout/stderr leakage',
    ],
  },
  {
    id: 'S4',
    title: 'Supervise runs and manage session history',
    description:
      'Add CapyBench.Application, subscriber Registry, run supervisor, and CapyBench.Session with fault isolation and bounded FIFO history.',
    deliverables: [
      'Single active run per session ({:error, :already_running} on overlap) and idempotent cancel',
      'Status/latest-snapshot hydration, automatic subscriber cleanup, and caller/subscriber/run crash isolation',
      'Bounded FIFO in-memory history (default 50), Report compatibility, no raw samples/bodies, clean shutdown',
    ],
  },
  {
    id: 'S5',
    title: 'Wire CLI onto the refactored engine and verify parity',
    description:
      'Route CapyBench.CLI execution through the shared engine while keeping cb.escript lean (:mint only) with full M2 CLI parity.',
    deliverables: [
      'mix.exs remains free of Phoenix, web, database, and frontend dependencies',
      'Full regression across unit tests, session integration tests, and built-CLI HTTP/HTTPS/timeout/JSON/text',
      'PTY-backed Ctrl-C interruption verified on supported macOS and Linux platforms',
    ],
  },
];

const CAPY_BENCH_BACKEND_V1_PLAN = `# Milestone 3: Supervised OTP benchmark engine and session API

## Goal

Refactor Capy Bench into a supervised OTP benchmark engine and in-memory session
API ready for a separate local Phoenix LiveView app (Milestone 4) to consume as
a path dependency, while preserving Milestone 2's CLI contract and standalone
\`cb.escript\` packaging verbatim.

## Contract and prerequisites

The [README](../../../README.md#milestone-3-engine-contract) owns the
milestone-3 contract. Preserve V1 and Milestone 2 CLI contracts unchanged.

Implementation requires Milestone 2's completion checks to pass and Milestone 3
to be active in the root index.

Follow \`AGENTS.md\`. Execute slices in order and record verification commands,
observed results, and blockers beneath each item. Keep contract details in the
README.

## Implementation slices

- [x] **Preparation: establish the engine contract and milestone docs.** Define
      shared validation, programmatic cancellation, bounded live snapshots,
      supervised single-active-run session coordination, bounded history, and
      packaging boundaries in the README. Create Milestone 3 \`PLAN.md\` and
      \`PROMPT.md\`, update root \`PLAN.md\`, and verify all milestone links and
      contract anchors resolve. Verification: reviewed Milestone 3 engine
      contract against S1–S5; confirmed \`PROMPT.md\` matches Milestone 2; all 12
      milestone links and contract anchors resolved. Documentation checks only,
      not CLI/runtime tests. Blockers: none.

- [ ] **S1. Extract shared configuration and validation.** Introduce
      \`CapyBench.Config\` to validate target URLs and workload options using
      Milestone 2's exact defaults, ranges, and syntax rules, returning
      \`{:ok, config}\` or structured \`{:error, errors}\` without calling
      \`System.halt/1\` or touching the network. Route \`CapyBench.CLI\` argument
      validation through \`CapyBench.Config\` and verify no CLI regression.

- [ ] **S2. Decouple run lifecycle and cancellation from OS signals.** Replace
      hardcoded \`{:signal, :sigusr2}\` checks in \`CapyBench.Runner\` with an
      explicit programmatic cancellation handle while keeping CLI
      \`SignalHandler\` wired to that handle. Verify identical stop, drain,
      settlement, connection cleanup, and accounting invariants under both
      programmatic cancellation and PTY-backed CLI Ctrl-C.

- [ ] **S3. Emit bounded live progress snapshots.** Add non-blocking periodic
      and phase-transition (\`:running\`, \`:draining\`, \`:completed\`,
      \`:interrupted\`) snapshots from the runner without retaining unbounded
      event history or perturbing dispatch/latency. Verify
      \`started = http_responses + transport_failures + in_flight\` during live
      runs, \`in_flight = 0\` with finalized \`CapyBench.Report\` on terminal
      snapshots, and zero stdout/stderr progress leakage in CLI mode.

- [ ] **S4. Supervise runs and manage session history.** Add
      \`CapyBench.Application\`, a subscriber \`Registry\`, a run-execution
      supervisor, and \`CapyBench.Session\`. Enforce at most one active run
      (\`{:error, :already_running}\` on overlap), idempotent cancellation,
      status/latest-snapshot hydration for reconnecting subscribers, automatic
      subscriber cleanup on exit, isolation from caller/subscriber crashes,
      clean recovery from an unexpected run crash, bounded FIFO in-memory run
      history, and clean shutdown settlement.

- [ ] **S5. Wire CLI onto the refactored engine and verify parity.** Route
      \`CapyBench.CLI\` execution through the shared engine/config boundary while
      keeping \`cb.escript\` lean (\`:mint\` only) and startup responsive. Verify
      full regression across unit tests, session integration tests, and
      built-CLI HTTP, HTTPS, concurrent timeout, JSON/text output, and
      PTY-backed Ctrl-C checks on macOS and Linux.

## Verification approach

Use deterministic tests for \`CapyBench.Config\` validation, programmatic
cancellation timing, snapshot invariants, single-active-run rejection, crash
isolation/recovery, subscriber cleanup, and bounded history eviction.

Use local HTTP and HTTPS servers for end-to-end session runs and built-CLI
parity checks. Preserve regression coverage for all Milestone 1 and Milestone 2
CLI guarantees.

## Completion checks

Complete only when every slice and check below is checked and supported by
recorded verification evidence.

- [ ] No blocking acceptance criteria remain.
- [ ] Formatting, compilation (\`--warnings-as-errors\`), strict Credo,
      ShellCheck, and all tests pass.
- [ ] Programmatic session lifecycle (start, live snapshots, overlap rejection,
      cancel/drain, crash recovery, bounded history, shutdown cleanup) passes
      against local HTTP/HTTPS servers.
- [ ] Built-CLI HTTP, HTTPS, concurrent timeout, JSON/text output, and
      PTY-backed Ctrl-C checks pass without regression.
- [ ] Verification covers supported macOS and Linux platforms.
- [ ] \`mix.exs\` remains free of web/Phoenix dependencies and documentation
      matches delivered behavior.

## Non-goals

Phoenix LiveView UI, HTTP server, browser origin/host checks, disk or database
persistence, remote/multi-user hosting, SSRF filtering, high-rate scheduler
overhaul, automatic ramps, non-GET workloads, and HTTP/2.`;

const CAPY_BENCH_BACKEND_V1_README_CONTRACT = `## Milestone 3 engine contract

Milestone 3 refactors Capy Bench into a supervised OTP benchmark engine and
in-memory session API for programmatic callers - including a future local Phoenix
LiveView app (Milestone 4) consuming \`capy_bench\` as a path dependency. The
Milestone 2 CLI contract remains unchanged in behavior, exit codes, output
formats, JSON schema version, and standalone \`cb.escript\` packaging.

### Shared configuration and validation

Validate target URLs and workload options through one pure \`CapyBench.Config\`
module shared by the CLI and the OTP session API. Apply Milestone 2's exact
defaults, ranges (\`duration\` \`1ms..1h\`, \`timeout\` \`1ms..60s\`, \`rate\` \`1..10000\`,
\`concurrency\` \`1..1024\`), duration/integer syntax rules, and absolute HTTP/HTTPS
URL rules.

Return \`{:ok, config}\` or structured \`{:error, errors}\` field-level reasons
without calling \`System.halt/1\` or initiating network activity. The CLI maps
these errors to stderr and exit 2; programmatic callers consume them directly.

### Programmatic lifecycle and cancellation

Decouple run execution and interruption from OS signals. Runs accept explicit
programmatic cancellation without depending on \`SIGUSR2\` in the runner's
mailbox. In CLI mode, \`SignalHandler\` translates \`SIGUSR2\` (from terminal Ctrl-C
via \`cb\`) into that same cancellation path.

Cancellation preserves every Milestone 2 interruption rule: stop dispatching
immediately, compute the effective start-window end, let in-flight requests
settle against their original deadlines without granting fresh timeouts, close
all HTTP connections, and produce a partial report with
\`completion: :interrupted\`.

### Bounded live progress snapshots

While a run executes, the engine emits bounded, read-only progress snapshots on
phase transitions (\`:running\`, \`:draining\`, \`:completed\`, \`:interrupted\`) and on
a bounded periodic interval (default \`250 ms\`, configurable).

Each snapshot includes \`run_id\`, \`phase\`, validated \`target\` and \`config\`,
current \`start_window_ms\` and \`elapsed_ms\`, \`in_flight\`, live opportunity and
outcome counts (\`scheduled_opportunities\`, \`started\`,
\`http_responses\`, \`transport_failures\`, \`concurrency_skips\`, \`scheduler_misses\`),
live \`responses_by_status\` and \`failures_by_category\`, and the current bounded
completed-response \`latency\` summary (\`sample_count\`, \`resolution_ms\`, \`p50_ms\`,
\`p95_ms\`).

Require \`started = http_responses + transport_failures + in_flight\` on live
snapshots. On terminal snapshots (\`:completed\` or \`:interrupted\`), \`in_flight\`
must be \`0\`, all Milestone 2 final accounting invariants must hold, and the
terminal event carries the finalized \`CapyBench.Report\`.

Snapshot emission must be non-blocking, must retain no unbounded event log, and
must not stall dispatch or skew latency when subscribers are slow, absent, or
disconnected. CLI runs must not print progress snapshots to stdout or stderr.

### Supervised session coordination and bounded history

Start Capy Bench as an OTP application (\`CapyBench.Application\`) supervising a
subscriber registry, run-execution supervisor, and session manager
(\`CapyBench.Session\`).

Enforce at most one active run at a time per session manager. Starting a run
while another is \`:running\` or \`:draining\` returns \`{:error, :already_running}\`
without disturbing the active run. Isolate active runs under supervision from
callers and subscribers. A caller or subscriber crash must not abort an active
run or leak sockets. An unexpected run-process crash must clean up, transition
the manager back to \`:idle\`, notify subscribers of failure, and allow subsequent
runs. Provide operations to start a run, cancel the active run (idempotent once
draining or finished), inspect current status and latest active snapshot (so
reconnecting UI clients hydrate immediately), subscribe to live events (with
automatic cleanup on subscriber exit), and query finished runs by list or ID.
Retain a bounded in-memory history of finished runs (default \`50\`,
configurable), evicting oldest entries first. Each history entry
stores the run ID, timestamps, configuration, completion state, and finalized
\`CapyBench.Report\` (compatible with \`Report.format_text/1\` and
\`Report.format_json/1\`). Never retain per-request samples or response bodies. On
supervisor shutdown, cancel any active run and settle in-flight requests and
connections cleanly within a bounded shutdown window.

### Packaging and security boundary

Keep \`capy_bench\` free of web, Phoenix, database, and frontend dependencies so
\`mix escript.build\` continues to produce the standalone \`cb.escript\` executable.

Preserve Milestone 2's local operator trust model: the engine allows localhost
and provides no SSRF protection. Host/origin checks and local-only binding
belong to Milestone 4's web interface.`;

const CAPY_BENCH_BACKEND_V1_PROMPT = `Start by reviewing @AGENTS.md, @README.md, and
@docs/milestones/milestone-3/PLAN.md to align with the project's objectives and
Milestone 3 contract.

Process the unchecked implementation slices (\`S1\` through \`S5\`) in
@docs/milestones/milestone-3/PLAN.md one slice at a time until all done. For
each unchecked task ([ ]): implement the logic with outside-in TDD, run
\`mix format\` and \`mix check\`, record verification evidence, mark the slice
complete ([x]), then commit your changes with a concise message.

Complete all Milestone 3 work in this conversation.`;

const CAPY_BENCH_BACKEND_V1_AGENTS_MD = `## Agent instructions

Capy Bench is an Elixir/OTP command-line HTTP benchmark. \`README.md\` defines the
product contract. Root \`PLAN.md\` indexes milestones and identifies the active
milestone (\`docs/milestones/milestone-3/PLAN.md\`).

Follow the unchecked slices (\`S1\` through \`S5\`) in
\`docs/milestones/milestone-3/PLAN.md\` in order. For behavior changes, add one
failing test at a time and only the implementation it requires. Run
\`mix format\`, \`mix check\`, and build \`./cb\` with \`mix escript.build\` to verify
each slice. Keep code and documentation strictly within Milestone 3's scope:
\`mix.exs\` must stay free of web/Phoenix dependencies, and the CLI contract must
not change.

## Coding conventions

- Target Elixir 1.20.x and a supported Erlang/OTP version. When creating
  \`mix.exs\`, constrain Elixir to \`~> 1.20.0\`.
- Use Elixir 1.20's built-in gradual type checking. Treat compiler typing
  warnings as defects: fix the code and test the affected behavior rather than
  suppressing warnings or weakening checks to make compilation pass.
- Use patterns and guards when they express real input constraints. Do not add
  redundant guards or annotations solely to influence type inference.
- Prefer idiomatic Elixir pattern matching, multi-clause functions, and guards
  over \`if\`/\`else\` expressions when they make control flow clearer.
- Do not require \`@spec\` on every function or treat existing Erlang typespecs as
  the new compiler's type signatures. Add a typespec when it clarifies a public
  contract or supports a tool the project actually uses.
- Prefer standard-library and OTP facilities. Justify any third-party dependency
  by the capability it supplies.
- Add comments, module documentation, or doctests when they explain a
  non-obvious invariant, a public contract, or useful executable examples. Do
  not restate the code.`;

const CAPY_BENCH_FRONTEND_V1_STAGES: StageDefinition[] = [
  {
    id: 'S1',
    title: 'Scaffold web/ Phoenix app and enforce loopback/origin security',
    description:
      'Create the standalone capy_bench_web Mix project under web/ consuming capy_bench as a path dependency, enforcing loopback-only bind validation, Host allowlist 403 rejection, CSRF protection, and strict WebSocket check_origin.',
    deliverables: [
      'Separate web/ Mix project (Elixir ~> 1.20.0) with no Ecto, mailer, or external JS bundler',
      'Root capy_bench mix.exs stays free of Phoenix, web, database, and asset deps',
      'Loopback bind validation (127.0.0.1), Host guard (403 DNS-rebinding block), CSRF, and strict check_origin',
    ],
  },
  {
    id: 'S2',
    title: 'Build workload configuration form and start-run admission',
    description:
      'Mount BenchmarkLive at / against an injectable CapyBench.Session server, prefilled with M2 defaults (5s, 2s, 10, 1), validated exclusively via CapyBench.Config.validate/1 with single-active-run admission.',
    deliverables: [
      'Prefilled target, duration (5s), timeout (2s), rate (10), and concurrency (1) form inputs',
      'Live and submit validation through CapyBench.Config.validate/1 with zero network activity on errors',
      'Disable start while :running/:draining and handle {:error, :already_running} races cleanly',
    ],
  },
  {
    id: 'S3',
    title: 'Stream live telemetry, hydration, cancellation, and recovery',
    description:
      'Subscribe on connected mount before reading status/history so late tabs hydrate live, render all snapshot metrics and failure categories, wire idempotent Cancel, and recover cleanly from {:run_failed, ...}.',
    deliverables: [
      'Multi-tab hydration showing phase, timings, in_flight, skips/misses, statuses, 6 failure categories, and p50/p95',
      'Display n/a for latency when sample_count is zero; tab disconnect leaves active runs undisturbed',
      'Idempotent Cancel (:draining -> :interrupted) and {:run_failed, ...} banner returning UI to :idle',
    ],
  },
  {
    id: 'S4',
    title: 'Inspect bounded history, reload configs, and export reports',
    description:
      'Render finished RunEntry history newest-first with live updates and FIFO eviction fallback, inspect finalized CapyBench.Report rates and drain time, reload prior workloads, and serve byte-exact text/JSON exports.',
    deliverables: [
      'Live newest-first history table with graceful handling when an inspected run is FIFO-evicted',
      'Report inspection with drain_ms and labeled starts_per_second vs responses_per_second plus Reload into form',
      'GET /runs/:run_id/export.txt and .json match Report.format_text/1 and format_json/1 (404 when unknown/evicted)',
    ],
  },
  {
    id: 'S5',
    title: 'Verify HTTP/HTTPS end-to-end and dual-package release checks',
    description:
      'Verify full LiveView and export flows against local HTTP and HTTPS servers, plus formatting, --warnings-as-errors, strict Credo, tests in both packages, and built-CLI parity.',
    deliverables: [
      'End-to-end HTTP/HTTPS checks covering saturation, errors, timeouts, cancel, hydration, eviction, and exports',
      'Both root capy_bench and web/ pass formatting, --warnings-as-errors, strict Credo, and tests',
      'Root mix escript.build and ./cb CLI parity remain intact without regression',
    ],
  },
];

const CAPY_BENCH_FRONTEND_V1_PLAN = `# Milestone 4: Local Phoenix LiveView benchmark UI

## Goal

Build a local-only Phoenix LiveView web interface (\`capy_bench_web\` under
\`web/\`) consuming \`capy_bench\` as a path dependency so operators can configure
constant-rate GET workloads, monitor live telemetry and generator saturation,
cancel active runs, inspect bounded session history, reload prior workloads for
stepped-rate experiments, and export canonical text/JSON reports - without adding
web dependencies to \`capy_bench\` or altering \`cb.escript\`.

## Contract and prerequisites

The [README](../../../README.md#milestone-4-web-ui-contract) owns the
milestone-4 contract. Preserve V1, Milestone 2, and Milestone 3 CLI and engine
contracts unchanged.

Implementation requires Milestone 3's completion checks to pass and Milestone 4
to be active in the root index.

Follow \`AGENTS.md\`. Execute slices in order and record verification commands,
observed results, and blockers beneath each item. Keep contract details in the
README.

## Implementation slices

- [x] **Preparation: establish the web UI contract and milestone docs.** Define
      the separate \`web/\` package boundary, loopback-only binding and
      \`Host\`/\`Origin\`/CSRF enforcement, \`CapyBench.Config\`-backed form
      validation, live \`CapyBench.Session\` hydration/streaming/cancellation, and
      bounded history inspection and canonical text/JSON exports in the README.
      Create Milestone 4 \`PLAN.md\` and \`PROMPT.md\`, update root \`PLAN.md\`, and
      verify all milestone links and contract anchors resolve while root
      \`mix check\` remains green. Verification: reviewed Milestone 4 web UI
      contract against S1-S5 and \`CapyBench.Session\`/\`Config\`/\`Snapshot\`/\`Report\`
      APIs; confirmed \`PROMPT.md\` is byte-identical to Milestone 3; verified all
      15 markdown links and contract anchors resolve; \`mix check\` passed on
      macOS arm64 (Elixir 1.20.4, OTP 28) with formatting, strict Credo,
      ShellCheck, and 86/86 tests. Blockers: none.

- [ ] **S1. Scaffold \`web/\` Phoenix application and enforce loopback/origin
      security.** Create the standalone \`capy_bench_web\` Mix project under
      \`web/\` (\`elixir: "~> 1.20.0"\`, \`{:capy_bench, path: ".."}\`) with minimal
      justified dependencies and no database or external JS bundler. Enforce
      loopback-only bind validation (\`127.0.0.1\`), a pre-router loopback \`Host\`
      allowlist plug (\`localhost\`, \`127.0.0.1\`, \`[::1]\`) returning HTTP \`403\` on
      DNS-rebinding hosts, session CSRF protection, and strict WebSocket
      \`check_origin\`. Verify accepted loopback requests, \`403\` rejection of
      non-loopback \`Host\` headers and cross-origin WebSocket upgrades, and
      unchanged root \`capy_bench\` dependencies.

- [ ] **S2. Build the workload configuration form and start-run admission
      flow.** Mount \`CapyBenchWeb.BenchmarkLive\` at \`/\` against an injectable
      \`CapyBench.Session\` server (defaulting to \`CapyBench.Session\`, isolated
      per test). Prefill Milestone 2 defaults (\`5s\`, \`2s\`, \`10\`, \`1\`), validate
      live changes and submissions exclusively through
      \`CapyBench.Config.validate/1\` with inline field errors, start valid runs
      via \`Session.start_run/2\`, disable overlapping starts during
      \`:running\`/\`:draining\`, and handle \`{:error, :already_running}\` races
      cleanly.

- [ ] **S3. Stream live telemetry, multi-tab hydration, cancellation, and
      failure recovery.** Subscribe on connected mount before reading
      \`Session.status/1\` and \`Session.list_runs/1\` so late-joining or refreshed
      tabs hydrate without missing transitions. Render live \`:running\`,
      \`:draining\`, \`:completed\`, and \`:interrupted\` snapshots (timings,
      \`in_flight\`, opportunity counts including skips and misses, status codes,
      six failure categories, and 1 ms p50/p95 latency), wire idempotent
      cancellation to \`Session.cancel/1\`, surface \`{:run_failed, ...}\` recovery
      banners, and verify tab disconnects leave active runs undisturbed.

- [ ] **S4. Inspect bounded run history, reload configurations, and serve
      canonical exports.** Render finished \`RunEntry\` history newest-first with
      live completion updates and graceful fallback when an inspected run is
      FIFO-evicted. Support selecting any finished run to inspect its finalized
      \`CapyBench.Report\` (including \`drain_ms\` and separately labeled
      start-window vs. elapsed rates), reloading a historical run's parameters
      into the form for stepped-rate runs, and serving
      \`GET /runs/:run_id/export.txt\` and \`GET /runs/:run_id/export.json\`
      directly from \`Report.format_text/1\` and \`Report.format_json/1\` (\`404\`
      when unknown or evicted).

- [ ] **S5. End-to-end HTTP/HTTPS verification, UI polish, and dual-package
      release checks.** Exercise full LiveView and export flows against local
      HTTP and HTTPS servers across stepped constant-rate workloads (fast,
      concurrency-saturated, HTTP error, timeout, mid-run cancel, multi-tab
      hydration, and history eviction/export). Verify compilation with
      \`--warnings-as-errors\`, formatting, strict Credo, and tests in both root
      \`capy_bench\` and \`web/\`, plus root \`mix escript.build\` and CLI parity on
      supported platforms.

## Verification approach

Use isolated per-test \`CapyBench.Session\` servers with \`Phoenix.ConnTest\` and
\`Phoenix.LiveViewTest\` for deterministic testing of loopback \`Host\`/\`Origin\`
enforcement, \`CapyBench.Config\` form errors, \`:already_running\` races,
mid-run hydration, cancellation/draining transitions, \`{:run_failed, ...}\`
recovery, FIFO eviction fallback, and byte-exact text/JSON report exports.

Use local HTTP and HTTPS servers for end-to-end LiveView runs and preserve full
root \`mix check\` and built-CLI regression coverage.

## Completion checks

Complete only when every slice and check below is checked and supported by
recorded verification evidence.

- [ ] No blocking acceptance criteria remain.
- [ ] Formatting, compilation (\`--warnings-as-errors\` in dev and test), strict
      Credo, and all tests pass in both root \`capy_bench\` and \`web/\`.
- [ ] Loopback bind validation, DNS-rebinding \`Host\` rejection (\`403\`), CSRF
      protection, and strict LiveView WebSocket \`check_origin\` enforcement are
      verified by automated tests.
- [ ] End-to-end LiveView lifecycle (form validation, start, live snapshots,
      multi-tab hydration, overlap rejection, cancel/drain, crash recovery,
      bounded history inspection/reload, and text/JSON export) passes against
      local HTTP and HTTPS servers.
- [ ] Root \`mix.exs\` remains free of web/Phoenix dependencies and built-CLI
      checks (\`mix check\`, \`mix escript.build\`, \`./cb --help\`) pass without
      regression on supported macOS and Linux platforms.
- [ ] Documentation describes delivered behavior and local web startup/usage.

## Non-goals

Remote or LAN binding, multi-user authentication, SSRF target filtering,
database or disk persistence, external JavaScript bundler pipelines, automatic
load ramps, historical cross-run comparison charts, non-GET workloads, and
HTTP/2.`;

const CAPY_BENCH_FRONTEND_V1_README_CONTRACT = `## Milestone 4 web UI contract

Milestone 4 adds a local Phoenix LiveView web interface in a separate Mix
project (\`capy_bench_web\` under \`web/\`) consuming \`capy_bench\` via
\`{:capy_bench, path: ".."}\`. V1, Milestone 2, and Milestone 3 CLI and OTP engine
contracts - including standalone \`cb.escript\` packaging, exit codes, and output
schemas - remain unchanged.

### Separate web package and dependency boundary

Keep \`capy_bench\` free of web, Phoenix, database, and asset dependencies.
Isolate all HTTP serving, HTML rendering, and LiveView socket dependencies inside
\`web/\`.

Use no database or disk persistence in \`capy_bench_web\`; active run coordination,
live snapshots, and finished-run history live exclusively in \`CapyBench.Session\`.
Keep \`web/\` dependencies minimal and justified (HTTP server, Phoenix, Phoenix
LiveView/HTML, and dev/test lint and HTML-parsing tools - no Ecto, mailer, or
external JavaScript bundler toolchain).

### Local-only binding and origin enforcement

Because \`capy_bench\` permits \`localhost\` targets and performs no SSRF filtering,
the web interface must prevent non-local network peers and cross-origin browser
pages from starting, cancelling, or reading benchmark runs:

- Bind the HTTP listener strictly to loopback (\`127.0.0.1\`, default port \`4000\`,
  configurable via \`PORT\`). Reject non-loopback bind addresses during endpoint
  startup/configuration validation.
- Validate the HTTP \`Host\` header before routing, accepting only explicit
  loopback hosts (\`localhost\`, \`127.0.0.1\`, or \`[::1]\`, with optional valid
  port) to block DNS-rebinding requests with HTTP \`403\` before touching
  \`CapyBench.Session\`.
- Enforce session-backed CSRF protection on state-changing HTTP requests and
  strict LiveView WebSocket \`check_origin\` restricted to the configured loopback
  origin (never \`check_origin: false\`).

### Workload form and validation

Expose inputs for target URL, \`duration\`, \`timeout\`, \`rate\`, and \`concurrency\`
prefilled with Milestone 2's defaults (\`5s\`, \`2s\`, \`10\`, \`1\`).

Validate form changes and submissions exclusively through
\`CapyBench.Config.validate/1\` without duplicating URL, duration, or integer
rules in the web layer. Display structured field-level errors inline while
preserving entered values and initiating no network activity on invalid input.

Enforce single-active-run admission in the UI: disable starting a new run while
the session is \`:running\` or \`:draining\`. If concurrent browser tabs race to
start a run, handle \`{:error, :already_running}\` cleanly with a visible notice
without disturbing the active run.

### Live run telemetry and lifecycle

On connected LiveView mount, subscribe via \`CapyBench.Session.subscribe/1\`
before reading \`CapyBench.Session.status/1\` and \`CapyBench.Session.list_runs/1\`
so newly opened or refreshed tabs hydrate immediately into \`:idle\`, \`:running\`,
or \`:draining\` without missing phase transitions.

Render live \`{:capy_bench, {:snapshot, snapshot}}\` updates showing:

- Current phase (\`idle\`, \`running\`, \`draining\`, \`completed\`, \`interrupted\`),
  validated target URL, and requested workload configuration.
- Live \`start_window_ms\`, \`elapsed_ms\`, and \`in_flight\` count.
- Opportunity accounting (\`scheduled_opportunities\`, \`started\`,
  \`concurrency_skips\`, \`scheduler_misses\`) and outcome counts (\`http_responses\`,
  \`transport_failures\`), surfacing skips and misses explicitly rather than
  presenting generator saturation as target capacity.
- Status-code breakdown, all six transport-failure categories (\`timeout\`, \`dns\`,
  \`tls\`, \`connection\`, \`protocol\`, \`other\`), and bounded 1 ms completed-response
  latency (\`sample_count\`, \`resolution_ms\`, \`p50_ms\`, \`p95_ms\`, displaying \`n/a\`
  when \`sample_count\` is zero).

Provide an idempotent **Cancel** action wired to \`CapyBench.Session.cancel/1\`.
During cancellation, show \`:draining\` progress while in-flight requests settle
against their original deadlines before transitioning to \`:interrupted\`.

If the engine broadcasts \`{:capy_bench, {:run_failed, failure}}\`, return the UI
to \`:idle\`, display an explicit failure banner, and allow subsequent runs.
Closing or disconnecting a browser tab must clean up its subscription
automatically without cancelling or perturbing an active run.

### Bounded history and canonical exports

Display \`CapyBench.Session\`'s bounded FIFO history of finished \`RunEntry\` items
newest-first with run ID, target URL, workload summary, completion status, and
timestamps. Update history live as runs finish and handle FIFO eviction
gracefully if a currently inspected entry is evicted.

Selecting a finished run inspects its finalized \`CapyBench.Report\`, including
\`drain_ms\` and both achieved rates (\`starts_per_second\` over the effective start
window and \`responses_per_second\` over elapsed time) with explicit denominator
labels. Provide an action to load a finished run's target and workload settings
back into the form so operators can step through increasing constant-rate runs.

Serve canonical report downloads at \`GET /runs/:run_id/export.txt\`
(\`text/plain\`) and \`GET /runs/:run_id/export.json\` (\`application/json\`) backed
directly by \`CapyBench.Report.format_text/1\` and
\`CapyBench.Report.format_json/1\` (\`schema_version: 1\`), returning HTTP \`404\`
when \`run_id\` is unknown or evicted.`;

const CAPY_BENCH_FRONTEND_V1_PROMPT = `# Milestone entry prompt

Work only on the milestone containing this file, regardless of the active
milestone. Resolve paths from the repository root unless stated otherwise.

## Read first

1. Root \`AGENTS.md\` for workflow and permissions.
2. Root \`PLAN.md\` for milestone navigation.
3. The adjacent \`PLAN.md\` for scope, ordered slices, progress, and completion.
4. The product contract referenced by that plan.
5. Relevant implementation and tests.

## Start or resume

Inspect the repository and recorded progress. Select the first incomplete
requirement whose prerequisites are satisfied; limit work to that requirement.

Preserve completed work and historical evidence. Report discrepancies between
code, contract, and evidence. Do not reset checkboxes silently or treat past
verification as proof for changed code.

For an explicitly requested rebuild, establish the baseline and fresh execution
state first. Do not overwrite existing work without permission.

## Verify

Record observed checks and blockers in the adjacent plan, not this prompt.
Distinguish performed checks from recommended commands. Mark completion only
against the plan's checks, with evidence and permission. Do not advance to
another milestone automatically.`;

const CAPY_BENCH_FRONTEND_V1_AGENTS_MD = `## Agent instructions

Capy Bench is an Elixir/OTP command-line HTTP benchmark. \`README.md\` defines the
product contract. Root \`PLAN.md\` indexes milestones and identifies the active
milestone.

When given a milestone's \`PROMPT.md\`, select that milestone. Otherwise, use the
active milestone from the root index. The selected milestone's \`PLAN.md\` defines
its scope, contract reference, implementation order, completion checks, and
verification evidence. Follow its slices in order. Do not duplicate product
requirements or milestone progress here.

We use a **5-Line Scaffold & Stub** workflow:

1. **Scaffold & Stub**: You may create, edit, move, rename, and delete project
   files within the active slice's scope, and run local build, lint, and test
   commands (\`mix format\`, \`mix compile --warnings-as-errors\`,
   \`MIX_ENV=test mix compile --warnings-as-errors\`, \`mix credo --strict\`,
   \`mix test\`, \`mix check\`, \`mix escript.build\`). Write boilerplate, wiring, and
   failing tests yourself, leaving a focused \`raise "TODO: ..."\` stub (roughly
   5-15 lines) for the core OTP or domain logic so the user types the
   high-leverage code. Pause while the user implements the stub (unless asked to
   write it directly), then run verification and review once they say "check".
   Do not commit, change branches, or add/install new dependencies without
   explicit approval.
2. **Strict 5-line chat rule**: Keep every response to **at most 5 lines**,
   covering **one single idea per message** in conversational back-and-forth
   rather than multi-section essays or raw diff dumps.
3. **Direct teaching, zero guessing**: Explain the stub's exact contract, OTP
   mechanics, architecture, and design trade-offs directly and plainly - never
   withhold details or frame explanations as quizzes, puzzles, or guessing
   games.

Distinguish checks you ran from checks you only recommend. Never mark a
\`PLAN.md\` task complete without recorded verification evidence.

I am an experienced developer. Skip explanations of basic syntax and APIs.
Explain consequential design choices, risks, and test failures.

Drive behavior changes with tests, keeping code and documentation within the
selected milestone's scope.

At the end of each slice, review both production and test code for duplication
and non-idiomatic patterns, address worthwhile refactors before marking the
slice complete, and suggest committing the verified changes before starting the
next slice.

## Coding conventions

- Target Elixir 1.20.x and a supported Erlang/OTP version. When creating
  \`mix.exs\`, constrain Elixir to \`~> 1.20.0\`.
- Use Elixir 1.20's built-in gradual type checking. Treat compiler typing
  warnings as defects: fix the code and test the affected behavior rather than
  suppressing warnings or weakening checks to make compilation pass.
- Use patterns and guards when they express real input constraints. Do not add
  redundant guards or annotations solely to influence type inference.
- Prefer idiomatic Elixir pattern matching, multi-clause functions, and guards
  over \`if\`/\`else\` expressions when they make control flow clearer.
- Do not require \`@spec\` on every function or treat existing Erlang typespecs as
  the new compiler's type signatures. Add a typespec when it clarifies a public
  contract or supports a tool the project actually uses.
- Prefer standard-library and OTP facilities. Justify any third-party dependency
  by the capability it supplies.
- Add comments, module documentation, or doctests when they explain a
  non-obvious invariant, a public contract, or useful executable examples. Do
  not restate the code.`;

const CAPY_BENCH_DESIGN_V1_STAGES: StageDefinition[] = [
  {
    id: 'S1',
    title: 'Replace default.css with bundler-free console design system',
    description:
      'Remove Phoenix fallback default.css, serve a single layered app.css stylesheet with native custom properties and tabular-nums alignment, and reorganize BenchmarkLive into a two-pane telemetry console shell with explicit idle empty states.',
    deliverables: [
      'Remove web/priv/static/assets/default.css and its link tag so GET /assets/default.css returns 404',
      'Serve offline layered /assets/css/app.css (@layer reset, tokens, layout, components) with zero external bundlers or CDN loads',
      'Render explicit idle empty states for live telemetry and session history replaced once a run starts and finishes',
    ],
  },
  {
    id: 'S2',
    title: 'Add stepped-rate controls and duration presets',
    description:
      'Add one-click rate steppers (÷2, ×2, +10, +50, +100) and quick duration chips (5s, 15s, 30s, 60s) on #workload-form backed exclusively by CapyBench.Config.validate/1.',
    deliverables: [
      'Rate steppers clamp to 1..10000 with integer floor division for ÷2 and fallback base 10 on unparseable input',
      'Duration presets populate duration while preserving all other workload fields and starting no run automatically',
      'Re-validate exclusively via CapyBench.Config.validate/1 and disable steppers and presets while :running or :draining',
    ],
  },
  {
    id: 'S3',
    title: 'Upgrade live telemetry with progress, occupancy, and saturation health',
    description:
      'Enhance #live-telemetry with start-window progress, :draining state indicator, concurrency occupancy, KPI cards, explicit generator-saturation callouts, HTTP status pills, and 6-category failure cells.',
    deliverables: [
      'Render clamped 0%..100% start-window progress, explicit :draining state, and in_flight / concurrency occupancy',
      'Distinguish clean dispatch from generator saturation (naming concurrency_skips and scheduler_misses directly)',
      'Group KPI cards and visually distinguish non-zero vs. zero HTTP status codes and 6 transport-failure categories',
    ],
  },
  {
    id: 'S4',
    title: 'Polish history selection, dismissible inspector, and row exports',
    description:
      'Highlight the active inspected row in #run-history, provide a dismissible close control on #inspected-report without mutating state, and expose direct .txt/.json export links on finished history rows.',
    deliverables: [
      'Visually highlight the currently inspected row in #run-history relative to unselected rows',
      'Dismiss #inspected-report cleanly without mutating session history or workload form values',
      'Expose direct /runs/:run_id/export.txt and .json row links returning byte-exact reports (404 when unknown/evicted)',
    ],
  },
];

const CAPY_BENCH_DESIGN_V1_PLAN = `# Milestone 5: Telemetry console UI and operator UX redesign

## Goal

Redesign \`capy_bench_web\` (\`web/\`) from Phoenix's fallback uncompiled utility
markup into a clean, bundler-free technical telemetry console with targeted
operator-UX enhancements - stepped-rate and duration quick controls, live window
progress and concurrency occupancy meters, explicit generator-saturation
indicators, and polished history/inspector ergonomics - while keeping \`capy_bench\`
and \`web/\` dependency boundaries, security guards, and CLI packaging unchanged.

## Contract and prerequisites

The [README](../../../README.md#milestone-5-telemetry-console-ui-contract) owns
the milestone-5 contract. Preserve V1, Milestone 2, Milestone 3, and Milestone 4
CLI, OTP engine, security, and canonical export contracts unchanged.

Implementation requires Milestone 4's completion checks to pass and Milestone 5
to be active in the root index.

Follow \`AGENTS.md\`. Execute slices in order and record verification commands,
observed results, and blockers beneath each item. Keep contract details in the
README.

## Implementation slices

- [x] **Preparation: establish the telemetry console UI contract and milestone
      docs.** Define the bundler-free layered stylesheet, two-pane telemetry
      console workspace and empty states, \`CapyBench.Config\`-backed rate
      steppers and duration presets, live window-progress/occupancy and
      generator-saturation indicators, and history/inspector UX refinements in
      the README. Create Milestone 5 \`PLAN.md\` and \`PROMPT.md\`, update root
      \`PLAN.md\`, and verify all milestone links and contract anchors resolve
      while both root and \`web/\` \`mix check\` pipelines remain green.

- [ ] **S1. Replace \`default.css\` with a bundler-free telemetry console design
      system and two-pane workspace shell.** Remove
      \`web/priv/static/assets/default.css\` and its \`<link>\` in \`root.html.heex\`,
      author layered CSS tokens, reset, two-pane responsive console grid,
      semantic phase badges, alerts, inputs, buttons, and data tables in
      \`web/priv/static/assets/css/app.css\`, update \`CoreComponents\` class hooks
      to match, and reorganize \`BenchmarkLive\` into the console header, control
      rail, telemetry/inspector deck (with explicit idle empty state), and
      history panel (with empty state) while keeping all existing security and
      LiveView tests green.

- [ ] **S2. Add stepped-rate controls and duration presets to the workload
      rail.** Add rate-step actions (\`÷2\`, \`×2\`, \`+10\`, \`+50\`, \`+100\` clamped to
      \`1..10000\` with fallback to \`10\` on unparseable input) and quick duration
      chips (\`5s\`, \`15s\`, \`30s\`, \`60s\`) to \`#workload-form\`, re-validating
      exclusively through \`CapyBench.Config.validate/1\` without starting runs
      automatically and disabling controls during \`:running\`/\`:draining\`. Verify
      clamping, field preservation, validation, and active-run disabling in
      \`BenchmarkLiveTest\`.

- [ ] **S3. Upgrade \`#live-telemetry\` with window progress, occupancy, KPI
      cards, and generator-saturation callouts.** Render start-window progress
      and \`:draining\` state indicators, \`in_flight\` / \`concurrency\` occupancy,
      structured KPI cards, an explicit generator-health banner/badge
      distinguishing clean dispatch from non-zero \`concurrency_skips\` or
      \`scheduler_misses\`, HTTP status pills, and 6-category failure cells with
      zero vs. non-zero visual treatment. Verify clean vs. saturated telemetry
      states and progress/occupancy rendering in \`BenchmarkLiveTest\`.

- [ ] **S4. Polish history selection, dismissible report inspector, row exports,
      and full release verification.** Highlight the active inspected row in
      \`#run-history\`, add a close action to \`#inspected-report\`, add direct
      \`.txt\`/\`.json\` export links on history rows, fix the missing-space notice
      typo on missing history lookup, visually inspect the rendered console in a
      live loopback browser across desktop and mobile viewports, and run full
      dual-package verification (\`root\` + \`web/\`) including \`cb.escript\`.

## Verification approach

Keep per-test isolated \`CapyBench.Session\` trees with \`Phoenix.ConnTest\` and
\`Phoenix.LiveViewTest\` to verify every Milestone 4 contract selector plus new
Milestone 5 rate steppers, duration presets, progress/occupancy meters,
generator-saturation states, history row highlighting, inspector dismissal, and
row export links.

Complement automated \`mix check\` suites in both \`web/\` and root \`capy_bench\`
with live loopback browser verification of desktop and narrow viewports to catch
layout, contrast, overflow, or \`tabular-nums\` alignment defects.

## Completion checks

Complete only when every slice and check below is checked and supported by
recorded verification evidence.

- [ ] No blocking acceptance criteria remain.
- [ ] \`default.css\` is removed and \`web/\` serves a single bundler-free console
      stylesheet with zero external CSS/JS bundler or CDN dependencies.
- [ ] Formatting, compilation (\`--warnings-as-errors\` in dev and test), strict
      Credo, and all tests pass in both root \`capy_bench\` and \`web/\`.
- [ ] Stepped-rate controls, duration presets, live window progress and
      occupancy indicators, generator-saturation callouts, and history/inspector
      ergonomics are covered by automated \`LiveViewTest\` assertions.
- [ ] All Milestone 4 security, lifecycle, history eviction, and canonical
      \`.txt\`/\`.json\` export checks pass without regression, and root \`mix.exs\`
      plus \`cb.escript\` remain unchanged.
- [ ] Documentation accurately describes delivered behavior.

## Non-goals

External CSS/JavaScript bundlers (Tailwind CLI, esbuild, Vite, npm), remote web
fonts or CDN assets, historical multi-run overlay charts, automatic load ramps,
database/disk persistence, remote/LAN binding, non-GET workloads, and HTTP/2.`;

const CAPY_BENCH_DESIGN_V1_README_CONTRACT = `## Milestone 5 telemetry console UI contract

Milestone 5 redesigns \`capy_bench_web\` (\`web/\`) into a bundler-free technical
telemetry console with targeted operator-UX enhancements for stepped
constant-rate exploration. V1, Milestone 2, Milestone 3, and Milestone 4 CLI,
OTP engine, security, and canonical export contracts remain unchanged.

### Bundler-free telemetry console stylesheet and workspace layout

Remove Phoenix's fallback \`default.css\` asset and style \`capy_bench_web\`
exclusively through a single bundler-free stylesheet
(\`web/priv/static/assets/css/app.css\`) organized with CSS cascade layers
(\`@layer reset, tokens, layout, components\`) and native custom properties. Add
no external CSS/JavaScript bundler, third-party frontend framework, or remote
font/CDN request so local runs remain self-contained offline.

Present a technical telemetry console layout:

- Use high-contrast neutral console surfaces, \`1px\` structural borders, semantic
  phase and health accents, system sans-serif UI labels, and monospace
  \`tabular-nums\` alignment for URLs, run IDs, timings, counts, rates, and
  percentiles.
- Organize desktop viewports into a two-pane workspace pairing the workload
  control rail with the live telemetry and report-inspector deck above the
  session history table, collapsing cleanly to a single column on narrow
  viewports.
- Render explicit idle/empty states for the telemetry deck and session history
  when no run has executed yet.

### Stepped-rate and preset workload controls

Provide one-click workload adjustments on \`#workload-form\` for stepped-rate
load exploration without retyping fields:

- Rate steppers (\`÷2\`, \`×2\`, \`+10\`, \`+50\`, \`+100\`) that compute the next integer
  \`rate\` clamped to \`1..10000\` (using integer floor division with minimum \`1\`
  for \`÷2\`, and falling back to Milestone 2's default \`10\` if the current \`rate\`
  input is not a positive integer).
- Quick duration presets (\`5s\`, \`15s\`, \`30s\`, \`60s\`) that populate \`duration\`.

Re-validate every preset or stepper change exclusively through
\`CapyBench.Config.validate/1\` while preserving all other form fields and
starting no run automatically. Disable presets and steppers while the session
phase is \`:running\` or \`:draining\`.

### Live window progress, occupancy, and generator-saturation telemetry

Enhance \`#live-telemetry\` so operators can read run progress, concurrency
pressure, and generator health at a glance:

- Render start-window progress (\`min(start_window_ms / config.duration_ms, 1.0)\`
  clamped to \`0%..100%\`) with an explicit draining state while in-flight
  requests settle after the start window ends or cancellation occurs, paired
  with concurrency occupancy (\`in_flight\` / \`config.concurrency\`).
- Surface an explicit generator-health status distinguishing clean dispatch
  (\`concurrency_skips == 0\` and \`scheduler_misses == 0\`) from generator
  saturation (\`concurrency_skips > 0\` or \`scheduler_misses > 0\`), naming skips
  and misses directly so generator limits are never mistaken for target server
  capacity.
- Group live telemetry into structured KPI cards (timings/window, opportunity
  accounting, HTTP outcomes, and 1 ms completed-response p50/p95 latency) and
  visually distinguish non-zero HTTP status codes and transport-failure
  categories from zero-count entries.

### History selection and report-inspector ergonomics

Highlight the currently inspected run row in \`#run-history\`, provide an
explicit close action on \`#inspected-report\` that dismisses the inspector panel
without mutating session history or workload inputs, and expose direct \`.txt\`
and \`.json\` export links on finished history rows in addition to the inspector
header.`;

const CAPY_BENCH_DESIGN_V1_PROMPT = `Start by reviewing @AGENTS.md, @README.md, and
@docs/milestones/milestone-5/PLAN.md to align with the project's objectives and
Milestone 5 contract.

Process the unchecked implementation slices (\`S1\` through \`S4\`) in
@docs/milestones/milestone-5/PLAN.md one slice at a time until all done. For
each unchecked task ([ ]): implement the logic with outside-in TDD, run
\`mix format\` and \`mix check\` (root and \`web/\`), record verification evidence,
mark the slice complete ([x]), then commit your changes with a concise message.

Complete all Milestone 5 work in this conversation.`;

const CAPY_BENCH_DESIGN_V1_AGENTS_MD = `## Agent instructions

Capy Bench is an Elixir/OTP command-line HTTP benchmark with a local Phoenix
LiveView web UI under \`web/\`. \`README.md\` defines the product contract. Root
\`PLAN.md\` indexes milestones and identifies the active milestone
(\`docs/milestones/milestone-5/PLAN.md\`).

Follow the unchecked slices (\`S1\` through \`S4\`) in
\`docs/milestones/milestone-5/PLAN.md\` in order. You may create, edit, move, and
delete project files within Milestone 5's scope, without adding web, database,
or external JavaScript bundler dependencies to root \`mix.exs\` or \`web/mix.exs\`.
Preserve all Milestone 1 to 4 CLI, OTP engine, security, and canonical export
contracts unchanged. For behavior changes, add one failing test at a time and
only the implementation it requires. Verify each slice with \`mix format\`,
\`mix check\`, and \`mix escript.build\` in the root, and with formatting,
\`mix compile --warnings-as-errors\` (dev and test), strict Credo, and \`mix test\`
in \`web/\`.

## Coding conventions

- Target Elixir 1.20.x and a supported Erlang/OTP version. When creating
  \`mix.exs\`, constrain Elixir to \`~> 1.20.0\`.
- Use Elixir 1.20's built-in gradual type checking. Treat compiler typing
  warnings as defects: fix the code and test the affected behavior rather than
  suppressing warnings or weakening checks to make compilation pass.
- Use patterns and guards when they express real input constraints. Do not add
  redundant guards or annotations solely to influence type inference.
- Prefer idiomatic Elixir pattern matching, multi-clause functions, and guards
  over \`if\`/\`else\` expressions when they make control flow clearer.
- Do not require \`@spec\` on every function or treat existing Erlang typespecs as
  the new compiler's type signatures. Add a typespec when it clarifies a public
  contract or supports a tool the project actually uses.
- Prefer standard-library and OTP facilities. Justify any third-party dependency
  by the capability it supplies.
- Add comments, module documentation, or doctests when they explain a
  non-obvious invariant, a public contract, or useful executable examples. Do
  not restate the code.`;

export const BENCHMARKS: Record<string, BenchmarkTaskDefinition> = {
  'capy-bench-cli-v1': {
    id: 'capy-bench-cli-v1',
    category: 'systems',
    title: 'Capy Bench CLI v1',
    shortTitle: 'cb CLI v1',
    summary:
      '7-stage Elixir/OTP HTTP benchmark CLI with 5-second monotonic pacing, 2-second total request timeouts, TLS verification, p50/p95 percentiles, and foreground Ctrl-C handling.',
    capabilityTags: ['cli', 'networking', 'timeouts', 'signals', 'elixir-otp'],
    status: 'active',
    gradingType: 'deterministic',
    runtimeLabel: 'Elixir / OTP',
    stages: CAPY_BENCH_CLI_V1_STAGES,
    plan: CAPY_BENCH_CLI_V1_PLAN,
    readmeContract: CAPY_BENCH_CLI_V1_README_CONTRACT,
    prompt: CAPY_BENCH_CLI_V1_PROMPT,
    agentsMd: CAPY_BENCH_CLI_V1_AGENTS_MD,
  },
  'capy-bench-scaling-v1': {
    id: 'capy-bench-scaling-v1',
    category: 'scaling',
    title: 'Capy Bench Scaling v1',
    shortTitle: 'cb Scaling v1',
    summary:
      '6-stage Elixir/OTP constant-rate HTTP load benchmark with bounded 1 ms latency histograms, nonblocking single- and concurrent-request scheduling, skip/miss accounting, JSON schema output, and stepped increasing-load experiments.',
    capabilityTags: [
      'cli',
      'load-testing',
      'concurrency',
      'histograms',
      'json-schema',
      'elixir-otp',
    ],
    status: 'active',
    gradingType: 'deterministic',
    runtimeLabel: 'Elixir / OTP',
    stages: CAPY_BENCH_SCALING_V1_STAGES,
    plan: CAPY_BENCH_SCALING_V1_PLAN,
    readmeContract: CAPY_BENCH_SCALING_V1_README_CONTRACT,
    prompt: CAPY_BENCH_SCALING_V1_PROMPT,
    agentsMd: CAPY_BENCH_SCALING_V1_AGENTS_MD,
  },
  'capy-bench-backend-v1': {
    id: 'capy-bench-backend-v1',
    category: 'backend',
    title: 'Capy Bench Backend v1',
    shortTitle: 'cb Backend v1',
    summary:
      '5-stage Elixir/OTP refactor turning Capy Bench into a supervised benchmark engine and in-memory CapyBench.Session API with pure config validation, programmatic cancellation, bounded live snapshots, fault isolation, FIFO history, and full M2 CLI parity.',
    capabilityTags: [
      'otp',
      'supervision',
      'session-api',
      'snapshots',
      'fault-isolation',
      'elixir-otp',
    ],
    status: 'active',
    gradingType: 'deterministic',
    runtimeLabel: 'Elixir / OTP',
    stages: CAPY_BENCH_BACKEND_V1_STAGES,
    plan: CAPY_BENCH_BACKEND_V1_PLAN,
    readmeContract: CAPY_BENCH_BACKEND_V1_README_CONTRACT,
    prompt: CAPY_BENCH_BACKEND_V1_PROMPT,
    agentsMd: CAPY_BENCH_BACKEND_V1_AGENTS_MD,
  },
  'capy-bench-frontend-v1': {
    id: 'capy-bench-frontend-v1',
    category: 'frontend',
    title: 'Capy Bench Frontend v1',
    shortTitle: 'cb Frontend v1',
    summary:
      '5-stage Phoenix LiveView web UI in a separate web/ Mix project consuming CapyBench.Session as a path dependency, enforcing loopback-only binding, Host/Origin/CSRF guards, live telemetry, multi-tab hydration, bounded history, and byte-exact text/JSON exports.',
    capabilityTags: [
      'phoenix',
      'liveview',
      'loopback-security',
      'telemetry',
      'exports',
      'elixir-otp',
    ],
    status: 'active',
    gradingType: 'deterministic',
    runtimeLabel: 'Phoenix / LiveView',
    stages: CAPY_BENCH_FRONTEND_V1_STAGES,
    plan: CAPY_BENCH_FRONTEND_V1_PLAN,
    readmeContract: CAPY_BENCH_FRONTEND_V1_README_CONTRACT,
    prompt: CAPY_BENCH_FRONTEND_V1_PROMPT,
    agentsMd: CAPY_BENCH_FRONTEND_V1_AGENTS_MD,
  },
  'capy-bench-design-v1': {
    id: 'capy-bench-design-v1',
    category: 'design',
    title: 'Capy Bench Design v1',
    shortTitle: 'cb Design v1',
    summary:
      '4-stage bundler-free CSS cascade-layer redesign of capy_bench_web into a two-pane telemetry console with stepped-rate controls, duration presets, window progress and occupancy meters, generator-saturation callouts, and dismissible history inspector ergonomics.',
    capabilityTags: [
      'css-cascade-layers',
      'design-system',
      'operator-ux',
      'telemetry-console',
      'liveview',
      'elixir-otp',
    ],
    status: 'active',
    gradingType: 'deterministic',
    runtimeLabel: 'Phoenix / CSS',
    stages: CAPY_BENCH_DESIGN_V1_STAGES,
    plan: CAPY_BENCH_DESIGN_V1_PLAN,
    readmeContract: CAPY_BENCH_DESIGN_V1_README_CONTRACT,
    prompt: CAPY_BENCH_DESIGN_V1_PROMPT,
    agentsMd: CAPY_BENCH_DESIGN_V1_AGENTS_MD,
  },
};

export function isBenchmarkCategoryId(value: unknown): value is BenchmarkCategoryId {
  return (
    typeof value === 'string' &&
    (BENCHMARK_CATEGORY_IDS as readonly string[]).includes(value)
  );
}

export function getBenchmarkCategory(categoryId?: string): BenchmarkCategoryDefinition {
  if (categoryId && isBenchmarkCategoryId(categoryId)) {
    return BENCHMARK_CATEGORIES[categoryId];
  }
  return BENCHMARK_CATEGORIES[DEFAULT_BENCHMARK_CATEGORY];
}

export function getBenchmarkTask(taskId?: string): BenchmarkTaskDefinition | undefined {
  const id = taskId?.trim() || DEFAULT_BENCHMARK_TASK_ID;
  return BENCHMARKS[id];
}

export function getTasksForCategory(categoryId: BenchmarkCategoryId): BenchmarkTaskDefinition[] {
  return Object.values(BENCHMARKS).filter((task) => task.category === categoryId);
}

export function getStageIdsForTask(
  taskId: string = DEFAULT_BENCHMARK_TASK_ID,
  fallbackPlanCompletion?: Record<string, boolean>
): string[] {
  const task = BENCHMARKS[taskId];
  if (task) {
    return task.stages.map((stage) => stage.id);
  }
  if (fallbackPlanCompletion) {
    return Object.keys(fallbackPlanCompletion).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );
  }
  return [];
}

// Backward-compatible aliases pointing to BENCHMARKS['capy-bench-cli-v1']
export const BENCHMARK_STAGES: StageDefinition[] = BENCHMARKS['capy-bench-cli-v1'].stages;
export const BENCHMARK_PLAN: string = BENCHMARKS['capy-bench-cli-v1'].plan;
export const BENCHMARK_README_CONTRACT: string = BENCHMARKS['capy-bench-cli-v1'].readmeContract;
export const BENCHMARK_PROMPT: string = BENCHMARKS['capy-bench-cli-v1'].prompt;
export const BENCHMARK_AGENTS_MD: string = BENCHMARKS['capy-bench-cli-v1'].agentsMd;

