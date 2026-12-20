/**
 * Open Agent Connect host plugin for DeepSeek Harness.
 *
 * Dual-face package: this file is the Node half (CLI bridge + fenced HTTP
 * routes). The browser half is `src/client/index.ts`.
 */
import { bootstrapHealth } from './bootstrap.js'
import { dispatchBotAdvancedRoutes, HOMEPAGE_UPLOAD_REQUEST_MAX_BYTES } from './bot-advanced.js'
import { createBot, deleteBot, listLlmDirectory, updateBot } from './bots.js'
import { BrowserEventHub } from './browser-bridge.js'
import { applyBrowserInjection } from './browser-context.js'
import { parseBrowserCommandResult, parseBrowserSnapshot } from './browser-protocol.js'
import {
  bindBrowserToolInstall,
  createBrowserSourceCache,
  resolveMetaAppSource,
} from './browser-tools.js'
import { bindMetawebToolInstall } from './metaweb-tools.js'
import { bindDiscoveryToolInstall } from './discovery-tools.js'
import { bindMetataskToolInstall } from './metatask-tools.js'
import { bindCerebellumCore } from './cerebellum/client.js'
import {
  applyCerebellumShortlists,
  bindCerebellumToolInstall,
  createSpawnedEffortResolver,
} from './cerebellum-tools.js'
import { BotChangeEventHub, streamBotEvents, watchBotRegistry } from './bot-events.js'
import { bindSkillToolInstall } from './skill-tools.js'
import { bindSimpleNoteToolInstall } from './simplenote-tools.js'
import { bindBuzzToolInstall } from './buzz-tools.js'
import { bindWalletToolInstall } from './wallet-tools.js'
import { bindUploadFileToolInstall } from './upload-file-tools.js'
import { bindQaToolInstall } from './qa-tools.js'
import { bindPrivateChatToolInstall } from './private-chat-tools.js'
import { bindCommentToolInstall } from './comment-tools.js'
import { bindOmniCastToolInstall } from './omni-cast-tools.js'
import { bindGroupChatToolInstall } from './group-chat-tools.js'
import { bindMetaprotocolToolInstall } from './metaprotocol-tools.js'
import { bindSurfToolInstall } from './surf-tools.js'
import { dispatchSurfRoutes } from './surf-routes.js'
import { dispatchScheduleRoutes, migrateLegacyScheduleTasks } from './schedule-routes.js'
import { bindKnowledgeBaseToolInstall } from './knowledgebase-tools.js'
import { bindLongtaskToolInstall } from './longtask-tools.js'
import { bindMediaDescriptionTools } from './vision-tools.js'
import { getAutoReplyStatus, getLlmHostStatus, listChatSkills, setAutoReplyConfig } from './chat-settings.js'
import {
  getConversationMessages,
  listConversations,
  runConversationGuidance,
  runConversationMeta,
  type ConversationMetaPatch,
} from './a2a.js'
import {
  daemonConversationsList,
  daemonConversationsMessages,
  daemonConversationsMeta,
  proxyDaemonAvatar,
  proxyDaemonChatMedia,
  streamDaemonConversationEvents,
} from './conversation-bridge.js'
import { streamAllChatEvents } from './chat-watcher.js'
import { streamDaemonMetaAppEvents } from './metaapp-bridge.js'
import {
  CliBridgeError,
  autoInstallRuntime,
  checkRuntime,
  ensureRuntimeInstalled,
  runMetabot,
  runtimeAutoInstallState,
  type MetabotCommandResult,
} from './cli-bridge.js'
import { runMetabotPinned } from './daemon-pinned-run.js'
import {
  localBotList,
  localBotShow,
  localConversationsList,
  localConversationsMessages,
  localUserWho,
  resetLocalReadCache,
} from './local-read.js'
import type { HostAgentLike, HostContext, HostSessionEventLike, HostSessionLike, OacDshConfig, PluginHttpRequest, PluginHttpResponse } from './context-types.js'
import { uploadFileBytes } from './file-upload.js'
import { emptyHealth, type HealthPayload } from './health.js'
import { apiMethod, readJsonBody, readRawBody, writeJson } from './http.js'
import { applyPluginUpdate, checkPluginUpdate, pluginUpdateProgress } from './plugin-update.js'
import { applyMemoryExtraction, applyMemoryInjection } from './memory-observe.js'
import { dispatchGroupTaskRoutes } from './grouptask.js'
import { dispatchMetaTaskRoutes } from './metatask-routes.js'
import { dispatchMemoryRoutes } from './memory-routes.js'
import { dispatchKbRoutes, importKbFile, KB_IMPORT_MAX_BYTES } from './kb-routes.js'
import { applyDreamScheduler } from './dream-scheduler.js'
import { applySessionMailAgent } from './session-mail-agent.js'
import { applyMcpServerRegistration } from './mcp-register.js'
import { applyScheduleScheduler } from './schedule-scheduler.js'
import { HostLlmExecutor, type HostAgentTurnRunner } from './host-llm-executor.js'
import { applyChainHistorySummaryScheduler } from './chain-history-summary.js'
import { markRemoteContentAgent, unmarkRemoteContentAgent } from './remote-content-guard.js'
import { bindGlobalKnowledgeToolInstall, installMemoryToolsOnAgent } from './memory-tools.js'
import { installChainHistoryRecallOnAgent } from './chain-history-recall.js'
import { agentsRegistryOf, errorFromTurnEvents, installTwinOnAgent, liveOacAgents, textFromAssistantEvents } from './twin-tools.js'
import { tappedOrSnapshot, tapSessionEvents } from './session-event-tap.js'
import { installGroupTaskOnAgent } from './group-task-tools.js'
import { applyGroupTaskRelayDrain } from './group-task-relay.js'
import { applyGroupTaskWorkerSessions } from './group-task-worker.js'
import { slugFromPresetId } from './chip-logic.js'
import { createPerAgentInstaller } from './per-agent-install.js'
import { reconcilePresets } from './preset.js'
import { registryBackendOf } from './preset-registry.js'
import { configureMessageSources, oacMessageSource } from './message-source.js'
import { dispatchSection } from './sections.js'

/** Cordis plugin name (patch id `oac-dsh`). */
export const name = 'oac-dsh'

/**
 * `agentPresets` and `llm` are required. `webServer` + `connection` are the
 * trust seam: DSH 0.2.1 replaced the 0.1.7 `webRuntime` service with
 * `connection`, and `ctx.connection.admit` (>= 0.2.3-alpha.1) or its
 * `requestRejection` predecessor (0.2.1/0.2.2) applies the kernel
 * Host/Origin + browser-auth fence to this plugin's Web route.
 * `approval` is required so publish can call the DSH native confirmation dialog.
 * `tools` and `systemPrompt` are required so Bot Browser tools register on the
 * host global layer (visible to every session) instead of racing agent/created.
 */
export const inject = ['webServer', 'connection', 'agentPresets', 'llm', 'approval', 'tools', 'systemPrompt']

export const API_PREFIX = '/oac/api'

const PING_TIMEOUT_MS = 15_000

