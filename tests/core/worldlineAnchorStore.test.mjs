import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  createWorldlineAnchorStore,
  formatWorldlineAnchorsPromptBlock,
} from '../../dist/core/memory/worldlineAnchorStore.js';
import {
  WORLDLINE_PIN_PROTOCOL_PATH,
  buildWorldlinePinPayload,
  encryptWorldlineAnchorPayload,
  decryptWorldlineAnchorPayload,
  rehydrateWorldlineFromChain,
} from '../../dist/core/memory/worldlineChainProtocol.js';
import { buildMemoryBlocksForRequest } from '../../dist/core/memory/memoryService.js';
import { resolveMetabotPaths } from '../../dist/core/state/paths.js';

async function makeTempPaths(prefix = 'oac-worldline-') {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  const paths = resolveMetabotPaths(path.join(root, '.metabot', 'profiles', 'everyday'));
  await fs.mkdir(paths.memoryRoot, { recursive: true });
  return { root, paths };
}

test('OAC WorldlineAnchorStore: UTXO supersede, Earned Trust Ledger hard-lock, and memoryService prompt injection', async () => {
  const { root, paths } = await makeTempPaths('oac-wl-utxo-');
  try {
    let nowMs = Date.parse('2026-12-30T10:00:00.000Z');
    const store = createWorldlineAnchorStore(paths, { now: () => nowMs });

    const v1 = await store.mintAnchor({
      kind: 'understanding',
      topicKey: 'style:reply',
      statement: '旧口径：末尾给三项选择题',
      pinId: 'pin_oac_1i0',
      occurredAtMs: nowMs,
    });
    nowMs = Date.parse('2027-01-01T02:00:00.000Z');
    const v2 = await store.mintAnchor({
      kind: 'understanding',
      topicKey: 'style:reply',
      statement: '新口径：自然聊天直接给干货，不强塞选择题',
      pinId: 'pin_oac_2i0',
      occurredAtMs: nowMs,
    });

    assert.deepEqual(v2.spentPriorIds, [v1.anchor.id]);
    assert.equal((await store.getById(v1.anchor.id))?.status, 'spent');
    assert.deepEqual((await store.traceAnchorLineage(v2.anchor.id)).map((a) => a.id), [v2.anchor.id, v1.anchor.id]);

    for (let i = 0; i < 5; i += 1) {
      nowMs += 1_000;
      await store.recordTrustOutcome({ domain: 'code_and_tests', outcome: 'accepted_first_try' });
    }
    assert.equal((await store.getDomainTrustSummary('code_and_tests')).tier, 'trusted');

    await store.recordTrustOutcome({ domain: 'code_and_tests', outcome: 'reworked' });
    assert.equal((await store.getDomainTrustSummary('code_and_tests')).tier, 'aligned');

    for (let i = 0; i < 6; i += 1) {
      await store.recordTrustOutcome({ domain: 'onchain_and_funds', outcome: 'accepted_first_try' });
    }
    assert.equal((await store.getDomainTrustSummary('onchain_and_funds')).tier, 'explicit_owner_gate');

    const block = formatWorldlineAnchorsPromptBlock({
      unspentAnchors: await store.getUnspentAnchors(),
      trustSummaries: await store.getAllTrustSummaries(),
    });
    assert.match(block, /<metabot_worldline_anchors /);
    assert.match(block, /新口径：自然聊天直接给干货/);
    assert.match(block, /onchain_and_funds: explicit_owner_gate/);

    const promptRes = await buildMemoryBlocksForRequest(paths, { channel: 'local', userText: '接着聊' });
    assert.match(promptRes.xml, /<metabot_worldline_anchors /);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('OAC Cold-Start Chain Rehydration: cross-host wire-compatible encrypted PINs reconstruct exact Unspent Anchor Set out of order', async () => {
  assert.equal(WORLDLINE_PIN_PROTOCOL_PATH, '/protocols/metabot-worldline');
  const hostA = await makeTempPaths('oac-wl-hostA-');
  const hostB = await makeTempPaths('oac-wl-hostB-');
  const key = 'shared-metabot-private-key-hex';
  const wrongKey = 'wrong-key-hex';

  try {
    const storeA = createWorldlineAnchorStore(hostA.paths);
    const a1 = (await storeA.mintAnchor({
      kind: 'identity',
      topicKey: 'identity:self',
      statement: 'Everyday v1',
      occurredAtMs: 1_700_000_000_000,
      pinId: 'pin_a1i0',
    })).anchor;
    const a2 = (await storeA.mintAnchor({
      kind: 'identity',
      topicKey: 'identity:self',
      statement: 'Everyday v2 — UTXO Worldline',
      occurredAtMs: 1_700_000_100_000,
      pinId: 'pin_a2i0',
    })).anchor;
    const b1 = (await storeA.mintAnchor({
      kind: 'understanding',
      topicKey: 'ops:space',
      statement: 'SPACE 低余额主动提醒',
      occurredAtMs: 1_700_000_050_000,
      pinId: 'pin_b1i0',
    })).anchor;

    const pins = [a2, b1, a1].map((anchor) => {
      const env = encryptWorldlineAnchorPayload(buildWorldlinePinPayload(anchor), key);
      const raw = JSON.stringify(env);
      assert.equal(raw.includes(anchor.statement), false);
      assert.throws(() => decryptWorldlineAnchorPayload(raw, wrongKey));
      return { pinId: anchor.pinId, content: raw };
    });

    const storeB = createWorldlineAnchorStore(hostB.paths);
    const res1 = await rehydrateWorldlineFromChain(storeB, key, pins);
    assert.equal(res1.decryptedCount, 3);
    assert.equal(res1.mintedCount, 3);
    assert.equal(res1.unspentCount, 2);
    assert.equal(res1.spentCount, 1);
    assert.deepEqual(
      new Set((await storeB.getUnspentAnchors()).map((a) => a.id)),
      new Set([a2.id, b1.id]),
    );
    assert.equal((await storeB.getById(a1.id))?.status, 'spent');

    // Idempotent second replay.
    const res2 = await rehydrateWorldlineFromChain(storeB, key, pins);
    assert.equal(res2.mintedCount, 0);
    assert.equal(res2.alreadyPresentCount, 3);
    assert.equal(res2.unspentCount, 2);
  } finally {
    await fs.rm(hostA.root, { recursive: true, force: true });
    await fs.rm(hostB.root, { recursive: true, force: true });
  }
});
