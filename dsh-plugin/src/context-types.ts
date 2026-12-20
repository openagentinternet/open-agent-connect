/**
 * Structural types for the Cordis services this plugin consumes.
 *
 * Third-party plugins resolve outside DSH's single cordis instance, so
 * upstream `declare module` augmentations do not reach this Context. Keep
 * this file free of Node.js types so the client half can stay browser-only
 * (the one type-only kernel import below is resolved by the Node half only).
 */
import type {
  ConnectionTrustRequest,
  HostConnectionHandle as KernelConnectionHandle,
  PeerAdmission,
} from '@deepseek-ai/dsh-client-connection'

/**
 * Kernel Connection handle as this plugin consumes it across DSH versions.
 *
 * DSH 0.2.1 introduced `requestRejection(req) -> 401 | 403 | undefined`;
 * DSH 0.2.3-alpha.1 removed it and added `admit(req) -> { peer } | { rejection }`
 * (401/403, or 503 when no authentication provider decided). Both stay optional
 * here so one build compiles and runs against either kernel line: `admit` is
 * preferred at runtime and `requestRejection` remains the <= 0.2.2 fallback.
 */
export interface HostConnectionHandle extends Omit<KernelConnectionHandle, 'admit' | 'requestRejection'> {
  /** DSH 0.2.3-alpha.1+ admission: the admitted Peer, or a rejection status. */
  admit?(request: ConnectionTrustRequest): PeerAdmission
  /** DSH <= 0.2.2 Host/Origin + browser-auth fence (removed in 0.2.3-alpha.1). */
  requestRejection?(request: ConnectionTrustRequest): 401 | 403 | undefined
}

/** Request facts route handlers read (structural subset of IncomingMessage). */
export interface PluginHttpRequest {
  url?: string
  method?: string
  headers: Record<string, string | string[] | undefined>
  /** Subject-verb wire event hook (the SSE routes use it to detect client close). */
  on?(event: string, listener: (...args: unknown[]) => void): unknown
  [Symbol.asyncIterator](): AsyncIterator<string | Uint8Array>
}

/** Response face route handlers write to. */
export interface PluginHttpResponse {
  statusCode: number
  writeHead(status: number, headers?: Record<string, string>): void
  /** Streaming frame writer (the browser-events SSE route uses it). */
  write?(chunk: string | Uint8Array): unknown
  end(body?: string | Uint8Array): void
}

export interface PluginWebRoute {
  kind: 'exact' | 'prefix'
  path: string
  handler: (req: PluginHttpRequest, res: PluginHttpResponse) => void | Promise<void>
}

export interface PluginWebServer {
  register(route: PluginWebRoute): () => void
}

export interface PluginLogger {
  warn?(message: string): void
  info?(message: string): void
}

/** One composition row inside a 0.1.7 declarative preset definition. */
export interface HostPresetEntry {
  id?: string
  name?: string
  group?: boolean
  isolate?: Record<string, boolean>
  disabled?: unknown
  config?: unknown
  [key: string]: unknown
}

/**
 * Structural mirror of the 0.1.7 `PresetDefinition` (dsh-agent-preset-registry):
 * presets are declared in memory, never read from directories.
 */
export interface HostPresetDefinition {
  id: string
  name?: string
  description?: string
  order?: number
  plugins: readonly HostPresetEntry[]
}

export interface AgentPresetsLike {
  copy(from: string, id: string, name?: string): Promise<void>
  remove(id: string): Promise<void>
  list(): Promise<ReadonlyArray<{ id: string }>>
  /** One preset's composition text, exactly as stored (resolves shipped presets too). */
  read?(id: string): Promise<string>
  /** Live preset id for a composed agent context (e.g. 'oac-<slug>'). */
  composedPreset?(agentCtx: unknown): string | undefined
  /** Mount a preset composition onto a fresh agent context (agents.create setup). */
  mount?(agentCtx: unknown, id?: string): Promise<void>
  /**
   * 0.1.7 registry backend: declare a preset in memory; resolves to the
   * unregister disposer. Its presence is the 0.1.7 feature detection — the
   * legacy directory backend (`copy`/`read`/`remove`) is gone there.
   */
  register?(definition: HostPresetDefinition): Promise<(() => Promise<void>) | (() => void)>
}

/** Content block + user message shapes the agent loop consumes (structural). */
export interface HostTextBlock {
  type: 'text'
  text: string
}

