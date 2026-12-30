import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { createProfileHome, deriveSystemHome } from '../helpers/profileHome.mjs';

const require = createRequire(import.meta.url);
const { runBotExec } = require('../../dist/core/bot/botExecService.js');
const { createMetabotProfile } = require('../../dist/core/bot/metabotProfileManager.js');
const { createLlmBindingStore } = require('../../dist/core/llm/llmBindingStore.js');
const { createLlmRuntimeStore } = require('../../dist/core/llm/llmRuntimeStore.js');
const { createMemoryStore } = require('../../dist/core/memory/memoryStore.js');
const { createMemoryPolicyStore } = require('../../dist/core/memory/memoryPolicy.js');
const { readTranscript } = require('../../dist/core/memory/transcriptStore.js');
const { resolveMetabotPaths } = require('../../dist/core/state/paths.js');

const completed = { status: 'completed', output: 'Done.', providerSessionId: 'provider-1', durationMs: 17 };

async function setup() {
  const otherHome = await createProfileHome('oac-bot-exec-', 'other');
  const systemHomeDir = deriveSystemHome(otherHome);
  const runtimes = createLlmRuntimeStore(otherHome);
  await runtimes.upsertRuntime({ id: 'rt', provider: 'codex', binaryPath: '/bin/codex', health: 'healthy' });
  const profile = await createMetabotProfile(systemHomeDir, {
    name: 'Local Worker', bio: 'A careful reader.', role: 'Editor', soul: 'Calm & kind', goal: 'Find typos',
    primaryProvider: 'codex',
  });
  const paths = resolveMetabotPaths(profile.homeDir);
  const sessions = new Map();
  const calls = [];
  const results = [];
  const llmExecutor = {
    async execute(request) {
      calls.push(request);
      const sessionId = 'llm_' + calls.length;
      const result = results.shift() ?? completed;
      sessions.set(sessionId, {
        sessionId, metaBotSlug: request.metaBotSlug, provider: request.runtime.provider, runtimeId: request.runtimeId,
        status: result.status, providerSessionId: result.providerSessionId, result,
      });
      return sessionId;
    },
    async *streamEvents(id) {
      yield { type: 'text', content: 'intermediate' };
      yield { type: 'result', result: sessions.get(id).result };
    },
    async getSession(id) { return sessions.get(id) ?? null; },
    async listSessions() { return [...sessions.values()]; },
  };
  const input = { slug: profile.slug, prompt: '  Check this paragraph.\n' };
  const deps = { systemHomeDir, llmExecutor };
  return { input, deps, paths, otherHome, calls, results, sessions, runtimes };
}

