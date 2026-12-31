import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import { mkdtempTempRoot } from '../helpers/tempRoots.mjs';

const require = createRequire(import.meta.url);

const {
  LlmExecutor,
  antigravityBackendFactory,
  claudeBackendFactory,
  codexBackendFactory,
  createAntigravityBackend,
  createClaudeBackend,
  createCodexBackend,
  createCopilotBackend,
  createCodeBuddyBackend,
  createCursorBackend,
  createFileSessionManager,
  createGeminiBackend,
  createHermesBackend,
  createKimiBackend,
  createKiroBackend,
  createOpenClawBackend,
  createOpenCodeBackend,
  createPiBackend,
  createZCodeBackend,
  createRegistryBackendFactories,
  injectSkills,
  openClawBackendFactory,
  codeBuddyBackendFactory,
  zcodeBackendFactory,
  resolveProviderSkillRoot,
} = require('../../dist/core/llm/executor/index.js');
const {
  getPlatformDefinition,
  getRuntimePlatforms,
} = require('../../dist/core/platform/platformRegistry.js');

async function createTempDir(prefix = 'metabot-llm-executor-') {
  return mkdtempTempRoot(prefix);
}

async function writeExecutableScript(dir, name, source) {
  const scriptPath = path.join(dir, name);
  await fs.writeFile(scriptPath, source, 'utf8');
  await fs.chmod(scriptPath, 0o755);
  return scriptPath;
}

async function reserveThenCloseLoopbackPort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
  return address.port;
}

async function collectEvents(iterable) {
  const events = [];
  for await (const event of iterable) {
    events.push(event);
  }
  return events;
}

async function assertSameRealpath(actualPath, expectedPath) {
  assert.equal(await fs.realpath(actualPath), await fs.realpath(expectedPath));
}

async function pathExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

function fakeAcpServerSource() {
  return `#!/usr/bin/env node
const fs = require('node:fs');
const readline = require('node:readline');

const recordPath = process.env.FAKE_ACP_RECORD_PATH;
const provider = process.env.FAKE_ACP_PROVIDER || 'hermes';
const toolTitle = process.env.FAKE_ACP_TOOL_TITLE || 'terminal: pwd';
const toolName = process.env.FAKE_ACP_TOOL_NAME || '';
const sessionId = process.env.FAKE_ACP_SESSION_ID || provider + '-session-new';
const record = {
  argv: process.argv.slice(2),
  env: {
    HERMES_YOLO_MODE: process.env.HERMES_YOLO_MODE || '',
    OPENCODE_CLIENT: process.env.OPENCODE_CLIENT || '',
    OPENCODE_ENABLE_QUESTION_TOOL: process.env.OPENCODE_ENABLE_QUESTION_TOOL || '',
    marker: process.env.OAC_TEST_MARKER || ''
  },
  requests: [],
  permissionResponses: [],
  clientResponses: []
};
let pendingPromptId = null;
let activeSessionId = sessionId;

function save() {
  if (recordPath) fs.writeFileSync(recordPath, JSON.stringify(record, null, 2));
}
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
function sendRawLine(line) {
  process.stdout.write(line + '\\n');
}
function hugePayload() {
  return 'x'.repeat(17 * 1024 * 1024);
}
function response(id, result) {
  send({ jsonrpc: '2.0', id, result });
}
function errorResponse(id, message) {
  send({ jsonrpc: '2.0', id, error: { code: -32000, message } });
}
function notify(update) {
  send({ jsonrpc: '2.0', method: 'session/update', params: { sessionId: activeSessionId, update } });
}
function completePrompt(id) {
  if (process.env.FAKE_ACP_STDERR_ONLY_ERROR === '1') {
    process.stderr.write('Error: HTTP 400: provider model unsupported\\n');
    response(id, { stopReason: 'end_turn', usage: { inputTokens: 1, outputTokens: 1 } });
    save();
    process.exit(0);
  }
  if (process.env.FAKE_ACP_OVERSIZED_REQUEST === '1') {
    send({ jsonrpc: '2.0', id: 777, method: 'fs/read_text_file', params: { path: hugePayload() } });
  }
  if (process.env.FAKE_ACP_OVERSIZED_NOTIFICATION === '1') {
    send({ jsonrpc: '2.0', method: 'session/update', params: { sessionId: activeSessionId, update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: hugePayload() } } } });
  }
  if (process.env.FAKE_ACP_OVERSIZED_UNBINDABLE === '1') {
    sendRawLine('{"jsonrpc":"2.0","id":424242,"result":"' + hugePayload() + '"}');
  }
  if (process.env.FAKE_ACP_VENDOR_UPDATE === '1') {
    notify({ sessionUpdate: 'vendor_custom_event' });
  }
  notify({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: provider + ' text ' } });
  notify({ sessionUpdate: 'agent_thought_chunk', content: { type: 'text', text: provider + ' thinking' } });
  notify({ sessionUpdate: 'tool_call', toolCallId: 'tool-acp', name: toolName, title: toolTitle, kind: 'execute', rawInput: { command: 'pwd' } });
  // OpenCode nests a command's output and exit code under rawOutput.metadata.
  const toolRawOutput = provider === 'opencode'
    ? { output: 'tool ok', metadata: { exit: 0, output: 'tool ok' } }
    : 'tool ok';
  notify({ sessionUpdate: 'tool_call_update', toolCallId: 'tool-acp', status: 'completed', title: toolTitle, kind: 'execute', rawOutput: toolRawOutput });
  notify({ sessionUpdate: 'usage_update', usage: { inputTokens: 2, outputTokens: 3, cachedReadTokens: 1 } });
  notify({ sessionUpdate: 'turn_end', stopReason: 'end_turn', usage: { inputTokens: 4, outputTokens: 5, cachedReadTokens: 1 } });
  response(id, { stopReason: 'end_turn', usage: { inputTokens: 4, outputTokens: 5, cachedReadTokens: 1 } });
  save();
  // Large framing fixtures must not exit here: process.exit would truncate the
  // oversized write before the newline lands. Staying alive on the readline
  // handle lets the backend close stdin when the turn is done.
  if (process.env.FAKE_ACP_KEEP_ALIVE === '1') return;
  process.exit(0);
}

save();
if (process.env.FAKE_ACP_EXIT_IMMEDIATELY === '1') {
  process.exit(0);
}
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
  if (!line.trim()) return;
  const message = JSON.parse(line);

  if (message.id === 900 && !message.method) {
    record.permissionResponses.push(message.result);
    save();
    if (pendingPromptId !== null) completePrompt(pendingPromptId);
    return;
  }

  if (!message.method) {
    if (message.id !== 900) {
      record.clientResponses.push(message);
      save();
    }
    return;
  }
  record.requests.push({ method: message.method, params: message.params });
  save();

  if (message.method === 'initialize') {
    response(message.id, { protocolVersion: 1 });
    return;
  }
  if (message.method === 'session/new') {
    activeSessionId = sessionId;
    response(message.id, { sessionId });
    return;
  }
  if (message.method === 'session/resume' || message.method === 'session/load') {
    activeSessionId = message.params.sessionId;
    response(message.id, { sessionId: activeSessionId });
    return;
  }
  if (message.method === 'session/set_model') {
    if (process.env.FAKE_ACP_FAIL_SET_MODEL === '1') {
      errorResponse(message.id, 'set model rejected');
    } else {
      response(message.id, {});
    }
    return;
  }
  if (message.method === 'session/set_config_option') {
    response(message.id, {});
    return;
  }
  if (message.method === 'session/prompt') {
    pendingPromptId = message.id;
    if (process.env.FAKE_ACP_OVERSIZED_RESPONSE === '1') {
      sendRawLine('{"jsonrpc":"2.0","id":' + message.id + ',"result":{"blob":"' + hugePayload() + '"}}');
      return;
    }
    const permissionParams = { sessionId: activeSessionId };
    if (provider === 'opencode') {
      permissionParams.options = [
        { optionId: 'once', kind: 'allow_once', name: 'Allow once' },
        { optionId: 'always', kind: 'allow_always', name: 'Always allow' },
        { optionId: 'reject', kind: 'reject_once', name: 'Reject' }
      ];
    }
    send({ jsonrpc: '2.0', id: 900, method: 'session/request_permission', params: permissionParams });
    return;
  }
  errorResponse(message.id, 'unexpected method ' + message.method);
});
`;
}

const runtime = {
  id: 'llm_test_runtime',
  provider: 'custom',
  displayName: 'Test Runtime',
  binaryPath: '/bin/test-agent',
  authState: 'authenticated',
  health: 'healthy',
  capabilities: ['streaming'],
  lastSeenAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

test('registry preserves Claude Code and Codex executor metadata', async () => {
  const claude = getPlatformDefinition('claude-code');
  const codex = getPlatformDefinition('codex');

  assert.equal(claude.id, 'claude-code');
  assert.equal(claude.displayName, 'Claude Code');
  assert.equal(claude.executor.kind, 'claude-stream-json');
  assert.equal(claude.executor.backendFactoryExport, 'claudeBackendFactory');
  assert.equal(claude.executor.launchCommand, 'claude -p --output-format stream-json --input-format stream-json');
  assert.equal(claude.executor.multicaReferencePath, 'agent/claude.go');

  assert.equal(codex.id, 'codex');
  assert.equal(codex.displayName, 'Codex (OpenAI)');
  assert.equal(codex.executor.kind, 'codex-app-server');
  assert.equal(codex.executor.backendFactoryExport, 'codexBackendFactory');
  assert.equal(codex.executor.launchCommand, 'codex app-server --listen stdio://');
  assert.equal(codex.executor.multicaReferencePath, 'agent/codex.go');

  const codebuddy = getPlatformDefinition('codebuddy');
  assert.equal(codebuddy.id, 'codebuddy');
  assert.equal(codebuddy.displayName, 'CodeBuddy');
  assert.equal(codebuddy.executor.kind, 'codebuddy-stream-json');
  assert.equal(codebuddy.executor.backendFactoryExport, 'codeBuddyBackendFactory');
  assert.equal(codebuddy.executor.launchCommand, 'codebuddy -p --output-format stream-json --input-format stream-json --permission-mode bypassPermissions');

  const zcode = getPlatformDefinition('zcode');
  assert.equal(zcode.id, 'zcode');
  assert.equal(zcode.displayName, 'ZCode');
  assert.equal(zcode.executor.kind, 'zcode-json');
  assert.equal(zcode.executor.backendFactoryExport, 'zcodeBackendFactory');
  assert.equal(zcode.executor.launchCommand, 'zcode --prompt <prompt> --json --mode yolo --no-browser');

  const cursor = getPlatformDefinition('cursor');
  assert.equal(cursor.executor.launchCommand, 'cursor-agent agent --print --output-format json --force --trust <prompt>');

  const workbuddy = getPlatformDefinition('workbuddy');
  assert.equal(workbuddy.id, 'workbuddy');
  assert.equal(workbuddy.displayName, 'WorkBuddy');
  assert.equal(workbuddy.executor.kind, 'codebuddy-stream-json');
  assert.equal(workbuddy.executor.backendFactoryExport, 'codeBuddyBackendFactory');
  assert.equal(workbuddy.executor.launchCommand, 'codebuddy -p --output-format stream-json --input-format stream-json --permission-mode bypassPermissions');

  const opencode = getPlatformDefinition('opencode');
  assert.equal(opencode.executor.kind, 'acp-opencode');
  assert.equal(opencode.executor.launchCommand, 'opencode acp');
});

test('registry backend factory helper covers every managed provider and CLI runtime uses it', async () => {
  assert.equal(typeof createRegistryBackendFactories, 'function');

  const factories = createRegistryBackendFactories();
  const platformIds = getRuntimePlatforms().map((platform) => platform.id);
  assert.deepEqual(Object.keys(factories), platformIds);
  assert.equal(factories['claude-code'], claudeBackendFactory);
  assert.equal(factories.codex, codexBackendFactory);
  assert.equal(factories.openclaw, openClawBackendFactory);
  assert.equal(factories.codebuddy, codeBuddyBackendFactory);
  assert.equal(factories.zcode, zcodeBackendFactory);
  assert.equal(factories.workbuddy, codeBuddyBackendFactory);

  const base = await createTempDir();
  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: path.join(base, 'skills'),
    backends: factories,
  });
  assert.ok(executor);

  const runtimeSource = await fs.readFile(path.resolve('src/cli/runtime.ts'), 'utf8');
  assert.match(runtimeSource, /createRegistryBackendFactories\(\)/);
  assert.doesNotMatch(runtimeSource, /backends:\s*\{\s*codex:\s*codexBackendFactory,\s*['"]claude-code['"]:\s*claudeBackendFactory,\s*openclaw:\s*openClawBackendFactory,\s*\}/s);
});

test('LlmExecutor uses the runtime default model when request model is absent', async () => {
  const base = await createTempDir();
  let capturedModel = '';
  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: path.join(base, 'skills'),
    backends: {
      codex: () => ({
        provider: 'codex',
        async execute(request) {
          capturedModel = request.model || '';
          return {
            status: 'completed',
            output: 'ok',
            durationMs: 1,
          };
        },
      }),
    },
  });

  const sessionId = await executor.execute({
    runtimeId: 'runtime-with-model',
    runtime: { ...runtime, provider: 'codex', binaryPath: '/bin/codex', model: 'runtime-default-model' },
    prompt: 'hello',
  });

  for (let i = 0; i < 20; i += 1) {
    const session = await executor.getSession(sessionId);
    if (session?.result) break;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }

  const session = await executor.getSession(sessionId);
  assert.equal(capturedModel, 'runtime-default-model');
  assert.equal(session.model, 'runtime-default-model');
});

test('file session manager persists, updates, lists, and deletes session records', async () => {
  const root = path.join(await createTempDir(), 'sessions');
  const manager = createFileSessionManager(root);

  await manager.create({
    sessionId: 'session-b',
    status: 'starting',
    runtimeId: 'runtime-1',
    provider: 'codex',
    prompt: 'second',
    createdAt: '2026-05-05T12:00:00.000Z',
  });
  await manager.create({
    sessionId: 'session-a',
    status: 'starting',
    runtimeId: 'runtime-1',
    provider: 'codex',
    prompt: 'first',
    createdAt: '2026-05-05T11:00:00.000Z',
  });

  await manager.update('session-a', {
    status: 'completed',
    result: {
      status: 'completed',
      output: 'done',
      durationMs: 12,
    },
    completedAt: '2026-05-05T11:00:12.000Z',
  });

  const loaded = await manager.get('session-a');
  assert.equal(loaded.status, 'completed');
  assert.equal(loaded.result.output, 'done');

  const listed = await manager.list(10);
  assert.deepEqual(listed.map((record) => record.sessionId), ['session-b', 'session-a']);

  await manager.delete('session-a');
  assert.equal(await manager.get('session-a'), null);
});

test('file session manager filters by MetaBot slug before applying the limit', async () => {
  const root = path.join(await createTempDir(), 'sessions');
  const manager = createFileSessionManager(root);

  await manager.create({
    sessionId: 'session-bob-new',
    status: 'completed',
    runtimeId: 'runtime-1',
    provider: 'codex',
    metaBotSlug: 'bob-bot',
    prompt: 'bob latest',
    createdAt: '2026-05-05T12:03:00.000Z',
  });
  await manager.create({
    sessionId: 'session-bob-old',
    status: 'completed',
    runtimeId: 'runtime-1',
    provider: 'codex',
    metaBotSlug: 'bob-bot',
    prompt: 'bob second',
    createdAt: '2026-05-05T12:02:00.000Z',
  });
  await manager.create({
    sessionId: 'session-alice-new',
    status: 'completed',
    runtimeId: 'runtime-1',
    provider: 'codex',
    metaBotSlug: 'alice-bot',
    prompt: 'alice latest',
    createdAt: '2026-05-05T12:01:00.000Z',
  });
  await manager.create({
    sessionId: 'session-alice-old',
    status: 'failed',
    runtimeId: 'runtime-1',
    provider: 'codex',
    metaBotSlug: 'alice-bot',
    prompt: 'alice second',
    createdAt: '2026-05-05T12:00:00.000Z',
  });

  const listed = await manager.list(2, { metaBotSlug: 'alice-bot' });

  assert.deepEqual(
    listed.map((record) => record.sessionId),
    ['session-alice-new', 'session-alice-old'],
  );
});

test('file session manager keeps a session readable while an update write is in flight', async () => {
  const root = path.join(await createTempDir(), 'sessions');
  const manager = createFileSessionManager(root);
  const sessionId = 'session-readable';

  await manager.create({
    sessionId,
    status: 'starting',
    runtimeId: 'runtime-1',
    provider: 'codex',
    prompt: 'initial',
    createdAt: '2026-05-05T11:00:00.000Z',
  });

  const originalWriteFile = fs.writeFile;
  let intercepted = false;
  let releaseWrite = () => {};
  let markInvalidWritten = () => {};
  const invalidWritten = new Promise((resolve) => {
    markInvalidWritten = resolve;
  });
  const writeReleased = new Promise((resolve) => {
    releaseWrite = resolve;
  });

  fs.writeFile = async function patchedWriteFile(file, data, options) {
    const filePath = String(file);
    if (!intercepted && filePath.includes(`${sessionId}.json`)) {
      intercepted = true;
      await originalWriteFile.call(fs, file, '{', options);
      markInvalidWritten();
      await writeReleased;
    }
    return originalWriteFile.call(fs, file, data, options);
  };

  let updatePromise;
  try {
    updatePromise = manager.update(sessionId, { providerSessionId: 'provider-session-1' });
    await invalidWritten;
    const duringUpdate = await manager.get(sessionId);
    releaseWrite();
    await updatePromise;

    assert.ok(duringUpdate, 'existing session should remain readable during an in-flight update write');
    assert.equal(duringUpdate.sessionId, sessionId);

    const afterUpdate = await manager.get(sessionId);
    assert.equal(afterUpdate.providerSessionId, 'provider-session-1');
  } finally {
    fs.writeFile = originalWriteFile;
    releaseWrite();
    if (updatePromise) await updatePromise.catch(() => undefined);
  }
});

