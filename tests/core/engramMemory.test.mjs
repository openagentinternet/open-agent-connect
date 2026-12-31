import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { resolveMetabotPaths } from '../../dist/core/state/paths.js';
import { createMemoryStore } from '../../dist/core/memory/memoryStore.js';
import { createMemoryPolicyStore } from '../../dist/core/memory/memoryPolicy.js';
import { createDreamStore } from '../../dist/core/memory/dreamStore.js';
import { createChainHistoryStore } from '../../dist/core/chainhistory/store.js';
import { createEngramStore } from '../../dist/core/memory/engramStore.js';
import {
  backfillEngramGraph,
  buildEngramAssociationBlock,
  buildTemporalExistenceAnchorBlock,
  filterRedundantEngramNeighbors,
  formatLocalDateYmd,
  formatMemoryTemporalTag,
  parseLocalDateEndMs,
  runEngramTraceQuery,
  weaveDreamEngrams,
} from '../../dist/core/memory/engramCognition.js';
import {
  buildEncryptedEngramEnvelope,
  decryptEngramEnvelope,
  deriveEngramKey,
  ENGRAM_PIN_PATH,
} from '../../dist/core/memory/engramPinProtocol.js';
import { createEngramPinPublisher } from '../../dist/core/memory/engramPinPublisher.js';
import { buildMemoryBlocksForRequest } from '../../dist/core/memory/memoryService.js';
import { shouldRecordChainWrite } from '../../dist/core/chainhistory/writeLedger.js';

const TEST_MNEMONIC = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const OTHER_MNEMONIC = 'legal winner thank year wave sausage worth useful legal winner thank yellow';

async function makeTempPaths() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'oac-engram-test-'));
  const homeDir = path.join(dir, '.metabot', 'profiles', 'everyday');
  await fs.mkdir(homeDir, { recursive: true });
  return { dir, paths: resolveMetabotPaths(homeDir) };
}

test('OAC EngramPinProtocol encrypts with AES-256-GCM, hides plaintext, and rejects tampering', () => {
  const key = deriveEngramKey(TEST_MNEMONIC, 'idq1everyday0000000000000000000000000000');
  const wrongKey = deriveEngramKey(OTHER_MNEMONIC, 'idq1everyday0000000000000000000000000000');
  const secret = 'Private partner reflection: prefer direct engineering trade-offs';
  const prevPin = '1'.repeat(64) + 'i0';
  const refPin = '2'.repeat(64) + 'i0';

  const env = buildEncryptedEngramEnvelope({
    key,
    keyScope: 'bot',
    kind: 'daily_consolidation',
    layer: 'surface',
    prevPinId: prevPin,
    refs: [refPin, refPin, prevPin],
    occurredAt: Date.parse('2027-01-01T00:00:00.000Z'),
    body: {
      nodeId: 'eng_1',
      title: 'Dream 2027-01-01',
      summary: secret,
      synapses: [{ targetNodeId: 'eng_0', targetPinId: refPin, edgeKind: 'links_to', weight: 0.8, rationale: 'shared' }],
    },
  });

  assert.deepEqual(env.refs, [refPin]);
  assert.doesNotMatch(JSON.stringify(env), /Private partner reflection/);
  assert.equal(decryptEngramEnvelope(key, env).summary, secret);
  assert.throws(() => decryptEngramEnvelope(wrongKey, env));
  assert.throws(() => decryptEngramEnvelope(key, { ...env, contentHash: '0'.repeat(64) }));
  assert.equal(shouldRecordChainWrite(ENGRAM_PIN_PATH), false);
});

