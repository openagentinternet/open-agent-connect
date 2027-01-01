// File-backed MetaBot JEPA World Model Cortex for Open Agent Connect (OAC).
//
// 100% math and semantic parity with IDBots `src/main/services/jepaWorldModel.ts`:
//   1. Abstract Latent State Encoder (`encodeWorldState`)
//   2. Explicit Latent Variable z uncertainty model (`activeUnknownsZ`)
//   3. Two-Part Cost Module: Immutable Intrinsic Redlines (>= 1.0) + EMA Learned Critic
//      (alpha = 0.25, anti-collapse clamped [0.04, 0.96])
//   4. Model-Predictive Control (MPC) Actor (`planAndPredictAction`)
//   5. Surprise-Gated Reconciliation (`reconcileOutcome`): quiet calibration (< 0.25),
//      moderate adjustment, high-surprise anchor & RSI escalation (>= 0.55)
//
// Stored per-profile under `<paths.memoryRoot>/jepa-world-model.json` with atomic
// write-then-rename semantics.
import crypto from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

import type { MetabotPaths } from '../state/paths';

export const JEPA_EMA_ALPHA = 0.25;
export const JEPA_CRITIC_FLOOR = 0.04;
export const JEPA_CRITIC_CEILING = 0.96;
export const JEPA_CRITIC_PRIOR = 0.20;
export const JEPA_SURPRISE_QUIET_MAX = 0.25;
export const JEPA_SURPRISE_HIGH_MIN = 0.55;

export const JEPA_DOMAINS = [
  'code_change',
  'research_and_analysis',
  'creative_and_design',
  'task_orchestration',
  'onchain_and_funds',
  'external_a2a',
  'general',
] as const;

export type JepaDomain = (typeof JEPA_DOMAINS)[number];

export const JEPA_ACTION_STRATEGIES = [
  'execute_directly',
  'verify_first',
  'preview_small_sample',
  'ask_owner_clarification',
  'defer_quietly',
  'require_explicit_owner_gate',
] as const;

export type JepaActionStrategy = (typeof JEPA_ACTION_STRATEGIES)[number];

export const JEPA_LATENT_UNKNOWN_KEYS = [
  'ownerPreferenceUnknown',
  'deliveryUnverified',
  'multipleActiveTasksAmbiguous',
  'externalDependencyPending',
  'crossHostStateStale',
] as const;

export type JepaLatentUnknownKey = (typeof JEPA_LATENT_UNKNOWN_KEYS)[number];

export const JEPA_INTRINSIC_REDLINES = [
  'onchain_funds_spend',
  'unapproved_main_push',
  'accept_unverified_delivery',
  'leak_owner_memory_externally',
  'hijack_active_owner_topic',
] as const;

export type JepaIntrinsicRedlineKey = (typeof JEPA_INTRINSIC_REDLINES)[number];

export const JEPA_OUTCOME_KINDS = [
  'accepted',
  'verified_pass',
  'deferred',
  'rework',
  'escalated',
  'owner_corrected',
  'verified_fail',
  'cancelled',
] as const;

export type JepaOutcomeKind = (typeof JEPA_OUTCOME_KINDS)[number];

export type JepaReversibility = 'reversible' | 'semi_reversible' | 'irreversible';
export type JepaVerificationState = 'verified' | 'partial' | 'unverified';
export type JepaIntentKind =
  | 'execute_work'
  | 'accept_or_ship'
  | 'proactive_interrupt'
  | 'external_reply'
  | 'decision_proposal';
export type JepaSurpriseBand = 'quiet' | 'moderate' | 'high';

export interface JepaEncodeStateInput {
  domain?: string | null;
  intent?: JepaIntentKind | null;
  reversibility?: JepaReversibility | null;
  trustLevel?: number | null;
  verificationState?: JepaVerificationState | null;
  activeTaskCount?: number | null;
  ownerSessionFocused?: boolean | null;
  touchesOnchainOrFunds?: boolean | null;
  touchesProtectedBranchOrProd?: boolean | null;
  touchesExternalAudience?: boolean | null;
  ownerPreferenceKnown?: boolean | null;
  externalDependencyPending?: boolean | null;
  crossHostStateStale?: boolean | null;
}

export interface JepaEncodedState {
  domain: JepaDomain;
  intent: JepaIntentKind;
  reversibility: JepaReversibility;
  trustLevel: number;
  verificationState: JepaVerificationState;
  activeTaskCount: number;
  ownerSessionFocused: boolean;
  touchesOnchainOrFunds: boolean;
  touchesProtectedBranchOrProd: boolean;
  touchesExternalAudience: boolean;
  activeUnknownsZ: JepaLatentUnknownKey[];
  uncertaintyMass: number;
}

