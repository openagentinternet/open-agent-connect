"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BotExecError = void 0;
exports.runBotExec = runBotExec;
const promises_1 = require("node:fs/promises");
const node_path_1 = __importDefault(require("node:path"));
const session_manager_1 = require("../llm/executor/session-manager");
const llmBindingStore_1 = require("../llm/llmBindingStore");
const llmRuntimeResolver_1 = require("../llm/llmRuntimeResolver");
const llmRuntimeStore_1 = require("../llm/llmRuntimeStore");
const memoryService_1 = require("../memory/memoryService");
const memoryTurnExtraction_1 = require("../memory/memoryTurnExtraction");
const transcriptStore_1 = require("../memory/transcriptStore");
const compose_1 = require("../prompt/compose");
const memoryInjection_1 = require("../prompt/memoryInjection");
const metabotIdentity_1 = require("../prompt/metabotIdentity");
const paths_1 = require("../state/paths");
const metabotProfileManager_1 = require("./metabotProfileManager");
class BotExecError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}
exports.BotExecError = BotExecError;
function validateRequest(input) {
    if (typeof input.slug !== 'string' || !input.slug.trim()) {
        throw new BotExecError('missing_slug', 'A local MetaBot slug is required.');
    }
    if (typeof input.prompt !== 'string' || !input.prompt.trim()) {
        throw new BotExecError('missing_prompt', 'A non-empty prompt is required.');
    }
    for (const key of ['cwd', 'sessionId', 'channel', 'model']) {
        const value = input[key];
        if (value !== undefined && (typeof value !== 'string' || !value.trim() || value.includes('\0'))) {
            throw new BotExecError('invalid_bot_exec_request', `${key} must be a non-empty string.`);
        }
    }
    for (const key of ['includeMemory', 'extractMemory']) {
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
async function resolveResume(executor, id, slug) {
    const direct = (0, session_manager_1.isSafeLlmSessionId)(id) ? await executor.getSession(id) : null;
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
async function executeTurn(executor, request) {
    const sessionId = await executor.execute(request);
    for await (const event of executor.streamEvents(sessionId)) {
        if (event.type === 'result')
            return { sessionId, ...event.result };
    }
    const session = await executor.getSession(sessionId);
    if (!session?.result)
        throw new BotExecError('llm_execute_failed', 'LLM session ended without a result.');
    return { sessionId, ...session.result };
}
async function runBotExec(input, deps) {
    validateRequest(input);
    const slug = input.slug.trim();
    const profile = await (0, metabotProfileManager_1.getMetabotProfile)(deps.systemHomeDir, slug);
    if (!profile)
        throw new BotExecError('profile_not_found', `MetaBot profile not found: ${slug}`);
    const paths = (0, paths_1.resolveMetabotPaths)(profile.homeDir);
    const cwd = node_path_1.default.resolve(input.cwd ?? paths.workspaceRoot);
    if (!(await (0, promises_1.stat)(cwd).catch(() => null))?.isDirectory()) {
        throw new BotExecError('invalid_cwd', `Working directory does not exist or is not a directory: ${cwd}`);
    }
    const executor = deps.llmExecutor;
    if (!executor)
        throw new BotExecError('llm_runtime_unavailable', 'LLM executor is not configured.');
    const resume = input.sessionId ? await resolveResume(executor, input.sessionId.trim(), slug) : undefined;
    const resolver = (0, llmRuntimeResolver_1.createLlmRuntimeResolver)({
        runtimeStore: (0, llmRuntimeStore_1.createLlmRuntimeStore)(paths),
        bindingStore: (0, llmBindingStore_1.createLlmBindingStore)(paths),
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
        const build = deps.buildMemoryBlocks ?? memoryService_1.buildMemoryBlocksForRequest;
        const blocks = await build(paths, { channel, userText: input.prompt }).catch(() => null);
        if (blocks?.policy.memoryEnabled === false)
            useMemory = false;
        if (useMemory && blocks?.xml.trim())
            memory = (0, memoryInjection_1.wrapMemoryInjection)(`<memory>\n${blocks.xml}\n</memory>`);
    }
    const botName = profile.name || slug;
    const systemPrompt = (0, compose_1.composeSystemPrompt)([
        {
            name: 'scenario',
            order: compose_1.SYSTEM_PROMPT_ORDER.scenario,
            text: `You are a local MetaBot. When using MetaBot commands that accept an actor, use --from ${slug}.`,
        },
        {
            name: 'identity',
            order: compose_1.SYSTEM_PROMPT_ORDER.identity,
            text: (0, metabotIdentity_1.buildMetabotIdentityBlock)({ ...profile, name: botName }),
        },
        { name: 'memory', order: compose_1.SYSTEM_PROMPT_ORDER.memory, text: memory },
    ]);
    const context = {
        runtimeId: runtime.id,
        runtime,
        metaBotSlug: slug,
        cwd,
        env: { METABOT_HOME: profile.homeDir, PWD: cwd },
        outputMode: 'final',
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
    const result = {
        ...turn,
        slug,
        botName,
        runtimeId: runtime.id,
        provider: runtime.provider,
        memoryInjected: Boolean(memory),
        memoryMirrored: false,
        memoryExtracted: false,
    };
    if (turn.status !== 'completed')
        return result;
    await resolver.markBindingUsed(bindingId).catch(() => undefined);
    // The transcript store rejects empty turns. Avoid leaving a lone user
    // message when a backend completed without an assistant response.
    if (!useMemory || !turn.output.trim())
        return result;
    const source = { sessionId: turn.sessionId, channel };
    const append = deps.appendTurn ?? transcriptStore_1.appendTranscriptTurn;
    try {
        await append(paths, { ...source, role: 'user', text: input.prompt, ts: Date.now() });
        await append(paths, { ...source, role: 'assistant', text: turn.output, ts: Date.now() });
        result.memoryMirrored = true;
    }
    catch {
        // Extraction can still succeed if the transcript store is unavailable.
    }
    if (input.extractMemory !== false) {
        const extract = deps.extractMemory ?? memoryService_1.applyTurnMemoryExtraction;
        try {
            await extract(paths, {
                ...source,
                userText: input.prompt,
                assistantText: turn.output,
                ...(0, memoryTurnExtraction_1.createTurnMemoryLlmHooks)(async (systemPrompt, prompt) => {
                    // Judge in a fresh session on the same binding, outside the conversation.
                    const timeout = deadline ? Math.min(20_000, deadline - Date.now()) : 20_000;
                    if (timeout <= 0)
                        return null;
                    const review = await executeTurn(executor, { ...context, systemPrompt, prompt, timeout, maxTurns: 1 });
                    return review.status === 'completed' ? review.output : null;
                }),
            });
            result.memoryExtracted = true;
        }
        catch {
            // Memory bookkeeping never changes the outcome of the delegated work.
        }
    }
    return result;
}
