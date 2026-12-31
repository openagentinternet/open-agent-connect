/**
 * Pure cognitive helpers for OAC's PIN Engram memory & temporal existence layer:
 *
 *  - Local calendar date parsing (`parseLocalDateEndMs`, zero UTC+N future drift)
 *  - Temporal Existence Anchor (`buildTemporalExistenceAnchorBlock`)
 *  - Non-redundant 1-hop spreading-activation renderer (`buildEngramAssociationBlock`)
 *  - Nightly Dream synaptic weaver (`weaveDreamEngrams`)
 *  - One-shot local history backfill (`backfillEngramGraph`)
 *  - `metabot engram trace` query & formatter (`runEngramTraceQuery`)
 */

import type { ChainHistoryStore } from '../chainhistory/store';
import type { DreamStore } from './dreamStore';
import type {
  EngramActivatedNeighbor,
  EngramEdgeKind,
  EngramMemoryLayer,
  EngramNode,
  EngramNodeKind,
  EngramStore,
  EngramTraceResult,
  EngramWorldlineSummary,
} from './engramStore';
import type { MemoryStore } from './memoryStore';
import type { EngramChainPolicy } from './memoryTypes';

export const ENGRAM_ASSOCIATIONS_MAX_CHARS = 1200;
const MIN_REAL_EPOCH_MS = 946_684_800_000; // 2000-01-01
const RECENT_SUMMARY_DEDUP_WINDOW_MS = 7 * 86_400_000;
const CROSS_DAY_MAX_LINKS = 5;
const CROSS_DAY_MIN_SIMILARITY = 0.2;
const CROSS_DAY_MIN_SHARED_TOKENS = 2;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const PIN_ID_RE = /\b[0-9a-f]{64}i\d+\b/gi;
const PIN_URI_RE = /(?:pin|metafile):\/\/([0-9a-f]{64}i\d+)/gi;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatLocalDateYmd(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseLocalDateEndMs(ymd: string, nowMs = Date.now()): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return nowMs;
  const endOfDay = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 0, 0).getTime();
  if (!Number.isFinite(endOfDay)) return nowMs;
  return Math.min(endOfDay, nowMs);
}

export function formatRelativeAge(fromMs: number, nowMs: number): string {
  const diffMs = nowMs - fromMs;
  if (!Number.isFinite(diffMs)) return 'unknown';
  if (diffMs < 0) {
    const aheadMin = Math.round(Math.abs(diffMs) / 60_000);
    return aheadMin < 60 ? `in ${aheadMin}m` : `in ${Math.round(aheadMin / 60)}h`;
  }
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

export function formatMemoryTemporalTag(timestampMs: number | null | undefined, nowMs = Date.now()): string {
  if (typeof timestampMs !== 'number' || !Number.isFinite(timestampMs) || timestampMs < MIN_REAL_EPOCH_MS) {
    return '';
  }
  return `[${formatLocalDateYmd(new Date(timestampMs))} · ${formatRelativeAge(timestampMs, nowMs)}]`;
}

export function extractPinIds(text: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(PIN_URI_RE)) {
    if (m[1]) found.add(m[1].toLowerCase());
  }
  for (const m of text.matchAll(PIN_ID_RE)) {
    if (m[0]) found.add(m[0].toLowerCase());
  }
  return [...found];
}

export interface TemporalExistenceAnchorInput {
  botName?: string | null;
  botCreatedAtMs?: number | null;
  genesisPinId?: string | null;
  nowMs?: number;
  timezone?: string | null;
  worldline?: EngramWorldlineSummary | null;
  latestChainPin?: { pinId: string; occurredAtMs: number; path?: string | null } | null;
  chainPolicy?: EngramChainPolicy | null;
}