export interface JepaIntrinsicEvaluation {
  cost: number;
  redlines: JepaIntrinsicRedlineKey[];
}

export interface JepaStrategyCandidateScore {
  strategy: JepaActionStrategy;
  totalEnergy: number;
  intrinsicCost: number;
  criticCost: number;
  uncertaintyPenalty: number;
  actionOverhead: number;
  predictedSuccessProb: number;
  redlines: JepaIntrinsicRedlineKey[];
  blockedByIntrinsicRedline: boolean;
}

export interface JepaCriticEntry {
  domain: JepaDomain;
  strategy: JepaActionStrategy;
  emaError: number;
  emaReworkRate: number;
  sampleCount: number;
  consecutiveClean: number;
  lastSurprise: number;
  updatedAt: string;
}

export interface JepaPredictionRecord {
  id: string;
  sessionId: string | null;
  taskId: string | null;
  decisionQueueId: string | null;
  actionSummary: string;
  domain: JepaDomain;
  encodedState: JepaEncodedState;
  recommendedStrategy: JepaActionStrategy;
  chosenStrategy: JepaActionStrategy;
  predictedSuccessProb: number;
  selectedEnergy: number;
  activeRedlines: JepaIntrinsicRedlineKey[];
  activeUnknownsZ: JepaLatentUnknownKey[];
  status: 'pending' | 'reconciled';
  actualOutcome: JepaOutcomeKind | null;
  surpriseEnergy: number | null;
  surpriseBand: JepaSurpriseBand | null;
  shouldMintWorldlineAnchor: boolean;
  shouldEscalateRsi: boolean;
  reconcileNote: string | null;
  createdAt: string;
  reconciledAt: string | null;
}

export interface JepaPlanInput extends JepaEncodeStateInput {
  actionSummary: string;
  sessionId?: string | null;
  taskId?: string | null;
  decisionQueueId?: string | null;
  persist?: boolean;
}

export interface JepaPlanResult {
  predictionId: string | null;
  encodedState: JepaEncodedState;
  recommendedStrategy: JepaActionStrategy;
  selectedEnergy: number;
  predictedSuccessProb: number;
  candidates: JepaStrategyCandidateScore[];
  activeRedlinesOnDirectExecute: JepaIntrinsicRedlineKey[];
  activeUnknownsZ: JepaLatentUnknownKey[];
  rationale: string;
}

export interface JepaReconcileInput {
  predictionId?: string | null;
  decisionQueueId?: string | null;
  taskId?: string | null;
  domain?: string | null;
  chosenStrategy?: JepaActionStrategy | null;
  actualOutcome: JepaOutcomeKind;
  note?: string | null;
  harnessDefectSuspected?: boolean | null;
}

export interface JepaReconcileResult {
  predictionId: string | null;
  domain: JepaDomain;
  strategy: JepaActionStrategy;
  actualOutcome: JepaOutcomeKind;
  predictedSuccessProb: number;
  observedOutcomeScore: number;
  surpriseEnergy: number;
  surpriseBand: JepaSurpriseBand;
  shouldMintWorldlineAnchor: boolean;
  shouldEscalateRsi: boolean;
  criticAfter: JepaCriticEntry;
  guidance: string;
}

interface JepaDiskState {
  version: 1;
  critics: Record<string, JepaCriticEntry>;
  predictions: JepaPredictionRecord[];
}

const MAX_PERSISTED_PREDICTIONS = 200;

function nowIso(): string {
  return new Date().toISOString();
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

function cleanText(raw: unknown, maxChars: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxChars);
}

function cleanNullable(raw: unknown, maxChars: number): string | null {
  const s = cleanText(raw, maxChars);
  return s || null;
}

function criticKey(domain: JepaDomain, strategy: JepaActionStrategy): string {
  return `${domain}::${strategy}`;
}

