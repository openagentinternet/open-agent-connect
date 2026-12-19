import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { mvc } = require('meta-contract');
const { deriveIdentity } = require('../../dist/core/identity/deriveIdentity.js');
const {
  METAFS_AUTH_HEADER_ADDRESS,
  METAFS_AUTH_HEADER_NONCE,
  METAFS_AUTH_HEADER_PUBLIC_KEY,
  METAFS_AUTH_HEADER_SIGNATURE,
  METAFS_AUTH_HEADER_TIMESTAMP,
  buildMetaFsCanonicalRequest,
  createMetaFsRequestSigner,
  sha256Hex,
} = require('../../dist/core/files/metaFsRequestAuth.js');

const IDENTITY = await deriveIdentity({
  mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
  path: "m/44'/10001'/0'/0/0",
});

test('sha256Hex matches the empty-body digest and raw bytes', () => {
  assert.equal(
    sha256Hex(''),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  );
  assert.equal(sha256Hex(Buffer.from('abc', 'utf8')), sha256Hex('abc'));
  assert.equal(sha256Hex(new Uint8Array([0x61, 0x62, 0x63])), sha256Hex('abc'));
});

test('buildMetaFsCanonicalRequest joins method, path, timestamp, nonce, and body hash', () => {
  const canonical = buildMetaFsCanonicalRequest({
    method: 'post',
    pathWithQuery: '/api/v1/files/tasks?address=abc',
    timestamp: '1700000000',
    nonce: 'nonce-0001',
    bodyHashHex: 'ABCDEF',
  });
  assert.equal(
    canonical,
    'POST\n/api/v1/files/tasks?address=abc\n1700000000\nnonce-0001\nabcdef',
  );
});

test('createMetaFsRequestSigner signs fresh headers with a verifiable low-S DER signature', async () => {
  let now = 1_700_000_000_000;
  const nonces = ['nonce-0001', 'nonce-0002'];
  let nonceIndex = 0;
  const signer = await createMetaFsRequestSigner({
    identity: IDENTITY,
    now: () => now,
    nonce: () => nonces[nonceIndex++],
  });
  const rawBody = JSON.stringify({
    address: IDENTITY.mvcAddress,
    metaId: IDENTITY.metaId,
    fileName: 'demo.zip',
  });

  const first = signer.signRequest({
    method: 'post',
    pathWithQuery: '/api/v1/files/multipart/initiate',
    rawBody,
  });
  assert.equal(first[METAFS_AUTH_HEADER_ADDRESS], IDENTITY.mvcAddress);
  assert.match(first[METAFS_AUTH_HEADER_PUBLIC_KEY], /^(?:02|03)[0-9a-f]{64}$/);
  assert.equal(first[METAFS_AUTH_HEADER_TIMESTAMP], '1700000000');
  assert.equal(first[METAFS_AUTH_HEADER_NONCE], 'nonce-0001');
  assert.match(first[METAFS_AUTH_HEADER_SIGNATURE], /^[0-9a-f]+$/);

  const canonical = buildMetaFsCanonicalRequest({
    method: 'POST',
    pathWithQuery: '/api/v1/files/multipart/initiate',
    timestamp: '1700000000',
    nonce: 'nonce-0001',
    bodyHashHex: sha256Hex(rawBody),
  });
  const digest = createHash('sha256').update(canonical, 'utf8').digest();
  const signature = mvc.crypto.Signature.fromDER(Buffer.from(first[METAFS_AUTH_HEADER_SIGNATURE], 'hex'));
  assert.equal(signature.hasLowS(), true);
  const publicKey = mvc.PublicKey.fromHex(first[METAFS_AUTH_HEADER_PUBLIC_KEY]);
  assert.equal(publicKey.toAddress(mvc.Networks.livenet).toString(), IDENTITY.mvcAddress);
  assert.equal(mvc.crypto.ECDSA.verify(digest, signature, publicKey), true);

  now += 1000;
  const second = signer.signRequest({
    method: 'POST',
    pathWithQuery: '/api/v1/files/multipart/upload-part',
    rawBody: 'second-body',
  });
  assert.equal(second[METAFS_AUTH_HEADER_TIMESTAMP], '1700000001');
  assert.equal(second[METAFS_AUTH_HEADER_NONCE], 'nonce-0002');
  assert.notEqual(second[METAFS_AUTH_HEADER_SIGNATURE], first[METAFS_AUTH_HEADER_SIGNATURE]);
});

test('createMetaFsRequestSigner resolves the default random nonce and current timestamp', async () => {
  const signer = await createMetaFsRequestSigner({ identity: IDENTITY });
  const first = signer.signRequest({
    method: 'POST',
    pathWithQuery: '/api/v1/files/estimate-chunked-upload',
    rawBody: '{}',
  });
  const second = signer.signRequest({
    method: 'POST',
    pathWithQuery: '/api/v1/files/estimate-chunked-upload',
    rawBody: '{}',
  });
  assert.match(first[METAFS_AUTH_HEADER_NONCE], /^[0-9a-f]{32}$/);
  assert.notEqual(first[METAFS_AUTH_HEADER_NONCE], second[METAFS_AUTH_HEADER_NONCE]);
  const nowSeconds = Math.floor(Date.now() / 1000);
  assert.ok(Math.abs(Number(first[METAFS_AUTH_HEADER_TIMESTAMP]) - nowSeconds) <= 5);
});

test('createMetaFsRequestSigner rejects identities whose address or metaId do not match the key', async () => {
  await assert.rejects(
    () => createMetaFsRequestSigner({
      identity: {
        ...IDENTITY,
        addresses: { mvc: '1BoatSLRHtKNngkdXEeobR76b53LETtpyT' },
        mvcAddress: '1BoatSLRHtKNngkdXEeobR76b53LETtpyT',
      },
    }),
    /does not match the derived MVC key/i,
  );
  await assert.rejects(
    () => createMetaFsRequestSigner({
      identity: { ...IDENTITY, metaId: '0'.repeat(64) },
    }),
    /metaId must equal SHA256\(address\)/i,
  );
});

test('createMetaFsRequestSigner rejects nonce values outside 8-128 visible ASCII characters', async () => {
  for (const nonce of ['short', 'has space inside', 'nonce-with-\u00e9']) {
    const signer = await createMetaFsRequestSigner({
      identity: IDENTITY,
      nonce: () => nonce,
    });
    assert.throws(
      () => signer.signRequest({
        method: 'POST',
        pathWithQuery: '/api/v1/files/multipart/initiate',
        rawBody: '{}',
      }),
      /8-128 visible ASCII/i,
    );
  }
});