function warn(ctx: HostContext, message: string): void {
  ctx.logger?.warn?.(`[oac-dsh] ${message}`)
}

async function handleWho(): Promise<MetabotCommandResult> {
  return runMetabot(['identity', 'who'], { timeoutMs: PING_TIMEOUT_MS })
}

/**
 * Post-install wiring shared by the setup card's retry route and the
 * apply-time automatic install/upgrade: fresh bootstrap (daemon start +
 * skill bind), health replacement, local-read cache reset, zero-touch owner
 * ensure, and the preset reconcile the missing CLI skipped at apply time.
 */
async function completeRuntimeInstall(
  ctx: HostContext,
  botHub: BotChangeEventHub,
  onRuntimeInstalled?: (health: HealthPayload) => void,
): Promise<HealthPayload> {
  const health = await bootstrapHealth()
  onRuntimeInstalled?.(health)
  // The guided install may have landed the FIRST OAC dist on this machine:
  // drop the local-read caches so in-process reads re-resolve immediately.
  resetLocalReadCache()
  // Zero-touch account, IDBots-style: a brand-new runtime on a machine with
  // no owner identity gets one right here (`user ensure` is idempotent, so
  // an existing identity — e.g. created seconds ago by the daemon's own
  // onboarding kick — is returned untouched). The daemon's fire-and-forget
  // onboarding owns the traffic account + free-grant claim afterwards.
  if (health.cliPath !== null) {
    try {
      const existing = await localUserWho()
      const hasIdentity = existing?.ok
        ? Boolean((existing.data as { identity?: unknown } | undefined)?.identity)
        : false
      if (!hasIdentity) {
        await runMetabot(['user', 'ensure'], { timeoutMs: 45_000 })
      }
    } catch (error) {
      warn(ctx, `post-install owner ensure failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  // The apply-time preset reconcile was skipped when the CLI was missing;
  // retry it once here so Bot presets (the new-session chip) appear
  // without a DSH restart. Best-effort — the registry watch and the rest
  // of a full re-apply still want a restart.
  if (ctx.agentPresets !== undefined && health.cliPath !== null) {
    try {
      await reconcilePresets(ctx)
      botHub.notify()
    } catch (error) {
      warn(ctx, `post-install preset reconcile failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  return health
}

async function dispatchPost(
  ctx: HostContext,
  method: string,
  payload: unknown,
  browserHub: BrowserEventHub,
  botHub: BotChangeEventHub,
  onRuntimeInstalled?: (health: HealthPayload) => void,
): Promise<MetabotCommandResult> {
  if (method === 'runtime/check') {
    // The setup card's probe: always a success envelope — the check's own
    // `status` field carries missing / stale / npm_unavailable, and
    // `autoInstall` carries the apply-time automatic install's progress.
    return { ok: true, state: 'success', data: { ...checkRuntime(), autoInstall: runtimeAutoInstallState() } }
  }
  if (method === 'runtime/install') {
    // The setup card's explicit retry; shares the single install flight with
    // the apply-time automatic install/upgrade. npm then daemon start +
    // skill bind; failures (e.g. EPERM) return the manual command for the
    // card to show.
    const result = await ensureRuntimeInstalled()
    if (!result.ok) {
      return {
        ok: false,
        state: 'failed',
        code: 'runtime_install_failed',
        message: result.message,
        data: { permission: result.permission, command: result.command, check: result.check },
      }
    }
    const health = await completeRuntimeInstall(ctx, botHub, onRuntimeInstalled)
    return { ok: true, state: 'success', data: { check: result.check, health } }
  }
  if (method === 'browser/open') {
    const uri = typeof (payload as { uri?: unknown })?.uri === 'string'
      ? (payload as { uri: string }).uri.trim()
      : ''
    const event = browserHub.open(uri || null, 'host')
    if (event === null) {
      return {
        ok: false,
        state: 'failed',
        code: 'daemon_unreachable',
        message: 'OAC daemon is not reachable; start it with "metabot daemon start".',
      }
    }
    return { ok: true, state: 'success', data: event }
  }
  if (method === 'browser/state') {
    const snapshot = parseBrowserSnapshot(payload)
    if (!snapshot) {
      return { ok: false, state: 'failed', code: 'invalid_snapshot', message: 'browser snapshot is invalid' }
    }
    browserHub.applySnapshot(snapshot)
    return { ok: true, state: 'success', data: snapshot }
  }
  if (method === 'browser/command-result') {
    const result = parseBrowserCommandResult(payload)
    if (!result) {
      return { ok: false, state: 'failed', code: 'invalid_command_result', message: 'browser command result is invalid' }
    }
    browserHub.completeCommand(result)
    return { ok: true, state: 'success' }
  }
  if (method === 'who') {
    return handleWho()
  }
  if (method === 'bots/list') {
    const local = await localBotList()
    if (local) return local
    return runMetabot(['bot', 'list'], { timeoutMs: PING_TIMEOUT_MS })
  }
  if (method === 'bots/show') {
    const slug = typeof (payload as { slug?: unknown })?.slug === 'string'
      ? (payload as { slug: string }).slug.trim()
      : ''
    if (!slug) return { ok: false, state: 'failed', code: 'missing_slug', message: 'slug is required' }
    const local = await localBotShow(slug)
    if (local) return local
    return runMetabot(['bot', 'show', '--from', slug])
  }
  if (method === 'bots/create') {
    const result = await createBot(ctx, payload)
    if (result.ok && result.state === 'success') botHub.notify()
    return result
  }
  if (method === 'bots/update') {
    const body = payload as { slug?: unknown; patch?: unknown }
    const slug = typeof body?.slug === 'string' ? body.slug.trim() : ''
    if (!slug) return { ok: false, state: 'failed', code: 'missing_slug', message: 'slug is required' }
    const patch = body.patch !== null && typeof body.patch === 'object' && !Array.isArray(body.patch)
      ? body.patch as Record<string, unknown>
      : {}
    const result = await updateBot(ctx, slug, patch)
    if (result.ok && result.state === 'success') botHub.notify()
    return result
  }
  if (method === 'bots/delete') {
    const slug = typeof (payload as { slug?: unknown })?.slug === 'string'
      ? (payload as { slug: string }).slug.trim()
      : ''
    if (!slug) return { ok: false, state: 'failed', code: 'missing_slug', message: 'slug is required' }
    const result = await deleteBot(ctx, slug)
    if (result.ok && result.state === 'success') botHub.notify()
    return result
  }
  const botAdvanced = await dispatchBotAdvancedRoutes(method, payload)
  if (botAdvanced !== undefined) return botAdvanced
  if (method === 'llm/directory') {
    return { ok: true, state: 'success', data: await listLlmDirectory(ctx) }
  }
  if (method === 'chat/skills') {
    const from = typeof (payload as { from?: unknown })?.from === 'string'
      ? (payload as { from: string }).from.trim()
      : ''
    if (!from) return { ok: false, state: 'failed', code: 'missing_from', message: 'from is required' }
    return listChatSkills(from)
  }
  if (method === 'chat/auto-reply/status') {
    const from = typeof (payload as { from?: unknown })?.from === 'string'
      ? (payload as { from: string }).from.trim()
      : ''
    if (!from) return { ok: false, state: 'failed', code: 'missing_from', message: 'from is required' }
    return getAutoReplyStatus(from)
  }
  if (method === 'llm/host-status') {
    return getLlmHostStatus()
  }
  if (method === 'chat/auto-reply/config') {
    const body = payload as { from?: unknown; enabled?: unknown; maxTurns?: unknown; cooldownMs?: unknown }
    const from = typeof body.from === 'string' ? body.from.trim() : ''
    if (!from) return { ok: false, state: 'failed', code: 'missing_from', message: 'from is required' }
    return setAutoReplyConfig({
      from,
      ...(typeof body.enabled === 'boolean' ? { enabled: body.enabled } : {}),
      ...(typeof body.maxTurns === 'number' ? { maxTurns: body.maxTurns } : {}),
      ...(typeof body.cooldownMs === 'number' ? { cooldownMs: body.cooldownMs } : {}),
    })
  }
  if (method === 'conversations/list') {
    const from = typeof (payload as { from?: unknown })?.from === 'string'
      ? (payload as { from: string }).from.trim()
      : ''
    if (!from) return { ok: false, state: 'failed', code: 'missing_from', message: 'from is required' }
    const limitRaw = (payload as { limit?: unknown })?.limit
    const limit = typeof limitRaw === 'number' ? limitRaw : undefined
    // Daemon first: its /api/conversations handler enriches peer names/avatars
    // (profile index + chain-profile cache); local read / CLI are the fallback.
    const daemon = await daemonConversationsList(from, limit)
    if (daemon) return daemon
    const local = await localConversationsList(from, limit)
    if (local) return local
    return listConversations(from)
  }
  if (method === 'conversations/messages') {
    const body = payload as { from?: unknown; peer?: unknown }
    const from = typeof body.from === 'string' ? body.from.trim() : ''
    const peer = typeof body.peer === 'string' ? body.peer.trim() : ''
    if (!from) return { ok: false, state: 'failed', code: 'missing_from', message: 'from is required' }
    if (!peer) return { ok: false, state: 'failed', code: 'missing_peer', message: 'peer is required' }
    const daemon = await daemonConversationsMessages(from, peer)
    if (daemon) return daemon
    const local = await localConversationsMessages(from, peer)
    if (local) return local
    return getConversationMessages(from, peer)
  }
  if (method === 'conversations/guidance') {
    const body = payload as { from?: unknown; peer?: unknown; guidance?: unknown }
    const from = typeof body.from === 'string' ? body.from.trim() : ''
    const peer = typeof body.peer === 'string' ? body.peer.trim() : ''
    const guidance = typeof body.guidance === 'string' ? body.guidance.trim() : ''
    if (!from) return { ok: false, state: 'failed', code: 'missing_from', message: 'from is required' }
    if (!peer) return { ok: false, state: 'failed', code: 'missing_peer', message: 'peer is required' }
    if (!guidance) return { ok: false, state: 'failed', code: 'missing_guidance', message: 'guidance is required' }
    return runConversationGuidance(from, peer, guidance)
  }
  if (method === 'conversations/meta') {
    const body = payload as {
      from?: unknown
      peer?: unknown
      pinned?: unknown
      archived?: unknown
      displayName?: unknown
    }
    const from = typeof body.from === 'string' ? body.from.trim() : ''
    const peer = typeof body.peer === 'string' ? body.peer.trim() : ''
    if (!from) return { ok: false, state: 'failed', code: 'missing_from', message: 'from is required' }
    if (!peer) return { ok: false, state: 'failed', code: 'missing_peer', message: 'peer is required' }
    const hasDisplayName = typeof body.displayName === 'string' || body.displayName === null
    if (typeof body.pinned !== 'boolean' && typeof body.archived !== 'boolean' && !hasDisplayName) {
      return {
        ok: false,
        state: 'failed',
        code: 'missing_patch',
        message: 'one of pinned, archived, or displayName is required',
      }
    }
    const patch: ConversationMetaPatch = {
      ...(typeof body.pinned === 'boolean' ? { pinned: body.pinned } : {}),
      ...(typeof body.archived === 'boolean' ? { archived: body.archived } : {}),
      ...(hasDisplayName
        ? { displayName: typeof body.displayName === 'string' ? body.displayName : null }
        : {}),
    }
    // Daemon first (it also publishes the conversation-update SSE event);
    // the CLI verbs reach the same daemon route and are the fallback.
    const daemon = await daemonConversationsMeta(from, peer, patch)
    if (daemon) return daemon
    return runConversationMeta(from, peer, patch)
  }
  const grouptask = await dispatchGroupTaskRoutes(method, payload)
  if (grouptask !== undefined) return grouptask
  const metatask = await dispatchMetaTaskRoutes(method, payload)
  if (metatask !== undefined) return metatask
  const memory = await dispatchMemoryRoutes(method, payload, {
    llm: ctx.llm as unknown as import('./llm-generate.js').LlmStreamLike | undefined,
  })
  if (memory !== undefined) return memory
  const kb = await dispatchKbRoutes(method, payload)
  if (kb !== undefined) return kb
  const surf = await dispatchSurfRoutes(method, payload)
  if (surf !== undefined) return surf
  const scheduleRoutes = await dispatchScheduleRoutes(method, payload, { ctx })
  if (scheduleRoutes !== undefined) return scheduleRoutes
  const section = await dispatchSection(method, payload)
  if (section !== undefined) return section
  return { ok: false, state: 'failed', code: 'not-found', message: `unknown oac API method "${method}"` }
}

function streamBrowserEvents(
  req: PluginHttpRequest,
  res: PluginHttpResponse,
  hub: BrowserEventHub,
): void {
  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache',
    connection: 'keep-alive',
  })
  res.write?.('retry: 3000\n\n')
  const unsubscribe = hub.addClient((frame) => {
    try {
      res.write?.(`event: ${frame.event}\ndata: ${JSON.stringify(frame.data)}\n\n`)
    } catch {
      // a broken connection is unregistered on req close below
    }
  })
  req.on?.('close', () => {
    unsubscribe()
    try {
      res.end?.()
    } catch {
      // already ended
    }
  })
}

/** Raw MetaApp asset upload (`POST /oac/api/file/upload?from=<slug>`). */
async function handleFileUpload(req: PluginHttpRequest): Promise<MetabotCommandResult> {
  const url = new URL(req.url ?? '/', 'http://dsh.internal')
  const from = url.searchParams.get('from')?.trim() ?? ''
  if (!from) return { ok: false, state: 'failed', code: 'missing_from', message: 'from is required' }
  const bytes = await readRawBody(req)
  if (bytes.length === 0) {
    return { ok: false, state: 'failed', code: 'empty_body', message: 'upload body is empty' }
  }
  const rawContentType = req.headers['content-type']
  const contentType = Array.isArray(rawContentType)
    ? rawContentType[0]?.split(';')[0]?.trim() ?? 'application/octet-stream'
    : typeof rawContentType === 'string'
      ? rawContentType.split(';')[0].trim()
      : 'application/octet-stream'
  return uploadFileBytes(from, bytes, contentType || 'application/octet-stream')
}

/**
 * Knowledge-base raw document import (`POST /oac/api/kb/import?from=&id=&filename=`,
 * body = file bytes) — the browser counterpart of IDBots' importFiles picker.
 */
async function handleKbImport(req: PluginHttpRequest): Promise<MetabotCommandResult> {
  const url = new URL(req.url ?? '/', 'http://dsh.internal')
  const from = url.searchParams.get('from')?.trim() ?? ''
  const id = url.searchParams.get('id')?.trim() ?? ''
  const filename = url.searchParams.get('filename')?.trim() ?? 'document.bin'
  // Read with one byte of slack over the import cap so an oversize upload
  // reaches importKbFile's typed `file_too_large` failure instead of
  // readRawBody's generic 24 MB default throw.
  let bytes: Buffer
  try {
    bytes = await readRawBody(req, KB_IMPORT_MAX_BYTES + 1)
  } catch {
    return {
      ok: false,
      state: 'failed',
      code: 'file_too_large',
      message: `"${filename}" exceeds the import cap (${Math.floor(KB_IMPORT_MAX_BYTES / (1024 * 1024))} MB).`,
    }
  }
  return importKbFile(from, id, filename, bytes)
}

function registerApi(
  ctx: HostContext,
  getHealth: () => HealthPayload,
  browserHub: BrowserEventHub,
  botHub: BotChangeEventHub,
  onRuntimeInstalled?: (health: HealthPayload) => void,
): () => void {
  // Kernel Connection fence: Host/Origin checks plus browser authentication,
  // applied to this Web route through the injected `connection` service
  // (replaces the plugin-local trust-fence copy).
  // DSH 0.2.3-alpha.1 replaced `requestRejection(req)` with `admit(req)`:
  // `admit` returns the admitted Peer or `{ rejection }` (403 for a failed
  // Host/Origin check, 401 for a trusted but unauthenticated caller, 503 when
  // no authentication provider decided). Prefer `admit` and keep
  // `requestRejection` as the <= 0.2.2 fallback; a handle exposing neither
  // fails closed (403) instead of admitting the request.
  const fence = (req: PluginHttpRequest): 401 | 403 | 503 | undefined => {
    const connection = ctx.connection
    if (typeof connection.admit === 'function') {
      const admission = connection.admit(req)
      return 'rejection' in admission ? admission.rejection : undefined
    }
    if (typeof connection.requestRejection === 'function') return connection.requestRejection(req)
    return 403
  }

  return ctx.webServer.register({
    kind: 'prefix',
    path: API_PREFIX,
    handler: async (req: PluginHttpRequest, res: PluginHttpResponse) => {
      const rejection = fence(req)
      if (rejection !== undefined) {
        const code = rejection === 401 ? 'unauthorized' : rejection === 503 ? 'unavailable' : 'forbidden'
        writeJson(res, rejection, {
          ok: false,
          error: { code, message: code },
        })
        return
      }
      const method = apiMethod(req, API_PREFIX)
      if (method === undefined) {
        writeJson(res, 404, { ok: false, error: { code: 'not-found', message: 'unknown oac API method' } })
        return
      }
      if (method === 'browser/events') {
        if (req.method !== 'GET') {
          writeJson(res, 405, { ok: false, error: { code: 'method-error', message: 'method not allowed' } })
          return
        }
        streamBrowserEvents(req, res, browserHub)
        return
      }
      if (method === 'bots/events') {
        if (req.method !== 'GET') {
          writeJson(res, 405, { ok: false, error: { code: 'method-error', message: 'method not allowed' } })
          return
        }
        streamBotEvents(req, res, botHub)
        return
      }
      if (method === 'chat/events') {
        if (req.method !== 'GET') {
          writeJson(res, 405, { ok: false, error: { code: 'method-error', message: 'method not allowed' } })
          return
        }
        const from = new URL(req.url ?? '/', 'http://dsh.internal').searchParams.get('from')?.trim() ?? ''
        if (!from) {
          writeJson(res, 400, { ok: false, error: { code: 'missing_from', message: 'from is required' } })
          return
        }
        await streamDaemonConversationEvents(req, res, from)
        return
      }
      if (method === 'chat/events/all') {
        if (req.method !== 'GET') {
          writeJson(res, 405, { ok: false, error: { code: 'method-error', message: 'method not allowed' } })
          return
        }
        streamAllChatEvents(req, res)
        return
      }
      if (method === 'chat/media') {
        if (req.method !== 'GET') {
          writeJson(res, 405, { ok: false, error: { code: 'method-error', message: 'method not allowed' } })
          return
        }
        await proxyDaemonChatMedia(req, res, new URL(req.url ?? '/', 'http://dsh.internal').searchParams)
        return
      }
      if (method === 'metaapp/events') {
        if (req.method !== 'GET') {
          writeJson(res, 405, { ok: false, error: { code: 'method-error', message: 'method not allowed' } })
          return
        }
        const op = new URL(req.url ?? '/', 'http://dsh.internal').searchParams.get('op')?.trim() ?? ''
        if (!op) {
          writeJson(res, 400, { ok: false, error: { code: 'missing_op', message: 'op is required' } })
          return
        }
        await streamDaemonMetaAppEvents(req, res, op)
        return
      }
      if (method === 'file/avatar') {
        if (req.method !== 'GET') {
          writeJson(res, 405, { ok: false, error: { code: 'method-error', message: 'method not allowed' } })
          return
        }
        const ref = new URL(req.url ?? '/', 'http://dsh.internal').searchParams.get('ref')?.trim() ?? ''
        if (!ref) {
          writeJson(res, 400, { ok: false, error: { code: 'missing_ref', message: 'ref is required' } })
          return
        }
        await proxyDaemonAvatar(ref, res)
        return
      }
      if (method === 'health') {
        if (req.method !== 'GET' && req.method !== 'POST') {
          writeJson(res, 405, { ok: false, error: { code: 'method-error', message: 'method not allowed' } })
          return
        }
        writeJson(res, 200, getHealth())
        return
      }
      if (method === 'update/status') {
        if (req.method === 'GET') {
          const force = new URL(req.url ?? '/', 'http://dsh.internal').searchParams.get('refresh') === '1'
          const status = await checkPluginUpdate({ force })
          writeJson(res, status.ok ? 200 : 502, status.ok
            ? { ok: true, state: 'success', data: status }
            : { ok: false, state: 'failed', code: status.code, message: status.message, data: status })
          return
        }
        writeJson(res, 405, { ok: false, error: { code: 'method-error', message: 'method not allowed' } })
        return
      }
      if (method === 'update/progress') {
        if (req.method === 'GET') {
          writeJson(res, 200, { ok: true, state: 'success', data: pluginUpdateProgress() })
          return
        }
        writeJson(res, 405, { ok: false, error: { code: 'method-error', message: 'method not allowed' } })
        return
      }
      if (req.method !== 'POST') {
        writeJson(res, 405, { ok: false, error: { code: 'method-error', message: 'method not allowed' } })
        return
      }
      try {
        if (method === 'update/apply') {
          const result = await applyPluginUpdate(ctx)
          writeJson(res, result.ok ? 200 : 500, result.ok
            ? { ok: true, state: 'success', data: result }
            : { ok: false, state: 'failed', code: result.code ?? 'update_failed', message: result.message ?? 'plugin update failed', data: result })
          return
        }
        if (method === 'file/upload') {
          const result = await handleFileUpload(req)
          const uploadStatus = result.code === 'not-found' ? 404 : 200
          writeJson(res, uploadStatus, result)
          return
        }
        if (method === 'kb/import') {
          const result = await handleKbImport(req)
          writeJson(res, result.code === 'not-found' ? 404 : 200, result)
          return
        }
        const payload = await readJsonBody(
          req,
          method === 'bots/homepage-upload' ? HOMEPAGE_UPLOAD_REQUEST_MAX_BYTES : undefined,
        )
        const result = await dispatchPost(ctx, method, payload, browserHub, botHub, onRuntimeInstalled)
        const status = result.code === 'not-found' ? 404 : 200
        writeJson(res, status, result)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        writeJson(res, 500, {
          ok: false,
          state: 'failed',
          code: error instanceof CliBridgeError ? 'cli_bridge' : 'internal',
          message,
        })
      }
    },
  })
}

/**
 * Plugin body: resolve CLI, bind skills, mount `/oac/api/*`. Failures stay on
 * the health payload — they must not take down `dsh web`.
 */
/**
 * Agent-mode turn runner for the host LLM executor: one private-chat reply
 * (with allowed skills) as an ephemeral real DSH session — the session can
 * read and execute the skill documents, unlike a plain completion. The
 * session is disposed after the turn: private chats are far more frequent
 * than scheduled tasks, so unlike those the conversation row is not kept.
 */
export function createHostAgentTurnRunner(ctx: HostContext): HostAgentTurnRunner | undefined {
  // `agents` stays OUT of the plugin inject list, so a direct `ctx.agents`
  // read hits the Cordis inject fence ("cannot get property without inject").
  // Read it through the shared optional-service helper instead.
  const agents = agentsRegistryOf(ctx)
  if (!agents) return undefined
  return async (input) => {
    const { randomUUID } = await import('node:crypto')
    const sessionId = randomUUID()
    // Consume the turn's output from the live event stream, not the
    // deprecated synchronous log read — subscribe before the turn starts.
    const tap = tapSessionEvents(ctx, sessionId)
    let handle: { agent: HostAgentLike; dispose(): Promise<void> | void } | undefined
    try {
      handle = await agents.create({
        sessionId,
        meta: { oacOrigin: 'a2a-reply', cwd: input.cwd || process.cwd() },
        agentOptions: {
          provider: input.provider,
          model: input.model,
          ...(input.reasoningEffort ? { reasoningEffort: input.reasoningEffort } : {}),
        },
      })
      const agent = handle.agent
      // The session serves a remote peer whose message text is untrusted:
      // mark it so privacy-sensitive tools (browser state, local files, KB /
      // memory reads) refuse to run — their output would flow back to the
      // peer as the reply text.
      markRemoteContentAgent(agent)
      // The DSH session owns its system prompt, so the daemon-supplied `system`
      // text (bot identity/persona for this turn) is merged into the turn
      // message — dropping it would strip the bot of its persona.
      const turnText = input.system ? `${input.system}\n\n${input.prompt}` : input.prompt
      agent.followup?.({
        id: randomUUID(),
        role: 'user',
        content: [{ type: 'text', text: turnText }],
        source: oacMessageSource('a2a-reply'),
      })
      let timeoutTimer: ReturnType<typeof setTimeout> | undefined
      const timeout = new Promise<'timed_out'>((resolve) => {
        timeoutTimer = setTimeout(() => resolve('timed_out'), input.timeoutMs)
      })
      const idle = Promise.resolve(agent.whenIdle?.()).then(() => 'idle' as const)
      const outcome = await Promise.race([timeout, idle])
      clearTimeout(timeoutTimer)
      if (outcome === 'timed_out') {
        try {
          agent.cancel?.({ kind: 'hook', reason: 'timeout' })
        } catch {
          // session may already be gone
        }
        throw new Error(`DSH agent turn timed out after ${Math.round(input.timeoutMs / 1000)}s`)
      }
      const events = tappedOrSnapshot(tap, agent.session)
      const text = textFromAssistantEvents(events)
      if (!text.trim()) {
        const turnError = errorFromTurnEvents(events)
        throw new Error(`DSH agent turn produced no reply${turnError ? ` — ${turnError}` : ''}`)
      }
      return text
    } finally {
      if (handle) unmarkRemoteContentAgent(handle.agent)
      tap?.dispose()
      void Promise.resolve(handle?.dispose()).catch(() => undefined)
    }
  }
}

export async function apply(ctx: HostContext, config: OacDshConfig = {}): Promise<void> {
  // Session format v4 (0.1.7) requires producer-owned source kinds; flip the
  // message-source shape before anything can inject a user message.
  configureMessageSources(registryBackendOf(ctx.agentPresets) !== undefined)
  let health: HealthPayload = emptyHealth()
  const replaceHealth = (installed: HealthPayload): void => { health = installed }
  const browserHub = new BrowserEventHub()
  // Bot-set push feed: route mutations notify directly; the host-lifetime
  // registry watch below covers CLI/daemon writes and reconciles presets.
  const botHub = new BotChangeEventHub()
  const sourceCache = createBrowserSourceCache()
  if (!config.skipBootstrap) {
    ctx.effect(() => {
      browserHub.start()
      return () => { browserHub.stop() }
    }, 'oac-dsh: browser event hub')
    // Host LLM executor: same lifecycle as the browser hub — one long-lived
    // daemon SSE lease, retrying across daemon restart windows.
    if (config.llmExecutor?.enabled !== false) {
      const hostLlmExecutor = new HostLlmExecutor({
        llm: ctx.llm as unknown as import('./llm-generate.js').LlmStreamLike | undefined,
        runAgentTurn: createHostAgentTurnRunner(ctx),
        env: process.env,
        log: (message) => warn(ctx, message),
      })
      ctx.effect(() => {
        hostLlmExecutor.start()
        return () => { hostLlmExecutor.stop() }
      }, 'oac-dsh: host LLM executor')
    }
  }
  if (config.skipBootstrap) {
    health.error = 'bootstrap skipped'
  } else {
    // Runtime self-setup: a missing or stale runtime no longer waits for the
    // Bots-page card click — the guided npm install starts in the background
    // here, at most once per process. The card polls runtime/check for
    // progress; only failures and no-npm machines still need the card.
    autoInstallRuntime()
    if (runtimeAutoInstallState().phase === 'running') {
      void ensureRuntimeInstalled().then(async (result) => {
        if (!result.ok) {
          warn(ctx, `automatic runtime install failed: ${result.message}`)
          return
        }
        try {
          await completeRuntimeInstall(ctx, botHub, replaceHealth)
        } catch (error) {
          warn(ctx, `automatic post-install bootstrap failed: ${error instanceof Error ? error.message : String(error)}`)
        }
      }, () => undefined)
    }
    try {
      health = await bootstrapHealth()
      if (!health.ok) warn(ctx, health.error ?? 'OAC host bootstrap incomplete')
    } catch (error) {
      health.error = error instanceof Error ? error.message : String(error)
      warn(ctx, health.error)
    }
    if (ctx.agentPresets !== undefined && health.cliPath !== null) {
      try {
        const reconciled = await reconcilePresets(ctx)
        health.presets = {
          ok: true,
          message: `${reconciled.createdOrUpdated.length} bots, ${reconciled.removed.length} removed`,
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        health.presets = { ok: false, message }
        health.ok = false
        health.error = [health.error, `presets: ${message}`].filter(Boolean).join('; ')
        warn(ctx, health.error)
      }
    } else if (ctx.agentPresets === undefined) {
      health.presets = { ok: false, message: 'agentPresets not available' }
    }
    // Bot registry watch (push-only Bot picker refresh): catches bot
    // create/update/delete writes from outside the plugin's routes — the
    // metabot CLI and the daemon — reconciling the matching `oac-*` presets
    // before notifying connected clients.
    if (ctx.agentPresets !== undefined && health.cliPath !== null) {
      ctx.effect(() => watchBotRegistry(ctx, botHub), 'oac-dsh: bot registry watch')
    }
  }
  if (!config.skipBootstrap && ctx.get?.('schedule')) {
    void migrateLegacyScheduleTasks(ctx)
  }
  // After a runtime install (apply-time automatic or the Bots-page card's
  // retry), the fresh bootstrap result replaces the apply-time health so
  // /oac/api/health and the panels tell the new truth without a DSH restart.
  ctx.effect(() => registerApi(
    ctx,
    () => health,
    browserHub,
    botHub,
    replaceHealth,
  ), 'oac-dsh: /oac/api routes')
  // DSH 0.2.2+ announces provider catalog changes on `llm/models-updated`
  // (older kernels never emit it, so the listener just stays quiet there).
  // Debounced — one refresh can emit per provider — and relayed as one
  // `llm-models-updated` SSE frame so mounted pickers refetch the directory.
  ctx.effect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null
    const off = ctx.on?.('llm/models-updated', () => {
      if (timer !== null) return
      timer = setTimeout(() => {
        timer = null
        botHub.notifyEvent('llm-models-updated', {})
      }, 400)
    })
    return () => {
      if (timer !== null) clearTimeout(timer)
      if (typeof off === 'function') off()
    }
  }, 'oac-dsh: llm models feed')

  // Memory system: per-turn injection, post-turn extraction, and per-agent
  // memory tools for oac-* preset sessions. Each piece is config-gated and
  // best-effort — failures never break a DSH turn.
  const memoryEnabled = config.memory?.enabled !== false
  // Cerebellum (JEV fast-decision core), Round 3 PR-1: config-only bind,
  // DEFAULT OFF. The bind reads the plugin config's cerebellum section and
  // constructs the call-context runtime (lazy config re-resolution +
  // signal-bounded free-relay fetch stack). PR-2 gives it its first two
  // consumers — the turn-end memory write gate and the conversation_search
  // re-rank — but both resolve the config per call: with the flag off (or
  // absent) every call resolves null, NOTHING on any turn path is consulted
  // (zero JEV fetches, zero extra CLI reads), and behavior is byte-identical
  // to a build without this module.
  const cerebellumRuntime = bindCerebellumCore(config.cerebellum, {
    sink: (level, tag, message, extra) => {
      if (level === 'ERROR' || level === 'WARN') {
        warn(ctx, `${tag}: ${message}${extra ? ` ${JSON.stringify(extra)}` : ''}`)
      }
    },
  })
  if (memoryEnabled && config.memory?.injection !== false) {
    ctx.effect(() => {
      applyMemoryInjection(ctx)
      return () => undefined
    }, 'oac-dsh: memory injection')
  }
  ctx.effect(() => {
    applyBrowserInjection(
      ctx,
      () => browserHub.getSnapshot(),
      async (uri, slug) => {
        if (!uri) return null
        const resolved = await resolveMetaAppSource(uri, slug, sourceCache).catch(() => null)
        return resolved ? { dir: resolved.dir, indexFile: resolved.indexFile } : null
      },
    )
    return () => undefined
  }, 'oac-dsh: browser context injection')
  if (memoryEnabled && config.memory?.extraction !== false) {
    ctx.effect(() => {
      applyMemoryExtraction(ctx, {
        cerebellumRuntime,
        log: (message) => warn(ctx, message),
      })
      return () => undefined
    }, 'oac-dsh: memory extraction')
  }
  // One backlog drain per twin slug per host run: older plugin versions left
  // un-notified ledger rows that the old agent/created flush used to inject
  // into whichever session appeared. Fresh settles mark themselves notified,
  // so this is only an upgrade-time cleanup.
  const notifiedBacklogs = new Set<string>()
  // Round 3 PR-3 surfaces (all probe-gated, all fail-open): the runtime was
  // bound above (before the memory effects) — with the flag off (or absent)
  // every PR-3 surface is a no-op: the intuition tool is never registered
  // (sync mount probe), the pre-step shortlist observer appends nothing, and
  // the spawned-effort resolver returns null so every agents.create call
  // site keeps its previous agentOptions.
  const spawnedEffort = createSpawnedEffortResolver({ runtime: cerebellumRuntime })
  bindCerebellumToolInstall(ctx, { runtime: cerebellumRuntime })
  applyCerebellumShortlists(ctx, { runtime: cerebellumRuntime })
  if (memoryEnabled && config.memory?.tools !== false && ctx.on) {
    // Create-then-select sessions fire agent/created with the global default
    // preset (e.g. `oac`), which resolves no Bot slug — the installer retries
    // on the agent-preset/selected session event and logs every skip/failure.
    const installer = createPerAgentInstaller(ctx, {
      twinEnabled: config.twin?.enabled !== false,
      twinStepTimeoutMs: config.twin?.stepTimeoutMs,
      twinEffort: spawnedEffort,
      liveOacAgents,
      notifiedBacklogs,
      log: (message) => warn(ctx, message),
      memoryTools: {
        cerebellumRuntime,
        log: (message) => warn(ctx, message),
      },
    })
    ctx.on('agent/created', (payload: { agent: HostAgentLike }) => {
      installer.handleAgentCreated(payload?.agent)
    })
    // Drop disposed agents from the live map: a stale entry would let the
    // cross-session tools message a detached agent and silently run a zombie
    // turn (the DSH registry no longer holds it, but the map still does).
    ctx.on('agent/disposed', (payload: { agent: HostAgentLike }) => {
      installer.handleAgentDisposed(payload?.agent)
    })
    ctx.on('session/event', (session: HostSessionLike, event: HostSessionEventLike) => {
      try {
        installer.handlePresetSelected(session, event)
      } catch (error) {
        warn(ctx, `per-agent tool install failed at agent-preset/selected: ${error instanceof Error ? error.message : String(error)}`)
      }
    })
  }
  bindBrowserToolInstall(ctx, browserHub, sourceCache)
  bindMetawebToolInstall(ctx)
  bindDiscoveryToolInstall(ctx)
  bindMetataskToolInstall(ctx)
  bindSkillToolInstall(ctx)
  bindSimpleNoteToolInstall(ctx)
  bindBuzzToolInstall(ctx)
  bindWalletToolInstall(ctx)
  bindUploadFileToolInstall(ctx)
  bindQaToolInstall(ctx)
  bindPrivateChatToolInstall(ctx)
  bindCommentToolInstall(ctx)
  bindOmniCastToolInstall(ctx)
  bindGroupChatToolInstall(ctx)
  bindMetaprotocolToolInstall(ctx)
  bindSurfToolInstall(ctx)
  bindKnowledgeBaseToolInstall(ctx)
  bindGlobalKnowledgeToolInstall(ctx)
  bindMediaDescriptionTools(ctx)
  bindLongtaskToolInstall(ctx)
  // Cerebellum runtime + PR-3 surfaces (intuition tool, pre-step shortlists,
  // spawned-effort resolver) are bound earlier in this apply — they must
  // exist before the per-agent installer and the spawned-session schedulers
  // below capture them.

  // Source-session relay: drain group-task milestones back into the chat that
  // originated each task ("哪里发起哪里结束"), on a host-lifetime timer.
  if (config.groupTask?.relay?.enabled !== false) {
    ctx.effect(() => {
      const drainer = applyGroupTaskRelayDrain(ctx, {
        tickMs: (config.groupTask?.relay?.tickSeconds ?? 30) * 1000,
      })
      return () => drainer.stop()
    }, 'oac-dsh: group-task relay drain')
  }

  // Worker real-work sessions: claim engine-deferred worker turns and run
  // them as DSH sub-sessions (Phase 3). Engine-side TTLs fall back to the
  // bare-LLM turn when the host never claims, so disabling this is safe.
  if (config.groupTask?.workerSessions?.enabled !== false) {
    ctx.effect(() => {
      const runner = applyGroupTaskWorkerSessions(ctx, {
        pollMs: config.groupTask?.workerSessions?.pollMs,
        turnTimeoutMs: config.groupTask?.workerSessions?.turnTimeoutMs,
        effort: spawnedEffort,
      })
      return () => runner.stop()
    }, 'oac-dsh: group-task worker sessions')
  }

  // Nightly dream scheduler: ticks on a timer while the DSH host is alive;
  // the CLI's due-date arithmetic owns window/catch-up/backoff decisions. The
  // memory-hygiene tail runs right after each tick's dream pass (config
  // hygiene.enabled, default on) and stays mounted even when the dream pass
  // itself is disabled, so hygiene is never coupled to the dream toggle.
  if (config.dream?.enabled !== false || config.hygiene?.enabled !== false) {
    applyDreamScheduler(ctx, {
      tickMinutes: config.dream?.tickMinutes,
      dreamEnabled: config.dream?.enabled,
      hygieneEnabled: config.hygiene?.enabled,
    })
  }

  // DSH session mail agent (local session adapters P5b): registers every
  // live DSH session with the daemon's session registry and long-polls the
  // inboxes of bound sessions, injecting remote-bot mail straight into the
  // session's turn (agent.followup) and forwarding the turn's final text
  // back to the peer as the bound Bot profile. Bounded, silent on failure —
  // never destabilizes the host.
  applySessionMailAgent(ctx)

  // OAC session MCP server into DSH's managed MCP fleet (DSH 0.2.2+):
  // any DSH session can pull its bound inbox and answer peers through the
  // `oac` MCP tools (the local-session-adapter pull tier) under the named
  // `dsh` identity — separate from the mail agent's per-session push tier.
  applyMcpServerRegistration(ctx)

  // Scheduled-task host claiming: ticks on a timer while the DSH host is
  // alive, heartbeats each Bot so the daemon tick stands down under the fresh
  // host lease, and runs claimed `auto`/`host` tasks as new DSH
  // conversations (the local_worker_delegate session pattern). When the
  // daemon is unreachable the tick falls back to the `metabot schedule`
  // CLI verbs — a dead daemon cannot race a claim.
  if (config.schedule?.enabled !== false) {
    applyScheduleScheduler(ctx, {
      tickSeconds: config.schedule?.tickSeconds,
      runTimeoutMs: config.schedule?.runTimeoutMs,
      effort: spawnedEffort,
    })
  }

  // Chain history summary drain: same host-lifetime timer pattern, gated and
  // budgeted through config.chainHistory.summary (enabled by default).
  if (config.chainHistory?.summary?.enabled !== false) {
    applyChainHistorySummaryScheduler(ctx, {
      tickMinutes: config.chainHistory?.summary?.tickMinutes,
      dailyCap: config.chainHistory?.summary?.dailyCap,
      perTick: config.chainHistory?.summary?.perTick,
    })
  }
}