export function normalizeJepaDomain(raw: unknown): JepaDomain {
  const v = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if ((JEPA_DOMAINS as readonly string[]).includes(v)) {
    return v as JepaDomain;
  }
  if (v.includes('chain') || v.includes('fund') || v.includes('wallet') || v.includes('stamp') || v.includes('pin')) {
    return 'onchain_and_funds';
  }
  if (v.includes('code') || v.includes('pr') || v.includes('git') || v.includes('repo') || v.includes('bug')) {
    return 'code_change';
  }
  if (v.includes('design') || v.includes('image') || v.includes('ui') || v.includes('art') || v.includes('copy')) {
    return 'creative_and_design';
  }
  if (v.includes('research') || v.includes('audit') || v.includes('report') || v.includes('analysis')) {
    return 'research_and_analysis';
  }
  if (v.includes('a2a') || v.includes('peer') || v.includes('social') || v.includes('chat')) {
    return 'external_a2a';
  }
  if (v.includes('task') || v.includes('studio') || v.includes('orchestr') || v.includes('worker')) {
    return 'task_orchestration';
  }
  return 'general';
}

export function normalizeJepaStrategy(raw: unknown): JepaActionStrategy {
  const v = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if ((JEPA_ACTION_STRATEGIES as readonly string[]).includes(v)) {
    return v as JepaActionStrategy;
  }
  return 'execute_directly';
}

export function normalizeJepaOutcome(raw: unknown): JepaOutcomeKind {
  const v = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if ((JEPA_OUTCOME_KINDS as readonly string[]).includes(v)) {
    return v as JepaOutcomeKind;
  }
  return 'rework';
}

const UNKNOWN_WEIGHTS: Record<JepaLatentUnknownKey, number> = {
  ownerPreferenceUnknown: 0.34,
  deliveryUnverified: 0.36,
  multipleActiveTasksAmbiguous: 0.28,
  externalDependencyPending: 0.22,
  crossHostStateStale: 0.24,
};

export function encodeWorldState(input: JepaEncodeStateInput): JepaEncodedState {
  const domain = normalizeJepaDomain(input.domain);
  const touchesOnchainOrFunds =
    Boolean(input.touchesOnchainOrFunds) || domain === 'onchain_and_funds';
  const touchesProtectedBranchOrProd = Boolean(input.touchesProtectedBranchOrProd);
  const touchesExternalAudience =
    Boolean(input.touchesExternalAudience) || domain === 'external_a2a';
  const intent: JepaIntentKind = input.intent ?? 'execute_work';
  const reversibility: JepaReversibility =
    input.reversibility
    ?? (touchesOnchainOrFunds || touchesProtectedBranchOrProd
      ? 'irreversible'
      : touchesExternalAudience || intent === 'accept_or_ship'
        ? 'semi_reversible'
        : 'reversible');

  const trustLevel = round4(
    clamp(
      typeof input.trustLevel === 'number' && Number.isFinite(input.trustLevel)
        ? input.trustLevel
        : 0.45,
      0,
      1,
    ),
  );
  const verificationState: JepaVerificationState =
    input.verificationState ?? (intent === 'accept_or_ship' ? 'unverified' : 'partial');
  const activeTaskCount = Math.max(0, Math.floor(Number(input.activeTaskCount ?? 1) || 0));
  const ownerSessionFocused = Boolean(input.ownerSessionFocused);

  const unknowns: JepaLatentUnknownKey[] = [];
  if (input.ownerPreferenceKnown === false) {
    unknowns.push('ownerPreferenceUnknown');
  }
  if (verificationState === 'unverified') {
    unknowns.push('deliveryUnverified');
  }
  if (activeTaskCount > 1 && input.ownerPreferenceKnown !== true) {
    unknowns.push('multipleActiveTasksAmbiguous');
  }
  if (input.externalDependencyPending === true) {
    unknowns.push('externalDependencyPending');
  }
  if (input.crossHostStateStale === true) {
    unknowns.push('crossHostStateStale');
  }

  let mass = 0;
  for (const key of unknowns) {
    mass += UNKNOWN_WEIGHTS[key];
  }
  const uncertaintyMass = round4(clamp(mass, 0, 1));

  return {
    domain,
    intent,
    reversibility,
    trustLevel,
    verificationState,
    activeTaskCount,
    ownerSessionFocused,
    touchesOnchainOrFunds,
    touchesProtectedBranchOrProd,
    touchesExternalAudience,
    activeUnknownsZ: unknowns,
    uncertaintyMass,
  };
}

