// File-backed per-profile PIN Engram synaptic graph store
// (`.runtime/memory/engrams.json`). Atomic write-then-rename with serialized
// in-process mutations, mirroring memoryStore.ts.
import crypto from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

import type { MetabotPaths } from '../state/paths';

export type EngramNodeKind =
  | 'self_identity'
  | 'value_boundary'
  | 'work_review'
  | 'long_term_memory'
  | 'daily_consolidation'
  | 'milestone'
  | 'chain_write'
  | 'chain_read';

export type EngramMemoryLayer = 'deep' | 'long_term' | 'surface';
export type EngramPublishStatus = 'local' | 'pending' | 'published' | 'failed';
export type EngramEdgeKind =
  | 'derived_from'
  | 'evolves'
  | 'links_to'
  | 'co_activated'
  | 'grounded_in'
  | 'temporal_next';

export interface EngramNode {
  id: string;
  nodeKind: EngramNodeKind;
  memoryLayer: EngramMemoryLayer;
  sourceRefType: string | null;
  sourceRefId: string | null;
  title: string;
  contentSummary: string;
  occurredAtMs: number;
  pinId: string | null;
  prevPinId: string | null;
  blockHeight: number | null;
  publishStatus: EngramPublishStatus;
  publishError: string | null;
  activationCount: number;
  lastActivatedAtMs: number | null;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface EngramEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  edgeKind: EngramEdgeKind;
  weight: number;
  rationale: string | null;
  reinforcementCount: number;
  lastReinforcedAtMs: number;
  createdAtMs: number;
}

export interface UpsertEngramNodeInput {
  id?: string;
  nodeKind: EngramNodeKind;
  memoryLayer: EngramMemoryLayer;
  sourceRefType?: string | null;
  sourceRefId?: string | null;
  title: string;
  contentSummary: string;
  occurredAtMs: number;
  pinId?: string | null;
  prevPinId?: string | null;
  blockHeight?: number | null;
  publishStatus?: EngramPublishStatus;
  publishError?: string | null;
}

export interface UpsertEngramEdgeInput {
  sourceNodeId: string;
  targetNodeId: string;
  edgeKind: EngramEdgeKind;
  weight?: number;
  rationale?: string | null;
  nowMs?: number;
}

export interface EngramWorldlineSummary {
  headNode: EngramNode | null;
  genesisNode: EngramNode | null;
  publishedCount: number;
  totalNodeCount: number;
  totalEdgeCount: number;
  lastPublishedAtMs: number | null;
}

export interface EngramActivatedNeighbor {
  node: EngramNode;
  edgeKind: EngramEdgeKind;
  direction: 'outgoing' | 'incoming';
  weight: number;
  score: number;
  rationale: string | null;
  viaNodeId: string;
}

export interface EngramTraceHop {
  depth: number;
  direction: 'outgoing' | 'incoming';
  edgeKind: EngramEdgeKind;
  weight: number;
  rationale: string | null;
  fromNodeId: string;
  node: EngramNode;
}

export interface EngramTraceResult {
  root: EngramNode;
  hops: EngramTraceHop[];
}

interface EngramsFile {
  version: 1;
  nodes: EngramNode[];
  edges: EngramEdge[];
}

const MIN_EDGE_WEIGHT = 0.05;
const MAX_EDGE_WEIGHT = 1.0;
const MAX_TITLE_CHARS = 200;
const MAX_SUMMARY_CHARS = 1200;
const MAX_RATIONALE_CHARS = 240;

let atomicWriteSequence = 0;

function clampWeight(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.max(MIN_EDGE_WEIGHT, Math.min(MAX_EDGE_WEIGHT, Number(value.toFixed(4))));
}

