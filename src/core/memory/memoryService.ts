// Composition layer over the memory stores: assembles the prompt-injection
// XML for one conversation turn, and applies post-turn memory extraction.
// Ports IDBots coworkRunner.buildScopedMemoryPromptBlocksXml /
// CoworkStore.applyTurnMemoryUpdates onto the file-backed stores.
import { promises as fs } from 'node:fs';
import path from 'node:path';

import type { MetabotPaths } from '../state/paths';
import { loadChatPersona } from '../chat/chatPersonaLoader';
import { buildCognitionPromptBlock } from './cognitionContext';
import { createDreamStore, type DreamStore } from './dreamStore';
import { createExperienceStore, type ExperienceStore } from './experienceStore';
import { buildExperiencePromptBlocksXml, RECENT_SUMMARIES_PROMPT_DAYS } from './experiencePromptBlocks';
import { createImpressionStore, type ImpressionStore } from './impressionStore';
import { buildKnowledgeBlock, KNOWLEDGE_PROMPT_MAX_ITEMS } from './knowledgePromptBlocks';
import { createKnowledgeStore, type KnowledgeStore } from './knowledgeStore';
import { buildKnowledgeBasesPromptBlock } from '../knowledgebase/promptBlocks';
import { createKnowledgeBaseService, type KnowledgeBaseService } from '../knowledgebase/service';
import type { KnowledgeBaseStore } from '../knowledgebase/store';
import { extractTurnMemoryChanges } from './memoryExtractor';
import { judgeMemoryCandidate } from './memoryJudge';
import { isSubstantiveMemoryText, type MemoryTurnExtractionChange } from './memoryTurnExtraction';
import { buildScopedMemoryPromptBlocksDetailed } from './memoryPromptBlocks';
import { createChainHistoryStore } from '../chainhistory/store';
import { createEngramStore, type EngramStore } from './engramStore';
import {
  backfillEngramGraph,
  buildEngramAssociationBlock,
  buildTemporalExistenceAnchorBlock,
} from './engramCognition';
import { resolveMemoryScopes, type ResolvedMemoryScopes } from './memoryScopeResolver';
import { createMemoryPolicyStore, type MemoryPolicyStore } from './memoryPolicy';
import { createMemoryStore, type MemoryStore } from './memoryStore';
import { normalizeMemoryMatchKey, scoreDeleteMatch } from './memoryText';
import type {
  ApplyTurnMemoryUpdatesOptions,
  ApplyTurnMemoryUpdatesResult,
  MemoryEffectivePolicy,
} from './memoryTypes';

export interface MemoryBlocksRequest {
  channel?: string;
  peerGlobalMetaId?: string;
  externalConversationId?: string;
  userText?: string;
}

export interface MemoryBlocksResult {
  xml: string;
  policy: MemoryEffectivePolicy;
  resolution: ResolvedMemoryScopes;
}

const OWNER_SCOPE_FETCH_MIN_ITEMS = 12;
const VALUE_BOUNDARIES_MAX_ITEMS = 5;
const WORK_REVIEWS_MAX_ITEMS = 5;

async function readSelfIdentityText(store: MemoryStore): Promise<string> {
  const entries = await store.list({
    usageClass: 'self_identity',
    status: 'created',
    limit: 1,
  });
  return entries[0]?.text ?? '';
}

/**
 * Experience-only hot layer: the dream-written self-identity, self-distilled
 * value boundaries, work reviews, and recent dream diaries. For scenarios
 * that must NOT receive scoped owner/contact memories (public-facing or
 * protocol-short outputs) but whose behavior must still align with the bot's
 * self-cognition. Returns '' when memory is disabled by policy; never throws.
 */