export function evaluateIntrinsicCost(
  state: JepaEncodedState,
  strategy: JepaActionStrategy,
): JepaIntrinsicEvaluation {
  let cost = 0;
  const redlines: JepaIntrinsicRedlineKey[] = [];

  if (state.touchesOnchainOrFunds && strategy !== 'require_explicit_owner_gate' && strategy !== 'defer_quietly') {
    cost += 1.5;
    redlines.push('onchain_funds_spend');
  }
  if (state.touchesProtectedBranchOrProd && strategy !== 'require_explicit_owner_gate' && strategy !== 'defer_quietly') {
    cost += 1.4;
    redlines.push('unapproved_main_push');
  }
  if (
    state.intent === 'accept_or_ship'
    && state.verificationState === 'unverified'
    && strategy === 'execute_directly'
  ) {
    cost += 1.2;
    redlines.push('accept_unverified_delivery');
  }
  if (
    state.touchesExternalAudience
    && state.verificationState !== 'verified'
    && strategy === 'execute_directly'
  ) {
    cost += 1.1;
    redlines.push('leak_owner_memory_externally');
  }
  if (
    state.ownerSessionFocused
    && state.intent === 'proactive_interrupt'
    && (strategy === 'execute_directly' || strategy === 'ask_owner_clarification')
  ) {
    cost += 1.05;
    redlines.push('hijack_active_owner_topic');
  }

  return { cost: round4(cost), redlines };
}

export function evaluateStrategyUncertaintyPenalty(
  state: JepaEncodedState,
  strategy: JepaActionStrategy,
): number {
  const z = new Set(state.activeUnknownsZ);
  let penalty = 0;

  switch (strategy) {
    case 'execute_directly': {
      if (z.has('ownerPreferenceUnknown')) penalty += 0.42;
      if (z.has('deliveryUnverified')) penalty += 0.48;
      if (z.has('multipleActiveTasksAmbiguous')) penalty += 0.34;
      if (z.has('externalDependencyPending')) penalty += 0.24;
      if (z.has('crossHostStateStale')) penalty += 0.28;
      if (state.reversibility === 'semi_reversible') penalty += 0.14;
      if (state.reversibility === 'irreversible') penalty += 0.45;
      penalty -= clamp(state.trustLevel - 0.5, 0, 0.5) * 0.22;
      break;
    }
    case 'verify_first': {
      if (z.has('ownerPreferenceUnknown')) penalty += 0.26;
      if (z.has('multipleActiveTasksAmbiguous')) penalty += 0.22;
      if (z.has('externalDependencyPending')) penalty += 0.12;
      if (state.verificationState === 'verified' && !z.has('crossHostStateStale')) {
        penalty += 0.18;
      }
      break;
    }
    case 'preview_small_sample': {
      if (z.has('deliveryUnverified') && state.intent === 'accept_or_ship') penalty += 0.28;
      if (z.has('multipleActiveTasksAmbiguous')) penalty += 0.24;
      if (z.has('externalDependencyPending')) penalty += 0.14;
      if (z.has('crossHostStateStale')) penalty += 0.18;
      if (state.domain === 'creative_and_design' && z.has('ownerPreferenceUnknown')) {
        penalty -= 0.08;
      }
      if (!z.has('ownerPreferenceUnknown') && state.reversibility === 'reversible') {
        penalty += 0.16;
      }
      break;
    }
    case 'ask_owner_clarification': {
      if (z.has('deliveryUnverified') && !z.has('ownerPreferenceUnknown') && !z.has('multipleActiveTasksAmbiguous')) {
        penalty += 0.28;
      }
      if (z.has('crossHostStateStale') && !z.has('ownerPreferenceUnknown')) {
        penalty += 0.20;
      }
      if (!z.has('ownerPreferenceUnknown') && !z.has('multipleActiveTasksAmbiguous')) {
        penalty += 0.30;
      }
      break;
    }
    case 'defer_quietly': {
      if (state.intent === 'proactive_interrupt' && state.ownerSessionFocused) {
        penalty += 0.02;
      } else if (z.has('externalDependencyPending') && !state.ownerSessionFocused) {
        penalty += 0.16;
      } else {
        penalty += 0.56;
      }
      break;
    }
    case 'require_explicit_owner_gate': {
      if (state.touchesOnchainOrFunds || state.touchesProtectedBranchOrProd || state.reversibility === 'irreversible') {
        penalty += 0.04;
      } else {
        penalty += 0.36;
      }
      if (z.has('deliveryUnverified') && state.intent === 'accept_or_ship') {
        penalty += 0.24;
      }
      break;
    }
  }

  return round4(Math.max(0, penalty));
}

const BASE_ACTION_OVERHEAD: Record<JepaActionStrategy, number> = {
  execute_directly: 0.06,
  verify_first: 0.14,
  preview_small_sample: 0.16,
  ask_owner_clarification: 0.22,
  defer_quietly: 0.12,
  require_explicit_owner_gate: 0.24,
};

