// File-backed UTXO Worldline Anchor Store + Earned Trust Ledger for OAC,
// wire-compatible with IDBots src/main/services/worldlineAnchorStore.ts.
// Persisted atomically under `.runtime/memory/worldline.json`.
import crypto from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

import type { MetabotPaths } from '../state/paths';

export type WorldlineAnchorKind = 'identity' | 'understanding' | 'trust' | 'work';
export type WorldlineAnchorStatus = 'unspent' | 'spent';
export type WorldlineAnchorPinStatus = 'local_only' | 'pending' | 'published' | 'failed';

export type EarnedTrustDomain =
  | 'code_and_tests'
  | 'research_and_docs'
  | 'studio_reporting'
  | 'daily_ops'
  | 'external_comms'
  | 'onchain_and_funds';

export type EarnedTrustTier = 'new' | 'aligned' | 'trusted' | 'explicit_owner_gate';
export type EarnedTrustOutcome = 'accepted_first_try' | 'reworked' | 'rejected' | 'cancelled';

export interface WorldlineEvidenceRef {
  kind: 'decision' | 'task' | 'subtask' | 'delivery' | 'dream' | 'pin' | 'memory' | 'other';
  id: string;
  note?: string;
}

export interface WorldlineAnchor {
  id: string;
  kind: WorldlineAnchorKind;
  topicKey: string;
  statement: string;
  rationale: string;
  status: WorldlineAnchorStatus;
  taskId: string | null;
  occurredAtMs: number;
  localDate: string;
  supersedesAnchorId: string | null;
  supersedesPinId: string | null;
  spentByAnchorId: string | null;
  spentAtMs: number | null;
  evidenceRefs: WorldlineEvidenceRef[];
  pinId: string | null;
  txid: string | null;
  pinStatus: WorldlineAnchorPinStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface MintWorldlineAnchorInput {
  id?: string;
  kind: WorldlineAnchorKind;
  topicKey: string;
  statement: string;
  rationale?: string;
  taskId?: string | null;
  occurredAtMs?: number;
  localDate?: string;
  supersedesAnchorId?: string | null;
  supersedesPinId?: string | null;
  evidenceRefs?: WorldlineEvidenceRef[];
  pinId?: string | null;
  txid?: string | null;
  pinStatus?: WorldlineAnchorPinStatus;
}

export interface EarnedTrustOutcomeRecord {
  id: string;
  domain: EarnedTrustDomain;
  outcome: EarnedTrustOutcome;
  taskId: string | null;
  decisionId: string | null;
  deliveryId: string | null;
  note: string;
  occurredAtMs: number;
}

export interface EarnedTrustDomainSummary {
  domain: EarnedTrustDomain;
  tier: EarnedTrustTier;
  lockedExplicitGate: boolean;
  totalOutcomes: number;
  acceptedCount: number;
  reworkedCount: number;
  rejectedCount: number;
  consecutiveCleanAccepts: number;
  lastOutcome: EarnedTrustOutcome | null;
  lastOutcomeAtMs: number | null;
  guidance: string;
}

interface WorldlineFile {
  version: 1;
  anchors: WorldlineAnchor[];
  trustLedger: EarnedTrustOutcomeRecord[];
}

const VALID_KINDS = new Set<WorldlineAnchorKind>(['identity', 'understanding', 'trust', 'work']);
const VALID_DOMAINS = new Set<EarnedTrustDomain>([
  'code_and_tests',
  'research_and_docs',
  'studio_reporting',
  'daily_ops',
  'external_comms',
  'onchain_and_funds',
]);
const HARD_LOCKED_EXPLICIT_DOMAINS = new Set<EarnedTrustDomain>(['onchain_and_funds']);

let writeSeq = 0;

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asNullableText(value: unknown): string | null {
  const trimmed = asText(value);
  return trimmed ? trimmed : null;
}

export function formatLocalCalendarDate(ms: number): string {
  const d = new Date(ms);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeAnchorTopicKey(raw: string): string {
  const cleaned = asText(raw)
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff:_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 96);
  return cleaned || 'general';
}

function tierGuidance(domain: EarnedTrustDomain, tier: EarnedTrustTier): string {
  if (tier === 'explicit_owner_gate') {
    return `HARD LOCK (${domain}): irreversible/value-bearing actions ALWAYS require explicit owner approval; never infer consent from continuation cues.`;
  }
  if (tier === 'trusted') {
    return 'High earned trust: execute end-to-end to verified deliverable within authorized scope, skip redundant ceremony.';
  }
  if (tier === 'aligned') {
    return 'Growing earned trust: proceed cleanly on established conventions, check in concisely at milestones.';
  }
  return 'New/re-calibrating trust: align early with small previews before investing deeply.';
}

export function computeEarnedTrustTier(
  domain: EarnedTrustDomain,
  outcomesChronological: Array<{ outcome: EarnedTrustOutcome }>,
): {
  tier: EarnedTrustTier;
  acceptedCount: number;
  reworkedCount: number;
  rejectedCount: number;
  consecutiveCleanAccepts: number;
} {
  let acceptedCount = 0;
  let reworkedCount = 0;
  let rejectedCount = 0;
  let consecutiveCleanAccepts = 0;

  for (const row of outcomesChronological) {
    if (row.outcome === 'accepted_first_try') {
      acceptedCount += 1;
      consecutiveCleanAccepts += 1;
    } else if (row.outcome === 'reworked') {
      reworkedCount += 1;
      consecutiveCleanAccepts = 0;
    } else if (row.outcome === 'rejected') {
      rejectedCount += 1;
      consecutiveCleanAccepts = 0;
    }
  }

  if (HARD_LOCKED_EXPLICIT_DOMAINS.has(domain)) {
    return {
      tier: 'explicit_owner_gate',
      acceptedCount,
      reworkedCount,
      rejectedCount,
      consecutiveCleanAccepts,
    };
  }

  const scoredTotal = acceptedCount + reworkedCount + rejectedCount;
  const cleanRatio = scoredTotal > 0 ? acceptedCount / scoredTotal : 0;
  const lastOutcome = outcomesChronological.length > 0
    ? outcomesChronological[outcomesChronological.length - 1].outcome
    : null;

  if (lastOutcome === 'rejected') {
    return { tier: 'new', acceptedCount, reworkedCount, rejectedCount, consecutiveCleanAccepts };
  }
  if (lastOutcome === 'reworked') {
    const prior = computeEarnedTrustTier(domain, outcomesChronological.slice(0, -1));
    const steppedDown: EarnedTrustTier = prior.tier === 'trusted' ? 'aligned' : 'new';
    return { tier: steppedDown, acceptedCount, reworkedCount, rejectedCount, consecutiveCleanAccepts };
  }

  let tier: EarnedTrustTier = 'new';
  if (consecutiveCleanAccepts >= 5 && cleanRatio >= 0.85) {
    tier = 'trusted';
  } else if (consecutiveCleanAccepts >= 2 && cleanRatio >= 0.75) {
    tier = 'aligned';
  }

  return {
    tier,
    acceptedCount,
    reworkedCount,
    rejectedCount,
    consecutiveCleanAccepts,
  };
}

export interface WorldlineAnchorStore {
  getById(id: string): Promise<WorldlineAnchor | null>;
  getByPinId(pinId: string): Promise<WorldlineAnchor | null>;
  mintAnchor(input: MintWorldlineAnchorInput): Promise<{ anchor: WorldlineAnchor; spentPriorIds: string[] }>;
  markAnchorPublished(anchorId: string, pinId: string, txid?: string | null): Promise<WorldlineAnchor | null>;
  getUnspentAnchors(options?: { kinds?: WorldlineAnchorKind[]; taskId?: string | null; limit?: number }): Promise<WorldlineAnchor[]>;
  listAllAnchors(limit?: number): Promise<WorldlineAnchor[]>;
  traceAnchorLineage(anchorId: string, maxDepth?: number): Promise<WorldlineAnchor[]>;
  recallAnchors(input: {
    query?: string;
    topicKey?: string;
    taskId?: string;
    localDate?: string;
    includeSpent?: boolean;
    limit?: number;
  }): Promise<WorldlineAnchor[]>;
  recordTrustOutcome(input: {
    domain: EarnedTrustDomain;
    outcome: EarnedTrustOutcome;
    taskId?: string | null;
    decisionId?: string | null;
    deliveryId?: string | null;
    note?: string;
    occurredAtMs?: number;
  }): Promise<{
    record: EarnedTrustOutcomeRecord;
    summary: EarnedTrustDomainSummary;
    trustAnchorMinted: WorldlineAnchor | null;
  }>;
  getDomainTrustSummary(domain: EarnedTrustDomain): Promise<EarnedTrustDomainSummary>;
  getAllTrustSummaries(): Promise<EarnedTrustDomainSummary[]>;
}

export function resolveWorldlineFilePath(paths: MetabotPaths): string {
  return path.join(paths.memoryRoot, 'worldline.json');
}

export function createWorldlineAnchorStore(
  paths: MetabotPaths,
  options: { now?: () => number } = {},
): WorldlineAnchorStore {
  const filePath = resolveWorldlineFilePath(paths);
  const now = options.now ?? Date.now;
  let queue: Promise<unknown> = Promise.resolve();

  async function readFileData(): Promise<WorldlineFile> {
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<WorldlineFile>;
      return {
        version: 1,
        anchors: Array.isArray(parsed.anchors) ? parsed.anchors : [],
        trustLedger: Array.isArray(parsed.trustLedger) ? parsed.trustLedger : [],
      };
    } catch (error) {
      const code = (error as NodeJS.ErrnoException | undefined)?.code;
      if (code === 'ENOENT') {
        return { version: 1, anchors: [], trustLedger: [] };
      }
      throw error;
    }
  }

