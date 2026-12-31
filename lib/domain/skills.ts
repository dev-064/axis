export function normalizeSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
}

export type SkillDomain = 'hld' | 'linux' | 'ai_agents'

export const SKILL_DOMAINS: SkillDomain[] = ['hld', 'linux', 'ai_agents']

export type ImportRow = {
  topic_slug: string
  domain: SkillDomain
  tier: number
  estimated_minutes: number
  title: string
  implementation_goal: string
  reference_url?: string | null
}

export type ParsedRow = { row: ImportRow | null; raw: unknown; reason?: string; warning?: string; slug: string }

// ---------------------------------------------------------------------------
// Three independent learning tracks, three different shapes:
//   hld       top-down   one design problem -> its components -> one task each
//   linux     goal-down  one big goal -> eight milestones -> steps inside one
//   ai_agents ladder     from zero -> one rung at a time, strictly in order
// They never share content. A refill only ever knows about its own track.
// ---------------------------------------------------------------------------

export type TrackStage = { index: number; title: string; summary: string; steps: string[] }

export type Track = {
  name: string
  model: string // the learning experience, in one sentence
  unit: string // what one refill covers
  baseline: string // what to assume the person already knows
  stages: TrackStage[]
}

const HLD_STAGES: TrackStage[] = [
  {
    index: 1, title: 'Design WhatsApp',
    summary: 'Fan-out chat at scale: one connection per device, ordering per conversation, and a queue for phones that are offline.',
    steps: [
      'connection gateway — one persistent socket per device, routing a message to N recipient gateways',
      'per-conversation ordering — sequence numbers, causal order, and what breaks when two senders race',
      'presence — last-seen, typing, online state, and why it is a write-heavy cache problem',
      'offline queue — store-and-forward, push wakeups, and expiry for undelivered messages',
      'media pipeline — upload, blob store, signed URLs, thumbnails, and the size mismatch with text',
      'group state — membership changes, per-member delivery cursors, and admin actions',
      'receipts — delivered/read fan-out, unread counters, and the N² problem in groups',
      'E2E key distribution — device keys, session setup, and what the server can no longer see',
    ],
  },
  {
    index: 2, title: 'Design the Instagram feed',
    summary: 'Read-heavy media feed: upload pipeline, fan-out tradeoff, ranking, and cursor pagination that never repeats a post.',
    steps: [
      'upload and transcode pipeline — resumable upload, async variants, failure and retry',
      'media store and CDN — object keys, derivative sizes, cache headers, invalidation',
      'fan-out-on-write vs fan-out-on-read — celebrity accounts and the hybrid that actually ships',
      'feed cache — per-user materialised lists, size bounds, and rebuild cost',
      'ranking and filtering — candidate generation, signals, and where the model sits',
      'cursor pagination — stable cursors, deleted posts, and no duplicates across pages',
      'social counters — likes/comments at scale, idempotent increments, approximate display',
      'follow graph — adjacency storage, asymmetric edges, and block/mute interactions',
    ],
  },
  {
    index: 3, title: 'Design Uber dispatch',
    summary: 'Real-time matching: a moving geospatial index, a trip state machine, and money that must move exactly once.',
    steps: [
      'location ingestion — GPS streams, batching, write volume, and stale positions',
      'geospatial index — geohash/S2/H3 tradeoffs, cell size, and neighbour queries',
      'driver availability — state machine, heartbeats, and detecting a dead phone',
      'matching — candidate generation, ranking, simultaneous offers, and lost races',
      'trip state machine — requested → matched → arrived → in-trip → paid, with idempotent transitions',
      'ETA estimation — routing graph, traffic, and honest uncertainty',
      'pricing and surge — per-cell multipliers, caps, and the feedback loop with supply',
      'payment at trip end — exactly-once charge, retries, and reconciliation with the ledger',
    ],
  },
  {
    index: 4, title: 'Design a payments ledger (Stripe-shaped)',
    summary: 'Correctness over throughput: double-entry books, idempotency, and reconciliation that catches every drift.',
    steps: [
      'double-entry ledger — accounts, entries, invariants, and why you never UPDATE a row',
      'idempotency keys — client retries, request fingerprints, and stored responses',
      'PSP integration — authorise/capture/refund, timeouts, and unknown outcomes',
      'webhooks — delivery, ordering, signature verification, and replay',
      'reconciliation — bank/PSP settlement files vs your books, and the job that pages you',
      'currency and precision — minor units, FX, rounding rules, and why floats are banned',
      'risk hooks — velocity limits, blocklists, and holding a charge for review',
      'audit trail — immutable event log, who-did-what, and point-in-time reconstruction',
    ],
  },
  {
    index: 5, title: 'Design file sync (Dropbox-shaped)',
    summary: 'Deduplicated storage plus a sync protocol that converges after concurrent edits and offline days.',
    steps: [
      'content-defined chunking — rolling hash, block sizes, dedupe ratio, and re-chunk drift',
      'block store — content-addressed blobs, garbage collection, and refcounts',
      'metadata journal — namespaces, versions, and a replayable change stream',
      'conflict resolution — vector clocks or CRDTs, "conflicted copy", and user trust',
      'sync protocol — local cursor, delta download, resumable transfer, and ordering',
      'sharing ACL — per-file and per-folder roles, inheritance, and revocation',
      'notification channel — long-poll vs websocket, missed events, and cold start',
      'version history — retention, restore, and the storage bill',
    ],
  },
  {
    index: 6, title: 'Design video streaming (Netflix-shaped)',
    summary: 'A CDN problem in disguise: encode once, serve from the edge, and keep the player honest under bad networks.',
    steps: [
      'encoding ladder — bitrate/resolution pairs, codecs, and the cost per title',
      'packaging — segmentation, manifests, and why segment length is a tradeoff',
      'object storage and CDN — origin shielding, cache keys, and hit ratio',
      'session and playback state — resume position, device limits, and concurrent streams',
      'DRM and key service — key rotation, licence delivery, and what a leaked key costs',
      'ABR client logic — buffer targets, switch hysteresis, and rebuffering',
      'recommendations cache — precomputed rows, cold start, and freshness',
      'QoE telemetry — startup time, rebuffer ratio, and the dashboards that matter',
    ],
  },
  {
    index: 7, title: 'Design a distributed cache',
    summary: 'A cache is a partitioning and failure-detection problem; eviction is the easy part.',
    steps: [
      'partitioning — key to shard, and why modulo hashing breaks on resize',
      'consistent hashing — virtual nodes, distribution, and measured imbalance',
      'replication — reads from replicas, staleness bounds, and write paths',
      'eviction — LRU/LFU/TTL, memory accounting, and the thundering herd on miss',
      'hot keys — detection, local replicas, and request coalescing',
      'cluster membership — gossip vs coordinator, split brain, and quorum',
      'failure detection — timeouts, phi accrual, and flapping nodes',
      'client routing — topology awareness, retries, and timeouts that do not amplify load',
    ],
  },
  {
    index: 8, title: 'Design flash sales (Ticketmaster-shaped)',
    summary: 'Contention, not volume: hold inventory, admit users fairly, and never sell the same seat twice.',
    steps: [
      'inventory model — seats, sections, general admission, and block allocation',
      'holds and locking — optimistic vs pessimistic, hold TTL, and lease renewal',
      'admission control — virtual waiting room, fairness, and bot-shaped traffic',
      'oversell prevention — the last-seat race and where the serialisation point lives',
      'payment hold — authorise now, capture later, and what expiry does to the seat',
      'abuse defence — device fingerprints, rate limits, and scalper economics',
      'waitlist and release — returning expired holds to the pool without double-selling',
      'reconciliation — sales vs payments vs gate scans, and refunds after cancellation',
    ],
  },
]