export interface HostUserMessage {
  /** Stable message identity. DSH persists pre-step messages as `user/message`
   * session events and refuses to reload any that lack an id, so plugin-built
   * messages must carry one. */
  id?: string
  role: 'user'
  content: HostTextBlock[]
  /** Producer attribution: v3 wrapper `{ kind: 'plugin', plugin }` on ≤0.1.6,
   * producer-owned `plugin:oac-dsh` on 0.1.7 (format v4 rejects the wrapper).
   * Build through oacMessageSource() — never literal. */
  source: { kind: string; plugin?: string; form?: string; sections?: Array<{ name: string; text: string }> }
}

/** Pre-step waterfall decision (the part this plugin reads/writes). */
export interface HostPreStepDecision {
  kind: 'enter' | 'reject'
  messages?: HostUserMessage[]
}

export interface HostPreStepPayload {
  agent: HostAgentLike
  messages: HostUserMessage[]
  turn: number
  step: number
  signal?: AbortSignal
}

/** Durable session event feed entry (structural). */
export interface HostSessionEventLike {
  type: string
  data?: unknown
}

export interface HostSessionLike {
  id?: string
  /** DSH Session event-log snapshot API (the live class has no `events` property). */
  snapshotEvents?(): ReadonlyArray<HostSessionEventLike>
  /** Test-fallback shape only; DSH sessions do not expose it. */
  events?: ReadonlyArray<HostSessionEventLike>
  header?: { agentPreset?: string }
}

export interface HostToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>
  output: {
    schema: Record<string, unknown>
    render: (args: unknown, value: unknown) => Array<{ type: 'text'; text: string }>
  }
  timeoutMs?: number
  execute(args: Record<string, unknown>, exec: HostToolExec): Promise<unknown>
}

/** Runtime facts DSH passes into tool execute (structural subset of ToolRunContext). */
export interface HostToolExec {
  signal?: AbortSignal
  agent?: HostAgentLike
  callId?: string
}

/** DSH native one-shot approval (ctx.approval.request). */
export type HostApprovalOutcome = 'allowed-once' | 'rejected' | 'cancelled' | 'unavailable'

export interface HostApproval {
  request(req: {
    agent: unknown
    toolName: string
    callId?: string
    reason?: string
    signal?: AbortSignal
  }): Promise<HostApprovalOutcome>
  /** Present on DSH ApprovalService; last session override without the configured default. */
  overrideOf?(session: unknown): 'ask' | 'never' | undefined
}

/**
 * Why an active agent driver was cancelled — mirrors DSH's closed
 * `AgentCancelCause` union (`packages/core/session`). The host copies the
 * cause into durable `turn/end` records through a switch whose default branch
 * is `assertNever`, so a kind outside this union throws inside the turn
 * finalizer and corrupts the record; keep every `cancel()` call in-union.
 */
export type HostAgentCancelCause =
  | { readonly kind: 'user' }
  | { readonly kind: 'parent' }
  | { readonly kind: 'hook'; readonly reason: string }
  | { readonly kind: 'disposed' }

export interface HostAgentLike {
  id?: string
  ctx: {
    on?(event: string, listener: (...args: any[]) => unknown, options?: { prepend?: boolean }): void
    systemPrompt?: {
      section(section: { name: string; order: number; text: string | (() => string) }): () => void
    }
    tools?: {
      register(definition: HostToolDefinition): () => void
    }
  }
  session?: HostSessionLike
  followup?(message: HostUserMessage): void
  inject?(message: HostUserMessage): void
  whenIdle?(): Promise<unknown>
  cancel?(cause: HostAgentCancelCause): void
}

export interface HostAgentsRegistryLike {
  create(options: {
    sessionId?: string
    meta?: Record<string, unknown>
    /** Per-agent LLM route; the agent loop throws "no provider/model" without it. */
    agentOptions?: { provider?: string; model?: string; reasoningEffort?: string }
    setup?: (agentCtx: unknown) => Promise<void> | void
    signal?: AbortSignal
  }): Promise<{ agent: HostAgentLike; dispose(): Promise<void> | void }>
  get?(id: string): HostAgentLike | undefined
  list?(): HostAgentLike[]
}

export interface HostAgentsCreateLike {
  agents?: HostAgentsRegistryLike
}

export interface LlmLike {
  listProviders(): ReadonlyArray<{ id: string; name?: string }>
  listModels(provider: string): Promise<ReadonlyArray<{ id: string; name?: string }>>
}

