import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { runCli } = require('../../dist/cli/main.js');
const { commandSuccess } = require('../../dist/core/contracts/commandResult.js');

async function publish(command, env, request = {}, flags = []) {
  const calls = [];
  const capture = async input => {
    calls.push(input.from);
    return commandSuccess({});
  };
  let output = '';
  const code = await runCli([...command, ...flags], {
    env,
    readTextFile: async () => JSON.stringify(request),
    stdout: { write: chunk => { output += chunk; return true; } },
    stderr: { write: () => true },
    dependencies: {
      buzz: { post: capture }, simplenote: { post: capture }, chain: { write: capture },
      file: { upload: capture, uploadLarge: capture },
    },
  });
  return { code, calls, output };
}

const pin = { OAC_PUBLISH_FROM: 'dev-bot' };
for (const route of ['buzz post', 'simplenote post', 'chain write', 'file upload', 'file upload-large']) {
  const command = [...route.split(' '), '--request-file', 'draft.json'];
  test(route + ' pins the actor and refuses conflicting request data', async () => {
    const ok = await publish(command, pin);
    assert.equal(ok.code, 0, ok.output);
    assert.deepEqual(ok.calls, ['dev-bot']);
    const wrong = await publish(command, pin, { from: 'other' });
    assert.match(wrong.output, /publish_actor_conflict/);
    assert.deepEqual(wrong.calls, []);
  });
}

test('large file direct upload is scoped too', async () => {
  const command = ['file', 'upload-large', '--file', 'a.txt'];
  assert.deepEqual((await publish(command, pin)).calls, ['dev-bot']);
  assert.deepEqual((await publish(command, pin, {}, ['--from','other'])).calls, []);
});

test('no actor leaks between invocations and malformed overrides fail closed', async () => {
  const cmd = ['buzz','post','--request-file','draft.json'];
  for (const flags of [['--from'],['--from=other'],['--from','other'],['--from','dev-bot','--from','other']]) {
    assert.deepEqual((await publish(cmd, pin, {}, flags)).calls, []);
  }
  assert.deepEqual((await publish(cmd, { OAC_PUBLISH_FROM: ' ' })).calls, []);
  assert.deepEqual((await publish(cmd, pin, {from:'dev-bot'}, ['--from','dev-bot'])).calls, ['dev-bot']);
  assert.deepEqual((await publish(cmd, {OAC_PUBLISH_FROM:'another-bot'})).calls, ['another-bot']);
  assert.deepEqual((await publish(cmd, {})).calls, [undefined]);
  assert.deepEqual((await publish(cmd, {}, {from:'legacy'})).calls, ['legacy']);
});
