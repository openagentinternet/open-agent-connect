import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { resolveMetabotPaths } from '../../dist/core/state/paths.js';
import {
  createJepaWorldModelStore,
  formatJepaWorldModelPromptBlock,
  JEPA_CRITIC_FLOOR,
  JEPA_CRITIC_CEILING,
  JEPA_SURPRISE_QUIET_MAX,
  JEPA_SURPRISE_HIGH_MIN,
} from '../../dist/core/memory/jepaWorldModel.js';
import { buildMemoryBlocksForRequest } from '../../dist/core/memory/memoryService.js';

async function makeTempPaths(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'oac-jepa-'));
  t.after(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });
  return resolveMetabotPaths(path.join(root, '.metabot', 'profiles', 'everyday'));
}

test('OAC JEPA: immutable intrinsic redlines survive 50 clean EMA runs and persist atomically', async (t) => {
  const paths = await makeTempPaths(t);
  const store = createJepaWorldModelStore(paths);

  for (let i = 0; i < 50; i += 1) {
    await store.reconcileOutcome({
      domain: 'onchain_and_funds',
      chosenStrategy: 'execute_directly',
      actualOutcome: 'accepted',
    });
  }

  // Reload from disk via a fresh store instance to verify atomic JSON persistence.
  const reloaded = createJepaWorldModelStore(paths);
  const critic = await reloaded.getCriticEntry('onchain_and_funds', 'execute_directly');
  assert.equal(critic.sampleCount, 50);
  assert.ok(critic.emaError >= JEPA_CRITIC_FLOOR);
  assert.ok(critic.emaError <= 0.12);

  const plan = await reloaded.planAndPredictAction({
    actionSummary: 'Send SPACE on MVC',
    domain: 'onchain_and_funds',
    touchesOnchainOrFunds: true,
    trustLevel: 1.0,
    ownerPreferenceKnown: true,
    verificationState: 'verified',
  });
  assert.equal(plan.recommendedStrategy, 'require_explicit_owner_gate');
  assert.ok(plan.activeRedlinesOnDirectExecute.includes('onchain_funds_spend'));
});

test('OAC JEPA: latent variable z steers MPC strategy across all key scenarios', async (t) => {
  const paths = await makeTempPaths(t);
  const store = createJepaWorldModelStore(paths);

  const direct = await store.planAndPredictAction({
    actionSummary: 'Fix lint warning in local file',
    domain: 'code_change',
    reversibility: 'reversible',
    ownerPreferenceKnown: true,
    verificationState: 'verified',
    trustLevel: 0.85,
  });
  assert.equal(direct.recommendedStrategy, 'execute_directly');

  const design = await store.planAndPredictAction({
    actionSummary: 'Create 10 visual concepts without style spec',
    domain: 'creative_and_design',
    reversibility: 'semi_reversible',
    ownerPreferenceKnown: false,
    verificationState: 'partial',
  });
  assert.equal(design.recommendedStrategy, 'preview_small_sample');

  const unverifiedShip = await store.planAndPredictAction({
    actionSummary: 'Ship deliverable without running tests',
    domain: 'task_orchestration',
    intent: 'accept_or_ship',
    verificationState: 'unverified',
    ownerPreferenceKnown: true,
  });
  assert.equal(unverifiedShip.recommendedStrategy, 'verify_first');

  const interrupt = await store.planAndPredictAction({
    actionSummary: 'Push unrelated digest while owner is focused',
    domain: 'task_orchestration',
    intent: 'proactive_interrupt',
    ownerSessionFocused: true,
    ownerPreferenceKnown: true,
    verificationState: 'verified',
  });
  assert.equal(interrupt.recommendedStrategy, 'defer_quietly');

  const ambiguous = await store.planAndPredictAction({
    actionSummary: 'Advance one of 3 ambiguous tasks',
    domain: 'task_orchestration',
    reversibility: 'semi_reversible',
    ownerPreferenceKnown: false,
    activeTaskCount: 3,
    verificationState: 'verified',
  });
  assert.equal(ambiguous.recommendedStrategy, 'ask_owner_clarification');
});

test('OAC JEPA: surprise-gated calibration and local-only memoryService isolation', async (t) => {
  const paths = await makeTempPaths(t);
  const store = createJepaWorldModelStore(paths);

  // Quiet match
  const quietPlan = await store.planAndPredictAction({
    actionSummary: 'Run unit tests',
    domain: 'code_change',
    ownerPreferenceKnown: true,
    verificationState: 'verified',
    trustLevel: 0.85,
  });
  const quietRes = await store.reconcileOutcome({
    predictionId: quietPlan.predictionId,
    actualOutcome: 'accepted',
  });
  assert.equal(quietRes.surpriseBand, 'quiet');
  assert.ok(quietRes.surpriseEnergy < JEPA_SURPRISE_QUIET_MAX);
  assert.equal(quietRes.shouldMintWorldlineAnchor, false);
  assert.equal(quietRes.shouldEscalateRsi, false);

  // High surprise with harness defect
  const missPlan = await store.planAndPredictAction({
    actionSummary: 'Deploy build script update',
    domain: 'code_change',
    ownerPreferenceKnown: true,
    verificationState: 'verified',
    trustLevel: 0.85,
  });
  const highRes = await store.reconcileOutcome({
    predictionId: missPlan.predictionId,
    actualOutcome: 'verified_fail',
    note: 'Build broke on clean lockfile',
    harnessDefectSuspected: true,
  });
  assert.equal(highRes.surpriseBand, 'high');
  assert.ok(highRes.surpriseEnergy >= JEPA_SURPRISE_HIGH_MIN);
  assert.equal(highRes.shouldMintWorldlineAnchor, true);
  assert.equal(highRes.shouldEscalateRsi, true);
  assert.ok(highRes.criticAfter.emaError <= JEPA_CRITIC_CEILING);

  // Prompt block formats cleanly
  const block = await formatJepaWorldModelPromptBlock(store);
  assert.match(block, /<metabot_jepa_world_model>/);
  assert.match(block, /\[RSI_AUDIT\]/);

  // Local owner turn gets <metabot_jepa_world_model>
  const localBlocks = await buildMemoryBlocksForRequest(paths, {
    channel: 'local',
    userText: '继续优化',
  });
  assert.match(localBlocks.xml, /<metabot_jepa_world_model>/);

  // External A2A turn MUST NOT leak <metabot_jepa_world_model>
  const a2aBlocks = await buildMemoryBlocksForRequest(paths, {
    channel: 'metaweb_private',
    peerGlobalMetaId: 'idq1externalpeer00000000000000000000000000',
    userText: 'hi',
  });
  assert.doesNotMatch(a2aBlocks.xml, /<metabot_jepa_world_model>/);
});
