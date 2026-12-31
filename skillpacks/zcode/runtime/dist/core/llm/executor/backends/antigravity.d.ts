import { type LlmBackend, type LlmBackendFactory } from './backend';
export declare function createAntigravityBackend(binaryPath: string, env?: Record<string, string>): LlmBackend;
export declare const antigravityBackendFactory: LlmBackendFactory;
