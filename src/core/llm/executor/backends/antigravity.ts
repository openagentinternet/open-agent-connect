import type { LlmExecutionRequest, LlmExecutionResult, LlmEventEmitter, LlmTokenUsage } from '../types';
import { filterBlockedArgs, type LlmBackend, type LlmBackendFactory } from './backend';
import { extractUsage, getString, isRecord, resolveJsonProcessError, runJsonLineProcess, stringifyContent } from './jsonProcess';

function buildAntigravityArgs(request: LlmExecutionRequest): string[] {
  const message = request.systemPrompt ? `${request.systemPrompt}\n\n${request.prompt}` : request.prompt;
  const args = ['-p', message, '--output-format', 'stream-json', '--dangerously-skip-permissions'];
  if (request.model) args.push('--model', request.model);
  if (request.resumeSessionId) args.push('--conversation', request.resumeSessionId);
  args.push(...filterBlockedArgs(request.extraArgs, {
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

function resolveSessionId(source: Record<string, unknown>, fallback?: string): string | undefined {
  return (
    getString(source.conversation_id)
    ?? getString(source.conversationId)
    ?? getString(source.session_id)
    ?? getString(source.sessionId)
    ?? fallback
  );
}

function recordUsage(usage: Record<string, LlmTokenUsage>, modelHint: string | undefined, value: unknown): void {
  if (!isRecord(value)) return;
  const models = isRecord(value.models) ? value.models : undefined;
  if (models) {
    for (const [model, modelUsage] of Object.entries(models)) {
      const normalized = extractUsage(modelUsage);
      if (normalized) usage[model] = normalized;
    }
    return;
  }
  const normalized = extractUsage(value);
  if (normalized) {
    usage[modelHint || 'antigravity'] = normalized;
  }
}

export function createAntigravityBackend(binaryPath: string, env?: Record<string, string>): LlmBackend {
  return {
    provider: 'antigravity',
    async execute(request: LlmExecutionRequest, emitter: LlmEventEmitter, signal: AbortSignal): Promise<LlmExecutionResult> {
      const args = buildAntigravityArgs(request);
      let output = '';
      let sessionId: string | undefined = request.resumeSessionId;
      let protocolStatus: LlmExecutionResult['status'] = 'completed';
      let protocolError: string | undefined;
      const usage: Record<string, LlmTokenUsage> = {};

      const emitSessionIfChanged = (candidate: string | undefined): void => {
        if (!candidate || candidate === sessionId) return;
        sessionId = candidate;
        emitter.emit({ type: 'status', status: 'running', sessionId });
      };

      const processResult = await runJsonLineProcess({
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
          const kind = getString(message.type) ?? getString(message.event) ?? '';

          if (kind === 'init') {
            sessionId = resolveSessionId(message, sessionId);
            emitter.emit({ type: 'status', status: 'running', sessionId });
            return;
          }

          if (kind === 'step_update') {
            const payload = isRecord(message.step_update) ? message.step_update : message;
            emitSessionIfChanged(resolveSessionId(payload) ?? resolveSessionId(message));

            const deltaText = stringifyContent(payload.delta ?? payload.text ?? payload.content);
            if (deltaText && payload.role !== 'user') {
              output += deltaText;
              emitter.emit({ type: 'text', content: deltaText });
            }

            if (isRecord(payload.tool_use)) {
              const toolUse = payload.tool_use;
              const rawInput = toolUse.parameters ?? toolUse.input ?? toolUse.args;
              emitter.emit({
                type: 'tool_use',
                tool: String(toolUse.tool_name ?? toolUse.name ?? toolUse.tool ?? 'tool'),
                callId: String(toolUse.tool_id ?? toolUse.id ?? toolUse.callId ?? 'tool'),
                input: isRecord(rawInput) ? rawInput : {},
              });
            }

            if (isRecord(payload.tool_result)) {
              const toolResult = payload.tool_result;
              emitter.emit({
                type: 'tool_result',
                tool: String(toolResult.tool_name ?? toolResult.name ?? toolResult.tool ?? 'tool'),
                callId: String(toolResult.tool_id ?? toolResult.tool_use_id ?? toolResult.id ?? toolResult.callId ?? 'tool'),
                output: stringifyContent(toolResult.output ?? toolResult.result ?? toolResult.content),
              });
            }
            return;
          }

          if (kind === 'message') {
            if (message.role && message.role !== 'assistant') return;
            const text = stringifyContent(message.content ?? message.text ?? message.delta);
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
              input: isRecord(rawInput) ? rawInput : {},
            });
            return;
          }

          if (kind === 'tool_result') {
            emitter.emit({
              type: 'tool_result',
              tool: String(message.tool_name ?? message.name ?? message.tool ?? 'tool'),
              callId: String(message.tool_id ?? message.tool_use_id ?? message.id ?? message.callId ?? 'tool'),
              output: stringifyContent(message.output ?? message.result ?? message.content),
            });
            return;
          }

          if (kind === 'error') {
            const errObj = isRecord(message.error) ? message.error : undefined;
            protocolError = String(errObj?.message ?? message.message ?? message.error ?? 'antigravity error');
            emitter.emit({ type: 'error', message: protocolError });
            return;
          }

          if (kind === 'result') {
            emitSessionIfChanged(resolveSessionId(message));
            const rawStatus = (getString(message.status) ?? '').toLowerCase();
            if (rawStatus === 'error' || rawStatus === 'failed') {
              const error = isRecord(message.error) ? message.error : {};
              protocolStatus = 'failed';
              protocolError = String(error.message ?? message.message ?? message.error ?? protocolError ?? 'antigravity result failed');
            }
            if (!output) {
              const finalText = stringifyContent(message.output ?? message.result ?? message.text);
              if (finalText) {
                output = finalText;
                emitter.emit({ type: 'text', content: finalText });
              }
            }
            const modelHint = getString(message.model) ?? request.model;
            if (isRecord(message.stats)) recordUsage(usage, modelHint, message.stats);
            if (isRecord(message.usage)) recordUsage(usage, modelHint, message.usage);
            if (isRecord(message.metrics) && isRecord(message.metrics.usage)) {
              recordUsage(usage, modelHint, message.metrics.usage);
            }
          }
        },
      });

      const status = processResult.status === 'completed' ? protocolStatus : processResult.status;
      return {
        status,
        output,
        error: resolveJsonProcessError(processResult, protocolStatus, protocolError),
        providerSessionId: sessionId,
        durationMs: processResult.durationMs,
        usage: Object.keys(usage).length ? usage : undefined,
      };
    },
  };
}

export const antigravityBackendFactory: LlmBackendFactory = createAntigravityBackend;
