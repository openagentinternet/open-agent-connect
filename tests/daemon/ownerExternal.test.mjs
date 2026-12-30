import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { mkdtempTempRoot } from '../helpers/tempRoots.mjs';

const require = createRequire(import.meta.url);
const { mvc } = require('meta-contract');
const { convertToGlobalMetaId } = require('../../dist/core/identity/deriveIdentity.js');
const { parseExternalSignUri } = require('../../dist/core/owner/externalSignerProtocol.js');
const { buildOwnerBindingMessage, OWNER_BINDING_ALGORITHM, verifyOwnerBinding } = require('../../dist/core/owner/ownerBinding.js');
const { createOwnerIdentity } = require('../../dist/core/owner/ownerIdentity.js');
const { createRootOwnerIdentity, loadRootOwnerIdentity } = require('../../dist/core/owner/rootOwnerIdentity.js');
const { createTrustCacheStore } = require('../../dist/core/trust/trustCacheStore.js');
const { createOwnerDaemonHandlers } = require('../../dist/daemon/ownerHandlers.js');
const { handleOwnerRoutes } = require('../../dist/daemon/routes/owner.js');
const { createTrustDaemonHandlers } = require('../../dist/daemon/trustHandlers.js');

// The external key stays in memory and never enters the daemon's home.
function walletResponse(signedMessage) {
  const key = new mvc.PrivateKey();
  const mvcAddress = key.toAddress('livenet').toString();
  return {
    v: 1, action: 'signMessage', ownerGlobalMetaId: convertToGlobalMetaId(mvcAddress),
    ownerPublicKey: key.toPublicKey().toString(), mvcAddress, signedMessage,
    signature: new mvc.Message(signedMessage).sign(key), algorithm: OWNER_BINDING_ALGORITHM,
  };
}

async function fixture() {
  const systemHomeDir = await mkdtempTempRoot('metabot-owner-external-');
  const device = await createOwnerIdentity(systemHomeDir, { name: 'Device' });
  const writes = [];
  const subsidies = [];
  const invalidations = [];
  const owner = createOwnerDaemonHandlers({
    systemHomeDir,
    onTrustConfigChanged: () => invalidations.push('trust'),
    createSigner: (identity) => ({
      writePin: async (request) => {
        writes.push({ request, signer: identity.globalMetaId });
        return { pinId: 'mocki0', path: request.path, globalMetaId: identity.globalMetaId };
      },
    }),
    requestSubsidy: async ({ mvcAddress }) => { subsidies.push(mvcAddress); return { success: true }; },
  });
  const post = async (path, body = {}) => {
    let result;
    assert.equal(await handleOwnerRoutes({
      url: new URL('/api/owner/' + path, 'http://localhost'), req: { method: 'POST' },
      handlers: { owner }, readJsonBody: async () => body,
      sendJson: (status, payload) => { assert.equal(status, 200); result = payload; },
    }), true);
    return result;
  };
  return { systemHomeDir, device, owner, writes, subsidies, invalidations, post };
}

test('owner routes issue the exact challenge and publish verified consent from the device', async () => {
  const { systemHomeDir, device, owner, writes, subsidies, invalidations, post } = await fixture();
  const cache = createTrustCacheStore(systemHomeDir);
  await cache.set({
    subjectGlobalMetaId: device.globalMetaId, pinId: null, rootOwnerGlobalMetaId: device.globalMetaId,
    chain: [], resolvedAt: new Date().toISOString(),
  });
  const challenge = await post('bind-device/challenge');
  assert.equal(challenge.ok, true);
  const { deviceGlobalMetaId, signedMessage, signUri, algorithm } = challenge.data;
  assert.equal(deviceGlobalMetaId, device.globalMetaId);
  assert.equal(algorithm, OWNER_BINDING_ALGORITHM);
  assert.equal(signedMessage, `metabot-owner-binding:${device.globalMetaId}`);
  const uri = parseExternalSignUri(signUri);
  assert.equal(uri.action, 'signMessage');
  assert.equal(uri.app, 'oac');
  assert.equal(uri.chain, 'mvc');
  assert.equal(uri.message, signedMessage);
  assert.ok(uri.requestId);
  assert.equal(writes.length, 0);
  assert.equal(subsidies.length, 0);
  assert.equal(await loadRootOwnerIdentity(systemHomeDir), null);
  assert.ok(await cache.get(device.globalMetaId));

  const response = walletResponse(signedMessage);
  const result = await post('bind-device/external', {
    ...response, requestId: uri.requestId, name: 'Alice', mnemonic: 'ignored', privateKey: 'ignored',
  });
  assert.equal(result.ok, true, result.message);
  assert.deepEqual(result.data.ownerBinding, {
    device: device.globalMetaId, owner: response.ownerGlobalMetaId, path: '/info/owner', pinId: 'mocki0',
  });
  assert.equal(result.data.chainWrites.length, 1);
  assert.deepEqual(subsidies, [device.mvcAddress]);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].signer, device.globalMetaId);
  assert.equal(verifyOwnerBinding(writes[0].request.payload, device.globalMetaId), true);
  assert.equal(await cache.get(device.globalMetaId), null);
  assert.deepEqual(invalidations, ['trust']);
  const saved = await loadRootOwnerIdentity(systemHomeDir);
  assert.equal(saved.signerMode, 'watch-only');
  assert.equal(saved.mnemonic, '');
  assert.equal(saved.name, 'Alice');
  assert.equal(saved.bindingSignature, response.signature);
  assert.equal('mnemonic' in result.data.identity, false);
  assert.deepEqual((await owner.who()).data.identity, result.data.identity);
  assert.equal((await owner.reveal()).code, 'watch_only_no_mnemonic');
  assert.equal((await owner.bindDevice()).code, 'root_owner_watch_only');
  assert.equal(writes.length, 1);
});

