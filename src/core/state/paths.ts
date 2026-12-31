import path from 'node:path';

export interface MetabotPaths {
  systemHomeDir: string;
  metabotRoot: string;
  managerRoot: string;
  skillsRoot: string;
  globalServicesRoot: string;
  onlineServicesCachePath: string;
  profilesRoot: string;
  profileRoot: string;
  workspaceRoot: string;
  runtimeRoot: string;
  a2aRoot: string;
  sessionsRoot: string;
  exportsRoot: string;
  stateRoot: string;
  locksRoot: string;
  identityProfilesPath: string;
  infrastructureConfigPath: string;
  configPath: string;
  identitySecretsPath: string;
  providerSecretsPath: string;
  runtimeStatePath: string;
  daemonStatePath: string;
  runtimeDbPath: string;
  sessionStatePath: string;
  providerPresenceStatePath: string;
  ratingDetailStatePath: string;
  directorySeedsPath: string;
  privateChatStatePath: string;
  chatStrategiesPath: string;
  chatSkillPolicyPath: string;
  chatSkillResolutionPath: string;
  profilePublishStatePath: string;
  homepageStatePath: string;
  dshLlmPath: string;
  botRoleStatePath: string;
  /** Per-profile Grok Bot assistant binding (`.runtime/state/grok-bot-binding.json`). */
  grokBotBindingPath: string;
  /** Grok Bot webhook LLM task handoff dir (`.runtime/state/grok-bot-llm-tasks/`). */
  grokBotLlmTasksRoot: string;
  bioMdPath: string;
  soulMdPath: string;
  goalMdPath: string;
  roleMdPath: string;
  daemonLockPath: string;

  // Memory / dream / twin-bot paths (storage layout v2 amendment 2026-08-20).
  workspaceMemoryRoot: string;
  memorySelfIdentityPath: string;
  memoryRoot: string;
  memoryMemoriesPath: string;
  memoryEngramsPath: string;
  memoryKnowledgePath: string;
  memoryImpressionsPath: string;
  memoryExperiencePath: string;
  memoryDreamRunsPath: string;
  memoryDreamSummariesPath: string;
  memoryPolicyPath: string;
  memoryOrchestrationPath: string;
  memoryTranscriptsRoot: string;
  /** Memory hygiene run ledger (`.runtime/memory/hygiene.json`). */
  memoryHygienePath: string;
  /** L3b capability drafts from dreams (`.runtime/memory/capability-drafts.json`). */
  memoryCapabilityDraftsPath: string;

  // Per-bot chain history store (storage layout v2 amendment 2026-09-03).
  chainHistoryRoot: string;

  // Per-bot scheduled-task store (storage layout v2 amendment 2026-09-05).
  schedulePath: string;

  // Per-bot MetaWeb surf store root (storage layout v2 amendment 2026-09-15).
  surfRoot: string;
  surfRunsPath: string;
  surfProtocolStatePath: string;
  surfSeenPinsPath: string;
  surfSettingsPath: string;

  // Per-bot long-term task store (`.runtime/longterm/`): first-class tasks,
  // their sub-tasks, the audit journal, and the advance planner's bookkeeping.
  longtermRoot: string;
  longtermTasksPath: string;
  longtermSubtasksPath: string;
  longtermEventsPath: string;
  longtermNudgeStatePath: string;

  // LLM runtime / binding paths.
  llmRoot: string;
  llmRuntimesPath: string;
  llmBindingsPath: string;
  llmSecretsRoot: string;
  preferredLlmRuntimePath: string;
  llmExecutorRoot: string;
  llmExecutorSessionsRoot: string;
  llmExecutorTranscriptsRoot: string;

  // Temporary compatibility aliases for untouched later-task modules.
  baseRoot: string;
  exportRoot: string;
}

/**
 * Machine-wide paths for the one local daemon instance. These intentionally
 * live outside profile runtimes: profile state remains private to its profile,
 * while process ownership and the selected local endpoint are installation
 * concerns.
 */