export async function buildExperienceContext(
  paths: MetabotPaths,
  stores: {
    memory?: MemoryStore;
    policy?: MemoryPolicyStore;
    dream?: DreamStore;
  } = {},
): Promise<string> {
  try {
    const memory = stores.memory ?? createMemoryStore(paths);
    const policyStore = stores.policy ?? createMemoryPolicyStore(paths);
    const dream = stores.dream ?? createDreamStore(paths);
    const policy = await policyStore.effectivePolicy();
    if (!policy.memoryEnabled) {
      return '';
    }
    const selfIdentityText = await readSelfIdentityText(memory);
    const valueBoundaries = await memory.list({
      usageClass: 'value_boundary',
      status: 'created',
      limit: VALUE_BOUNDARIES_MAX_ITEMS,
    });
    const workReviews = await memory.list({
      usageClass: 'work_review',
      status: 'created',
      limit: WORK_REVIEWS_MAX_ITEMS,
    });
    const recentSummaries = await dream.listDailySummaries({ limit: RECENT_SUMMARIES_PROMPT_DAYS });
    return buildExperiencePromptBlocksXml({
      identityText: selfIdentityText || null,
      summaries: recentSummaries.map((summary) => ({
        summaryDate: summary.summaryDate,
        summaryText: summary.summaryText,
        sessionRefs: summary.sessionRefs,
      })),
      valueBoundaries,
      workReviews,
    });
  } catch {
    return '';
  }
}

/**
 * Build the full memory injection for one turn: scoped fact blocks plus the
 * experience hot layer (self-identity, value boundaries, work reviews, recent
 * dream diaries). Knowledge blocks join in their own phase — the builders
 * already tolerate their absence.
 */