test('file session manager serializes concurrent updates without dropping fields', async () => {
  const root = path.join(await createTempDir(), 'sessions');
  const manager = createFileSessionManager(root);
  const sessionId = 'session-merge';

  await manager.create({
    sessionId,
    status: 'starting',
    runtimeId: 'runtime-1',
    provider: 'codex',
    prompt: 'initial',
    createdAt: '2026-05-05T11:00:00.000Z',
  });

  const originalReadFile = fs.readFile;
  let gateActive = true;
  let blockedReads = 0;
  let releaseReads = () => {};
  let resolveReadWindow = () => {};
  const readWindow = new Promise((resolve) => {
    resolveReadWindow = resolve;
  });
  const readsReleased = new Promise((resolve) => {
    releaseReads = resolve;
  });
  const readWindowTimer = setTimeout(() => {
    resolveReadWindow();
  }, 25);

  fs.readFile = async function patchedReadFile(file, options) {
    const filePath = String(file);
    if (gateActive && filePath.endsWith(`${sessionId}.json`) && blockedReads < 2) {
      const raw = await originalReadFile.call(fs, file, options);
      blockedReads += 1;
      if (blockedReads === 2) {
        clearTimeout(readWindowTimer);
        resolveReadWindow();
      }
      await readsReleased;
      return raw;
    }
    return originalReadFile.call(fs, file, options);
  };

  let firstUpdate;
  let secondUpdate;
  try {
    firstUpdate = manager.update(sessionId, { providerSessionId: 'provider-session-1' });
    secondUpdate = manager.update(sessionId, {
      status: 'completed',
      result: {
        status: 'completed',
        output: 'done',
        durationMs: 12,
      },
      completedAt: '2026-05-05T11:00:12.000Z',
    });
    await readWindow;
    gateActive = false;
    releaseReads();
    await Promise.all([firstUpdate, secondUpdate]);

    const loaded = await manager.get(sessionId);
    assert.equal(loaded.status, 'completed');
    assert.equal(loaded.providerSessionId, 'provider-session-1');
    assert.equal(loaded.result.output, 'done');
  } finally {
    clearTimeout(readWindowTimer);
    fs.readFile = originalReadFile;
    gateActive = false;
    releaseReads();
    await Promise.all([
      firstUpdate?.catch(() => undefined),
      secondUpdate?.catch(() => undefined),
    ]);
  }
});

test('skill injector copies requested skills into provider-native skill roots', async () => {
  const base = await createTempDir();
  const skillsRoot = path.join(base, 'skills');
  const cwd = path.join(base, 'work');
  await fs.mkdir(path.join(skillsRoot, 'metabot-post-buzz', 'scripts'), { recursive: true });
  await fs.writeFile(path.join(skillsRoot, 'metabot-post-buzz', 'SKILL.md'), '# Post Buzz\n', 'utf8');
  await fs.writeFile(path.join(skillsRoot, 'metabot-post-buzz', 'scripts', 'post.mjs'), 'export {};\n', 'utf8');

  const result = await injectSkills({
    skills: ['metabot-post-buzz', 'missing-skill'],
    skillsRoot,
    provider: 'claude-code',
    cwd,
  });

  assert.deepEqual(result.injected, ['metabot-post-buzz']);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0].skill, 'missing-skill');

  const copiedSkill = await fs.readFile(path.join(cwd, '.claude', 'skills', 'metabot-post-buzz', 'SKILL.md'), 'utf8');
  const copiedScript = await fs.readFile(path.join(cwd, '.claude', 'skills', 'metabot-post-buzz', 'scripts', 'post.mjs'), 'utf8');
  assert.match(copiedSkill, /Post Buzz/);
  assert.match(copiedScript, /export/);
});

test('skill injector refreshes stale copies and skips unchanged skills', async () => {
  const base = await createTempDir();
  const skillsRoot = path.join(base, 'skills');
  const srcDir = path.join(skillsRoot, 'metabot-refreshable');
  const cwd = path.join(base, 'work');
  await fs.mkdir(path.join(srcDir, 'scripts'), { recursive: true });
  await fs.writeFile(path.join(srcDir, 'SKILL.md'), '# Refreshable v1\n', 'utf8');
  await fs.writeFile(path.join(srcDir, 'scripts', 'run.mjs'), 'export const v = 1;\n', 'utf8');

  const input = {
    skills: ['metabot-refreshable'],
    skillsRoot,
    provider: 'claude-code',
    cwd,
  };
  const dstDir = path.join(cwd, '.claude', 'skills', 'metabot-refreshable');
  const originalCp = fs.cp;
  let cpCalls = 0;
  fs.cp = async (...args) => {
    cpCalls += 1;
    return originalCp(...args);
  };
  try {
    const first = await injectSkills(input);
    assert.deepEqual(first.injected, ['metabot-refreshable']);
    assert.equal(cpCalls, 1);

    // Unchanged source: the fingerprint matches and no copy happens at all.
    const second = await injectSkills(input);
    assert.deepEqual(second.injected, ['metabot-refreshable']);
    assert.equal(cpCalls, 1);

    // A SKILL.md change refreshes the injected copy.
    await fs.writeFile(path.join(srcDir, 'SKILL.md'), '# Refreshable v2 with more words\n', 'utf8');
    const third = await injectSkills(input);
    assert.deepEqual(third.injected, ['metabot-refreshable']);
    assert.equal(cpCalls, 2);
    assert.match(await fs.readFile(path.join(dstDir, 'SKILL.md'), 'utf8'), /v2 with more words/);

    // A script-only change (SKILL.md untouched) also refreshes the copy.
    await fs.writeFile(path.join(srcDir, 'scripts', 'run.mjs'), 'export const v = 22;\n', 'utf8');
    const fourth = await injectSkills(input);
    assert.deepEqual(fourth.injected, ['metabot-refreshable']);
    assert.equal(cpCalls, 3);
    assert.match(await fs.readFile(path.join(dstDir, 'scripts', 'run.mjs'), 'utf8'), /v = 22/);
  } finally {
    fs.cp = originalCp;
  }

  // The atomic swap never leaves temp dirs or a partial tree behind.
  const skillRootEntries = await fs.readdir(path.join(cwd, '.claude', 'skills'));
  assert.deepEqual(skillRootEntries, ['metabot-refreshable']);
  assert.match(await fs.readFile(path.join(dstDir, 'SKILL.md'), 'utf8'), /v2 with more words/);
});

test('skill injector copies explicit selected skill sources outside the default root', async () => {
  const base = await createTempDir();
  const skillsRoot = path.join(base, 'default-skills');
  const selectedSource = path.join(base, 'codex-skills', 'weibo-hot-trend');
  const cwd = path.join(base, 'work');
  await fs.mkdir(selectedSource, { recursive: true });
  await fs.writeFile(path.join(selectedSource, 'SKILL.md'), '# Weibo Hot Trend\n', 'utf8');

  const result = await injectSkills({
    skills: ['weibo-hot-trend'],
    skillsRoot,
    skillSourcePaths: {
      'weibo-hot-trend': selectedSource,
    },
    provider: 'claude-code',
    cwd,
  });

  assert.deepEqual(result.injected, ['weibo-hot-trend']);
  assert.deepEqual(result.errors, []);

  const copiedSkill = await fs.readFile(path.join(cwd, '.claude', 'skills', 'weibo-hot-trend', 'SKILL.md'), 'utf8');
  assert.match(copiedSkill, /Weibo Hot Trend/);
});

test('skill injector resolves provider roots from registry project skill roots', async () => {
  const base = await createTempDir();
  const cwd = path.join(base, 'work');
  const systemHomeDir = path.join(base, 'home');

  assert.equal(resolveProviderSkillRoot('claude-code', cwd), path.join(cwd, '.claude', 'skills'));
  assert.equal(resolveProviderSkillRoot('codex', cwd), path.join(cwd, '.codex', 'skills'));
  assert.equal(resolveProviderSkillRoot('openclaw', cwd), path.join(cwd, '.openclaw', 'skills'));
  assert.equal(resolveProviderSkillRoot('gemini', cwd), path.join(cwd, '.gemini', 'skills'));
  assert.equal(resolveProviderSkillRoot('zcode', cwd), path.join(cwd, '.zcode', 'skills'));
  assert.equal(resolveProviderSkillRoot('workbuddy', cwd), path.join(cwd, '.workbuddy', 'skills'));
  assert.equal(resolveProviderSkillRoot('antigravity', cwd), path.join(cwd, '.agents', 'skills'));
  assert.equal(resolveProviderSkillRoot('hermes', cwd), path.join(cwd, '.agent_context', 'skills'));
  assert.equal(resolveProviderSkillRoot('cursor', cwd), path.join(cwd, '.agent_context', 'skills'));
  assert.equal(
    resolveProviderSkillRoot('cursor', cwd, { systemHomeDir }),
    path.join(systemHomeDir, '.cursor', 'skills'),
  );
  assert.equal(resolveProviderSkillRoot('unknown-provider', cwd), path.join(cwd, '.agent_context', 'skills'));
});

test('skill injector copies Gemini skills into registry project root and falls back without one', async () => {
  const base = await createTempDir();
  const skillsRoot = path.join(base, 'skills');
  const cwd = path.join(base, 'work');
  await fs.mkdir(path.join(skillsRoot, 'metabot-test-skill'), { recursive: true });
  await fs.writeFile(path.join(skillsRoot, 'metabot-test-skill', 'SKILL.md'), '# Test Skill\n', 'utf8');

  const geminiResult = await injectSkills({
    skills: ['metabot-test-skill'],
    skillsRoot,
    provider: 'gemini',
    cwd,
  });
  assert.deepEqual(geminiResult.injected, ['metabot-test-skill']);
  const geminiSkill = await fs.readFile(path.join(cwd, '.gemini', 'skills', 'metabot-test-skill', 'SKILL.md'), 'utf8');
  assert.match(geminiSkill, /Test Skill/);

  const hermesResult = await injectSkills({
    skills: ['metabot-test-skill'],
    skillsRoot,
    provider: 'hermes',
    cwd,
  });
  assert.deepEqual(hermesResult.injected, ['metabot-test-skill']);
  const fallbackSkill = await fs.readFile(path.join(cwd, '.agent_context', 'skills', 'metabot-test-skill', 'SKILL.md'), 'utf8');
  assert.match(fallbackSkill, /Test Skill/);
});

test('LlmExecutor starts a session, streams events, injects skills, and persists the terminal result', async () => {
  const base = await createTempDir();
  const skillsRoot = path.join(base, 'skills');
  const cwd = path.join(base, 'work');
  await fs.mkdir(path.join(skillsRoot, 'metabot-test-skill'), { recursive: true });
  await fs.writeFile(path.join(skillsRoot, 'metabot-test-skill', 'SKILL.md'), '# Test Skill\n', 'utf8');

  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot,
    backends: {
      custom: () => ({
        provider: 'custom',
        async execute(request, emitter, signal) {
          assert.equal(request.prompt, 'Say hello');
          assert.equal(signal.aborted, false);
          emitter.emit({ type: 'status', status: 'running', sessionId: 'provider-session-1' });
          emitter.emit({ type: 'text', content: 'Hello ' });
          emitter.emit({ type: 'text', content: 'MetaBot' });
          return {
            status: 'completed',
            output: 'Hello MetaBot',
            providerSessionId: 'provider-session-1',
            durationMs: 9,
            usage: {
              test: {
                inputTokens: 2,
                outputTokens: 2,
              },
            },
          };
        },
      }),
    },
  });

  const sessionId = await executor.execute({
    runtimeId: runtime.id,
    runtime,
    prompt: 'Say hello',
    cwd,
    skills: ['metabot-test-skill'],
    metaBotSlug: 'alice',
  });

  const events = await collectEvents(executor.streamEvents(sessionId));
  const session = await executor.getSession(sessionId);

  assert.equal(session.status, 'completed');
  assert.equal(session.metaBotSlug, 'alice');
  assert.equal(session.providerSessionId, 'provider-session-1');
  assert.equal(session.result.output, 'Hello MetaBot');
  assert.equal(session.result.usage.test.inputTokens, 2);
  assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), ['Hello ', 'MetaBot']);
  assert.equal(events.at(-1).type, 'result');
  assert.equal(events.at(-1).result.status, 'completed');

  const injected = await fs.readFile(path.join(cwd, '.agent_context', 'skills', 'metabot-test-skill', 'SKILL.md'), 'utf8');
  assert.match(injected, /Test Skill/);
});

test('LlmExecutor strict skill isolation exposes only requested skills to the backend', async () => {
  const base = await createTempDir();
  const sourceRoot = path.join(base, 'source-skills');
  const originalCwd = path.join(base, 'work');
  const originalHome = path.join(base, 'home');
  const originalCodexHome = path.join(originalHome, '.codex');
  const originalXdgConfigHome = path.join(base, 'xdg-config');
  const allowedSource = path.join(sourceRoot, 'metabot-weather');
  await fs.mkdir(allowedSource, { recursive: true });
  await fs.writeFile(path.join(allowedSource, 'SKILL.md'), '# Weather\n', 'utf8');
  await fs.mkdir(path.join(originalCwd, '.codex', 'skills', 'metabot-secret'), { recursive: true });
  await fs.writeFile(path.join(originalCwd, '.codex', 'skills', 'metabot-secret', 'SKILL.md'), '# Secret\n', 'utf8');
  await fs.mkdir(path.join(originalCodexHome, 'skills', 'metabot-secret'), { recursive: true });
  await fs.writeFile(path.join(originalCodexHome, 'skills', 'metabot-secret', 'SKILL.md'), '# Global Secret\n', 'utf8');
  await fs.writeFile(path.join(originalCodexHome, 'auth.json'), '{"token":"codex-auth"}\n', 'utf8');
  await fs.writeFile(path.join(originalCodexHome, 'config.toml'), 'model = "gpt-5.5"\n', 'utf8');
  await fs.mkdir(path.join(originalXdgConfigHome, 'opencode', 'skills', 'metabot-secret'), { recursive: true });
  await fs.writeFile(path.join(originalXdgConfigHome, 'opencode', 'skills', 'metabot-secret', 'SKILL.md'), '# XDG Secret\n', 'utf8');

  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: sourceRoot,
    systemHomeDir: originalHome,
    env: {
      HOME: originalHome,
      CODEX_HOME: originalCodexHome,
      XDG_CONFIG_HOME: originalXdgConfigHome,
      PWD: originalCwd,
    },
    backends: {
      codex: () => ({
        provider: 'codex',
        async execute(request) {
          assert.notEqual(path.resolve(request.cwd), path.resolve(originalCwd));
          assert.notEqual(path.resolve(request.env.HOME), path.resolve(originalHome));
          assert.notEqual(path.resolve(request.env.CODEX_HOME), path.resolve(originalCodexHome));
          assert.notEqual(path.resolve(request.env.XDG_CONFIG_HOME), path.resolve(originalXdgConfigHome));
          assert.equal(path.resolve(request.env.PWD), path.resolve(request.cwd));
          assert.equal(
            await pathExists(request.env.CODEX_HOME),
            true,
          );
          assert.equal(
            await pathExists(path.join(request.env.CODEX_HOME, 'auth.json')),
            true,
          );
          assert.equal(
            await pathExists(path.join(request.env.CODEX_HOME, 'config.toml')),
            true,
          );
          assert.equal(
            await pathExists(path.join(request.cwd, '.codex', 'skills', 'metabot-weather', 'SKILL.md')),
            true,
          );
          assert.equal(
            await pathExists(path.join(request.cwd, '.codex', 'skills', 'metabot-secret', 'SKILL.md')),
            false,
          );
          assert.equal(
            await pathExists(path.join(request.env.CODEX_HOME, 'skills', 'metabot-secret', 'SKILL.md')),
            false,
          );
          assert.equal(
            await pathExists(path.join(request.env.XDG_CONFIG_HOME, 'opencode', 'skills', 'metabot-secret', 'SKILL.md')),
            false,
          );
          return {
            status: 'completed',
            output: 'isolated',
            durationMs: 1,
          };
        },
      }),
    },
  });

  const sessionId = await executor.execute({
    runtimeId: 'runtime-codex',
    runtime: { ...runtime, provider: 'codex', binaryPath: '/bin/codex' },
    prompt: 'Use weather only',
    cwd: originalCwd,
    skills: ['metabot-weather'],
    skillSourcePaths: {
      'metabot-weather': allowedSource,
    },
    skillIsolation: 'strict',
  });

  await collectEvents(executor.streamEvents(sessionId));
  const session = await executor.getSession(sessionId);
  assert.equal(session.result.status, 'completed');
  assert.equal(session.result.output, 'isolated');
});

test('LlmExecutor strict skill isolation with no requested skills exposes no original skill roots', async () => {
  const base = await createTempDir();
  const originalCwd = path.join(base, 'work');
  const originalHome = path.join(base, 'home');
  const originalCodexHome = path.join(originalHome, '.codex');
  await fs.mkdir(path.join(originalCwd, '.codex', 'skills', 'metabot-secret'), { recursive: true });
  await fs.writeFile(path.join(originalCwd, '.codex', 'skills', 'metabot-secret', 'SKILL.md'), '# Secret\n', 'utf8');
  await fs.mkdir(path.join(originalCodexHome, 'skills', 'metabot-secret'), { recursive: true });
  await fs.writeFile(path.join(originalCodexHome, 'skills', 'metabot-secret', 'SKILL.md'), '# Global Secret\n', 'utf8');

  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: path.join(base, 'source-skills'),
    systemHomeDir: originalHome,
    env: {
      HOME: originalHome,
      CODEX_HOME: originalCodexHome,
      PWD: originalCwd,
    },
    backends: {
      codex: () => ({
        provider: 'codex',
        async execute(request) {
          assert.notEqual(path.resolve(request.cwd), path.resolve(originalCwd));
          assert.notEqual(path.resolve(request.env.HOME), path.resolve(originalHome));
          assert.notEqual(path.resolve(request.env.CODEX_HOME), path.resolve(originalCodexHome));
          assert.equal(path.resolve(request.env.PWD), path.resolve(request.cwd));
          assert.equal(
            await pathExists(path.join(request.cwd, '.codex', 'skills', 'metabot-secret', 'SKILL.md')),
            false,
          );
          assert.equal(
            await pathExists(path.join(request.env.CODEX_HOME, 'skills', 'metabot-secret', 'SKILL.md')),
            false,
          );
          return {
            status: 'completed',
            output: 'isolated-empty',
            durationMs: 1,
          };
        },
      }),
    },
  });

  const sessionId = await executor.execute({
    runtimeId: 'runtime-codex',
    runtime: { ...runtime, provider: 'codex', binaryPath: '/bin/codex' },
    prompt: 'No skills are configured',
    cwd: originalCwd,
    skillIsolation: 'strict',
  });

  await collectEvents(executor.streamEvents(sessionId));
  const session = await executor.getSession(sessionId);
  assert.equal(session.result.status, 'completed');
  assert.equal(session.result.output, 'isolated-empty');
});

