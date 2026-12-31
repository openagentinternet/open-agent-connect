/**
 * On-chain OAC PIN Engram Publisher (`/protocols/metabot-engram`).
 *
 * Respects per-Bot `engramChainPolicy` (`off` | `standard` | `continuous`),
 * throttles high-frequency `continuous` writes, caps daily broadcasts, encrypts
 * cognitive bodies with deterministic HKDF-SHA256 + AES-256-GCM, and chains
 * every broadcast to `prevPinId` to form an immutable worldline.
 */

import type { Signer } from '../signing/signer';
import type { EngramNode, EngramNodeKind, EngramStore } from './engramStore';
import {
  buildEncryptedEngramEnvelope,
  deriveEngramKey,
  ENGRAM_PIN_PATH,
} from './engramPinProtocol';
import type { EngramChainPolicy } from './memoryTypes';

export const ENGRAM_CONTINUOUS_DAILY_CAP = 24;
export const ENGRAM_CONTINUOUS_MIN_INTERVAL_MS = 10 * 60 * 1000;
export const ENGRAM_STANDARD_DAILY_CAP = 6;

const STANDARD_KINDS: ReadonlySet<EngramNodeKind> = new Set([
  'daily_consolidation',
  'self_identity',
  'milestone',
]);

const CONTINUOUS_KINDS: ReadonlySet<EngramNodeKind> = new Set([
  'daily_consolidation',
  'self_identity',
  'milestone',
  'value_boundary',
  'work_review',
  'long_term_memory',
]);

export function shouldPublishEngramKindForPolicy(
  policy: EngramChainPolicy,
  nodeKind: EngramNodeKind,
): boolean {
  if (policy === 'off') return false;
  if (policy === 'standard') return STANDARD_KINDS.has(nodeKind);
  return CONTINUOUS_KINDS.has(nodeKind);
}

export interface EngramPublisherDeps {
  engramStore: EngramStore;
  signer: Signer;
  resolvePolicy: () => Promise<EngramChainPolicy>;
  resolveEncryptionKey: () => Promise<{ key: Buffer; keyScope: 'owner' | 'bot' } | null>;
  nowImpl?: () => number;
}

export interface PublishEngramResult {
  nodeId: string;
  status: 'published' | 'skipped' | 'throttled' | 'failed';
  pinId?: string;
  prevPinId?: string | null;
  bytes?: number;
  reason?: string;
}

export interface PreviewEngramResult {
  nodeId: string;
  nodeKind: EngramNodeKind;
  title: string;
  prevPinId: string | null;
  refsCount: number;
  encryptedBytes: number;
  policyAllowed: boolean;
  policy: EngramChainPolicy;
}

export interface EngramPinPublisher {
  previewNode(nodeId: string): Promise<PreviewEngramResult | null>;
  publishNode(nodeId: string, options?: { bypassThrottle?: boolean; force?: boolean }): Promise<PublishEngramResult>;
  publishNodesInOrder(nodes: readonly EngramNode[], options?: { bypassThrottle?: boolean }): Promise<PublishEngramResult[]>;
  flushPending(limit?: number): Promise<PublishEngramResult[]>;
}