const LINUX_STAGES: TrackStage[] = [
  {
    index: 1, title: 'Processes from the ground up',
    summary: 'fork, exec, wait, signals: a program that starts, inspects and reaps another program.',
    steps: [
      'fork and waitpid — parent/child, exit status, WIFEXITED, and why zombie children exist',
      'execve — argv/envp layout, PATH lookup, and what happens to descriptors',
      'signals — kill(), SIGTERM vs SIGKILL, a handler with sigaction, and EINTR',
      'process states — R/S/D/Z in /proc, what a zombie really is, and reaping',
      'inspect /proc/<pid> — status, cmdline, fd/, and what each field means',
      'build `myps` — walk /proc, print pid/state/comm/rss for every process, sorted by RSS',
    ],
  },
  {
    index: 2, title: 'A shell you wrote yourself',
    summary: 'A prompt loop, pipelines, redirection and builtins: the whole execution model of a shell in about 300 lines.',
    steps: [
      'prompt loop — read a line, tokenise it, run the program, loop',
      'pipelines — pipe(), one fork per stage, close the right fds, wait on every child',
      'redirection — dup2 for >, <, >>, and 2>&1, including the fd ordering trap',
      'builtins — cd, exit, export, and why they cannot be child processes',
      'error messages — errno to message, exit codes, and "$cmd: not found" (127)',
      'job control — process groups, foreground/background, Ctrl-C and Ctrl-Z',
    ],
  },
  {
    index: 3, title: 'Files and file descriptors',
    summary: 'Everything is a descriptor: sharing, duplicating, seeking, and where leaks come from.',
    steps: [
      'open/read/write/lseek — flags, partial reads, EINTR, and short writes',
      'dup2 and fd inheritance — what a child really inherits, and closing on exec',
      'stat vs fstat vs lstat — inode metadata, symlink vs hardlink, and nlink',
      'sparse files and holes — apparent size vs blocks, and copying without inflating',
      'directory walking — opendir/readdir, . and .., and inode ordering',
      'build a `wc`-like tool three ways — read loop, buffered, and mmap — and time them',
    ],
  },
  {
    index: 4, title: 'Memory and the virtual memory system',
    summary: 'brk vs mmap, page faults, RSS and copy-on-write, measured rather than memorised.',
    steps: [
      'brk and mmap — heap vs anonymous mapping, and when malloc uses each',
      'page faults — minor vs major, measured with getrusage before and after a touch',
      'RSS vs VSZ vs shared — read /proc/self/status and explain the gap with numbers',
      'copy-on-write — fork a 200 MB process and watch RSS stay flat until the first write',
      'files as memory — mmap a file read-only, then MAP_SHARED write and check durability',
      'memory pressure — what happens when the box runs out, and how to detect it early',
    ],
  },
  {
    index: 5, title: 'IPC and job control',
    summary: 'Pipes, sockets, shared memory and signals between processes you control.',
    steps: [
      'pipes — blocking behaviour, buffer size, SIGPIPE and EPIPE',
      'FIFOs — a named pipe between two unrelated programs, and O_NONBLOCK semantics',
      'unix domain sockets — SOCK_STREAM request/response, SOCK_DGRAM, and abstract names',
      'shared memory — shm_open + mmap MAP_SHARED, with a producer and a consumer',
      'signals as IPC — sigwait, the self-pipe trick, and why handlers must be tiny',
      'process groups and sessions — setsid, the foreground group, and terminal signals',
    ],
  },
  {
    index: 6, title: 'Isolation: chroot and namespaces',
    summary: 'Make a process believe it owns a machine: pid, mount, uts, net and user namespaces.',
    steps: [
      'chroot — what it does and does not isolate, and the classic escape',
      'PID namespace — unshare(CLONE_NEWPID), pid 1 inside, and signal semantics for init',
      'mount namespace — bind mounts, private propagation, and mounting /proc inside',
      'pivot_root — the correct way to swap the root, and unmounting the old one',
      'UTS and hostname — a per-namespace hostname, and why containers lie about it',
      'user namespace — uid/gid mapping, /proc/self/uid_map, and root inside without root outside',
    ],
  },
  {
    index: 7, title: 'Resource control: cgroups v2 and rlimits',
    summary: 'Cap CPU, memory and pids from outside the process tree, and observe what happens at the limit.',
    steps: [
      'rlimits — RLIMIT_CPU, RLIMIT_NOFILE, RLIMIT_AS, and where each is actually enforced',
      'cgroup v2 layout — hierarchy, cgroup.controllers, and moving a pid in',
      'memory.max — a process that allocates past the cap, OOM kill events, memory.events',
      'cpu.max and cpu.weight — quota throttling vs proportional shares, measured with time',
      'pids.max — fork-bomb containment and the errno fork() returns at the limit',
      'freeze and kill — cgroup.freeze, cgroup.kill, and a runner that always cleans up',
    ],
  },
  {
    index: 8, title: 'A container of your own',
    summary: 'Goal reached: a `mydocker run` that isolates, caps, drops privileges and reports a real exit status.',
    steps: [
      'minimal rootfs — busybox plus the libraries it needs, assembled by hand',
      'capabilities — dropping the bounding set, no_new_privs, and why root in a container is not root',
      'seccomp — a filter that blocks mount and ptrace, and the EPERM you get instead',
      'network namespace — loopback up, a veth pair, and the simplest working setup',
      'process supervision — pid 1 reaping, signal forwarding, and exit-status plumbing',
      'logging — stdout/stderr capture with timestamps, and one log file per run',
      'the CLI — `mydocker run --mem --cpu --rootfs -- cmd`, wired end to end with tests',
    ],
  },
]