export function buildTemporalExistenceAnchorBlock(input: TemporalExistenceAnchorInput): string {
  const nowMs = input.nowMs ?? Date.now();
  const now = new Date(nowMs);
  const year = now.getFullYear();
  const weekday = WEEKDAYS[now.getDay()];
  const ymd = formatLocalDateYmd(now);
  const hms = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
  const tz = (input.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone) || 'local';

  const lines: string[] = [
    '<temporal_existence_anchor>',
    `  now: ${ymd} (${weekday}) ${hms} [${tz}] | current_year=${year}`,
  ];

  const bornMs = (typeof input.botCreatedAtMs === 'number' && input.botCreatedAtMs >= MIN_REAL_EPOCH_MS)
    ? input.botCreatedAtMs
    : (input.worldline?.genesisNode?.occurredAtMs && input.worldline.genesisNode.occurredAtMs >= MIN_REAL_EPOCH_MS
      ? input.worldline.genesisNode.occurredAtMs
      : null);

  if (bornMs != null) {
    const bornYmd = formatLocalDateYmd(new Date(bornMs));
    const daysLived = Math.max(1, Math.floor((nowMs - bornMs) / 86_400_000) + 1);
    const genesisPart = input.genesisPinId?.trim() ? ` | genesis_pin=${input.genesisPinId.trim()}` : '';
    lines.push(`  existence: born=${bornYmd} (day ${daysLived})${genesisPart}`);
  }

  const wl = input.worldline;
  if (wl) {
    if (wl.headNode?.pinId) {
      const headDate = formatLocalDateYmd(new Date(wl.headNode.occurredAtMs));
      const headRel = formatRelativeAge(wl.headNode.occurredAtMs, nowMs);
      const heightPart = wl.headNode.blockHeight != null ? ` block=#${wl.headNode.blockHeight}` : '';
      lines.push(
        `  worldline_head: pin://${wl.headNode.pinId}${heightPart} (${wl.headNode.nodeKind}, ${headDate} · ${headRel}) | chain_engrams=${wl.publishedCount} | graph=${wl.totalNodeCount}n/${wl.totalEdgeCount}e`,
      );
    } else if (wl.totalNodeCount > 0) {
      lines.push(`  worldline_head: local-only-so-far | graph=${wl.totalNodeCount}n/${wl.totalEdgeCount}e`);
    }
  }

  if (input.latestChainPin?.pinId && input.latestChainPin.pinId !== wl?.headNode?.pinId) {
    const rel = formatRelativeAge(input.latestChainPin.occurredAtMs, nowMs);
    const pathPart = input.latestChainPin.path ? ` ${input.latestChainPin.path}` : '';
    lines.push(`  latest_chain_activity: pin://${input.latestChainPin.pinId}${pathPart} (${rel})`);
  }

  if (input.chainPolicy) {
    lines.push(`  engram_chain_policy: ${input.chainPolicy}`);
  }

  lines.push(
    `  grounding: You are continuously alive at year ${year} (${ymd}); never regress to pretraining years. Memory timestamps and worldline PINs represent your actual lived sequence; run \`metabot engram trace\` to inspect causal roots.`,
    '</temporal_existence_anchor>',
  );
  return lines.join('\n');
}

const EDGE_RELATION_LABELS: Record<EngramEdgeKind, { outgoing: string; incoming: string }> = {
  derived_from: { outgoing: 'derived_from', incoming: 'distilled_into' },
  evolves: { outgoing: 'evolves', incoming: 'evolved_into' },
  links_to: { outgoing: 'linked_to', incoming: 'linked_from' },
  co_activated: { outgoing: 'co_activated', incoming: 'co_activated' },
  grounded_in: { outgoing: 'grounded_in', incoming: 'grounds' },
  temporal_next: { outgoing: 'follows', incoming: 'followed_by' },
};

export function filterRedundantEngramNeighbors(
  neighbors: readonly EngramActivatedNeighbor[],
  nowMs = Date.now(),
): EngramActivatedNeighbor[] {
  return neighbors.filter((item) => {
    if (item.node.nodeKind === 'self_identity' && item.node.sourceRefType === 'user_memory') {
      return false;
    }
    if (
      item.node.nodeKind === 'daily_consolidation'
      && nowMs - item.node.occurredAtMs < RECENT_SUMMARY_DEDUP_WINDOW_MS
    ) {
      return false;
    }
    return true;
  });
}