test('bot exec composes the selected persona and real scoped XML, then mirrors the original exchange', async () => {
  const { input, deps, paths, otherHome, calls } = await setup();
  await createMemoryStore(paths).create({ text: 'Use UK English.', isExplicit: true });
  const otherPaths = resolveMetabotPaths(otherHome);
  await createMemoryStore(otherPaths).create({ text: 'OTHER_BOT_ONLY', isExplicit: true });
  const extractions = [];
  const result = await runBotExec({ ...input, model: 'test-model', timeoutMs: 2345, cwd: otherHome }, {
    ...deps,
    extractMemory: async (target, options) => extractions.push({ target, options }),
  });
  assert.deepEqual(result, {
    ...completed, slug: input.slug, botName: 'Local Worker', runtimeId: 'rt', provider: 'codex', sessionId: 'llm_1',
    memoryInjected: true, memoryMirrored: true, memoryExtracted: true,
  });
  assert.equal(calls.length, 1);
  const request = calls[0];
  assert.equal(request.prompt, input.prompt);
  assert.equal(request.cwd, otherHome);
  assert.equal(request.env.METABOT_HOME, paths.profileRoot);
  assert.equal(request.metaBotSlug, input.slug);
  assert.equal(request.model, 'test-model');
  assert.equal(request.timeout, 2345);
  assert.match(request.systemPrompt, /<name>Local Worker<\/name>/);
  assert.match(request.systemPrompt, /<role>Editor<\/role>/);
  assert.match(request.systemPrompt, /<soul>Calm &amp; kind<\/soul>/);
  assert.match(request.systemPrompt, /<goal>Find typos<\/goal>/);
  assert.match(request.systemPrompt, /<bio>A careful reader\.<\/bio>/);
  assert.match(request.systemPrompt, /## Scoped Memory & Experience[\s\S]*<memory>[\s\S]*Use UK English\.[\s\S]*<\/memory>/);
  assert.doesNotMatch(request.systemPrompt, /OTHER_BOT_ONLY/);
  assert.deepEqual((await readTranscript(paths, result.sessionId)).map(({ role, text, channel }) => [role, text, channel]), [
    ['user', input.prompt, 'bot-exec'], ['assistant', completed.output, 'bot-exec'],
  ]);
  assert.deepEqual(await readTranscript(otherPaths, result.sessionId), []);
  assert.equal(extractions.length, 1);
  assert.equal(extractions[0].target.profileRoot, paths.profileRoot);
  const { sessionId, channel, userText, assistantText } = extractions[0].options;
  assert.deepEqual([sessionId, channel, userText, assistantText], [result.sessionId, 'bot-exec', input.prompt, completed.output]);
  const [binding] = await createLlmBindingStore(paths).listEnabledByMetaBotSlug(input.slug);
  assert.ok(binding.lastUsedAt);
});

test('bot exec resumes only recorded sessions for this Bot and provider, by either kind of ID', async () => {
  const { input, deps, paths, calls, sessions } = await setup();
  const first = await runBotExec({ ...input, includeMemory: false }, deps);
  assert.equal(calls[0].cwd, paths.workspaceRoot);
  assert.equal(calls[0].resumeSessionId, undefined);
  sessions.get(first.sessionId).providerStateHome = '/isolated';
  for (const sessionId of [first.sessionId, first.providerSessionId]) {
    const next = await runBotExec({ ...input, sessionId, includeMemory: false }, deps);
    assert.notEqual(next.sessionId, first.sessionId);
    assert.equal(calls.at(-1).resumeSessionId, first.providerSessionId);
    assert.deepEqual(calls.at(-1).resumeSource, { providerStateHome: '/isolated' });
  }
  sessions.set('foreign', { ...sessions.get(first.sessionId), metaBotSlug: 'other', providerSessionId: 'foreign-thread' });
  sessions.set('incompatible', { ...sessions.get(first.sessionId), provider: 'gemini' });
  for (const sessionId of ['foreign', 'foreign-thread', 'unknown', '../unknown']) {
    await assert.rejects(runBotExec({ ...input, sessionId }, deps), { code: 'llm_session_not_found' });
  }
  await assert.rejects(runBotExec({ ...input, sessionId: 'incompatible' }, deps), { code: 'llm_session_not_resumable' });
  assert.equal(calls.length, 3);
});

test('bot exec skips unbound replacements and resumes only on the original enabled runtime', async () => {
  const { input, deps, paths, runtimes, calls } = await setup();
  const primary = await runBotExec({ ...input, includeMemory: false }, deps);
  await runtimes.updateHealth('rt', 'unavailable');
  await runtimes.upsertRuntime({ id: 'unbound', provider: 'codex', binaryPath: '/bin/other', health: 'healthy' });
  await assert.rejects(runBotExec(input, deps), { code: 'llm_runtime_unavailable' });
  await runtimes.upsertRuntime({ id: 'fallback', provider: 'gemini', binaryPath: '/bin/gemini', health: 'healthy' });
  await createLlmBindingStore(paths).upsertBinding({
    id: 'backup', metaBotSlug: input.slug, llmRuntimeId: 'fallback', role: 'fallback', enabled: true,
  });
  const backup = await runBotExec({ ...input, includeMemory: false }, deps);
  assert.equal(backup.runtimeId, 'fallback');
  await assert.rejects(runBotExec({ ...input, sessionId: primary.sessionId }, deps), { code: 'llm_runtime_unavailable' });
  await runtimes.updateHealth('rt', 'healthy');
  const resumed = await runBotExec({ ...input, sessionId: backup.sessionId, includeMemory: false }, deps);
  assert.equal(resumed.runtimeId, 'fallback');
  assert.equal(calls.length, 3);
});

test('bot exec honors no-memory, no-extract, custom channels and disabled profile memory', async () => {
  const { input, deps, paths, calls } = await setup();
  const seen = [];
  const hooks = {
    ...deps,
    buildMemoryBlocks: async (target, request) => {
      seen.push([target.profileRoot, request]);
      return { xml: '<test/>', policy: { memoryEnabled: true } };
    },
    extractMemory: async () => seen.push('extraction'),
  };
  const off = await runBotExec({ ...input, includeMemory: false, extractMemory: true }, hooks);
  assert.deepEqual([off.memoryInjected, off.memoryMirrored, off.memoryExtracted], [false, false, false]);
  assert.deepEqual(seen, []);
  assert.deepEqual(await readTranscript(paths, off.sessionId), []);
  assert.match(calls[0].systemPrompt, /<role>Editor/);
  assert.doesNotMatch(calls[0].systemPrompt, /Scoped Memory|<memory>/);
  const mirror = await runBotExec({ ...input, extractMemory: false, channel: 'review' }, hooks);
  assert.deepEqual([mirror.memoryInjected, mirror.memoryMirrored, mirror.memoryExtracted], [true, true, false]);
  assert.deepEqual(seen, [[paths.profileRoot, { channel: 'review', userText: input.prompt }]]);
  assert.deepEqual((await readTranscript(paths, mirror.sessionId)).map((turn) => turn.channel), ['review', 'review']);
  await createMemoryPolicyStore(paths).setOverride({ memoryEnabled: false });
  const disabled = await runBotExec(input, deps);
  assert.deepEqual([disabled.memoryInjected, disabled.memoryMirrored, disabled.memoryExtracted], [false, false, false]);
  assert.deepEqual(await readTranscript(paths, disabled.sessionId), []);
});

test('bot exec routes multilingual extraction to a fresh turn on the same runtime', async () => {
  const { input, deps, paths, calls, results } = await setup();
  const fact = 'Je préfère le café noir.';
  results.push(completed, {
    ...completed, providerSessionId: 'judge', output: JSON.stringify({ changes: [{ action: 'add', text: fact, is_explicit: true }] }),
  });
  const result = await runBotExec({ ...input, prompt: fact }, deps);
  assert.equal(result.memoryExtracted, true);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].metaBotSlug, input.slug);
  assert.equal(calls[1].runtimeId, calls[0].runtimeId);
  assert.equal(calls[1].resumeSessionId, undefined);
  assert.equal(JSON.parse(calls[1].prompt).assistant_message, completed.output);
  const entries = await createMemoryStore(paths).list({ scopeKey: 'owner:self', scopeKind: 'owner' });
  assert.equal(entries[0].text, fact);
  assert.equal(entries[0].sources[0].sessionId, result.sessionId);
  assert.deepEqual(await readTranscript(paths, 'llm_2'), []);
});