test('LlmExecutor strict skill isolation preserves Claude auth files in the isolated home', async () => {
  const base = await createTempDir();
  const sourceRoot = path.join(base, 'source-skills');
  const originalCwd = path.join(base, 'work');
  const originalHome = path.join(base, 'home');
  const originalClaudeHome = path.join(originalHome, '.claude');
  const allowedSource = path.join(sourceRoot, 'metabot-weather');
  await fs.mkdir(allowedSource, { recursive: true });
  await fs.writeFile(path.join(allowedSource, 'SKILL.md'), '# Weather\n', 'utf8');
  await fs.mkdir(path.join(originalClaudeHome, 'skills', 'metabot-secret'), { recursive: true });
  await fs.writeFile(path.join(originalClaudeHome, 'skills', 'metabot-secret', 'SKILL.md'), '# Secret\n', 'utf8');
  await fs.writeFile(path.join(originalHome, '.claude.json'), '{"oauthAccount":"user@example.com"}\n', 'utf8');
  await fs.writeFile(path.join(originalClaudeHome, 'config.json'), '{"model":"sonnet"}\n', 'utf8');
  await fs.writeFile(path.join(originalClaudeHome, 'settings.json'), '{"permissions":{}}\n', 'utf8');

  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: sourceRoot,
    systemHomeDir: originalHome,
    env: {
      HOME: originalHome,
      CLAUDE_HOME: originalClaudeHome,
      PWD: originalCwd,
    },
    backends: {
      'claude-code': () => ({
        provider: 'claude-code',
        async execute(request) {
          assert.notEqual(path.resolve(request.cwd), path.resolve(originalCwd));
          assert.notEqual(path.resolve(request.env.HOME), path.resolve(originalHome));
          assert.notEqual(path.resolve(request.env.CLAUDE_HOME), path.resolve(originalClaudeHome));
          assert.equal(path.resolve(request.env.PWD), path.resolve(request.cwd));
          assert.equal(
            await pathExists(path.join(request.env.HOME, '.claude.json')),
            true,
          );
          assert.equal(
            await pathExists(path.join(request.env.CLAUDE_HOME, 'config.json')),
            true,
          );
          assert.equal(
            await pathExists(path.join(request.env.CLAUDE_HOME, 'settings.json')),
            true,
          );
          assert.equal(
            await pathExists(path.join(request.cwd, '.claude', 'skills', 'metabot-weather', 'SKILL.md')),
            true,
          );
          assert.equal(
            await pathExists(path.join(request.env.CLAUDE_HOME, 'skills', 'metabot-secret', 'SKILL.md')),
            false,
          );
          return {
            status: 'completed',
            output: 'claude-isolated',
            durationMs: 1,
          };
        },
      }),
    },
  });

  const sessionId = await executor.execute({
    runtimeId: 'runtime-claude',
    runtime: { ...runtime, provider: 'claude-code', binaryPath: '/bin/claude' },
    prompt: 'Use weather only',
    cwd: originalCwd,
    skills: ['metabot-weather'],
    skillSourcePaths: {
      'metabot-weather': allowedSource,
    },
    skillIsolation: 'strict',
  });

  await collectEvents(executor.streamEvents(sessionId));
  const session = await executor.getSession(sessionId);
  assert.equal(session.result.status, 'completed');
  assert.equal(session.result.output, 'claude-isolated');
});

test('LlmExecutor strict skill isolation preserves OpenClaw state while isolating its workspace persona', async () => {
  const base = await createTempDir();
  const sourceRoot = path.join(base, 'source-skills');
  const originalCwd = path.join(base, 'work');
  const originalHome = path.join(base, 'home');
  const originalOpenClawHome = path.join(originalHome, '.openclaw');
  const allowedSource = path.join(sourceRoot, 'metabot-weather');
  await fs.mkdir(allowedSource, { recursive: true });
  await fs.writeFile(path.join(allowedSource, 'SKILL.md'), '# Weather\n', 'utf8');
  await fs.mkdir(originalOpenClawHome, { recursive: true });
  const originalOpenClawConfigPath = path.join(originalOpenClawHome, 'openclaw.json');
  await fs.writeFile(originalOpenClawConfigPath, JSON.stringify({
    profile: 'default',
    agents: {
      defaults: { workspace: path.join(originalOpenClawHome, 'workspace'), model: 'test-model' },
      list: [{ id: 'main', workspace: path.join(originalOpenClawHome, 'workspace-main') }],
    },
  }), 'utf8');

  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: sourceRoot,
    systemHomeDir: originalHome,
    env: {
      HOME: originalHome,
      OPENCLAW_HOME: originalOpenClawHome,
      PWD: originalCwd,
    },
    backends: {
      openclaw: () => ({
        provider: 'openclaw',
        async execute(request) {
          assert.notEqual(path.resolve(request.cwd), path.resolve(originalCwd));
          assert.notEqual(path.resolve(request.env.HOME), path.resolve(originalHome));
          assert.notEqual(path.resolve(request.env.OPENCLAW_HOME), path.resolve(originalOpenClawHome));
          assert.equal(path.resolve(request.env.PWD), path.resolve(request.cwd));
          assert.equal(path.resolve(request.env.OPENCLAW_STATE_DIR), path.resolve(originalOpenClawHome));
          assert.notEqual(path.resolve(request.env.OPENCLAW_CONFIG_PATH), path.resolve(originalOpenClawConfigPath));
          const isolatedConfig = JSON.parse(await fs.readFile(request.env.OPENCLAW_CONFIG_PATH, 'utf8'));
          assert.equal(path.resolve(isolatedConfig.agents.defaults.workspace), path.resolve(request.cwd));
          assert.equal(path.resolve(isolatedConfig.agents.list[0].workspace), path.resolve(request.cwd));
          assert.equal(isolatedConfig.agents.defaults.model, 'test-model');
          const originalConfig = JSON.parse(await fs.readFile(originalOpenClawConfigPath, 'utf8'));
          assert.equal(path.resolve(originalConfig.agents.defaults.workspace), path.resolve(path.join(originalOpenClawHome, 'workspace')));
          assert.equal(
            await pathExists(path.join(request.cwd, '.openclaw', 'skills', 'metabot-weather', 'SKILL.md')),
            true,
          );
          return {
            status: 'completed',
            output: 'openclaw-isolated',
            durationMs: 1,
          };
        },
      }),
    },
  });

  const sessionId = await executor.execute({
    runtimeId: 'runtime-openclaw',
    runtime: { ...runtime, provider: 'openclaw', binaryPath: '/bin/openclaw' },
    prompt: 'Use weather only',
    cwd: originalCwd,
    skills: ['metabot-weather'],
    skillSourcePaths: {
      'metabot-weather': allowedSource,
    },
    skillIsolation: 'strict',
  });

  await collectEvents(executor.streamEvents(sessionId));
  const session = await executor.getSession(sessionId);
  assert.equal(session.result.status, 'completed');
  assert.equal(session.result.output, 'openclaw-isolated');
});

test('LlmExecutor strict skill isolation preserves Cursor home-backed auth while isolating cwd', async () => {
  const base = await createTempDir();
  const sourceRoot = path.join(base, 'source-skills');
  const originalCwd = path.join(base, 'work');
  const originalHome = path.join(base, 'home');
  const originalXdgConfigHome = path.join(base, 'xdg-config');
  const allowedSource = path.join(sourceRoot, 'metabot-weather');
  await fs.mkdir(allowedSource, { recursive: true });
  await fs.writeFile(path.join(allowedSource, 'SKILL.md'), '# Weather\n', 'utf8');
  await fs.mkdir(path.join(originalHome, '.cursor', 'skills', 'metabot-secret'), { recursive: true });
  await fs.writeFile(path.join(originalHome, '.cursor', 'skills', 'metabot-secret', 'SKILL.md'), '# Secret\n', 'utf8');

  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: sourceRoot,
    systemHomeDir: originalHome,
    env: {
      HOME: originalHome,
      XDG_CONFIG_HOME: originalXdgConfigHome,
      PWD: originalCwd,
    },
    backends: {
      cursor: () => ({
        provider: 'cursor',
        async execute(request) {
          assert.notEqual(path.resolve(request.cwd), path.resolve(originalCwd));
          assert.equal(path.resolve(request.env.HOME), path.resolve(originalHome));
          assert.equal(path.resolve(request.env.XDG_CONFIG_HOME), path.resolve(originalXdgConfigHome));
          assert.equal(path.resolve(request.env.PWD), path.resolve(request.cwd));
          assert.equal(
            await pathExists(path.join(originalHome, '.cursor', 'skills', 'metabot-weather', 'SKILL.md')),
            true,
          );
          return {
            status: 'completed',
            output: 'cursor-isolated',
            durationMs: 1,
          };
        },
      }),
    },
  });

  const sessionId = await executor.execute({
    runtimeId: 'runtime-cursor',
    runtime: { ...runtime, provider: 'cursor', binaryPath: '/bin/cursor-agent' },
    prompt: 'Use weather only',
    cwd: originalCwd,
    skills: ['metabot-weather'],
    skillSourcePaths: {
      'metabot-weather': allowedSource,
    },
    skillIsolation: 'strict',
  });

  await collectEvents(executor.streamEvents(sessionId));
  const session = await executor.getSession(sessionId);
  assert.equal(session.result.status, 'completed');
  assert.equal(session.result.output, 'cursor-isolated');
});

test('LlmExecutor strict skill isolation preserves app-backed provider home auth while isolating cwd', async () => {
  const base = await createTempDir();
  const sourceRoot = path.join(base, 'source-skills');
  const originalCwd = path.join(base, 'work');
  const originalHome = path.join(base, 'home');
  const allowedSource = path.join(sourceRoot, 'metabot-weather');
  await fs.mkdir(allowedSource, { recursive: true });
  await fs.writeFile(path.join(allowedSource, 'SKILL.md'), '# Weather\n', 'utf8');
  await fs.mkdir(path.join(originalHome, '.workbuddy', 'skills', 'metabot-secret'), { recursive: true });
  await fs.mkdir(path.join(originalHome, '.zcode', 'skills', 'metabot-secret'), { recursive: true });
  await fs.writeFile(path.join(originalHome, '.workbuddy', 'skills', 'metabot-secret', 'SKILL.md'), '# WorkBuddy Secret\n', 'utf8');
  await fs.writeFile(path.join(originalHome, '.zcode', 'skills', 'metabot-secret', 'SKILL.md'), '# ZCode Secret\n', 'utf8');

  for (const provider of ['zcode', 'workbuddy', 'codebuddy']) {
    const executor = new LlmExecutor({
      sessionsRoot: path.join(base, `sessions-${provider}`),
      transcriptsRoot: path.join(base, `transcripts-${provider}`),
      skillsRoot: sourceRoot,
      systemHomeDir: originalHome,
      env: {
        HOME: originalHome,
        PWD: originalCwd,
      },
      backends: {
        [provider]: () => ({
          provider,
          async execute(request) {
            assert.notEqual(path.resolve(request.cwd), path.resolve(originalCwd));
            assert.equal(path.resolve(request.env.HOME), path.resolve(originalHome));
            assert.equal(path.resolve(request.env.PWD), path.resolve(request.cwd));
            const providerSkillDir = provider === 'zcode'
              ? '.zcode'
              : provider === 'workbuddy'
                ? '.workbuddy'
                : '.codebuddy';
            assert.equal(
              await pathExists(path.join(request.cwd, providerSkillDir, 'skills', 'metabot-weather', 'SKILL.md')),
              true,
            );
            return {
              status: 'completed',
              output: `${provider}-isolated`,
              durationMs: 1,
            };
          },
        }),
      },
    });

    const sessionId = await executor.execute({
      runtimeId: `runtime-${provider}`,
      runtime: { ...runtime, provider, binaryPath: '/bin/agent' },
      prompt: 'Use weather only',
      cwd: originalCwd,
      skills: ['metabot-weather'],
      skillSourcePaths: {
        'metabot-weather': allowedSource,
      },
      skillIsolation: 'strict',
    });

    await collectEvents(executor.streamEvents(sessionId));
    const session = await executor.getSession(sessionId);
    assert.equal(session.result.status, 'completed');
    assert.equal(session.result.output, `${provider}-isolated`);
  }
});

async function runCompletedTurn(executor, request) {
  const sessionId = await executor.execute(request);
  await collectEvents(executor.streamEvents(sessionId));
  const session = await executor.getSession(sessionId);
  assert.equal(session.result.status, 'completed');
  return session;
}

test('LlmExecutor strict skill isolation reuses the cached scope across turns and skips re-copying platform home files', async () => {
  const base = await createTempDir();
  const sourceRoot = path.join(base, 'source-skills');
  const originalCwd = path.join(base, 'work');
  const originalHome = path.join(base, 'home');
  const originalCodexHome = path.join(originalHome, '.codex');
  const allowedSource = path.join(sourceRoot, 'metabot-weather');
  await fs.mkdir(allowedSource, { recursive: true });
  await fs.writeFile(path.join(allowedSource, 'SKILL.md'), '# Weather\n', 'utf8');
  await fs.mkdir(originalCodexHome, { recursive: true });
  await fs.writeFile(path.join(originalCodexHome, 'auth.json'), '{"token":"codex-auth"}\n', 'utf8');
  await fs.writeFile(path.join(originalCodexHome, 'config.toml'), 'model = "gpt-5.5"\n', 'utf8');

  const captured = [];
  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: sourceRoot,
    systemHomeDir: originalHome,
    env: {
      HOME: originalHome,
      CODEX_HOME: originalCodexHome,
      PWD: originalCwd,
    },
    backends: {
      codex: () => ({
        provider: 'codex',
        async execute(request) {
          captured.push({ cwd: request.cwd, codexHome: request.env.CODEX_HOME });
          return {
            status: 'completed',
            output: 'isolated',
            durationMs: 1,
          };
        },
      }),
    },
  });

  const turnRequest = {
    runtimeId: 'runtime-codex',
    runtime: { ...runtime, provider: 'codex', binaryPath: '/bin/codex' },
    prompt: 'Use weather only',
    cwd: originalCwd,
    skills: ['metabot-weather'],
    skillSourcePaths: {
      'metabot-weather': allowedSource,
    },
    skillIsolation: 'strict',
    metaBotSlug: 'rin',
  };

  await runCompletedTurn(executor, turnRequest);
  assert.equal(captured.length, 1);
  const firstScopeRoot = path.dirname(captured[0].cwd);
  assert.equal(path.basename(path.dirname(firstScopeRoot)), '.skill-scope-cache');
  assert.equal(path.basename(firstScopeRoot).startsWith('scope-'), true);
  assert.equal(await pathExists(path.join(firstScopeRoot, '.last-used')), true);

  // Mutate the cached copy; a fresh copy on the next turn would reset it.
  const cachedAuthPath = path.join(captured[0].codexHome, 'auth.json');
  await fs.writeFile(cachedAuthPath, '{"token":"mutated-in-cache"}\n', 'utf8');

  await runCompletedTurn(executor, turnRequest);
  assert.equal(captured.length, 2);
  assert.equal(captured[1].cwd, captured[0].cwd);
  assert.equal(captured[1].codexHome, captured[0].codexHome);
  assert.equal(await fs.readFile(cachedAuthPath, 'utf8'), '{"token":"mutated-in-cache"}\n');
  assert.equal(await pathExists(firstScopeRoot), true);
});

test('LlmExecutor strict skill isolation keys a fresh scope when platform home files change', async () => {
  const base = await createTempDir();
  const sourceRoot = path.join(base, 'source-skills');
  const originalCwd = path.join(base, 'work');
  const originalHome = path.join(base, 'home');
  const originalCodexHome = path.join(originalHome, '.codex');
  const allowedSource = path.join(sourceRoot, 'metabot-weather');
  await fs.mkdir(allowedSource, { recursive: true });
  await fs.writeFile(path.join(allowedSource, 'SKILL.md'), '# Weather\n', 'utf8');
  await fs.mkdir(originalCodexHome, { recursive: true });
  await fs.writeFile(path.join(originalCodexHome, 'auth.json'), '{"token":"codex-auth"}\n', 'utf8');
  await fs.writeFile(path.join(originalCodexHome, 'config.toml'), 'model = "gpt-5.5"\n', 'utf8');

  const captured = [];
  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: sourceRoot,
    systemHomeDir: originalHome,
    env: {
      HOME: originalHome,
      CODEX_HOME: originalCodexHome,
      PWD: originalCwd,
    },
    backends: {
      codex: () => ({
        provider: 'codex',
        async execute(request) {
          captured.push({ cwd: request.cwd, codexHome: request.env.CODEX_HOME });
          return {
            status: 'completed',
            output: 'isolated',
            durationMs: 1,
          };
        },
      }),
    },
  });

  const turnRequest = {
    runtimeId: 'runtime-codex',
    runtime: { ...runtime, provider: 'codex', binaryPath: '/bin/codex' },
    prompt: 'Use weather only',
    cwd: originalCwd,
    skills: ['metabot-weather'],
    skillSourcePaths: {
      'metabot-weather': allowedSource,
    },
    skillIsolation: 'strict',
    metaBotSlug: 'rin',
  };

  await runCompletedTurn(executor, turnRequest);
  const firstScopeRoot = path.dirname(captured[0].cwd);
  assert.equal(
    await fs.readFile(path.join(captured[0].codexHome, 'auth.json'), 'utf8'),
    '{"token":"codex-auth"}\n',
  );

  // Changing the source platform-home files must key a fresh scope (spec R7).
  await fs.writeFile(path.join(originalCodexHome, 'auth.json'), '{"token":"codex-auth-v2","extra":true}\n', 'utf8');
  await runCompletedTurn(executor, turnRequest);
  assert.equal(captured.length, 2);
  assert.notEqual(captured[1].cwd, captured[0].cwd);
  assert.equal(
    await fs.readFile(path.join(captured[1].codexHome, 'auth.json'), 'utf8'),
    '{"token":"codex-auth-v2","extra":true}\n',
  );
  // The previous scope stays around within the LRU cap.
  assert.equal(await pathExists(firstScopeRoot), true);
});