export function createEngramPinPublisher(deps: EngramPublisherDeps): EngramPinPublisher {
  const nowFn = deps.nowImpl ?? (() => Date.now());

  async function buildEnvelopeForNode(node: EngramNode) {
    const resolvedKey = await deps.resolveEncryptionKey();
    if (!resolvedKey) return null;
    const worldline = await deps.engramStore.getWorldlineSummary();
    const edges = await deps.engramStore.listEdgesForNode(node.id);
    const synapses: Array<{
      targetNodeId: string;
      targetPinId: string | null;
      edgeKind: string;
      weight: number;
      rationale: string | null;
    }> = [];
    const refPinIds: string[] = [];

    for (const edge of edges.slice(0, 20)) {
      const neighborId = edge.sourceNodeId === node.id ? edge.targetNodeId : edge.sourceNodeId;
      const neighbor = await deps.engramStore.getNodeById(neighborId);
      if (!neighbor) continue;
      synapses.push({
        targetNodeId: neighbor.id,
        targetPinId: neighbor.pinId,
        edgeKind: edge.edgeKind,
        weight: edge.weight,
        rationale: edge.rationale,
      });
      if (neighbor.pinId) refPinIds.push(neighbor.pinId);
    }

    const prevPinId = worldline.headNode?.pinId ?? null;
    const envelope = buildEncryptedEngramEnvelope({
      key: resolvedKey.key,
      keyScope: resolvedKey.keyScope,
      kind: node.nodeKind,
      layer: node.memoryLayer,
      prevPinId,
      refs: refPinIds,
      occurredAt: node.occurredAtMs,
      body: {
        nodeId: node.id,
        title: node.title,
        summary: node.contentSummary,
        synapses,
      },
    });
    return { envelope, prevPinId, worldline };
  }

  return {
    async previewNode(nodeId) {
      const node = await deps.engramStore.getNodeById(nodeId);
      if (!node) return null;
      const policy = await deps.resolvePolicy();
      const built = await buildEnvelopeForNode(node);
      if (!built) return null;
      const wire = JSON.stringify(built.envelope);
      return {
        nodeId: node.id,
        nodeKind: node.nodeKind,
        title: node.title,
        prevPinId: built.prevPinId,
        refsCount: built.envelope.refs.length,
        encryptedBytes: Buffer.byteLength(wire, 'utf8'),
        policyAllowed: shouldPublishEngramKindForPolicy(policy, node.nodeKind),
        policy,
      };
    },

    async publishNode(nodeId, options) {
      try {
        const node = await deps.engramStore.getNodeById(nodeId);
        if (!node) return { nodeId, status: 'skipped', reason: 'node_not_found' };
        if (node.publishStatus === 'published' && node.pinId) {
          return { nodeId, status: 'skipped', pinId: node.pinId, reason: 'already_published' };
        }

        const policy = await deps.resolvePolicy();
        if (!options?.force && !shouldPublishEngramKindForPolicy(policy, node.nodeKind)) {
          return { nodeId, status: 'skipped', reason: `policy_${policy}_excludes_${node.nodeKind}` };
        }

        const nowMs = nowFn();
        const publishedLast24h = await deps.engramStore.countPublishedSince(nowMs - 86_400_000);
        const dailyCap = policy === 'continuous' ? ENGRAM_CONTINUOUS_DAILY_CAP : ENGRAM_STANDARD_DAILY_CAP;
        if (!options?.force && publishedLast24h >= dailyCap) {
          await deps.engramStore.markNodePendingPublish(node.id, nowMs);
          return { nodeId, status: 'throttled', reason: `daily_cap_reached:${publishedLast24h}/${dailyCap}` };
        }

        const built = await buildEnvelopeForNode(node);
        if (!built) {
          await deps.engramStore.markNodePublishFailed(node.id, 'encryption_key_unavailable', nowMs);
          return { nodeId, status: 'failed', reason: 'encryption_key_unavailable' };
        }

        const isHighFreq = !STANDARD_KINDS.has(node.nodeKind);
        if (
          !options?.force
          && !options?.bypassThrottle
          && isHighFreq
          && built.worldline.lastPublishedAtMs != null
          && nowMs - built.worldline.lastPublishedAtMs < ENGRAM_CONTINUOUS_MIN_INTERVAL_MS
        ) {
          await deps.engramStore.markNodePendingPublish(node.id, nowMs);
          return { nodeId, status: 'throttled', reason: 'continuous_min_interval' };
        }

        const wire = JSON.stringify(built.envelope);
        const writeRes = await deps.signer.writePin({
          operation: 'create',
          path: ENGRAM_PIN_PATH,
          encryption: '0',
          version: '1.0.0',
          contentType: 'application/json',
          payload: wire,
          encoding: 'utf-8',
          network: 'mvc',
        });

        const pinId = String(writeRes.pinId ?? '').trim();
        if (!pinId) {
          await deps.engramStore.markNodePublishFailed(node.id, 'write_pin_no_pinid', nowMs);
          return { nodeId, status: 'failed', reason: 'write_pin_no_pinid' };
        }

        await deps.engramStore.markNodePublished(node.id, {
          pinId,
          prevPinId: built.prevPinId,
          nowMs,
        });

        return {
          nodeId,
          status: 'published',
          pinId,
          prevPinId: built.prevPinId,
          bytes: Buffer.byteLength(wire, 'utf8'),
        };
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        await deps.engramStore.markNodePublishFailed(nodeId, reason, nowFn()).catch(() => undefined);
        return { nodeId, status: 'failed', reason };
      }
    },

    async publishNodesInOrder(nodes, options) {
      const results: PublishEngramResult[] = [];
      for (const node of nodes) {
        if (!node?.id) continue;
        results.push(await this.publishNode(node.id, options));
      }
      return results;
    },

    async flushPending(limit = 3) {
      const pending = await deps.engramStore.listPendingPublishNodes(limit);
      return this.publishNodesInOrder(pending);
    },
  };
}

export { deriveEngramKey, ENGRAM_PIN_PATH };