test('bad envelopes, wrong device, mismatched address and forged signatures do not fund, publish or save', async () => {
  const { systemHomeDir, device, owner, writes, subsidies, invalidations } = await fixture();
  const signed = walletResponse(buildOwnerBindingMessage(device.globalMetaId));
  for (const [input, code] of [
    ['invalid json', 'invalid_response'],
    [{ ...signed, v: 2 }, 'invalid_response'],
    [{ ...signed, action: 'signPsbt' }, 'invalid_response'],
    [{ ...signed, algorithm: 'other' }, 'invalid_signature'],
    [{ ...signed, signedMessage: signed.signedMessage + ' ' }, 'invalid_signature'],
    [{ ...signed, mvcAddress: device.mvcAddress }, 'invalid_public_key'],
    [{ ...signed, signature: walletResponse(signed.signedMessage).signature }, 'invalid_signature'],
    [{ ...signed, saveWatchOnlyOwner: 'false' }, 'invalid_request'],
    [{ ...signed, signature: '' }, 'invalid_response'],
    [walletResponse(buildOwnerBindingMessage('different-device')), 'invalid_signature'],
  ]) {
    const result = await owner.bindDeviceExternal(input);
    assert.equal(result.ok, false);
    assert.equal(result.code, code);
  }
  assert.deepEqual(writes, []);
  assert.deepEqual(subsidies, []);
  assert.deepEqual(invalidations, []);
  assert.equal(await loadRootOwnerIdentity(systemHomeDir), null);
});

test('bare fields, extension MVC addresses and raw responses honor the save choice and preserve existing owners', async () => {
  const { device, systemHomeDir, owner, writes } = await fixture();
  const response = walletResponse(buildOwnerBindingMessage(device.globalMetaId));
  const { ownerGlobalMetaId, ownerPublicKey, signature, mvcAddress } = response;
  const manual = { ownerGlobalMetaId, ownerPublicKey, signature };
  for (const input of [manual, { mvcAddress, ownerPublicKey, signature: signature.slice(0, -1) }, { response: JSON.stringify(response) }]) {
    const result = await owner.bindDeviceExternal({ ...input, saveWatchOnlyOwner: false });
    assert.equal(result.ok, true, result.message);
    assert.equal(result.data.ownerBinding.owner, ownerGlobalMetaId);
    assert.equal(await loadRootOwnerIdentity(systemHomeDir), null);
  }
  assert.equal((await owner.bindDeviceExternal(JSON.stringify(response))).ok, true);
  const saved = await loadRootOwnerIdentity(systemHomeDir);
  assert.equal((await owner.bindDeviceExternal({ ...manual, name: 'Do not rename' })).ok, true);
  assert.deepEqual(await loadRootOwnerIdentity(systemHomeDir), saved);
  const other = walletResponse(response.signedMessage);
  assert.equal((await owner.bindDeviceExternal(other)).code, 'root_owner_mismatch');
  assert.equal(writes.length, 5);
  assert.deepEqual(await loadRootOwnerIdentity(systemHomeDir), saved);
});