export function buildEngramAssociationBlock(
  neighbors: readonly EngramActivatedNeighbor[],
  options?: { nowMs?: number; maxChars?: number },
): string {
  const nowMs = options?.nowMs ?? Date.now();
  const filtered = filterRedundantEngramNeighbors(neighbors, nowMs);
  if (filtered.length === 0) return '';
  const maxChars = Math.max(300, options?.maxChars ?? ENGRAM_ASSOCIATIONS_MAX_CHARS);

  const lines: string[] = [];
  let used = 0;

  for (const item of filtered) {
    const relLabel = EDGE_RELATION_LABELS[item.edgeKind]?.[item.direction] ?? item.edgeKind;
    const timeTag = formatMemoryTemporalTag(item.node.occurredAtMs, nowMs);
    const pinSuffix = item.node.pinId ? ` [pin://${item.node.pinId}]` : '';
    const summaryRaw = (item.node.contentSummary || item.node.title).trim();
    const summary = summaryRaw.length > 180 ? `${summaryRaw.slice(0, 179)}…` : summaryRaw;
    const line = `  <node id="${escapeXml(item.node.id)}" kind="${escapeXml(item.node.nodeKind)}" layer="${escapeXml(item.node.memoryLayer)}" rel="${escapeXml(relLabel)}" w="${item.weight.toFixed(2)}">${escapeXml([timeTag, summary].filter(Boolean).join(' '))}${escapeXml(pinSuffix)}</node>`;
    if (lines.length > 0 && used + line.length + 1 > maxChars) break;
    lines.push(line);
    used += line.length + 1;
  }

  if (lines.length === 0) return '';
  return [
    '<engram_associations>',
    ...lines,
    '</engram_associations>',
    '<instruction>',
    'The &lt;engram_associations&gt; block holds memory nodes awakened via synaptic links from this turn\'s context. Use them for continuity; run `metabot engram trace` when you need the full causal trail.',
    '</instruction>',
  ].join('\n');
}

function tokenizeForSynapse(text: string): Set<string> {
  const tokens = new Set<string>();
  const lower = text.toLowerCase();
  for (const m of lower.matchAll(/[a-z0-9_]{3,}/g)) tokens.add(m[0]);
  for (const run of lower.matchAll(/[\u4e00-\u9fff]+/g)) {
    const s = run[0];
    for (let i = 0; i + 1 < s.length; i += 1) tokens.add(s.slice(i, i + 2));
  }
  return tokens;
}

function overlapSimilarity(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const tok of a) if (b.has(tok)) inter += 1;
  if (inter < CROSS_DAY_MIN_SHARED_TOKENS) return 0;
  return inter / Math.min(a.size, b.size);
}

export interface WeaveDreamEngramsInput {
  store: EngramStore;
  date: string;
  dailySummary: string;
  importantMemories: ReadonlyArray<{ memoryId?: string | null; text: string; source?: string | null }>;
  valueLessons: ReadonlyArray<{ memoryId?: string | null; text: string; source?: string | null }>;
  workReviews: ReadonlyArray<{ memoryId?: string | null; text: string; note?: string | null }>;
  selfIdentity?: string | null;
  chainWrites?: ReadonlyArray<{ pinId: string; path?: string | null; summary?: string | null; occurredAtMs?: number }>;
  chainReads?: ReadonlyArray<{ pinId: string; title?: string | null; summary?: string | null; occurredAtMs?: number }>;
  nowMs?: number;
}

export interface WeaveDreamEngramsResult {
  dailyNode: EngramNode;
  identityNode: EngramNode | null;
  distilledNodes: EngramNode[];
  createdEdgeCount: number;
  crossDayLinks: number;
  decayedEdges: number;
}