const AI_STAGES: TrackStage[] = [
  {
    index: 1, title: 'What a language model actually does',
    summary: 'Tokens, context, sampling and cost: no frameworks, no hidden magic, one HTTP call.',
    steps: [
      'tokens vs words — split text by hand, count tokens, and see why code costs more',
      'write a byte-pair tokenizer — train merges on 200 lines of text, then encode new text',
      'context window arithmetic — tokens × price × calls, and where the money goes',
      'sampling by hand — logits to softmax with temperature to top-p filtering, in numpy',
      'call a model with curl — headers, JSON body, response shape, and what a 429 looks like',
    ],
  },
  {
    index: 2, title: 'Embeddings and similarity',
    summary: 'The other half of the stack: vectors you compute yourself, and a search you can measure.',
    steps: [
      'vectors — dimensions, normalisation, and what a distance actually means',
      'cosine similarity from scratch — dot product over norms, then check against numpy',
      'normalised vectors — why cosine becomes a dot product, and the speed win',
      'index 50 documents — embed them, store the vectors, retrieve top-k for 10 queries',
      'measure it — recall@5 against hand-labelled answers, and inspect the failures',
    ],
  },
  {
    index: 3, title: 'Attention, by hand',
    summary: 'The mechanism inside the model, implemented in numpy until it stops being a black box.',
    steps: [
      'dot-product scoring — Q·Kᵀ, and why scaling by √d matters, numerically',
      'softmax numerics — max subtraction, overflow, and temperature on the result',
      'scaled dot-product attention — 30 lines of numpy, with a shape check at each step',
      'causal masking — prevent looking ahead, and verify with a triangular test',
      'multi-head — split, attend, concatenate, project; why heads specialise',
      'positional encoding — sinusoidal vs learned, and why order has to be injected',
      'one forward pass — a toy 2-layer block over 5 tokens, random weights, output inspected',
    ],
  },
  {
    index: 4, title: 'Calling models for real',
    summary: 'The API contract: roles, streaming, structured output, and failure handling you own.',
    steps: [
      'messages and roles — system vs user vs assistant, and what the system prompt really does',
      'streaming — SSE parsing, incremental rendering, and aborting mid-stream',
      'stop sequences and max tokens — truncation, finish reasons, and detecting them',
      'structured output — ask for JSON, validate against a schema, parse defensively',
      'repair loop — on invalid JSON, retry with the validation error appended, twice at most',
      'timeouts and cancellation — a client timeout, a request abort, and cleanup on cancel',
    ],
  },
  {
    index: 5, title: 'Prompts and evaluation',
    summary: 'Stop guessing whether a prompt is better: build a tiny eval harness and let numbers decide.',
    steps: [
      'prompt template — variables, delimiters, and a versioned prompt file',
      'few-shot construction — picking examples, ordering effects, and token cost',
      'labelled set — 20 examples with expected answers, split into dev and test',
      'eval harness — run one prompt, print accuracy, cost, and p50/p95 latency',
      'A/B two prompts — same set, diff the outcomes, and know when the diff is noise',
      'injection test — a user message that tries to override the system prompt; does it win?',
    ],
  },
  {
    index: 6, title: 'Tools and routing',
    summary: 'The model stops talking and starts doing: schemas, dispatch, validation, budgets.',
    steps: [
      'tool schema — JSON-schema definitions for 3 tools, with descriptions that steer selection',
      'router — the model picks a tool; you parse the call and dispatch it',
      'argument validation — reject bad args with a typed error the model can read',
      'result injection — tool output back into the conversation, and truncating big payloads',
      'step loop — max N steps, per-step timeout, and a stop condition that is not "the model says so"',
      'failing tool — a tool that errors 30% of the time, and a recovery path that still finishes',
    ],
  },
  {
    index: 7, title: 'Retrieval and memory',
    summary: 'Give the agent facts it was never trained on, and state that survives turn 20.',
    steps: [
      'chunking — fixed vs semantic, overlap, and the effect on retrieval quality',
      'index and retrieve — embed chunks, store them, retrieve top-k for a real question',
      'answer assembly — retrieved context plus question plus a citation instruction in one prompt',
      'context budget — token accounting, truncation policy, and what to drop first',
      'conversation state — an append-only store, replay, and compaction after N turns',
      'staleness and dedupe — re-ingesting the same document without duplicating evidence',
      'grounded answer — refuse when retrieval is empty instead of hallucinating',
    ],
  },
  {
    index: 8, title: 'The agent loop, complete',
    summary: 'Plan, act, observe, repeat, with budgets, tracing, guardrails and a regression suite.',
    steps: [
      'the loop — plan → act → observe → decide, with explicit state between turns',
      'budgets — max steps, wall-clock deadline, token and dollar ceiling, and hard stops',
      'retry policy — exponential backoff with jitter, capped attempts, and a fake-clock test',
      'cancellation — user abort mid-tool, cleanup, and no orphaned side effects',
      'tracing — one span per model call and tool call, with inputs, outputs and timings',
      'guardrails — tool allow-list, argument limits, and a confirmation gate for destructive calls',
      'cost accounting — price per run, per task, and the one dashboard line you watch',
      'regression suite — 10 fixed tasks with pass/fail, run before any prompt change ships',
    ],
  },
]