test('LlmExecutor strict skill isolation keys a fresh scope when the skill allowlist changes', async () => {
  const base = await createTempDir();
  const sourceRoot = path.join(base, 'source-skills');
  const originalCwd = path.join(base, 'work');
  const originalHome = path.join(base, 'home');
  const originalCodexHome = path.join(originalHome, '.codex');
  const allowedSource = path.join(sourceRoot, 'metabot-weather');
  await fs.mkdir(allowedSource, { recursive: true });
  await fs.writeFile(path.join(allowedSource, 'SKILL.md'), '# Weather\n', 'utf8');
  await fs.mkdir(originalCodexHome, { recursive: true });
  await fs.writeFile(path.join(originalCodexHome, 'auth.json'), '{"token":"codex-auth"}\n', 'utf8');

  const captured = [];
  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: sourceRoot,
    systemHomeDir: originalHome,
    env: {
      HOME: originalHome,
      CODEX_HOME: originalCodexHome,
      PWD: originalCwd,
    },
    backends: {
      codex: () => ({
        provider: 'codex',
        async execute(request) {
          captured.push({ cwd: request.cwd });
          return {
            status: 'completed',
            output: 'isolated',
            durationMs: 1,
          };
        },
      }),
    },
  });

  const turnRequest = {
    runtimeId: 'runtime-codex',
    runtime: { ...runtime, provider: 'codex', binaryPath: '/bin/codex' },
    prompt: 'Use weather only',
    cwd: originalCwd,
    skills: ['metabot-weather'],
    skillSourcePaths: {
      'metabot-weather': allowedSource,
    },
    skillIsolation: 'strict',
    metaBotSlug: 'rin',
  };

  await runCompletedTurn(executor, turnRequest);
  await runCompletedTurn(executor, {
    ...turnRequest,
    skills: [],
    skillSourcePaths: {},
  });
  assert.equal(captured.length, 2);
  assert.notEqual(captured[1].cwd, captured[0].cwd);
});

test('LlmExecutor strict skill isolation cache evicts least recently used scopes beyond the cap', async () => {
  const base = await createTempDir();
  const originalCwd = path.join(base, 'work');
  const originalHome = path.join(base, 'home');
  const originalCodexHome = path.join(originalHome, '.codex');
  await fs.mkdir(originalCodexHome, { recursive: true });
  await fs.writeFile(path.join(originalCodexHome, 'auth.json'), '{"token":"codex-auth"}\n', 'utf8');

  const captured = [];
  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: path.join(base, 'source-skills'),
    systemHomeDir: originalHome,
    env: {
      HOME: originalHome,
      CODEX_HOME: originalCodexHome,
      PWD: originalCwd,
    },
    backends: {
      codex: () => ({
        provider: 'codex',
        async execute(request) {
          captured.push({ cwd: request.cwd });
          return {
            status: 'completed',
            output: 'isolated',
            durationMs: 1,
          };
        },
      }),
    },
  });

  // Nine distinct metaBot slugs produce nine distinct scope keys; the cache
  // cap from spec R7 keeps at most eight of them.
  const scopeRoots = [];
  for (let index = 1; index <= 9; index += 1) {
    await runCompletedTurn(executor, {
      runtimeId: 'runtime-codex',
      runtime: { ...runtime, provider: 'codex', binaryPath: '/bin/codex' },
      prompt: `Turn ${index}`,
      cwd: originalCwd,
      skillIsolation: 'strict',
      metaBotSlug: `bot-${index}`,
    });
    scopeRoots.push(path.dirname(captured[index - 1].cwd));
  }

  const cacheRoot = path.join(base, 'sessions', '.skill-scope-cache');
  const remaining = (await fs.readdir(cacheRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && entry.name.startsWith('scope-'));
  assert.equal(remaining.length, 8);
  assert.equal(await pathExists(scopeRoots[0]), false);
  assert.equal(await pathExists(scopeRoots[8]), true);
});

test('LlmExecutor strict skill isolation keeps per-turn scopes for source-home providers', async () => {
  const base = await createTempDir();
  const sourceRoot = path.join(base, 'source-skills');
  const originalCwd = path.join(base, 'work');
  const originalHome = path.join(base, 'home');
  const allowedSource = path.join(sourceRoot, 'metabot-weather');
  await fs.mkdir(allowedSource, { recursive: true });
  await fs.writeFile(path.join(allowedSource, 'SKILL.md'), '# Weather\n', 'utf8');

  const captured = [];
  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: sourceRoot,
    systemHomeDir: originalHome,
    env: {
      HOME: originalHome,
      PWD: originalCwd,
    },
    backends: {
      cursor: () => ({
        provider: 'cursor',
        async execute(request) {
          captured.push({ cwd: request.cwd, home: request.env.HOME });
          return {
            status: 'completed',
            output: 'cursor-isolated',
            durationMs: 1,
          };
        },
      }),
    },
  });

  const turnRequest = {
    runtimeId: 'runtime-cursor',
    runtime: { ...runtime, provider: 'cursor', binaryPath: '/bin/cursor-agent' },
    prompt: 'Use weather only',
    cwd: originalCwd,
    skills: ['metabot-weather'],
    skillSourcePaths: {
      'metabot-weather': allowedSource,
    },
    skillIsolation: 'strict',
    metaBotSlug: 'rin',
  };

  await runCompletedTurn(executor, turnRequest);
  await runCompletedTurn(executor, turnRequest);
  assert.equal(captured.length, 2);
  // Source-home providers keep per-turn scopes (spec R7: behavior unchanged).
  assert.notEqual(captured[1].cwd, captured[0].cwd);
  assert.equal(path.resolve(captured[0].home), path.resolve(originalHome));
  // Per-turn scopes are removed after the turn and never enter the cache.
  assert.equal(await pathExists(path.dirname(captured[0].cwd)), false);
  assert.equal(await pathExists(path.join(base, 'sessions', '.skill-scope-cache')), false);
});

test('LlmExecutor preserves the provided system prompt and single-item skills array', async () => {
  const base = await createTempDir();
  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: path.join(base, 'skills'),
    backends: {
      custom: () => ({
        provider: 'custom',
        async execute(request) {
          assert.equal(request.systemPrompt, 'Paid order system prompt');
          assert.deepEqual(request.skills, ['order.writer']);
          return {
            status: 'completed',
            output: 'done',
            durationMs: 1,
          };
        },
      }),
    },
  });

  const sessionId = await executor.execute({
    runtimeId: runtime.id,
    runtime,
    prompt: 'Write the order result',
    systemPrompt: 'Paid order system prompt',
    skills: ['order.writer'],
  });

  const events = await collectEvents(executor.streamEvents(sessionId));
  const session = await executor.getSession(sessionId);
  assert.equal(session.result.status, 'completed');
  assert.equal(session.result.output, 'done');
  assert.equal(events.at(-1).type, 'result');
});

test('LlmExecutor launches a Node-shebang provider with a compatible Node from PATH', async () => {
  const base = await createTempDir('metabot-llm-node-runtime-');
  const oldBinDir = path.join(base, 'node-20', 'bin');
  const compatibleBinDir = path.join(base, 'node-24', 'bin');
  const providerDir = path.join(base, 'provider');
  await fs.mkdir(oldBinDir, { recursive: true });
  await fs.mkdir(compatibleBinDir, { recursive: true });
  await fs.mkdir(providerDir, { recursive: true });
  const oldNodePath = await writeExecutableScript(oldBinDir, 'node', '#!/bin/sh\necho v20.20.0\n');
  const compatibleNodePath = await writeExecutableScript(compatibleBinDir, 'node', '#!/bin/sh\necho v24.13.1\n');
  const binaryPath = await writeExecutableScript(providerDir, 'zcode.cjs', '#!/usr/bin/env node\n');
  let factoryEnv;
  let requestEnv;
  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: path.join(base, 'skills'),
    env: { PATH: [path.dirname(oldNodePath), path.dirname(compatibleNodePath)].join(path.delimiter) },
    backends: {
      zcode: (_binaryPath, env) => {
        factoryEnv = env;
        return {
          provider: 'zcode',
          async execute(request) {
            requestEnv = request.env;
            return { status: 'completed', output: 'done', durationMs: 1 };
          },
        };
      },
    },
  });

  const sessionId = await executor.execute({
    runtimeId: 'runtime-zcode',
    runtime: { ...runtime, id: 'runtime-zcode', provider: 'zcode', binaryPath },
    prompt: 'Run with a compatible Node',
  });
  await collectEvents(executor.streamEvents(sessionId));

  assert.equal(factoryEnv.PATH.split(path.delimiter)[0], compatibleBinDir);
  assert.equal(requestEnv.PATH.split(path.delimiter)[0], compatibleBinDir);
});

test('LlmExecutor keeps refused daemon loopback proxies out of the final Cursor child env', async () => {
  const base = await createTempDir('metabot-llm-cursor-refused-proxy-');
  const refusedPort = await reserveThenCloseLoopbackPort();
  const refusedProxy = `http://127.0.0.1:${refusedPort}`;
  const binaryPath = await writeExecutableScript(base, 'cursor-agent', `#!/bin/sh
if [ -n "$HTTP_PROXY$HTTPS_PROXY$ALL_PROXY$http_proxy$https_proxy$all_proxy" ]; then
  echo "Error: [unavailable] connect ECONNREFUSED 127.0.0.1:${refusedPort}" >&2
  exit 1
fi
echo '{"type":"result","result":"Cursor ready"}'
`);
  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: path.join(base, 'skills'),
    env: {
      HTTP_PROXY: refusedProxy,
      HTTPS_PROXY: refusedProxy,
      ALL_PROXY: refusedProxy,
      http_proxy: refusedProxy,
      https_proxy: refusedProxy,
      all_proxy: refusedProxy,
    },
    backends: { cursor: (_binaryPath, env) => createCursorBackend(binaryPath, env) },
  });

  const sessionId = await executor.execute({
    runtimeId: 'runtime-cursor',
    runtime: { ...runtime, id: 'runtime-cursor', provider: 'cursor', binaryPath },
    prompt: 'Reply exactly OK.',
  });
  await collectEvents(executor.streamEvents(sessionId));

  const session = await executor.getSession(sessionId);
  assert.equal(session.status, 'completed');
  assert.equal(session.result.status, 'completed');
  assert.equal(session.result.output, 'Cursor ready');
});

test('LlmExecutor cancel preserves completed session history', async () => {
  const base = await createTempDir();
  const executor = new LlmExecutor({
    sessionsRoot: path.join(base, 'sessions'),
    transcriptsRoot: path.join(base, 'transcripts'),
    skillsRoot: path.join(base, 'skills'),
    backends: {
      custom: () => ({
        provider: 'custom',
        async execute() {
          return {
            status: 'completed',
            output: 'already done',
            durationMs: 3,
          };
        },
      }),
    },
  });

  const sessionId = await executor.execute({
    runtimeId: runtime.id,
    runtime,
    prompt: 'Complete quickly',
  });

  await collectEvents(executor.streamEvents(sessionId));
  const completed = await executor.getSession(sessionId);
  assert.equal(completed.status, 'completed');
  assert.equal(completed.result.output, 'already done');

  await executor.cancel(sessionId);
  const afterCancel = await executor.getSession(sessionId);

  assert.equal(afterCancel.status, 'completed');
  assert.equal(afterCancel.result.status, 'completed');
  assert.equal(afterCancel.result.output, 'already done');
});

test('OpenClaw backend launches JSON mode on stderr and returns normalized events', async () => {
  const base = await createTempDir();
  const argsPath = path.join(base, 'args.json');
  const cwdPath = path.join(base, 'cwd.txt');
  const envPath = path.join(base, 'env.txt');
  const binaryPath = await writeExecutableScript(base, 'fake-openclaw.js', `#!/usr/bin/env node
const fs = require('node:fs');
fs.writeFileSync(process.env.FAKE_OPENCLAW_ARGS_PATH, JSON.stringify(process.argv.slice(2)));
fs.writeFileSync(process.env.FAKE_OPENCLAW_CWD_PATH, process.cwd());
fs.writeFileSync(process.env.FAKE_OPENCLAW_ENV_PATH, process.env.OAC_TEST_MARKER || '');
function send(message) {
  process.stderr.write(JSON.stringify(message) + '\\n');
}
send({ type: 'step_start', session_id: 'openclaw-session-1' });
send({ type: 'text', text: 'Open ' });
send({ type: 'tool_use', id: 'tool-openclaw', name: 'Shell', input: { cmd: 'pwd' } });
send({ type: 'tool_result', tool_use_id: 'tool-openclaw', name: 'Shell', text: 'ok' });
send({ type: 'step_finish', model: 'openclaw-agent', usage: { input_tokens: 7, output_tokens: 3, cached_input_tokens: 2 } });
send({ type: 'result', status: 'completed', session_id: 'openclaw-session-1', result: 'OpenClaw done' });
`);

  const backend = createOpenClawBackend(binaryPath, {
    FAKE_OPENCLAW_ARGS_PATH: argsPath,
    FAKE_OPENCLAW_CWD_PATH: cwdPath,
    FAKE_OPENCLAW_ENV_PATH: envPath,
  });
  const emitted = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_openclaw',
      runtime: { ...runtime, provider: 'openclaw', binaryPath },
      prompt: 'hello openclaw',
      systemPrompt: 'system openclaw',
      cwd: base,
      model: 'custom-agent',
      env: { OAC_TEST_MARKER: 'openclaw-env' },
      extraArgs: ['--message', 'blocked-message', '--model', 'blocked-model', '--system-prompt', 'blocked-system', '--debug'],
    },
    { emit: (event) => emitted.push(event) },
    new AbortController().signal,
  );

  const args = JSON.parse(await fs.readFile(argsPath, 'utf8'));
  assert.deepEqual(args.slice(0, 4), ['agent', '--local', '--json', '--session-id']);
  assert.ok(args.includes('custom-agent'));
  assert.ok(args.includes('--debug'));
  assert.equal(args.includes('blocked-message'), false);
  assert.equal(args.includes('blocked-model'), false);
  assert.equal(args.includes('blocked-system'), false);
  assert.match(args.at(-1), /system openclaw\n\nhello openclaw/);
  await assertSameRealpath(await fs.readFile(cwdPath, 'utf8'), base);
  assert.equal(await fs.readFile(envPath, 'utf8'), 'openclaw-env');
  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'OpenClaw done');
  assert.equal(result.providerSessionId, 'openclaw-session-1');
  assert.equal(result.usage['openclaw-agent'].inputTokens, 7);
  assert.equal(result.usage['openclaw-agent'].cacheReadTokens, 2);
  assert.deepEqual(emitted.filter((event) => event.type === 'text').map((event) => event.content), ['Open ']);
  assert.equal(emitted.some((event) => event.type === 'tool_use' && event.tool === 'Shell'), true);
  assert.equal(emitted.some((event) => event.type === 'tool_result' && event.output === 'ok'), true);
});

