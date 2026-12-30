import { stat } from 'node:fs/promises';
import path from 'node:path';

import type { LlmExecutionRequest, LlmExecutionResult, LlmExecutor } from '../llm/executor';
import { isSafeLlmSessionId } from '../llm/executor/session-manager';
import { createLlmBindingStore } from '../llm/llmBindingStore';
import { createLlmRuntimeResolver } from '../llm/llmRuntimeResolver';
import { createLlmRuntimeStore } from '../llm/llmRuntimeStore';
import type { LlmProvider } from '../llm/llmTypes';
import { applyTurnMemoryExtraction, buildMemoryBlocksForRequest } from '../memory/memoryService';
import { createTurnMemoryLlmHooks } from '../memory/memoryTurnExtraction';
import { appendTranscriptTurn } from '../memory/transcriptStore';
import { composeSystemPrompt, SYSTEM_PROMPT_ORDER } from '../prompt/compose';
import { wrapMemoryInjection } from '../prompt/memoryInjection';
import { buildMetabotIdentityBlock } from '../prompt/metabotIdentity';
import { resolveMetabotPaths } from '../state/paths';
import { getMetabotProfile } from './metabotProfileManager';

export interface BotExecRequest {
  slug: string;
  prompt: string;
  cwd?: string;
  sessionId?: string;
  channel?: string;
  timeoutMs?: number;
  includeMemory?: boolean;
  extractMemory?: boolean;
  model?: string;
}

export interface BotExecResult extends LlmExecutionResult {
  slug: string;
  botName: string;
  sessionId: string;
  runtimeId: string;
  provider: LlmProvider;
  memoryInjected: boolean;
  memoryMirrored: boolean;
  memoryExtracted: boolean;
}

type Executor = Pick<LlmExecutor, 'execute' | 'getSession' | 'listSessions' | 'streamEvents'>;

export interface BotExecDeps {
  systemHomeDir: string;
  llmExecutor?: Executor;
  buildMemoryBlocks?: typeof buildMemoryBlocksForRequest;
  appendTurn?: typeof appendTranscriptTurn;
  extractMemory?: typeof applyTurnMemoryExtraction;
}

export class BotExecError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

function validateRequest(input: BotExecRequest): void {
  if (typeof input.slug !== 'string' || !input.slug.trim()) {
    throw new BotExecError('missing_slug', 'A local MetaBot slug is required.');
  }
  if (typeof input.prompt !== 'string' || !input.prompt.trim()) {
    throw new BotExecError('missing_prompt', 'A non-empty prompt is required.');
  }
  for (const key of ['cwd', 'sessionId', 'channel', 'model'] as const) {
    const value = input[key];
    if (value !== undefined && (typeof value !== 'string' || !value.trim() || value.includes('\0'))) {
      throw new BotExecError('invalid_bot_exec_request', `${key} must be a non-empty string.`);
    }
  }
  for (const key of ['includeMemory', 'extractMemory'] as const) {
    if (input[key] !== undefined && typeof input[key] !== 'boolean') {
      throw new BotExecError('invalid_bot_exec_request', `${key} must be a boolean.`);
    }
  }
  if (input.timeoutMs !== undefined && (!Number.isSafeInteger(input.timeoutMs) || input.timeoutMs <= 0)) {
    throw new BotExecError('invalid_timeout_ms', 'timeoutMs must be a positive integer.');
  }
}

// Executor records are machine-wide. Resolve either kind of ID against the
// selected Bot before handing a provider its own (sometimes file-based) ID.
async function resolveResume(executor: Executor, id: string, slug: string) {
  const direct = isSafeLlmSessionId(id) ? await executor.getSession(id) : null;
  const session = direct ?? (await executor.listSessions(Number.MAX_SAFE_INTEGER, { metaBotSlug: slug }))
    .find((entry) => entry.metaBotSlug === slug && entry.providerSessionId === id);
  if (!session || session.metaBotSlug !== slug) {
    throw new BotExecError('llm_session_not_found', 'No matching LLM session for this MetaBot.');
  }
  const providerId = session.providerSessionId ?? session.result?.providerSessionId;
  if (!providerId || !session.result) {
    throw new BotExecError('llm_session_not_resumable', 'This session has no resumable provider result.');
  }
  return { session, providerId };
}

// A delegated turn can have side effects. Run it once and consume its own
// terminal result, preserving provider metadata even on failure or timeout.
async function executeTurn(executor: Executor, request: LlmExecutionRequest) {
  const sessionId = await executor.execute(request);
  for await (const event of executor.streamEvents(sessionId)) {
    if (event.type === 'result') return { sessionId, ...event.result };
  }
  const session = await executor.getSession(sessionId);
  if (!session?.result) throw new BotExecError('llm_execute_failed', 'LLM session ended without a result.');
  return { sessionId, ...session.result };
}

