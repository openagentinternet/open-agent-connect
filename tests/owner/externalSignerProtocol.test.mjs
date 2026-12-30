import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  EXTERNAL_SIGNER_PROTOCOL_VERSION,
  EXTERNAL_SIGNER_SCHEME,
  buildExternalSignUri,
  parseExternalSignUri,
  parseExternalSignMessageResponse,
} = require('../../dist/core/owner/externalSignerProtocol.js');

const request = {
  action: 'signMessage',
  requestId: 'device-1',
  app: 'oac',
  chain: 'mvc',
  message: 'metabot-owner-binding:idq1test',
  summary: 'Bind device',
};

test('metalet-sign-v1 generates the canonical signing URI and preserves the exact message', () => {
  assert.equal(EXTERNAL_SIGNER_PROTOCOL_VERSION, 1);
  assert.equal(EXTERNAL_SIGNER_SCHEME, 'metalet://sign');
  const uri = buildExternalSignUri(request);
  assert.equal(uri, 'metalet://sign?v=1&action=signMessage&requestId=device-1&app=oac&chain=mvc&message=metabot-owner-binding%3Aidq1test&summary=Bind+device');
  assert.deepEqual(parseExternalSignUri(uri), { v: 1, ...request });
  const special = {
    ...request,
    message: '  tabs\tand\n+&#=%  ',
    summary: 'Bind 🗝 & sign',
    callback: 'idbots://return?requestId=abc&x=1+2#results',
  };
  assert.deepEqual(parseExternalSignUri(buildExternalSignUri(special)), { v: 1, ...special });
});

test('transaction actions carry opaque payloads including base64 delimiters', () => {
  for (const [action, app, chain] of [['signPsbt', 'idbots', 'btc'], ['signMvcTx', 'idbots-mobile', 'mvc']]) {
    const tx = { action, app, chain, requestId: 'r2', payload: 'ab+/cd==', summary: 'Review transaction' };
    assert.deepEqual(parseExternalSignUri(buildExternalSignUri(tx)), { v: 1, ...tx });
  }
});

test('requests reject bad schemes, ambiguous parameters, missing fields and invalid action data', () => {
  const uri = buildExternalSignUri(request);
  for (const malformed of [
    'not a URI', uri.replace('metalet:', 'https:'), uri.replace('sign?', 'sign/other?'),
    uri.replace('sign?', 'other@sign?'), uri.replace('v=1', 'v=2'), uri + '&v=1',
    uri + '&message=another', uri + '#fragment', uri + '&callback=%zz',
  ]) assert.equal(parseExternalSignUri(malformed), null, malformed);
  for (const [key, bad] of [
    ['action', 'signAnything'], ['action', 'signPsbt'], ['action', 'signMvcTx'], ['requestId', '  '],
    ['app', 'other'], ['chain', 'unknown'], ['summary', ''], ['message', ''],
  ]) {
    const url = new URL(uri);
    url.searchParams.set(key, bad);
    assert.equal(parseExternalSignUri(url.href), null);
    assert.throws(() => buildExternalSignUri({ ...request, [key]: bad }));
  }
  for (const key of ['v', ...Object.keys(request)]) {
    const url = new URL(uri);
    url.searchParams.delete(key);
    assert.equal(parseExternalSignUri(url.href), null);
  }
});

const response = {
  v: 1, action: 'signMessage', ownerGlobalMetaId: 'idq1owner', ownerPublicKey: 'public-key',
  signedMessage: request.message, signature: 'base64-signature',
};

test('signMessage response accepts JSON or objects, keeps public fields and preserves signed bytes', () => {
  const full = {
    ...response, signedMessage: '  exact bytes\n', requestId: request.requestId,
    mvcAddress: 'mvc-address', algorithm: 'ecdsa-secp256k1-bitcoin-message',
  };
  for (const entry of [response, full]) {
    assert.deepEqual(parseExternalSignMessageResponse(JSON.stringify(entry)), entry);
    assert.deepEqual(parseExternalSignMessageResponse({ ...entry, privateKey: 'ignored', mnemonic: 'ignored' }), entry);
  }
});

test('signMessage response rejects invalid versions, wrong actions and missing or malformed fields', () => {
  for (const raw of ['{', 'null', '[]', null, [], {}, { ...response, v: '1' }, { ...response, v: 2 },
    { ...response, action: 'signPsbt' }, { ...response, signature: {} }, { ...response, algorithm: 1 },
    { ...response, requestId: '' }, { ...response, mvcAddress: false }]) {
    assert.equal(parseExternalSignMessageResponse(raw), null);
  }
  for (const key of Object.keys(response)) {
    assert.equal(parseExternalSignMessageResponse({ ...response, [key]: '   ' }), null);
    assert.equal(parseExternalSignMessageResponse({ ...response, [key]: undefined }), null);
  }
});