export async function buildMemoryBlocksForRequest(
  paths: MetabotPaths,
  input: MemoryBlocksRequest,
  stores: {
    memory?: MemoryStore;
    policy?: MemoryPolicyStore;
    dream?: DreamStore;
    knowledge?: KnowledgeStore;
    knowledgeBases?: KnowledgeBaseStore;
    experience?: ExperienceStore;
    impressions?: ImpressionStore;
  } = {},
): Promise<MemoryBlocksResult> {
  const memory = stores.memory ?? createMemoryStore(paths);
  const policyStore = stores.policy ?? createMemoryPolicyStore(paths);
  const dream = stores.dream ?? createDreamStore(paths);
  const knowledge = stores.knowledge ?? createKnowledgeStore(paths);
  const policy = await policyStore.effectivePolicy();
  const resolution = resolveMemoryScopes({
    sourceChannel: input.channel,
    peerGlobalMetaId: input.peerGlobalMetaId,
    externalConversationId: input.externalConversationId,
  });
  if (!policy.memoryEnabled) {
    return { xml: '', policy, resolution };
  }

  const ownerEntries = await memory.list({
    scopeKind: 'owner',
    scopeKey: 'owner:self',
    status: 'created',
    limit: Math.max(policy.memoryUserMemoriesMaxItems, OWNER_SCOPE_FETCH_MIN_ITEMS),
    touchLastUsed: true,
  });

  let contactEntries: typeof ownerEntries = [];
  let conversationEntries: typeof ownerEntries = [];
  if (resolution.writeScope.kind === 'contact') {
    contactEntries = await memory.list({
      scope: resolution.writeScope,
      status: 'created',
      limit: policy.memoryUserMemoriesMaxItems,
      touchLastUsed: true,
    });
  } else if (resolution.writeScope.kind === 'conversation') {
    conversationEntries = await memory.list({
      scope: resolution.writeScope,
      status: 'created',
      limit: policy.memoryUserMemoriesMaxItems,
      touchLastUsed: true,
    });
  }

  const nowMs = Date.now();
  const scopedDetailed = buildScopedMemoryPromptBlocksDetailed({
    channel: input.channel,
    ownerEntries,
    contactEntries,
    conversationEntries,
    currentUserText: input.userText,
    maxScopedEntries: 12,
    maxOwnerOperationalPreferences: 3,
    maxTotalChars: policy.memoryPromptMaxChars,
    includeTemporalTags: true,
    nowMs,
  });
  const scopedXml = scopedDetailed.xml;

  // PIN Engram temporal existence anchor + 1-hop spreading activation:
  // lazily backfill existing local history once if empty (0 network calls),
  // ground exact wall-clock year + worldline head, reinforce co-activation
  // (LTP), and surface non-redundant associative synapses in owner sessions.
  let temporalAnchorXml = '';
  let engramAssocXml = '';
  try {
    const engramStore: EngramStore = createEngramStore(paths);
    const chainHistory = createChainHistoryStore(paths);
    await backfillEngramGraph({
      engramStore,
      memoryStore: memory,
      dreamStore: dream,
      chainHistoryStore: chainHistory,
      nowMs,
    });
    const worldline = await engramStore.getWorldlineSummary();
    const latestWrite = (await chainHistory.searchWrites({ limit: 1 }))[0] ?? null;
    temporalAnchorXml = buildTemporalExistenceAnchorBlock({
      nowMs,
      worldline,
      latestChainPin: latestWrite
        ? { pinId: latestWrite.pinId, occurredAtMs: latestWrite.occurredAtMs, path: latestWrite.path }
        : null,
      chainPolicy: policy.engramChainPolicy,
    });

    if (scopedDetailed.injectedIds.length > 0) {
      const entryById = new Map(
        [...ownerEntries, ...contactEntries, ...conversationEntries].map((e) => [e.id, e]),
      );
      const existingNodes = await engramStore.listNodesBySourceRefs('user_memory', scopedDetailed.injectedIds);
      const nodeByMemId = new Map(existingNodes.map((n) => [n.sourceRefId ?? '', n]));
      const seedNodeIds: string[] = [];
      for (const id of scopedDetailed.injectedIds) {
        let node = nodeByMemId.get(id);
        if (!node) {
          const entry = entryById.get(id);
          if (entry?.text?.trim()) {
            const nodeKind = entry.usageClass === 'value_boundary'
              ? 'value_boundary'
              : entry.usageClass === 'work_review'
                ? 'work_review'
                : entry.usageClass === 'self_identity'
                  ? 'self_identity'
                  : 'long_term_memory';
            node = await engramStore.upsertNode({
              nodeKind,
              memoryLayer: nodeKind === 'long_term_memory' ? 'long_term' : 'deep',
              sourceRefType: 'user_memory',
              sourceRefId: id,
              title: entry.text.slice(0, 80),
              contentSummary: entry.text,
              occurredAtMs: entry.updatedAt || entry.createdAt || nowMs,
            });
          }
        }
        if (node) seedNodeIds.push(node.id);
      }
      if (seedNodeIds.length > 0) {
        await engramStore.reinforceCoActivation(seedNodeIds, nowMs);
        if (resolution.ownerReadPolicy === 'all') {
          const neighbors = await engramStore.spreadActivation(seedNodeIds, {
            limit: 5,
            minWeight: 0.3,
            nowMs,
          });
          engramAssocXml = buildEngramAssociationBlock(neighbors, { nowMs });
        }
      }
    }
  } catch {
    // Engram enrichment is best-effort and never breaks memory blocks.
  }

  // The experience hot layer describes the bot itself (self-identity, its
  // self-distilled conduct rules, its dream-written work reviews, its recent
  // dream diaries) — never owner facts — so it is injected for every channel,
  // matching the IDBots A2A path.
  const experienceXml = await buildExperienceContext(paths, { memory, policy: policyStore, dream });

  // Knowledge hot layer: local (owner) sessions only, matching the IDBots
  // cowork channel — A2A replies do not get the knowledge block.
  let knowledgeXml = '';
  let knowledgeBasesXml = '';
  if (resolution.ownerReadPolicy === 'all') {
    const knowledgeEntries = await knowledge.listKnowledge({
      status: 'active',
      limit: KNOWLEDGE_PROMPT_MAX_ITEMS,
      touchLastUsed: true,
    });
    knowledgeXml = buildKnowledgeBlock(knowledgeEntries);
    // Knowledge-base hot layer: which document corpora this bot owns (name,
    // description, counts) so the model knows where to query and save. The
    // default KB is ensured right here (IDBots parity: the prompt block
    // ensures it every turn), so every bot always has a place to save finds
    // and the block lists it even at 0 documents.
    if (stores.knowledgeBases) {
      knowledgeBasesXml = buildKnowledgeBasesPromptBlock(await stores.knowledgeBases.listKnowledgeBases());
    } else {
      const kbService: KnowledgeBaseService = createKnowledgeBaseService(paths);
      await kbService.ensureDefaultKnowledgeBase(path.basename(paths.profileRoot));
      knowledgeBasesXml = buildKnowledgeBasesPromptBlock(await kbService.store.listKnowledgeBases());
    }
  }

  // Person-anchor cognition block for direct external (A2A 1:1) conversations.
  let cognitionXml = '';
  if (resolution.resolutionReason === 'contact_direct' && input.peerGlobalMetaId) {
    const experience = stores.experience ?? createExperienceStore(paths);
    const impressions = stores.impressions ?? createImpressionStore(paths, { experienceStore: experience });
    const persona = await loadChatPersona(paths);
    const observerGlobalMetaId = persona.identity?.globalMetaId ?? '';
    if (observerGlobalMetaId) {
      cognitionXml = await buildCognitionPromptBlock(
        { experienceStore: experience, impressionStore: impressions },
        { observerGlobalMetaId, subjectGlobalMetaId: input.peerGlobalMetaId },
      );
    }
  }

  return {
    xml: [temporalAnchorXml, scopedXml, engramAssocXml, experienceXml, knowledgeXml, knowledgeBasesXml, cognitionXml]
      .filter(Boolean)
      .join('\n\n'),
    policy,
    resolution,
  };
}