test('concurrent bindings cannot publish conflicting first owners', async () => {
  const { systemHomeDir, device, owner, writes } = await fixture();
  const first = walletResponse(buildOwnerBindingMessage(device.globalMetaId));
  const other = walletResponse(first.signedMessage);
  const [bound, busy, importBusy] = await Promise.all([
    owner.bindDeviceExternal(first), owner.bindDeviceExternal(other), owner.importWatchOnly(other),
  ]);
  assert.equal(bound.ok, true);
  assert.equal(busy.code, 'root_owner_busy');
  assert.equal(importBusy.code, 'root_owner_busy');
  assert.equal(writes.length, 1);
  assert.equal((await loadRootOwnerIdentity(systemHomeDir)).globalMetaId, first.ownerGlobalMetaId);
});

test('a local owner created during publication is preserved and the caller receives the published pin', async () => {
  const { systemHomeDir, device } = await fixture();
  const response = walletResponse(buildOwnerBindingMessage(device.globalMetaId));
  let local;
  const owner = createOwnerDaemonHandlers({
    systemHomeDir,
    createSigner: () => ({
      writePin: async () => {
        local = await createRootOwnerIdentity(systemHomeDir, { name: 'Local' });
        return { pinId: 'publishedi0' };
      },
    }),
  });
  const result = await owner.bindDeviceExternal(response);
  assert.equal(result.code, 'watch_only_save_failed');
  assert.equal(result.data.ownerBinding.pinId, 'publishedi0');
  assert.deepEqual(await loadRootOwnerIdentity(systemHomeDir), local);
});

test('a configured mnemonic owner cannot be replaced by a different external signer', async () => {
  const { systemHomeDir, device, owner, writes, subsidies } = await fixture();
  const existing = await createRootOwnerIdentity(systemHomeDir, { name: 'Local' });
  const result = await owner.bindDeviceExternal(walletResponse(buildOwnerBindingMessage(device.globalMetaId)));
  assert.equal(result.code, 'root_owner_mismatch');
  assert.equal(writes.length + subsidies.length, 0);
  assert.deepEqual(await loadRootOwnerIdentity(systemHomeDir), existing);
});

test('watch-only import permits trust reads and blocks both trust writes before creating a signer', async () => {
  const { systemHomeDir, device, post, writes } = await fixture();
  const response = walletResponse(buildOwnerBindingMessage(device.globalMetaId));
  const { ownerGlobalMetaId: globalMetaId, ownerPublicKey: publicKey } = response;
  const invalid = await post('import-watch-only', { globalMetaId, publicKey: device.publicKey });
  assert.equal(invalid.code, 'invalid_public_key');
  const result = await post('import-watch-only', { globalMetaId, publicKey, name: 'Alice', mnemonic: 'ignored' });
  assert.equal(result.ok, true);
  assert.equal(result.data.identity.signerMode, 'watch-only');
  assert.equal(result.data.identity.mvcAddress, response.mvcAddress);
  assert.equal('mnemonic' in result.data.identity, false);
  assert.equal(writes.length, 0);
  const trustedOwners = [{ trustedOwner: device.globalMetaId, grantPinId: 'granti0' }];
  const trust = createTrustDaemonHandlers({
    systemHomeDir,
    createSigner: () => assert.fail('no local root signer'),
    trustedOwnerResolver: {
      resolveTrustedOwners: async (id) => {
        assert.equal(id, globalMetaId);
        return { trustedOwners, fromCache: true };
      },
    },
  });
  assert.deepEqual((await trust.list()).data, { owner: globalMetaId, trustedOwners, fromCache: true });
  assert.equal((await trust.grant({ trustedOwner: device.globalMetaId })).code, 'root_owner_watch_only');
  assert.equal((await trust.revoke({ target: device.globalMetaId })).code, 'root_owner_watch_only');
});

test('missing device or a failed chain write leaves no watch-only owner behind', async () => {
  const systemHomeDir = await mkdtempTempRoot('metabot-owner-external-');
  const owner = createOwnerDaemonHandlers({
    systemHomeDir, createSigner: () => ({ writePin: async () => { throw new Error('offline'); } }),
  });
  assert.equal((await owner.bindDeviceChallenge()).code, 'device_identity_missing');
  assert.equal((await owner.bindDeviceExternal({})).code, 'device_identity_missing');
  const device = await createOwnerIdentity(systemHomeDir, { name: 'Device' });
  const response = walletResponse(buildOwnerBindingMessage(device.globalMetaId));
  assert.equal((await owner.bindDeviceExternal(response)).code, 'device_owner_bind_failed');
  assert.equal(await loadRootOwnerIdentity(systemHomeDir), null);
});