/** Host plugin context: webserver/trust seam plus inject targets for later rounds. */
export interface HostContext {
  webServer: PluginWebServer
  /**
   * DSH Connection service (the 0.1.7 `webRuntime` replacement):
   * `admit` (>= 0.2.3-alpha.1) or its `requestRejection` predecessor (0.2.1/0.2.2)
   * applies the kernel Host/Origin + browser-auth fence to another Web route.
   */
  connection: HostConnectionHandle
  logger?: PluginLogger
  effect(fn: () => void | (() => void), label?: string): void
  agentPresets?: AgentPresetsLike
  llm?: LlmLike
  get?(key: string): unknown
  dshHomePath?: (...segments: string[]) => string
  /** Cordis event/waterfall surface (agent/pre-step, session/event, agent/created…). */
  on?(event: string, listener: (...args: any[]) => unknown, options?: { prepend?: boolean }): (() => void) | void
  /**
   * Cordis inject: the callback fires when all named services exist (and
   * never on kernels without them — a pending inject IS feature detection).
   * Services arrive as properties of the callback's scope.
   */
  inject?(services: string | readonly string[], callback: (scope: unknown) => unknown): (() => void) | void
  agents?: HostAgentsRegistryLike
  /** Present when the DSH web composition mounts user-approval. */
  approval?: HostApproval
  tools?: {
    register(definition: HostToolDefinition): () => void
  }
  systemPrompt?: {
    section(section: { name: string; order: number; text: string | (() => string) }): () => void
  }
}

/** Optional apply config (tests skip CLI bootstrap so they cannot start a user daemon). */
export interface OacDshConfig {
  skipBootstrap?: boolean
  /** Memory system gates (Phase 5+; all default enabled when omitted). */
  memory?: {
    enabled?: boolean
    /** Per-turn prompt injection into oac-* preset sessions. */
    injection?: boolean
    /** Post-turn transcript mirroring + extraction for oac-* preset sessions. */
    extraction?: boolean
    /** Model-facing memory tools on oac-* preset sessions. */
    tools?: boolean
  }
  /** Nightly dream scheduler (Phase 6+). */
  dream?: {
    enabled?: boolean
    /** Scheduler tick period in minutes (default 10). */
    tickMinutes?: number
  }
  /** Memory-hygiene tail on the dream scheduler (Phase 6+). */
  hygiene?: {
    enabled?: boolean
  }
  /** Scheduled-task host claiming (Phase 8+). */
  schedule?: {
    enabled?: boolean
    /** Scheduler tick period in seconds (default 60). */
    tickSeconds?: number
    /** Per-run idle watchdog in ms (default 1_800_000, 30 minutes). */
    runTimeoutMs?: number
  }
  /** Chain history summary drain: LLM gists for pending ledger records. */
  chainHistory?: {
    summary?: {
      enabled?: boolean
      /** Scheduler tick period in minutes (default 30). */
      tickMinutes?: number
      /** Per-Bot daily summary budget, both kinds combined (default 40). */
      dailyCap?: number
      /** Global per-tick summary budget across all Bots (default 10). */
      perTick?: number
    }
  }
  /** Twin/Worker orchestration (Phase 7+). */
  twin?: {
    enabled?: boolean
    /** Delegated worker step watchdog (default 300_000, the IDBots value). */
    stepTimeoutMs?: number
  }
  /** Group tasks: source-session relay drain ("哪里发起哪里结束"). */
  groupTask?: {
    relay?: {
      enabled?: boolean
      /** Drain period in seconds (default 30). */
      tickSeconds?: number
    }
    /** Worker turns executed as real DSH sub-sessions (Phase 3). */
    workerSessions?: {
      enabled?: boolean
      /** Claim poll period in ms (default 8000). */
      pollMs?: number
      /** Per-turn watchdog (default 900_000). */
      turnTimeoutMs?: number
    }
  }
  /** User panel + owner binding routes (Phase 5+). */
  user?: {
    enabled?: boolean
  }
  /**
   * Host LLM executor: leases private-chat reply generations from the OAC
   * daemon over the /api/llm/host-executor/* SSE channel and runs them on
   * the DSH llm service with each Bot's DSH LLM pair.
   */
  llmExecutor?: {
    enabled?: boolean
  }
  /**
   * Cerebellum (小脑) fast-decision core (JEV). DEFAULT OFF — the section
   * absent or `enabled !== true` means the plugin makes zero JEV calls and
   * zero behavior changes. Enabling sends question state (never the API
   * key) to the configured provider endpoint; see src/cerebellum/README.md
   * for the consent note and the ported defect constraints.
   */
  cerebellum?: {
    /** Master switch; only `true` activates anything. */
    enabled?: boolean
    /** 'typesafe-jev' (direct, apiKey required) | 'idbots-jev-free' (relay). */
    provider?: 'typesafe-jev' | 'idbots-jev-free'
    apiKey?: string
    baseUrl?: string
    model?: string
  }
}