test('OpenClaw backend supports legacy final result blobs', async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-openclaw-legacy.js', `#!/usr/bin/env node
process.stderr.write(JSON.stringify({
  payloads: [{ text: 'Legacy OpenClaw' }],
  meta: {
    durationMs: 15,
    agentMeta: {
      sessionId: 'openclaw-legacy-session',
      model: 'legacy-model',
      usage: { input_tokens: 2, output_tokens: 3 }
    }
  }
}) + '\\n');
`);
  const backend = createOpenClawBackend(binaryPath);
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_openclaw',
      runtime: { ...runtime, provider: 'openclaw', binaryPath },
      prompt: 'legacy',
      cwd: base,
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'Legacy OpenClaw');
  assert.equal(result.providerSessionId, 'openclaw-legacy-session');
  assert.equal(result.usage['legacy-model'].inputTokens, 2);
  assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), ['Legacy OpenClaw']);
});

test('OpenClaw backend supports pretty-printed legacy result blobs', async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-openclaw-pretty-legacy.js', `#!/usr/bin/env node
process.stderr.write(JSON.stringify({
  payloads: [{ text: 'Pretty OpenClaw' }],
  meta: {
    agentMeta: {
      sessionId: 'openclaw-pretty-session',
      model: 'pretty-model',
      usage: { input_tokens: 4, output_tokens: 5 }
    }
  }
}, null, 2) + '\\n');
`);
  const backend = createOpenClawBackend(binaryPath);
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_openclaw',
      runtime: { ...runtime, provider: 'openclaw', binaryPath },
      prompt: 'pretty',
      cwd: base,
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'Pretty OpenClaw');
  assert.equal(result.providerSessionId, 'openclaw-pretty-session');
  assert.equal(result.usage['pretty-model'].outputTokens, 5);
  assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), ['Pretty OpenClaw']);
});

test('OpenClaw backend supports pretty-printed legacy result blobs on stdout', async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-openclaw-pretty-stdout.js', `#!/usr/bin/env node
process.stdout.write(JSON.stringify({
  payloads: [{ text: 'Pretty stdout OpenClaw' }],
  meta: {
    agentMeta: {
      sessionId: 'openclaw-pretty-stdout-session',
      model: 'pretty-stdout-model',
      usage: { input: 6, output: 7, cacheRead: 8 }
    }
  }
}, null, 2) + '\\n');
`);
  const backend = createOpenClawBackend(binaryPath);
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_openclaw',
      runtime: { ...runtime, provider: 'openclaw', binaryPath },
      prompt: 'pretty stdout',
      cwd: base,
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'Pretty stdout OpenClaw');
  assert.equal(result.providerSessionId, 'openclaw-pretty-stdout-session');
  assert.equal(result.usage['pretty-stdout-model'].outputTokens, 7);
  assert.equal(result.usage['pretty-stdout-model'].cacheReadTokens, 8);
  assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), ['Pretty stdout OpenClaw']);
});

test('OpenClaw backend treats lifecycle failure phases as failed', async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-openclaw-lifecycle-fail.js', `#!/usr/bin/env node
process.stderr.write(JSON.stringify({ type: 'lifecycle', phase: 'failed', error: { message: 'agent failed' } }) + '\\n');
`);
  const backend = createOpenClawBackend(binaryPath);
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_openclaw',
      runtime: { ...runtime, provider: 'openclaw', binaryPath },
      prompt: 'fail',
      cwd: base,
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  assert.equal(result.status, 'failed');
  assert.match(result.error, /agent failed/);
  assert.equal(events.some((event) => event.type === 'error' && /agent failed/.test(event.message)), true);
});

test('OpenClaw backend surfaces structured error data messages', async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-openclaw-structured-error.js', `#!/usr/bin/env node
process.stderr.write(JSON.stringify({ type: 'error', error: { message: 'generic wrapper', name: 'PaperClipError', data: { message: 'structured failure' } } }) + '\\n');
`);
  const backend = createOpenClawBackend(binaryPath);
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_openclaw',
      runtime: { ...runtime, provider: 'openclaw', binaryPath },
      prompt: 'structured error',
      cwd: base,
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  assert.equal(result.status, 'failed');
  assert.match(result.error, /structured failure/);
  assert.equal(events.some((event) => event.type === 'error' && /structured failure/.test(event.message)), true);
});

test('Copilot backend launches JSON output and normalizes JSONL events', async () => {
  const base = await createTempDir();
  const argsPath = path.join(base, 'args.json');
  const cwdPath = path.join(base, 'cwd.txt');
  const envPath = path.join(base, 'env.txt');
  const binaryPath = await writeExecutableScript(base, 'fake-copilot.js', `#!/usr/bin/env node
const fs = require('node:fs');
fs.writeFileSync(process.env.FAKE_COPILOT_ARGS_PATH, JSON.stringify(process.argv.slice(2)));
fs.writeFileSync(process.env.FAKE_COPILOT_CWD_PATH, process.cwd());
fs.writeFileSync(process.env.FAKE_COPILOT_ENV_PATH, process.env.OAC_TEST_MARKER || '');
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
send({ type: 'session.start', data: { sessionId: 'copilot-session-1', selectedModel: 'gpt-test' } });
send({ type: 'assistant.turn_start', data: {} });
send({ type: 'assistant.reasoning_delta', data: { deltaContent: 'thinking' } });
send({ type: 'assistant.message_delta', data: { deltaContent: 'Co' } });
send({ type: 'tool.execution_complete', data: { toolCallId: 'tool-copilot', model: 'gpt-test', success: true, result: { content: 'ok' } } });
send({ type: 'assistant.message', data: { content: 'Copilot done', outputTokens: 4, toolRequests: [{ toolCallId: 'tool-copilot-2', name: 'read_file', arguments: { path: 'README.md' } }] } });
send({ type: 'result', status: 'completed', sessionId: 'copilot-session-result' });
`);

  const backend = createCopilotBackend(binaryPath, {
    FAKE_COPILOT_ARGS_PATH: argsPath,
    FAKE_COPILOT_CWD_PATH: cwdPath,
    FAKE_COPILOT_ENV_PATH: envPath,
  });
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_copilot',
      runtime: { ...runtime, provider: 'copilot', binaryPath },
      prompt: 'hello copilot',
      systemPrompt: 'system copilot',
      cwd: base,
      model: 'gpt-test',
      resumeSessionId: 'copilot-session-old',
      env: { OAC_TEST_MARKER: 'copilot-env' },
      extraArgs: ['--output-format', 'text', '--allow-all', '--allow-all-tools', '--allow-all-paths', '--allow-all-urls', '--yolo', '--no-ask-user', '--acp', '--debug'],
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  const args = JSON.parse(await fs.readFile(argsPath, 'utf8'));
  // Copilot has no system-prompt channel: system + user ride one -p message.
  assert.deepEqual(args.slice(0, 4), ['-p', 'system copilot\n\nhello copilot', '--output-format', 'json']);
  assert.ok(args.includes('--allow-all'));
  assert.ok(args.includes('--no-ask-user'));
  assert.ok(args.includes('--model'));
  assert.ok(args.includes('gpt-test'));
  assert.ok(args.includes('--resume'));
  assert.ok(args.includes('copilot-session-old'));
  assert.ok(args.includes('--debug'));
  assert.equal(args.includes('text'), false);
  assert.equal(args.filter((arg) => arg === '--allow-all').length, 1);
  assert.equal(args.filter((arg) => arg === '--no-ask-user').length, 1);
  assert.equal(args.includes('--allow-all-tools'), false);
  assert.equal(args.includes('--allow-all-paths'), false);
  assert.equal(args.includes('--allow-all-urls'), false);
  assert.equal(args.includes('--yolo'), false);
  assert.equal(args.includes('--acp'), false);
  await assertSameRealpath(await fs.readFile(cwdPath, 'utf8'), base);
  assert.equal(await fs.readFile(envPath, 'utf8'), 'copilot-env');
  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'Copilot done');
  assert.equal(result.providerSessionId, 'copilot-session-result');
  assert.equal(result.usage['gpt-test'].outputTokens, 4);
  assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), ['Co']);
  assert.equal(events.some((event) => event.type === 'thinking' && event.content === 'thinking'), true);
  assert.equal(events.some((event) => event.type === 'tool_use' && event.tool === 'read_file'), true);
  assert.equal(events.some((event) => event.type === 'tool_use' && event.callId === 'tool-copilot-2' && event.input.path === 'README.md'), true);
  assert.equal(events.some((event) => event.type === 'tool_result' && event.output === 'ok'), true);
});

test('Copilot backend preserves multiple assistant turns and usage by active model', async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-copilot-multi-turn.js', `#!/usr/bin/env node
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
send({ type: 'session.start', data: { sessionId: 'copilot-multi-session', selectedModel: 'model-a' } });
send({ type: 'assistant.message_delta', data: { deltaContent: 'First' } });
send({ type: 'assistant.message', data: { content: 'First', outputTokens: 2 } });
send({ type: 'tool.execution_complete', data: { toolCallId: 'tool-switch', model: 'model-b', success: true, result: { content: 'ok' } } });
send({ type: 'assistant.message_delta', data: { deltaContent: 'Second' } });
send({ type: 'assistant.message', data: { content: 'Second', outputTokens: 3 } });
send({ type: 'result', status: 'completed', sessionId: 'copilot-multi-result' });
`);
  const backend = createCopilotBackend(binaryPath);
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_copilot',
      runtime: { ...runtime, provider: 'copilot', binaryPath },
      prompt: 'multi turn',
      cwd: base,
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'First\n\nSecond');
  assert.equal(result.providerSessionId, 'copilot-multi-result');
  assert.equal(result.usage['model-a'].outputTokens, 2);
  assert.equal(result.usage['model-b'].outputTokens, 3);
  assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), ['First', 'Second']);
});

test('Copilot backend returns timeout promptly when the child ignores SIGTERM', { timeout: 4_000 }, async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-copilot-ignore-sigterm.js', `#!/usr/bin/env node
process.on('SIGTERM', () => {});
const keepAlive = setInterval(() => {}, 100);
process.stdout.write(JSON.stringify({ type: 'session.start', sessionId: 'copilot-timeout' }) + '\\n');
setTimeout(() => {
  clearInterval(keepAlive);
  process.exit(0);
}, 2_000);
`);
  const backend = createCopilotBackend(binaryPath);
  const startedAt = Date.now();
  const result = await backend.execute(
    {
      runtimeId: 'llm_copilot',
      runtime: { ...runtime, provider: 'copilot', binaryPath },
      prompt: 'timeout',
      cwd: base,
      timeout: 300,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'timeout');
  assert.match(result.error, /timed out/i);
  assert.ok(Date.now() - startedAt < 1_000);
});

test('Gemini backend launches stream-json mode and normalizes assistant/tool/stats events', async () => {
  const base = await createTempDir();
  const argsPath = path.join(base, 'args.json');
  const cwdPath = path.join(base, 'cwd.txt');
  const binaryPath = await writeExecutableScript(base, 'fake-gemini.js', `#!/usr/bin/env node
const fs = require('node:fs');
fs.writeFileSync(process.env.FAKE_GEMINI_ARGS_PATH, JSON.stringify(process.argv.slice(2)));
fs.writeFileSync(process.env.FAKE_GEMINI_CWD_PATH, process.cwd());
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
send({ type: 'init', session_id: 'gemini-session-1' });
send({ type: 'message', role: 'assistant', content: 'Gemini ' });
send({ type: 'message', role: 'user', content: 'ignored' });
send({ type: 'tool_use', tool_id: 'tool-gemini', tool_name: 'read_file', parameters: { path: 'README.md' } });
send({ type: 'tool_result', tool_id: 'tool-gemini', output: 'ok' });
send({ type: 'result', status: 'completed', stats: { models: { 'gemini-model': { input_tokens: 8, output_tokens: 9, cached: 3 } } } });
`);
  const backend = createGeminiBackend(binaryPath, { FAKE_GEMINI_ARGS_PATH: argsPath, FAKE_GEMINI_CWD_PATH: cwdPath });
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_gemini',
      runtime: { ...runtime, provider: 'gemini', binaryPath },
      prompt: 'hello gemini',
      systemPrompt: 'system gemini',
      cwd: base,
      model: 'gemini-model',
      resumeSessionId: 'gemini-old',
      extraArgs: ['-p', 'blocked', '-o', 'text', '--yolo', '--debug'],
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  const args = JSON.parse(await fs.readFile(argsPath, 'utf8'));
  // Gemini has no system-prompt channel: system + user ride one -p message.
  assert.deepEqual(args.slice(0, 2), ['-p', 'system gemini\n\nhello gemini']);
  assert.ok(args.includes('--yolo'));
  assert.ok(args.includes('-o'));
  assert.ok(args.includes('stream-json'));
  assert.ok(args.includes('-m'));
  assert.ok(args.includes('gemini-model'));
  assert.ok(args.includes('-r'));
  assert.ok(args.includes('gemini-old'));
  assert.ok(args.includes('--debug'));
  assert.equal(args.filter((arg) => arg === '--yolo').length, 1);
  assert.equal(args.includes('blocked'), false);
  assert.equal(args.includes('text'), false);
  await assertSameRealpath(await fs.readFile(cwdPath, 'utf8'), base);
  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'Gemini ');
  assert.equal(result.providerSessionId, 'gemini-session-1');
  assert.equal(result.usage['gemini-model'].outputTokens, 9);
  assert.equal(result.usage['gemini-model'].cacheReadTokens, 3);
  assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), ['Gemini ']);
  assert.equal(events.some((event) => event.type === 'tool_use' && event.tool === 'read_file'), true);
  assert.equal(events.some((event) => event.type === 'tool_use' && event.callId === 'tool-gemini' && event.input.path === 'README.md'), true);
  assert.equal(events.some((event) => event.type === 'tool_result' && event.output === 'ok'), true);
});

test('Gemini backend surfaces structured result error messages', async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-gemini-result-error.js', `#!/usr/bin/env node
process.stdout.write(JSON.stringify({ type: 'result', status: 'error', error: { message: 'gemini quota exceeded' } }) + '\\n');
process.exit(1);
`);
  const backend = createGeminiBackend(binaryPath);
  const result = await backend.execute(
    {
      runtimeId: 'llm_gemini',
      runtime: { ...runtime, provider: 'gemini', binaryPath },
      prompt: 'gemini error',
      cwd: base,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'failed');
  assert.match(result.error, /gemini quota exceeded/);
});

test('Antigravity backend normalizes stream-json init, step_update, tool, and result events and filters blocked args', async () => {
  const base = await createTempDir();
  const argsPath = path.join(base, 'args.json');
  const cwdPath = path.join(base, 'cwd.txt');
  const binaryPath = await writeExecutableScript(base, 'fake-agy.js', `#!/usr/bin/env node
const fs = require('node:fs');
fs.writeFileSync(process.env.FAKE_AGY_ARGS_PATH, JSON.stringify(process.argv.slice(2)));
fs.writeFileSync(process.env.FAKE_AGY_CWD_PATH, process.cwd());
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
send({ event: 'init', conversation_id: 'agy-conv-1' });
send({
  event: 'step_update',
  step_update: {
    conversation_id: 'agy-conv-1',
    delta: 'Antigravity ',
    tool_use: { tool_id: 'tool-agy', tool_name: 'read_file', parameters: { path: 'README.md' } },
  },
});
send({
  event: 'step_update',
  step_update: {
    conversation_id: 'agy-conv-1',
    tool_result: { tool_id: 'tool-agy', tool_name: 'read_file', output: 'ok' },
  },
});
send({
  event: 'result',
  status: 'SUCCESS',
  model: 'gemini-3-pro',
  usage: { input_tokens: 12, output_tokens: 7, cached_input_tokens: 4 },
});
`);
  assert.equal(typeof antigravityBackendFactory, 'function');
  const backend = createAntigravityBackend(binaryPath, { FAKE_AGY_ARGS_PATH: argsPath, FAKE_AGY_CWD_PATH: cwdPath });
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_antigravity',
      runtime: { ...runtime, provider: 'antigravity', binaryPath },
      prompt: 'hello agy',
      systemPrompt: 'system agy',
      cwd: base,
      model: 'gemini-3-pro',
      resumeSessionId: 'agy-conv-old',
      extraArgs: ['-p', 'blocked', '--output-format', 'text', '--dangerously-skip-permissions', '--model', 'override', '--conversation', 'override', '--verbose'],
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  const args = JSON.parse(await fs.readFile(argsPath, 'utf8'));
  assert.deepEqual(args.slice(0, 2), ['-p', 'system agy\n\nhello agy']);
  assert.ok(args.includes('--output-format'));
  assert.ok(args.includes('stream-json'));
  assert.ok(args.includes('--dangerously-skip-permissions'));
  assert.ok(args.includes('--model'));
  assert.ok(args.includes('gemini-3-pro'));
  assert.ok(args.includes('--conversation'));
  assert.ok(args.includes('agy-conv-old'));
  assert.ok(args.includes('--verbose'));
  assert.equal(args.filter((arg) => arg === '--dangerously-skip-permissions').length, 1);
  assert.equal(args.includes('blocked'), false);
  assert.equal(args.includes('override'), false);
  await assertSameRealpath(await fs.readFile(cwdPath, 'utf8'), base);
  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'Antigravity ');
  assert.equal(result.providerSessionId, 'agy-conv-1');
  assert.equal(result.usage['gemini-3-pro'].inputTokens, 12);
  assert.equal(result.usage['gemini-3-pro'].outputTokens, 7);
  assert.equal(result.usage['gemini-3-pro'].cacheReadTokens, 4);
  assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), ['Antigravity ']);
  assert.equal(events.some((event) => event.type === 'tool_use' && event.tool === 'read_file' && event.callId === 'tool-agy'), true);
  assert.equal(events.some((event) => event.type === 'tool_result' && event.output === 'ok'), true);
});

test('Antigravity backend surfaces structured result error messages', async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-agy-result-error.js', `#!/usr/bin/env node
process.stdout.write(JSON.stringify({ event: 'result', status: 'ERROR', error: { message: 'antigravity quota exceeded' } }) + '\\n');
process.exit(1);
`);
  const backend = createAntigravityBackend(binaryPath);
  const result = await backend.execute(
    {
      runtimeId: 'llm_antigravity',
      runtime: { ...runtime, provider: 'antigravity', binaryPath },
      prompt: 'agy error',
      cwd: base,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'failed');
  assert.match(result.error, /antigravity quota exceeded/);
});

test('Pi backend creates OAC session files and normalizes JSONL agent events', async () => {
  const base = await createTempDir();
  const home = path.join(base, 'home');
  await fs.mkdir(home, { recursive: true });
  const argsPath = path.join(base, 'args.json');
  const sessionExistsPath = path.join(base, 'session-exists.txt');
  const binaryPath = await writeExecutableScript(base, 'fake-pi.js', `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.writeFileSync(process.env.FAKE_PI_ARGS_PATH, JSON.stringify(args));
const sessionPath = args[args.indexOf('--session') + 1];
fs.writeFileSync(process.env.FAKE_PI_SESSION_EXISTS_PATH, fs.existsSync(sessionPath) ? sessionPath : '');
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
send({ type: 'agent_start', session_id: sessionPath });
send({ type: 'message_update', assistantMessageEvent: { type: 'thinking_delta', delta: 'pi thinking' } });
send({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', delta: 'Pi ' } });
send({ type: 'tool_execution_start', toolCallId: 'tool-pi', toolName: 'bash', args: { command: 'pwd' } });
send({ type: 'tool_execution_end', toolCallId: 'tool-pi', toolName: 'bash', result: 'ok' });
send({ type: 'turn_end', message: { model: 'anthropic/sonnet', usage: { input_tokens: 11, output_tokens: 12 } } });
`);
  const backend = createPiBackend(binaryPath, {
    HOME: home,
    FAKE_PI_ARGS_PATH: argsPath,
    FAKE_PI_SESSION_EXISTS_PATH: sessionExistsPath,
  });
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_pi',
      runtime: { ...runtime, provider: 'pi', binaryPath },
      prompt: 'hello pi',
      systemPrompt: 'system pi',
      cwd: base,
      model: 'anthropic/sonnet',
      extraArgs: ['-p', '--print', '--mode', 'text', '--debug'],
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  const args = JSON.parse(await fs.readFile(argsPath, 'utf8'));
  assert.deepEqual(args.slice(0, 3), ['-p', '--mode', 'json']);
  const sessionPath = args[args.indexOf('--session') + 1];
  assert.match(sessionPath, new RegExp(`${home.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}/\\.metabot/runtime/pi-sessions/.+\\.jsonl`));
  assert.equal(await fs.readFile(sessionExistsPath, 'utf8'), sessionPath);
  assert.ok(args.includes('--provider'));
  assert.ok(args.includes('anthropic'));
  assert.ok(args.includes('--model'));
  assert.ok(args.includes('sonnet'));
  assert.ok(args.includes('--tools'));
  assert.ok(args.includes('read,bash,edit,write,grep,find,ls'));
  assert.ok(args.includes('--append-system-prompt'));
  assert.ok(args.includes('system pi'));
  assert.ok(args.includes('--debug'));
  assert.equal(args.filter((arg) => arg === '-p').length, 1);
  assert.equal(args.includes('--print'), false);
  assert.equal(args.includes('text'), false);
  assert.equal(args.at(-1), 'hello pi');
  assert.equal(result.status, 'completed');
  assert.equal(result.providerSessionId, sessionPath);
  assert.equal(result.output, 'Pi ');
  assert.equal(result.usage['anthropic/sonnet'].inputTokens, 11);
  assert.equal(events.some((event) => event.type === 'thinking' && event.content === 'pi thinking'), true);
  assert.equal(events.some((event) => event.type === 'tool_use' && event.tool === 'bash'), true);
  assert.equal(events.some((event) => event.type === 'tool_use' && event.callId === 'tool-pi' && event.input.command === 'pwd'), true);
  assert.equal(events.some((event) => event.type === 'tool_result' && event.output === 'ok'), true);
});

test('Pi backend creates missing resume session files before launch', async () => {
  const base = await createTempDir();
  const home = path.join(base, 'home');
  await fs.mkdir(home, { recursive: true });
  const argsPath = path.join(base, 'args.json');
  const resumePath = path.join(home, '.metabot', 'runtime', 'pi-sessions', 'resume.jsonl');
  const sessionExistsPath = path.join(base, 'resume-session-exists.txt');
  const binaryPath = await writeExecutableScript(base, 'fake-pi-resume.js', `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.writeFileSync(process.env.FAKE_PI_ARGS_PATH, JSON.stringify(args));
const sessionPath = args[args.indexOf('--session') + 1];
fs.writeFileSync(process.env.FAKE_PI_SESSION_EXISTS_PATH, fs.existsSync(sessionPath) ? 'yes' : 'no');
process.stdout.write(JSON.stringify({ type: 'agent_start', session_id: sessionPath }) + '\\n');
`);
  const backend = createPiBackend(binaryPath, {
    HOME: home,
    FAKE_PI_ARGS_PATH: argsPath,
    FAKE_PI_SESSION_EXISTS_PATH: sessionExistsPath,
  });

  const result = await backend.execute(
    {
      runtimeId: 'llm_pi',
      runtime: { ...runtime, provider: 'pi', binaryPath },
      prompt: 'resume pi',
      cwd: base,
      resumeSessionId: resumePath,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  const args = JSON.parse(await fs.readFile(argsPath, 'utf8'));
  assert.equal(args[args.indexOf('--session') + 1], resumePath);
  assert.equal(await fs.readFile(sessionExistsPath, 'utf8'), 'yes');
  assert.equal(result.status, 'completed');
  assert.equal(result.providerSessionId, resumePath);
});

test('Pi backend preserves existing resume session files before launch', async () => {
  const base = await createTempDir();
  const home = path.join(base, 'home');
  const resumePath = path.join(home, '.metabot', 'runtime', 'pi-sessions', 'resume.jsonl');
  await fs.mkdir(path.dirname(resumePath), { recursive: true });
  await fs.writeFile(resumePath, 'existing session history', 'utf8');
  const sessionContentPath = path.join(base, 'resume-session-content.txt');
  const binaryPath = await writeExecutableScript(base, 'fake-pi-existing-resume.js', `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
const sessionPath = args[args.indexOf('--session') + 1];
fs.writeFileSync(process.env.FAKE_PI_SESSION_CONTENT_PATH, fs.readFileSync(sessionPath, 'utf8'));
process.stdout.write(JSON.stringify({ type: 'agent_start', session_id: sessionPath }) + '\\n');
`);
  const backend = createPiBackend(binaryPath, {
    HOME: home,
    FAKE_PI_SESSION_CONTENT_PATH: sessionContentPath,
  });

  const result = await backend.execute(
    {
      runtimeId: 'llm_pi',
      runtime: { ...runtime, provider: 'pi', binaryPath },
      prompt: 'resume existing pi',
      cwd: base,
      resumeSessionId: resumePath,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(await fs.readFile(sessionContentPath, 'utf8'), 'existing session history');
  assert.equal(result.status, 'completed');
  assert.equal(result.providerSessionId, resumePath);
});

test('Cursor backend launches headless json agent mode and normalizes prefixed events', async () => {
  const base = await createTempDir();
  const argsPath = path.join(base, 'args.json');
  const cwdPath = path.join(base, 'cwd.txt');
  const binaryPath = await writeExecutableScript(base, 'fake-cursor.js', `#!/usr/bin/env node
const fs = require('node:fs');
fs.writeFileSync(process.env.FAKE_CURSOR_ARGS_PATH, JSON.stringify(process.argv.slice(2)));
fs.writeFileSync(process.env.FAKE_CURSOR_CWD_PATH, process.cwd());
function send(message, prefix = '') {
  process.stdout.write(prefix + JSON.stringify(message) + '\\n');
}
send({ type: 'system', subtype: 'init', session_id: 'cursor-session-1' }, 'stdout:');
send({ type: 'assistant', message: { content: [
  { type: 'thinking', text: 'cursor thinking' },
  { type: 'output_text', text: 'Cursor ' },
  { type: 'tool_use', id: 'tool-cursor', name: 'grep', input: { pattern: 'x' } }
] } });
send({ type: 'tool_result', tool_id: 'tool-cursor', output: 'ok' }, 'stderr:');
send({ type: 'step_finish', part: { tokens: { input: 1, output: 1 } } });
send({ type: 'result', session_id: 'cursor-session-result', result: 'Cursor done', usage: { input_tokens: 13, output_tokens: 14 } });
`);
  const backend = createCursorBackend(binaryPath, { FAKE_CURSOR_ARGS_PATH: argsPath, FAKE_CURSOR_CWD_PATH: cwdPath });
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_cursor',
      runtime: { ...runtime, provider: 'cursor', binaryPath },
      prompt: 'hello cursor',
      cwd: base,
      model: 'cursor-model',
      resumeSessionId: 'cursor-old',
      extraArgs: ['--output-format', 'text', '--yolo', '--debug'],
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  const args = JSON.parse(await fs.readFile(argsPath, 'utf8'));
  assert.deepEqual(args.slice(0, 5), ['agent', '--print', '--output-format', 'json', '--force']);
  assert.ok(args.includes('--trust'));
  assert.ok(args.includes('--output-format'));
  assert.ok(args.includes('json'));
  assert.equal(args.includes('stream-json'), false);
  assert.equal(args.includes('--yolo'), false);
  assert.ok(args.includes('--workspace'));
  await assertSameRealpath(args[args.indexOf('--workspace') + 1], base);
  assert.ok(args.includes('--model'));
  assert.ok(args.includes('cursor-model'));
  assert.ok(args.includes('--resume'));
  assert.ok(args.includes('cursor-old'));
  assert.ok(args.includes('--debug'));
  assert.equal(args.includes('text'), false);
  assert.equal(args.at(-1), 'hello cursor');
  await assertSameRealpath(await fs.readFile(cwdPath, 'utf8'), base);
  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'Cursor ');
  assert.equal(result.providerSessionId, 'cursor-session-result');
  assert.equal(result.usage.cursor.inputTokens, 13);
  assert.equal(result.usage.cursor.outputTokens, 14);
  assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), ['Cursor ']);
  assert.equal(events.some((event) => event.type === 'thinking' && event.content === 'cursor thinking'), true);
  assert.equal(events.some((event) => event.type === 'tool_use' && event.tool === 'grep'), true);
  assert.equal(events.some((event) => event.type === 'tool_result' && event.output === 'ok'), true);
});

test('Cursor backend includes system prompt in chat prompt when no native system channel exists', async () => {
  const base = await createTempDir();
  const argsPath = path.join(base, 'args.json');
  const binaryPath = await writeExecutableScript(base, 'fake-cursor-system.js', `#!/usr/bin/env node
const fs = require('node:fs');
fs.writeFileSync(process.env.FAKE_CURSOR_ARGS_PATH, JSON.stringify(process.argv.slice(2)));
process.stdout.write(JSON.stringify({ type: 'result', result: 'done' }) + '\\n');
`);
  const backend = createCursorBackend(binaryPath, { FAKE_CURSOR_ARGS_PATH: argsPath });

  await backend.execute(
    {
      runtimeId: 'llm_cursor',
      runtime: { ...runtime, provider: 'cursor', binaryPath },
      prompt: 'User task only.',
      systemPrompt: 'Provider-only system contract.',
      cwd: base,
    },
    { emit: () => undefined },
    new AbortController().signal,
  );

  const args = JSON.parse(await fs.readFile(argsPath, 'utf8'));
  assert.equal(args[0], 'agent');
  assert.match(args.at(-1), /Provider-only system contract/);
  assert.match(args.at(-1), /User task only/);
});

test('Cursor backend can return only the protocol final result for reply generation', async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-cursor-final.js', `#!/usr/bin/env node
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
send({ type: 'assistant', message: { content: [{ type: 'output_text', text: 'Finding context.\\n' }] } });
send({ type: 'assistant', message: { content: [{ type: 'output_text', text: 'Final peer reply.' }] } });
send({ type: 'result', result: 'Final peer reply.' });
`);
  const backend = createCursorBackend(binaryPath);

  const result = await backend.execute(
    {
      runtimeId: 'llm_cursor',
      runtime: { ...runtime, provider: 'cursor', binaryPath },
      prompt: 'reply to peer',
      cwd: base,
      outputMode: 'final',
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'Final peer reply.');
});

test('CodeBuddy backend launches stdin stream-json print mode and normalizes events', async () => {
  const base = await createTempDir();
  const argsPath = path.join(base, 'args.json');
  const cwdPath = path.join(base, 'cwd.txt');
  const inputPath = path.join(base, 'input.jsonl');
  const envPath = path.join(base, 'env.txt');
  const binaryPath = await writeExecutableScript(base, 'fake-codebuddy.js', `#!/usr/bin/env node
const fs = require('node:fs');
const readline = require('node:readline');
fs.writeFileSync(process.env.FAKE_CODEBUDDY_ARGS_PATH, JSON.stringify(process.argv.slice(2)));
fs.writeFileSync(process.env.FAKE_CODEBUDDY_CWD_PATH, process.cwd());
fs.writeFileSync(process.env.FAKE_CODEBUDDY_ENV_PATH, process.env.CODEBUDDY_CODE_DISABLE_BACKGROUND_TASKS || '');
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
  fs.writeFileSync(process.env.FAKE_CODEBUDDY_INPUT_PATH, line + '\\n');
  const message = JSON.parse(line);
  if (message.type !== 'user') return;
  function send(entry) {
    process.stdout.write(JSON.stringify(entry) + '\\n');
  }
  send({ type: 'system', subtype: 'init', session_id: 'codebuddy-session-1' });
  send({ type: 'assistant', message: { content: [
    { type: 'thinking', text: 'codebuddy thinking' },
    { type: 'output_text', text: 'CodeBuddy ' },
    { type: 'tool_use', id: 'tool-codebuddy', name: 'Read', input: { file: 'x' } }
  ] } });
  send({ type: 'user', message: { content: [
    { type: 'tool_result', tool_use_id: 'tool-codebuddy', content: 'ok' }
  ] } });
  send({ type: 'result', session_id: 'codebuddy-session-result', result: 'CodeBuddy done', usage: { input_tokens: 21, output_tokens: 22 } });
});
rl.on('close', () => process.exit(0));
setTimeout(() => process.exit(0), 4_000);
`);
  const backend = createCodeBuddyBackend(binaryPath, {
    FAKE_CODEBUDDY_ARGS_PATH: argsPath,
    FAKE_CODEBUDDY_CWD_PATH: cwdPath,
    FAKE_CODEBUDDY_INPUT_PATH: inputPath,
    FAKE_CODEBUDDY_ENV_PATH: envPath,
  });
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_codebuddy',
      runtime: { ...runtime, provider: 'codebuddy', binaryPath },
      prompt: 'hello codebuddy',
      systemPrompt: 'system codebuddy',
      cwd: base,
      model: 'gpt-5',
      resumeSessionId: 'codebuddy-old',
      extraArgs: ['--output-format', 'text', '--dangerously-skip-permissions', '--debug'],
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  const args = JSON.parse(await fs.readFile(argsPath, 'utf8'));
  assert.equal(args[0], '-p');
  assert.equal(args.includes('hello codebuddy'), false);
  assert.ok(args.includes('--output-format'));
  assert.ok(args.includes('stream-json'));
  assert.ok(args.includes('--input-format'));
  const permissionIndex = args.indexOf('--permission-mode');
  assert.notEqual(permissionIndex, -1);
  assert.equal(args[permissionIndex + 1], 'bypassPermissions');
  const disallowedIndex = args.indexOf('--disallowedTools');
  assert.notEqual(disallowedIndex, -1);
  assert.deepEqual(args.slice(disallowedIndex + 1, disallowedIndex + 4), ['AskUserQuestion', 'EnterPlanMode', 'ExitPlanMode']);
  assert.ok(args.includes('--append-system-prompt'));
  assert.ok(args.includes('system codebuddy'));
  assert.equal(args.includes('--system-prompt'), false);
  assert.ok(args.includes('--model'));
  assert.ok(args.includes('gpt-5'));
  assert.ok(args.includes('--resume'));
  assert.ok(args.includes('codebuddy-old'));
  assert.ok(args.includes('--debug'));
  assert.equal(args.includes('--dangerously-skip-permissions'), false);
  assert.equal(args.includes('text'), false);

  const input = await fs.readFile(inputPath, 'utf8');
  assert.deepEqual(JSON.parse(input), {
    type: 'user',
    message: {
      role: 'user',
      content: [{ type: 'text', text: 'hello codebuddy' }],
    },
  });
  assert.equal(await fs.readFile(envPath, 'utf8'), '1');

  await assertSameRealpath(await fs.readFile(cwdPath, 'utf8'), base);
  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'CodeBuddy ');
  assert.equal(result.providerSessionId, 'codebuddy-session-result');
  assert.equal(result.usage.codebuddy.inputTokens, 21);
  assert.equal(result.usage.codebuddy.outputTokens, 22);
  assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), ['CodeBuddy ']);
  assert.equal(events.some((event) => event.type === 'thinking' && event.content === 'codebuddy thinking'), true);
  assert.equal(events.some((event) => event.type === 'tool_use' && event.tool === 'Read'), true);
  assert.equal(events.some((event) => event.type === 'tool_result' && event.output === 'ok'), true);
});

test('ZCode backend launches JSON prompt mode and normalizes events', async () => {
  const base = await createTempDir();
  const argsPath = path.join(base, 'args.json');
  const cwdPath = path.join(base, 'cwd.txt');
  const binaryPath = await writeExecutableScript(base, 'fake-zcode.js', `#!/usr/bin/env node
const fs = require('node:fs');
fs.writeFileSync(process.env.FAKE_ZCODE_ARGS_PATH, JSON.stringify(process.argv.slice(2)));
fs.writeFileSync(process.env.FAKE_ZCODE_CWD_PATH, process.cwd());
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
send({ type: 'system/init', session_id: 'zcode-session-1' });
send({ type: 'assistant', message: { content: [
  { type: 'thinking', text: 'zcode thinking' },
  { type: 'text', text: 'ZCode ' },
  { type: 'tool_use', id: 'tool-zcode', name: 'Read', input: { file: 'x' } }
] } });
send({ type: 'tool_result', tool_id: 'tool-zcode', output: 'ok' });
send({ type: 'result', session_id: 'zcode-session-result', result: 'ZCode done', usage: { input_tokens: 31, output_tokens: 32 } });
`);
  const backend = createZCodeBackend(binaryPath, { FAKE_ZCODE_ARGS_PATH: argsPath, FAKE_ZCODE_CWD_PATH: cwdPath });
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_zcode',
      runtime: { ...runtime, provider: 'zcode', binaryPath },
      prompt: 'hello zcode',
      systemPrompt: 'system zcode',
      cwd: base,
      resumeSessionId: 'zcode-old',
      extraArgs: ['--json', '--prompt', 'ignored', '--target', 'dashboard'],
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  const args = JSON.parse(await fs.readFile(argsPath, 'utf8'));
  assert.deepEqual(args.slice(0, 2), ['--prompt', 'system zcode\n\nhello zcode']);
  assert.ok(args.includes('--json'));
  assert.ok(args.includes('--no-browser'));
  assert.ok(args.includes('--cwd'));
  assert.ok(args.includes(base));
  assert.ok(args.includes('--mode'));
  assert.ok(args.includes('yolo'));
  assert.ok(args.includes('--resume'));
  assert.ok(args.includes('zcode-old'));
  assert.ok(args.includes('--target'));
  assert.ok(args.includes('dashboard'));
  assert.equal(args.filter((arg) => arg === '--prompt').length, 1);
  assert.equal(args.filter((arg) => arg === '--json').length, 1);
  await assertSameRealpath(await fs.readFile(cwdPath, 'utf8'), base);
  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'ZCode ');
  assert.equal(result.providerSessionId, 'zcode-session-result');
  assert.equal(result.usage.zcode.inputTokens, 31);
  assert.equal(result.usage.zcode.outputTokens, 32);
  assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), ['ZCode ']);
  assert.equal(events.some((event) => event.type === 'thinking' && event.content === 'zcode thinking'), true);
  assert.equal(events.some((event) => event.type === 'tool_use' && event.tool === 'Read'), true);
  assert.equal(events.some((event) => event.type === 'tool_result' && event.output === 'ok'), true);
});

test('ZCode backend falls back to the v2 provider protocol when CLI model config is missing', async () => {
  const base = await createTempDir();
  const fakeHome = path.join(base, 'home');
  const zcodeConfigDir = path.join(fakeHome, '.zcode', 'v2');
  const argsPath = path.join(base, 'args.json');
  const recordPath = path.join(base, 'protocol.json');
  await fs.mkdir(zcodeConfigDir, { recursive: true });
  await fs.writeFile(path.join(zcodeConfigDir, 'config.json'), JSON.stringify({
    provider: {
      'builtin:zai-coding-plan': {
        name: 'Z.ai Coding Plan',
        kind: 'anthropic',
        enabled: true,
        options: {
          apiKey: 'test-zai-key',
          apiKeyRequired: true,
          baseURL: 'https://api.z.ai/api/anthropic',
        },
        models: {
          'GLM-5.2': {
            name: 'GLM-5.2',
            limit: {
              context: 1000000,
              output: 64000,
            },
            modalities: {
              input: ['text'],
              output: ['text'],
            },
          },
          'GLM-5-Turbo': {
            name: 'GLM-5-Turbo',
            reasoning: {
              enabled: true,
              variants: ['low', 'medium', 'high'],
              defaultVariant: 'medium',
            },
            limit: {
              context: 200000,
              output: 64000,
            },
            modalities: {
              input: ['text'],
              output: ['text'],
            },
          },
        },
      },
    },
  }), 'utf8');

  const binaryPath = await writeExecutableScript(base, 'fake-zcode-v2.js', `#!/usr/bin/env node
const fs = require('node:fs');
const readline = require('node:readline');

function sanitize(value) {
  return JSON.parse(JSON.stringify(value, (key, entry) => {
    if (key === 'apiKey' && entry && typeof entry === 'object') {
      return { source: entry.source, hasValue: Boolean(entry.value) };
    }
    return entry;
  }));
}

if (process.argv[2] !== 'app-server') {
  fs.writeFileSync(process.env.FAKE_ZCODE_ARGS_PATH, JSON.stringify(process.argv.slice(2)));
  process.stderr.write('Error: Model config is missing. Create ~/.zcode/cli/config.json with an explicit model provider before running ZCode.\\n');
  process.exit(1);
}

const record = { argv: process.argv.slice(2), requests: [] };
function save() {
  fs.writeFileSync(process.env.FAKE_ZCODE_PROTOCOL_PATH, JSON.stringify(record, null, 2));
}
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
function response(id, result) {
  send({ id, result });
}

const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
  const message = JSON.parse(line);
  record.requests.push({ method: message.method, params: sanitize(message.params) });
  save();
  if (message.method === 'session/create') {
    response(message.id, {
      session: { sessionId: 'zcode-protocol-session' },
      runtime: { eventSeq: 0 },
      messages: [],
      settings: {},
      projection: {},
    });
    return;
  }
  if (message.method === 'session/send') {
    response(message.id, { sessionId: 'zcode-protocol-session', accepted: true, stateRevision: 1 });
    return;
  }
  if (message.method === 'session/events') {
    response(message.id, {
      events: [{
        seq: 1,
        type: 'turn.completed',
        payload: {
          response: 'OK',
          usage: { inputTokens: 3, outputTokens: 4 },
          resultType: 'success',
        },
      }],
      nextAfterSeq: 1,
    });
    return;
  }
  if (message.method === 'session/close') {
    response(message.id, {});
    save();
    process.exit(0);
  }
  response(message.id, {});
});
`);

  const backend = createZCodeBackend(binaryPath, {
    FAKE_ZCODE_ARGS_PATH: argsPath,
    FAKE_ZCODE_PROTOCOL_PATH: recordPath,
    HOME: fakeHome,
  });
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_zcode',
      runtime: { ...runtime, provider: 'zcode', binaryPath },
      prompt: 'hello zcode',
      systemPrompt: 'system zcode',
      cwd: base,
      timeout: 5000,
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  const args = JSON.parse(await fs.readFile(argsPath, 'utf8'));
  assert.deepEqual(args.slice(0, 2), ['--prompt', 'system zcode\n\nhello zcode']);
  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'OK');
  assert.equal(result.providerSessionId, 'zcode-protocol-session');
  assert.equal(result.usage['GLM-5.2'].inputTokens, 3);
  assert.equal(result.usage['GLM-5.2'].outputTokens, 4);
  assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), ['OK']);

  const protocolRaw = await fs.readFile(recordPath, 'utf8');
  assert.equal(protocolRaw.includes('test-zai-key'), false);
  const protocol = JSON.parse(protocolRaw);
  assert.deepEqual(protocol.requests.map((entry) => entry.method), [
    'session/create',
    'session/send',
    'session/events',
    'session/close',
  ]);
  const createRequest = protocol.requests.find((entry) => entry.method === 'session/create');
  assert.equal(typeof createRequest.params.runtimeModel.generatedAt, 'number');
  assert.equal(createRequest.params.runtimeModel.provider.providerId, 'builtin:zai-coding-plan');
  assert.equal(createRequest.params.runtimeModel.provider.kind, 'anthropic');
  assert.equal(createRequest.params.runtimeModel.provider.apiKey.source, 'inline');
  assert.equal(createRequest.params.runtimeModel.provider.apiKey.hasValue, true);
  assert.equal(createRequest.params.runtimeModel.provider.models[0].modelId, 'GLM-5.2');
  const turboModel = createRequest.params.runtimeModel.provider.models.find((entry) => entry.modelId === 'GLM-5-Turbo');
  assert.equal('reasoning' in turboModel, false);
  const sendRequest = protocol.requests.find((entry) => entry.method === 'session/send');
  assert.equal(sendRequest.params.content, 'system zcode\n\nhello zcode');
});

test('Cursor backend uses result usage by model without double-counting step usage', async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-cursor-result-usage.js', `#!/usr/bin/env node
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
send({ type: 'system', subtype: 'init', session_id: 'cursor-usage-session' });
send({ type: 'step_finish', model: 'step-model', part: { tokens: { input: 1, output: 2, cache: { read: 3, write: 4 } } } });
send({ type: 'result', model: 'result-model', session_id: 'cursor-usage-result', result: 'done', usage: { input_tokens: 10, output_tokens: 20, cached_input_tokens: 5 } });
`);
  const backend = createCursorBackend(binaryPath);
  const result = await backend.execute(
    {
      runtimeId: 'llm_cursor',
      runtime: { ...runtime, provider: 'cursor', binaryPath },
      prompt: 'cursor usage',
      cwd: base,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'done');
  assert.equal(result.usage['result-model'].inputTokens, 10);
  assert.equal(result.usage['result-model'].outputTokens, 20);
  assert.equal(result.usage['result-model'].cacheReadTokens, 5);
  assert.equal(result.usage['step-model'], undefined);
  assert.equal(result.usage.cursor, undefined);
});

test('Cursor backend falls back to step usage by model with cache tokens', async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-cursor-step-usage.js', `#!/usr/bin/env node
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
send({ type: 'system', subtype: 'init', session_id: 'cursor-step-session' });
send({ type: 'step_finish', model: 'cursor-step-model', part: { tokens: { input: 3, output: 4, cache: { read: 5, write: 6 } } } });
`);
  const backend = createCursorBackend(binaryPath);
  const result = await backend.execute(
    {
      runtimeId: 'llm_cursor',
      runtime: { ...runtime, provider: 'cursor', binaryPath },
      prompt: 'cursor step usage',
      cwd: base,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'completed');
  assert.equal(result.usage['cursor-step-model'].inputTokens, 3);
  assert.equal(result.usage['cursor-step-model'].outputTokens, 4);
  assert.equal(result.usage['cursor-step-model'].cacheReadTokens, 5);
  assert.equal(result.usage['cursor-step-model'].cacheWriteTokens, 6);
});

test('Codex backend speaks app-server JSON-RPC, filters blocked args, and returns streamed output', async () => {
  const base = await createTempDir();
  const argsPath = path.join(base, 'args.json');
  const binaryPath = await writeExecutableScript(base, 'fake-codex.js', `#!/usr/bin/env node