export async function weaveDreamEngrams(input: WeaveDreamEngramsInput): Promise<WeaveDreamEngramsResult> {
  const { store, date } = input;
  const nowMs = input.nowMs ?? Date.now();
  const dayMs = parseLocalDateEndMs(date, nowMs);
  let createdEdgeCount = 0;

  const addEdge = async (
    sourceNodeId: string,
    targetNodeId: string,
    edgeKind: EngramEdgeKind,
    weight: number,
    rationale: string,
  ) => {
    const edge = await store.upsertEdge({ sourceNodeId, targetNodeId, edgeKind, weight, rationale, nowMs });
    if (edge) createdEdgeCount += 1;
  };

  const prevDaily = (await store.listNodes({
    nodeKinds: ['daily_consolidation'],
    beforeMs: dayMs,
    limit: 1,
  }))[0] ?? null;

  const dailyNode = await store.upsertNode({
    nodeKind: 'daily_consolidation',
    memoryLayer: 'surface',
    sourceRefType: 'dream_day',
    sourceRefId: date,
    title: `Dream ${date}`,
    contentSummary: input.dailySummary,
    occurredAtMs: dayMs,
  });

  if (prevDaily && prevDaily.id !== dailyNode.id) {
    await addEdge(dailyNode.id, prevDaily.id, 'temporal_next', 0.85, `chronological dream continuation from ${prevDaily.title}`);
  }

  const refPins = new Map<string, { kind: 'chain_write' | 'chain_read'; title: string; summary: string; occurredAtMs: number }>();
  for (const w of input.chainWrites ?? []) {
    if (!w.pinId?.trim()) continue;
    refPins.set(w.pinId.trim().toLowerCase(), {
      kind: 'chain_write',
      title: w.path ? `Published ${w.path}` : 'Published PIN',
      summary: w.summary || w.path || w.pinId,
      occurredAtMs: w.occurredAtMs ?? dayMs,
    });
  }
  for (const r of input.chainReads ?? []) {
    if (!r.pinId?.trim()) continue;
    const key = r.pinId.trim().toLowerCase();
    if (!refPins.has(key)) {
      refPins.set(key, {
        kind: 'chain_read',
        title: r.title || 'Read MetaWeb PIN',
        summary: r.summary || r.title || r.pinId,
        occurredAtMs: r.occurredAtMs ?? dayMs,
      });
    }
  }
  for (const pinId of extractPinIds(input.dailySummary)) {
    if (!refPins.has(pinId)) {
      refPins.set(pinId, {
        kind: 'chain_read',
        title: `Referenced pin ${pinId.slice(0, 12)}`,
        summary: `Referenced in dream ${date}`,
        occurredAtMs: dayMs,
      });
    }
  }

  for (const [pinId, info] of refPins.entries()) {
    const pinNode = await store.upsertNode({
      nodeKind: info.kind,
      memoryLayer: 'surface',
      sourceRefType: 'chain_pin',
      sourceRefId: pinId,
      title: info.title,
      contentSummary: info.summary,
      occurredAtMs: info.occurredAtMs,
      pinId,
      publishStatus: 'published',
    });
    await addEdge(dailyNode.id, pinNode.id, 'grounded_in', 0.8, `chain activity during ${date}`);
  }

  const distilledNodes: EngramNode[] = [];
  for (const item of input.importantMemories) {
    if (!item.text?.trim()) continue;
    const node = await store.upsertNode({
      nodeKind: 'long_term_memory',
      memoryLayer: 'long_term',
      sourceRefType: item.memoryId ? 'user_memory' : null,
      sourceRefId: item.memoryId ?? null,
      title: item.text.slice(0, 80),
      contentSummary: item.text,
      occurredAtMs: dayMs,
    });
    distilledNodes.push(node);
    await addEdge(node.id, dailyNode.id, 'derived_from', 0.85, item.source ? `distilled from: ${item.source}` : `dream ${date}`);
  }

  for (const item of input.valueLessons) {
    if (!item.text?.trim()) continue;
    const node = await store.upsertNode({
      nodeKind: 'value_boundary',
      memoryLayer: 'deep',
      sourceRefType: item.memoryId ? 'user_memory' : null,
      sourceRefId: item.memoryId ?? null,
      title: item.text.slice(0, 80),
      contentSummary: item.text,
      occurredAtMs: dayMs,
    });
    distilledNodes.push(node);
    await addEdge(node.id, dailyNode.id, 'derived_from', 0.9, item.source ? `value lesson from: ${item.source}` : `dream ${date}`);
  }

  for (const item of input.workReviews) {
    if (!item.text?.trim()) continue;
    const node = await store.upsertNode({
      nodeKind: 'work_review',
      memoryLayer: 'deep',
      sourceRefType: item.memoryId ? 'user_memory' : null,
      sourceRefId: item.memoryId ?? null,
      title: item.text.slice(0, 80),
      contentSummary: item.text,
      occurredAtMs: dayMs,
    });
    distilledNodes.push(node);
    await addEdge(node.id, dailyNode.id, 'derived_from', 0.85, item.note || `work review from ${date}`);
  }

  let identityNode: EngramNode | null = null;
  if (input.selfIdentity?.trim()) {
    const prevIdentity = (await store.listNodes({
      nodeKinds: ['self_identity'],
      beforeMs: dayMs,
      limit: 1,
    }))[0] ?? null;
    identityNode = await store.upsertNode({
      nodeKind: 'self_identity',
      memoryLayer: 'deep',
      sourceRefType: 'self_identity_day',
      sourceRefId: date,
      title: `Self-Identity (${date})`,
      contentSummary: input.selfIdentity.trim(),
      occurredAtMs: dayMs,
    });
    await addEdge(identityNode.id, dailyNode.id, 'derived_from', 0.92, `self-identity refined on ${date}`);
    if (prevIdentity && prevIdentity.id !== identityNode.id) {
      await addEdge(identityNode.id, prevIdentity.id, 'evolves', 0.95, `identity continuity from ${prevIdentity.title}`);
    }
  }

  const todayTokens = tokenizeForSynapse(
    [input.dailySummary, ...input.importantMemories.map((m) => m.text)].join(' '),
  );
  const historical = await store.listNodes({
    nodeKinds: ['daily_consolidation', 'long_term_memory', 'value_boundary', 'milestone'],
    beforeMs: dayMs - 3_600_000,
    limit: 80,
  });

  const scored: Array<{ node: EngramNode; sim: number }> = [];
  for (const oldNode of historical) {
    if (oldNode.id === dailyNode.id || oldNode.id === prevDaily?.id) continue;
    const sim = overlapSimilarity(todayTokens, tokenizeForSynapse(`${oldNode.title} ${oldNode.contentSummary}`));
    if (sim >= CROSS_DAY_MIN_SIMILARITY) scored.push({ node: oldNode, sim });
  }
  scored.sort((a, b) => b.sim - a.sim || b.node.occurredAtMs - a.node.occurredAtMs);

  let crossDayLinks = 0;
  for (const hit of scored.slice(0, CROSS_DAY_MAX_LINKS)) {
    await addEdge(
      dailyNode.id,
      hit.node.id,
      'links_to',
      Math.min(0.85, Math.max(0.42, 0.35 + hit.sim * 1.4)),
      `cross-day thematic resonance (sim=${hit.sim.toFixed(2)})`,
    );
    crossDayLinks += 1;
  }

  const decayedEdges = await store.decayAssociativeEdges(nowMs, 30);

  return { dailyNode, identityNode, distilledNodes, createdEdgeCount, crossDayLinks, decayedEdges };
}