test('OAC EngramStore + weaveDreamEngrams + local-date parsing + backfill + trace work end to end', async () => {
  const { dir, paths } = await makeTempPaths();
  try {
    const engramStore = createEngramStore(paths);
    const memoryStore = createMemoryStore(paths);
    const dreamStore = createDreamStore(paths);
    const chainHistory = createChainHistoryStore(paths);

    // Local date parsing never shifts yesterday's dream into the future in UTC+8.
    const jan1Morning = new Date(2027, 0, 1, 5, 0, 0, 0).getTime();
    const dec31Ms = parseLocalDateEndMs('2026-12-31', jan1Morning);
    assert.ok(dec31Ms < jan1Morning);
    assert.equal(formatLocalDateYmd(new Date(dec31Ms)), '2026-12-31');
    assert.match(formatMemoryTemporalTag(dec31Ms, jan1Morning), /^\[2026-12-31 · \d+h ago\]$/);

    // Seed existing OAC history then run cold-start backfill.
    const pin1 = 'a'.repeat(64) + 'i0';
    await chainHistory.recordWrite({
      pinId: pin1,
      path: '/protocols/simplenote',
      operation: 'create',
      contentText: 'PIN neuron architecture note',
      occurredAtMs: jan1Morning - 2 * 86_400_000,
    });
    await dreamStore.upsertDailySummary({
      summaryDate: '2026-12-28',
      summaryText: 'Brainstormed PIN neuron memory graph for OAC and IDBots',
      sections: { human: '', self: '', world: '', reflection: '' },
      stats: { sessionCount: 1, orderSessionCount: 0, orderCount: 0, taskRunCount: 0, messageCount: 2, activityCharCount: 100 },
      sessionRefs: [],
    });
    await dreamStore.upsertDailySummary({
      summaryDate: '2026-12-30',
      summaryText: `Published pin://${pin1} about PIN neuron architecture`,
      sections: { human: '', self: '', world: '', reflection: '' },
      stats: { sessionCount: 1, orderSessionCount: 0, orderCount: 0, taskRunCount: 0, messageCount: 2, activityCharCount: 100 },
      sessionRefs: [],
    });
    const mem = await memoryStore.create({
      text: 'Partner wants PIN neuron memory built into OAC and IDBots',
      scopeKind: 'owner',
      scopeKey: 'owner:self',
      isExplicit: true,
    });

    const first = await backfillEngramGraph({
      engramStore,
      memoryStore,
      dreamStore,
      chainHistoryStore: chainHistory,
      nowMs: jan1Morning,
    });
    assert.equal(first.skipped, false);
    assert.equal(first.dailyNodes, 2);
    assert.equal(first.memoryNodes, 1);
    assert.equal(first.chainWriteNodes, 1);

    const second = await backfillEngramGraph({ engramStore, memoryStore, dreamStore, chainHistoryStore: chainHistory, nowMs: jan1Morning });
    assert.equal(second.skipped, true);

    // Weave another dream night and check temporal_next + cross-day resonance + trace.
    const night2 = await weaveDreamEngrams({
      store: engramStore,
      date: '2026-12-31',
      dailySummary: 'Shipped PIN neuron memory PR and temporal anchor for OAC and IDBots',
      importantMemories: [{ memoryId: mem.id, text: mem.text }],
      valueLessons: [],
      workReviews: [],
      selfIdentity: 'I am Everyday, now anchored on a continuous PIN worldline.',
      nowMs: jan1Morning,
    });
    assert.ok(night2.crossDayLinks >= 1);
    assert.ok(night2.identityNode);

    const traced = await runEngramTraceQuery(engramStore, { mode: 'trace', nodeId: night2.dailyNode.id }, jan1Morning);
    assert.match(traced.formatted, /temporal_next/);
    assert.match(traced.formatted, /2026-12-31/);

    // buildMemoryBlocksForRequest injects <temporal_existence_anchor> and temporal memory tags.
    const blocks = await buildMemoryBlocksForRequest(paths, {
      channel: 'cowork_ui',
      userText: 'PIN neuron memory',
    });
    assert.match(blocks.xml, /<temporal_existence_anchor>/);
    assert.match(blocks.xml, /engram_chain_policy: standard/);
    assert.match(blocks.xml, /<ownerMemories>/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('OAC EngramPinPublisher honors off / standard / continuous, prevPinId chaining, and throttling', async () => {
  const { dir, paths } = await makeTempPaths();
  try {
    const engramStore = createEngramStore(paths);
    const policyStore = createMemoryPolicyStore(paths);

    let fakeNow = Date.parse('2027-01-01T05:00:00.000Z');
    let seq = 0;
    const broadcasts = [];
    const fakeSigner = {
      getIdentity: async () => ({ globalMetaId: 'idq1everyday', metaId: '1Everyday', mvcAddress: '1Addr' }),
      getPrivateChatIdentity: async () => ({ publicKey: '02', privateKey: '01' }),
      writePin: async (req) => {
        assert.equal(req.path, ENGRAM_PIN_PATH);
        seq += 1;
        const pinId = String(seq).padStart(64, '0') + 'i0';
        broadcasts.push({ pinId, envelope: JSON.parse(String(req.payload)) });
        return {
          pinId,
          txids: [pinId.slice(0, 64)],
          totalCost: 1,
          network: 'mvc',
          operation: 'create',
          path: ENGRAM_PIN_PATH,
          contentType: 'application/json',
          encoding: 'utf-8',
          globalMetaId: 'idq1everyday',
          mvcAddress: '1Addr',
        };
      },
    };

    const key = deriveEngramKey(TEST_MNEMONIC, 'idq1everyday');
    const publisher = createEngramPinPublisher({
      engramStore,
      signer: fakeSigner,
      resolvePolicy: async () => (await policyStore.effectivePolicy()).engramChainPolicy,
      resolveEncryptionKey: async () => ({ key, keyScope: 'bot' }),
      nowImpl: () => fakeNow,
    });

    const daily = await engramStore.upsertNode({
      nodeKind: 'daily_consolidation',
      memoryLayer: 'surface',
      title: 'Dream 2026-12-31',
      contentSummary: 'Nightly dream',
      occurredAtMs: fakeNow - 60_000,
    });
    const mem = await engramStore.upsertNode({
      nodeKind: 'long_term_memory',
      memoryLayer: 'long_term',
      title: 'Durable fact',
      contentSummary: 'Partner values crisp verification',
      occurredAtMs: fakeNow - 10_000,
    });

    // Standard publishes daily, skips long_term_memory.
    const r1 = await publisher.publishNodesInOrder([daily, mem]);
    assert.equal(r1[0].status, 'published');
    assert.equal(r1[1].status, 'skipped');
    assert.equal(broadcasts[0].envelope.prevPinId, null);

    // Continuous throttles mem right after daily, then publishes after 11m chained to daily's pinId.
    await policyStore.setOverride({ engramChainPolicy: 'continuous' });
    const throttled = await publisher.publishNode(mem.id);
    assert.equal(throttled.status, 'throttled');

    fakeNow += 11 * 60 * 1000;
    const flushed = await publisher.flushPending(5);
    assert.equal(flushed[0].status, 'published');
    assert.equal(broadcasts[1].envelope.prevPinId, broadcasts[0].pinId);

    // Redundancy filter drops live self_identity & <7d daily summaries.
    const anchor = buildTemporalExistenceAnchorBlock({
      nowMs: fakeNow,
      worldline: await engramStore.getWorldlineSummary(),
      chainPolicy: 'continuous',
    });
    assert.match(anchor, /chain_engrams=2/);
    assert.equal(
      filterRedundantEngramNeighbors([{
        node: { ...daily, occurredAtMs: fakeNow - 86_400_000 },
        edgeKind: 'derived_from',
        direction: 'outgoing',
        weight: 0.8,
        score: 0.8,
        rationale: null,
        viaNodeId: mem.id,
      }], fakeNow).length,
      0,
    );
    assert.equal(buildEngramAssociationBlock([], { nowMs: fakeNow }), '');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