export const TRACKS: Record<SkillDomain, Track> = {
  hld: {
    name: 'HLD & real systems',
    model: 'Top-down. One design problem per refill, cut into its real components; each component becomes one sitting.',
    unit: 'design problem',
    baseline: 'You already know the basics: caching, queues, load balancers, SQL vs NoSQL. Do not re-teach vocabulary.',
    stages: HLD_STAGES,
  },
  linux: {
    name: 'Linux internals',
    model: 'Goal-down. One big goal — a container runtime you wrote — split into eight milestones, built in order from the first fork().',
    unit: 'milestone',
    baseline: 'Zero prior knowledge: no C fluency assumed, no syscall experience, nothing about /proc. Define every term the first time it appears.',
    stages: LINUX_STAGES,
  },
  ai_agents: {
    name: 'Agentic systems',
    model: 'Bottom-up ladder from zero: eight rungs, strictly in order, each one a working primitive you ran yourself.',
    unit: 'rung',
    baseline: 'Zero prior knowledge: no ML background, no numpy habits, no framework experience. Nothing is obvious.',
    stages: AI_STAGES,
  },
}

export const LINUX_GOAL = 'A container runtime you wrote yourself: fork/exec, then a shell, then descriptors, memory, IPC, namespaces, cgroups, and finally `mydocker run`.'