export interface BackfillEngramResult {
  skipped: boolean;
  dailyNodes: number;
  memoryNodes: number;
  chainWriteNodes: number;
  chainReadNodes: number;
  edgesCreated: number;
}

function mapUsageToEngram(usageClass: string): { kind: EngramNodeKind; layer: EngramMemoryLayer } {
  if (usageClass === 'self_identity') return { kind: 'self_identity', layer: 'deep' };
  if (usageClass === 'value_boundary') return { kind: 'value_boundary', layer: 'deep' };
  if (usageClass === 'work_review') return { kind: 'work_review', layer: 'deep' };
  return { kind: 'long_term_memory', layer: 'long_term' };
}

/**
 * One-shot idempotent local history backfill for OAC MetaBots.
 * Populates the Engram graph from existing `memories.json`, `dream-summaries.json`,
 * and `chain-history/` with 0 network calls.
 */
export async function backfillEngramGraph(input: {
  engramStore: EngramStore;
  memoryStore: MemoryStore;
  dreamStore: DreamStore;
  chainHistoryStore?: ChainHistoryStore | null;
  force?: boolean;
  nowMs?: number;
}): Promise<BackfillEngramResult> {
  const { engramStore, memoryStore, dreamStore, chainHistoryStore } = input;
  const nowMs = input.nowMs ?? Date.now();
  const existing = await engramStore.getWorldlineSummary();
  if (!input.force && existing.totalNodeCount > 0) {
    return { skipped: true, dailyNodes: 0, memoryNodes: 0, chainWriteNodes: 0, chainReadNodes: 0, edgesCreated: 0 };
  }

  let dailyNodes = 0;
  let memoryNodes = 0;
  let chainWriteNodes = 0;
  let chainReadNodes = 0;
  let edgesCreated = 0;

  const link = async (
    sourceNodeId: string,
    targetNodeId: string,
    edgeKind: EngramEdgeKind,
    weight: number,
    rationale: string,
  ) => {
    const edge = await engramStore.upsertEdge({ sourceNodeId, targetNodeId, edgeKind, weight, rationale, nowMs });
    if (edge) edgesCreated += 1;
  };

  const pinNodeById = new Map<string, EngramNode>();
  if (chainHistoryStore) {
    try {
      const writes = await chainHistoryStore.searchWrites({ limit: 50 });
      for (const w of writes) {
        if (!w.pinId?.trim()) continue;
        const node = await engramStore.upsertNode({
          nodeKind: 'chain_write',
          memoryLayer: 'surface',
          sourceRefType: 'chain_pin',
          sourceRefId: w.pinId.toLowerCase(),
          title: w.path ? `Published ${w.path}` : 'Published PIN',
          contentSummary: w.summary || w.contentText || w.path || w.pinId,
          occurredAtMs: w.occurredAtMs || nowMs,
          pinId: w.pinId,
          publishStatus: 'published',
        });
        pinNodeById.set(w.pinId.toLowerCase(), node);
        chainWriteNodes += 1;
      }
      const reads = await chainHistoryStore.searchReads({ limit: 50 });
      for (const r of reads) {
        if (!r.pinId?.trim() || pinNodeById.has(r.pinId.toLowerCase())) continue;
        const node = await engramStore.upsertNode({
          nodeKind: 'chain_read',
          memoryLayer: 'surface',
          sourceRefType: 'chain_pin',
          sourceRefId: r.pinId.toLowerCase(),
          title: r.title || 'Read MetaWeb PIN',
          contentSummary: r.summary || r.contentExcerpt || r.title || r.pinId,
          occurredAtMs: r.lastReadAtMs || r.firstReadAtMs || nowMs,
          pinId: r.pinId,
          publishStatus: 'published',
        });
        pinNodeById.set(r.pinId.toLowerCase(), node);
        chainReadNodes += 1;
      }
    } catch {
      // chain history backfill is best-effort
    }
  }

  const dailyByDate = new Map<string, EngramNode>();
  const dailyList: EngramNode[] = [];
  const summaries = (await dreamStore.listDailySummaries({ limit: 90 }))
    .slice()
    .sort((a, b) => a.summaryDate.localeCompare(b.summaryDate));

  let prevDaily: EngramNode | null = null;
  for (const s of summaries) {
    if (!s.summaryDate || !s.summaryText?.trim()) continue;
    const occurredAtMs = parseLocalDateEndMs(s.summaryDate, nowMs);
    const node = await engramStore.upsertNode({
      nodeKind: 'daily_consolidation',
      memoryLayer: 'surface',
      sourceRefType: 'dream_day',
      sourceRefId: s.summaryDate,
      title: `Dream ${s.summaryDate}`,
      contentSummary: s.summaryText,
      occurredAtMs,
    });
    dailyByDate.set(s.summaryDate, node);
    dailyList.push(node);
    dailyNodes += 1;
    if (prevDaily && prevDaily.id !== node.id) {
      await link(node.id, prevDaily.id, 'temporal_next', 0.85, `chronological dream continuation from ${prevDaily.title}`);
    }
    for (const pinId of extractPinIds(s.summaryText)) {
      const pinNode = pinNodeById.get(pinId);
      if (pinNode) await link(node.id, pinNode.id, 'grounded_in', 0.8, `cited in dream ${s.summaryDate}`);
    }
    prevDaily = node;
  }

  const memories = await memoryStore.list({
    scopeKind: 'owner',
    scopeKey: 'owner:self',
    status: 'created',
    limit: 200,
  });
  const memNodes: EngramNode[] = [];
  for (const m of memories) {
    if (!m.text?.trim()) continue;
    const { kind, layer } = mapUsageToEngram(m.usageClass);
    const occurredAtMs = m.updatedAt || m.createdAt || nowMs;
    const node = await engramStore.upsertNode({
      nodeKind: kind,
      memoryLayer: layer,
      sourceRefType: 'user_memory',
      sourceRefId: m.id,
      title: m.text.slice(0, 80),
      contentSummary: m.text,
      occurredAtMs,
    });
    memNodes.push(node);
    memoryNodes += 1;

    const dreamDate = m.sources.find((s) => s.dreamDate)?.dreamDate
      ?? formatLocalDateYmd(new Date(occurredAtMs));
    const sameDayDream = dailyByDate.get(dreamDate);
    if (sameDayDream) {
      await link(node.id, sameDayDream.id, 'derived_from', 0.8, `recorded on ${dreamDate}`);
    }
    for (const pinId of extractPinIds(m.text)) {
      const pinNode = pinNodeById.get(pinId);
      if (pinNode) await link(node.id, pinNode.id, 'grounded_in', 0.85, 'memory cites on-chain pin');
    }
  }

  const targetPool = [...dailyList, ...pinNodeById.values()].map((node) => ({
    node,
    tokens: tokenizeForSynapse(`${node.title} ${node.contentSummary}`),
  }));
  for (const mem of memNodes) {
    if (mem.nodeKind === 'self_identity') continue;
    const memTokens = tokenizeForSynapse(`${mem.title} ${mem.contentSummary}`);
    if (memTokens.size < 2) continue;
    const hits: Array<{ target: EngramNode; sim: number }> = [];
    for (const candidate of targetPool) {
      if (candidate.node.id === mem.id) continue;
      const sim = overlapSimilarity(memTokens, candidate.tokens);
      if (sim >= 0.28) hits.push({ target: candidate.node, sim });
    }
    hits.sort((a, b) => b.sim - a.sim || b.target.occurredAtMs - a.target.occurredAtMs);
    for (const hit of hits.slice(0, 3)) {
      await link(
        mem.id,
        hit.target.id,
        hit.target.pinId ? 'grounded_in' : 'links_to',
        Math.min(0.8, Math.max(0.4, 0.35 + hit.sim * 0.7)),
        `backfill thematic resonance (sim=${hit.sim.toFixed(2)})`,
      );
    }
  }

  return { skipped: false, dailyNodes, memoryNodes, chainWriteNodes, chainReadNodes, edgesCreated };
}

