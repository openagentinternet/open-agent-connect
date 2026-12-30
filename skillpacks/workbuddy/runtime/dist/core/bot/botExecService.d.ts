import type { LlmExecutionResult, LlmExecutor } from '../llm/executor';
import type { LlmProvider } from '../llm/llmTypes';
import { applyTurnMemoryExtraction, buildMemoryBlocksForRequest } from '../memory/memoryService';
import { appendTranscriptTurn } from '../memory/transcriptStore';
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
export declare class BotExecError extends Error {
    readonly code: string;
    constructor(code: string, message: string);
}
export declare function runBotExec(input: BotExecRequest, deps: BotExecDeps): Promise<BotExecResult>;
export {};