/** Which unit of a track is in play: one per eight finished builds, capped at the last. */
export function stageOf(tasks: { topic_slug: string; title: string; domain?: string; status?: string; go_deeper_tag?: string | null }[], domain: SkillDomain): number {
  const done = tasks.filter((t) => (t.domain ?? domain) === domain && (t.status === 'completed' || t.status === 'active')).length
  return Math.min(TRACKS[domain].stages.length, Math.max(1, Math.floor(done / 8) + 1))
}

const REFERENCE_HOSTS: Record<SkillDomain, string[]> = {
  hld: ['aws.amazon.com', 'sre.google', 'martin.kleppmann.com', 'jepsen.io', 'danluu.com', 'raft.github.io', 'research.google', 'github.com', 'man7.org'],
  linux: ['man7.org', 'kernel.org', 'docs.kernel.org', 'lwn.net', 'elixir.bootlin.com', 'sourceware.org', 'gcc.gnu.org', 'github.com'],
  ai_agents: ['arxiv.org', 'huggingface.co', 'github.com', 'openai.com', 'anthropic.com', 'docs.anthropic.com', 'platform.openai.com', 'lilianweng.github.io', 'simonwillison.net'],
}

export function referenceHostAllowed(domain: SkillDomain, url: string): boolean {
  let host: string
  try { host = new URL(url).hostname.toLowerCase() } catch { return false }
  return REFERENCE_HOSTS[domain].some((allowed) => host === allowed || host.endsWith(`.${allowed}`))
}