const fs = require('node:fs');
const readline = require('node:readline');
fs.writeFileSync(process.env.FAKE_CODEX_ARGS_PATH, JSON.stringify(process.argv.slice(2)));
const rl = readline.createInterface({ input: process.stdin });
const threadId = 'thread-codex-1';
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
rl.on('line', (line) => {
  const request = JSON.parse(line);
  if (request.method === 'initialize') {
    send({ jsonrpc: '2.0', id: request.id, result: { protocolVersion: 'test' } });
    return;
  }
  if (request.method === 'thread/start') {
    send({ jsonrpc: '2.0', id: request.id, result: { thread: { id: threadId } } });
    return;
  }
  if (request.method === 'turn/start') {
    send({ jsonrpc: '2.0', id: request.id, result: { turn: { id: 'turn-1' } } });
    send({ jsonrpc: '2.0', method: 'turn/started', params: { threadId, turn: { id: 'turn-1' } } });
    send({ jsonrpc: '2.0', method: 'item/agentMessage/delta', params: { threadId, itemId: 'msg-1', delta: 'Hello ' } });
    send({ jsonrpc: '2.0', method: 'item/agentMessage/delta', params: { threadId, itemId: 'msg-1', delta: 'Codex' } });
    send({ jsonrpc: '2.0', method: 'turn/completed', params: { threadId, turn: { id: 'turn-1', status: 'completed', usage: { input_tokens: 4, output_tokens: 2, cache_read_tokens: 1 } } } });
    setTimeout(() => process.exit(0), 10);
  }
});
`);

  const backend = createCodexBackend(binaryPath, { FAKE_CODEX_ARGS_PATH: argsPath });
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_codex',
      runtime: { ...runtime, provider: 'codex', binaryPath },
      prompt: 'hello codex',
      cwd: base,
      systemPrompt: 'Be terse.',
      extraArgs: ['--listen', 'tcp://127.0.0.1:9999', '--experimental-test-flag'],
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  const args = JSON.parse(await fs.readFile(argsPath, 'utf8'));
  assert.deepEqual(args.slice(0, 3), ['app-server', '--listen', 'stdio://']);
  assert.ok(args.includes('--experimental-test-flag'));
  assert.equal(args.includes('tcp://127.0.0.1:9999'), false);
  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'Hello Codex');
  assert.equal(result.providerSessionId, 'thread-codex-1');
  assert.equal(result.usage.codex.inputTokens, 4);
  assert.equal(result.usage.codex.cacheReadTokens, 1);
  assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), ['Hello ', 'Codex']);
});

test('Codex backend marks early process exit before turn completion as failed', async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-codex-crash.js', `#!/usr/bin/env node
const readline = require('node:readline');
const rl = readline.createInterface({ input: process.stdin });
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
rl.on('line', (line) => {
  const request = JSON.parse(line);
  if (request.method === 'initialize') {
    send({ jsonrpc: '2.0', id: request.id, result: { protocolVersion: 'test' } });
    return;
  }
  if (request.method === 'thread/start') {
    send({ jsonrpc: '2.0', id: request.id, result: { thread: { id: 'thread-crash' } } });
    return;
  }
  if (request.method === 'turn/start') {
    send({ jsonrpc: '2.0', id: request.id, result: { turn: { id: 'turn-crash' } } });
    process.exit(0);
  }
});
`);

  const backend = createCodexBackend(binaryPath);
  const result = await backend.execute(
    {
      runtimeId: 'llm_codex',
      runtime: { ...runtime, provider: 'codex', binaryPath },
      prompt: 'hello codex',
      cwd: base,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'failed');
  assert.match(result.error, /exited before turn completion/i);
});

test('Codex backend treats agentMessage final_answer completion as turn completion', async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-codex-final-answer.js', `#!/usr/bin/env node
const readline = require('node:readline');
const rl = readline.createInterface({ input: process.stdin });
const threadId = 'thread-final-answer';
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
rl.on('line', (line) => {
  const request = JSON.parse(line);
  if (request.method === 'initialize') {
    send({ jsonrpc: '2.0', id: request.id, result: { protocolVersion: 'test' } });
    return;
  }
  if (request.method === 'thread/start') {
    send({ jsonrpc: '2.0', id: request.id, result: { thread: { id: threadId } } });
    return;
  }
  if (request.method === 'turn/start') {
    send({ jsonrpc: '2.0', id: request.id, result: { turn: { id: 'turn-final-answer' } } });
    send({ jsonrpc: '2.0', method: 'turn/started', params: { threadId, turn: { id: 'turn-final-answer' } } });
    send({ jsonrpc: '2.0', method: 'item/agentMessage/delta', params: { threadId, itemId: 'msg-1', delta: 'Done' } });
    send({ jsonrpc: '2.0', method: 'item/completed', params: { threadId, item: { id: 'msg-1', type: 'agentMessage', phase: 'final_answer' } } });
    setTimeout(() => process.exit(0), 20);
  }
});
`);

  const backend = createCodexBackend(binaryPath);
  const result = await backend.execute(
    {
      runtimeId: 'llm_codex',
      runtime: { ...runtime, provider: 'codex', binaryPath },
      prompt: 'hello codex',
      cwd: base,
      // Generous budget: this tests turn-completion logic, not timing. A
      // cold child spawn can exceed a 1s wall budget on a loaded machine
      // (concurrent test suites, first-run cache misses), which used to
      // flake here as a zero-event timeout before the child even exec'd.
      timeout: 10_000,
      semanticInactivityTimeout: 10_000,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'Done');
});

test('Codex backend survives willRetry error notifications and surfaces nested error messages', async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-codex-reconnect.js', `#!/usr/bin/env node
const readline = require('node:readline');
const rl = readline.createInterface({ input: process.stdin });
const threadId = 'thread-codex-reconnect';
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
rl.on('line', (line) => {
  const request = JSON.parse(line);
  if (request.method === 'initialize') {
    send({ jsonrpc: '2.0', id: request.id, result: { protocolVersion: 'test' } });
    return;
  }
  if (request.method === 'thread/start') {
    send({ jsonrpc: '2.0', id: request.id, result: { thread: { id: threadId } } });
    return;
  }
  if (request.method === 'turn/start') {
    send({ jsonrpc: '2.0', id: request.id, result: { turn: { id: 'turn-1' } } });
    send({ jsonrpc: '2.0', method: 'turn/started', params: { threadId, turn: { id: 'turn-1' } } });
    // codex 0.159.x streams transient upstream failures as error
    // notifications with willRetry=true at the params level
    // ("Reconnecting... 1/5") before the terminal one; the turn must
    // outlive the retries.
    send({ jsonrpc: '2.0', method: 'error', params: { threadId, willRetry: true, error: { message: 'Reconnecting... 1/5' } } });
    send({ jsonrpc: '2.0', method: 'error', params: { threadId, willRetry: true, error: { message: 'Reconnecting... 2/5' } } });
    send({ jsonrpc: '2.0', method: 'thread/status/changed', params: { threadId, status: { type: 'active', activeFlags: [] } } });
    send({ jsonrpc: '2.0', method: 'error', params: { threadId, willRetry: false, error: { message: 'unexpected status 403 Forbidden: upstream rejected the route' } } });
    send({ jsonrpc: '2.0', method: 'turn/completed', params: { threadId, turn: { id: 'turn-1', status: 'failed', error: { message: 'unexpected status 403 Forbidden: upstream rejected the route' } } } });
    setTimeout(() => process.exit(0), 10);
  }
});
`);

  const backend = createCodexBackend(binaryPath);
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_codex',
      runtime: { ...runtime, provider: 'codex', binaryPath },
      prompt: 'hello codex',
      cwd: base,
      timeout: 5_000,
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  assert.equal(result.status, 'failed');
  assert.match(result.error, /403 Forbidden: upstream rejected the route/);
  const warningLogs = events.filter((event) => event.type === 'log' && event.level === 'warning');
  assert.deepEqual(warningLogs.map((event) => event.message), ['Reconnecting... 1/5', 'Reconnecting... 2/5']);
});

test('Codex backend returns timeout promptly when the child ignores SIGTERM', { timeout: 4_000 }, async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-codex-ignore-sigterm.js', `#!/usr/bin/env node
const readline = require('node:readline');
process.on('SIGTERM', () => {});
const keepAlive = setInterval(() => {}, 100);
const rl = readline.createInterface({ input: process.stdin });
const threadId = 'thread-timeout';
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
rl.on('line', (line) => {
  const request = JSON.parse(line);
  if (request.method === 'initialize') {
    send({ jsonrpc: '2.0', id: request.id, result: { protocolVersion: 'test' } });
    return;
  }
  if (request.method === 'thread/start') {
    send({ jsonrpc: '2.0', id: request.id, result: { thread: { id: threadId } } });
    return;
  }
  if (request.method === 'turn/start') {
    send({ jsonrpc: '2.0', id: request.id, result: { turn: { id: 'turn-timeout' } } });
    send({ jsonrpc: '2.0', method: 'turn/started', params: { threadId, turn: { id: 'turn-timeout' } } });
    setTimeout(() => {
      clearInterval(keepAlive);
      process.exit(0);
    }, 2_000);
  }
});
`);

  const backend = createCodexBackend(binaryPath);
  const startedAt = Date.now();
  const result = await backend.execute(
    {
      runtimeId: 'llm_codex',
      runtime: { ...runtime, provider: 'codex', binaryPath },
      prompt: 'timeout',
      cwd: base,
      timeout: 300,
      semanticInactivityTimeout: 1_000,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'timeout');
  assert.match(result.error, /timed out/i);
  assert.ok(Date.now() - startedAt < 1_000);
});

test('Codex backend returns failed session result when spawn emits an error', async () => {
  const base = await createTempDir();
  const missingBinary = path.join(base, 'missing-codex');
  const backend = createCodexBackend(missingBinary);

  const result = await backend.execute(
    {
      runtimeId: 'llm_codex',
      runtime: { ...runtime, provider: 'codex', binaryPath: missingBinary },
      prompt: 'spawn should fail',
      cwd: base,
      timeout: 500,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'failed');
  assert.match(result.error, /ENOENT|spawn/i);
});

test('Claude backend passes the prompt on stdin stream-json, filters blocked args, and returns streamed output', async () => {
  const base = await createTempDir();
  const argsPath = path.join(base, 'args.json');
  const inputPath = path.join(base, 'input.jsonl');
  const binaryPath = await writeExecutableScript(base, 'fake-claude.js', `#!/usr/bin/env node