test('memory failures are independent and never replace a successful answer', async () => {
  const { input, deps } = await setup();
  const fail = async () => { throw new Error('store unavailable'); };
  const first = await runBotExec(input, { ...deps, extractMemory: fail });
  assert.equal(first.status, 'completed');
  assert.equal(first.output, completed.output);
  assert.equal(first.memoryMirrored, true);
  assert.equal(first.memoryExtracted, false);
  const second = await runBotExec(input, { ...deps, buildMemoryBlocks: fail, appendTurn: fail, extractMemory: async () => {} });
  assert.equal(second.status, 'completed');
  assert.deepEqual([second.memoryInjected, second.memoryMirrored, second.memoryExtracted], [false, false, true]);
});

test('bot exec rejects missing input, bad options, missing profiles and unusable runtimes before dispatch', async () => {
  const { input, deps, paths, calls, runtimes } = await setup();
  for (const [patch, code] of [
    [{ slug: '' }, 'missing_slug'], [{ slug: 'missing' }, 'profile_not_found'],
    [{ prompt: ' \n' }, 'missing_prompt'], [{ prompt: undefined }, 'missing_prompt'],
    [{ timeoutMs: 0 }, 'invalid_timeout_ms'], [{ timeoutMs: 1.25 }, 'invalid_timeout_ms'],
    [{ timeoutMs: '20' }, 'invalid_timeout_ms'], [{ includeMemory: 'false' }, 'invalid_bot_exec_request'],
    [{ extractMemory: 0 }, 'invalid_bot_exec_request'], [{ model: {} }, 'invalid_bot_exec_request'],
    [{ cwd: paths.roleMdPath }, 'invalid_cwd'], [{ cwd: path.join(paths.profileRoot, 'absent') }, 'invalid_cwd'],
  ]) {
    await assert.rejects(runBotExec({ ...input, ...patch }, deps), { code });
  }
  await assert.rejects(runBotExec(input, { systemHomeDir: deps.systemHomeDir }), { code: 'llm_runtime_unavailable' });
  await runtimes.updateHealth('rt', 'unavailable');
  await assert.rejects(runBotExec(input, deps), { code: 'llm_runtime_unavailable' });
  await runtimes.removeRuntime('rt');
  await assert.rejects(runBotExec(input, deps), { code: 'llm_runtime_unavailable' });
  assert.equal(calls.length, 0);
});

test('failed, cancelled and timed out turns never write memory or retry, and empty output skips extraction', async () => {
  const { input, deps, paths, calls, results } = await setup();
  let extracted = 0;
  deps.extractMemory = async () => { extracted++; };
  for (const status of ['failed', 'timeout', 'cancelled']) {
    results.push({ status, error: 'stopped', output: 'partial', durationMs: 9 });
    const result = await runBotExec(input, deps);
    assert.equal(result.status, status);
    assert.equal(result.error, 'stopped');
    assert.equal(result.output, 'partial');
    assert.equal(result.memoryMirrored, false);
    assert.equal(result.memoryExtracted, false);
    assert.deepEqual(await readTranscript(paths, result.sessionId), []);
  }
  results.push({ ...completed, output: '  ' });
  const empty = await runBotExec(input, deps);
  assert.equal(empty.status, 'completed');
  assert.equal(empty.memoryMirrored, false);
  assert.deepEqual(await readTranscript(paths, empty.sessionId), []);
  assert.equal(empty.memoryExtracted, false);
  assert.equal(extracted, 0);
  assert.equal(calls.length, 4);
});