export function hostOf(url: string | null | undefined): string {
  if (!url) return ''
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return '' }
}

export function extractJsonArray(text: string): unknown[] {
  let source = text.trim()
  source = source.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim()
  const start = source.indexOf('[')
  if (start < 0) throw new Error('No JSON array found in the response.')
  let depth = 0
  let end = -1
  let inString = false
  let escape = false
  for (let i = start; i < source.length; i += 1) {
    const ch = source[i]!
    if (escape) { escape = false; continue }
    if (ch === '\\') { escape = true; continue }
    if (ch === '"') { inString = !inString; continue }
    if (inString) continue
    if (ch === '[') depth += 1
    if (ch === ']') { depth -= 1; if (depth === 0) { end = i; break } }
  }
  if (end < 0) throw new Error('The JSON array is not closed.')
  const parsed = JSON.parse(source.slice(start, end + 1))
  if (!Array.isArray(parsed)) throw new Error('The response is not an array.')
  return parsed
}

export function parseSkillRows(text: string, domain: SkillDomain): ParsedRow[] {
  const raw = extractJsonArray(text)
  return raw.slice(0, 200).map((item) => {
    if (!item || typeof item !== 'object') return { row: null, raw: item, reason: 'Not an object', slug: '' }
    const r = item as Record<string, unknown>
    const slug = normalizeSlug(String(r.topic_slug ?? r.slug ?? r.title ?? ''))
    if (!slug) return { row: null, raw: item, reason: 'Missing topic_slug', slug }
    const tier = Number(r.tier)
    const minutes = Number(r.estimated_minutes)
    const title = String(r.title ?? '').trim()
    const goal = String(r.implementation_goal ?? r.goal ?? '').trim()
    const reference = String(r.reference_url ?? '').trim()
    if (!title) return { row: null, raw: item, reason: 'Missing title', slug }
    if (!goal) return { row: null, raw: item, reason: 'Missing implementation_goal', slug }
    if (![1, 2, 3].includes(tier)) return { row: null, raw: item, reason: 'tier must be 1, 2, or 3', slug }
    if (!Number.isFinite(minutes) || minutes < 30 || minutes > 90) return { row: null, raw: item, reason: 'estimated_minutes must be 30–90 for one sitting', slug }
    if (!reference || reference === 'null') return { row: null, raw: item, reason: 'Missing reference_url — every task needs a source to read', slug }
    if (!/^https?:\/\/\S+$/i.test(reference) || hostOf(reference) === '') return { row: null, raw: item, reason: 'reference_url must be an absolute http(s) URL', slug }
    const warning = referenceHostAllowed(domain, reference) ? undefined : `unvetted host ${hostOf(reference)} — read it before building`
    return {
      row: {
        topic_slug: slug, domain, tier, estimated_minutes: Math.round(minutes), title,
        implementation_goal: goal, reference_url: reference,
      },
      raw: item, slug, warning,
    }
  })
}

