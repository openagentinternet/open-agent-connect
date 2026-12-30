import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

import { mkdtempTempRoot } from '../helpers/tempRoots.mjs';

const require = createRequire(import.meta.url);
const { runCli } = require('../../dist/cli/main.js');
const { commandFailed, commandSuccess } = require('../../dist/core/contracts/commandResult.js');
const { importWatchOnlyRootOwnerIdentity } = require('../../dist/core/owner/rootOwnerIdentity.js');

const challenge = {
  deviceGlobalMetaId: 'idq1device',
  signedMessage: 'metabot-owner-binding:idq1device',
  signUri: 'metalet://sign?v=1&action=signMessage&requestId=123&app=oac&chain=mvc&message=metabot-owner-binding%3Aidq1device&summary=Bind+device',
  algorithm: 'ecdsa-secp256k1-bitcoin-message',
};
const fields = {
  ownerGlobalMetaId: 'idq1970463ym8fqmgawe4lylktne97ahhw4kqehkch',
  ownerPublicKey: '0321e4ffeaea35361f12a676a7f48f24bc2b292fdb20d5980fafcc86bc3780370a',
  signature: Buffer.alloc(65, 251).toString('base64'),
};
const manual = ['--owner', fields.ownerGlobalMetaId, '--pubkey', fields.ownerPublicKey, '--signature', fields.signature];
const file = ['--response-file', 'wallet-response.json'];

function ownerCli(t, response = commandSuccess({}), home = process.cwd()) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ method: init.method, path: new URL(url).pathname, body: JSON.parse(init.body) });
    return Response.json(response);
  });
  async function run(args, contents) {
    let output = '';
    const exit = await runCli(['owner', ...args, '--json'], {
      env: { HOME: home, METABOT_DAEMON_BASE_URL: 'http://127.0.0.1:1' },
      stdout: { write: (text) => { output += text; return true; } },
      readTextFile: async () => typeof contents === 'string' ? contents : JSON.stringify(contents),
    });
    return { exit, result: JSON.parse(output) };
  }
  return { run, calls };
}

test('owner who shows the watch-only signer mode and reveal reports the missing local mnemonic', async (t) => {
  const home = await mkdtempTempRoot('metabot-owner-cli-');
  await importWatchOnlyRootOwnerIdentity(home, { globalMetaId: fields.ownerGlobalMetaId, publicKey: fields.ownerPublicKey });
  const { run, calls } = ownerCli(t, undefined, home);
  const { result } = await run(['who']);
  assert.equal(result.data.identity.signerMode, 'watch-only');
  assert.equal(result.data.identity.globalMetaId, fields.ownerGlobalMetaId);
  assert.equal(result.data.identity.mnemonic, undefined);
  const reveal = await run(['reveal']);
  assert.equal(reveal.exit, 1);
  assert.equal(reveal.result.code, 'watch_only_no_mnemonic');
  assert.deepEqual(calls, []);
});

test('owner bind-challenge prints the exact daemon message and signing URI without publishing', async (t) => {
  const { run, calls } = ownerCli(t, commandSuccess(challenge));
  assert.deepEqual(await run(['bind-challenge']), { exit: 0, result: commandSuccess(challenge) });
  assert.deepEqual(calls, [{ method: 'POST', path: '/api/owner/bind-device/challenge', body: {} }]);
});

test('owner bind-external submits the manual fields and propagates a failed verification', async (t) => {
  const failure = commandFailed('invalid_signature', 'Signature verification failed.');
  const { run, calls } = ownerCli(t, failure);
  assert.deepEqual(await run(['bind-external', ...manual, '--name', 'Alice']), { exit: 1, result: failure });
  assert.deepEqual(calls, [{ method: 'POST', path: '/api/owner/bind-device/external', body: { ...fields, name: 'Alice' } }]);
});

test('owner bind-external forwards only public binding fields from a wallet response or bare JSON', async (t) => {
  const { run, calls } = ownerCli(t);
  const bare = { ...fields, mvcAddress: '15Lofqw6Kpa6P8WnTYXKvmPyw3UZvvQWrB' };
  const signed = {
    ...bare, v: 1, action: 'signMessage', requestId: '123',
    signedMessage: challenge.signedMessage, algorithm: challenge.algorithm,
  };
  for (const publicFields of [bare, signed]) {
    const { exit, result } = await run(['bind-external', ...file, '--name', 'Alice'], {
      ...publicFields, mnemonic: 'secret', privateKey: 'secret', name: 'Untrusted', saveWatchOnlyOwner: false,
    });
    assert.equal(exit, 0, JSON.stringify(result));
    assert.deepEqual(calls.pop(), {
      method: 'POST', path: '/api/owner/bind-device/external', body: { ...publicFields, name: 'Alice' },
    });
  }
});

test('owner bind-external rejects incomplete or ambiguous input before sending a request', async (t) => {
  const { run, calls } = ownerCli(t);
  for (const [args, code] of [
    [[], 'missing_flag'],
    [manual.slice(0, -1), 'missing_flag'],
    [['--response-file'], 'missing_flag'],
    [[...manual, ...file], 'conflicting_flags'],
    [[...manual, '--owner', 'idq1other'], 'conflicting_flags'],
    [[...manual, '--mnemonic', 'secret'], 'invalid_flag'],
  ]) {
    const { exit, result } = await run(['bind-external', ...args], fields);
    assert.equal(exit, 1);
    assert.equal(result.code, code);
    assert.doesNotMatch(result.message, /secret/);
  }
  assert.deepEqual(calls, []);
});

test('owner bind-external never falls back to bare fields on malformed protocol responses', async (t) => {
  const { run, calls } = ownerCli(t);
  for (const contents of [
    'secret invalid JSON', [], { ...fields, signature: '' }, { ...fields, mvcAddress: { secret: true } },
    { ...fields, signedMessage: challenge.signedMessage },
    { ...fields, v: 1, action: 'signMessage' },
    { ...fields, v: 2, action: 'signMessage', signedMessage: challenge.signedMessage },
    { ...fields, v: 1, action: 'signPsbt', signedMessage: challenge.signedMessage },
  ]) {
    const { exit, result } = await run(['bind-external', ...file], contents);
    assert.equal(exit, 1);
    assert.equal(result.code, 'invalid_response_file');
    assert.doesNotMatch(result.message, /secret/);
  }
  assert.deepEqual(calls, []);
});

test('owner help lists signing and publishing steps alongside the local bind-device command', async (t) => {
  const { run, calls } = ownerCli(t);
  const { result } = await run(['--help']);
  for (const verb of ['bind-device', 'bind-challenge', 'bind-external']) {
    assert.ok(result.subcommands.some(({ name }) => name === verb));
    assert.deepEqual((await run([verb, '--help'])).result.commandPath, ['owner', verb]);
  }
  assert.deepEqual(calls, []);
});
