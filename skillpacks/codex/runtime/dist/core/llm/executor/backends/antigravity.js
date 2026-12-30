"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.antigravityBackendFactory = void 0;
exports.createAntigravityBackend = createAntigravityBackend;
const backend_1 = require("./backend");
const jsonProcess_1 = require("./jsonProcess");
function buildAntigravityArgs(request) {
    const message = request.systemPrompt ? `${request.systemPrompt}\n\n${request.prompt}` : request.prompt;
    const args = ['-p', message, '--output-format', 'stream-json', '--dangerously-skip-permissions'];
    if (request.model)
        args.push('--model', request.model);
    if (request.resumeSessionId)
        args.push('--conversation', request.resumeSessionId);
    args.push(...(0, backend_1.filterBlockedArgs)(request.extraArgs, {
        '-p': { takesValue: true },
        '--prompt': { takesValue: true },
        '--print': { takesValue: false },
        '--output-format': { takesValue: true },
        '--dangerously-skip-permissions': { takesValue: false },
        '--model': { takesValue: true },
        '-m': { takesValue: true },
        '--conversation': { takesValue: true },
        '--resume': { takesValue: true },
    }));
    return args;
}
function resolveSessionId(source, fallback) {
    return ((0, jsonProcess_1.getString)(source.conversation_id)
        ?? (0, jsonProcess_1.getString)(source.conversationId)
        ?? (0, jsonProcess_1.getString)(source.session_id)
        ?? (0, jsonProcess_1.getString)(source.sessionId)
        ?? fallback);
}
function recordUsage(usage, modelHint, value) {
    if (!(0, jsonProcess_1.isRecord)(value))
        return;
    const models = (0, jsonProcess_1.isRecord)(value.models) ? value.models : undefined;
    if (models) {
        for (const [model, modelUsage] of Object.entries(models)) {
            const normalized = (0, jsonProcess_1.extractUsage)(modelUsage);
            if (normalized)
                usage[model] = normalized;
        }
        return;
    }
    const normalized = (0, jsonProcess_1.extractUsage)(value);
    if (normalized) {
        usage[modelHint || 'antigravity'] = normalized;
    }
}
function createAntigravityBackend(binaryPath, env) {
    return {
        provider: 'antigravity',
        async execute(request, emitter, signal) {
            const args = buildAntigravityArgs(request);
            let output = '';
            let sessionId = request.resumeSessionId;
            let protocolStatus = 'completed';
            let protocolError;
            const usage = {};
            const emitSessionIfChanged = (candidate) => {
                if (!candidate || candidate === sessionId)
                    return;
                sessionId = candidate;
                emitter.emit({ type: 'status', status: 'running', sessionId });
            };
            const processResult = await (0, jsonProcess_1.runJsonLineProcess)({
                label: 'antigravity',
                binaryPath,
                args,
                cwd: request.cwd,
                env,
                requestEnv: request.env,
                timeoutMs: request.timeout,
                signal,
                emitter,
                jsonStreams: ['stdout'],
                onJson(message) {
                    const kind = (0, jsonProcess_1.getString)(message.type) ?? (0, jsonProcess_1.getString)(message.event) ?? '';
                    if (kind === 'init') {
                        sessionId = resolveSessionId(message, sessionId);
                        emitter.emit({ type: 'status', status: 'running', sessionId });
                        return;
                    }
                    if (kind === 'step_update') {
                        const payload = (0, jsonProcess_1.isRecord)(message.step_update) ? message.step_update : message;
                        emitSessionIfChanged(resolveSessionId(payload) ?? resolveSessionId(message));
                        const deltaText = (0, jsonProcess_1.stringifyContent)(payload.delta ?? payload.text ?? payload.content);
                        if (deltaText && payload.role !== 'user') {
                            output += deltaText;
                            emitter.emit({ type: 'text', content: deltaText });
                        }
                        if ((0, jsonProcess_1.isRecord)(payload.tool_use)) {
                            const toolUse = payload.tool_use;
                            const rawInput = toolUse.parameters ?? toolUse.input ?? toolUse.args;
                            emitter.emit({
                                type: 'tool_use',
                                tool: String(toolUse.tool_name ?? toolUse.name ?? toolUse.tool ?? 'tool'),
                                callId: String(toolUse.tool_id ?? toolUse.id ?? toolUse.callId ?? 'tool'),
                                input: (0, jsonProcess_1.isRecord)(rawInput) ? rawInput : {},
                            });
                        }
                        if ((0, jsonProcess_1.isRecord)(payload.tool_result)) {
                            const toolResult = payload.tool_result;
                            emitter.emit({
                                type: 'tool_result',
                                tool: String(toolResult.tool_name ?? toolResult.name ?? toolResult.tool ?? 'tool'),
                                callId: String(toolResult.tool_id ?? toolResult.tool_use_id ?? toolResult.id ?? toolResult.callId ?? 'tool'),
                                output: (0, jsonProcess_1.stringifyContent)(toolResult.output ?? toolResult.result ?? toolResult.content),
                            });
                        }
                        return;
                    }
                    if (kind === 'message') {
                        if (message.role && message.role !== 'assistant')
                            return;
                        const text = (0, jsonProcess_1.stringifyContent)(message.content ?? message.text ?? message.delta);
                        if (text) {
                            output += text;
                            emitter.emit({ type: 'text', content: text });
                        }
                        return;
                    }
                    if (kind === 'tool_use') {
                        const rawInput = message.parameters ?? message.input ?? message.args;
                        emitter.emit({
                            type: 'tool_use',
                            tool: String(message.tool_name ?? message.name ?? message.tool ?? 'tool'),
                            callId: String(message.tool_id ?? message.id ?? message.callId ?? 'tool'),
                            input: (0, jsonProcess_1.isRecord)(rawInput) ? rawInput : {},
                        });
                        return;
                    }
                    if (kind === 'tool_result') {
                        emitter.emit({
                            type: 'tool_result',
                            tool: String(message.tool_name ?? message.name ?? message.tool ?? 'tool'),
                            callId: String(message.tool_id ?? message.tool_use_id ?? message.id ?? message.callId ?? 'tool'),
                            output: (0, jsonProcess_1.stringifyContent)(message.output ?? message.result ?? message.content),
                        });
                        return;
                    }
                    if (kind === 'error') {
                        const errObj = (0, jsonProcess_1.isRecord)(message.error) ? message.error : undefined;
                        protocolError = String(errObj?.message ?? message.message ?? message.error ?? 'antigravity error');
                        emitter.emit({ type: 'error', message: protocolError });
                        return;
                    }
                    if (kind === 'result') {
                        emitSessionIfChanged(resolveSessionId(message));
                        const rawStatus = ((0, jsonProcess_1.getString)(message.status) ?? '').toLowerCase();
                        if (rawStatus === 'error' || rawStatus === 'failed') {
                            const error = (0, jsonProcess_1.isRecord)(message.error) ? message.error : {};
                            protocolStatus = 'failed';
                            protocolError = String(error.message ?? message.message ?? message.error ?? protocolError ?? 'antigravity result failed');
                        }
                        if (!output) {
                            const finalText = (0, jsonProcess_1.stringifyContent)(message.output ?? message.result ?? message.text);
                            if (finalText) {
                                output = finalText;
                                emitter.emit({ type: 'text', content: finalText });
                            }
                        }
                        const modelHint = (0, jsonProcess_1.getString)(message.model) ?? request.model;
                        if ((0, jsonProcess_1.isRecord)(message.stats))
                            recordUsage(usage, modelHint, message.stats);
                        if ((0, jsonProcess_1.isRecord)(message.usage))
                            recordUsage(usage, modelHint, message.usage);
                        if ((0, jsonProcess_1.isRecord)(message.metrics) && (0, jsonProcess_1.isRecord)(message.metrics.usage)) {
                            recordUsage(usage, modelHint, message.metrics.usage);
                        }
                    }
                },
            });
            const status = processResult.status === 'completed' ? protocolStatus : processResult.status;
            return {
                status,
                output,
                error: (0, jsonProcess_1.resolveJsonProcessError)(processResult, protocolStatus, protocolError),
                providerSessionId: sessionId,
                durationMs: processResult.durationMs,
                usage: Object.keys(usage).length ? usage : undefined,
            };
        },
    };
}
exports.antigravityBackendFactory = createAntigravityBackend;