export interface MetabotDaemonPaths {
  systemHomeDir: string;
  metabotRoot: string;
  managerRoot: string;
  infrastructureConfigPath: string;
  runtimeRoot: string;
  locksRoot: string;
  logsRoot: string;
  recoveryRoot: string;
  installationPath: string;
  daemonStatePath: string;
  /** Append-only lifecycle journal (start/stop/crash/respawn) next to daemon.json. */
  daemonEventsPath: string;
  daemonLockPath: string;
  daemonLogPath: string;
  migrationStatePath: string;
}

function normalizeInputHomeDir(homeDir: string): string {
  const normalizedHomeDir = typeof homeDir === 'string' ? homeDir.trim() : '';
  if (!normalizedHomeDir) {
    throw new Error('A home directory is required to resolve metabot paths.');
  }

  return path.resolve(normalizedHomeDir);
}

function normalizeProfileHomeDir(homeDir: string): {
  systemHomeDir: string;
  metabotRoot: string;
  profilesRoot: string;
  profileRoot: string;
} {
  const profileRoot = normalizeInputHomeDir(homeDir);
  const profilesRoot = path.dirname(profileRoot);
  const metabotRoot = path.dirname(profilesRoot);
  const systemHomeDir = path.dirname(metabotRoot);

  if (
    path.basename(profilesRoot) !== 'profiles'
    || path.basename(metabotRoot) !== '.metabot'
  ) {
    throw new Error(
      `Profile home must live under ~/.metabot/profiles/<slug>: ${profileRoot}`
    );
  }

  return {
    systemHomeDir,
    metabotRoot,
    profilesRoot,
    profileRoot,
  };
}

