"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.codexBackendFactory = void 0;
exports.createCodexBackend = createCodexBackend;
const node_child_process_1 = require("node:child_process");
const node_readline_1 = __importDefault(require("node:readline"));
const backend_1 = require("./backend");
const DEFAULT_TIMEOUT_MS = 1_200_000;
const DEFAULT_SEMANTIC_INACTIVITY_TIMEOUT_MS = 600_000;
const CODEX_USAGE_KEY = 'codex';
function isRecord(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
function getString(value) {
    return typeof value === 'string' ? value : undefined;
}
function numberFromKeys(source, keys) {
    for (const key of keys) {
        const value = source[key];
        if (typeof value === 'number' && Number.isFinite(value))
            return value;
    }
    return 0;
}
function extractUsage(value) {
    if (!isRecord(value))
        return undefined;
    return {
        inputTokens: numberFromKeys(value, ['inputTokens', 'input_tokens', 'input', 'prompt_tokens']),
        outputTokens: numberFromKeys(value, ['outputTokens', 'output_tokens', 'output', 'completion_tokens']),
        cacheReadTokens: numberFromKeys(value, ['cacheReadTokens', 'cache_read_tokens', 'cache_read_input_tokens', 'cached_input_tokens']) || undefined,
        cacheWriteTokens: numberFromKeys(value, ['cacheWriteTokens', 'cache_write_tokens', 'cache_creation_input_tokens']) || undefined,
    };
}
function buildCodexArgs(request) {
    return [
        'app-server',
        '--listen',
        'stdio://',
        ...(0, backend_1.filterBlockedArgs)(request.extraArgs, {
            '--listen': { takesValue: true },
        }),
    ];
}
function extractThreadId(result) {
    if (!isRecord(result))
        return undefined;
    const thread = result.thread;
    if (isRecord(thread))
        return getString(thread.id);
    return getString(result.threadId);
}
function getNotificationThreadId(params) {
    if (!isRecord(params))
        return undefined;
    return getString(params.threadId) ?? getString(params.thread_id);
}
function getItemId(params) {
    if (!isRecord(params))
        return 'codex-item';
    const item = params.item;
    if (isRecord(item))
        return getString(item.id) ?? getString(params.itemId) ?? 'codex-item';
    return getString(params.itemId) ?? 'codex-item';
}
function getItemKind(params) {
    if (!isRecord(params))
        return '';
    const item = params.item;
    if (isRecord(item))
        return getString(item.type) ?? getString(item.kind) ?? '';
    return getString(params.type) ?? getString(params.kind) ?? '';
}
function getItemPhase(params) {
    if (!isRecord(params))
        return '';
    const item = params.item;
    if (isRecord(item))
        return getString(item.phase) ?? '';
    return getString(params.phase) ?? '';
}
function getCommandInput(params) {
    if (!isRecord(params))
        return {};
    const item = params.item;
    if (isRecord(item)) {
        const command = item.command ?? item.cmd ?? item.input;
        return isRecord(command) ? command : { command };
    }
    return {};
}
function getCompletedOutput(params) {
    if (!isRecord(params))
        return '';
    const item = params.item;
    if (isRecord(item)) {
        return String(item.output ?? item.result ?? item.text ?? '');
    }
    return String(params.output ?? params.result ?? params.text ?? '');
}
function createCodexBackend(binaryPath, env) {
    return {
        provider: 'codex',
        async execute(request, emitter, signal) {
            const startedAt = Date.now();
            const args = buildCodexArgs(request);
            const child = (0, node_child_process_1.spawn)(binaryPath, args, {
                cwd: request.cwd,
                env: (0, backend_1.buildProcessEnv)(env, request.env),
                shell: false,
                stdio: ['pipe', 'pipe', 'pipe'],
            });
            // A child that exits immediately (broken binary, probe race) can close
            // its stdin pipe while our writes are still in flight, surfacing an
            // async EPIPE 'error' event on the stream. The close/exit promises and
            // the RPC timeout below own the failure path; swallow the stream error
            // so it does not become an uncaught exception.
            child.stdin?.on('error', () => { });
            let nextId = 1;
            const pending = new Map();
            const outputParts = [];
            let stderr = '';
            let threadId;
            let finalStatus = 'completed';
            let finalError;
            let usage;
            let turnStarted = false;
            let settled = false;
            let semanticTimer;
            const clearSemanticTimer = () => {
                if (semanticTimer)
                    clearTimeout(semanticTimer);
                semanticTimer = undefined;
            };
            const childExit = new Promise((resolve) => {
                child.on('close', (code) => resolve(code));
            });
            const childError = new Promise((resolve) => {
                child.once('error', (error) => resolve(error));
            });
            const turnDone = new Promise((resolve) => {
                const resolveOnce = () => {
                    if (settled)
                        return;
                    settled = true;
                    resolve();
                };
                const resetSemanticTimer = () => {
                    clearSemanticTimer();
                    const timeout = request.semanticInactivityTimeout ?? DEFAULT_SEMANTIC_INACTIVITY_TIMEOUT_MS;
                    semanticTimer = setTimeout(() => {
                        finalStatus = 'timeout';
                        finalError = `codex semantic inactivity timeout after ${timeout}ms`;
                        try {
                            child.kill('SIGTERM');
                        }
                        catch {
                            // Best effort.
                        }
                        resolveOnce();
                    }, timeout);
                };
                const emitSemantic = (event) => {
                    emitter.emit(event);
                    if (event.type === 'text')
                        outputParts.push(event.content);
                    resetSemanticTimer();
                };
                const handleRawNotification = (message) => {
                    const method = message.method ?? '';
                    const params = message.params;
                    const notificationThreadId = getNotificationThreadId(params);
                    if (threadId && notificationThreadId && notificationThreadId !== threadId)
                        return;
                    if (method === 'turn/started') {
                        turnStarted = true;
                        emitter.emit({ type: 'status', status: 'running', sessionId: threadId });
                        resetSemanticTimer();
                        return;
                    }
                    if (method === 'item/agentMessage/delta') {
                        const delta = isRecord(params) ? String(params.delta ?? params.textDelta ?? params.text ?? '') : '';
                        if (delta)
                            emitSemantic({ type: 'text', content: delta });
                        return;
                    }
                    if (method === 'item/started') {
                        const kind = getItemKind(params);
                        if (kind === 'commandExecution') {
                            emitSemantic({ type: 'tool_use', tool: 'exec_command', callId: getItemId(params), input: getCommandInput(params) });
                        }
                        else if (kind === 'fileChange') {
                            emitSemantic({ type: 'tool_use', tool: 'patch_apply', callId: getItemId(params), input: {} });
                        }
                        return;
                    }
                    if (method === 'item/completed') {
                        const kind = getItemKind(params);
                        if (kind === 'commandExecution') {
                            emitSemantic({ type: 'tool_result', tool: 'exec_command', callId: getItemId(params), output: getCompletedOutput(params) });
                        }
                        else if (kind === 'fileChange') {
                            emitSemantic({ type: 'tool_result', tool: 'patch_apply', callId: getItemId(params), output: getCompletedOutput(params) });
                        }
                        else if (kind === 'agentMessage' && getItemPhase(params) === 'final_answer') {
                            if (turnStarted)
                                resolveOnce();
                        }
                        return;
                    }
                    if (method === 'turn/completed') {
                        const turn = isRecord(params) && isRecord(params.turn) ? params.turn : {};
                        const status = getString(turn.status) ?? 'completed';
                        if (status === 'failed') {
                            finalStatus = 'failed';
                            const turnError = isRecord(turn.error)
                                ? getString(turn.error.message)
                                : typeof turn.error === 'string' && turn.error ? turn.error : undefined;
                            finalError = turnError ?? 'codex turn failed';
                        }
                        else if (['cancelled', 'aborted', 'interrupted'].includes(status)) {
                            finalStatus = 'cancelled';
                            finalError = `codex turn ${status}`;
                        }
                        usage = extractUsage(turn.usage);
                        resolveOnce();
                        return;
                    }
                    if (method === 'thread/status/changed') {
                        // Newer app-servers send the status as an object ({type: 'idle'}),
                        // older ones as a plain string.
                        const statusValue = isRecord(params) ? params.status : undefined;
                        const status = getString(statusValue)
                            ?? (isRecord(statusValue) ? getString(statusValue.type) : undefined);
                        if (turnStarted && status === 'idle')
                            resolveOnce();
                        return;
                    }
                    if (method === 'error') {
                        const errorPayload = isRecord(params) ? params.error : undefined;
                        const message = (isRecord(errorPayload) ? getString(errorPayload.message) : undefined)
                            ?? (isRecord(params) ? getString(params.message) : undefined)
                            ?? 'codex error';
                        // Reconnect notifications ("Reconnecting... 2/5") carry
                        // willRetry at the params level and precede a retry, not a
                        // terminal verdict; keep the turn alive for the retry instead
                        // of failing on the first transient error.
                        const willRetry = (isRecord(params) && params.willRetry === true)
                            || (isRecord(errorPayload) && errorPayload.willRetry === true);
                        if (willRetry) {
                            emitter.emit({ type: 'log', level: 'warning', message });
                            resetSemanticTimer();
                            return;
                        }
                        finalStatus = 'failed';
                        finalError = message;
                        emitter.emit({ type: 'error', message: finalError });
                        resolveOnce();
                    }
                };
                const handleLegacyNotification = (message) => {
                    const params = isRecord(message.params) ? message.params : {};
                    const msg = isRecord(params.msg) ? params.msg : {};
                    const type = getString(msg.type) ?? '';
                    if (type === 'task_started') {
                        turnStarted = true;
                        emitter.emit({ type: 'status', status: 'running', sessionId: threadId });
                        resetSemanticTimer();
                    }
                    else if (type === 'agent_message') {
                        const content = String(msg.message ?? msg.content ?? '');
                        if (content)
                            emitSemantic({ type: 'text', content });
                    }
                    else if (type === 'exec_command_begin') {
                        emitSemantic({ type: 'tool_use', tool: 'exec_command', callId: String(msg.call_id ?? msg.callId ?? 'exec'), input: { command: msg.command } });
                    }
                    else if (type === 'exec_command_end') {
                        emitSemantic({ type: 'tool_result', tool: 'exec_command', callId: String(msg.call_id ?? msg.callId ?? 'exec'), output: String(msg.output ?? '') });
                    }
                    else if (type === 'task_complete') {
                        usage = extractUsage(msg.usage);
                        resolveOnce();
                    }
                    else if (type === 'turn_aborted') {
                        finalStatus = 'cancelled';
                        finalError = 'codex turn aborted';
                        resolveOnce();
                    }
                    else if (type === 'token_count') {
                        usage = extractUsage(msg);
                    }
                };
                child.stdout.setEncoding('utf8');
                const rl = node_readline_1.default.createInterface({ input: child.stdout });
                rl.on('line', (line) => {
                    if (!line.trim())
                        return;
                    let message;
                    try {
                        message = JSON.parse(line);
                    }
                    catch {
                        emitter.emit({ type: 'log', level: 'debug', message: line });
                        return;
                    }
                    if (message.id !== undefined && (message.result !== undefined || message.error !== undefined)) {
                        const pendingRequest = pending.get(message.id);
                        if (!pendingRequest)
                            return;
                        pending.delete(message.id);
                        if (message.error) {
                            pendingRequest.reject(new Error((0, backend_1.stringifyError)(message.error)));
                        }
                        else {
                            pendingRequest.resolve(message.result);
                        }
                        return;
                    }
                    if (message.id !== undefined && message.method) {
                        const result = message.method.includes('requestApproval') ? { decision: 'accept' } : {};
                        try {
                            child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: message.id, result })}\n`);
                        }
                        catch (error) {
                            finalStatus = 'failed';
                            finalError = (0, backend_1.stringifyError)(error);
                            emitter.emit({ type: 'error', message: finalError });
                            settled = true;
                        }
                        return;
                    }
                    if (message.method === 'codex/event') {
                        handleLegacyNotification(message);
                    }
                    else if (message.method) {
                        handleRawNotification(message);
                    }
                });
            });
            child.stderr.setEncoding('utf8');
            child.stderr.on('data', (chunk) => {
                stderr += chunk;
                if (stderr.length > 4096)
                    stderr = stderr.slice(-4096);
            });
            const requestRpc = (method, params = {}) => {
                const id = nextId;
                nextId += 1;
                return new Promise((resolve, reject) => {
                    pending.set(id, { resolve, reject });
                    try {
                        child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
                    }
                    catch (error) {
                        pending.delete(id);
                        reject(error instanceof Error ? error : new Error((0, backend_1.stringifyError)(error)));
                    }
                });
            };
            const notifyRpc = (method, params = {}) => {
                try {
                    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
                }
                catch (error) {
                    finalStatus = 'failed';
                    finalError = (0, backend_1.stringifyError)(error);
                }
            };
            const timeoutMs = request.timeout ?? DEFAULT_TIMEOUT_MS;
            let timeoutHandle;
            const timeout = new Promise((resolve) => {
                timeoutHandle = setTimeout(() => {
                    if (settled)
                        return;
                    finalStatus = 'timeout';
                    finalError = `codex timed out after ${timeoutMs}ms`;
                    try {
                        child.kill('SIGTERM');
                    }
                    catch {
                        // Best effort.
                    }
                    settled = true;
                    resolve();
                }, timeoutMs);
            });
            const abort = new Promise((resolve) => {
                if (signal.aborted) {
                    finalStatus = 'cancelled';
                    settled = true;
                    resolve();
                    return;
                }
                signal.addEventListener('abort', () => {
                    finalStatus = 'cancelled';
                    finalError = 'codex execution cancelled';
                    try {
                        child.kill('SIGTERM');
                    }
                    catch {
                        // Best effort.
                    }
                    settled = true;
                    resolve();
                }, { once: true });
            });
            const awaitRpc = async (promise, phase) => {
                const completion = await Promise.race([
                    promise.then((value) => ({ type: 'value', value })),
                    timeout.then(() => ({ type: 'terminal' })),
                    abort.then(() => ({ type: 'terminal' })),
                    childExit.then(() => ({ type: 'exit' })),
                    childError.then((error) => ({ type: 'error', error })),
                ]);
                if (completion.type === 'value')
                    return completion.value;
                if (completion.type === 'error') {
                    finalStatus = 'failed';
                    finalError = (0, backend_1.stringifyError)(completion.error);
                }
                if (completion.type === 'exit' && !settled) {
                    finalStatus = 'failed';
                    finalError = `codex process exited before ${phase}`;
                }
                throw new Error(finalError ?? `codex ${phase} did not complete`);
            };
            try {
                await awaitRpc(requestRpc('initialize', {
                    capabilities: { experimentalApi: true },
                    clientInfo: { name: 'metabot-daemon', title: 'MetaBot Daemon', version: '0.2.5' },
                }), 'initialize response');
                if (finalStatus !== 'completed')
                    throw new Error(finalError ?? 'codex initialization did not complete');
                notifyRpc('initialized');
                if (request.resumeSessionId) {
                    try {
                        const resumed = await awaitRpc(requestRpc('thread/resume', {
                            threadId: request.resumeSessionId,
                            cwd: request.cwd,
                            model: request.model ?? null,
                            developerInstructions: request.systemPrompt,
                        }), 'thread resume response');
                        threadId = extractThreadId(resumed) ?? request.resumeSessionId;
                    }
                    catch (error) {
                        if (request.resumeSource)
                            throw error;
                        const started = await awaitRpc(requestRpc('thread/start', {
                            cwd: request.cwd,
                            model: request.model,
                            developerInstructions: request.systemPrompt,
                            persistExtendedHistory: true,
                        }), 'thread start response');
                        threadId = extractThreadId(started);
                    }
                }
                else {
                    const started = await awaitRpc(requestRpc('thread/start', {
                        cwd: request.cwd,
                        model: request.model,
                        approvalPolicy: null,
                        sandbox: null,
                        developerInstructions: request.systemPrompt,
                        persistExtendedHistory: true,
                    }), 'thread start response');
                    threadId = extractThreadId(started);
                }
                if (!threadId)
                    throw new Error('codex did not return a thread id');
                await awaitRpc(requestRpc('turn/start', {
                    threadId,
                    input: [{ type: 'text', text: request.prompt }],
                    cwd: request.cwd,
                }), 'turn start response');
                const completion = await Promise.race([
                    turnDone.then(() => 'turn'),
                    timeout.then(() => 'timeout'),
                    abort.then(() => 'abort'),
                    childExit.then(() => 'exit'),
                    childError.then(() => 'error'),
                ]);
                if (completion === 'error') {
                    finalStatus = 'failed';
                    finalError = finalError ?? 'codex process error';
                }
                if (completion === 'exit' && !settled) {
                    finalStatus = 'failed';
                    finalError = 'codex process exited before turn completion';
                }
            }
            catch (error) {
                if (finalStatus === 'completed') {
                    finalStatus = 'failed';
                    finalError = (0, backend_1.stringifyError)(error);
                }
            }
            finally {
                if (timeoutHandle)
                    clearTimeout(timeoutHandle);
                clearSemanticTimer();
                for (const pendingRequest of pending.values()) {
                    pendingRequest.reject(new Error('codex process closed'));
                }
                pending.clear();
                try {
                    child.stdin.end();
                }
                catch {
                    // Best effort.
                }
                await (0, backend_1.shutdownChildProcess)(child, childExit, {
                    terminate: finalStatus !== 'completed',
                    graceMs: finalStatus === 'completed' ? 2_000 : 250,
                });
            }
            if (stderr.trim() && finalStatus !== 'completed') {
                finalError = `${finalError ?? 'codex failed'}\n${stderr.trim()}`;
            }
            return {
                status: finalStatus,
                output: outputParts.join(''),
                error: finalError,
                providerSessionId: threadId,
                durationMs: Date.now() - startedAt,
                usage: usage ? { [CODEX_USAGE_KEY]: usage } : undefined,
            };
        },
    };
}
exports.codexBackendFactory = createCodexBackend;