export async function runBotExec(input: BotExecRequest, deps: BotExecDeps): Promise<BotExecResult> {
  validateRequest(input);
  const slug = input.slug.trim();
  const profile = await getMetabotProfile(deps.systemHomeDir, slug);
  if (!profile) throw new BotExecError('profile_not_found', `MetaBot profile not found: ${slug}`);
  const paths = resolveMetabotPaths(profile.homeDir);
  const cwd = path.resolve(input.cwd ?? paths.workspaceRoot);
  if (!(await stat(cwd).catch(() => null))?.isDirectory()) {
    throw new BotExecError('invalid_cwd', `Working directory does not exist or is not a directory: ${cwd}`);
  }

  const executor = deps.llmExecutor;
  if (!executor) throw new BotExecError('llm_runtime_unavailable', 'LLM executor is not configured.');
  const resume = input.sessionId ? await resolveResume(executor, input.sessionId.trim(), slug) : undefined;
  const resolver = createLlmRuntimeResolver({
    runtimeStore: createLlmRuntimeStore(paths),
    bindingStore: createLlmBindingStore(paths),
    getPreferredRuntimeId: async () => null,
  });
  const { runtime, bindingId } = await resolver.resolveRuntime({
    metaBotSlug: slug,
    requireBinding: true,
    explicitRuntimeId: resume?.session.runtimeId,
  });
  if (!bindingId || !runtime) {
    throw new BotExecError('llm_runtime_unavailable', `No usable bound LLM runtime for MetaBot ${slug}.`);
  }
  if (resume && resume.session.provider !== runtime.provider) {
    throw new BotExecError('llm_session_not_resumable', 'The original provider is no longer available on this runtime.');
  }
  const channel = input.channel?.trim() ?? 'bot-exec';
  let useMemory = input.includeMemory !== false;
  let memory = '';
  if (useMemory) {
    const build = deps.buildMemoryBlocks ?? buildMemoryBlocksForRequest;
    const blocks = await build(paths, { channel, userText: input.prompt }).catch(() => null);
    if (blocks?.policy.memoryEnabled === false) useMemory = false;
    if (useMemory && blocks?.xml.trim()) memory = wrapMemoryInjection(`<memory>\n${blocks.xml}\n</memory>`);
  }
  const botName = profile.name || slug;
  const systemPrompt = composeSystemPrompt([
    {
      name: 'scenario',
      order: SYSTEM_PROMPT_ORDER.scenario,
      text: `You are a local MetaBot. When using MetaBot commands that accept an actor, use --from ${slug}.`,
    },
    {
      name: 'identity',
      order: SYSTEM_PROMPT_ORDER.identity,
      text: buildMetabotIdentityBlock({ ...profile, name: botName }),
    },
    { name: 'memory', order: SYSTEM_PROMPT_ORDER.memory, text: memory },
  ]);
  const context = {
    runtimeId: runtime.id,
    runtime,
    metaBotSlug: slug,
    cwd,
    env: { METABOT_HOME: profile.homeDir, PWD: cwd },
    outputMode: 'final' as const,
  };
  const deadline = input.timeoutMs ? Date.now() + input.timeoutMs : undefined;
  const turn = await executeTurn(executor, {
    ...context,
    prompt: input.prompt,
    systemPrompt,
    resumeSessionId: resume?.providerId,
    resumeSource: resume ? { providerStateHome: resume.session.providerStateHome } : undefined,
    timeout: input.timeoutMs,
    model: input.model?.trim(),
  });
  const result: BotExecResult = {
    ...turn,
    slug,
    botName,
    runtimeId: runtime.id,
    provider: runtime.provider,
    memoryInjected: Boolean(memory),
    memoryMirrored: false,
    memoryExtracted: false,
  };
  if (turn.status !== 'completed') return result;
  await resolver.markBindingUsed(bindingId).catch(() => undefined);
  // The transcript store rejects empty turns. Avoid leaving a lone user
  // message when a backend completed without an assistant response.
  if (!useMemory || !turn.output.trim()) return result;

  const source = { sessionId: turn.sessionId, channel };
  const append = deps.appendTurn ?? appendTranscriptTurn;
  try {
    await append(paths, { ...source, role: 'user', text: input.prompt, ts: Date.now() });
    await append(paths, { ...source, role: 'assistant', text: turn.output, ts: Date.now() });
    result.memoryMirrored = true;
  } catch {
    // Extraction can still succeed if the transcript store is unavailable.
  }
  if (input.extractMemory !== false) {
    const extract = deps.extractMemory ?? applyTurnMemoryExtraction;
    try {
      await extract(paths, {
        ...source,
        userText: input.prompt,
        assistantText: turn.output,
        ...createTurnMemoryLlmHooks(async (systemPrompt, prompt) => {
          // Judge in a fresh session on the same binding, outside the conversation.
          const timeout = deadline ? Math.min(20_000, deadline - Date.now()) : 20_000;
          if (timeout <= 0) return null;
          const review = await executeTurn(executor, { ...context, systemPrompt, prompt, timeout, maxTurns: 1 });
          return review.status === 'completed' ? review.output : null;
        }),
      });
      result.memoryExtracted = true;
    } catch {
      // Memory bookkeeping never changes the outcome of the delegated work.
    }
  }
  return result;
}