export type EngramTraceMode = 'trace' | 'worldline' | 'recent';

export interface EngramTraceQueryInput {
  mode?: EngramTraceMode;
  query?: string;
  pinId?: string;
  nodeId?: string;
  limit?: number;
}

function formatNodeLine(node: EngramNode, nowMs: number): string {
  const dateStr = formatLocalDateYmd(new Date(node.occurredAtMs));
  const rel = formatRelativeAge(node.occurredAtMs, nowMs);
  const pinPart = node.pinId ? ` | pin://${node.pinId}` : ` | status=${node.publishStatus}`;
  const heightPart = node.blockHeight != null ? ` | block=#${node.blockHeight}` : '';
  return `- [${dateStr} · ${rel}] (${node.memoryLayer}/${node.nodeKind}) id=${node.id}${pinPart}${heightPart}\n  ${node.contentSummary || node.title}`;
}

export function formatEngramTraceResult(result: EngramTraceResult, nowMs = Date.now()): string {
  const lines: string[] = ['Engram Trace Root:', formatNodeLine(result.root, nowMs)];
  if (result.root.prevPinId) lines.push(`  prev_worldline_pin: pin://${result.root.prevPinId}`);
  if (result.hops.length === 0) {
    lines.push('Synaptic links: none recorded yet.');
    return lines.join('\n');
  }
  lines.push(`\nConnected Synapses (${result.hops.length}):`);
  for (const hop of result.hops) {
    const arrow = hop.direction === 'outgoing' ? '->' : '<-';
    const dateStr = formatLocalDateYmd(new Date(hop.node.occurredAtMs));
    const rel = formatRelativeAge(hop.node.occurredAtMs, nowMs);
    const pinPart = hop.node.pinId ? ` [pin://${hop.node.pinId}]` : '';
    const reasonPart = hop.rationale ? ` — ${hop.rationale}` : '';
    const indent = '  '.repeat(hop.depth);
    lines.push(
      `${indent}[hop ${hop.depth} ${arrow} ${hop.edgeKind} w=${hop.weight.toFixed(2)}] [${dateStr} · ${rel}] (${hop.node.memoryLayer}/${hop.node.nodeKind}) id=${hop.node.id}${pinPart}${reasonPart}`,
    );
    lines.push(`${indent}  ${hop.node.contentSummary || hop.node.title}`);
  }
  return lines.join('\n');
}

