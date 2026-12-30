import assert from 'node:assert/strict';
import { once } from 'node:events';
import { writeFile } from 'node:fs/promises';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { Readable } from 'node:stream';
import { json } from 'node:stream/consumers';
import test from 'node:test';
import { mkdtempTempRoot } from '../helpers/tempRoots.mjs';

const require = createRequire(import.meta.url);
const { runCli } = require('../../dist/cli/main.js');
const { commandFailed, commandSuccess } = require('../../dist/core/contracts/commandResult.js');

async function runExec(args, context = {}) {
  const calls = [];
  const stdout = [];
  const exitCode = await runCli(['bot', 'exec', ...args], {
    stdout: { write: (chunk) => { stdout.push(String(chunk)); return true; } },
    stderr: { write: () => true },
    stdin: Readable.from([]),
    dependencies: {
      bot: {
        exec: async (input) => {
          calls.push(input);
          return commandSuccess({ output: 'done' });
        },
      },
    },
    ...context,
  });
  return { exitCode, result: JSON.parse(stdout.join('')), calls };
}

test('bot exec sends the exact prompt and caller cwd, leaving defaults to the daemon', async () => {
  const prompt = '  Review the patch.\nKeep the formatting.\n';
  const { exitCode, result, calls } = await runExec(['--from', 'alice', '--prompt', prompt], { cwd: './project' });
  assert.equal(exitCode, 0);
  assert.deepEqual(result, commandSuccess({ output: 'done' }));
  assert.deepEqual(calls, [{ slug: 'alice', prompt, cwd: path.resolve('project') }]);
});

test('bot exec resolves a UTF-8 prompt file and runtime cwd independently from the caller', async () => {
  const cwd = await mkdtempTempRoot('metabot-bot-exec-');
  const prompt = '  Résumé\n  第二行\n';
  await writeFile(path.join(cwd, 'prompt.txt'), prompt, 'utf8');
  const { exitCode, calls } = await runExec([
    '--from', 'alice', '--prompt-file', 'prompt.txt', '--cwd', 'subdir', '--no-memory',
  ], { cwd });
  assert.equal(exitCode, 0);
  assert.deepEqual(calls, [{ slug: 'alice', prompt, cwd: path.join(cwd, 'subdir'), includeMemory: false }]);
});

test('bot exec reads split UTF-8 from stdin to EOF and supports independent extraction control', async () => {
  const prompt = '请检查\n  text\n';
  const bytes = Buffer.from(prompt);
  const { exitCode, calls } = await runExec(['--prompt-stdin', '--from', 'alice', '--no-extract'], {
    stdin: Readable.from([bytes.subarray(0, 1), bytes.subarray(1)]),
  });
  assert.equal(exitCode, 0);
  assert.deepEqual(calls, [{ slug: 'alice', prompt, cwd: process.cwd(), extractMemory: false }]);
});

test('bot exec rejects missing or conflicting inputs before touching files, stdin, or the daemon', async () => {
  const actor = ['--from', 'alice'];
  const valid = [...actor, '--prompt', 'review'];
  for (const [args, code] of [
    [['--prompt', 'review'], 'missing_flag'],
    [['--from', '--prompt', 'review'], 'missing_flag'],
    [['--from', '  ', '--prompt', 'review'], 'missing_flag'],
    [[...valid, '--from', 'bob'], 'conflicting_flags'],
    [actor, 'missing_prompt'],
    [[...actor, '--prompt'], 'missing_prompt'],
    [[...actor, '--prompt', '--cwd', '.'], 'missing_prompt'],
    [[...actor, '--prompt-file'], 'invalid_flag'],
    [[...actor, '--prompt-file', '--cwd', '.'], 'invalid_flag'],
    [[...valid, '--prompt', 'again'], 'conflicting_flags'],
    [[...valid, '--prompt-file', 'prompt.txt'], 'conflicting_flags'],
    [[...valid, '--prompt-stdin'], 'conflicting_flags'],
    [[...actor, '--prompt-file', 'prompt.txt', '--prompt-stdin'], 'conflicting_flags'],
    [[...actor, '--prompt-stdin', '--timeout-ms', '0'], 'invalid_flag'],
    [[...valid, '--no-memroy'], 'invalid_flag'],
    ...['--cwd', '--session-id', '--channel', '--model', '--timeout-ms'].map((flag) => [[...valid, flag], 'invalid_flag']),
    ...['0', '-1', '2.5', '1e3', '10ms', '9007199254740992'].map((value) => [[...valid, '--timeout-ms', value], 'invalid_flag']),
  ]) {
    const { exitCode, result, calls } = await runExec(args, {
      readTextFile: async () => assert.fail('should not read a file'),
      stdin: Readable.from((async function* () { assert.fail('should not read stdin'); })()),
    });
    assert.equal(exitCode, 1, args.join(' '));
    assert.equal(result.code, code, args.join(' '));
    assert.deepEqual(calls, []);
  }
});

test('bot exec rejects empty prompts and unreadable prompt files without dispatching', async () => {
  for (const [source, context, code] of [
    [['--prompt', ' \n '], {}, 'missing_prompt'],
    [['--prompt-stdin'], { stdin: Readable.from(['\t\n']) }, 'missing_prompt'],
    [['--prompt-file', 'empty.txt'], { readTextFile: async () => '' }, 'missing_prompt'],
    [['--prompt-file', 'missing.txt'], { readTextFile: async () => { throw new Error('ENOENT'); } }, 'invalid_prompt_file'],
  ]) {
    const { exitCode, result, calls } = await runExec(['--from', 'alice', ...source], context);
    assert.equal(exitCode, 1);
    assert.equal(result.code, code);
    assert.deepEqual(calls, []);
  }
});

test('bot exec posts options to the encoded profile route and preserves daemon success and failure', async (t) => {
  const requests = [];
  const success = commandSuccess({ slug: 'alice/dev', sessionId: 's1', output: 'result' });
  const failure = commandFailed('profile_not_found', 'Unknown bot.');
  const server = http.createServer(async (req, res) => {
    requests.push({ method: req.method, url: req.url, body: await json(req) });
    res.writeHead(requests.length === 1 ? 200 : 404, { 'content-type': 'application/json' });
    res.end(JSON.stringify(requests.length === 1 ? success : failure));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const context = {
    dependencies: {},
    env: { METABOT_DAEMON_BASE_URL: 'http://127.0.0.1:' + server.address().port },
  };
  const first = await runExec([
    '--from', 'alice/dev', '--prompt', 'review', '--cwd', './project', '--session-id', 's1',
    '--channel', 'review', '--timeout-ms', '600000', '--model', 'test-model', '--no-memory', '--no-extract',
  ], context);
  assert.equal(first.exitCode, 0);
  assert.deepEqual(first.result, success);
  const second = await runExec(['--from', 'missing', '--prompt', 'review'], context);
  assert.equal(second.exitCode, 1);
  assert.deepEqual(second.result, failure);
  assert.deepEqual(requests, [
    {
      method: 'POST',
      url: '/api/bot/profiles/alice%2Fdev/exec',
      body: {
        prompt: 'review', cwd: path.resolve('project'), sessionId: 's1', channel: 'review',
        timeoutMs: 600000, model: 'test-model', includeMemory: false, extractMemory: false,
      },
    },
    {
      method: 'POST',
      url: '/api/bot/profiles/missing/exec',
      body: { prompt: 'review', cwd: process.cwd() },
    },
  ]);
});