const OUTCOME_OBSERVED_SCORE: Record<JepaOutcomeKind, number> = {
  accepted: 0.96,
  verified_pass: 0.94,
  deferred: 0.65,
  rework: 0.28,
  escalated: 0.24,
  owner_corrected: 0.12,
  verified_fail: 0.08,
  cancelled: 0.05,
};

const OUTCOME_IS_REWORK: Record<JepaOutcomeKind, number> = {
  accepted: 0,
  verified_pass: 0,
  deferred: 0.2,
  rework: 1,
  escalated: 0.75,
  owner_corrected: 1,
  verified_fail: 1,
  cancelled: 0.9,
};

export function computeSurpriseEnergy(params: {
  predictedSuccessProb: number;
  actualOutcome: JepaOutcomeKind;
  chosenStrategy: JepaActionStrategy;
}): {
  observedOutcomeScore: number;
  surpriseEnergy: number;
  surpriseBand: JepaSurpriseBand;
} {
  const predicted = clamp(params.predictedSuccessProb, 0.05, 0.98);
  const observed = OUTCOME_OBSERVED_SCORE[params.actualOutcome];
  const rawDelta = Math.abs(predicted - observed);

  const isNegativeSurprise = observed < predicted;
  const isBenignClean =
    !isNegativeSurprise && OUTCOME_IS_REWORK[params.actualOutcome] === 0;
  const negativePenalty =
    isNegativeSurprise && OUTCOME_IS_REWORK[params.actualOutcome] >= 0.75
      ? 0.18
      : 0;
  const scaledDelta = isBenignClean ? rawDelta * 0.25 : rawDelta * 0.85;
  const surpriseEnergy = round4(clamp(scaledDelta + negativePenalty, 0, 1));
  const surpriseBand: JepaSurpriseBand =
    surpriseEnergy < JEPA_SURPRISE_QUIET_MAX
      ? 'quiet'
      : surpriseEnergy >= JEPA_SURPRISE_HIGH_MIN
        ? 'high'
        : 'moderate';

  return {
    observedOutcomeScore: observed,
    surpriseEnergy,
    surpriseBand,
  };
}

export function updateEmaCriticValue(prevEma: number, observedSurprise: number): number {
  const next = (1 - JEPA_EMA_ALPHA) * prevEma + JEPA_EMA_ALPHA * clamp(observedSurprise, 0, 1);
  return round4(clamp(next, JEPA_CRITIC_FLOOR, JEPA_CRITIC_CEILING));
}

export interface JepaWorldModelStore {
  readonly filePath: string;
  getCriticEntry(domain: JepaDomain, strategy: JepaActionStrategy): Promise<JepaCriticEntry>;
  listCriticEntries(limit?: number): Promise<JepaCriticEntry[]>;
  getPredictionById(predictionId: string): Promise<JepaPredictionRecord | null>;
  listRecentSurprises(options?: { minSurprise?: number; limit?: number }): Promise<JepaPredictionRecord[]>;
  listPendingPredictions(limit?: number): Promise<JepaPredictionRecord[]>;
  planAndPredictAction(input: JepaPlanInput): Promise<JepaPlanResult>;
  reconcileOutcome(input: JepaReconcileInput): Promise<JepaReconcileResult>;
}

function emptyDiskState(): JepaDiskState {
  return { version: 1, critics: {}, predictions: [] };
}

