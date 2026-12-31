import { getRuntimePlatforms, type PlatformExecutorKind } from '../../../platform/platformRegistry';
import { antigravityBackendFactory } from './antigravity';
import { claudeBackendFactory } from './claude';
import { codexBackendFactory } from './codex';
import { codeBuddyBackendFactory } from './codebuddy';
import { copilotBackendFactory } from './copilot';
import { cursorBackendFactory } from './cursor';
import { geminiBackendFactory } from './gemini';
import { hermesBackendFactory } from './hermes';
import { kimiBackendFactory } from './kimi';
import { kiroBackendFactory } from './kiro';
import { openClawBackendFactory } from './openclaw';
import { opencodeBackendFactory } from './opencode';
import { piBackendFactory } from './pi';
import { zcodeBackendFactory } from './zcode';
import type { LlmBackendFactory } from './backend';

const FACTORY_BY_EXECUTOR_KIND: Record<PlatformExecutorKind, LlmBackendFactory> = {
  'claude-stream-json': claudeBackendFactory,
  'codex-app-server': codexBackendFactory,
  'copilot-json': copilotBackendFactory,
  'openclaw-json': openClawBackendFactory,
  'acp-opencode': opencodeBackendFactory,
  'acp-hermes': hermesBackendFactory,
  'gemini-stream-json': geminiBackendFactory,
  'pi-json': piBackendFactory,
  'cursor-stream-json': cursorBackendFactory,
  'acp-kimi': kimiBackendFactory,
  'acp-kiro': kiroBackendFactory,
  'codebuddy-stream-json': codeBuddyBackendFactory,
  'zcode-json': zcodeBackendFactory,
  'antigravity-stream-json': antigravityBackendFactory,
};

export function createRegistryBackendFactories(): Record<string, LlmBackendFactory> {
  return Object.fromEntries(
    getRuntimePlatforms().map((platform) => [
      platform.id,
      FACTORY_BY_EXECUTOR_KIND[platform.executor.kind],
    ]),
  );
}