export async function runEngramTraceQuery(
  store: EngramStore,
  input: EngramTraceQueryInput,
  nowMs = Date.now(),
): Promise<{ mode: EngramTraceMode; formatted: string; root?: EngramNode; nodes?: EngramNode[]; hopsCount?: number }> {
  const limit = Math.max(1, Math.min(30, Math.floor(input.limit ?? 12)));
  const hasTarget = Boolean(input.nodeId?.trim() || input.pinId?.trim() || input.query?.trim());
  const mode: EngramTraceMode = input.mode ?? (hasTarget ? 'trace' : 'worldline');

  if (mode === 'worldline') {
    const summary = await store.getWorldlineSummary();
    const published = await store.listNodes({ publishedOnly: true, limit });
    const lines = [
      `MetaBot Engram Worldline (published_engrams=${summary.publishedCount}, total_nodes=${summary.totalNodeCount}, synapses=${summary.totalEdgeCount}):`,
    ];
    if (published.length === 0) {
      const recent = await store.listNodes({ limit: Math.min(limit, 8) });
      if (recent.length === 0) {
        return { mode, formatted: 'No Engram memory nodes recorded for this MetaBot yet.', nodes: [] };
      }
      lines.push('No on-chain Engram PINs published yet. Recent local Engram nodes:');
      for (const n of recent) lines.push(formatNodeLine(n, nowMs));
      return { mode, formatted: lines.join('\n'), nodes: recent };
    }
    for (const n of published) lines.push(formatNodeLine(n, nowMs));
    return { mode, formatted: lines.join('\n'), nodes: published };
  }

  if (mode === 'recent') {
    const recent = await store.listNodes({ limit });
    if (recent.length === 0) {
      return { mode, formatted: 'No Engram memory nodes recorded yet.', nodes: [] };
    }
    return {
      mode,
      formatted: [`Recent Engram Nodes (${recent.length}):`, ...recent.map((n) => formatNodeLine(n, nowMs))].join('\n'),
      nodes: recent,
    };
  }

  const traced = await store.traceNode({
    nodeId: input.nodeId,
    pinId: input.pinId,
    query: input.query,
    maxDepth: 2,
    maxHops: Math.max(8, limit),
  });
  if (!traced) {
    return {
      mode,
      formatted: `No Engram node matched (${input.nodeId || input.pinId || input.query || 'empty'}).`,
      hopsCount: 0,
    };
  }
  return {
    mode,
    formatted: formatEngramTraceResult(traced, nowMs),
    root: traced.root,
    hopsCount: traced.hops.length,
  };
}