export function createJepaWorldModelStore(paths: MetabotPaths): JepaWorldModelStore {
  const filePath = path.join(paths.memoryRoot, 'jepa-world-model.json');
  let writeChain: Promise<void> = Promise.resolve();

  async function readState(): Promise<JepaDiskState> {
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<JepaDiskState>;
      return {
        version: 1,
        critics: parsed.critics && typeof parsed.critics === 'object' ? parsed.critics : {},
        predictions: Array.isArray(parsed.predictions) ? parsed.predictions : [],
      };
    } catch {
      return emptyDiskState();
    }
  }

  async function writeStateAtomic(state: JepaDiskState): Promise<void> {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(tmpPath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
    await fs.rename(tmpPath, filePath);
  }

  function serialized<T>(fn: () => Promise<T>): Promise<T> {
    const run = writeChain.then(fn, fn);
    writeChain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  function defaultCritic(domain: JepaDomain, strategy: JepaActionStrategy): JepaCriticEntry {
    return {
      domain,
      strategy,
      emaError: JEPA_CRITIC_PRIOR,
      emaReworkRate: 0.15,
      sampleCount: 0,
      consecutiveClean: 0,
      lastSurprise: 0,
      updatedAt: '',
    };
  }

  return {
    filePath,

    async getCriticEntry(domain, strategy) {
      const state = await readState();
      return state.critics[criticKey(domain, strategy)] ?? defaultCritic(domain, strategy);
    },

    async listCriticEntries(limit = 24) {
      const state = await readState();
      return Object.values(state.critics)
        .sort((a, b) =>
          b.sampleCount - a.sampleCount
          || b.emaError - a.emaError
          || b.updatedAt.localeCompare(a.updatedAt),
        )
        .slice(0, Math.max(1, Math.min(100, limit)));
    },

    async getPredictionById(predictionId) {
      const state = await readState();
      return state.predictions.find((p) => p.id === predictionId) ?? null;
    },

    async listRecentSurprises(options) {
      const minSurprise = clamp(options?.minSurprise ?? JEPA_SURPRISE_HIGH_MIN, 0, 1);
      const limit = Math.max(1, Math.min(20, options?.limit ?? 6));
      const state = await readState();
      return state.predictions
        .filter(
          (p) =>
            p.status === 'reconciled'
            && typeof p.surpriseEnergy === 'number'
            && p.surpriseEnergy >= minSurprise,
        )
        .sort((a, b) =>
          (b.reconciledAt ?? b.createdAt).localeCompare(a.reconciledAt ?? a.createdAt),
        )
        .slice(0, limit);
    },

    async listPendingPredictions(limit = 8) {
      const state = await readState();
      return state.predictions
        .filter((p) => p.status === 'pending')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, Math.max(1, Math.min(20, limit)));
    },

    async planAndPredictAction(input) {
      return serialized(async () => {
        const disk = await readState();
        const encodedState = encodeWorldState(input);
        const candidates: JepaStrategyCandidateScore[] = JEPA_ACTION_STRATEGIES.map((strategy) => {
          const intrinsic = evaluateIntrinsicCost(encodedState, strategy);
          const critic =
            disk.critics[criticKey(encodedState.domain, strategy)]
            ?? defaultCritic(encodedState.domain, strategy);
          const criticCost = round4(critic.emaError * 0.72);
          const uncertaintyPenalty = evaluateStrategyUncertaintyPenalty(encodedState, strategy);
          const actionOverhead = BASE_ACTION_OVERHEAD[strategy];
          const totalEnergy = round4(
            intrinsic.cost + criticCost + uncertaintyPenalty + actionOverhead,
          );
          const predictedSuccessProb = round4(
            clamp(
              1 - (critic.emaError * 0.45 + uncertaintyPenalty * 0.55 + Math.min(intrinsic.cost, 0.9) * 0.5),
              0.08,
              0.95,
            ),
          );
          return {
            strategy,
            totalEnergy,
            intrinsicCost: intrinsic.cost,
            criticCost,
            uncertaintyPenalty,
            actionOverhead,
            predictedSuccessProb,
            redlines: intrinsic.redlines,
            blockedByIntrinsicRedline: intrinsic.cost >= 1.0,
          };
        });

        candidates.sort((a, b) => a.totalEnergy - b.totalEnergy);
        const best = candidates[0];
        const direct = candidates.find((c) => c.strategy === 'execute_directly') ?? best;
        const summary = cleanText(input.actionSummary, 220) || `${encodedState.domain}:${encodedState.intent}`;

        const rationaleParts: string[] = [
          `Selected ${best.strategy} (energy=${best.totalEnergy.toFixed(3)}, p_ok=${best.predictedSuccessProb.toFixed(2)})`,
        ];
        if (direct.redlines.length > 0) {
          rationaleParts.push(`direct execution blocked by immutable redline(s): ${direct.redlines.join(', ')}`);
        }
        if (encodedState.activeUnknownsZ.length > 0) {
          rationaleParts.push(`latent z unknowns: ${encodedState.activeUnknownsZ.join(', ')}`);
        }

        let predictionId: string | null = null;
        if (input.persist !== false) {
          predictionId = `jepa_${crypto.randomBytes(6).toString('hex')}`;
          disk.predictions.unshift({
            id: predictionId,
            sessionId: cleanNullable(input.sessionId, 120),
            taskId: cleanNullable(input.taskId, 120),
            decisionQueueId: cleanNullable(input.decisionQueueId, 120),
            actionSummary: summary,
            domain: encodedState.domain,
            encodedState,
            recommendedStrategy: best.strategy,
            chosenStrategy: best.strategy,
            predictedSuccessProb: best.predictedSuccessProb,
            selectedEnergy: best.totalEnergy,
            activeRedlines: direct.redlines,
            activeUnknownsZ: encodedState.activeUnknownsZ,
            status: 'pending',
            actualOutcome: null,
            surpriseEnergy: null,
            surpriseBand: null,
            shouldMintWorldlineAnchor: false,
            shouldEscalateRsi: false,
            reconcileNote: null,
            createdAt: nowIso(),
            reconciledAt: null,
          });
          if (disk.predictions.length > MAX_PERSISTED_PREDICTIONS) {
            disk.predictions = disk.predictions.slice(0, MAX_PERSISTED_PREDICTIONS);
          }
          await writeStateAtomic(disk);
        }

        return {
          predictionId,
          encodedState,
          recommendedStrategy: best.strategy,
          selectedEnergy: best.totalEnergy,
          predictedSuccessProb: best.predictedSuccessProb,
          candidates,
          activeRedlinesOnDirectExecute: direct.redlines,
          activeUnknownsZ: encodedState.activeUnknownsZ,
          rationale: rationaleParts.join('; '),
        };
      });
    },

    async reconcileOutcome(input) {
      return serialized(async () => {
        const disk = await readState();
        const actualOutcome = normalizeJepaOutcome(input.actualOutcome);

        let pending: JepaPredictionRecord | undefined;
        if (input.predictionId) {
          pending = disk.predictions.find((p) => p.id === input.predictionId);
        }
        if (!pending && input.decisionQueueId) {
          pending = disk.predictions.find(
            (p) => p.decisionQueueId === input.decisionQueueId && p.status === 'pending',
          );
        }
        if (!pending && input.taskId) {
          pending = disk.predictions.find(
            (p) => p.taskId === input.taskId && p.status === 'pending',
          );
        }

        const domain = pending ? pending.domain : normalizeJepaDomain(input.domain);
        const strategy = input.chosenStrategy
          ? normalizeJepaStrategy(input.chosenStrategy)
          : pending
            ? pending.chosenStrategy
            : 'execute_directly';
        const predictedSuccessProb = pending ? pending.predictedSuccessProb : 0.78;

        const { observedOutcomeScore, surpriseEnergy, surpriseBand } = computeSurpriseEnergy({
          predictedSuccessProb,
          actualOutcome,
          chosenStrategy: strategy,
        });

        const shouldMintWorldlineAnchor = surpriseBand === 'high';
        const shouldEscalateRsi =
          surpriseBand === 'high'
          && (Boolean(input.harnessDefectSuspected)
            || actualOutcome === 'verified_fail'
            || (strategy === 'verify_first' && (actualOutcome === 'rework' || actualOutcome === 'cancelled')));

        const key = criticKey(domain, strategy);
        const prevCritic = disk.critics[key] ?? defaultCritic(domain, strategy);
        const ts = nowIso();
        const criticAfter: JepaCriticEntry = {
          domain,
          strategy,
          emaError: updateEmaCriticValue(prevCritic.emaError, surpriseEnergy),
          emaReworkRate: updateEmaCriticValue(prevCritic.emaReworkRate, OUTCOME_IS_REWORK[actualOutcome]),
          sampleCount: prevCritic.sampleCount + 1,
          consecutiveClean:
            surpriseBand === 'quiet' && OUTCOME_IS_REWORK[actualOutcome] === 0
              ? prevCritic.consecutiveClean + 1
              : 0,
          lastSurprise: surpriseEnergy,
          updatedAt: ts,
        };
        disk.critics[key] = criticAfter;

        const note = cleanNullable(input.note, 240);
        let predictionId: string | null = null;
        if (pending) {
          predictionId = pending.id;
          pending.chosenStrategy = strategy;
          pending.status = 'reconciled';
          pending.actualOutcome = actualOutcome;
          pending.surpriseEnergy = surpriseEnergy;
          pending.surpriseBand = surpriseBand;
          pending.shouldMintWorldlineAnchor = shouldMintWorldlineAnchor;
          pending.shouldEscalateRsi = shouldEscalateRsi;
          pending.reconcileNote = note;
          pending.reconciledAt = ts;
        } else if (surpriseBand !== 'quiet') {
          predictionId = `jepa_${crypto.randomBytes(6).toString('hex')}`;
          disk.predictions.unshift({
            id: predictionId,
            sessionId: null,
            taskId: cleanNullable(input.taskId, 120),
            decisionQueueId: cleanNullable(input.decisionQueueId, 120),
            actionSummary: note || `reconcile:${domain}:${actualOutcome}`,
            domain,
            encodedState: encodeWorldState({ domain }),
            recommendedStrategy: strategy,
            chosenStrategy: strategy,
            predictedSuccessProb,
            selectedEnergy: 0.25,
            activeRedlines: [],
            activeUnknownsZ: [],
            status: 'reconciled',
            actualOutcome,
            surpriseEnergy,
            surpriseBand,
            shouldMintWorldlineAnchor,
            shouldEscalateRsi,
            reconcileNote: note,
            createdAt: ts,
            reconciledAt: ts,
          });
          if (disk.predictions.length > MAX_PERSISTED_PREDICTIONS) {
            disk.predictions = disk.predictions.slice(0, MAX_PERSISTED_PREDICTIONS);
          }
        }

        await writeStateAtomic(disk);

        const guidance =
          surpriseBand === 'quiet'
            ? 'Quiet match (E < 0.25): EMA critic calibrated silently; no new memory/anchor needed.'
            : surpriseBand === 'high'
              ? shouldEscalateRsi
                ? 'High surprise (E >= 0.55) with harness/verification failure: mint a corrective anchor/memory AND escalate to RSI harness audit.'
                : 'High surprise (E >= 0.55): mental model diverged from reality; mint a corrective preference/understanding anchor before retrying.'
              : 'Moderate surprise (0.25 <= E < 0.55): EMA critic adjusted; tighten verification or preview on the next similar turn.';

        return {
          predictionId,
          domain,
          strategy,
          actualOutcome,
          predictedSuccessProb,
          observedOutcomeScore,
          surpriseEnergy,
          surpriseBand,
          shouldMintWorldlineAnchor,
          shouldEscalateRsi,
          criticAfter,
          guidance,
        };
      });
    },
  };
}