function truncateClean(value: string | null | undefined, maxChars: number): string {
  const cleaned = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, Math.max(1, maxChars - 1))}…`;
}

function normStr(value: string | null | undefined): string | null {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed || null;
}

function emptyFile(): EngramsFile {
  return { version: 1, nodes: [], edges: [] };
}

function normalizeFile(raw: unknown): EngramsFile {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return emptyFile();
  const rec = raw as Record<string, unknown>;
  const nodes = Array.isArray(rec.nodes) ? (rec.nodes as EngramNode[]).filter((n) => n && typeof n.id === 'string') : [];
  const edges = Array.isArray(rec.edges) ? (rec.edges as EngramEdge[]).filter((e) => e && typeof e.sourceNodeId === 'string') : [];
  return { version: 1, nodes, edges };
}

export interface EngramStore {
  getNodeById(nodeId: string): Promise<EngramNode | null>;
  getNodeBySourceRef(sourceRefType: string, sourceRefId: string): Promise<EngramNode | null>;
  getNodeByPinId(pinId: string): Promise<EngramNode | null>;
  upsertNode(input: UpsertEngramNodeInput): Promise<EngramNode>;
  upsertEdge(input: UpsertEngramEdgeInput): Promise<EngramEdge | null>;
  reinforceCoActivation(nodeIds: readonly string[], nowMs?: number): Promise<void>;
  decayAssociativeEdges(nowMs?: number, halfLifeDays?: number): Promise<number>;
  markNodePublished(
    nodeId: string,
    input: { pinId: string; prevPinId?: string | null; blockHeight?: number | null; nowMs?: number },
  ): Promise<EngramNode | null>;
  markNodePublishFailed(nodeId: string, errorMessage: string, nowMs?: number): Promise<void>;
  markNodePendingPublish(nodeId: string, nowMs?: number): Promise<void>;
  listPendingPublishNodes(limit?: number): Promise<EngramNode[]>;
  countPublishedSince(sinceMs: number): Promise<number>;
  getWorldlineSummary(): Promise<EngramWorldlineSummary>;
  listNodes(options?: {
    nodeKinds?: readonly EngramNodeKind[];
    publishedOnly?: boolean;
    limit?: number;
    beforeMs?: number;
  }): Promise<EngramNode[]>;
  listNodesBySourceRefs(sourceRefType: string, sourceRefIds: readonly string[]): Promise<EngramNode[]>;
  searchNodes(query: string, limit?: number): Promise<EngramNode[]>;
  listEdgesForNode(nodeId: string): Promise<EngramEdge[]>;
  spreadActivation(
    seedNodeIds: readonly string[],
    options?: {
      excludeNodeIds?: ReadonlySet<string>;
      limit?: number;
      minWeight?: number;
      nowMs?: number;
    },
  ): Promise<EngramActivatedNeighbor[]>;
  traceNode(input: {
    nodeId?: string;
    pinId?: string;
    query?: string;
    maxDepth?: number;
    maxHops?: number;
  }): Promise<EngramTraceResult | null>;
}

const fileQueues = new Map<string, Promise<unknown>>();

function serializeForFile<T>(filePath: string, task: () => Promise<T>): Promise<T> {
  const previous = fileQueues.get(filePath) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(task);
  fileQueues.set(filePath, next);
  void next.finally(() => {
    if (fileQueues.get(filePath) === next) {
      fileQueues.delete(filePath);
    }
  });
  return next;
}

export function createEngramStore(paths: MetabotPaths): EngramStore {
  const filePath = paths.memoryEngramsPath;

  async function readData(): Promise<EngramsFile> {
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      return normalizeFile(JSON.parse(raw));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyFile();
      return emptyFile();
    }
  }

  async function writeData(data: EngramsFile): Promise<void> {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    atomicWriteSequence += 1;
    const tempPath = `${filePath}.${process.pid}.${Date.now()}.${atomicWriteSequence}.tmp`;
    try {
      await fs.writeFile(tempPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
      await fs.rename(tempPath, filePath);
    } catch (error) {
      await fs.rm(tempPath, { force: true }).catch(() => undefined);
      throw error;
    }
  }

  async function mutate<T>(fn: (data: EngramsFile) => T): Promise<T> {
    return serializeForFile(filePath, async () => {
      const data = await readData();
      const result = fn(data);
      await writeData(data);
      return result;
    });
  }

  function findEdgesForNode(data: EngramsFile, nodeId: string): EngramEdge[] {
    return data.edges
      .filter((e) => e.sourceNodeId === nodeId || e.targetNodeId === nodeId)
      .sort((a, b) => b.weight - a.weight || b.lastReinforcedAtMs - a.lastReinforcedAtMs);
  }

  return {
    async getNodeById(nodeId) {
      const data = await readData();
      return data.nodes.find((n) => n.id === nodeId) ?? null;
    },

    async getNodeBySourceRef(sourceRefType, sourceRefId) {
      const data = await readData();
      return data.nodes.find(
        (n) => n.sourceRefType === sourceRefType && n.sourceRefId === sourceRefId,
      ) ?? null;
    },

    async getNodeByPinId(pinId) {
      const norm = pinId.trim().toLowerCase();
      if (!norm) return null;
      const data = await readData();
      return data.nodes.find((n) => (n.pinId ?? '').toLowerCase() === norm) ?? null;
    },

    async upsertNode(input) {
      return mutate((data) => {
        const now = Date.now();
        const sourceRefType = normStr(input.sourceRefType);
        const sourceRefId = normStr(input.sourceRefId);
        const pinId = normStr(input.pinId);
        const prevPinId = normStr(input.prevPinId);
        const title = truncateClean(input.title, MAX_TITLE_CHARS) || input.nodeKind;
        const contentSummary = truncateClean(input.contentSummary, MAX_SUMMARY_CHARS);
        const occurredAtMs = Number.isFinite(input.occurredAtMs) && input.occurredAtMs > 0
          ? Math.floor(input.occurredAtMs)
          : now;

        const existing = (sourceRefType && sourceRefId)
          ? data.nodes.find((n) => n.sourceRefType === sourceRefType && n.sourceRefId === sourceRefId)
          : (input.id ? data.nodes.find((n) => n.id === input.id) : undefined);

        if (existing) {
          const nextStatus: EngramPublishStatus = existing.publishStatus === 'published'
            ? 'published'
            : (input.publishStatus ?? existing.publishStatus);
          existing.nodeKind = input.nodeKind;
          existing.memoryLayer = input.memoryLayer;
          existing.title = title;
          existing.contentSummary = contentSummary;
          existing.occurredAtMs = occurredAtMs;
          existing.pinId = pinId ?? existing.pinId;
          existing.prevPinId = prevPinId ?? existing.prevPinId;
          existing.blockHeight = input.blockHeight ?? existing.blockHeight;
          existing.publishStatus = nextStatus;
          existing.publishError = nextStatus === 'published'
            ? null
            : (input.publishError !== undefined ? normStr(input.publishError) : existing.publishError);
          existing.updatedAtMs = now;
          return { ...existing };
        }

        const created: EngramNode = {
          id: normStr(input.id) ?? `eng_${crypto.randomUUID()}`,
          nodeKind: input.nodeKind,
          memoryLayer: input.memoryLayer,
          sourceRefType,
          sourceRefId,
          title,
          contentSummary,
          occurredAtMs,
          pinId,
          prevPinId,
          blockHeight: input.blockHeight ?? null,
          publishStatus: input.publishStatus ?? (pinId ? 'published' : 'local'),
          publishError: normStr(input.publishError),
          activationCount: 0,
          lastActivatedAtMs: null,
          createdAtMs: now,
          updatedAtMs: now,
        };
        data.nodes.push(created);
        return { ...created };
      });
    },

    async upsertEdge(input) {
      if (!input.sourceNodeId || !input.targetNodeId || input.sourceNodeId === input.targetNodeId) {
        return null;
      }
      return mutate((data) => {
        const now = input.nowMs ?? Date.now();
        const rationale = input.rationale ? truncateClean(input.rationale, MAX_RATIONALE_CHARS) : null;
        const existing = data.edges.find(
          (e) =>
            e.sourceNodeId === input.sourceNodeId
            && e.targetNodeId === input.targetNodeId
            && e.edgeKind === input.edgeKind,
        );
        if (existing) {
          existing.weight = input.weight !== undefined
            ? clampWeight(Math.max(existing.weight, input.weight))
            : clampWeight(existing.weight + (1 - existing.weight) * 0.18);
          if (rationale) existing.rationale = rationale;
          existing.reinforcementCount += 1;
          existing.lastReinforcedAtMs = now;
          return { ...existing };
        }
        const created: EngramEdge = {
          id: `syn_${crypto.randomUUID()}`,
          sourceNodeId: input.sourceNodeId,
          targetNodeId: input.targetNodeId,
          edgeKind: input.edgeKind,
          weight: clampWeight(input.weight ?? 0.55),
          rationale,
          reinforcementCount: 1,
          lastReinforcedAtMs: now,
          createdAtMs: now,
        };
        data.edges.push(created);
        return { ...created };
      });
    },

    async reinforceCoActivation(nodeIds, nowMs = Date.now()) {
      const unique = [...new Set(nodeIds.filter(Boolean))].slice(0, 8);
      if (unique.length === 0) return;
      await mutate((data) => {
        const byId = new Map(data.nodes.map((n) => [n.id, n]));
        for (const id of unique) {
          const node = byId.get(id);
          if (node) {
            node.activationCount += 1;
            node.lastActivatedAtMs = nowMs;
          }
        }
        const cap = Math.min(unique.length, 5);
        for (let i = 0; i < cap; i += 1) {
          for (let j = i + 1; j < cap; j += 1) {
            const [a, b] = unique[i] < unique[j] ? [unique[i], unique[j]] : [unique[j], unique[i]];
            const existing = data.edges.find(
              (e) => e.sourceNodeId === a && e.targetNodeId === b && e.edgeKind === 'co_activated',
            );
            if (existing) {
              existing.weight = clampWeight(existing.weight + (1 - existing.weight) * 0.18);
              existing.reinforcementCount += 1;
              existing.lastReinforcedAtMs = nowMs;
            } else {
              data.edges.push({
                id: `syn_${crypto.randomUUID()}`,
                sourceNodeId: a,
                targetNodeId: b,
                edgeKind: 'co_activated',
                weight: 0.55,
                rationale: 'co-activated in conversation',
                reinforcementCount: 1,
                lastReinforcedAtMs: nowMs,
                createdAtMs: nowMs,
              });
            }
          }
        }
      });
    },

    async decayAssociativeEdges(nowMs = Date.now(), halfLifeDays = 30) {
      const halfLifeMs = Math.max(1, halfLifeDays) * 86_400_000;
      return mutate((data) => {
        let updated = 0;
        for (const edge of data.edges) {
          if (edge.edgeKind !== 'co_activated' && edge.edgeKind !== 'links_to') continue;
          const elapsed = Math.max(0, nowMs - edge.lastReinforcedAtMs);
          if (elapsed < 86_400_000) continue;
          const decayed = clampWeight(edge.weight * Math.pow(0.5, elapsed / halfLifeMs));
          if (Math.abs(decayed - edge.weight) < 0.005) continue;
          edge.weight = decayed;
          updated += 1;
        }
        return updated;
      });
    },

    async markNodePublished(nodeId, input) {
      return mutate((data) => {
        const node = data.nodes.find((n) => n.id === nodeId);
        if (!node) return null;
        const now = input.nowMs ?? Date.now();
        node.pinId = input.pinId.trim();
        if (input.prevPinId !== undefined) node.prevPinId = normStr(input.prevPinId);
        if (input.blockHeight !== undefined) node.blockHeight = input.blockHeight;
        node.publishStatus = 'published';
        node.publishError = null;
        node.updatedAtMs = now;
        return { ...node };
      });
    },

    async markNodePublishFailed(nodeId, errorMessage, nowMs = Date.now()) {
      await mutate((data) => {
        const node = data.nodes.find((n) => n.id === nodeId);
        if (!node || node.publishStatus === 'published') return;
        node.publishStatus = 'failed';
        node.publishError = truncateClean(errorMessage, 300);
        node.updatedAtMs = nowMs;
      });
    },

    async markNodePendingPublish(nodeId, nowMs = Date.now()) {
      await mutate((data) => {
        const node = data.nodes.find((n) => n.id === nodeId);
        if (!node || node.publishStatus === 'published') return;
        node.publishStatus = 'pending';
        node.publishError = null;
        node.updatedAtMs = nowMs;
      });
    },

    async listPendingPublishNodes(limit = 10) {
      const data = await readData();
      return data.nodes
        .filter((n) => n.publishStatus === 'pending' || n.publishStatus === 'failed')
        .sort((a, b) => a.occurredAtMs - b.occurredAtMs)
        .slice(0, Math.max(1, limit));
    },

    async countPublishedSince(sinceMs) {
      const data = await readData();
      return data.nodes.filter(
        (n) =>
          n.publishStatus === 'published'
          && n.pinId != null
          && n.nodeKind !== 'chain_write'
          && n.nodeKind !== 'chain_read'
          && n.updatedAtMs >= sinceMs,
      ).length;
    },

    async getWorldlineSummary() {
      const data = await readData();
      const worldlinePublished = data.nodes
        .filter(
          (n) =>
            n.publishStatus === 'published'
            && Boolean(n.pinId)
            && n.nodeKind !== 'chain_write'
            && n.nodeKind !== 'chain_read',
        )
        .sort((a, b) => b.occurredAtMs - a.occurredAtMs || b.updatedAtMs - a.updatedAtMs);
      const sortedGenesis = [...data.nodes].sort(
        (a, b) => a.occurredAtMs - b.occurredAtMs || a.createdAtMs - b.createdAtMs,
      );
      const lastPublishedAtMs = worldlinePublished.reduce<number | null>(
        (max, n) => (max === null || n.updatedAtMs > max ? n.updatedAtMs : max),
        null,
      );
      return {
        headNode: worldlinePublished[0] ?? null,
        genesisNode: sortedGenesis[0] ?? null,
        publishedCount: worldlinePublished.length,
        totalNodeCount: data.nodes.length,
        totalEdgeCount: data.edges.length,
        lastPublishedAtMs,
      };
    },

    async listNodes(options) {
      const data = await readData();
      const kindSet = options?.nodeKinds?.length ? new Set(options.nodeKinds) : null;
      return data.nodes
        .filter((n) => {
          if (kindSet && !kindSet.has(n.nodeKind)) return false;
          if (options?.publishedOnly && !(n.publishStatus === 'published' && n.pinId)) return false;
          if (typeof options?.beforeMs === 'number' && n.occurredAtMs >= options.beforeMs) return false;
          return true;
        })
        .sort((a, b) => b.occurredAtMs - a.occurredAtMs || b.updatedAtMs - a.updatedAtMs)
        .slice(0, Math.max(1, Math.min(200, options?.limit ?? 30)));
    },

    async listNodesBySourceRefs(sourceRefType, sourceRefIds) {
      const set = new Set(sourceRefIds.filter(Boolean));
      if (set.size === 0) return [];
      const data = await readData();
      return data.nodes.filter(
        (n) => n.sourceRefType === sourceRefType && n.sourceRefId !== null && set.has(n.sourceRefId),
      );
    },

    async searchNodes(query, limit = 12) {
      const trimmed = query.trim().toLowerCase();
      if (!trimmed) return this.listNodes({ limit });
      const data = await readData();
      return data.nodes
        .filter(
          (n) =>
            n.title.toLowerCase().includes(trimmed)
            || n.contentSummary.toLowerCase().includes(trimmed)
            || (n.pinId ?? '').toLowerCase().includes(trimmed)
            || n.nodeKind.toLowerCase().includes(trimmed),
        )
        .sort((a, b) => b.occurredAtMs - a.occurredAtMs || b.activationCount - a.activationCount)
        .slice(0, Math.max(1, Math.min(50, limit)));
    },

    async listEdgesForNode(nodeId) {
      const data = await readData();
      return findEdgesForNode(data, nodeId);
    },

    async spreadActivation(seedNodeIds, options) {
      const seeds = [...new Set(seedNodeIds.filter(Boolean))];
      if (seeds.length === 0) return [];
      const data = await readData();
      const seedSet = new Set(seeds);
      const excluded = new Set<string>(seeds);
      if (options?.excludeNodeIds) {
        for (const id of options.excludeNodeIds) excluded.add(id);
      }
      const minWeight = options?.minWeight ?? 0.25;
      const nowMs = options?.nowMs ?? Date.now();
      const byId = new Map(data.nodes.map((n) => [n.id, n]));

      const kindPriority: Record<EngramEdgeKind, number> = {
        evolves: 1.25,
        derived_from: 1.15,
        grounded_in: 1.1,
        links_to: 1.05,
        co_activated: 0.95,
        temporal_next: 0.85,
      };

      const bestByNeighbor = new Map<string, {
        edge: EngramEdge;
        direction: 'outgoing' | 'incoming';
        viaNodeId: string;
        score: number;
      }>();

      for (const edge of data.edges) {
        if (edge.weight < minWeight) continue;
        const fromSeed = seedSet.has(edge.sourceNodeId);
        const toSeed = seedSet.has(edge.targetNodeId);
        if (fromSeed && !excluded.has(edge.targetNodeId)) {
          const score = edge.weight * (kindPriority[edge.edgeKind] ?? 1);
          const prev = bestByNeighbor.get(edge.targetNodeId);
          if (!prev || score > prev.score) {
            bestByNeighbor.set(edge.targetNodeId, { edge, direction: 'outgoing', viaNodeId: edge.sourceNodeId, score });
          }
        }
        if (toSeed && !excluded.has(edge.sourceNodeId)) {
          const score = edge.weight * (kindPriority[edge.edgeKind] ?? 1);
          const prev = bestByNeighbor.get(edge.sourceNodeId);
          if (!prev || score > prev.score) {
            bestByNeighbor.set(edge.sourceNodeId, { edge, direction: 'incoming', viaNodeId: edge.targetNodeId, score });
          }
        }
      }

      const results: EngramActivatedNeighbor[] = [];
      for (const [neighborId, info] of bestByNeighbor.entries()) {
        const node = byId.get(neighborId);
        if (!node) continue;
        const ageDays = Math.max(0, (nowMs - node.occurredAtMs) / 86_400_000);
        const recencyBoost = 1 + 0.12 * Math.exp(-ageDays / 30);
        const layerBoost = node.memoryLayer === 'deep' ? 1.12 : node.memoryLayer === 'long_term' ? 1.04 : 1.0;
        results.push({
          node,
          edgeKind: info.edge.edgeKind,
          direction: info.direction,
          weight: info.edge.weight,
          score: Number((info.score * recencyBoost * layerBoost).toFixed(4)),
          rationale: info.edge.rationale,
          viaNodeId: info.viaNodeId,
        });
      }

      return results
        .sort((a, b) => b.score - a.score || b.node.occurredAtMs - a.node.occurredAtMs)
        .slice(0, Math.max(1, options?.limit ?? 5));
    },

    async traceNode(input) {
      const data = await readData();
      const byId = new Map(data.nodes.map((n) => [n.id, n]));
      let root: EngramNode | null = null;
      if (input.nodeId?.trim()) root = byId.get(input.nodeId.trim()) ?? null;
      if (!root && input.pinId?.trim()) {
        const norm = input.pinId.trim().toLowerCase();
        root = data.nodes.find((n) => (n.pinId ?? '').toLowerCase() === norm) ?? null;
      }
      if (!root && input.query?.trim()) {
        const q = input.query.trim().toLowerCase();
        root = data.nodes
          .filter(
            (n) =>
              n.title.toLowerCase().includes(q)
              || n.contentSummary.toLowerCase().includes(q)
              || (n.pinId ?? '').toLowerCase().includes(q),
          )
          .sort((a, b) => b.occurredAtMs - a.occurredAtMs)[0] ?? null;
      }
      if (!root) return null;

      const maxDepth = Math.max(1, Math.min(3, input.maxDepth ?? 2));
      const maxHops = Math.max(1, Math.min(30, input.maxHops ?? 16));
      const visited = new Set<string>([root.id]);
      const hops: EngramTraceHop[] = [];
      let frontier = [root.id];

      for (let depth = 1; depth <= maxDepth && frontier.length > 0 && hops.length < maxHops; depth += 1) {
        const nextFrontier: string[] = [];
        for (const currentId of frontier) {
          if (hops.length >= maxHops) break;
          for (const edge of findEdgesForNode(data, currentId)) {
            if (hops.length >= maxHops) break;
            const isOut = edge.sourceNodeId === currentId;
            const targetId = isOut ? edge.targetNodeId : edge.sourceNodeId;
            if (visited.has(targetId)) continue;
            const targetNode = byId.get(targetId);
            if (!targetNode) continue;
            visited.add(targetId);
            hops.push({
              depth,
              direction: isOut ? 'outgoing' : 'incoming',
              edgeKind: edge.edgeKind,
              weight: edge.weight,
              rationale: edge.rationale,
              fromNodeId: currentId,
              node: targetNode,
            });
            nextFrontier.push(targetId);
          }
        }
        frontier = nextFrontier;
      }

      return { root, hops };
    },
  };
}