export type { HealthPayload, OacDshConfig }
export { applyBrowserInjection, buildBrowserContextXml } from './browser-context.js'
export {
  BROWSER_STRATEGY_TEXT,
  approvalOf,
  bindBrowserToolInstall,
  buildBrowserToolDefinitions,
  createBrowserSourceCache,
  installBrowserToolsOnAgent,
  isBrowserHomeUri,
  sessionApprovalPolicy,
} from './browser-tools.js'
export {
  applyTabInfo,
  catalogFromMetaAppCandidates,
  decideBrowserOpenAction,
  formatBotBrowserTabs,
  formatMetaAppCandidates,
  isBotBrowserUri,
  linkifyAgentInternetUris,
  normalizeBotBrowserUri,
  parseMetaAppPinIdFromUri,
  reduceBrowserTabs,
  resolveBrowserPath,
  withBrowserThemeParam,
  wrapKnownCatalogTitles,
} from './browser-protocol.js'
export { BrowserEventHub, resolveDaemonBaseUrl, type BrowserOpenEvent } from './browser-bridge.js'
export {
  BotChangeEventHub,
  isBotRegistryPath,
  streamBotEvents,
  watchBotRegistry,
  type BotRegistryWatchOptions,
} from './bot-events.js'
export { localIdentityManagerPaths } from './local-read.js'
export {
  autoInstallRuntime,
  checkRuntime,
  compareVersions,
  ensureRuntimeInstalled,
  installRuntime,
  npmGlobalPackageCli,
  parseMetabotStdout,
  pluginVersion,
  resolveCli,
  resolveMetabotCliPath,
  resetRuntimeAutoInstallForTests,
  resetRuntimeVersionCache,
  runMetabot,
  runtimeAutoInstallState,
  RUNTIME_INSTALL_COMMAND,
  type CheckRuntimeDeps,
  type InstallRuntimeDeps,
  type RuntimeAutoInstallState,
  type RuntimeCheck,
  type RuntimeCheckStatus,
  type RuntimeInstallResult,
} from './cli-bridge.js'
export { DAEMON_PINNED_SKIP, runMetabotPinned } from './daemon-pinned-run.js'
export { isSupportedNodeVersion, npmGlobalModulesRoot, resolveNpmBinary, resolveNodeBinary } from './node-runtime.js'
export { bootstrapHealth } from './bootstrap.js'
export { createBot, deleteBot, listLlmDirectory, updateBot } from './bots.js'
export { dispatchBotAdvancedRoutes, HOMEPAGE_UPLOAD_MAX_BYTES } from './bot-advanced.js'
export { getAutoReplyStatus, getLlmHostStatus, listChatSkills, setAutoReplyConfig } from './chat-settings.js'
export { HostLlmExecutor } from './host-llm-executor.js'
export { getConversationMessages, listConversations, runConversationGuidance } from './a2a.js'
export { validateCreatePayload } from './bots-input.js'
export { sortBotsTwinFirst, sortAvailableBotsTwinFirst, sortBotsTwinAvailableFirst, pickDefaultAvailableBotSlug, type BotOrderFields, type BotAvailabilityFields } from './bot-order.js'
export {
  isConvTab,
  parseGroupTaskKey,
  type ConvTab,
} from './conv-tab-logic.js'
export { resolveAvatarUrl, extractAvatarPinReference, isAvatarContentReference } from './avatar-url.js'
export {
  AVATAR_BROWSER_CACHE_MAX_AGE,
  AVATAR_PROXY_CACHE_TTL_MS,
  avatarProxyCacheKey,
  clearAvatarProxyCache,
  getAvatarProxyCache,
  setAvatarProxyCache,
} from './avatar-proxy-cache.js'
export { currentMainViewSessionId, type SessionListCurrentLike } from './current-session.js'
export { relativeTimeLabel } from './relative-time.js'
export { daemonConversationsList, daemonConversationsMessages } from './conversation-bridge.js'
export { buildPersonaPrompt, parseBotListData } from './persona.js'
export {
  advertisedModelForBot,
  chipDisplayName,
  filterSelectablePresets,
  heroIdentityFor,
  isChipBotAvailable,
  isOacPresetId,
  modelSelectionToApply,
  orderPresetsTwinFirst,
  presetIdForSlug,
  shouldApplyStagedPreset,
  slugFromPresetId,
  type HeroIdentity,
} from './chip-logic.js'
export {
  applyGroupUpdate,
  applyPrivateLatest,
  clearGroupMark,
  clearPrivateMark,
  diffGroupTasks,
  EMPTY_UNREAD,
  hasAnyUnread,
  privateRowStatus,
  seedPrivateSeen,
  type GroupTaskRow,
  type GroupTaskUpdate,
  type UnreadState,
  privateUnreadCount,
  sumPrivateUnreadCounts,
  sumPrivateUnreadCountsByFrom,
} from './unread-logic.js'
export { PRIVATE_FILE, GROUP_FILE } from './chat-watcher.js'
export { dispatchSection } from './sections.js'
export { dispatchGroupTaskRoutes } from './grouptask.js'
export { dispatchMetaTaskRoutes } from './metatask-routes.js'
export { dispatchMemoryRoutes } from './memory-routes.js'
export { dispatchKbRoutes, importKbFile, KB_IMPORT_MAX_BYTES } from './kb-routes.js'
export { dispatchSurfRoutes } from './surf-routes.js'
export { dispatchScheduleRoutes, migrateLegacyScheduleTasks } from './schedule-routes.js'
export { applyMemoryExtraction, applyMemoryInjection } from './memory-observe.js'
export { applyDreamScheduler, runDreamSchedulerTick, runHygieneTail } from './dream-scheduler.js'
export { applySessionMailAgent, buildPeerMessageFrame } from './session-mail-agent.js'
export { applyMcpServerRegistration, MCP_SERVER_NAME, MCP_SESSION_NAME } from './mcp-register.js'
export {
  applyScheduleScheduler,
  createDaemonScheduleTransport,
  runScheduleSchedulerTick,
  type ScheduleBotOutcome,
  type ScheduleDaemonLike,
  type ScheduleSchedulerOptions,
  type ScheduleTaskLike,
  type ScheduleTickDeps,
} from './schedule-scheduler.js'
export {
  applyChainHistorySummaryScheduler,
  createDshLlmSummarizerProvider,
  runChainHistorySummaryTick,
  type ChainHistorySummaryBotOutcome,
  type ChainHistorySummarySchedulerOptions,
  type ChainHistorySummaryTickOptions,
  type SummarizerBrains,
  type SummarizerInput,
  type SummarizerProvider,
} from './chain-history-summary.js'
export {
  buildDelegationMessage,
  buildTwinToolDefinitions,
  createTwinOrchestrator,
  installTwinOnAgent,
  liveOacAgents,
  TWIN_OVERLAY_TEXT,
  WORKER_DELEGATION_SYSTEM_PROMPT,
} from './twin-tools.js'
export {
  buildGroupTaskToolDefinition,
  createGroupTaskController,
  GROUP_TASK_SOP_TEXT,
  installGroupTaskOnAgent,
} from './group-task-tools.js'
export { applyGroupTaskRelayDrain } from './group-task-relay.js'
export { applyGroupTaskWorkerSessions, GROUP_TASK_WORK_SYSTEM_PROMPT } from './group-task-worker.js'
export {
  createPerAgentInstaller,
  type PerAgentInstaller,
  type PerAgentInstallOptions,
} from './per-agent-install.js'
export {
  bindGlobalKnowledgeToolInstall,
  buildGlobalKnowledgeToolDefinitions,
  buildMemoryToolDefinitions,
  installMemoryToolsOnAgent,
  MEMORY_STRATEGY_TEXT,
} from './memory-tools.js'
export { bindMediaDescriptionTools, buildMediaDescriptionToolDefinitions, type MediaDescriptionControl } from './vision-tools.js'
export {
  buildChainHistoryRecallToolDefinitions,
  DEFAULT_CHAIN_HISTORY_RECALL_LIMIT,
  formatChainHistoryRecallResults,
  installChainHistoryRecallOnAgent,
  MAX_CHAIN_HISTORY_RECALL_LIMIT,
  resolveChainHistoryRecallQuery,
  type ChainHistoryRecallArgs,
  type ChainHistoryRecallKind,
  type ChainHistoryRecallRead,
  type ChainHistoryRecallWrite,
  type ResolvedChainHistoryRecallQuery,
} from './chain-history-recall.js'
export { generateLlmText } from './llm-generate.js'
export { uploadFileBytes } from './file-upload.js'
export {
  generatePreset,
  healLegacyDefaultPresetSetting,
  LEGACY_SHARED_PRESET_ID,
  presetDir,
  reconcilePresets,
  removePreset,
  STANDARD_PRESET_ID,
} from './preset.js'
export { setStandardPatchResolverForTests } from './preset-registry.js'