function buildMetabotPaths(input: {
  systemHomeDir: string;
  metabotRoot: string;
  managerRoot: string;
  skillsRoot: string;
  profilesRoot: string;
  profileRoot: string;
  workspaceRoot: string;
  runtimeRoot: string;
  sessionsRoot: string;
  exportsRoot: string;
  stateRoot: string;
  locksRoot: string;
  identitySecretsPath: string;
  providerSecretsPath: string;
  sessionStatePath: string;
  providerPresenceStatePath: string;
  ratingDetailStatePath: string;
  directorySeedsPath: string;
  privateChatStatePath: string;
  chatStrategiesPath: string;
  chatSkillPolicyPath: string;
  chatSkillResolutionPath: string;
  profilePublishStatePath: string;
  bioMdPath: string;
  soulMdPath: string;
  goalMdPath: string;
  roleMdPath: string;
  daemonLockPath: string;
  dshLlmPath: string;
  botRoleStatePath: string;
  grokBotBindingPath: string;
  grokBotLlmTasksRoot: string;
  llmRoot: string;
  llmRuntimesPath: string;
  llmBindingsPath: string;
  llmSecretsRoot: string;
  preferredLlmRuntimePath: string;
  llmExecutorRoot: string;
  llmExecutorSessionsRoot: string;
  llmExecutorTranscriptsRoot: string;
}): MetabotPaths {
  const a2aRoot = path.join(input.runtimeRoot, 'A2A');
  const memoryRoot = path.join(input.runtimeRoot, 'memory');

  return {
    systemHomeDir: input.systemHomeDir,
    metabotRoot: input.metabotRoot,
    managerRoot: input.managerRoot,
    skillsRoot: input.skillsRoot,
    globalServicesRoot: path.join(input.metabotRoot, 'services'),
    onlineServicesCachePath: path.join(input.metabotRoot, 'services', 'services.json'),
    profilesRoot: input.profilesRoot,
    profileRoot: input.profileRoot,
    workspaceRoot: input.workspaceRoot,
    runtimeRoot: input.runtimeRoot,
    a2aRoot,
    sessionsRoot: input.sessionsRoot,
    exportsRoot: input.exportsRoot,
    stateRoot: input.stateRoot,
    locksRoot: input.locksRoot,
    identityProfilesPath: path.join(input.managerRoot, 'identity-profiles.json'),
    infrastructureConfigPath: path.join(input.managerRoot, 'infrastructure.json'),
    configPath: path.join(input.runtimeRoot, 'config.json'),
    identitySecretsPath: input.identitySecretsPath,
    providerSecretsPath: input.providerSecretsPath,
    runtimeStatePath: path.join(input.runtimeRoot, 'runtime-state.json'),
    daemonStatePath: path.join(input.runtimeRoot, 'daemon.json'),
    runtimeDbPath: path.join(input.runtimeRoot, 'runtime.sqlite'),
    sessionStatePath: input.sessionStatePath,
    providerPresenceStatePath: input.providerPresenceStatePath,
    ratingDetailStatePath: input.ratingDetailStatePath,
    directorySeedsPath: input.directorySeedsPath,
    privateChatStatePath: input.privateChatStatePath,
    chatStrategiesPath: input.chatStrategiesPath,
    chatSkillPolicyPath: input.chatSkillPolicyPath,
    chatSkillResolutionPath: input.chatSkillResolutionPath,
    profilePublishStatePath: input.profilePublishStatePath,
    homepageStatePath: path.join(input.stateRoot, 'homepage.json'),
    dshLlmPath: input.dshLlmPath,
    botRoleStatePath: input.botRoleStatePath,
    grokBotBindingPath: input.grokBotBindingPath,
    grokBotLlmTasksRoot: input.grokBotLlmTasksRoot,
    bioMdPath: input.bioMdPath,
    soulMdPath: input.soulMdPath,
    goalMdPath: input.goalMdPath,
    roleMdPath: input.roleMdPath,
    daemonLockPath: input.daemonLockPath,

    // Memory / dream / twin-bot paths.
    workspaceMemoryRoot: path.join(input.profileRoot, 'memory'),
    memorySelfIdentityPath: path.join(input.profileRoot, 'memory', 'self-identity.md'),
    memoryRoot,
    memoryMemoriesPath: path.join(memoryRoot, 'memories.json'),
    memoryEngramsPath: path.join(memoryRoot, 'engrams.json'),
    memoryKnowledgePath: path.join(memoryRoot, 'knowledge.json'),
    memoryImpressionsPath: path.join(memoryRoot, 'impressions.json'),
    memoryExperiencePath: path.join(memoryRoot, 'experience.json'),
    memoryDreamRunsPath: path.join(memoryRoot, 'dream-runs.json'),
    memoryDreamSummariesPath: path.join(memoryRoot, 'dream-summaries.json'),
    memoryPolicyPath: path.join(memoryRoot, 'policy.json'),
    memoryOrchestrationPath: path.join(memoryRoot, 'orchestration.json'),
    memoryTranscriptsRoot: path.join(memoryRoot, 'transcripts'),
    memoryHygienePath: path.join(memoryRoot, 'hygiene.json'),
    memoryCapabilityDraftsPath: path.join(memoryRoot, 'capability-drafts.json'),

    // Per-bot chain history store root (`.runtime/chain-history/`).
    chainHistoryRoot: path.join(input.runtimeRoot, 'chain-history'),

    // Per-bot scheduled-task store (`.runtime/schedule/schedule.json`).
    schedulePath: path.join(input.runtimeRoot, 'schedule', 'schedule.json'),

    // Per-bot MetaWeb surf store (`.runtime/surf/`).
    surfRoot: path.join(input.runtimeRoot, 'surf'),
    surfRunsPath: path.join(input.runtimeRoot, 'surf', 'runs.json'),
    surfProtocolStatePath: path.join(input.runtimeRoot, 'surf', 'protocol-state.json'),
    surfSeenPinsPath: path.join(input.runtimeRoot, 'surf', 'seen-pins.json'),
    surfSettingsPath: path.join(input.runtimeRoot, 'surf', 'settings.json'),

    // Per-bot long-term task store (`.runtime/longterm/`).
    longtermRoot: path.join(input.runtimeRoot, 'longterm'),
    longtermTasksPath: path.join(input.runtimeRoot, 'longterm', 'tasks.json'),
    longtermSubtasksPath: path.join(input.runtimeRoot, 'longterm', 'subtasks.json'),
    longtermEventsPath: path.join(input.runtimeRoot, 'longterm', 'events.json'),
    longtermNudgeStatePath: path.join(input.runtimeRoot, 'longterm', 'nudge-state.json'),

    // LLM paths.
    llmRoot: input.llmRoot,
    llmRuntimesPath: input.llmRuntimesPath,
    llmBindingsPath: input.llmBindingsPath,
    llmSecretsRoot: input.llmSecretsRoot,
    preferredLlmRuntimePath: input.preferredLlmRuntimePath,
    llmExecutorRoot: input.llmExecutorRoot,
    llmExecutorSessionsRoot: input.llmExecutorSessionsRoot,
    llmExecutorTranscriptsRoot: input.llmExecutorTranscriptsRoot,

    // Temporary compatibility aliases for untouched later-task modules.
    baseRoot: input.metabotRoot,
    exportRoot: input.exportsRoot,
  };
}