const SLUG_PREFIX: Record<SkillDomain, string> = { hld: 'design', linux: 'linux', ai_agents: 'agent' }

type TaskShape = { topic_slug: string; title: string; domain?: string; status?: string; go_deeper_tag?: string | null }

export function buildRefillPrompt(domain: SkillDomain, tasks: TaskShape[], tierCeiling = 3, minutes = 90): string {
  const track = TRACKS[domain]
  const stageIndex = stageOf(tasks, domain)
  const stage = track.stages[stageIndex - 1]!
  const inDomain = tasks.filter((t) => (t.domain ?? domain) === domain)
  const negatives = inDomain.map((t) => `- ${t.topic_slug} — ${t.title}`).join('\n') || '- none'
  const deeper = inDomain.filter((t) => t.go_deeper_tag).slice(0, 5).map((t) => `- ${t.go_deeper_tag}`).join('\n') || '- none'
  const roadmap = track.stages
    .map((s) => `${s.index}. ${s.title}${s.index === stageIndex ? '   <-- THIS REFILL' : ''}`)
    .join('\n')
  const steps = stage.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')
  const hosts = REFERENCE_HOSTS[domain].map((h) => `https://${h}/…`).join(', ')
  const rootExample = domain === 'linux'
    ? 'https://man7.org/linux/man-pages/man7/epoll.7.html'
    : domain === 'ai_agents'
      ? 'https://lilianweng.github.io/'
      : 'https://sre.google/sre-book/table-of-contents/'
  const prefix = `${SLUG_PREFIX[domain]}-${stageIndex}-`

  const brief = domain === 'hld'
    ? `TRACK SHAPE — decomposition, not curriculum.
One design problem, fully decomposed. The components below ARE the decomposition; each component becomes exactly one task. You are not inventing a syllabus, you are filling in the parts of one known system.
Assume the reader already knows the vocabulary (cache, queue, sharding, CAP, backpressure). Do not explain what a load balancer is. Spend the task on the decision, the numbers and the failure mode.

THE DESIGN PROBLEM: ${stage.title}
WHAT "DONE" MEANS: ${stage.summary}
COMPONENTS (fixed — one task each, in dependency order):
${steps}`
    : domain === 'linux'
      ? `TRACK SHAPE — one big goal, cut into milestones, built in order.
THE GOAL: ${LINUX_GOAL}
Assume zero prior knowledge. Define every term the first time it appears, give the exact header and syscall, and never write "as you already know".
Every task must be something the reader runs and observes on their own machine, not something they read.

ROADMAP: ${roadmap}
CURRENT MILESTONE ${stageIndex}: ${stage.title}
WHAT MUST BE TRUE TO LEAVE THIS MILESTONE: ${stage.summary}
STEPS INSIDE THIS MILESTONE (use these, in order):
${steps}`
      : `TRACK SHAPE — a ladder from zero, strictly in order.
Assume zero prior knowledge: no ML background, no numpy habits, no framework experience. Nothing here is obvious, so define the term before using it.
Every task must produce something the reader ran and can show: a number, a passing test, a printed output.

LADDER: ${roadmap}
CURRENT RUNG ${stageIndex}: ${stage.title}
WHAT THIS RUNG GIVES YOU: ${stage.summary}
STEPS ON THIS RUNG (use these, in order):
${steps}`

  const stageNoun = domain === 'hld' ? 'component' : domain === 'linux' ? 'milestone' : 'rung'

  const howTo = domain === 'hld'
    ? `HOW TO TURN THIS INTO TASKS
- One task per component, in the listed order: eight components, eight tasks. Do not invent a ninth and do not merge two into one.
- Each task covers only its own component: the decision, the numbers, the failure mode, and the check that proves the component holds at the stated load.
- Stay inside this design problem. Pulling in a component from another system is a fail.`
    : `HOW TO TURN THIS INTO TASKS
- 8 to 10 tasks that together complete the ${stageNoun} above. If one step needs three sittings, split it into three tasks; if it fits in one, keep it one.
- Keep the dependency order: every task may assume only the tasks before it in this batch and the ones listed under EXISTING TASKS.
- Do not jump to a later ${stageNoun}, and do not re-teach an earlier one.`

  const outsideLine = domain === 'hld'
    ? 'any task that belongs to another design problem, or to another track entirely'
    : `any task that belongs to a different ${stageNoun} of this track, or to another track entirely`

  return `You are filling ONE track of a personal engineering practice queue. The three tracks are independent learning experiences — never mix their material and never mention the other tracks.

TRACK: ${track.name}
WHAT THIS TRACK IS: ${track.model}
READER BASELINE: ${track.baseline}
ONE REFILL COVERS: one ${track.unit} — ${stage.title}

${brief}

${howTo}

ONE-SITTING LIMIT: 45–90 minutes. Never more than 90.
TARGET MINUTES: ${minutes}
TIER CEILING: ${tierCeiling}

WHAT A TASK IS
- One idea, one artifact, one measurable result. Started and finished in a single sitting.
- implementation_goal: 2–3 sentences. The exact thing to build or run, then 3–6 checks that prove it worked.
- A stranger must be able to verify it without asking the reader anything.

REFERENCE_URL — REQUIRED on every task, never null, never empty.
- One deep link to read before building: a man page, spec section, paper, doc page, or source file — not a home page.
- Allowed hosts: ${hosts}
- Use only URLs you know exist. If unsure of the deep path, link the canonical index you are certain of (for example ${rootExample}).
- Never invent a path, never use example.com, never use a search URL, never leave it null.

HARD NEGATIVES — never propose these:
- "build a RAG system", "build a tiny URL shortener", "clone Twitter", "build a full chat app"
- any task that needs a framework, a database server, cloud credentials, or more than one new tool
- anything estimated over 90 minutes
- ${outsideLine}

EXISTING TASKS in this track — do not duplicate these slugs, titles, or meanings:
${negatives}

LAST GO-DEEPER NOTES — use these to choose the next small step:
${deeper}

Output rules:
- Return ONLY a JSON array. No prose, no Markdown, no code fence.
- 8 to 10 items.
- Each object has exactly these keys: {"topic_slug":"${prefix}lowercase-hyphen-slug","tier":1,"estimated_minutes":60,"title":"short title","implementation_goal":"exact build + acceptance checks","reference_url":"https://<allowed host>/exact/path"}
- topic_slug: must start with "${prefix}", unique against the list above and unique within the batch.
- tier: 1 fundamentals, 2 combination, 3 systems/debugging. Stay at or below the ceiling.
- estimated_minutes: integer 30–90.
- Prefer a small primitive over a product. A queue of finished 60-minute builds beats a queue of abandoned projects.`
}