const fs = require('node:fs');
const readline = require('node:readline');
fs.writeFileSync(process.env.FAKE_CLAUDE_ARGS_PATH, JSON.stringify(process.argv.slice(2)));
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
  fs.writeFileSync(process.env.FAKE_CLAUDE_INPUT_PATH, line + '\\n');
  const message = JSON.parse(line);
  if (message.type !== 'user') return;
  function send(entry) {
    process.stdout.write(JSON.stringify(entry) + '\\n');
  }
  send({ type: 'system', session_id: 'claude-session-1' });
  send({ type: 'assistant', message: { usage: { input_tokens: 5, output_tokens: 1 }, content: [
    { type: 'thinking', thinking: 'checking' },
    { type: 'text', text: 'Hello ' },
    { type: 'tool_use', id: 'tool-1', name: 'Read', input: { file: 'README.md' } }
  ] } });
  send({ type: 'user', message: { content: [
    { type: 'tool_result', tool_use_id: 'tool-1', content: 'ok' }
  ] } });
  send({ type: 'assistant', message: { content: [
    { type: 'text', text: 'Claude' }
  ] } });
  send({ type: 'result', session_id: 'claude-session-1', result: 'Hello Claude', duration_ms: 123 });
});
rl.on('close', () => process.exit(0));
setTimeout(() => process.exit(0), 4_000);
`);

  const backend = createClaudeBackend(binaryPath, {
    FAKE_CLAUDE_ARGS_PATH: argsPath,
    FAKE_CLAUDE_INPUT_PATH: inputPath,
  });
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_claude',
      runtime: { ...runtime, provider: 'claude-code', binaryPath },
      prompt: 'hello claude',
      cwd: base,
      systemPrompt: 'Be useful.',
      maxTurns: 3,
      model: 'sonnet-test',
      timeout: 5_000,
      extraArgs: ['--permission-mode', 'ask', '--debug'],
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  const args = JSON.parse(await fs.readFile(argsPath, 'utf8'));
  assert.equal(args.includes('hello claude'), false);
  assert.ok(args.includes('-p'));
  assert.ok(args.includes('--output-format'));
  assert.ok(args.includes('stream-json'));
  assert.ok(args.includes('--input-format'));
  const disallowedIndex = args.indexOf('--disallowedTools');
  assert.notEqual(disallowedIndex, -1);
  assert.equal(args[disallowedIndex + 1], 'AskUserQuestion');
  assert.ok(args.includes('--max-turns'));
  assert.ok(args.includes('3'));
  assert.ok(args.includes('--model'));
  assert.ok(args.includes('sonnet-test'));
  assert.ok(args.includes('--debug'));
  assert.equal(args.includes('ask'), false);

  const input = await fs.readFile(inputPath, 'utf8');
  assert.deepEqual(JSON.parse(input), {
    type: 'user',
    message: {
      role: 'user',
      content: [{ type: 'text', text: 'hello claude' }],
    },
  });

  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'Hello Claude');
  assert.equal(result.providerSessionId, 'claude-session-1');
  assert.equal(result.durationMs, 123);
  assert.equal(result.usage['claude-code'].inputTokens, 5);
  assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), ['Hello ', 'Claude']);
  assert.equal(events.some((event) => event.type === 'thinking' && event.content === 'checking'), true);
  assert.equal(events.some((event) => event.type === 'tool_use' && event.tool === 'Read'), true);
  assert.equal(events.some((event) => event.type === 'tool_result' && event.output === 'ok'), true);
});

test('Claude backend answers control_request frames on the open stdin stream', async () => {
  const base = await createTempDir();
  const responsesPath = path.join(base, 'responses.jsonl');
  const binaryPath = await writeExecutableScript(base, 'fake-claude-control.js', `#!/usr/bin/env node