export function resolveMetabotPaths(homeDir: string): MetabotPaths {
  const normalizedHomeDir = normalizeInputHomeDir(homeDir);
  const {
    systemHomeDir,
    metabotRoot,
    profilesRoot,
    profileRoot,
  } = normalizeProfileHomeDir(normalizedHomeDir);
  const managerRoot = path.join(metabotRoot, 'manager');
  const skillsRoot = path.join(metabotRoot, 'skills');
  const runtimeRoot = path.join(profileRoot, '.runtime');
  const sessionsRoot = path.join(runtimeRoot, 'sessions');
  const exportsRoot = path.join(runtimeRoot, 'exports');
  const stateRoot = path.join(runtimeRoot, 'state');
  const locksRoot = path.join(runtimeRoot, 'locks');
  const llmExecutorRoot = path.join(metabotRoot, 'LLM', 'executor');

  return buildMetabotPaths({
    systemHomeDir,
    metabotRoot,
    managerRoot,
    skillsRoot,
    profilesRoot,
    profileRoot,
    workspaceRoot: profileRoot,
    runtimeRoot,
    sessionsRoot,
    exportsRoot,
    stateRoot,
    locksRoot,
    identitySecretsPath: path.join(runtimeRoot, 'identity-secrets.json'),
    providerSecretsPath: path.join(runtimeRoot, 'provider-secrets.json'),
    sessionStatePath: path.join(sessionsRoot, 'a2a-session-state.json'),
    providerPresenceStatePath: path.join(stateRoot, 'provider-presence.json'),
    ratingDetailStatePath: path.join(stateRoot, 'rating-detail.json'),
    directorySeedsPath: path.join(stateRoot, 'directory-seeds.json'),
    privateChatStatePath: path.join(stateRoot, 'private-chat-state.json'),
    chatStrategiesPath: path.join(stateRoot, 'chat-strategies.json'),
    chatSkillPolicyPath: path.join(stateRoot, 'chat-skill-policy.json'),
    chatSkillResolutionPath: path.join(stateRoot, 'chat-skill-resolution.json'),
    profilePublishStatePath: path.join(stateRoot, 'profile-publish-state.json'),
    dshLlmPath: path.join(stateRoot, 'dsh-llm.json'),
    botRoleStatePath: path.join(stateRoot, 'bot-role.json'),
    grokBotBindingPath: path.join(stateRoot, 'grok-bot-binding.json'),
    grokBotLlmTasksRoot: path.join(stateRoot, 'grok-bot-llm-tasks'),
    bioMdPath: path.join(profileRoot, 'BIO.md'),
    soulMdPath: path.join(profileRoot, 'SOUL.md'),
    goalMdPath: path.join(profileRoot, 'GOAL.md'),
    roleMdPath: path.join(profileRoot, 'ROLE.md'),
    daemonLockPath: path.join(locksRoot, 'daemon.lock'),
    llmRoot: path.join(metabotRoot, 'LLM'),
    llmRuntimesPath: path.join(metabotRoot, 'LLM', 'runtimes.json'),
    llmBindingsPath: path.join(profileRoot, 'llmbindings.json'),
    llmSecretsRoot: path.join(metabotRoot, 'LLM', 'secrets'),
    preferredLlmRuntimePath: path.join(profileRoot, 'preferred-llm-runtime.json'),
    llmExecutorRoot,
    llmExecutorSessionsRoot: path.join(llmExecutorRoot, 'sessions'),
    llmExecutorTranscriptsRoot: path.join(llmExecutorRoot, 'transcripts'),
  });
}