function emptyTurnResult(): ApplyTurnMemoryUpdatesResult {
  return {
    totalChanges: 0,
    created: 0,
    updated: 0,
    deleted: 0,
    judgeRejected: 0,
    llmReviewed: 0,
    skipped: 0,
  };
}

/**
 * Post-turn memory write path: regex extraction (+ optional LLM judge for
 * borderline candidates), then create/revive or delete inside the resolved
 * write scope. Ported from CoworkStore.applyTurnMemoryUpdates.
 */
export async function applyTurnMemoryExtraction(
  paths: MetabotPaths,
  options: ApplyTurnMemoryUpdatesOptions,
  stores: { memory?: MemoryStore; policy?: MemoryPolicyStore } = {},
): Promise<ApplyTurnMemoryUpdatesResult> {
  const memory = stores.memory ?? createMemoryStore(paths);
  const policyStore = stores.policy ?? createMemoryPolicyStore(paths);
  const policy = await policyStore.effectivePolicy();
  const result = emptyTurnResult();
  if (!policy.memoryEnabled) {
    return result;
  }

  const resolved = resolveMemoryScopes({
    sourceChannel: options.channel,
    peerGlobalMetaId: options.peerGlobalMetaId,
    externalConversationId: options.externalConversationId,
  });

  const extracted = extractTurnMemoryChanges({
    userText: options.userText,
    assistantText: options.assistantText,
    guardLevel: policy.memoryGuardLevel,
    maxImplicitAdds: policy.memoryImplicitUpdateEnabled ? 2 : 0,
  });

  // Global-audit de-hardgate (IDBots parity): the regex extractor only
  // recognizes zh/en signal phrases, so non-zh/en users' explicit commands
  // and personal facts never even reached the judge. One turn-level LLM
  // extraction carries the multilingual coverage — at most once per turn,
  // only when the session's LLM judge is enabled and the text is
  // substantive. Regex candidates keep their existing judged path; entries
  // the LLM extraction duplicates are dropped below.
  let llmExtraction: MemoryTurnExtractionChange[] = [];
  if (policy.memoryLlmJudgeEnabled && options.llmExtract && isSubstantiveMemoryText(options.userText)) {
    try {
      llmExtraction = await options.llmExtract({
        userText: options.userText,
        assistantText: options.assistantText,
        guardLevel: policy.memoryGuardLevel,
        implicitEnabled: policy.memoryImplicitUpdateEnabled,
      }) ?? [];
    } catch {
      llmExtraction = [];
    }
  }
  const regexKeys = new Set(extracted.map(
    (change) => `${change.action}|${normalizeMemoryMatchKey(change.text)}`,
  ));
  const llmOnlyChanges = llmExtraction.filter((change) => {
    const key = `${change.action}|${normalizeMemoryMatchKey(change.text)}`;
    return normalizeMemoryMatchKey(change.text).length > 0 && !regexKeys.has(key);
  });
  result.totalChanges = extracted.length + llmOnlyChanges.length;

  const deleteBestMatching = async (text: string): Promise<boolean> => {
    const key = normalizeMemoryMatchKey(text);
    if (!key) return false;
    const candidates = await memory.list({
      scope: resolved.writeScope,
      status: 'all',
      includeDeleted: false,
      limit: 100,
    });
    let target: (typeof candidates)[number] | null = null;
    let bestScore = 0;
    for (const entry of candidates) {
      const currentKey = normalizeMemoryMatchKey(entry.text);
      if (!currentKey) continue;
      const score = scoreDeleteMatch(currentKey, key);
      if (score <= bestScore) continue;
      bestScore = score;
      target = entry;
    }
    if (!target) return false;
    return memory.remove({
      id: target.id,
      scope: resolved.writeScope,
    });
  };

  for (const change of extracted) {
    if (change.action === 'add') {
      if (!policy.memoryImplicitUpdateEnabled && !change.isExplicit) {
        result.skipped += 1;
        continue;
      }
      const judge = await judgeMemoryCandidate({
        text: change.text,
        isExplicit: change.isExplicit,
        guardLevel: policy.memoryGuardLevel,
        ...(policy.memoryLlmJudgeEnabled && options.judgeComplete
          ? { judgeComplete: options.judgeComplete }
          : {}),
      });
      if (judge.source === 'llm') {
        result.llmReviewed += 1;
      }
      if (!judge.accepted) {
        result.judgeRejected += 1;
        result.skipped += 1;
        continue;
      }

      const write = await memory.createOrRevive({
        text: change.text,
        confidence: change.confidence,
        isExplicit: change.isExplicit,
        scope: resolved.writeScope,
        source: {
          role: 'user',
          sessionId: options.sessionId,
          messageId: options.userMessageId,
          sourceChannel: options.channel,
          sourceType: change.isExplicit ? 'turn_explicit' : 'turn_implicit',
          sourceId: options.userMessageId,
        },
      });

      if (!change.isExplicit && options.assistantMessageId) {
        // The assistant half of the turn rides on the same entry as a source.
        await memory.addSource(write.memory.id, resolved.writeScope, {
          role: 'assistant',
          sessionId: options.sessionId,
          messageId: options.assistantMessageId,
          sourceChannel: options.channel,
          sourceType: 'turn_assistant',
          sourceId: options.assistantMessageId,
        });
      }

      if (write.created) result.created += 1;
      else if (write.updated) result.updated += 1;
      else result.skipped += 1;
      continue;
    }

    if (await deleteBestMatching(change.text)) {
      result.deleted += 1;
    } else {
      result.skipped += 1;
    }
  }

  // LLM-only changes skip the rule judge (the extraction already vetted them,
  // IDBots parity): implicit-disabled filtering and best-match deletes behave
  // exactly like the regex path.
  for (const change of llmOnlyChanges) {
    if (change.action === 'add') {
      if (!policy.memoryImplicitUpdateEnabled && !change.isExplicit) {
        result.skipped += 1;
        continue;
      }
      result.llmReviewed += 1;
      const write = await memory.createOrRevive({
        text: change.text,
        confidence: change.isExplicit ? 0.95 : 0.8,
        isExplicit: change.isExplicit,
        scope: resolved.writeScope,
        source: {
          role: 'user',
          sessionId: options.sessionId,
          messageId: options.userMessageId,
          sourceChannel: options.channel,
          sourceType: change.isExplicit ? 'turn_explicit' : 'turn_llm',
          sourceId: options.userMessageId,
        },
      });
      if (write.created) result.created += 1;
      else if (write.updated) result.updated += 1;
      else result.skipped += 1;
      continue;
    }

    if (await deleteBestMatching(change.text)) {
      result.deleted += 1;
    } else {
      result.skipped += 1;
    }
  }

  await memory.markOrphanImplicitMemoriesStale({ scope: resolved.writeScope });
  return result;
}