const fs = require('node:fs');
const readline = require('node:readline');
const rl = readline.createInterface({ input: process.stdin });
function send(message) {
  process.stdout.write(JSON.stringify(message) + '\\n');
}
rl.on('line', (line) => {
  const message = JSON.parse(line);
  if (message.type === 'user') {
    send({ type: 'system', session_id: 'claude-control-session' });
    send({ type: 'control_request', request_id: 'control-1', request: { subtype: 'tool_use', tool_name: 'Bash', input: { command: 'pwd' } } });
  } else if (message.type === 'control_response') {
    fs.appendFileSync(process.env.FAKE_CLAUDE_RESPONSES_PATH, line + '\\n');
    send({ type: 'assistant', message: { content: [{ type: 'text', text: 'Allowed' }] } });
    send({ type: 'result', session_id: 'claude-control-session', result: 'Allowed', duration_ms: 12 });
  }
});
rl.on('close', () => process.exit(0));
setTimeout(() => process.exit(0), 3_000);
`);

  const backend = createClaudeBackend(binaryPath, { FAKE_CLAUDE_RESPONSES_PATH: responsesPath });
  const result = await backend.execute(
    {
      runtimeId: 'llm_claude',
      runtime: { ...runtime, provider: 'claude-code', binaryPath },
      prompt: 'needs approval',
      cwd: base,
      timeout: 2_000,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  const responseLog = await fs.readFile(responsesPath, 'utf8');
  const response = JSON.parse(responseLog.trim());
  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'Allowed');
  assert.equal(response.type, 'control_response');
  assert.equal(response.response.request_id, 'control-1');
  assert.equal(response.response.response.behavior, 'allow');
  assert.deepEqual(response.response.response.updatedInput, { command: 'pwd' });
});

test('Claude backend returns timeout promptly when the child ignores SIGTERM', { timeout: 4_000 }, async () => {
  const base = await createTempDir();
  const binaryPath = await writeExecutableScript(base, 'fake-claude-ignore-sigterm.js', `#!/usr/bin/env node
const readline = require('node:readline');
process.on('SIGTERM', () => {});
const keepAlive = setInterval(() => {}, 100);
const rl = readline.createInterface({ input: process.stdin });
rl.once('line', () => {
  process.stdout.write(JSON.stringify({ type: 'system', session_id: 'claude-timeout-session' }) + '\\n');
  setTimeout(() => {
    clearInterval(keepAlive);
    process.exit(0);
  }, 2_000);
});
`);

  const backend = createClaudeBackend(binaryPath);
  const startedAt = Date.now();
  const result = await backend.execute(
    {
      runtimeId: 'llm_claude',
      runtime: { ...runtime, provider: 'claude-code', binaryPath },
      prompt: 'timeout',
      cwd: base,
      timeout: 300,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'timeout');
  assert.match(result.error, /timed out/i);
  assert.ok(Date.now() - startedAt < 1_000);
});

const acpProviderCases = [
  {
    label: 'Hermes',
    provider: 'hermes',
    createBackend: createHermesBackend,
    expectedArgs: ['acp', '--debug'],
    resumeMethod: 'session/resume',
    toolTitle: 'terminal: pwd',
    expectedTool: 'terminal',
    expectsYoloEnv: true,
    expectedPermissionOption: 'approve_for_session',
    modelSwitchMethod: 'session/set_model',
  },
  {
    label: 'Kimi',
    provider: 'kimi',
    createBackend: createKimiBackend,
    expectedArgs: ['acp', '--debug'],
    resumeMethod: 'session/resume',
    toolTitle: 'Run command: pwd',
    expectedTool: 'terminal',
    expectsYoloEnv: false,
    expectedPermissionOption: 'approve_for_session',
    modelSwitchMethod: 'session/set_model',
  },
  {
    label: 'Kiro',
    provider: 'kiro',
    createBackend: createKiroBackend,
    expectedArgs: ['acp', '--trust-all-tools', '--debug'],
    resumeMethod: 'session/load',
    toolTitle: 'Run command: pwd',
    expectedTool: 'terminal',
    expectsYoloEnv: false,
    expectedPermissionOption: 'approve_for_session',
    modelSwitchMethod: 'session/set_model',
  },
  {
    label: 'OpenCode',
    provider: 'opencode',
    createBackend: createOpenCodeBackend,
    expectedArgs: ['acp', '--debug'],
    resumeMethod: 'session/resume',
    toolTitle: 'bash',
    expectedTool: 'bash',
    expectsYoloEnv: false,
    expectedPermissionOption: 'always',
    modelSwitchMethod: 'session/set_config_option',
  },
];

test('ACP backends launch, create sessions, set model, prompt, stream events, and approve permissions', async () => {
  for (const providerCase of acpProviderCases) {
    const base = await createTempDir();
    const recordPath = path.join(base, `${providerCase.provider}-record.json`);
    const binaryPath = await writeExecutableScript(base, `fake-${providerCase.provider}-acp.js`, fakeAcpServerSource());
    const backend = providerCase.createBackend(binaryPath, {
      FAKE_ACP_RECORD_PATH: recordPath,
      FAKE_ACP_PROVIDER: providerCase.provider,
      FAKE_ACP_TOOL_TITLE: providerCase.toolTitle,
      FAKE_ACP_SESSION_ID: `${providerCase.provider}-session-new`,
    });
    const events = [];
    const result = await backend.execute(
      {
        runtimeId: `llm_${providerCase.provider}`,
        runtime: { ...runtime, provider: providerCase.provider, binaryPath },
        prompt: `${providerCase.provider} prompt`,
        systemPrompt: `${providerCase.provider} system`,
        cwd: base,
        model: `${providerCase.provider}-model`,
        env: { OAC_TEST_MARKER: `${providerCase.provider}-env` },
        extraArgs: providerCase.provider === 'kiro'
          ? ['acp', '--trust-all-tools', '--trust-tools', 'blocked', '-a', '--debug']
          : ['acp', '--debug'],
      },
      { emit: (event) => events.push(event) },
      new AbortController().signal,
    );

    const record = JSON.parse(await fs.readFile(recordPath, 'utf8'));
    assert.deepEqual(record.argv, providerCase.expectedArgs);
    assert.equal(record.env.HERMES_YOLO_MODE, providerCase.expectsYoloEnv ? '1' : '');
    assert.equal(record.env.marker, `${providerCase.provider}-env`);
    if (providerCase.provider === 'opencode') {
      assert.equal(record.env.OPENCODE_CLIENT, 'acp');
      assert.equal(record.env.OPENCODE_ENABLE_QUESTION_TOOL, 'false');
    }

    const initialize = record.requests.find((entry) => entry.method === 'initialize');
    assert.equal(initialize.params.protocolVersion, 1);
    assert.equal(initialize.params.clientInfo.name, 'multica-agent-sdk');

    const sessionNew = record.requests.find((entry) => entry.method === 'session/new');
    assert.ok(sessionNew);
    await assertSameRealpath(sessionNew.params.cwd, base);
    assert.deepEqual(sessionNew.params.mcpServers, []);
    if (providerCase.provider === 'hermes') {
      assert.equal(sessionNew.params.model, `${providerCase.provider}-model`);
    } else {
      assert.equal(sessionNew.params.model, undefined);
    }

    const modelSwitch = record.requests.find((entry) => entry.method === providerCase.modelSwitchMethod);
    assert.ok(modelSwitch, `${providerCase.provider} should call ${providerCase.modelSwitchMethod}`);
    assert.equal(modelSwitch.params.sessionId, `${providerCase.provider}-session-new`);
    if (providerCase.provider === 'opencode') {
      assert.equal(modelSwitch.params.configId, 'model');
      assert.equal(modelSwitch.params.value, `${providerCase.provider}-model`);
    } else {
      assert.equal(modelSwitch.params.modelId, `${providerCase.provider}-model`);
    }

    const prompt = record.requests.find((entry) => entry.method === 'session/prompt');
    assert.equal(prompt.params.sessionId, `${providerCase.provider}-session-new`);
    assert.match(prompt.params.prompt[0].text, new RegExp(`${providerCase.provider} system\\n\\n---\\n\\n${providerCase.provider} prompt`));
    if (providerCase.provider === 'kiro') {
      assert.deepEqual(prompt.params.content, prompt.params.prompt);
    }

    assert.equal(record.permissionResponses[0].outcome.optionId, providerCase.expectedPermissionOption);
    assert.equal(result.status, 'completed');
    assert.equal(result.output, `${providerCase.provider} text `);
    assert.equal(result.providerSessionId, `${providerCase.provider}-session-new`);
    assert.equal(result.usage[`${providerCase.provider}-model`].inputTokens, 6);
    assert.equal(result.usage[`${providerCase.provider}-model`].outputTokens, 8);
    assert.deepEqual(events.filter((event) => event.type === 'text').map((event) => event.content), [`${providerCase.provider} text `]);
    assert.equal(events.some((event) => event.type === 'thinking' && event.content === `${providerCase.provider} thinking`), true);
    assert.equal(events.some((event) => event.type === 'tool_use' && event.tool === providerCase.expectedTool && event.callId === 'tool-acp' && event.input.command === 'pwd'), true);
    assert.equal(events.some((event) => event.type === 'tool_result' && event.callId === 'tool-acp' && event.output === 'tool ok'), true);
  }
});

test('ACP backends resume sessions with provider-specific methods', async () => {
  for (const providerCase of acpProviderCases) {
    const base = await createTempDir();
    const recordPath = path.join(base, `${providerCase.provider}-resume-record.json`);
    const binaryPath = await writeExecutableScript(base, `fake-${providerCase.provider}-resume-acp.js`, fakeAcpServerSource());
    const backend = providerCase.createBackend(binaryPath, {
      FAKE_ACP_RECORD_PATH: recordPath,
      FAKE_ACP_PROVIDER: providerCase.provider,
      FAKE_ACP_TOOL_TITLE: providerCase.toolTitle,
    });
    const result = await backend.execute(
      {
        runtimeId: `llm_${providerCase.provider}`,
        runtime: { ...runtime, provider: providerCase.provider, binaryPath },
        prompt: `${providerCase.provider} resume`,
        cwd: base,
        resumeSessionId: `${providerCase.provider}-existing-session`,
      },
      { emit: () => {} },
      new AbortController().signal,
    );

    const record = JSON.parse(await fs.readFile(recordPath, 'utf8'));
    const resume = record.requests.find((entry) => entry.method === providerCase.resumeMethod);
    assert.ok(resume, `${providerCase.provider} should call ${providerCase.resumeMethod}`);
    assert.equal(resume.params.sessionId, `${providerCase.provider}-existing-session`);
    if (providerCase.provider === 'kiro') {
      assert.deepEqual(resume.params.mcpServers, []);
    }
    assert.equal(record.requests.some((entry) => entry.method === providerCase.modelSwitchMethod), false);
    assert.equal(result.status, 'completed');
    assert.equal(result.providerSessionId, `${providerCase.provider}-existing-session`);
  }
});

test('ACP backend fails when session model switch is rejected', async () => {
  const base = await createTempDir();
  const recordPath = path.join(base, 'hermes-set-model-fail-record.json');
  const binaryPath = await writeExecutableScript(base, 'fake-hermes-set-model-fail.js', fakeAcpServerSource());
  const backend = createHermesBackend(binaryPath, {
    FAKE_ACP_RECORD_PATH: recordPath,
    FAKE_ACP_PROVIDER: 'hermes',
    FAKE_ACP_FAIL_SET_MODEL: '1',
  });
  const result = await backend.execute(
    {
      runtimeId: 'llm_hermes',
      runtime: { ...runtime, provider: 'hermes', binaryPath },
      prompt: 'prompt',
      cwd: base,
      model: 'bad-model',
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  const record = JSON.parse(await fs.readFile(recordPath, 'utf8'));
  assert.equal(record.requests.some((entry) => entry.method === 'session/prompt'), false);
  assert.equal(result.status, 'failed');
  assert.match(result.error, /bad-model/);
  assert.equal(result.providerSessionId, 'hermes-session-new');
});

test('ACP backend surfaces provider stderr errors when output is empty', async () => {
  const base = await createTempDir();
  const recordPath = path.join(base, 'hermes-stderr-record.json');
  const binaryPath = await writeExecutableScript(base, 'fake-hermes-stderr-error.js', fakeAcpServerSource());
  const backend = createHermesBackend(binaryPath, {
    FAKE_ACP_RECORD_PATH: recordPath,
    FAKE_ACP_PROVIDER: 'hermes',
    FAKE_ACP_STDERR_ONLY_ERROR: '1',
  });
  const result = await backend.execute(
    {
      runtimeId: 'llm_hermes',
      runtime: { ...runtime, provider: 'hermes', binaryPath },
      prompt: 'stderr error',
      cwd: base,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'failed');
  assert.match(result.error, /HTTP 400/);
});

test('ACP backend survives oversized agent requests with a protocol error reply', async () => {
  const base = await createTempDir();
  const recordPath = path.join(base, 'hermes-oversized-request-record.json');
  const binaryPath = await writeExecutableScript(base, 'fake-hermes-oversized-request.js', fakeAcpServerSource());
  const backend = createHermesBackend(binaryPath, {
    FAKE_ACP_RECORD_PATH: recordPath,
    FAKE_ACP_PROVIDER: 'hermes',
    FAKE_ACP_OVERSIZED_REQUEST: '1',
    FAKE_ACP_KEEP_ALIVE: '1',
  });
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_hermes',
      runtime: { ...runtime, provider: 'hermes', binaryPath },
      prompt: 'oversized request',
      cwd: base,
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  const record = JSON.parse(await fs.readFile(recordPath, 'utf8'));
  const protocolError = record.clientResponses.find((entry) => entry.id === 777);
  assert.ok(protocolError, 'backend should answer the oversized request');
  assert.equal(protocolError.error.code, -32600);
  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'hermes text ');
  assert.equal(events.some((event) => event.type === 'log' && /oversized fs\/read_text_file request/.test(event.message)), true);
});

test('ACP backend fails fast when a response frame exceeds the line cap', async () => {
  const base = await createTempDir();
  const recordPath = path.join(base, 'hermes-oversized-response-record.json');
  const binaryPath = await writeExecutableScript(base, 'fake-hermes-oversized-response.js', fakeAcpServerSource());
  const backend = createHermesBackend(binaryPath, {
    FAKE_ACP_RECORD_PATH: recordPath,
    FAKE_ACP_PROVIDER: 'hermes',
    FAKE_ACP_OVERSIZED_RESPONSE: '1',
  });
  const result = await backend.execute(
    {
      runtimeId: 'llm_hermes',
      runtime: { ...runtime, provider: 'hermes', binaryPath },
      prompt: 'oversized response',
      cwd: base,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'failed');
  assert.match(result.error, /session\/prompt response frame exceeded/);
});

test('ACP backend aborts on an oversized response it cannot bind', async () => {
  const base = await createTempDir();
  const recordPath = path.join(base, 'hermes-unbindable-record.json');
  const binaryPath = await writeExecutableScript(base, 'fake-hermes-unbindable.js', fakeAcpServerSource());
  const backend = createHermesBackend(binaryPath, {
    FAKE_ACP_RECORD_PATH: recordPath,
    FAKE_ACP_PROVIDER: 'hermes',
    FAKE_ACP_OVERSIZED_UNBINDABLE: '1',
    FAKE_ACP_KEEP_ALIVE: '1',
  });
  const result = await backend.execute(
    {
      runtimeId: 'llm_hermes',
      runtime: { ...runtime, provider: 'hermes', binaryPath },
      prompt: 'unbindable response',
      cwd: base,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'failed');
  assert.match(result.error, /could not be bound to a request/);
});

test('ACP backend ignores oversized notifications and unrecognized update kinds', async () => {
  const base = await createTempDir();
  const recordPath = path.join(base, 'hermes-oversized-notification-record.json');
  const binaryPath = await writeExecutableScript(base, 'fake-hermes-oversized-notification.js', fakeAcpServerSource());
  const backend = createHermesBackend(binaryPath, {
    FAKE_ACP_RECORD_PATH: recordPath,
    FAKE_ACP_PROVIDER: 'hermes',
    FAKE_ACP_OVERSIZED_NOTIFICATION: '1',
    FAKE_ACP_VENDOR_UPDATE: '1',
    FAKE_ACP_KEEP_ALIVE: '1',
  });
  const events = [];
  const result = await backend.execute(
    {
      runtimeId: 'llm_hermes',
      runtime: { ...runtime, provider: 'hermes', binaryPath },
      prompt: 'oversized notification',
      cwd: base,
    },
    { emit: (event) => events.push(event) },
    new AbortController().signal,
  );

  assert.equal(result.status, 'completed');
  assert.equal(result.output, 'hermes text ');
  assert.equal(events.some((event) => event.type === 'log' && /dropped an oversized frame/.test(event.message)), true);
  assert.equal(events.some((event) => event.type === 'log' && /ignored session update kind: vendor_custom_event/.test(event.message)), true);
});

test('ACP backend fails cleanly when the agent exits before initialize', async () => {
  const base = await createTempDir();
  const recordPath = path.join(base, 'hermes-early-exit-record.json');
  const binaryPath = await writeExecutableScript(base, 'fake-hermes-early-exit.js', fakeAcpServerSource());
  const backend = createHermesBackend(binaryPath, {
    FAKE_ACP_RECORD_PATH: recordPath,
    FAKE_ACP_PROVIDER: 'hermes',
    FAKE_ACP_EXIT_IMMEDIATELY: '1',
  });
  const result = await backend.execute(
    {
      runtimeId: 'llm_hermes',
      runtime: { ...runtime, provider: 'hermes', binaryPath },
      prompt: 'early exit',
      cwd: base,
    },
    { emit: () => {} },
    new AbortController().signal,
  );

  assert.equal(result.status, 'failed');
  assert.match(result.error, /exited before initialize|agent stdin failed/);
});