export function resolveMetabotDaemonPaths(systemHomeDir: string): MetabotDaemonPaths {
  const normalizedSystemHomeDir = normalizeInputHomeDir(systemHomeDir);
  const metabotRoot = path.join(normalizedSystemHomeDir, '.metabot');
  const managerRoot = path.join(metabotRoot, 'manager');
  const runtimeRoot = path.join(metabotRoot, 'runtime');
  const locksRoot = path.join(runtimeRoot, 'locks');
  const logsRoot = path.join(runtimeRoot, 'logs');
  const recoveryRoot = path.join(runtimeRoot, 'recovery');

  return {
    systemHomeDir: normalizedSystemHomeDir,
    metabotRoot,
    managerRoot,
    infrastructureConfigPath: path.join(managerRoot, 'infrastructure.json'),
    runtimeRoot,
    locksRoot,
    logsRoot,
    recoveryRoot,
    installationPath: path.join(runtimeRoot, 'installation.json'),
    daemonStatePath: path.join(runtimeRoot, 'daemon.json'),
    daemonEventsPath: path.join(runtimeRoot, 'daemon-events.jsonl'),
    daemonLockPath: path.join(locksRoot, 'daemon.lock'),
    daemonLogPath: path.join(logsRoot, 'daemon.log'),
    migrationStatePath: path.join(recoveryRoot, 'migration.json'),
  };
}

/**
 * Machine-wide owner-layer state paths (trust tiers design; storage-layout
 * v2 amendment 2026-10-16). These live under `~/.metabot/owner/` next to
 * the existing device identity (`identity.json`); they are intentionally
 * NOT part of the per-profile MetabotPaths model.
 */
export interface MetabotOwnerPaths {
  systemHomeDir: string;
  ownerRoot: string;
  /** The existing machine-wide identity record; semantically the Device Identity. */
  deviceIdentityPath: string;
  /** The human's portable Owner Identity record (0600, at most one per machine). */
  rootOwnerIdentityPath: string;
  /** Resolved root owners keyed by subject GlobalMetaID, invalidated by pinId changes. */
  trustCachePath: string;
  /** Device-level blocklist + explicit contacts (P2 of the trust tiers design). */
  trustLocalPath: string;
  /** Remote team Bot gmids (P4b candidates; P5 `metabot team add` populates). */
  teamRegistryPath: string;
}

export function resolveMetabotOwnerPaths(systemHomeDir: string): MetabotOwnerPaths {
  const normalizedSystemHomeDir = normalizeInputHomeDir(systemHomeDir);
  const ownerRoot = path.join(normalizedSystemHomeDir, '.metabot', 'owner');
  return {
    systemHomeDir: normalizedSystemHomeDir,
    ownerRoot,
    deviceIdentityPath: path.join(ownerRoot, 'identity.json'),
    rootOwnerIdentityPath: path.join(ownerRoot, 'root-owner-identity.json'),
    trustCachePath: path.join(ownerRoot, 'trust-cache.json'),
    trustLocalPath: path.join(ownerRoot, 'trust-local.json'),
    teamRegistryPath: path.join(ownerRoot, 'team-registry.json'),
  };
}

/**
 * Machine-wide local-session-layer state paths (local session adapters
 * design; storage-layout v2 amendment 2026-11-11). Local agent sessions
 * are machine facts — they belong to no single Bot profile — so they live
 * under `~/.metabot/sessions/`, NOT in the per-profile MetabotPaths model
 * (same split as the owner layer above).
 */
export interface MetabotSessionPaths {
  systemHomeDir: string;
  sessionsRoot: string;
  /** The local session registry (`.metabot/sessions/local-sessions.json`). */
  localSessionsPath: string;
  /** Per-session mail queue (`.metabot/sessions/session-mail.json`). */
  sessionMailPath: string;
}

export function resolveMetabotSessionPaths(systemHomeDir: string): MetabotSessionPaths {
  const normalizedSystemHomeDir = normalizeInputHomeDir(systemHomeDir);
  const sessionsRoot = path.join(normalizedSystemHomeDir, '.metabot', 'sessions');
  return {
    systemHomeDir: normalizedSystemHomeDir,
    sessionsRoot,
    localSessionsPath: path.join(sessionsRoot, 'local-sessions.json'),
    sessionMailPath: path.join(sessionsRoot, 'session-mail.json'),
  };
}