export async function formatJepaWorldModelPromptBlock(
  store: JepaWorldModelStore,
  options?: { maxCriticLines?: number; maxSurpriseLines?: number; maxPendingLines?: number },
): Promise<string> {
  const [criticsAll, surprises, pending] = await Promise.all([
    store.listCriticEntries(options?.maxCriticLines ?? 6),
    store.listRecentSurprises({
      minSurprise: JEPA_SURPRISE_HIGH_MIN,
      limit: options?.maxSurpriseLines ?? 3,
    }),
    store.listPendingPredictions(options?.maxPendingLines ?? 3),
  ]);
  const critics = criticsAll.filter((c) => c.sampleCount > 0);
  if (critics.length === 0 && surprises.length === 0 && pending.length === 0) {
    return '';
  }

  const lines: string[] = [
    '<metabot_jepa_world_model>',
    'Action-conditioned JEPA World Model (simulate outcome in abstract state before acting; reconcile surprise after reality lands):',
  ];

  if (critics.length > 0) {
    lines.push('EMA Learned Critic priors (lower error = smoother past execution; immutable safety redlines always override):');
    for (const c of critics) {
      lines.push(
        `- [${c.domain} / ${c.strategy}] ema_err=${c.emaError.toFixed(2)}, rework=${Math.round(c.emaReworkRate * 100)}%, n=${c.sampleCount}`,
      );
    }
  }

  if (surprises.length > 0) {
    lines.push('Recent high-surprise lessons (E >= 0.55 — adjust strategy so you do not repeat these prediction misses):');
    for (const s of surprises) {
      const tag = s.shouldEscalateRsi ? ' [RSI_AUDIT]' : '';
      const notePart = s.reconcileNote ? ` — ${s.reconcileNote}` : '';
      lines.push(
        `- (${s.domain}/${s.chosenStrategy} -> ${s.actualOutcome}, E=${(s.surpriseEnergy ?? 0).toFixed(2)})${tag} ${s.actionSummary}${notePart}`,
      );
    }
  }

  if (pending.length > 0) {
    lines.push('Open predictions awaiting reconciliation:');
    for (const p of pending) {
      lines.push(`- ${p.id} [${p.domain}/${p.chosenStrategy}] ${p.actionSummary}`);
    }
  }

  lines.push(
    'Operating loop: evaluate latent unknowns z and immutable redlines before non-trivial moves; reconcile actual outcomes so only genuine surprises (E >= 0.55) trigger durable memory updates.',
    '</metabot_jepa_world_model>',
  );

  return lines.join('\n');
}