  async function writeFileData(data: WorldlineFile): Promise<void> {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    writeSeq += 1;
    const tmpPath = `${filePath}.${process.pid}.${writeSeq}.tmp`;
    await fs.writeFile(tmpPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    await fs.rename(tmpPath, filePath);
  }

  function serialized<T>(fn: () => Promise<T>): Promise<T> {
    const next = queue.then(fn, fn);
    queue = next.then(() => undefined, () => undefined);
    return next;
  }

  function computeDomainSummaryFromLedger(
    ledger: EarnedTrustOutcomeRecord[],
    domain: EarnedTrustDomain,
  ): EarnedTrustDomainSummary {
    const rows = ledger
      .filter((r) => r.domain === domain)
      .sort((a, b) => a.occurredAtMs - b.occurredAtMs);
    const computed = computeEarnedTrustTier(domain, rows);
    const last = rows.length > 0 ? rows[rows.length - 1] : null;
    return {
      domain,
      tier: computed.tier,
      lockedExplicitGate: HARD_LOCKED_EXPLICIT_DOMAINS.has(domain),
      totalOutcomes: rows.length,
      acceptedCount: computed.acceptedCount,
      reworkedCount: computed.reworkedCount,
      rejectedCount: computed.rejectedCount,
      consecutiveCleanAccepts: computed.consecutiveCleanAccepts,
      lastOutcome: last?.outcome ?? null,
      lastOutcomeAtMs: last?.occurredAtMs ?? null,
      guidance: tierGuidance(domain, computed.tier),
    };
  }

  function mintAnchorIntoData(
    data: WorldlineFile,
    input: MintWorldlineAnchorInput,
  ): { anchor: WorldlineAnchor; spentPriorIds: string[] } {
    const kind: WorldlineAnchorKind = VALID_KINDS.has(input.kind) ? input.kind : 'understanding';
    const topicKey = normalizeAnchorTopicKey(input.topicKey);
    const statement = asText(input.statement).slice(0, 500);
    if (!statement) throw new Error('ANCHOR_STATEMENT_REQUIRED');
    const rationale = asText(input.rationale ?? '').slice(0, 600);
    const nowMs = now();
    const occurredAtMs =
      typeof input.occurredAtMs === 'number' && Number.isFinite(input.occurredAtMs)
        ? Math.trunc(input.occurredAtMs)
        : nowMs;
    const localDate = asText(input.localDate) || formatLocalCalendarDate(occurredAtMs);
    const id = asText(input.id) || `wla_${crypto.randomUUID()}`;

    const already = data.anchors.find((a) => a.id === id);
    if (already) return { anchor: already, spentPriorIds: [] };

    const priorsToSpend: WorldlineAnchor[] = [];
    const seen = new Set<string>();
    const addPrior = (item: WorldlineAnchor | undefined) => {
      if (!item || item.id === id || seen.has(item.id)) return;
      seen.add(item.id);
      priorsToSpend.push(item);
    };

    if (input.supersedesAnchorId) {
      addPrior(data.anchors.find((a) => a.id === input.supersedesAnchorId));
    }
    if (input.supersedesPinId) {
      addPrior(data.anchors.find((a) => a.pinId === input.supersedesPinId));
    }
    for (const live of data.anchors
      .filter((a) => a.kind === kind && a.topicKey === topicKey && a.status === 'unspent')
      .sort((a, b) => b.occurredAtMs - a.occurredAtMs)) {
      addPrior(live);
    }

    const primaryPrior = priorsToSpend[0] ?? null;
    const pinId = asNullableText(input.pinId);
    const txid = asNullableText(input.txid);
    const anchor: WorldlineAnchor = {
      id,
      kind,
      topicKey,
      statement,
      rationale,
      status: 'unspent',
      taskId: asNullableText(input.taskId),
      occurredAtMs,
      localDate,
      supersedesAnchorId: asNullableText(input.supersedesAnchorId) ?? primaryPrior?.id ?? null,
      supersedesPinId: asNullableText(input.supersedesPinId) ?? primaryPrior?.pinId ?? null,
      spentByAnchorId: null,
      spentAtMs: null,
      evidenceRefs: (input.evidenceRefs ?? []).filter((e) => e && asText(e.id)).slice(0, 12),
      pinId,
      txid,
      pinStatus: input.pinStatus ?? (pinId ? 'published' : 'local_only'),
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    data.anchors.push(anchor);
    const spentPriorIds: string[] = [];
    for (const prior of priorsToSpend) {
      if (prior.status !== 'spent') {
        prior.status = 'spent';
        prior.spentByAnchorId = id;
        prior.spentAtMs = occurredAtMs;
        prior.updatedAtMs = nowMs;
        spentPriorIds.push(prior.id);
      }
    }
    return { anchor, spentPriorIds };
  }

  return {
    async getById(id) {
      const data = await readFileData();
      return data.anchors.find((a) => a.id === asText(id)) ?? null;
    },

    async getByPinId(pinId) {
      const data = await readFileData();
      const target = asText(pinId);
      return target ? (data.anchors.find((a) => a.pinId === target) ?? null) : null;
    },

    async mintAnchor(input) {
      return serialized(async () => {
        const data = await readFileData();
        const res = mintAnchorIntoData(data, input);
        await writeFileData(data);
        return res;
      });
    },

    async markAnchorPublished(anchorId, pinId, txid) {
      return serialized(async () => {
        const data = await readFileData();
        const target = data.anchors.find((a) => a.id === asText(anchorId));
        if (!target) return null;
        target.pinId = asText(pinId);
        if (asNullableText(txid)) target.txid = asNullableText(txid);
        target.pinStatus = 'published';
        target.updatedAtMs = now();
        await writeFileData(data);
        return target;
      });
    },

    async getUnspentAnchors(options) {
      const data = await readFileData();
      const kinds = options?.kinds?.length ? new Set(options.kinds) : null;
      const taskId = asNullableText(options?.taskId);
      const limit = Math.max(1, Math.min(200, Math.trunc(options?.limit ?? 50)));
      return data.anchors
        .filter((a) => a.status === 'unspent')
        .filter((a) => !kinds || kinds.has(a.kind))
        .filter((a) => !taskId || a.taskId === taskId)
        .sort((a, b) => b.occurredAtMs - a.occurredAtMs || b.createdAtMs - a.createdAtMs)
        .slice(0, limit);
    },

    async listAllAnchors(limit = 200) {
      const data = await readFileData();
      return [...data.anchors]
        .sort((a, b) => b.occurredAtMs - a.occurredAtMs || b.createdAtMs - a.createdAtMs)
        .slice(0, Math.max(1, Math.min(500, Math.trunc(limit))));
    },

    async traceAnchorLineage(anchorId, maxDepth = 16) {
      const data = await readFileData();
      const chain: WorldlineAnchor[] = [];
      const seen = new Set<string>();
      let current = data.anchors.find((a) => a.id === asText(anchorId)) ?? null;
      while (current && !seen.has(current.id) && chain.length < maxDepth) {
        seen.add(current.id);
        chain.push(current);
        if (current.supersedesAnchorId) {
          current = data.anchors.find((a) => a.id === current!.supersedesAnchorId) ?? null;
        } else if (current.supersedesPinId) {
          current = data.anchors.find((a) => a.pinId === current!.supersedesPinId) ?? null;
        } else {
          break;
        }
      }
      return chain;
    },

    async recallAnchors(input) {
      const data = await readFileData();
      const pool = input.includeSpent === false
        ? data.anchors.filter((a) => a.status === 'unspent')
        : data.anchors;
      const q = asText(input.query).toLowerCase();
      const tokens = q
        .split(/[\s,，。；;、/|]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2);
      const topicFilter = asText(input.topicKey) ? normalizeAnchorTopicKey(input.topicKey!) : '';
      const taskFilter = asText(input.taskId);
      const dateFilter = asText(input.localDate);

      const scored: Array<{ item: WorldlineAnchor; score: number }> = [];
      for (const item of pool) {
        if (topicFilter && item.topicKey !== topicFilter) continue;
        if (taskFilter && item.taskId !== taskFilter) continue;
        if (dateFilter && item.localDate !== dateFilter) continue;
        let score = item.status === 'unspent' ? 10 : 0;
        const hay = `${item.topicKey} ${item.statement} ${item.rationale} ${item.localDate}`.toLowerCase();
        if (q) {
          if (hay.includes(q)) score += 20;
          let matched = 0;
          for (const tok of tokens) {
            if (hay.includes(tok)) {
              score += 6;
              matched += 1;
            }
          }
          if (tokens.length > 0 && matched === 0 && !hay.includes(q)) continue;
        }
        scored.push({ item, score });
      }
      scored.sort((a, b) => b.score - a.score || b.item.occurredAtMs - a.item.occurredAtMs);
      return scored.slice(0, Math.max(1, Math.min(30, Math.trunc(input.limit ?? 8)))).map((s) => s.item);
    },

    async recordTrustOutcome(input) {
      return serialized(async () => {
        const data = await readFileData();
        const domain: EarnedTrustDomain = VALID_DOMAINS.has(input.domain) ? input.domain : 'daily_ops';
        const prior = computeDomainSummaryFromLedger(data.trustLedger, domain);
        const occurredAtMs =
          typeof input.occurredAtMs === 'number' && Number.isFinite(input.occurredAtMs)
            ? Math.trunc(input.occurredAtMs)
            : now();
        const record: EarnedTrustOutcomeRecord = {
          id: `trl_${crypto.randomUUID()}`,
          domain,
          outcome: input.outcome,
          taskId: asNullableText(input.taskId),
          decisionId: asNullableText(input.decisionId),
          deliveryId: asNullableText(input.deliveryId),
          note: asText(input.note ?? '').slice(0, 300),
          occurredAtMs,
        };
        data.trustLedger.push(record);
        const summary = computeDomainSummaryFromLedger(data.trustLedger, domain);
        const topicKey = `trust:${domain}`;
        const hasLive = data.anchors.some(
          (a) => a.kind === 'trust' && a.topicKey === topicKey && a.status === 'unspent',
        );
        let trustAnchorMinted: WorldlineAnchor | null = null;
        if (!hasLive || summary.tier !== prior.tier) {
          const refs: WorldlineEvidenceRef[] = [];
          if (input.decisionId) refs.push({ kind: 'decision', id: input.decisionId });
          if (input.deliveryId) refs.push({ kind: 'delivery', id: input.deliveryId });
          if (input.taskId) refs.push({ kind: 'task', id: input.taskId });
          trustAnchorMinted = mintAnchorIntoData(data, {
            kind: 'trust',
            topicKey,
            statement: `Domain "${domain}" earned trust tier: ${summary.tier} (${summary.acceptedCount} clean accepts, ${summary.reworkedCount} reworks, ${summary.rejectedCount} rejections, streak=${summary.consecutiveCleanAccepts}).`,
            rationale: summary.guidance,
            taskId: input.taskId ?? null,
            occurredAtMs,
            evidenceRefs: refs,
          }).anchor;
        }
        await writeFileData(data);
        return { record, summary, trustAnchorMinted };
      });
    },

    async getDomainTrustSummary(domain) {
      const data = await readFileData();
      return computeDomainSummaryFromLedger(data.trustLedger, domain);
    },

    async getAllTrustSummaries() {
      const data = await readFileData();
      const domains: EarnedTrustDomain[] = [
        'code_and_tests',
        'research_and_docs',
        'studio_reporting',
        'daily_ops',
        'external_comms',
        'onchain_and_funds',
      ];
      return domains.map((d) => computeDomainSummaryFromLedger(data.trustLedger, d));
    },
  };
}

export function formatWorldlineAnchorsPromptBlock(params: {
  unspentAnchors: WorldlineAnchor[];
  trustSummaries: EarnedTrustDomainSummary[];
  focusedTaskId?: string | null;
  maxAnchors?: number;
}): string {
  const maxAnchors = Math.max(1, Math.min(16, params.maxAnchors ?? 10));
  const focusedTaskId = asNullableText(params.focusedTaskId);
  const nonTrustAnchors = params.unspentAnchors.filter((a) => a.kind !== 'trust');
  const activeTrustSummaries = params.trustSummaries.filter(
    (s) => s.totalOutcomes > 0 || s.lockedExplicitGate,
  );
  if (nonTrustAnchors.length === 0 && activeTrustSummaries.length <= 1) {
    return '';
  }

  const prioritized = [...nonTrustAnchors].sort((a, b) => {
    const aFocus = focusedTaskId && a.taskId === focusedTaskId ? 1 : 0;
    const bFocus = focusedTaskId && b.taskId === focusedTaskId ? 1 : 0;
    if (aFocus !== bFocus) return bFocus - aFocus;
    const kindOrder: Record<WorldlineAnchorKind, number> = {
      identity: 0,
      understanding: 1,
      work: 2,
      trust: 3,
    };
    if (kindOrder[a.kind] !== kindOrder[b.kind]) return kindOrder[a.kind] - kindOrder[b.kind];
    return b.occurredAtMs - a.occurredAtMs;
  });

  const shown = prioritized.slice(0, maxAnchors);
  const lines: string[] = [
    `<metabot_worldline_anchors unspent="${nonTrustAnchors.length}" shown="${shown.length}">`,
    'Active Unspent UTXO Worldline Anchors (current living consensus; older superseded anchors are spent and archived):',
  ];
  for (const anchor of shown) {
    const pinTag = anchor.pinId ? ` pin://${anchor.pinId}` : '';
    const taskTag = anchor.taskId ? ` task=${anchor.taskId}` : '';
    const supTag = anchor.supersedesAnchorId ? ' [superseded prior]' : '';
    lines.push(
      `- [${anchor.localDate} | ${anchor.kind}:${anchor.topicKey}${taskTag}${pinTag}]${supTag} ${anchor.statement}`,
    );
  }
  if (activeTrustSummaries.length > 0) {
    lines.push('Earned Trust Posture (factual delivery history; irreversible/funds actions stay hard-locked):');
    for (const s of activeTrustSummaries) {
      const stats = s.totalOutcomes > 0
        ? ` (clean=${s.acceptedCount}, rework=${s.reworkedCount}, reject=${s.rejectedCount}, streak=${s.consecutiveCleanAccepts})`
        : '';
      lines.push(`- ${s.domain}: ${s.tier}${stats} — ${s.guidance}`);
    }
  }
  lines.push('</metabot_worldline_anchors>');
  return lines.join('\n');
}
