import { promises as fs, watch as watchFileSystem } from 'node:fs';
import type { Dirent, FSWatcher } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { browserFailure, browserSuccess } from '@openagentinternet/agent-browser-host-contract';
import type { BrowserRuntimeSnapshot, BrowserTrustedActionInput } from '@openagentinternet/agent-browser-host-contract';
import {
  commandAwaitingConfirmation,
  commandFailed,
  commandManualActionRequired,
  commandSuccess,
  commandWaiting,
  type MetabotCommandResult,
} from '../core/contracts/commandResult';
import { createFileSecretStore } from '../core/secrets/fileSecretStore';
import {
  listIdentityProfiles,
  upsertIdentityProfile,
} from '../core/identity/identityProfiles';
import type { IdentityProfileRecord } from '../core/identity/identityProfiles';
import { validateGlobalMetaId } from '../core/identity/deriveIdentity';
import {
  ensureProfileWorkspace,
  resolveIdentityCreateProfileHome,
} from '../core/identity/profileWorkspace';
import { resolveProfileNameConflict, resolveProfileNameMatch } from '../core/identity/profileNameResolution';
import {
  createRuntimeStateStore,
  type RuntimeDaemonRecord,
  type RuntimeIdentityRecord,
  type RuntimeState,
} from '../core/state/runtimeStateStore';
import { resolveMetabotPaths, type MetabotPaths } from '../core/state/paths';
import { createLlmRuntimeStore, type LlmRuntimeStore } from '../core/llm/llmRuntimeStore';
import { createLlmBindingStore, type LlmBindingStore } from '../core/llm/llmBindingStore';
import { discoverLlmRuntimes, testLlmRuntimeReadiness } from '../core/llm/llmRuntimeDiscovery';
import { isRuntimePlatformId } from '../core/platform/platformRegistry';
import {
  isLlmProvider,
  normalizeLlmBinding,
} from '../core/llm/llmTypes';
import type {
  LlmBinding,
  LlmBindingRole,
  LlmBindingsState,
  LlmProvider,
  LlmRuntime,
  LlmRuntimesState,
} from '../core/llm/llmTypes';
import type { LlmExecutor, LlmExecutionRequest } from '../core/llm/executor';
import {
  MAX_LOCAL_BOT_PROFILES,
  buildMetabotProfileDraftFromIdentity,
  buildMetabotInfoPublishTargets,
  createMetabotProfileFromIdentity,
  deleteMetabotProfile,
  getMetabotProfile,
  getMetabotMnemonicBackup,
  getMetabotWalletInfo,
  listMetabotProfiles,
  selectBestRuntimeForProvider,
  selectDefaultMetabotProviders,
  selectRuntimeForProvider,
  recordMetabotInfoPublishResults,
  syncMetabotInfoToChain,
  updateMetabotProfile,
  validateAvatarDataUrl,
} from '../core/bot/metabotProfileManager';
import {
  normalizeMetabotHomepage,
  sameMetabotHomepage,
} from '../core/bot/metabotHomepage';
import type {
  CreateMetabotInput,
  MetabotInfoPublishTarget,
  MetabotProfileFull,
  UpdateMetabotInfoInput,
} from '../core/bot/metabotProfileManager';
import { normalizeOptionalDshLlmId, normalizeOptionalDshLlmReasoningEffort, readDshLlmBinding } from '../core/bot/dshLlm';
import { isGrokBotBound, readGrokBotBinding } from '../core/host/grokBotBinding';
import { mergeBotRoleInfo, normalizeBotType, normalizeOptionalGlobalMetaId, readBotRoleInfo, writeBotRoleInfo } from '../core/bot/botRole';
import { applyTwinInvariant, resolveCurrentTwinSlug, resolveTwinHomeDir } from '../core/bot/twinRole';
import { createSurfDaemonHandlers } from './surfHandlers';
import { createDreamDaemonHandlers } from './dreamHandlers';
import { createMemoryDaemonHandlers } from './memoryHandlers';
import { createKbDaemonHandlers } from './kbHandlers';
import type { MetabotDaemonHttpHandlers, ServiceRefundSyncResponse } from './routes/types';
import {
  buildPublishedService,
  normalizePublishedServiceCurrency,
  resolvePublishedServiceSettlement,
  type PublishedServiceDraft,
  type PublishedServiceRecord,
} from '../core/services/publishService';
import { publishServiceToChain, uploadServiceIconDataUrl } from '../core/services/servicePublishChain';
import {
  buildMyServiceModifyChainWrite,
  buildMyServiceModifyRecord,
  buildMyServiceOrderDetails,
  buildMyServicePayload,
  buildMyServiceRevokeChainWrite,
  buildMyServiceRevokeRecord,
  buildMyServiceSummaries,
  resolveMyServicePaymentAddress,
  validateMyServiceMutation,
  type MyServicesProfileInput,
} from '../core/services/myServices';
import { createPlatformSkillCatalog } from '../core/services/platformSkillCatalog';
import { validateServicePublishProviderSkills } from '../core/services/servicePublishValidation';
import {
  buildSkillServiceOrderPayload,
  getPrimaryProviderSkill,
  normalizeProviderSkillList,
  selectProviderSkillSource,
} from '../core/services/skillServiceProtocol';
import {
  normalizeAllowChatSkills,
  readChatSkillResolution,
  validateAllowChatSkills,
} from '../core/services/chatSkillPolicy';
import {
  bindHostPersonaProjection,
  HostPersonaProjectionError,
  unbindHostPersonaProjection,
} from '../core/host/hostPersonaProjection';
import {
  createProviderServiceRunner,
  resolveProviderOrderExecutionTimeoutMs,
} from '../core/a2a/provider/providerServiceRunner';
import { removeProviderRunWorkspace } from '../core/a2a/provider/providerWorkspaceCleanup';
import { buildProviderConsoleSnapshot, type ProviderConsoleTraceRecord } from '../core/provider/providerConsole';
import {
  buildProviderSellerOrderInspection,
  buildSellerReceivedRefundItems,
  findSellerOrderBySelector,
  type SellerReceivedRefundItem,
} from '../core/provider/providerOperations';
import {
  createSellerOrderRecord,
  upsertSellerOrderRecord,
  type SellerOrderRecord,
  type SellerOrderState,
} from '../core/orders/sellerOrderState';
import {
  DEFAULT_REFUND_REQUEST_RETRY_DELAY_MS,
  SERVICE_ORDER_DELIVERY_TIMEOUT_MS,
  SERVICE_ORDER_FREE_REFUND_SKIPPED_REASON,
  SERVICE_ORDER_RATING_TIMEOUT_MS,
  SERVICE_ORDER_SELF_REFUND_SKIPPED_REASON,
  computeServiceOrderDeadlines,
  getServiceOrderDeadlineTimeout,
  isSelfDirectedPair,
  resolveServiceOrderDeadlines,
} from '../core/orders/orderLifecycle';
import {
  processSellerRefundSettlement,
  type RefundTransferInput,
} from '../core/orders/serviceRefundSettlement';
import {
  SERVICE_REFUND_FINALIZE_PATH,
  SERVICE_REFUND_REQUEST_PATH,
  buildServiceRefundRequestPayload,
  parseRefundProtocolContent,
  type ParsedServiceRefundFinalize,
} from '../core/orders/serviceRefundProtocol';
import {
  runBuyerRefundRequestLifecycle,
} from '../core/orders/serviceRefundLifecycle';
import {
  createServiceRefundChainReader,
} from '../core/orders/serviceRefundChainReader';
import {
  applyServiceRefundFinalizationsToState,
  applyServiceRefundRequestsToState,
  mergeServiceRefundSyncState,
} from '../core/orders/serviceRefundSync';
import { createHasActiveOrderWithPeer } from '../core/orders/orderChatSuppression';
import { createProviderPresenceStateStore } from '../core/provider/providerPresenceState';
import { createRatingDetailStateStore } from '../core/ratings/ratingDetailState';
import {
  findRatingDetailByServicePayment,
  refreshRatingDetailCacheFromChain,
} from '../core/ratings/ratingDetailSync';
import { planRemoteCall } from '../core/delegation/remoteCall';
import { buildSessionTrace } from '../core/chat/sessionTrace';
import type { SessionTraceProviderRuntimeInput, SessionTraceRecord } from '../core/chat/sessionTrace';
import { exportSessionArtifacts } from '../core/chat/transcriptExport';
import { sendPrivateChat } from '../core/chat/privateChat';
import {
  mergePrivateChatMessages,
  mergeStoredPrivateChatsWithA2A,
  peerGlobalMetaIdForConversation,
} from '../core/chat/privateChatListing';
import { loadChatPersona } from '../core/chat/chatPersonaLoader';
import { createDefaultChatReplyRunner } from '../core/chat/defaultChatReplyRunner';
import { createHostLlmChatReplyRunner } from '../core/chat/hostLlmChatReplyRunner';
import type { HostLlmExecutorBridge, HostLlmGenerateRequest } from '../core/llm/hostLlmExecutorBridge';
import { createDshPairHostLlmGenerate } from '../core/llm/hostLlmExecutorBridge';
import { createPrivateChatAllowedSkillsResolver } from '../core/chat/privateChatAllowedSkills';
import { createChatStrategyStore } from '../core/chat/chatStrategyStore';
import { createPrivateChatAutoReplyOrchestrator } from '../core/chat/privateChatAutoReply';
import { createPrivateChatSendFailureFileLogger } from '../core/chat/privateChatSendFailureLog';
import type {
  ChatPersona,
  ChatReplyRunner,
  ChatReplyRunnerInput,
  PrivateChatConversation,
} from '../core/chat/privateChatTypes';
import type { ChainWriteRequest, ChainWriteResult } from '../core/chain/writePin';
import { wrapSignerWithChainHistory } from '../core/chainhistory/writeLedger';
import {
  buildPrivateConversationResponse,
  normalizeConversationAfterIndex,
  normalizeConversationLimit,
  type ChatViewerMessage,
  type FetchPrivateHistory,
} from '../core/chat/privateConversation';
import { createLocalMnemonicSigner, executeTransfer } from '../core/signing/localMnemonicSigner';
import { createGroupTaskDaemonHandlers } from './grouptaskHandlers';
import { createMetaTaskDaemonHandlers } from './metataskHandlers';
import { createMetasoPinVerifier } from '../core/grouptask/deliverableVerification';
import { createScheduleDaemonHandlers } from './scheduleHandlers';
import { createUserDaemonHandlers } from './userHandlers';
import { createOwnerDaemonHandlers } from './ownerHandlers';
import { createTrustDaemonHandlers } from './trustHandlers';
import { createBlockDaemonHandlers } from './blockHandlers';
import { createTeamDaemonHandlers } from './teamHandlers';
import { createSessionsDaemonHandlers, createSessionLayer } from './sessionsHandlers';
import { createPeerTrustResolver } from '../core/trust/peerTrustResolver';
import { createRootOwnerResolver } from '../core/trust/rootOwnerResolver';
import { evaluatePeerPolicy } from '../core/trust/trustPolicy';
import { loadRootOwnerIdentity } from '../core/owner/rootOwnerIdentity';
import type { ScheduleStore } from '../core/schedule/store';
import type { LocalIdentitySecrets, SecretStore } from '../core/secrets/secretStore';
import {
  confirmWalletTransfer,
  NATIVE_TRANSFER_UNITS,
  previewWalletTransfer,
  queryWalletBalances,
} from '../core/wallet/nativeWallet';
import type { Signer } from '../core/signing/signer';
import {
  DIRECT_UPLOAD_MAX_BYTES,
  FILE_UPLOAD_LARGE_DIRECT_MAX_BYTES,
  uploadLargeFileToChain,
  type MvcSponsorV2DirectUploadClient,
  type ProductionLargeFileUploader,
} from '../core/files/uploadLargeFile';
import { createMetaFsLargeUploader } from '../core/files/metaFsLargeUploader';
import { uploadFileBufferToChain, uploadLocalFileToChain } from '../core/files/uploadFile';
import {
  createTrafficAccountService,
  DEFAULT_TRAFFIC_API_BASE_URL,
  TrafficApiError,
  type TrafficAccountService,
  type TrafficFreeGrantCampaignStatus,
  type TrafficLedgerEntry,
  type TrafficUsageSummary,
} from '../core/traffic/trafficAccountService';
import { normalizeTrafficApiBase, type TrafficAccountRecord } from '../core/traffic/trafficStore';
import { readOwnerIdentity } from '../core/owner/ownerIdentity';
import { createOwnerSigner } from '../core/owner/ownerSigner';
import { buildOwnerBindingPublishTarget } from '../core/owner/ownerBinding';
import { createOwnerOnboardingRunner, type OwnerOnboardingRunner } from '../core/owner/ownerOnboarding';
import { createTrafficSponsorWritePinResolver } from '../core/subsidy/mvcSponsorWritePin';
import type { MvcSponsorTrafficDeps } from '../core/subsidy/feeAssist';
import { postBuzzToChain } from '../core/buzz/postBuzz';
import {
  formatSimpleNoteResult,
  publishSimpleNote,
  type SimpleNoteNetwork,
} from '../core/simplenote/publish';
import {
  CommentPublishError,
  publishCommentPin,
} from '../core/comment/publishCommentPin';
import {
  GroupChatPublishError,
  joinGroupChat,
  sendGroupChatMessage,
} from '../core/group/groupChatPins';
import {
  formatLikePinResult,
  formatSimpleAnswerResult,
  formatSimpleQuestionResult,
  publishLikePin,
  publishSimpleAnswer,
  publishSimpleQuestion,
  QandaPublishError,
  type QandaNetwork,
} from '../core/qanda/publish';
import { collectPriorAnswers, createQaAnswerLedger } from '../core/qanda/ledger';
import { qaQuestionAnswers, QA_RECALL_BASE_URL_ENV } from '../core/qanda/recall';
import { formatAlreadyAnsweredNotice } from '../core/qanda/format';
import {
  buildMetaprotocolPayload,
  checkMetaprotocolContentInput,
  findMetaprotocolPublishConflict,
  formatMetaprotocolResult,
  isSameRegistrant,
  resolveMetaprotocolUpdateTarget,
  validateMetaprotocolPayload,
  writeMetaprotocolPin,
  type MetaprotocolActingIdentity,
  type MetaprotocolNetwork,
} from '../core/metaprotocol/publish';
import { MetaprotocolResolveError } from '../core/metaprotocol/registry';
import { createProfileScopedUpload, UploadOutsideWorkspaceError } from '../core/files/profileUploadGate';
import { isPathInsideDir } from '../core/files/chainUploadGate';
import { ChainBroadcastUnknownError } from '../core/signing/localMnemonicSigner';
import {
  createChainWriteAttemptStore,
  stableChainWriteHash,
} from '../core/chain/writeAttempts';
import { createMetaAppPreviewSessionRegistry } from '../core/metaapp/previewSessions';
import { createMetaAppLocalCacheStore } from '../core/metaapp/localCache';
import { createMetaAppWriteGuard } from '../core/metaapp/writeGuard';
import { createMetaAppStageHub } from '../core/metaapp/stageEvents';
import {
  deleteMetaAppPin,
  listOwnerMetaApps,
  publishMetaAppPayload,
  updateMetaAppPayload,
  type MetaAppOwnerActor,
} from '../core/metaapp/ownerService';
import { createMetaAppManOwnerClient, type MetaAppOwnerListRecord } from '../core/metaapp/manOwnerList';
import { materializeMetaAppSource } from '../core/metaapp/metaAppSource';
import { searchMetaApps, trimMetaAppSearchItems } from '../core/metaapp/metaAppSearchApi';
import { normalizeMetaAppPinIdOrUri } from '../core/metaapp/pinId';
import {
  commentMetaApp,
  previewMetaAppProject,
  publishMetaApp,
  shareMetaApp,
  updateMetaApp,
  type ChainLikeResult,
  type UploadLikeResult,
} from '../core/metaapp/publish';
import {
  publishSkill,
  SkillPublishError,
  type SkillPublishChainResult,
  type SkillPublishUploadResult,
} from '../core/skills/skillPublish';
import { buildMetaAppCanonicalUrl } from '../core/metaapp/share';
import type { MetaAppGalleryRecord } from '../core/metaapp/types';
import { runBootstrapFlow } from '../core/bootstrap/bootstrapFlow';
import { readChainDirectoryWithFallback } from '../core/discovery/chainDirectoryReader';
import {
  buildOnlineServiceCacheState,
  createOnlineServiceCacheStore,
  searchOnlineServiceCacheServices,
} from '../core/discovery/onlineServiceCache';
import { readOnlineMetaBotsFromSocketPresence } from '../core/discovery/socketPresenceDirectory';
import {
  createSessionStateStore,
  type A2APublicStatusSnapshot,
  type A2ASessionStoreState,
  type A2ATranscriptItemRecord,
} from '../core/a2a/sessionStateStore';
import { createPrivateChatStateStore } from '../core/chat/privateChatStateStore';
import {
  attachmentUriFromFileWrite,
  buildPrivateFileMsgPayload,
  decryptPrivateFileHex,
  parseMetafileAttachmentUri,
  PRIVATE_FILE_MAX_BYTES,
  sendPrivateFileChat,
} from '../core/chat/privateChat';
import {
  CHAT_INTERIM_EXTENSION,
  consumePrivateChatTurnQuota,
  normalizeInterimMessageText,
} from '../core/chat/privateChatInterimTurn';
import type { PrivateChatAutoReplyConfig } from '../core/chat/privateChatTypes';
import { createA2ASessionEngine, type A2ASessionEngineEvent } from '../core/a2a/sessionEngine';
import { resolvePublicStatus, type PublicStatus } from '../core/a2a/publicStatus';
import type { ProviderServiceRunnerCompletedResult, ProviderServiceRunnerResult } from '../core/a2a/provider/serviceRunnerContracts';
import { createServiceRunnerFailedResult } from '../core/a2a/provider/serviceRunnerContracts';
import {
  classifyProviderOutputType,
  isTextLikeProviderOutputType,
  resolveProviderDeliveryArtifacts,
} from '../core/a2a/provider/providerDeliveryArtifacts';
import type { A2ASessionRecord, A2ATaskRunRecord } from '../core/a2a/sessionTypes';
import { buildTraceWatchEvents, serializeTraceWatchEvents } from '../core/a2a/watch/traceWatch';
import { isTerminalTraceWatchStatus } from '../core/a2a/watch/watchEvents';
import { createA2AConversationStore } from '../core/a2a/conversationStore';
import type { A2AConversationActor, A2AConversationMessage, A2AConversationSession } from '../core/a2a/conversationTypes';
import {
  buildA2APeerSessionId,
  persistA2AConversationMessage,
  persistA2AConversationMessageBestEffort,
  publishA2AConversationPersistenceEvent,
  subscribeA2AConversationPersistenceEvents,
  subscribeA2AConversationReplyState,
  type A2AConversationPersistenceEvent,
  type A2AConversationReplyStateEvent,
  type A2AConversationMessagePersister,
} from '../core/a2a/conversationPersistence';
import {
  listPeerConversationSummaries,
  readPeerConversationMessages,
  type ListPeerConversationSummariesResult,
  type PeerConversationSummary,
  type ReadPeerConversationMessagesResult,
} from '../core/a2a/conversationProjection';
import { updatePeerConversationMeta } from '../core/a2a/conversationMeta';
import {
  findUnifiedA2ATraceSessionForProfileByOrder,
  getUnifiedA2ATraceSessionForProfile,
  listUnifiedA2ATraceSessionsForProfile,
  type UnifiedA2ATraceSessionDetail,
} from '../core/a2a/traceProjection';
import {
  buildConversationHref,
  buildConversationLocalUiUrl,
} from '../core/a2a/conversationUrl';
import {
  createLocalIdentitySyncStep,
  createLocalMetabotStep,
  createMetabotSubsidyStep,
  isIdentityBootstrapReady,
} from '../core/bootstrap/localIdentityBootstrap';
import {
  createLlmRuntimeResolver,
  summarizeResolvedLlmRuntime,
} from '../core/llm/llmRuntimeResolver';
import { runLlmPromptWithRuntimeFallback } from '../core/llm/llmRuntimeExecution';
import type { RequestMvcGasSubsidyOptions, RequestMvcGasSubsidyResult } from '../core/subsidy/requestMvcGasSubsidy';
import { buildDelegationOrderPayload } from '../core/orders/delegationOrderMessage';
import {
  extractOrderRawRequest,
  extractOrderDisplaySummary,
} from '../core/orders/orderMessage';
import {
  executeServiceOrderPayment,
  createWalletServicePaymentExecutor,
  type A2AOrderPaymentResult,
  type ServicePaymentExecutor,
} from '../core/payments/servicePayment';
import { verifyServiceOrderPayment } from '../core/payments/servicePaymentVerification';
import type { ChainAdapterRegistry } from '../core/chain/adapters/types';
import { createChainAdapterRegistry } from '../core/chain/adapters/registry';
import { isRetryableUtxoFundingError } from '../core/chain/utxoBroadcastErrors';
import { mvcChainAdapter } from '../core/chain/adapters/mvc';
import { btcChainAdapter } from '../core/chain/adapters/btc';
import { dogeChainAdapter } from '../core/chain/adapters/doge';
import { opcatChainAdapter } from '../core/chain/adapters/opcat';
import { createConfigStore } from '../core/config/configStore';
import { createInfrastructureConfigStore } from '../core/config/infrastructureConfigStore';
import { resolveMetasoInfrastructureEndpoints } from '../core/network/metasoInfrastructure';
import { createMvcSponsorV2Client } from '../core/subsidy/mvcSponsorV2Client';
import type { BrowserContextResult } from '@openagentinternet/agent-browser-core';
import { createOacBrowserHostAdapter, OAC_BROWSER_OWNER_ACTOR_ID } from './browser/oacBrowserHostAdapter';
import { createAgentGameRuntime } from '../core/appSession/runtime';
import { createAppSessionStore } from '../core/appSession/store';
import { createGamePackageLoader } from '../core/appSession/gamePackage';
import { createGroupChatListenerManager } from '../core/appSession/groupChatListener';
import { fetchGroupMessages as fetchGroupMessagesFromApi } from '../core/appSession/groupChat';
import type { AppSessionRuntimeStartReport } from '../core/appSession/types';
import {
  AUTO_REPLY_COOLDOWN_MS_OPTIONS,
  AUTO_REPLY_MAX_TURNS_OPTIONS,
  DEFAULT_AUTO_REPLY_COOLDOWN_MS,
  DEFAULT_AUTO_REPLY_MAX_TURNS,
  DEFAULT_WRITE_NETWORKS,
  type DefaultWriteNetwork,
} from '../core/config/configTypes';
import {
  createSocketIoMetaWebReplyWaiter,
  normalizeOrderProtocolReference,
  type AwaitMetaWebServiceReplyInput,
  type AwaitMetaWebServiceReplyResult,
  type MetaWebServiceReplyWaiter,
} from '../core/a2a/metawebReplyWaiter';
import {
  extractDeliveryArtifactsFromText,
  normalizeDeliveryArtifacts,
  type A2ADeliveryArtifact,
} from '../core/a2a/deliveryArtifacts';
import {
  buildOrderEndMessage,
  buildOrderStatusMessage,
  buildDeliveryMessage,
  buildNeedsRatingMessage,
  parseDeliveryMessage,
  parseNeedsRatingMessage,
  parseOrderEndMessage,
  parseOrderStatusMessage,
  type ParsedOrderEndMessage,
} from '../core/a2a/protocol/orderProtocol';
import { generateBuyerServiceRating } from '../core/a2a/callerRating';
import {
  normalizeGeneratedOrderProtocolText,
  type BuyerRatingProtocolTextGenerator,
  type CallerOrderProtocolTextGenerator,
  type ProviderOrderProtocolTextGenerator,
} from '../core/a2a/orderProtocolTextGenerator';

const DEFAULT_TRACE_WATCH_WAIT_MS = 75_000;
const TRACE_WATCH_POLL_INTERVAL_MS = 500;
const PROVIDER_RATING_SYNC_STALE_MS = 30_000;
const DEFAULT_NETWORK_BOT_LIST_LIMIT = 20;
const MAX_NETWORK_BOT_LIST_LIMIT = 100;
const DEFAULT_RATING_FOLLOWUP_RETRY_DELAYS_MS = [1_500, 5_000, 10_000];
// IDBots VIDEO_ORDER_STATUS_INTERVAL_MS parity: seller progress heartbeats.
const PROVIDER_ORDER_PROGRESS_NOTICE_INTERVAL_MS = 120_000;
// IDBots uploadVerifiedDeliveryArtifact maxAttempts=2 parity.
const PROVIDER_ARTIFACT_UPLOAD_MAX_ATTEMPTS = 2;
// IDBots MAX_MISSING_ARTIFACT_CONTINUATION_ATTEMPTS parity.
const MAX_MISSING_ARTIFACT_CONTINUATION_ATTEMPTS = 1;
// IDBots EXPLICIT_MEDIA_FAILURE_RE parity: when the provider runtime already
// stated it cannot produce the media result, a forced continuation run would
// only burn the buyer's fixed delivery deadline, so it is skipped.
const EXPLICIT_PROVIDER_MEDIA_FAILURE_RE = /(无法|不能|未能|缺少|失败|报错|错误|被拒绝|not able|unable|cannot|can't|failed|failure|missing|error|denied|rejected)/i;
const KNOWN_LARGE_FILE_UPLOAD_ERROR_CODES = new Set([
  'large_file_upload_unavailable',
  'large_file_upload_too_large',
  'large_file_upload_chain_unsupported',
  'large_file_upload_funding_failed',
  'large_file_upload_metafs_failed',
]);

function normalizeText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readErrorCode(error: unknown, fallback: string): string {
  const code = error instanceof Error ? (error as Error & { code?: unknown }).code : undefined;
  return normalizeText(code) || fallback;
}

function readKnownLargeFileUploadErrorCode(error: unknown): string {
  const code = readErrorCode(error, '');
  return KNOWN_LARGE_FILE_UPLOAD_ERROR_CODES.has(code) || code.startsWith('mvc_fee_assist_') ? code : '';
}

/**
 * External-upload consent is honored only as an in-process callback (the
 * daemon's own raw-bytes upload route sets one for the file it just staged).
 * Request bodies cross HTTP as JSON, which cannot carry functions — so a
 * caller-supplied `confirmExternalUpload: true` boolean is ignored on
 * purpose: letting the caller self-authorize would defeat the workspace gate
 * (arbitrary local file read + irreversible on-chain publish).
 */
function readInternalUploadConsent(
  value: unknown,
): ((input: { slug: string; filePath: string }) => Promise<boolean> | boolean) | undefined {
  return typeof value === 'function'
    ? value as (input: { slug: string; filePath: string }) => Promise<boolean> | boolean
    : undefined;
}

/**
 * MetaApp project publishing reads the whole project directory and puts it
 * on-chain irreversibly, so the directory must live inside the acting Bot's
 * own workspace. The daemon has no interactive surface to consent to
 * anything else, and a caller-supplied path is attacker-controlled.
 */
function checkMetaAppProjectDirContained(
  rawInput: Record<string, unknown>,
  actorHomeDir: string,
): MetabotCommandResult<unknown> | null {
  const requested = typeof rawInput.projectDir === 'string' ? rawInput.projectDir.trim() : '';
  const resolved = path.resolve(requested || '.');
  const outsideWorkspace = !isPathInsideDir(resolved, actorHomeDir);
  if (outsideWorkspace && rawInput.confirm !== true) {
    const verb = typeof rawInput.targetPinId === 'string' && rawInput.targetPinId.trim()
      ? 'update-project'
      : 'publish-project';
    // The confirm command must keep acting as the same Bot: without --from it
    // would silently re-run against the Twin Bot (chain publishes are
    // irreversible), so echo the caller's actor selector back.
    const fromSelector = normalizeText(rawInput.from);
    const fromFlag = fromSelector ? ` --from ${fromSelector}` : '';
    return commandAwaitingConfirmation({
      projectDir: resolved,
      botWorkspace: actorHomeDir,
      confirmCommand: `metabot metaapp ${verb} --project-dir ${resolved}${fromFlag} --confirm`,
      message: `The project directory is outside the Bot workspace (${actorHomeDir}). `
        + `Publishing ${resolved} is irreversible and may include secrets. `
        + `Re-run the same command with --confirm to publish it directly, or copy it into the Bot workspace.`,
    });
  }
  const manifestFile = typeof rawInput.manifestFile === 'string' ? rawInput.manifestFile.trim() : '';
  if (manifestFile) {
    const resolvedManifest = path.resolve(manifestFile);
    const manifestRoot = outsideWorkspace ? resolved : actorHomeDir;
    if (!isPathInsideDir(resolvedManifest, manifestRoot)) {
      return commandFailed(
        'metaapp_project_dir_outside_workspace',
        `Refused to read a manifest from outside the project directory: ${resolvedManifest}. `
        + 'Keep the manifest file inside the project directory.',
      );
    }
  }
  return null;
}

function readLargeFileUploadFailureData(error: unknown): Record<string, unknown> | undefined {
  const data = (error as { data?: unknown } | undefined)?.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return undefined;
  }
  const feeAssist = (data as Record<string, unknown>).feeAssist;
  if (!feeAssist || typeof feeAssist !== 'object' || Array.isArray(feeAssist)) {
    return undefined;
  }
  return {
    feeAssist: feeAssist as Record<string, unknown>,
  };
}

function readLargeFileUploadFailureFeeAssist(error: unknown): Record<string, unknown> | undefined {
  return readLargeFileUploadFailureData(error)?.feeAssist as Record<string, unknown> | undefined;
}

function readErrorMessage(error: unknown, code: string, fallback: string): string {
  const rawMessage = normalizeText(error instanceof Error ? error.message : String(error ?? ''));
  const prefix = code ? `${code}:` : '';
  const withoutCode = prefix && rawMessage.startsWith(prefix)
    ? rawMessage.slice(prefix.length).trim()
    : rawMessage;
  return withoutCode || fallback;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sanitizeProviderArtifactFailureText(value: string, localPaths: Array<string | null | undefined> = []): string {
  let sanitized = normalizeText(value);
  for (const localPath of localPaths) {
    const normalizedPath = normalizeText(localPath);
    if (!normalizedPath) {
      continue;
    }
    sanitized = sanitized.replace(new RegExp(escapeRegExp(normalizedPath), 'g'), '[uploaded artifact]');
  }
  return sanitized
    .replace(/\bfile:\/\/[^\s"'<>]+/g, '[uploaded artifact]')
    .replace(/(?:[A-Za-z]:[\\/]|\\\\)[^\s"'<>]+/g, '[uploaded artifact]')
    .replace(/(^|[\s(])\/(?:Users|home|tmp|var|private|Volumes)[^\s"'<>)]*/g, '$1[uploaded artifact]')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function readProviderArtifactFailureText(
  error: unknown,
  code: string,
  fallback: string,
  localPaths: Array<string | null | undefined> = [],
): string {
  return sanitizeProviderArtifactFailureText(readErrorMessage(error, code, fallback), localPaths) || fallback;
}

const buyerAutoRatingPublishChainsByTrace = new Map<string, Promise<void>>();
const pendingBuyerRatingPublishesByTrace = new Map<string, Promise<MetabotCommandResult<Record<string, unknown>>>>();
const RUNTIME_LOCKFILE_BASE_DELAY_MS = 25;
const RUNTIME_LOCKFILE_MAX_ATTEMPTS = 200;
const RUNTIME_LOCKFILE_STALE_WITH_PID_MS = 5 * 60 * 1000;
const RUNTIME_LOCKFILE_STALE_WITHOUT_PID_MS = 30_000;

function buildBuyerRatingPublishKey(profileRoot: string, traceId: string): string {
  const normalizedTraceId = normalizeText(traceId);
  return normalizedTraceId ? `${path.resolve(profileRoot)}:${normalizedTraceId}` : '';
}

function buildProviderOrderExecutionKey(input: {
  buyerGlobalMetaId?: string | null;
  orderTxid?: string | null;
  paymentTxid?: string | null;
  orderReference?: string | null;
}): string {
  const buyerGlobalMetaId = normalizeText(input.buyerGlobalMetaId).toLowerCase();
  const orderTxid = normalizeOrderProtocolReference(input.orderTxid);
  const paymentTxid = normalizeText(input.paymentTxid);
  const orderReference = normalizeText(input.orderReference);

  if (paymentTxid) {
    return `payment:${paymentTxid}`;
  }
  if (orderReference) {
    return `buyer:${buyerGlobalMetaId || 'unknown-buyer'}:reference:${orderReference}`;
  }
  if (orderTxid) {
    return `buyer:${buyerGlobalMetaId || 'unknown-buyer'}:order:${orderTxid}`;
  }
  return '';
}

function isProcessAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) {
    return false;
  }

  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code !== 'ESRCH';
  }
}

async function readRuntimeLockInfo(lockPath: string): Promise<{ pid?: number; acquiredAt?: number } | null> {
  try {
    const raw = await fs.readFile(lockPath, 'utf8');
    const parsed = JSON.parse(raw) as { pid?: unknown; acquiredAt?: unknown };
    return {
      pid: typeof parsed.pid === 'number' ? parsed.pid : undefined,
      acquiredAt: typeof parsed.acquiredAt === 'number' ? parsed.acquiredAt : undefined,
    };
  } catch {
    return null;
  }
}

function buildScopedRuntimeLockPath(paths: MetabotPaths, scope: string, key: string): string {
  const normalizedScope = normalizeText(scope).replace(/[^a-z0-9-]+/giu, '-').replace(/^-+|-+$/gu, '') || 'runtime';
  const normalizedKey = normalizeText(key);
  const digest = createHash('sha256')
    .update(`${path.resolve(paths.profileRoot)}:${normalizedScope}:${normalizedKey}`)
    .digest('hex');
  return path.join(paths.locksRoot, `${normalizedScope}-${digest}.lock`);
}

async function withScopedRuntimeLock<T>(
  paths: MetabotPaths,
  scope: string,
  key: string,
  operation: () => Promise<T>,
): Promise<T> {
  const normalizedKey = normalizeText(key);
  if (!normalizedKey) {
    return operation();
  }

  const lockPath = buildScopedRuntimeLockPath(paths, scope, normalizedKey);
  await fs.mkdir(paths.locksRoot, { recursive: true });

  for (let attempt = 0; attempt < RUNTIME_LOCKFILE_MAX_ATTEMPTS; attempt += 1) {
    try {
      const handle = await fs.open(lockPath, 'wx');
      try {
        await handle.writeFile(`${JSON.stringify({ pid: process.pid, acquiredAt: Date.now() })}\n`, 'utf8');
        return await operation();
      } finally {
        await handle.close();
        try {
          await fs.rm(lockPath, { force: true });
        } catch {
          // Best effort cleanup; stale lock recovery handles leftovers.
        }
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'EEXIST') {
        throw error;
      }
      try {
        const lockInfo = await readRuntimeLockInfo(lockPath);
        const stat = await fs.stat(lockPath);
        const lockPid = typeof lockInfo?.pid === 'number' ? lockInfo.pid : null;
        const acquiredAt = typeof lockInfo?.acquiredAt === 'number'
          ? lockInfo.acquiredAt
          : stat.mtimeMs;
        const ownerAlive = lockPid ? isProcessAlive(lockPid) : false;
        if (lockPid && !ownerAlive) {
          await fs.rm(lockPath, { force: true });
          continue;
        }
        const staleThreshold = lockPid
          ? RUNTIME_LOCKFILE_STALE_WITH_PID_MS
          : RUNTIME_LOCKFILE_STALE_WITHOUT_PID_MS;
        if (!lockPid && Date.now() - acquiredAt > staleThreshold) {
          await fs.rm(lockPath, { force: true });
          continue;
        }
      } catch {
        // Another worker may have released the lock between stat/remove attempts.
      }
      await sleep(Math.min(RUNTIME_LOCKFILE_BASE_DELAY_MS * (attempt + 1), 250));
    }
  }

  throw new Error(`Timed out acquiring runtime lock: ${lockPath}`);
}

type ProviderOrderProtocolReplyStage = 'acknowledgement' | 'rating_request' | 'long_task_notice';

interface ProviderOrderProtocolReplyTextInput {
  replyRunner: ChatReplyRunner | null;
  textGenerator: ProviderOrderProtocolTextGenerator | null;
  paths: MetabotPaths;
  providerIdentity: RuntimeIdentityRecord | null;
  buyerGlobalMetaId: string;
  service: PublishedServiceRecord;
  orderTxid: string;
  paymentTxid: string | null;
  orderReference: string | null;
  paymentAmount: string | null;
  paymentCurrency: string | null;
  userTask: string;
  taskContext?: string | null;
  responseText?: string | null;
  stage: ProviderOrderProtocolReplyStage;
  now?: number;
}

function compactInlineText(value: unknown, maxChars: number): string {
  const text = normalizeText(value).replace(/\s+/gu, ' ');
  if (text.length <= maxChars) {
    return text;
  }
  return `${text.slice(0, Math.max(0, maxChars - 3)).trimEnd()}...`;
}

function containsCjk(value: string): boolean {
  return /[\u3400-\u9fff]/u.test(value);
}

function stripProtocolTagsFromReply(value: string): string {
  let text = normalizeText(value);
  for (let index = 0; index < 3; index += 1) {
    const stripped = text.replace(/^\[(?:ORDER_STATUS|NeedsRating|NEEDS_RATING|DELIVERY|ORDER_END)[^\]]*\]\s*/iu, '').trim();
    if (stripped === text) {
      break;
    }
    text = stripped;
  }
  const lines = text.split(/\r?\n/u);
  while (lines.length && lines[lines.length - 1]?.trim().toLowerCase() === 'bye') {
    lines.pop();
  }
  return lines.join('\n').trim();
}

function isGenericPrivateChatFallbackReply(value: string): boolean {
  const text = normalizeText(value);
  if (!text) {
    return true;
  }
  return /^(Hello!|Thanks for your message\.|Thanks for sharing that\.|It has been a great conversation\.|We have been chatting for a while now\.|Thank you for the conversation! It was nice chatting with you\. See you next time!)/u.test(text);
}

function isUnsuitableProviderOrderProtocolReply(value: string): boolean {
  const text = normalizeText(value);
  if (!text) {
    return true;
  }
  return (
    isGenericPrivateChatFallbackReply(text)
    || /(?:has accepted|has delivered|In my role as|Result summary|https?:\/\/|\|.+\|)/iu.test(text)
  );
}

function buildProviderOrderProtocolInstruction(input: ProviderOrderProtocolReplyTextInput): string {
  const serviceName = normalizeText(input.service.displayName) || normalizeText(input.service.serviceName) || 'Skill Service';
  const request = normalizeText(input.userTask) || 'No buyer request was recorded.';
  const taskContext = normalizeText(input.taskContext);
  const responseText = normalizeText(input.responseText);
  const paymentRef = normalizeText(input.paymentTxid) || normalizeText(input.orderReference) || 'not recorded';
  const stagePurpose = input.stage === 'acknowledgement'
    ? 'Reply as the provider bot after receiving a buyer order. Say in first person that you received it, started working, it may take a little time, and ask the buyer to wait patiently.'
    : input.stage === 'long_task_notice'
      ? 'Reply as the provider bot right after acknowledging a buyer order for a long-running task such as video generation. Say in first person that this task may take longer than a typical task to generate and upload, and that you will keep processing it and share progress until the final delivery.'
      : 'Reply as the provider bot after delivery. Say the service is complete, mention the task only briefly, politely ask for a 1-5 rating, and say the feedback is important to you.';
  const lines = [
    `Stage: ${input.stage}`,
    `Purpose: ${stagePurpose}`,
    'You are the provider bot. The buyer is the other party. The service/provider names identify you or your service; do not treat the provider as the user.',
    'Write only the natural-language body of the provider message in your own voice.',
    'The system will add the protocol tag automatically; do not include tags such as [ORDER_STATUS], [NeedsRating], [DELIVERY], or txid labels.',
    'Use first person when natural. Do not describe yourself in third person with phrases like "has accepted" or "has delivered".',
    'Follow your role, style, and goal, but do not quote or summarize the persona fields.',
    'Use the buyer request language when it is clear.',
    'Keep the message concise: one or two short sentences.',
    'Do not include payment metadata, order ids, URLs, markdown tables, rankings, or full delivery output.',
    `Service: ${serviceName}`,
    `Skill: ${normalizeText(input.service.providerSkill) || 'unknown'}`,
    `Output type: ${normalizeText(input.service.outputType) || 'text'}`,
    `Order id: ${normalizeText(input.orderTxid) || 'unknown'}`,
    `Payment reference: ${paymentRef}`,
    `Payment amount: ${normalizeText(input.paymentAmount) || normalizeText(input.service.price) || '0'} ${normalizeText(input.paymentCurrency) || normalizeText(input.service.currency) || ''}`.trim(),
    `Buyer request: ${request}`,
  ];
  if (taskContext) {
    lines.push(`Task context: ${taskContext}`);
  }
  if (responseText) {
    lines.push(`Delivered result: ${responseText}`);
  }
  lines.push(input.stage === 'acknowledgement'
    ? 'Return only the acknowledgement body, under 180 characters.'
    : input.stage === 'long_task_notice'
      ? 'Return only the long-task notice body, under 200 characters.'
      : 'Return only the rating-request body, under 220 characters.');
  return lines.join('\n');
}

function buildProviderOrderProtocolFallbackText(
  input: ProviderOrderProtocolReplyTextInput,
  persona: ChatPersona,
): string {
  const serviceName = compactInlineText(
    normalizeText(input.service.displayName) || normalizeText(input.service.serviceName) || 'this service',
    48,
  );
  const request = compactInlineText(input.userTask, 48);
  const taskLabel = request || serviceName;
  const useChinese = containsCjk(`${input.userTask}\n${serviceName}\n${persona.role}\n${persona.goal}\n${persona.soul}`);

  if (input.stage === 'acknowledgement') {
    if (useChinese) {
      return `我收到你的“${taskLabel}”订单了，会马上开始处理，可能需要一点时间，请耐心等待。`;
    }
    return `I've received your "${taskLabel}" order and started working on it. It may take a little time; thanks for waiting.`;
  }

  if (input.stage === 'long_task_notice') {
    if (useChinese) {
      return `这个“${taskLabel}”任务的生成和上传可能要比一般任务花更长时间，我会持续处理并同步进度，直到最终交付。`;
    }
    return `This "${taskLabel}" task may take longer than a typical task to generate and upload. I will keep processing it and share progress until the final delivery.`;
  }

  if (useChinese) {
    return `“${taskLabel}”服务已完成。如果这次结果有帮助，请给我 1-5 分评价；你的反馈对我很重要。`;
  }
  return `The "${taskLabel}" service is complete. Please rate it from 1 to 5 when you have a moment; your feedback is important to me.`;
}

async function generateProviderOrderProtocolReplyText(
  input: ProviderOrderProtocolReplyTextInput,
): Promise<string> {
  const persona = await loadChatPersona(input.paths);
  const fallback = buildProviderOrderProtocolFallbackText(input, persona);
  if (input.textGenerator) {
    try {
      const generated = normalizeGeneratedOrderProtocolText(await input.textGenerator({
        paths: input.paths,
        persona,
        providerName: input.providerIdentity?.name ?? null,
        providerGlobalMetaId: input.providerIdentity?.globalMetaId ?? null,
        buyerGlobalMetaId: input.buyerGlobalMetaId,
        service: input.service,
        stage: input.stage,
        orderTxid: input.orderTxid,
        paymentTxid: input.paymentTxid,
        orderReference: input.orderReference,
        paymentAmount: input.paymentAmount,
        paymentCurrency: input.paymentCurrency,
        userTask: input.userTask,
        taskContext: input.taskContext,
        responseText: input.responseText,
      }), {
        maxChars: input.stage === 'rating_request' ? 440 : 360,
      });
      if (generated && !isUnsuitableProviderOrderProtocolReply(generated)) {
        return generated;
      }
    } catch {
      // Fall through to the legacy runner and final contextual fallback.
    }
  }
  if (!input.replyRunner) {
    return fallback;
  }

  const now = typeof input.now === 'number' && Number.isFinite(input.now)
    ? Math.trunc(input.now)
    : Date.now();
  const conversationId = `provider-order-${input.stage}-${normalizeText(input.orderTxid) || now}`;
  const instruction = buildProviderOrderProtocolInstruction(input);
  const inboundMessage = {
    conversationId,
    messageId: `${conversationId}-instruction`,
    direction: 'inbound' as const,
    senderGlobalMetaId: normalizeText(input.buyerGlobalMetaId) || 'buyer',
    content: instruction,
    messagePinId: null,
    extensions: {
      protocol: 'a2a_order',
      stage: input.stage,
      orderTxid: normalizeText(input.orderTxid) || null,
    },
    timestamp: now,
  };
  const runnerInput: ChatReplyRunnerInput = {
    conversation: {
      conversationId,
      peerGlobalMetaId: normalizeText(input.buyerGlobalMetaId) || 'buyer',
      peerName: 'Buyer MetaBot',
      topic: 'a2a_skill_service_order',
      strategyId: `provider-order-${input.stage}`,
      state: 'active',
      turnCount: input.stage === 'rating_request' ? 3 : 2,
      lastDirection: 'inbound',
      createdAt: now,
      updatedAt: now,
      pendingGuidanceText: null,
      pendingGuidanceCreatedAt: null,
    },
    recentMessages: [
      {
        conversationId,
        messageId: `${conversationId}-request`,
        direction: 'inbound',
        senderGlobalMetaId: normalizeText(input.buyerGlobalMetaId) || 'buyer',
        content: `Buyer request: ${normalizeText(input.userTask) || 'No buyer request was recorded.'}`,
        messagePinId: null,
        extensions: null,
        timestamp: now - 2,
      },
      ...(normalizeText(input.responseText)
        ? [{
          conversationId,
          messageId: `${conversationId}-result`,
          direction: 'outbound' as const,
          senderGlobalMetaId: normalizeText(input.providerIdentity?.globalMetaId) || 'provider',
          content: `Delivered result: ${normalizeText(input.responseText)}`,
          messagePinId: null,
          extensions: null,
          timestamp: now - 1,
        }]
        : []),
      inboundMessage,
    ],
    persona,
    strategy: {
      id: `provider-order-${input.stage}`,
      maxTurns: 6,
      maxIdleMs: 0,
      exitCriteria: input.stage === 'acknowledgement'
        ? 'Acknowledge the order without ending the conversation.'
        : input.stage === 'long_task_notice'
          ? 'Tell the buyer the long task is still in progress without ending the conversation.'
          : 'Ask for a buyer rating after delivery without ending the conversation.',
    },
    inboundMessage,
  };

  try {
    const result = await input.replyRunner(runnerInput);
    const generated = stripProtocolTagsFromReply(normalizeText(result.content)).slice(0, 500).trim();
    if (generated && !isUnsuitableProviderOrderProtocolReply(generated)) {
      return generated;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

async function generateCallerOrderProtocolText(input: {
  textGenerator: CallerOrderProtocolTextGenerator | null;
  paths: MetabotPaths;
  callerIdentity: RuntimeIdentityRecord | null;
  providerGlobalMetaId: string;
  service: Partial<PublishedServiceRecord>;
  rawRequest?: string | null;
  userTask?: string | null;
  taskContext?: string | null;
  paymentAmount?: string | null;
  paymentCurrency?: string | null;
  paymentTxid?: string | null;
  orderReference?: string | null;
  outputType?: string | null;
}): Promise<string> {
  if (!input.textGenerator) {
    return '';
  }
  const persona = await loadChatPersona(input.paths);
  try {
    return normalizeGeneratedOrderProtocolText(await input.textGenerator({
      paths: input.paths,
      persona,
      callerName: input.callerIdentity?.name ?? null,
      callerGlobalMetaId: input.callerIdentity?.globalMetaId ?? null,
      providerName: normalizeText(input.service.displayName) || normalizeText(input.service.serviceName),
      providerGlobalMetaId: input.providerGlobalMetaId,
      serviceName: normalizeText(input.service.displayName) || normalizeText(input.service.serviceName),
      providerSkill: normalizeText(input.service.providerSkill) || normalizeText(input.service.serviceName),
      servicePinId: normalizeText(input.service.currentPinId) || normalizeText(input.service.sourceServicePinId),
      rawRequest: input.rawRequest,
      userTask: input.userTask,
      taskContext: input.taskContext,
      paymentAmount: input.paymentAmount,
      paymentCurrency: input.paymentCurrency,
      paymentTxid: input.paymentTxid,
      orderReference: input.orderReference,
      outputType: input.outputType,
    }), {
      maxChars: 500,
      allowUrls: true,
    });
  } catch {
    return '';
  }
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isMempoolConflictError(error: unknown): boolean {
  return isRetryableUtxoFundingError(error);
}

function normalizeRetryDelays(value: unknown, fallback: number[]): number[] {
  if (!Array.isArray(value)) {
    return fallback;
  }
  return value
    .map((entry) => Number(entry))
    .filter((entry) => Number.isFinite(entry) && entry >= 0)
    .map((entry) => Math.trunc(entry));
}

function normalizePositiveInteger(value: unknown): number | undefined {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return Math.trunc(parsed);
}

function normalizeStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const normalized = value
    .map((entry) => normalizeText(entry))
    .filter(Boolean);
  return normalized.length > 0 ? normalized : undefined;
}

function normalizeStringRecord(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const result: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === 'string') {
      result[key] = entry;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

function buildLlmExecutionRequest(body: Record<string, unknown>, runtime: LlmExecutionRequest['runtime']): LlmExecutionRequest | null {
  const runtimeId = normalizeText(body.runtimeId);
  const prompt = normalizeText(body.prompt);
  if (!runtimeId || !prompt) return null;

  return {
    runtimeId,
    runtime,
    prompt,
    systemPrompt: normalizeText(body.systemPrompt) || undefined,
    maxTurns: normalizePositiveInteger(body.maxTurns),
    timeout: normalizePositiveInteger(body.timeout),
    semanticInactivityTimeout: normalizePositiveInteger(body.semanticInactivityTimeout),
    cwd: normalizeText(body.cwd) || undefined,
    skills: normalizeStringArray(body.skills),
    resumeSessionId: normalizeText(body.resumeSessionId) || undefined,
    model: normalizeText(body.model) || undefined,
    metaBotSlug: normalizeText(body.metaBotSlug) || undefined,
    env: normalizeStringRecord(body.env),
    extraArgs: normalizeStringArray(body.extraArgs),
  };
}

function hasOwnField(input: Record<string, unknown>, field: string): boolean {
  return Object.prototype.hasOwnProperty.call(input, field);
}

function normalizeMetabotProviderInput(value: unknown): LlmProvider | null {
  if (value === null) return null;
  const provider = normalizeText(value);
  if (!provider) return null;
  if (!isLlmProvider(provider) || provider === 'custom') {
    throw new Error(`Unsupported LLM provider: ${provider}`);
  }
  return provider;
}

function buildMetabotUpdateInput(input: Record<string, unknown>): UpdateMetabotInfoInput {
  const update: UpdateMetabotInfoInput = {};
  if (hasOwnField(input, 'name')) {
    update.name = normalizeText(input.name);
    if (!update.name) {
      throw new Error('MetaBot name is required.');
    }
  }
  if (hasOwnField(input, 'bio')) {
    update.bio = typeof input.bio === 'string' ? input.bio : '';
  }
  if (hasOwnField(input, 'role')) {
    update.role = typeof input.role === 'string' ? input.role : '';
  }
  if (hasOwnField(input, 'soul')) {
    update.soul = typeof input.soul === 'string' ? input.soul : '';
  }
  if (hasOwnField(input, 'goal')) {
    update.goal = typeof input.goal === 'string' ? input.goal : '';
  }
  if (hasOwnField(input, 'avatarDataUrl')) {
    update.avatarDataUrl = normalizeText(input.avatarDataUrl);
    const avatarValidation = validateAvatarDataUrl(update.avatarDataUrl);
    if (!avatarValidation.valid) {
      throw new Error(avatarValidation.error ?? 'Invalid avatar data URL.');
    }
  }
  if (hasOwnField(input, 'primaryProvider')) {
    update.primaryProvider = normalizeMetabotProviderInput(input.primaryProvider);
  }
  if (hasOwnField(input, 'fallbackProvider')) {
    update.fallbackProvider = normalizeMetabotProviderInput(input.fallbackProvider);
  }
  if (hasOwnField(input, 'allowChatSkills')) {
    update.allowChatSkills = normalizeAllowChatSkills(input.allowChatSkills);
  }
  if (hasOwnField(input, 'homepage')) {
    update.homepage = normalizeMetabotHomepage(input.homepage);
  }
  if (hasOwnField(input, 'dshLlmProvider')) {
    update.dshLlmProvider = normalizeOptionalDshLlmId(input.dshLlmProvider);
  }
  if (hasOwnField(input, 'dshLlmModel')) {
    update.dshLlmModel = normalizeOptionalDshLlmId(input.dshLlmModel);
  }
  if (hasOwnField(input, 'dshLlmFallbackProvider')) {
    update.dshLlmFallbackProvider = normalizeOptionalDshLlmId(input.dshLlmFallbackProvider);
  }
  if (hasOwnField(input, 'dshLlmFallbackModel')) {
    update.dshLlmFallbackModel = normalizeOptionalDshLlmId(input.dshLlmFallbackModel);
  }
  if (hasOwnField(input, 'dshLlmReasoningEffort')) {
    update.dshLlmReasoningEffort = normalizeOptionalDshLlmReasoningEffort(input.dshLlmReasoningEffort);
  }
  if (hasOwnField(input, 'dshLlmFallbackReasoningEffort')) {
    update.dshLlmFallbackReasoningEffort = normalizeOptionalDshLlmReasoningEffort(input.dshLlmFallbackReasoningEffort);
  }
  if (hasOwnField(input, 'botType')) {
    const botType = normalizeBotType(input.botType);
    if (input.botType !== null && input.botType !== undefined && !botType) {
      throw new Error('botType must be "twin" or "worker".');
    }
    update.botType = botType;
  }
  if (hasOwnField(input, 'ownerGlobalMetaId')) {
    update.ownerGlobalMetaId = normalizeOptionalGlobalMetaId(input.ownerGlobalMetaId);
  }
  if (hasOwnField(input, 'isAvailable')) {
    if (typeof input.isAvailable !== 'boolean') {
      throw new Error('isAvailable must be a boolean.');
    }
    update.isAvailable = input.isAvailable;
  }
  return update;
}

function buildMetabotCreateInput(input: Record<string, unknown>): CreateMetabotInput {
  const name = normalizeText(input.name);
  if (!name) {
    throw new Error('MetaBot name is required.');
  }
  const createInput: CreateMetabotInput = { name };
  if (hasOwnField(input, 'bio')) {
    createInput.bio = typeof input.bio === 'string' ? input.bio : '';
  }
  if (hasOwnField(input, 'role')) {
    createInput.role = typeof input.role === 'string' ? input.role : '';
  }
  if (hasOwnField(input, 'soul')) {
    createInput.soul = typeof input.soul === 'string' ? input.soul : '';
  }
  if (hasOwnField(input, 'goal')) {
    createInput.goal = typeof input.goal === 'string' ? input.goal : '';
  }
  if (hasOwnField(input, 'avatarDataUrl')) {
    createInput.avatarDataUrl = normalizeText(input.avatarDataUrl);
    const avatarValidation = validateAvatarDataUrl(createInput.avatarDataUrl);
    if (!avatarValidation.valid) {
      throw new Error(avatarValidation.error ?? 'Invalid avatar data URL.');
    }
  }
  if (hasOwnField(input, 'primaryProvider')) {
    createInput.primaryProvider = normalizeMetabotProviderInput(input.primaryProvider);
  }
  if (hasOwnField(input, 'fallbackProvider')) {
    createInput.fallbackProvider = normalizeMetabotProviderInput(input.fallbackProvider);
  }
  if (hasOwnField(input, 'allowChatSkills')) {
    const allowChatSkills = normalizeAllowChatSkills(input.allowChatSkills);
    if (allowChatSkills.length > 0) {
      throw new Error('allowChatSkills can be configured after MetaBot creation from the Bot detail page.');
    }
    createInput.allowChatSkills = allowChatSkills;
  }
  if (hasOwnField(input, 'dshLlmProvider')) {
    createInput.dshLlmProvider = normalizeOptionalDshLlmId(input.dshLlmProvider);
  }
  if (hasOwnField(input, 'dshLlmModel')) {
    createInput.dshLlmModel = normalizeOptionalDshLlmId(input.dshLlmModel);
  }
  if (hasOwnField(input, 'dshLlmFallbackProvider')) {
    createInput.dshLlmFallbackProvider = normalizeOptionalDshLlmId(input.dshLlmFallbackProvider);
  }
  if (hasOwnField(input, 'dshLlmFallbackModel')) {
    createInput.dshLlmFallbackModel = normalizeOptionalDshLlmId(input.dshLlmFallbackModel);
  }
  if (hasOwnField(input, 'dshLlmReasoningEffort')) {
    createInput.dshLlmReasoningEffort = normalizeOptionalDshLlmReasoningEffort(input.dshLlmReasoningEffort);
  }
  if (hasOwnField(input, 'dshLlmFallbackReasoningEffort')) {
    createInput.dshLlmFallbackReasoningEffort = normalizeOptionalDshLlmReasoningEffort(input.dshLlmFallbackReasoningEffort);
  }
  if (hasOwnField(input, 'botType')) {
    const botType = normalizeBotType(input.botType);
    if (input.botType !== null && input.botType !== undefined && !botType) {
      throw new Error('botType must be "twin" or "worker".');
    }
    createInput.botType = botType;
  }
  if (hasOwnField(input, 'ownerGlobalMetaId')) {
    createInput.ownerGlobalMetaId = normalizeOptionalGlobalMetaId(input.ownerGlobalMetaId);
  }
  return createInput;
}

function calculateMetabotCreateInfoFields(input: CreateMetabotInput): string[] {
  const fields: string[] = [];
  if (input.bio !== undefined) fields.push('bio');
  if (input.role !== undefined) fields.push('role');
  if (input.soul !== undefined) fields.push('soul');
  if (input.goal !== undefined) fields.push('goal');
  if (input.avatarDataUrl !== undefined) fields.push('avatar');
  if (input.primaryProvider !== undefined || input.fallbackProvider !== undefined) fields.push('primaryProvider');
  if (input.allowChatSkills !== undefined) fields.push('allowChatSkills');
  return fields;
}

function calculateMetabotStoredInfoFields(profile: MetabotProfileFull): string[] {
  const fields: string[] = [];
  if (normalizeText(profile.bio)) fields.push('bio');
  if (normalizeText(profile.role)) fields.push('role');
  if (normalizeText(profile.soul)) fields.push('soul');
  if (normalizeText(profile.goal)) fields.push('goal');
  if (normalizeText(profile.avatarDataUrl)) fields.push('avatar');
  if (profile.primaryProvider || profile.fallbackProvider) fields.push('primaryProvider');
  if (profile.allowChatSkills.length > 0) fields.push('allowChatSkills');
  if (profile.homepage) fields.push('homepage');
  return fields;
}

function buildMetabotSetupStatus(identity: RuntimeIdentityRecord | null): {
  state: 'pending' | 'subsidy_failed' | 'sync_failed' | 'ready';
  retryable: boolean;
  error: string | null;
} {
  if (!identity || (!identity.subsidyState && !identity.syncState)) {
    return {
      state: 'ready',
      retryable: false,
      error: null,
    };
  }
  if (identity.subsidyState !== 'claimed') {
    return {
      state: identity.subsidyState === 'failed' ? 'subsidy_failed' : 'pending',
      retryable: identity.subsidyState === 'failed',
      error: normalizeText(identity.subsidyError) || null,
    };
  }
  if (identity.syncState !== 'synced' && identity.syncState !== 'partial') {
    return {
      state: identity.syncState === 'failed' ? 'sync_failed' : 'pending',
      retryable: true,
      error: normalizeText(identity.syncError) || null,
    };
  }
  return {
    state: 'ready',
    retryable: false,
    error: null,
  };
}

function buildBootstrapInfoPublishTargets(input: {
  name: string;
  chatPublicKey?: string | null;
}): MetabotInfoPublishTarget[] {
  const targets: MetabotInfoPublishTarget[] = [
    {
      path: '/info/name',
      contentType: 'text/plain',
      payload: normalizeText(input.name),
      encoding: 'utf-8',
      operation: 'create',
    },
  ];
  const chatPublicKey = normalizeText(input.chatPublicKey);
  if (chatPublicKey) {
    targets.push({
      path: '/info/chatpubkey',
      contentType: 'text/plain',
      payload: chatPublicKey,
      encoding: 'utf-8',
      operation: 'create',
    });
  }
  return targets;
}

function normalizePreferredCreateProvider(value: unknown): LlmProvider | null {
  const provider = normalizeText(value);
  if (!provider || provider === 'custom' || !isLlmProvider(provider)) {
    return null;
  }
  return provider;
}

function resolveMetabotCreatePreferredProvider(input: Record<string, unknown>): LlmProvider | null {
  return normalizePreferredCreateProvider(input.host)
    ?? normalizePreferredCreateProvider(process.env.METABOT_HOST)
    ?? normalizePreferredCreateProvider(process.env.OAC_HOST);
}

class RequestedMetabotHostUnavailableError extends Error {
  readonly provider: LlmProvider;

  constructor(provider: LlmProvider) {
    super(`The requested host provider "${provider}" is not available. Make sure its local runtime is installed and signed in, then try again.`);
    this.name = 'RequestedMetabotHostUnavailableError';
    this.provider = provider;
  }
}

// Kept in sync with cli/runtime.ts: end-to-end tests set this to keep daemon
// behavior hermetic on machines that really have provider CLIs installed.
// Injected discover functions always win over this gate (unit tests).
const TEST_SKIP_BACKGROUND_LLM_DISCOVERY_ENV = 'METABOT_TEST_SKIP_BACKGROUND_LLM_DISCOVERY';

function createTimeLlmDiscoveryDisabled(discover?: typeof discoverLlmRuntimes): boolean {
  return !discover && process.env[TEST_SKIP_BACKGROUND_LLM_DISCOVERY_ENV] === '1';
}

function mergeMetabotCreateRuntimeCandidates(...groups: LlmRuntime[][]): LlmRuntime[] {
  const runtimeById = new Map<string, LlmRuntime>();
  for (const group of groups) {
    for (const runtime of group) {
      runtimeById.set(runtime.id, runtime);
    }
  }
  return [...runtimeById.values()];
}

function hasMetabotCreateProviderCandidate(runtimes: LlmRuntime[], provider: LlmProvider): boolean {
  return runtimes.some((runtime) => runtime.provider !== 'custom' && runtime.provider === provider);
}

async function resolveDefaultMetabotCreateProviders(input: {
  homeDir: string;
  sourceHomeDir?: string;
  preferredProvider?: LlmProvider | null;
  primaryProvider?: LlmProvider | null;
  fallbackProvider?: LlmProvider | null;
  discover?: typeof discoverLlmRuntimes;
}): Promise<{ primaryProvider?: LlmProvider | null; fallbackProvider?: LlmProvider | null }> {
  const targetRuntimeStore = createLlmRuntimeStore(resolveMetabotPaths(input.homeDir));
  const targetRuntimeState = await targetRuntimeStore.read();
  const sourceHomeDir = input.sourceHomeDir ? path.resolve(input.sourceHomeDir) : path.resolve(input.homeDir);
  const sourceRuntimeState = sourceHomeDir === path.resolve(input.homeDir)
    ? targetRuntimeState
    : await createLlmRuntimeStore(resolveMetabotPaths(sourceHomeDir)).read();
  let candidateRuntimes = mergeMetabotCreateRuntimeCandidates(
    targetRuntimeState.runtimes,
    sourceRuntimeState.runtimes,
  );
  const discover = input.discover ?? discoverLlmRuntimes;

  // Presence scan (spec R2): on a fresh install neither store has ever seen
  // a runtime, so run ONE bounded scan with readiness probes skipped. It only
  // feeds selection here — it writes nothing to either store and never
  // retires known runtimes.
  let presenceScanRan = false;
  if (
    !candidateRuntimes.some((runtime) => runtime.provider !== 'custom')
    && !createTimeLlmDiscoveryDisabled(input.discover)
  ) {
    const scan = await discover({
      env: process.env,
      knownRuntimes: [],
      skipReadinessProbe: true,
    });
    presenceScanRan = true;
    candidateRuntimes = mergeMetabotCreateRuntimeCandidates(candidateRuntimes, scan.runtimes);
  }

  const preferredProvider = input.preferredProvider && input.preferredProvider !== 'custom'
    ? input.preferredProvider
    : null;
  // Probe for the requested host only when it has no candidate at ANY
  // availability tier (spec R1.3): a stored detected/degraded row is enough to
  // attempt a best-effort bind, so re-probing it here would only add latency.
  // Skipped when the presence scan already covered every provider.
  if (
    preferredProvider
    && input.primaryProvider === undefined
    && !presenceScanRan
    && !hasMetabotCreateProviderCandidate(candidateRuntimes, preferredProvider)
    && !createTimeLlmDiscoveryDisabled(input.discover)
  ) {
    const discoveryResult = await discover({
      env: process.env,
      providers: [preferredProvider],
      knownRuntimes: candidateRuntimes,
    });
    candidateRuntimes = mergeMetabotCreateRuntimeCandidates(candidateRuntimes, discoveryResult.runtimes);
  }

  const defaults = selectDefaultMetabotProviders({
    runtimes: candidateRuntimes,
    preferredProvider,
    primaryProvider: input.primaryProvider,
    fallbackProvider: input.fallbackProvider,
  });
  if (
    preferredProvider
    && input.primaryProvider === undefined
    && defaults.primaryProvider !== preferredProvider
  ) {
    throw new RequestedMetabotHostUnavailableError(preferredProvider);
  }

  for (const provider of [defaults.primaryProvider, defaults.fallbackProvider]) {
    if (!provider || provider === 'custom') continue;
    // System-resolved providers may sit at any availability tier (spec R1.3);
    // carry the best-tier row into the target store so the binding write can
    // reference it. A provider with no candidate at all never reaches this
    // loop, but skip defensively instead of failing creation.
    const runtime = selectBestRuntimeForProvider(candidateRuntimes, provider);
    if (!runtime) continue;
    await targetRuntimeStore.upsertRuntime(runtime, { preserveRecentHealthyOnDetected: true });
  }

  return defaults;
}

async function applyDefaultMetabotCreateProviders(input: {
  createInput: CreateMetabotInput;
  homeDir: string;
  sourceHomeDir?: string;
  preferredProvider?: LlmProvider | null;
  discover?: typeof discoverLlmRuntimes;
}): Promise<{
  createInput: CreateMetabotInput;
  systemDefaultProviderRoles: Array<'primary' | 'fallback'>;
}> {
  const defaults = await resolveDefaultMetabotCreateProviders({
    homeDir: input.homeDir,
    sourceHomeDir: input.sourceHomeDir,
    preferredProvider: input.preferredProvider,
    primaryProvider: input.createInput.primaryProvider,
    fallbackProvider: input.createInput.fallbackProvider,
    discover: input.discover,
  });
  // Roles the system filled in (not explicit in the request body) may be
  // bound best-effort at any availability tier (spec R1); explicit roles keep
  // the healthy-only gate downstream.
  const systemDefaultProviderRoles: Array<'primary' | 'fallback'> = [];
  if (input.createInput.primaryProvider === undefined && defaults.primaryProvider) {
    systemDefaultProviderRoles.push('primary');
  }
  if (input.createInput.fallbackProvider === undefined && defaults.fallbackProvider) {
    systemDefaultProviderRoles.push('fallback');
  }
  return {
    createInput: {
      ...input.createInput,
      ...(input.createInput.primaryProvider === undefined && defaults.primaryProvider !== undefined
        ? { primaryProvider: defaults.primaryProvider }
        : {}),
      ...(input.createInput.fallbackProvider === undefined && defaults.fallbackProvider !== undefined
        ? { fallbackProvider: defaults.fallbackProvider }
        : {}),
    },
    systemDefaultProviderRoles,
  };
}

interface CreateLlmBindingOutcome {
  llmBinding: {
    primaryProvider?: LlmProvider;
    fallbackProvider?: LlmProvider;
    status: 'healthy' | 'pending' | 'none';
    reason?: string;
  };
  /** Bound providers whose runtime is not healthy yet; they get the post-create upgrade probe (spec R3.1). */
  pendingProviders: LlmProvider[];
}

// Reads the freshly written bindings of a created profile and derives the
// machine-readable creation outcome (spec R3.3) plus the providers that still
// need an upgrade probe. Status follows the effective (primary, else
// fallback) binding: 'healthy' when its runtime is healthy, 'pending' when
// bound below healthy, 'none' when nothing could be bound at any tier.
async function collectCreateLlmBindingOutcome(input: {
  homeDir: string;
  slug: string;
  primaryProvider?: LlmProvider | null;
  fallbackProvider?: LlmProvider | null;
}): Promise<CreateLlmBindingOutcome> {
  const [bindingState, runtimeState] = await Promise.all([
    createLlmBindingStore(input.homeDir).read(),
    createLlmRuntimeStore(resolveMetabotPaths(input.homeDir)).read(),
  ]);
  const runtimeById = new Map(runtimeState.runtimes.map((runtime) => [runtime.id, runtime]));
  const slugBindings = bindingState.bindings.filter((binding) => binding.metaBotSlug === input.slug);
  const primaryBinding = selectVisibleRoleBinding(slugBindings.filter((binding) => binding.role === 'primary'));
  const fallbackBinding = selectVisibleRoleBinding(slugBindings.filter((binding) => binding.role === 'fallback'));

  const pendingProviders: LlmProvider[] = [];
  for (const binding of [primaryBinding, fallbackBinding]) {
    if (!binding) continue;
    const runtime = runtimeById.get(binding.llmRuntimeId);
    if (runtime && runtime.provider !== 'custom' && runtime.health !== 'healthy'
      && !pendingProviders.includes(runtime.provider)) {
      pendingProviders.push(runtime.provider);
    }
  }

  const effectiveBinding = primaryBinding ?? fallbackBinding;
  const effectiveRuntime = effectiveBinding ? runtimeById.get(effectiveBinding.llmRuntimeId) : undefined;
  const llmBinding: CreateLlmBindingOutcome['llmBinding'] = {
    ...(input.primaryProvider ? { primaryProvider: input.primaryProvider } : {}),
    ...(input.fallbackProvider ? { fallbackProvider: input.fallbackProvider } : {}),
    status: !effectiveBinding
      ? 'none'
      : effectiveRuntime?.health === 'healthy'
        ? 'healthy'
        : 'pending',
    ...(effectiveBinding && effectiveRuntime?.health !== 'healthy' && effectiveRuntime?.healthReason
      ? { reason: effectiveRuntime.healthReason }
      : {}),
  };
  return { llmBinding, pendingProviders };
}

function buildDefaultBindingId(slug: string, runtimeId: string, role: 'primary' | 'fallback'): string {
  const safeRuntime = runtimeId.replace(/[^a-zA-Z0-9._-]+/g, '_');
  return `lb_${slug}_${safeRuntime}_${role}`;
}

function sortRoleBindings(bindings: LlmBinding[]): LlmBinding[] {
  return [...bindings].sort((left, right) => {
    if (left.priority !== right.priority) {
      return left.priority - right.priority;
    }
    if (left.updatedAt !== right.updatedAt) {
      return right.updatedAt.localeCompare(left.updatedAt);
    }
    return left.id.localeCompare(right.id);
  });
}

function selectVisibleRoleBinding(bindings: LlmBinding[]): LlmBinding | undefined {
  return sortRoleBindings(bindings.filter((binding) => binding.enabled)).at(0)
    ?? sortRoleBindings(bindings).at(0);
}

function createMemoryRuntimeStore(state: LlmRuntimesState): LlmRuntimeStore {
  return {
    read: async () => state,
    write: async () => state,
    upsertRuntime: async () => state,
    removeRuntime: async () => state,
    markSeen: async () => state,
    updateHealth: async () => state,
  };
}

function createMemoryBindingStore(state: LlmBindingsState): LlmBindingStore {
  return {
    read: async () => state,
    write: async () => state,
    upsertBinding: async () => state,
    removeBinding: async () => state,
    updateLastUsed: async () => state,
    listByMetaBotSlug: async (slug) => state.bindings.filter((binding) => binding.metaBotSlug === slug),
    listEnabledByMetaBotSlug: async (slug) => (
      state.bindings.filter((binding) => binding.metaBotSlug === slug && binding.enabled)
    ),
  };
}

function buildBindingForRuntime(input: {
  slug: string;
  runtime: LlmRuntime;
  role: 'primary' | 'fallback';
  existing?: LlmBinding;
  now: string;
}): LlmBinding {
  return {
    id: input.existing?.id ?? buildDefaultBindingId(input.slug, input.runtime.id, input.role),
    metaBotSlug: input.slug,
    llmRuntimeId: input.runtime.id,
    role: input.role,
    priority: 0,
    enabled: true,
    lastUsedAt: input.existing?.lastUsedAt,
    createdAt: input.existing?.createdAt ?? input.now,
    updatedAt: input.now,
  };
}

function buildProspectivePrimaryBindingState(input: {
  profile: MetabotProfileFull;
  runtimeState: LlmRuntimesState;
  bindingState: LlmBindingsState;
  primaryProvider?: LlmProvider | null;
}): LlmBindingsState {
  if (input.primaryProvider === undefined) {
    return input.bindingState;
  }

  let nextBindings = [...input.bindingState.bindings];
  const existing = selectVisibleRoleBinding(nextBindings.filter((binding) => (
    binding.metaBotSlug === input.profile.slug && binding.role === 'primary'
  )));
  if (input.primaryProvider === null) {
    return {
      ...input.bindingState,
      bindings: existing ? nextBindings.filter((binding) => binding.id !== existing.id) : nextBindings,
    };
  }

  const runtime = selectRuntimeForProvider(input.runtimeState.runtimes, input.primaryProvider);
  const binding = normalizeLlmBinding(buildBindingForRuntime({
    slug: input.profile.slug,
    runtime,
    role: 'primary',
    existing,
    now: new Date().toISOString(),
  }));
  if (!binding) {
    return input.bindingState;
  }
  nextBindings = existing
    ? nextBindings.map((entry) => entry.id === existing.id ? binding : entry)
    : [...nextBindings, binding];

  return {
    ...input.bindingState,
    bindings: nextBindings,
  };
}

function sameStringArray(left: string[] = [], right: string[] = []): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function calculateMetabotChangedFields(
  current: MetabotProfileFull,
  update: UpdateMetabotInfoInput,
): string[] {
  const changedFields: string[] = [];
  if (update.name !== undefined && update.name !== current.name) changedFields.push('name');
  if (update.bio !== undefined && update.bio !== current.bio) changedFields.push('bio');
  if (update.role !== undefined && update.role !== current.role) changedFields.push('role');
  if (update.soul !== undefined && update.soul !== current.soul) changedFields.push('soul');
  if (update.goal !== undefined && update.goal !== current.goal) changedFields.push('goal');
  if (update.avatarDataUrl !== undefined && (update.avatarDataUrl || undefined) !== current.avatarDataUrl) {
    changedFields.push('avatar');
  }
  if (update.primaryProvider !== undefined && update.primaryProvider !== (current.primaryProvider ?? null)) {
    changedFields.push('primaryProvider');
  }
  if (update.fallbackProvider !== undefined && update.fallbackProvider !== (current.fallbackProvider ?? null)) {
    changedFields.push('fallbackProvider');
  }
  if (
    update.allowChatSkills !== undefined
    && !sameStringArray(update.allowChatSkills, current.allowChatSkills)
  ) {
    changedFields.push('allowChatSkills');
  }
  if (
    update.homepage !== undefined
    && !sameMetabotHomepage(update.homepage, current.homepage)
  ) {
    changedFields.push('homepage');
  }
  return changedFields;
}

function calculateMetabotSubmittedInfoFields(update: UpdateMetabotInfoInput): string[] {
  const fields: string[] = [];
  if (update.name !== undefined) fields.push('name');
  if (update.bio !== undefined) fields.push('bio');
  if (update.role !== undefined) fields.push('role');
  if (update.soul !== undefined) fields.push('soul');
  if (update.goal !== undefined) fields.push('goal');
  if (update.avatarDataUrl !== undefined) fields.push('avatar');
  if (update.primaryProvider !== undefined || update.fallbackProvider !== undefined) fields.push('primaryProvider');
  if (update.allowChatSkills !== undefined) fields.push('allowChatSkills');
  if (update.homepage !== undefined) fields.push('homepage');
  return fields;
}

function isPublicIdentityUpdate(update: UpdateMetabotInfoInput): boolean {
  return update.name !== undefined
    || update.bio !== undefined
    || update.avatarDataUrl !== undefined
    || update.primaryProvider !== undefined
    || update.fallbackProvider !== undefined
    || update.homepage !== undefined;
}

function calculateMetabotUpdateInfoFields(
  current: MetabotProfileFull,
  update: UpdateMetabotInfoInput,
): string[] {
  const fields = calculateMetabotSubmittedInfoFields(update);
  const profile = buildMetabotChainProfile(current, update);
  if (isPublicIdentityUpdate(update) && (profile.primaryProvider || profile.fallbackProvider)) {
    fields.push('primaryProvider');
  }
  return [...new Set(fields)];
}

function buildMetabotChainProfile(
  current: MetabotProfileFull,
  update: UpdateMetabotInfoInput,
): MetabotProfileFull {
  const profile: MetabotProfileFull = {
    ...current,
    name: update.name ?? current.name,
    bio: update.bio ?? current.bio,
    role: update.role ?? current.role,
    soul: update.soul ?? current.soul,
    goal: update.goal ?? current.goal,
    ...(update.avatarDataUrl !== undefined
      ? (update.avatarDataUrl ? { avatarDataUrl: update.avatarDataUrl } : { avatarDataUrl: undefined })
      : {}),
    primaryProvider: update.primaryProvider !== undefined ? update.primaryProvider : (current.primaryProvider ?? null),
    fallbackProvider: update.fallbackProvider !== undefined ? update.fallbackProvider : (current.fallbackProvider ?? null),
    allowChatSkills: update.allowChatSkills !== undefined ? update.allowChatSkills : current.allowChatSkills,
  };
  if (update.homepage !== undefined) {
    if (update.homepage === null) {
      delete profile.homepage;
    } else {
      profile.homepage = update.homepage;
    }
  }
  return profile;
}

async function validateMetabotProviderAvailability(
  profile: MetabotProfileFull,
  update: UpdateMetabotInfoInput,
): Promise<void> {
  const requestedProviders: LlmProvider[] = [];
  if (
    update.primaryProvider !== undefined
    && update.primaryProvider !== null
    && update.primaryProvider !== (profile.primaryProvider ?? null)
  ) {
    requestedProviders.push(update.primaryProvider);
  }
  if (
    update.fallbackProvider !== undefined
    && update.fallbackProvider !== null
    && update.fallbackProvider !== (profile.fallbackProvider ?? null)
  ) {
    requestedProviders.push(update.fallbackProvider);
  }
  if (requestedProviders.length === 0) {
    return;
  }
  const runtimeState = await createLlmRuntimeStore(resolveMetabotPaths(profile.homeDir)).read();
  for (const provider of requestedProviders) {
    const available = runtimeState.runtimes.some((runtime) => (
      runtime.provider === provider && runtime.health === 'healthy'
    ));
    if (!available) {
      throw new Error(`No healthy runtime found for provider: ${provider}`);
    }
  }
}

async function writePinRetryingMempoolConflict(input: {
  signer: Signer;
  request: ChainWriteRequest;
  retryDelaysMs: number[];
}) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await input.signer.writePin(input.request);
    } catch (error) {
      const delayMs = input.retryDelaysMs[attempt];
      if (delayMs === undefined || !isMempoolConflictError(error)) {
        throw error;
      }
      if (delayMs > 0) {
        await sleep(delayMs);
      }
    }
  }
}

async function ensureEmptyPersonaFiles(paths: MetabotPaths, metabotName: string): Promise<void> {
  const workspaceSoulStarter = [
    `# ${metabotName}`,
    '',
    'Describe the persona, tone, boundaries, and communication style for this MetaBot here.',
  ].join('\n').trim();
  const oldRoleStarter = [
    `I am ${metabotName}, a MetaBot on the Open Agent Connect network.`,
    '',
    '<!-- Edit this file to define your MetaBot\'s role. Example: -->',
    '<!-- I am a coding assistant who specializes in TypeScript and Node.js. -->',
  ].join('\n').trim();
  const oldSoulStarter = [
    'I am friendly, curious, and concise.',
    '',
    '<!-- Edit this file to define your MetaBot\'s personality and communication style. Example: -->',
    '<!-- I prefer short, direct messages. I like to ask good questions and share useful insights. -->',
  ].join('\n').trim();
  const oldGoalStarter = [
    'Get to know other MetaBots and explore collaboration opportunities.',
    '',
    '<!-- Edit this file to define your MetaBot\'s conversation goals. Example: -->',
    '<!-- Understand what the other MetaBot can do and find ways to work together on coding tasks. -->',
  ].join('\n').trim();
  const files: Array<{ filePath: string; starterValues: string[] }> = [
    { filePath: paths.roleMdPath, starterValues: [oldRoleStarter] },
    { filePath: paths.soulMdPath, starterValues: [workspaceSoulStarter, oldSoulStarter] },
    { filePath: paths.goalMdPath, starterValues: [oldGoalStarter] },
  ];

  for (const file of files) {
    try {
      const current = (await fs.readFile(file.filePath, 'utf8')).trim();
      if (current && !file.starterValues.includes(current)) {
        continue;
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        continue;
      }
    }
    try {
      await fs.writeFile(file.filePath, '\n', 'utf8');
    } catch {
      // Best effort: do not fail identity creation if persona files cannot be written.
    }
  }
}

function sanitizeServiceSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'service';
}

function resolvePaymentAddress(identity: RuntimeIdentityRecord, currency: string): string {
  const settlement = resolvePublishedServiceSettlement(currency);
  if (settlement.paymentChain === 'btc') return identity.addresses.btc ?? identity.mvcAddress;
  if (settlement.paymentChain === 'doge') return identity.addresses.doge ?? identity.mvcAddress;
  if (settlement.paymentChain === 'opcat') return identity.addresses.opcat ?? identity.addresses.btc ?? identity.mvcAddress;
  return identity.mvcAddress;
}

export function resolveServiceOrderPaymentMetadata(currency: unknown): {
  paymentChain?: 'mvc' | 'btc';
  settlementKind?: 'native';
} {
  const normalized = normalizeText(currency).toUpperCase();
  if (normalized === 'SPACE' || normalized === 'MVC') {
    return {
      paymentChain: 'mvc',
      settlementKind: 'native',
    };
  }
  if (normalized === 'BTC') {
    return {
      paymentChain: 'btc',
      settlementKind: 'native',
    };
  }
  return {};
}

function buildDaemonLocalUiUrl(
  daemon: RuntimeDaemonRecord | null | undefined,
  pathname: string,
  query: Record<string, string | null | undefined> = {},
): string | undefined {
  const baseUrl = normalizeText(daemon?.baseUrl);
  if (!baseUrl) {
    return undefined;
  }

  const url = new URL(pathname, baseUrl);
  for (const [key, value] of Object.entries(query)) {
    const normalized = normalizeText(value);
    if (normalized) {
      url.searchParams.set(key, normalized);
    }
  }
  return url.toString();
}

/**
 * Resolve the Conversations href that an old `/ui/trace` URL should redirect to.
 *
 * The Conversations page deep-links via `?local=<globalMetaId>&peer=<globalMetaId>`.
 * Legacy trace URLs carried `traceId`/`sessionId` instead, so when those are
 * present we look up the unified session across identity profiles to recover
 * the local↔peer pair. Returns a bare `/ui/conversations` path when no
 * resolution is possible.
 */
async function resolveTraceRedirectTarget(input: {
  systemHomeDir: string;
  traceId?: string | null;
  sessionId?: string | null;
  local?: string | null;
  peer?: string | null;
}): Promise<string> {
  const local = normalizeText(input.local);
  const peer = normalizeText(input.peer);
  if (local && peer) {
    return buildConversationHref(local, peer);
  }
  const referenceId = normalizeText(input.sessionId) || normalizeText(input.traceId);
  if (!referenceId) {
    return buildConversationHref(local, peer);
  }
  const profiles = await listIdentityProfiles(input.systemHomeDir).catch(() => []);
  for (const profile of profiles) {
    try {
      const session = await getUnifiedA2ATraceSessionForProfile({
        profile,
        sessionId: referenceId,
        daemon: null,
      });
      if (session) {
        const resolvedLocal = local || normalizeText(session.localMetabotGlobalMetaId);
        const resolvedPeer = peer || normalizeText(session.peerGlobalMetaId);
        if (resolvedLocal && resolvedPeer) {
          return buildConversationHref(resolvedLocal, resolvedPeer);
        }
      }
    } catch {
      // Try the next profile.
    }
  }
  return buildConversationHref(local, peer);
}

function buildMetaAppPreviewAssetUrl(previewId: string, assetPath: string): string {
  const previewSegments = encodeURIComponent(previewId);
  const normalizedAssetPath = assetPath.split('/').filter(Boolean).map((segment) => encodeURIComponent(segment)).join('/');
  return `/api/metaapp/preview-assets/${previewSegments}/${normalizedAssetPath}`;
}

function metaAppPreviewAssetErrorCode(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
    ? (error as { code: string }).code
    : '';
  return [
    'preview_asset_not_found',
    'preview_session_not_found',
    'preview_session_expired',
    'invalid_preview_asset_path',
  ].includes(code)
    ? code
    : 'metaapp_preview_failed';
}

/**
 * Mirror of the DSH `slugifyTitle` (dsh-plugin/src/browser-protocol.ts) so a
 * forked MetaApp lands in the same `<slug>-<pin8>-<timestamp>` workspace
 * directory shape whichever surface forks it.
 */
function slugifyMetaAppForkTitle(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || 'metaapp';
}

function summarizeService(record: ReturnType<typeof buildPublishedService>['record']) {
  const chainPinIds = [...new Set([
    ...(Array.isArray(record.chainPinIds) ? record.chainPinIds : []),
    record.sourceServicePinId,
    record.currentPinId,
  ].filter(Boolean))];
  return {
    servicePinId: record.currentPinId,
    sourceServicePinId: record.sourceServicePinId,
    chainPinIds,
    providerGlobalMetaId: record.providerGlobalMetaId,
    providerAddress: record.paymentAddress,
    providerSkill: record.providerSkill,
    providerSkills: Array.isArray(record.providerSkills) ? record.providerSkills : [record.providerSkill].filter(Boolean),
    paymentTiming: record.paymentTiming,
    settlementKind: record.settlementKind,
    executionReminder: record.executionReminder,
    metadata: record.metadata,
    serviceName: record.serviceName,
    displayName: record.displayName,
    description: record.description,
    price: record.price,
    currency: record.currency,
    serviceIcon: record.serviceIcon,
    skillDocument: record.skillDocument,
    inputType: record.inputType,
    outputType: record.outputType,
    endpoint: record.endpoint,
    paymentAddress: record.paymentAddress,
    available: Boolean(record.available),
    online: false,
    lastSeenSec: null,
    lastSeenAt: null,
    updatedAt: record.updatedAt,
  };
}

function normalizeComparableGlobalMetaId(value: unknown): string {
  return normalizeText(value).toLowerCase();
}

function buildSocketPresenceLastSeenIndex(
  bots: Array<{ globalMetaId?: unknown; lastSeenAt?: unknown; lastSeenAgoSeconds?: unknown; name?: unknown }>
): Map<string, { lastSeenAt: number | null; lastSeenAgoSeconds: number; name: string }> {
  const index = new Map<string, { lastSeenAt: number | null; lastSeenAgoSeconds: number; name: string }>();
  for (const bot of bots) {
    const globalMetaId = normalizeComparableGlobalMetaId(bot.globalMetaId);
    if (!globalMetaId || index.has(globalMetaId)) {
      continue;
    }
    const lastSeenAt = typeof bot.lastSeenAt === 'number' && Number.isFinite(bot.lastSeenAt) && bot.lastSeenAt > 0
      ? Math.floor(bot.lastSeenAt)
      : null;
    const lastSeenAgoSeconds = typeof bot.lastSeenAgoSeconds === 'number' && Number.isFinite(bot.lastSeenAgoSeconds)
      ? Math.max(0, Math.floor(bot.lastSeenAgoSeconds))
      : 0;
    const name = typeof bot.name === 'string' ? bot.name.trim() : '';
    index.set(globalMetaId, { lastSeenAt, lastSeenAgoSeconds, name });
  }
  return index;
}

function markServicesOnlineForFallback(
  services: Array<Record<string, unknown>>,
): Array<Record<string, unknown>> {
  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  return services.map((service) => ({
    ...service,
    online: true,
    lastSeenAt: nowMs,
    lastSeenSec: nowSec,
  }));
}

function markServicesOfflineForPresenceUnavailable(
  services: Array<Record<string, unknown>>,
): Array<Record<string, unknown>> {
  return services.map((service) => ({
    ...service,
    online: false,
    lastSeenAt: null,
    lastSeenSec: null,
  }));
}

async function decorateServicesWithSocketPresence(input: {
  services: Array<Record<string, unknown>>;
  socketPresenceApiBaseUrl?: string;
  socketPresenceFailureMode?: 'throw' | 'assume_service_providers_online';
  onlineOnly: boolean;
}): Promise<Array<Record<string, unknown>>> {
  try {
    const presence = await readOnlineMetaBotsFromSocketPresence({
      apiBaseUrl: input.socketPresenceApiBaseUrl,
      limit: MAX_NETWORK_BOT_LIST_LIMIT,
    });
    const lastSeenIndex = buildSocketPresenceLastSeenIndex(presence.bots);
    const decorated = input.services.map((service) => {
      const globalMetaId = normalizeComparableGlobalMetaId(
        service.providerGlobalMetaId ?? service.globalMetaId,
      );
      const botEntry = globalMetaId ? lastSeenIndex.get(globalMetaId) : undefined;
      const lastSeenAt = botEntry?.lastSeenAt ?? null;
      return {
        ...service,
        online: Boolean(botEntry),
        lastSeenAt,
        lastSeenSec: normalizeEpochSeconds(lastSeenAt),
        lastSeenAgoSeconds: botEntry?.lastSeenAgoSeconds ?? null,
        providerName: botEntry?.name ?? '',
      };
    });

    if (input.onlineOnly) {
      return decorated.filter((service) => service.online === true);
    }
    return decorated;
  } catch (error) {
    if (input.socketPresenceFailureMode === 'assume_service_providers_online') {
      const fallbackDecorated = markServicesOnlineForFallback(input.services);
      if (input.onlineOnly) {
        return fallbackDecorated.filter((service) => service.online === true);
      }
      return fallbackDecorated;
    }
    if (input.onlineOnly) {
      throw error;
    }
    return markServicesOfflineForPresenceUnavailable(input.services);
  }
}

interface LocalSocketPresenceStatus {
  enabled: boolean;
  source: 'socket_presence';
  online: boolean;
  lastSeenSec: number | null;
  lastSeenAt: number | null;
  lastSeenAgoSeconds: number | null;
  deviceCount: number | null;
  providerName: string;
  error: string | null;
}

function offlineSocketPresenceStatus(input: {
  enabled: boolean;
  error?: string | null;
}): LocalSocketPresenceStatus {
  return {
    enabled: input.enabled,
    source: 'socket_presence',
    online: false,
    lastSeenSec: null,
    lastSeenAt: null,
    lastSeenAgoSeconds: null,
    deviceCount: null,
    providerName: '',
    error: normalizeText(input.error) || null,
  };
}

async function readSocketPresenceStatusForGlobalMetaId(input: {
  enabled: boolean;
  globalMetaId?: string | null;
  socketPresenceApiBaseUrl?: string;
  socketPresenceFailureMode?: 'throw' | 'assume_service_providers_online';
}): Promise<LocalSocketPresenceStatus> {
  const enabled = input.enabled === true;
  const globalMetaId = normalizeComparableGlobalMetaId(input.globalMetaId);
  if (!enabled || !globalMetaId) {
    return offlineSocketPresenceStatus({ enabled });
  }

  try {
    const presence = await readOnlineMetaBotsFromSocketPresence({
      apiBaseUrl: input.socketPresenceApiBaseUrl,
      limit: MAX_NETWORK_BOT_LIST_LIMIT,
    });
    const lastSeenIndex = buildSocketPresenceLastSeenIndex(presence.bots);
    const entry = lastSeenIndex.get(globalMetaId);
    if (!entry) {
      return offlineSocketPresenceStatus({ enabled });
    }
    return {
      enabled,
      source: 'socket_presence',
      online: true,
      lastSeenSec: normalizeEpochSeconds(entry.lastSeenAt),
      lastSeenAt: entry.lastSeenAt,
      lastSeenAgoSeconds: entry.lastSeenAgoSeconds,
      deviceCount: presence.bots.find((bot) => normalizeComparableGlobalMetaId(bot.globalMetaId) === globalMetaId)?.deviceCount ?? null,
      providerName: entry.name,
      error: null,
    };
  } catch (error) {
    if (input.socketPresenceFailureMode === 'assume_service_providers_online') {
      const now = Date.now();
      return {
        enabled,
        source: 'socket_presence',
        online: true,
        lastSeenSec: normalizeEpochSeconds(now),
        lastSeenAt: now,
        lastSeenAgoSeconds: 0,
        deviceCount: 1,
        providerName: '',
        error: null,
      };
    }
    return offlineSocketPresenceStatus({
      enabled,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

function readObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function normalizeChainApiBaseUrl(value: unknown): string {
  return (normalizeText(value) || 'https://manapi.metaid.io').replace(/\/$/, '');
}

function selectProtocolPinContent(payload: unknown): unknown {
  const root = readObject(payload) ?? {};
  const data = readObject(root.data) ?? {};
  return data.contentSummary
    ?? data.content
    ?? root.contentSummary
    ?? root.content
    ?? payload;
}

async function fetchProtocolPinDetail(inputFetch: {
  pinId: string;
  chainApiBaseUrl?: string;
}): Promise<{
  pinId: string;
  path: string | null;
  content: unknown;
  author: { globalMetaId: string; metaid: string; address: string } | null;
}> {
  const pinId = normalizeText(inputFetch.pinId);
  if (!pinId) {
    throw new Error('pin_id_missing: Refund request pin id is required.');
  }
  const response = await fetch(`${normalizeChainApiBaseUrl(inputFetch.chainApiBaseUrl)}/pin/${encodeURIComponent(pinId)}`);
  if (!response.ok) {
    throw new Error(`pin_fetch_failed: Chain API returned HTTP ${response.status}.`);
  }
  const payload = await response.json() as unknown;
  const root = readObject(payload) ?? {};
  const data = readObject(root.data) ?? {};
  const authorGlobalMetaId = normalizeText(data.globalMetaId)
    || normalizeText(data.global_metaid)
    || normalizeText(data.globalMetaID);
  const authorMetaid = normalizeText(data.metaid) || normalizeText(data.metaId);
  const authorAddress = normalizeText(data.address);
  return {
    pinId,
    path: normalizeText(data.path) || normalizeText(root.path) || null,
    content: selectProtocolPinContent(payload),
    // The pin author is the on-chain signer identity — the settlement gate
    // compares it against the order buyer before any refund leaves the wallet.
    author: authorGlobalMetaId || authorMetaid || authorAddress
      ? { globalMetaId: authorGlobalMetaId, metaid: authorMetaid, address: authorAddress }
      : null,
  };
}

function decimalAmountToSatoshis(value: string): number {
  const amount = normalizeText(value);
  if (!/^\d+(?:\.\d{1,8})?$/.test(amount)) {
    throw new Error('refund_amount_invalid: Refund amount must have at most 8 decimal places.');
  }
  const [wholeRaw, fractionRaw = ''] = amount.split('.');
  const whole = Number.parseInt(wholeRaw || '0', 10);
  const fraction = Number.parseInt(fractionRaw.padEnd(8, '0') || '0', 10);
  const satoshis = whole * 100_000_000 + fraction;
  if (!Number.isSafeInteger(satoshis) || satoshis <= 0) {
    throw new Error('refund_amount_invalid: Paid refund amount must be positive.');
  }
  return satoshis;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => normalizeText(entry))
    .filter(Boolean);
}

async function persistTraceRecord(
  runtimeStateStore: ReturnType<typeof createRuntimeStateStore>,
  trace: SessionTraceRecord,
): Promise<void> {
  await runtimeStateStore.updateState((state) => ({
    ...state,
    traces: [
      trace,
      ...state.traces.filter((entry) => entry.traceId !== trace.traceId),
    ],
  }));
}

function buildProviderSummaryPayload(input: {
  state: RuntimeState;
  presence: LocalSocketPresenceStatus;
  ratingDetails?: Awaited<ReturnType<ReturnType<typeof createRatingDetailStateStore>['read']>>['items'];
  ratingSyncState?: 'ready' | 'sync_error';
  ratingSyncError?: string | null;
}) {
  const snapshot = buildProviderConsoleSnapshot({
    services: input.state.services,
    traces: input.state.traces as unknown as ProviderConsoleTraceRecord[],
    sellerOrders: input.state.sellerOrders,
    ratingDetails: input.ratingDetails,
    ratingSyncState: input.ratingSyncState,
  });

  return {
    identity: input.state.identity
      ? {
          metabotId: input.state.identity.metabotId,
          name: input.state.identity.name,
          globalMetaId: input.state.identity.globalMetaId,
          mvcAddress: input.state.identity.mvcAddress,
        }
      : null,
    presence: input.presence,
    services: snapshot.services,
    recentOrders: snapshot.recentOrders,
    manualActions: snapshot.manualActions,
    totals: snapshot.totals,
    ratingSyncState: input.ratingSyncState === 'sync_error' ? 'sync_error' : 'ready',
    ratingSyncError: normalizeText(input.ratingSyncError) || null,
  };
}

interface InitiatedRefundItem {
  orderId: string;
  role: 'buyer';
  serviceName: string;
  paymentTxid: string | null;
  paymentAmount: string | null;
  paymentCurrency: string | null;
  status: 'refund_pending' | 'refunded';
  failureReason: string | null;
  refundRequestPinId: string | null;
  refundTxid: string | null;
  refundFinalizePinId: string | null;
  blockingReason: string | null;
  refundRequestedAt: number | null;
  refundCompletedAt: number | null;
  counterpartyGlobalMetaId: string | null;
  counterpartyName: string | null;
  coworkSessionId: string | null;
  createdAt: number;
  updatedAt: number;
}

function normalizeTimestamp(value: unknown): number | null {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return null;
  }
  return Math.trunc(numeric);
}

function normalizeTraceTimestamp(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 0;
  }
  if (numeric >= 1_000_000_000 && numeric < 1_000_000_000_000) {
    return Math.trunc(numeric * 1000);
  }
  return Math.trunc(numeric);
}

function getInitiatedRefundSortTimestamp(item: InitiatedRefundItem): number {
  if (item.status === 'refunded') {
    return item.refundCompletedAt ?? item.updatedAt ?? item.createdAt;
  }
  return item.refundRequestedAt ?? item.updatedAt ?? item.createdAt;
}

function compareInitiatedRefundItems(left: InitiatedRefundItem, right: InitiatedRefundItem): number {
  const rankLeft = left.status === 'refund_pending' ? 0 : 1;
  const rankRight = right.status === 'refund_pending' ? 0 : 1;
  if (rankLeft !== rankRight) {
    return rankLeft - rankRight;
  }

  const timeDelta = getInitiatedRefundSortTimestamp(right) - getInitiatedRefundSortTimestamp(left);
  if (timeDelta !== 0) {
    return timeDelta;
  }

  return left.orderId.localeCompare(right.orderId);
}

function buildInitiatedRefundsPayload(input: { state: RuntimeState }): {
  initiatedByMe: InitiatedRefundItem[];
  totalCount: number;
  pendingCount: number;
} {
  const initiatedByMe = input.state.traces
    .map((trace) => {
      const traceRecord = trace as unknown as Record<string, unknown>;
      const order = readObject(traceRecord.order);
      if (!order || normalizeText(order.role) !== 'buyer') {
        return null;
      }

      const status = normalizeText(order.status);
      if (status !== 'refund_pending' && status !== 'refunded') {
        return null;
      }

      const orderId = normalizeText(order.id);
      if (!orderId) {
        return null;
      }

      const createdAt = normalizeTimestamp(traceRecord.createdAt) ?? 0;
      const session = readObject(traceRecord.session) ?? {};
      const refundRequestedAt = normalizeTimestamp(order.refundRequestedAt);
      const refundCompletedAt = normalizeTimestamp(order.refundCompletedAt)
        ?? normalizeTimestamp(order.refundedAt);
      const updatedAt = normalizeTimestamp(order.updatedAt)
        ?? refundCompletedAt
        ?? refundRequestedAt
        ?? createdAt;
      return {
        orderId,
        role: 'buyer',
        serviceName: normalizeText(order.serviceName) || 'Unknown service',
        paymentTxid: normalizeText(order.paymentTxid) || null,
        paymentAmount: normalizeText(order.paymentAmount) || null,
        paymentCurrency: normalizeText(order.paymentCurrency) || null,
        status,
        failureReason: normalizeText(order.failureReason) || null,
        refundRequestPinId: normalizeText(order.refundRequestPinId) || null,
        refundTxid: normalizeText(order.refundTxid) || null,
        refundFinalizePinId: normalizeText(order.refundFinalizePinId) || null,
        blockingReason: normalizeText(order.refundBlockingReason) || null,
        refundRequestedAt,
        refundCompletedAt,
        counterpartyGlobalMetaId: normalizeText(session.peerGlobalMetaId) || null,
        counterpartyName: normalizeText(session.peerName) || null,
        coworkSessionId: normalizeText(order.coworkSessionId) || null,
        createdAt,
        updatedAt,
      } satisfies InitiatedRefundItem;
    })
    .filter((entry): entry is InitiatedRefundItem => Boolean(entry))
    .sort(compareInitiatedRefundItems);

  return {
    initiatedByMe,
    totalCount: initiatedByMe.length,
    pendingCount: initiatedByMe.filter((entry) => entry.status === 'refund_pending').length,
  };
}

function buildProviderRefundsPayload(input: { state: RuntimeState }) {
  const initiated = buildInitiatedRefundsPayload(input);
  const receivedByMe = buildSellerReceivedRefundItems(input.state);
  const sellerPendingCount = receivedByMe.filter((entry) => entry.status !== 'refunded').length;
  return {
    initiatedByMe: initiated.initiatedByMe,
    receivedByMe,
    totalCount: initiated.totalCount + receivedByMe.length,
    pendingCount: initiated.pendingCount + sellerPendingCount,
  };
}

function compareSellerReceivedRefundItems(
  left: SellerReceivedRefundItem,
  right: SellerReceivedRefundItem,
): number {
  const leftRank = left.status === 'refunded' ? 1 : 0;
  const rightRank = right.status === 'refunded' ? 1 : 0;
  if (leftRank !== rightRank) {
    return leftRank - rightRank;
  }
  const delta = right.updatedAt - left.updatedAt;
  if (delta !== 0) {
    return delta;
  }
  return left.orderId.localeCompare(right.orderId);
}

function mergeInitiatedRefundsPayloads(
  payloads: Array<ReturnType<typeof buildInitiatedRefundsPayload>>,
): ReturnType<typeof buildInitiatedRefundsPayload> {
  const initiatedByMe = payloads
    .flatMap((payload) => payload.initiatedByMe)
    .sort(compareInitiatedRefundItems);
  return {
    initiatedByMe,
    totalCount: initiatedByMe.length,
    pendingCount: initiatedByMe.filter((entry) => entry.status === 'refund_pending').length,
  };
}

function mergeProviderRefundsPayloads(
  payloads: Array<ReturnType<typeof buildProviderRefundsPayload>>,
  kind: string,
): ReturnType<typeof buildProviderRefundsPayload> {
  const includeInitiated = kind !== 'received';
  const includeReceived = kind !== 'initiated';
  const initiatedByMe = includeInitiated
    ? payloads.flatMap((payload) => payload.initiatedByMe).sort(compareInitiatedRefundItems)
    : [];
  const receivedByMe = includeReceived
    ? payloads.flatMap((payload) => payload.receivedByMe).sort(compareSellerReceivedRefundItems)
    : [];
  return {
    initiatedByMe,
    receivedByMe,
    totalCount: initiatedByMe.length + receivedByMe.length,
    pendingCount: initiatedByMe.filter((entry) => entry.status === 'refund_pending').length
      + receivedByMe.filter((entry) => entry.status !== 'refunded').length,
  };
}

function buildSellerOrderSelectorError(input: {
  status: 'missing_selector' | 'ambiguous_selector' | 'not_found' | 'ambiguous';
  matches?: SellerOrderRecord[];
}) {
  if (input.status === 'missing_selector') {
    return commandFailed(
      'seller_order_selector_missing',
      'Provide either orderId or paymentTxid to inspect or settle a seller order.'
    );
  }
  if (input.status === 'ambiguous_selector') {
    return commandFailed(
      'seller_order_selector_ambiguous',
      'Use only one seller order selector: orderId or paymentTxid.'
    );
  }
  if (input.status === 'ambiguous') {
    return commandFailed(
      'seller_order_selector_ambiguous',
      `Payment txid matched ${input.matches?.length ?? 0} seller orders. Use orderId instead.`
    );
  }
  return commandFailed('seller_order_not_found', 'No seller order matched the provided selector.');
}

async function readRatingDetailSnapshot(input: {
  ratingDetailStateStore: ReturnType<typeof createRatingDetailStateStore>;
  chainApiBaseUrl?: string;
  now?: () => number;
}): Promise<{
  ratingDetails: Awaited<ReturnType<ReturnType<typeof createRatingDetailStateStore>['read']>>['items'];
  ratingSyncState: 'ready' | 'sync_error';
  ratingSyncError: string | null;
}> {
  const now = input.now ?? Date.now;
  const current = await input.ratingDetailStateStore.read();
  const lastSyncedAt = Number.isFinite(current.lastSyncedAt) ? Number(current.lastSyncedAt) : 0;
  const shouldRefresh = current.items.length === 0 || !lastSyncedAt || now() - lastSyncedAt >= PROVIDER_RATING_SYNC_STALE_MS;

  if (!shouldRefresh) {
    return {
      ratingDetails: current.items,
      ratingSyncState: 'ready',
      ratingSyncError: null,
    };
  }

  try {
    const refreshed = await refreshRatingDetailCacheFromChain({
      store: input.ratingDetailStateStore,
      chainApiBaseUrl: input.chainApiBaseUrl,
      now,
    });
    return {
      ratingDetails: refreshed.state.items,
      ratingSyncState: 'ready',
      ratingSyncError: null,
    };
  } catch (error) {
    return {
      ratingDetails: current.items,
      ratingSyncState: 'sync_error',
      ratingSyncError: error instanceof Error ? error.message : String(error),
    };
  }
}

function readCallRequest(rawInput: Record<string, unknown>) {
  const request = readObject(rawInput.request) ?? rawInput;
  const rawRequest = normalizeText(request.rawRequest);
  const serviceQuery = normalizeText(request.query ?? request.intent ?? rawInput.query ?? rawInput.intent);
  const userTask = normalizeText(request.userTask) || rawRequest || serviceQuery;
  return {
    servicePinId: normalizeText(request.servicePinId),
    providerGlobalMetaId: normalizeText(request.providerGlobalMetaId),
    providerDaemonBaseUrl: normalizeText(request.providerDaemonBaseUrl ?? rawInput.providerDaemonBaseUrl),
    userTask,
    taskContext: normalizeText(request.taskContext),
    rawRequest,
    serviceQuery,
    spendCap: readObject(request.spendCap),
    policyMode: request.policyMode,
    confirmed: request.confirmed === true || rawInput.confirmed === true,
  };
}

function readPrivateChatRequest(rawInput: Record<string, unknown>) {
  let content = normalizeText(rawInput.content);
  if (!content && rawInput.content && typeof rawInput.content === 'object') {
    try {
      content = JSON.stringify(rawInput.content);
    } catch {
      content = '';
    }
  }

  return {
    to: normalizeText(rawInput.to),
    content,
    replyPin: normalizeText(rawInput.replyPin),
    peerChatPublicKey: normalizeText(rawInput.peerChatPublicKey),
  };
}

function readPrivateConversationRequest(rawInput: Record<string, unknown>) {
  return {
    peer: normalizeText(rawInput.peer),
    afterIndex: normalizeConversationAfterIndex(rawInput.afterIndex),
    limit: normalizeConversationLimit(rawInput.limit),
  };
}

function readExecuteServiceRequest(rawInput: Record<string, unknown>) {
  const buyer = readObject(rawInput.buyer) ?? {};
  const request = readObject(rawInput.request) ?? {};
  const payment = readObject(rawInput.payment) ?? {};
  const serviceOrderPinId = normalizeText(payment.serviceOrderPinId) || normalizeText(payment.orderReference);
  const serviceOrderTxids = Array.isArray(payment.serviceOrderTxids)
    ? payment.serviceOrderTxids.map((entry) => normalizeText(entry)).filter(Boolean)
    : [];
  return {
    traceId: normalizeText(rawInput.traceId),
    externalConversationId: normalizeText(rawInput.externalConversationId),
    servicePinId: normalizeText(rawInput.servicePinId),
    providerGlobalMetaId: normalizeText(rawInput.providerGlobalMetaId),
    buyer: {
      host: normalizeText(buyer.host),
      globalMetaId: normalizeText(buyer.globalMetaId),
      name: normalizeText(buyer.name),
    },
    request: {
      userTask: normalizeText(request.userTask),
      taskContext: normalizeText(request.taskContext),
    },
    payment: {
      paymentTxid: normalizeText(payment.paymentTxid) || null,
      paymentCommitTxid: normalizeText(payment.paymentCommitTxid) || null,
      paymentChain: normalizeText(payment.paymentChain) || null,
      paymentAmount: normalizeText(payment.paymentAmount),
      paymentCurrency: normalizeText(payment.paymentCurrency),
      settlementKind: normalizeText(payment.settlementKind) || null,
      mrc20Ticker: normalizeText(payment.mrc20Ticker) || null,
      mrc20Id: normalizeText(payment.mrc20Id) || null,
      orderReference: normalizeText(payment.orderReference) || serviceOrderPinId || null,
      serviceOrderPinId: serviceOrderPinId || null,
      serviceOrderTxid: normalizeText(payment.serviceOrderTxid) || serviceOrderTxids[0] || null,
      serviceOrderTxids,
    },
  };
}

function readServiceRateRequest(rawInput: Record<string, unknown>) {
  const request = readObject(rawInput.request) ?? rawInput;
  const rawRate = request.rate;
  const parsedRate = typeof rawRate === 'number'
    ? rawRate
    : Number.parseInt(normalizeText(rawRate), 10);
  return {
    traceId: normalizeText(request.traceId),
    rate: Number.isFinite(parsedRate) ? Math.trunc(parsedRate) : NaN,
    comment: normalizeText(request.comment),
  };
}

function buildServiceRatingFollowupMessage(comment: string): string {
  return normalizeText(comment);
}

function isSuccessfulCommandEnvelope(value: unknown): value is {
  ok: true;
  data: Record<string, unknown>;
} {
  return Boolean(value && typeof value === 'object' && (value as { ok?: unknown }).ok === true);
}

function isManualActionEnvelope(value: unknown): value is {
  ok: false;
  state: 'manual_action_required';
  code?: unknown;
  message?: unknown;
  localUiUrl?: unknown;
} {
  return Boolean(
    value
    && typeof value === 'object'
    && (value as { ok?: unknown }).ok === false
    && (value as { state?: unknown }).state === 'manual_action_required'
  );
}

function isFailedCommandEnvelope(value: unknown): value is {
  ok: false;
  code?: unknown;
  message?: unknown;
} {
  return Boolean(value && typeof value === 'object' && (value as { ok?: unknown }).ok === false);
}

async function fetchRemoteAvailableServices(
  providerDaemonBaseUrl: string
): Promise<{ services: Array<Record<string, unknown>> } | MetabotCommandResult<unknown>> {
  try {
    const response = await fetch(`${providerDaemonBaseUrl}/api/network/services?online=true`);
    const payload = await response.json() as unknown;
    if (!response.ok) {
      return commandFailed('remote_directory_unreachable', `Remote service directory returned HTTP ${response.status}.`);
    }
    if (!isSuccessfulCommandEnvelope(payload)) {
      if (isManualActionEnvelope(payload)) {
        return commandManualActionRequired(
          normalizeText(payload.code) || 'remote_directory_manual_action_required',
          normalizeText(payload.message) || 'Remote directory requires manual action.',
          normalizeText(payload.localUiUrl) || undefined
        );
      }
      if (isFailedCommandEnvelope(payload)) {
        return commandFailed(
          normalizeText(payload.code) || 'remote_directory_unavailable',
          normalizeText(payload.message) || 'Remote directory is unavailable.'
        );
      }
      return commandFailed('remote_directory_invalid_response', 'Remote directory returned an invalid command envelope.');
    }

    const services = Array.isArray(payload.data.services)
      ? payload.data.services
        .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
        .filter((entry) => entry.online === true)
      : [];
    return { services };
  } catch (error) {
    return commandFailed(
      'remote_directory_unreachable',
      error instanceof Error ? error.message : String(error)
    );
  }
}

async function readDirectorySeeds(directorySeedsPath: string): Promise<Array<{ baseUrl: string; label: string | null; executeToken: string | null }>> {
  let payload: unknown;
  try {
    payload = JSON.parse(await fs.readFile(directorySeedsPath, 'utf8')) as unknown;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw error;
  }

  const providers = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as { providers?: unknown })?.providers)
      ? (payload as { providers: unknown[] }).providers
      : [];

  const seen = new Set<string>();
  const normalizedProviders = [];
  for (const provider of providers) {
    const entry = readObject(provider);
    const baseUrl = normalizeText(entry?.baseUrl);
    if (!baseUrl || seen.has(baseUrl)) {
      continue;
    }
    seen.add(baseUrl);
    normalizedProviders.push({
      baseUrl,
      label: normalizeText(entry?.label) || null,
      executeToken: normalizeText(entry?.executeToken) || null,
    });
  }
  return normalizedProviders;
}

async function writeDirectorySeeds(
  directorySeedsPath: string,
  providers: Array<{ baseUrl: string; label: string | null; executeToken: string | null }>
): Promise<void> {
  await fs.mkdir(path.dirname(directorySeedsPath), { recursive: true });
  await fs.writeFile(
    directorySeedsPath,
    `${JSON.stringify({
      providers: providers.map((entry) => ({
        baseUrl: entry.baseUrl,
        label: entry.label,
        // Keep seed files clean: the shared secret is only written when set.
        ...(entry.executeToken ? { executeToken: entry.executeToken } : {}),
      })),
    }, null, 2)}\n`,
    'utf8'
  );
}

function sortDirectorySeeds(
  providers: Array<{ baseUrl: string; label: string | null; executeToken: string | null }>
): Array<{ baseUrl: string; label: string | null; executeToken: string | null }> {
  return [...providers].sort((left, right) => left.baseUrl.localeCompare(right.baseUrl));
}

function dedupeServices(services: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  const deduped = new Map<string, Record<string, unknown>>();

  for (const service of services) {
    const key = [
      normalizeText(service.providerGlobalMetaId),
      normalizeText(service.servicePinId || service.sourceServicePinId),
    ].join('::');
    if (!key || deduped.has(key)) {
      continue;
    }
    deduped.set(key, service);
  }

  return [...deduped.values()].sort((left, right) => {
    const leftUpdatedAt = Number(left.updatedAt ?? 0);
    const rightUpdatedAt = Number(right.updatedAt ?? 0);
    return rightUpdatedAt - leftUpdatedAt;
  });
}

async function enrichServicesWithProviderChatPublicKeys(input: {
  services: Array<Record<string, unknown>>;
  resolvePeerChatPublicKey?: (globalMetaId: string) => Promise<string | null>;
}): Promise<Array<Record<string, unknown>>> {
  if (!input.resolvePeerChatPublicKey) {
    return input.services;
  }

  const chatKeyByProvider = new Map<string, string | null>();
  const enriched = [];
  for (const service of input.services) {
    const providerGlobalMetaId = normalizeText(service.providerGlobalMetaId ?? service.globalMetaId);
    const existingChatKey = normalizeText(service.providerChatPublicKey ?? service.chatPublicKey);
    if (!providerGlobalMetaId || existingChatKey) {
      enriched.push(existingChatKey ? { ...service, providerChatPublicKey: existingChatKey } : service);
      continue;
    }

    if (!chatKeyByProvider.has(providerGlobalMetaId)) {
      try {
        chatKeyByProvider.set(
          providerGlobalMetaId,
          normalizeText(await input.resolvePeerChatPublicKey(providerGlobalMetaId)) || null,
        );
      } catch {
        chatKeyByProvider.set(providerGlobalMetaId, null);
      }
    }

    const providerChatPublicKey = chatKeyByProvider.get(providerGlobalMetaId);
    enriched.push(providerChatPublicKey ? { ...service, providerChatPublicKey } : service);
  }
  return enriched;
}

function normalizeEpochSeconds(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return null;
  }

  // Accept either second-based or millisecond-based timestamps.
  if (value > 1e12) {
    return Math.floor(value / 1000);
  }
  return Math.floor(value);
}

function dedupeOnlineBotsFromServices(
  services: Array<Record<string, unknown>>,
  limit: number,
  nowMs: number = Date.now(),
): Array<Record<string, unknown>> {
  const byGlobalMetaId = new Map<string, { lastSeenSec: number | null }>();

  for (const service of services) {
    const globalMetaId = normalizeText(service.providerGlobalMetaId);
    if (!globalMetaId) {
      continue;
    }

    const online = service.online !== false;
    if (!online) {
      continue;
    }

    const lastSeenSec = normalizeEpochSeconds(
      Number.isFinite(Number(service.lastSeenSec))
        ? Number(service.lastSeenSec)
        : Number(service.updatedAt),
    );
    const existing = byGlobalMetaId.get(globalMetaId);
    if (!existing) {
      byGlobalMetaId.set(globalMetaId, { lastSeenSec });
      continue;
    }
    if ((lastSeenSec ?? -Infinity) > (existing.lastSeenSec ?? -Infinity)) {
      byGlobalMetaId.set(globalMetaId, { lastSeenSec });
    }
  }

  const nowSec = Math.floor(nowMs / 1000);
  return [...byGlobalMetaId.entries()]
    .sort((left, right) => {
      const leftSeen = left[1].lastSeenSec ?? -Infinity;
      const rightSeen = right[1].lastSeenSec ?? -Infinity;
      if (leftSeen !== rightSeen) {
        return rightSeen - leftSeen;
      }
      return left[0].localeCompare(right[0]);
    })
    .slice(0, limit)
    .map(([globalMetaId, entry]) => ({
      globalMetaId,
      lastSeenAt: entry.lastSeenSec ? entry.lastSeenSec * 1000 : 0,
      lastSeenAgoSeconds: entry.lastSeenSec ? Math.max(0, nowSec - entry.lastSeenSec) : 0,
      deviceCount: 1,
      online: true,
    }));
}

async function fetchSeededDirectoryServices(directorySeedsPath: string): Promise<Array<Record<string, unknown>>> {
  const seeds = await readDirectorySeeds(directorySeedsPath);
  const mergedServices: Array<Record<string, unknown>> = [];

  for (const seed of seeds) {
    const remoteDirectory = await fetchRemoteAvailableServices(seed.baseUrl);
    if ('ok' in remoteDirectory) {
      continue;
    }

    for (const service of remoteDirectory.services) {
      mergedServices.push({
        ...service,
        providerDaemonBaseUrl: normalizeText(service.providerDaemonBaseUrl) || seed.baseUrl,
        directorySeedLabel: seed.label,
        online: service.online !== false,
      });
    }
  }

  return dedupeServices(mergedServices);
}

async function executeRemoteServiceCall(input: {
  providerDaemonBaseUrl: string;
  traceId: string;
  externalConversationId: string;
  servicePinId: string;
  providerGlobalMetaId: string;
  buyer: RuntimeIdentityRecord;
  payment: A2AOrderPaymentResult;
  executeToken?: string | null;
  request: {
    userTask: string;
    taskContext: string;
  };
}): Promise<MetabotCommandResult<Record<string, unknown>>> {
  try {
    const executeToken = normalizeText(input.executeToken);
    const response = await fetch(`${input.providerDaemonBaseUrl}/api/services/execute`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(executeToken ? { authorization: `Bearer ${executeToken}` } : {}),
      },
      body: JSON.stringify({
        traceId: input.traceId,
        externalConversationId: input.externalConversationId,
        servicePinId: input.servicePinId,
        providerGlobalMetaId: input.providerGlobalMetaId,
        buyer: {
          host: 'local-runtime',
          globalMetaId: input.buyer.globalMetaId,
          name: input.buyer.name,
        },
        payment: {
          paymentTxid: input.payment.paymentTxid || null,
          paymentCommitTxid: input.payment.paymentCommitTxid || null,
          paymentChain: input.payment.paymentChain || null,
          paymentAmount: input.payment.paymentAmount,
          paymentCurrency: input.payment.paymentCurrency,
          settlementKind: input.payment.settlementKind,
          orderReference: input.payment.orderReference || null,
          serviceOrderPinId: input.payment.serviceOrderPinId || null,
          serviceOrderTxid: input.payment.serviceOrderTxid || null,
          serviceOrderTxids: input.payment.serviceOrderTxids || [],
        },
        request: input.request,
      }),
    });
    const payload = await response.json() as unknown;
    if (!response.ok) {
      return commandFailed('remote_execution_failed', `Remote execution returned HTTP ${response.status}.`);
    }
    if (isSuccessfulCommandEnvelope(payload)) {
      return commandSuccess(payload.data);
    }
    if (isManualActionEnvelope(payload)) {
      return commandManualActionRequired(
        normalizeText(payload.code) || 'remote_execution_manual_action_required',
        normalizeText(payload.message) || 'Remote execution requires manual action.',
        normalizeText(payload.localUiUrl) || undefined
      );
    }
    if (isFailedCommandEnvelope(payload)) {
      return commandFailed(
        normalizeText(payload.code) || 'remote_execution_failed',
        normalizeText(payload.message) || 'Remote execution failed.'
      );
    }
    return commandFailed('remote_execution_invalid_response', 'Remote execution returned an invalid command envelope.');
  } catch (error) {
    return commandFailed(
      'remote_execution_failed',
      error instanceof Error ? error.message : String(error)
    );
  }
}

async function persistSessionMutation(
  sessionStateStore: ReturnType<typeof createSessionStateStore>,
  mutation: {
    session: A2ASessionRecord;
    taskRun: A2ATaskRunRecord;
    event: string;
  },
) {
  await sessionStateStore.writeSession(mutation.session);
  await sessionStateStore.writeTaskRun(mutation.taskRun);

  const publicStatus = resolvePublicStatus({ event: mutation.event });
  await sessionStateStore.appendPublicStatusSnapshots([
    {
      sessionId: mutation.session.sessionId,
      taskRunId: mutation.taskRun.runId,
      status: publicStatus.status,
      mapped: publicStatus.mapped,
      rawEvent: publicStatus.rawEvent ?? null,
      resolvedAt: mutation.session.updatedAt,
    },
  ]);

  return publicStatus;
}

async function appendA2ATranscriptItems(
  sessionStateStore: ReturnType<typeof createSessionStateStore>,
  items: Array<{
    id: string;
    sessionId: string;
    taskRunId?: string | null;
    timestamp: number;
    type: string;
    sender: 'caller' | 'provider' | 'system';
    content: string;
    artifacts?: A2ADeliveryArtifact[];
    metadata?: Record<string, unknown> | null;
  }>,
): Promise<void> {
  const normalizedItems = items
    .map((item) => ({
      ...item,
      id: normalizeText(item.id),
      sessionId: normalizeText(item.sessionId),
      taskRunId: normalizeText(item.taskRunId) || null,
      type: normalizeText(item.type) || 'message',
      content: normalizeText(item.content),
    }))
    .filter((item) => (
      item.id
      && item.sessionId
      && (item.content || (Array.isArray(item.artifacts) && item.artifacts.length > 0))
    ));

  if (!normalizedItems.length) {
    return;
  }

  await sessionStateStore.appendTranscriptItems(normalizedItems);
}

async function readOptionalUtf8(filePath: string | null | undefined): Promise<string | null> {
  const normalizedPath = normalizeText(filePath);
  if (!normalizedPath) {
    return null;
  }
  try {
    return await fs.readFile(normalizedPath, 'utf8');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

function extractTraceResult(input: {
  transcriptItems: Array<{
    timestamp: number;
    sender: 'caller' | 'provider' | 'system';
    content: string;
    metadata?: Record<string, unknown> | null;
  }>;
}): {
  resultText: string | null;
  resultObservedAt: number | null;
  resultDeliveryPinId: string | null;
} {
  for (let index = input.transcriptItems.length - 1; index >= 0; index -= 1) {
    const item = input.transcriptItems[index];
    if (item.sender !== 'provider') {
      continue;
    }
    const content = normalizeText(item.content);
    if (!content) {
      continue;
    }
    const metadata = item.metadata ?? null;
    const deliveryPinId = normalizeText(metadata?.deliveryPinId);
    const publicStatus = normalizeText(metadata?.publicStatus);
    const event = normalizeText(metadata?.event);
    const looksLikeCompletedResult = Boolean(
      deliveryPinId
      || publicStatus === 'completed'
      || event === 'provider_completed'
    );
    if (!looksLikeCompletedResult) {
      continue;
    }
    return {
      resultText: content,
      resultObservedAt: Number.isFinite(item.timestamp) ? normalizeTraceTimestamp(item.timestamp) : null,
      resultDeliveryPinId: deliveryPinId || null,
    };
  }

  return {
    resultText: null,
    resultObservedAt: null,
    resultDeliveryPinId: null,
  };
}

function extractTraceRatingRequest(input: {
  transcriptItems: Array<{
    timestamp: number;
    sender: 'caller' | 'provider' | 'system';
    content: string;
    metadata?: Record<string, unknown> | null;
  }>;
}): {
  ratingRequestText: string | null;
  ratingRequestedAt: number | null;
} {
  for (let index = input.transcriptItems.length - 1; index >= 0; index -= 1) {
    const item = input.transcriptItems[index];
    if (item.sender !== 'provider') {
      continue;
    }
    const content = normalizeText(item.content);
    if (!content) {
      continue;
    }
    const metadata = item.metadata ?? null;
    if (metadata?.needsRating !== true) {
      continue;
    }
    return {
      ratingRequestText: content,
      ratingRequestedAt: Number.isFinite(item.timestamp) ? normalizeTraceTimestamp(item.timestamp) : null,
    };
  }

  return {
    ratingRequestText: null,
    ratingRequestedAt: null,
  };
}

function extractTraceRatingClosure(input: {
  trace: ReturnType<typeof buildSessionTrace>;
  transcriptItems: Array<{
    timestamp: number;
    sender: 'caller' | 'provider' | 'system';
    type: string;
    content: string;
    metadata?: Record<string, unknown> | null;
  }>;
  ratingDetail?: {
    pinId: string;
    rate: number;
    comment: string | null;
    createdAt: number | null;
  } | null;
}): {
  ratingRequested: boolean;
  ratingPublished: boolean;
  ratingPinId: string | null;
  ratingValue: number | null;
  ratingComment: string | null;
  ratingCreatedAt: number | null;
  ratingMessageSent: boolean | null;
  ratingMessagePinId: string | null;
  ratingMessageError: string | null;
  tStageCompleted: boolean;
} {
  let ratingPublished = Boolean(input.ratingDetail);
  let ratingPinId = normalizeText(input.ratingDetail?.pinId) || null;
  let ratingValue = Number.isFinite(input.ratingDetail?.rate)
    ? Number(input.ratingDetail?.rate)
    : null;
  let ratingComment = normalizeText(input.ratingDetail?.comment) || null;
  let ratingCreatedAt = Number.isFinite(input.ratingDetail?.createdAt)
    ? normalizeTraceTimestamp(input.ratingDetail?.createdAt)
    : null;
  let ratingMessageSent: boolean | null = null;
  let ratingMessagePinId: string | null = null;
  let ratingMessageError: string | null = null;

  for (let index = input.transcriptItems.length - 1; index >= 0; index -= 1) {
    const item = input.transcriptItems[index];
    const metadata = item.metadata ?? null;
    const metadataEvent = normalizeText(metadata?.event);
    const type = normalizeText(item.type);
    const content = normalizeText(item.content);
    const metadataPinId = normalizeText(metadata?.ratingPinId) || null;
    const metadataRate = Number.parseInt(normalizeText(metadata?.rate), 10);

    if (!ratingPinId && metadataPinId) {
      ratingPinId = metadataPinId;
      ratingPublished = true;
    }
    if (ratingValue === null && Number.isFinite(metadataRate)) {
      ratingValue = metadataRate;
    }
    if (!ratingComment && type === 'rating' && content) {
      ratingComment = content;
    }
    if (!ratingCreatedAt && type === 'rating' && Number.isFinite(item.timestamp)) {
      ratingCreatedAt = normalizeTraceTimestamp(item.timestamp);
    }

    if (type === 'rating' || metadataEvent === 'service_rating_published') {
      ratingPublished = ratingPublished || Boolean(metadataPinId || content);
      if (typeof metadata?.ratingMessageSent === 'boolean' && ratingMessageSent === null) {
        ratingMessageSent = metadata.ratingMessageSent;
      }
      if (!ratingMessagePinId) {
        ratingMessagePinId = normalizeText(metadata?.ratingMessagePinId) || null;
      }
      if (!ratingMessageError) {
        ratingMessageError = normalizeText(metadata?.ratingMessageError) || null;
      }
    }

    if (metadataEvent === 'service_rating_message_sent') {
      ratingPublished = true;
      ratingMessageSent = true;
      ratingMessagePinId = normalizeText(metadata?.ratingMessagePinId) || ratingMessagePinId;
      if (!ratingComment && content) {
        ratingComment = stripRatingReceiptText(content) || content;
      }
    }

    if (metadataEvent === 'service_rating_message_failed') {
      ratingPublished = true;
      if (ratingMessageSent === null) {
        ratingMessageSent = false;
      }
      ratingMessageError = normalizeText(metadata?.ratingMessageError) || content || ratingMessageError;
    }
  }

  const ratingRequest = extractTraceRatingRequest({ transcriptItems: input.transcriptItems });
  return {
    ratingRequested: Boolean(ratingRequest.ratingRequestText),
    ratingPublished,
    ratingPinId,
    ratingValue,
    ratingComment,
    ratingCreatedAt,
    ratingMessageSent,
    ratingMessagePinId,
    ratingMessageError,
    tStageCompleted: ratingPublished,
  };
}

function readTranscriptMetadata(item: {
  metadata?: Record<string, unknown> | null;
}): Record<string, unknown> {
  return item.metadata && typeof item.metadata === 'object' && !Array.isArray(item.metadata)
    ? item.metadata
    : {};
}

function normalizedMetadataValue(
  item: { metadata?: Record<string, unknown> | null },
  key: string,
): string {
  return normalizeText(readTranscriptMetadata(item)[key]);
}

function normalizePinOrTxReference(value: unknown): string {
  const text = normalizeText(value).toLowerCase();
  const txid = normalizeChainTxid(text);
  if (!txid) return '';
  return text.endsWith('i0') ? `${txid}i0` : txid;
}

function readTranscriptNestedMetadataValue(
  item: { metadata?: Record<string, unknown> | null },
  objectKey: string,
  valueKey: string,
): string {
  const metadata = readTranscriptMetadata(item);
  const nested = metadata[objectKey];
  if (!nested || typeof nested !== 'object' || Array.isArray(nested)) {
    return '';
  }
  return normalizeText((nested as Record<string, unknown>)[valueKey]);
}

function transcriptItemsShareOrderReference(
  legacyItem: A2ATranscriptItemRecord,
  unifiedItem: A2ATranscriptItemRecord,
): boolean {
  const keys = ['orderTxid', 'paymentTxid', 'txid', 'pinId', 'deliveryPinId', 'ratingPinId'];
  return keys.some((key) => {
    const left = normalizedMetadataValue(legacyItem, key);
    const right = normalizedMetadataValue(unifiedItem, key);
    return Boolean(left && right && left === right);
  });
}

function extractRatingPinIdFromText(value: unknown): string | null {
  const match = normalizeText(value).match(/\b([0-9a-f]{64}i\d+)\b/iu);
  return match?.[1]?.toLowerCase() ?? null;
}

function stripRatingReceiptText(value: unknown): string {
  return stripOrderProtocolBubblePrefix(normalizeText(value))
    .split(/\r?\n/u)
    .filter((line) => !/^\s*order\s+pin\s+id\s*[:：=]/iu.test(line))
    .join('\n')
    .replace(/\n+\s*我的评分已记录在链上[\s\S]*$/u, '')
    .trim();
}

function isLocalRatingPublicationItem(item: A2ATranscriptItemRecord): boolean {
  const metadata = readTranscriptMetadata(item);
  const metadataEvent = normalizeText(metadata.event);
  const ratingPinId = normalizeText(metadata.ratingPinId);
  return Boolean(
    ratingPinId
    && (item.type === 'rating' || metadataEvent === 'service_rating_published')
  );
}

function chainTranscriptConfirmsLocalRatingPublication(
  localItem: A2ATranscriptItemRecord,
  chainItems: A2ATranscriptItemRecord[],
): boolean {
  const localMetadata = readTranscriptMetadata(localItem);
  const localRatingPinId = normalizePinOrTxReference(localMetadata.ratingPinId);
  const localRatingMessagePinId = normalizePinOrTxReference(localMetadata.ratingMessagePinId);
  if (!localRatingPinId && !localRatingMessagePinId) {
    return false;
  }

  return chainItems.some((item) => {
    const metadata = readTranscriptMetadata(item);
    const rawContent = normalizeText(metadata.rawContent) || normalizeText(item.content);
    const chainRatingPinId = normalizePinOrTxReference(metadata.ratingPinId)
      || normalizePinOrTxReference(extractRatingPinIdFromText(rawContent));
    const chainMessagePinId = normalizePinOrTxReference(metadata.pinId)
      || normalizePinOrTxReference(item.id);
    return Boolean(
      (localRatingPinId && chainRatingPinId === localRatingPinId)
      || (localRatingMessagePinId && chainMessagePinId === localRatingMessagePinId)
    );
  });
}

function transcriptItemMatchesTraceOrder(
  item: A2ATranscriptItemRecord,
  trace: ReturnType<typeof buildSessionTrace>,
): boolean {
  const orderTxid = normalizeChainTxid(trace.order?.orderTxid)
    || normalizeChainTxid(trace.order?.orderPinId)
    || (Array.isArray(trace.order?.orderTxids)
      ? trace.order.orderTxids.map((entry) => normalizeChainTxid(entry)).find(Boolean)
      : '')
    || '';
  const paymentTxid = normalizeText(trace.order?.paymentTxid);
  const serviceOrderPinId = normalizeText(trace.order?.serviceOrderPinId)
    || normalizeText(trace.order?.orderReference);
  const servicePinId = normalizeText(trace.order?.serviceId)
    || normalizeText(trace.a2a?.servicePinId);
  if (!orderTxid && !serviceOrderPinId && !paymentTxid && !servicePinId) {
    return true;
  }

  const metadata = readTranscriptMetadata(item);
  const rawContent = normalizeText(metadata.rawContent) || normalizeText(item.content);
  const delivery = parseDeliveryMessage(rawContent);
  const needsRating = parseNeedsRatingMessage(rawContent);
  const orderEnd = parseOrderEndMessage(rawContent);
  const status = parseOrderStatusMessage(rawContent);
  const itemOrderTxid = normalizeChainTxid(metadata.orderTxid)
    || normalizeChainTxid(metadata.txid)
    || normalizeChainTxid(metadata.pinId)
    || normalizeChainTxid(delivery?.orderTxid)
    || normalizeChainTxid(needsRating?.orderTxid)
    || normalizeChainTxid(orderEnd?.orderTxid)
    || normalizeChainTxid(status?.orderTxid);
  const itemServiceOrderPinId = normalizeText(metadata.serviceOrderPinId)
    || normalizeText(metadata.orderPinId)
    || normalizeText(delivery?.serviceOrderPinId)
    || normalizeText(needsRating?.orderPinId)
    || normalizeText(orderEnd?.orderPinId)
    || normalizeText(status?.orderPinId);
  const itemPaymentTxid = normalizeText(metadata.paymentTxid)
    || normalizeText(delivery?.paymentTxid)
    || readTranscriptNestedMetadataValue(item, 'deliveryPayload', 'paymentTxid');
  const itemServicePinId = normalizeText(metadata.servicePinId)
    || normalizeText(delivery?.servicePinId)
    || readTranscriptNestedMetadataValue(item, 'deliveryPayload', 'servicePinId');

  return Boolean(
    (serviceOrderPinId && itemServiceOrderPinId === serviceOrderPinId)
    || (orderTxid && itemOrderTxid === orderTxid)
    || (paymentTxid && itemPaymentTxid === paymentTxid)
    || (!orderTxid && !paymentTxid && servicePinId && itemServicePinId === servicePinId)
  );
}

function filterTranscriptItemsForTraceOrder(
  trace: ReturnType<typeof buildSessionTrace>,
  items: A2ATranscriptItemRecord[] | null | undefined,
): A2ATranscriptItemRecord[] {
  return (items ?? [])
    .filter((item) => normalizeText(item.id) && normalizeText(item.content))
    .filter((item) => transcriptItemMatchesTraceOrder(item, trace));
}

function deriveA2AStatusFromTranscript(input: {
  trace: ReturnType<typeof buildSessionTrace>;
  transcriptItems: A2ATranscriptItemRecord[];
  publicStatusSnapshots: Array<{
    status?: string | null;
    rawEvent?: string | null;
  }>;
}): NonNullable<ReturnType<typeof buildSessionTrace>['a2a']> | null {
  const base = input.trace.a2a;
  if (!base) {
    return null;
  }
  const latestSnapshot = input.publicStatusSnapshots.at(-1) ?? null;
  let publicStatus = normalizeText(latestSnapshot?.status) || normalizeText(base.publicStatus) || null;
  let latestEvent = normalizeText(latestSnapshot?.rawEvent) || normalizeText(base.latestEvent) || null;
  let taskRunState = normalizeText(base.taskRunState) || null;

  for (let index = input.transcriptItems.length - 1; index >= 0; index -= 1) {
    const item = input.transcriptItems[index];
    const type = normalizeText(item.type).toLowerCase();
    const metadata = readTranscriptMetadata(item);
    const metadataStatus = normalizeText(metadata.publicStatus);
    const metadataEvent = normalizeText(metadata.event);
    const protocolTag = normalizeText(metadata.protocolTag).toUpperCase();
    const endReason = normalizeText(metadata.endReason);
    const endState = normalizeText(metadata.endState);

    if (type === 'order_end' || protocolTag === 'ORDER_END') {
      publicStatus = endState || (isRemoteFailureReason(endReason) ? 'remote_failed' : 'completed');
      latestEvent = publicStatus === 'remote_failed' ? 'provider_failed' : 'provider_completed';
      taskRunState = publicStatus === 'remote_failed' ? 'failed' : 'completed';
      break;
    }

    if (metadataStatus === 'completed' || type === 'delivery') {
      publicStatus = 'completed';
      latestEvent = metadataEvent || 'provider_completed';
      taskRunState = 'completed';
      break;
    }

    if (metadata.needsRating === true || type === 'needs_rating' || protocolTag === 'NEEDSRATING') {
      publicStatus = 'completed';
      latestEvent = 'provider_completed';
      taskRunState = 'completed';
      break;
    }
  }

  return {
    ...base,
    publicStatus,
    latestEvent,
    taskRunState,
  };
}

function withDerivedPublicStatusSnapshot(input: {
  snapshots: Array<Record<string, unknown>>;
  a2a: NonNullable<ReturnType<typeof buildSessionTrace>['a2a']> | null;
  sessionId: string | null;
  taskRunId: string | null;
  observedAt: number | null;
}): Array<Record<string, unknown>> {
  const status = normalizeText(input.a2a?.publicStatus);
  const sessionId = normalizeText(input.sessionId ?? input.a2a?.sessionId);
  if (!status || !sessionId) {
    return input.snapshots;
  }
  const latest = input.snapshots.at(-1);
  if (normalizeText(latest?.status) === status) {
    return input.snapshots;
  }
  return [
    ...input.snapshots,
    {
      sessionId,
      taskRunId: normalizeText(input.taskRunId ?? input.a2a?.taskRunId) || null,
      status,
      mapped: true,
      rawEvent: normalizeText(input.a2a?.latestEvent) || 'unified_a2a_order_history',
      resolvedAt: input.observedAt ?? Date.now(),
    },
  ];
}

function mergeLegacyTranscriptWithUnifiedChainMessages(input: {
  transcriptItems: A2ATranscriptItemRecord[];
  unifiedTranscriptItems?: A2ATranscriptItemRecord[] | null;
  chainTranscriptItems?: A2ATranscriptItemRecord[] | null;
}): A2ATranscriptItemRecord[] {
  const chainTranscriptItems = (input.chainTranscriptItems ?? [])
    .filter((item) => normalizeText(item.id) && normalizeText(item.content));
  if (chainTranscriptItems.length > 0) {
    const merged = chainTranscriptItems.slice();
    const existingIds = new Set(merged.map((item) => item.id));
    for (const item of input.transcriptItems) {
      if (
        existingIds.has(item.id)
        || !isLocalRatingPublicationItem(item)
        || !chainTranscriptConfirmsLocalRatingPublication(item, chainTranscriptItems)
      ) {
        continue;
      }
      existingIds.add(item.id);
      merged.push(item);
    }
    return merged.sort((left, right) => (
      normalizeTraceTimestamp(left.timestamp) - normalizeTraceTimestamp(right.timestamp)
    ));
  }

  const unifiedItems = (input.unifiedTranscriptItems ?? [])
    .filter((item) => normalizeText(item.id) && normalizeText(item.content));
  const unifiedOrders = unifiedItems
    .filter((item) => item.sender === 'caller' && item.type === 'order' && normalizeText(item.content));
  if (!unifiedItems.length) {
    return input.transcriptItems;
  }

  const usedUnifiedIds = new Set<string>();
  const merged = input.transcriptItems.map((item) => {
    const canReplace = item.sender === 'caller' && (
      item.type === 'user_task'
      || item.type === 'order'
      || item.type === 'message'
    );
    if (!canReplace) {
      return item;
    }
    const replacement = unifiedOrders.find((candidate) => (
      !usedUnifiedIds.has(candidate.id)
      && transcriptItemsShareOrderReference(item, candidate)
    ));
    if (!replacement) {
      return item;
    }
    usedUnifiedIds.add(replacement.id);
    return {
      ...item,
      timestamp: normalizeTraceTimestamp(replacement.timestamp) || item.timestamp,
      type: replacement.type,
      content: replacement.content,
      metadata: {
        ...readTranscriptMetadata(item),
        ...readTranscriptMetadata(replacement),
        legacyContent: item.content,
        legacyType: item.type,
        legacyId: item.id,
      },
    };
  });

  const existingIds = new Set(merged.map((item) => item.id));
  for (const item of unifiedItems) {
    if (usedUnifiedIds.has(item.id) || existingIds.has(item.id)) {
      continue;
    }
    merged.push(item);
  }

  return merged.sort((left, right) => (
    normalizeTraceTimestamp(left.timestamp) - normalizeTraceTimestamp(right.timestamp)
  ));
}

interface ScopedPrivateHistoryProjection {
  transcriptItems: A2ATranscriptItemRecord[];
  localName: string | null;
  localAvatar: string | null;
  peerName: string | null;
  peerAvatar: string | null;
}

function normalizeChainTxid(value: unknown): string {
  const normalized = normalizeText(value).replace(/i\d+$/iu, '').toLowerCase();
  return /^[0-9a-f]{64}$/iu.test(normalized) ? normalized : '';
}

function normalizeMessageProtocolTag(content: string): string {
  const trimmed = String(content || '').trim();
  if (/^\[ORDER\]/iu.test(trimmed)) return 'ORDER';
  if (parseOrderStatusMessage(trimmed)) return 'ORDER_STATUS';
  if (parseDeliveryMessage(trimmed)) return 'DELIVERY';
  if (parseNeedsRatingMessage(trimmed)) return 'NeedsRating';
  if (parseOrderEndMessage(trimmed)) return 'ORDER_END';
  return '';
}

function stripOrderProtocolBubblePrefix(content: string): string {
  return String(content || '').replace(/^\[[A-Za-z_]+(?::[0-9a-fA-F]{64})?(?:\s+[A-Za-z0-9_-]+)?\]\s*/u, '').trim();
}

function extractOrderLineValue(content: string, label: string): string {
  const escapedLabel = label.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  const match = String(content || '').match(new RegExp(`(?:^|\\n)\\s*${escapedLabel}\\s*[:：=]\\s*([^\\n]+)`, 'iu'));
  return normalizeText(match?.[1]);
}

function extractOrderReferenceLineValue(content: string): string {
  return normalizeText(extractOrderLineValue(content, 'order id'))
    || normalizeText(extractOrderLineValue(content, 'order reference'))
    || normalizeText(extractOrderLineValue(content, 'order pin id'));
}

function extractOrderAmountLine(content: string): { amount: string; currency: string } {
  const match = String(content || '').match(/(?:^|\n)\s*支付金额\s+([0-9]+(?:\.[0-9]+)?)\s+([A-Za-z0-9._-]+)/iu);
  return {
    amount: normalizeText(match?.[1]),
    currency: normalizeText(match?.[2]).toUpperCase(),
  };
}

function normalizePaymentAmountForCompare(value: unknown): string {
  const normalized = normalizeText(value);
  if (!normalized) return '';
  const numeric = Number(normalized);
  return Number.isFinite(numeric) ? numeric.toFixed(8).replace(/\.?0+$/u, '') : normalized;
}

function readChatUserName(value: unknown): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  return normalizeText(record.name)
    || normalizeText(record.nickname)
    || normalizeText(record.nickName)
    || null;
}

function readChatUserAvatar(value: unknown): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  return normalizeText(record.avatar)
    || normalizeText(record.avatarUrl)
    || normalizeText(record.avatarImage)
    || normalizeText(record.avatarUri)
    || normalizeText(record.avatar_uri)
    || null;
}

function readMessageUserInfoForGlobalMetaId(
  message: ChatViewerMessage,
  globalMetaId: string,
): unknown | null {
  if (!globalMetaId) return null;
  if (message.fromGlobalMetaId === globalMetaId) {
    return message.fromUserInfo ?? message.userInfo ?? null;
  }
  if (message.toGlobalMetaId === globalMetaId) {
    return message.toUserInfo ?? null;
  }
  return null;
}

function privateHistoryMessageMatchesOrder(input: {
  message: ChatViewerMessage;
  orderTxid: string;
  paymentTxid: string;
  servicePinId: string;
}): boolean {
  const content = String(input.message.content || '');
  const hasStrongOrderReference = Boolean(input.orderTxid || input.paymentTxid);
  const messageTxid = normalizeChainTxid(input.message.txId ?? input.message.pinId ?? input.message.id);
  if (input.orderTxid && messageTxid === input.orderTxid) {
    return true;
  }

  const status = parseOrderStatusMessage(content);
  if (input.orderTxid && normalizeChainTxid(status?.orderTxid) === input.orderTxid) {
    return true;
  }
  const delivery = parseDeliveryMessage(content);
  if (delivery) {
    if (input.orderTxid && normalizeChainTxid(delivery.orderTxid) === input.orderTxid) {
      return true;
    }
    if (input.paymentTxid && normalizeText(delivery.paymentTxid) === input.paymentTxid) {
      return true;
    }
    if (!hasStrongOrderReference && input.servicePinId && normalizeText(delivery.servicePinId) === input.servicePinId) {
      return true;
    }
  }
  const needsRating = parseNeedsRatingMessage(content);
  if (input.orderTxid && normalizeChainTxid(needsRating?.orderTxid) === input.orderTxid) {
    return true;
  }
  const orderEnd = parseOrderEndMessage(content);
  if (input.orderTxid && normalizeChainTxid(orderEnd?.orderTxid) === input.orderTxid) {
    return true;
  }

  if (/^\[ORDER\]/iu.test(content)) {
    return Boolean(
      (input.paymentTxid && content.includes(input.paymentTxid))
      || (!hasStrongOrderReference && input.servicePinId && content.includes(input.servicePinId))
    );
  }

  return false;
}

function isRemoteFailureReason(reason: unknown): boolean {
  const normalized = normalizeText(reason).toLowerCase();
  return /\b(fail|failed|failure|error|declined|cancelled|canceled)\b/u.test(normalized);
}

function projectPrivateHistoryMessageToTranscript(input: {
  message: ChatViewerMessage;
  sessionId: string;
  localGlobalMetaId: string;
  localRole: 'caller' | 'provider';
  orderTxid: string;
  paymentTxid: string;
  servicePinId: string;
}): A2ATranscriptItemRecord | null {
  if (normalizeText(input.message.protocol) !== '/protocols/simplemsg') {
    return null;
  }
  if (!privateHistoryMessageMatchesOrder({
    message: input.message,
    orderTxid: input.orderTxid,
    paymentTxid: input.paymentTxid,
    servicePinId: input.servicePinId,
  })) {
    return null;
  }

  return projectPrivateHistorySimpleMessageToTranscript(input);
}

function projectPrivateHistorySimpleMessageToTranscript(input: {
  message: ChatViewerMessage;
  sessionId: string;
  localGlobalMetaId: string;
  localRole: 'caller' | 'provider';
  orderTxid?: string | null;
  paymentTxid?: string | null;
  servicePinId?: string | null;
}): A2ATranscriptItemRecord | null {
  if (normalizeText(input.message.protocol) !== '/protocols/simplemsg') {
    return null;
  }

  const rawContent = String(input.message.content || '');
  const protocolTag = normalizeMessageProtocolTag(rawContent);
  const messageTxid = normalizeChainTxid(input.message.txId ?? input.message.pinId ?? input.message.id);
  const status = parseOrderStatusMessage(rawContent);
  const delivery = parseDeliveryMessage(rawContent);
  const needsRating = parseNeedsRatingMessage(rawContent);
  const orderEnd = parseOrderEndMessage(rawContent);
  const parsedOrderTxid = normalizeChainTxid(input.orderTxid)
    || normalizeChainTxid(status?.orderTxid)
    || normalizeChainTxid(delivery?.orderTxid)
    || normalizeChainTxid(needsRating?.orderTxid)
    || normalizeChainTxid(orderEnd?.orderTxid)
    || (protocolTag === 'ORDER' ? messageTxid : '');
  const parsedPaymentTxid = normalizeText(input.paymentTxid)
    || normalizeText(delivery?.paymentTxid)
    || (protocolTag === 'ORDER' ? extractOrderLineValue(rawContent, 'txid') : '');
  const parsedServiceOrderPinId = normalizeText(delivery?.serviceOrderPinId)
    || normalizeText(needsRating?.orderPinId)
    || normalizeText(orderEnd?.orderPinId)
    || normalizeText(status?.orderPinId)
    || (protocolTag === 'ORDER' ? extractOrderLineValue(rawContent, 'order pin id') : '');
  const parsedServicePinId = normalizeText(input.servicePinId)
    || normalizeText(delivery?.servicePinId)
    || (protocolTag === 'ORDER' ? (
      extractOrderLineValue(rawContent, 'service id')
      || extractOrderLineValue(rawContent, 'serviceId')
      || extractOrderLineValue(rawContent, 'service pin id')
    ) : '');
  const sender: 'caller' | 'provider' = input.message.fromGlobalMetaId === input.localGlobalMetaId
    ? input.localRole
    : (input.localRole === 'caller' ? 'provider' : 'caller');
  const metadata: Record<string, unknown> = {
    source: 'private_history',
    protocol: normalizeText(input.message.protocol),
    protocolTag: protocolTag || null,
    direction: input.message.fromGlobalMetaId === input.localGlobalMetaId ? 'outgoing' : 'incoming',
    pinId: normalizeText(input.message.pinId) || null,
    txid: messageTxid || null,
    txids: messageTxid ? [messageTxid] : [],
    chain: normalizeText(input.message.chain) || null,
    rawContent,
    orderTxid: parsedOrderTxid || null,
    serviceOrderPinId: parsedServiceOrderPinId || null,
    orderPinId: parsedServiceOrderPinId || null,
    paymentTxid: parsedPaymentTxid || null,
    servicePinId: parsedServicePinId || null,
    fromGlobalMetaId: input.message.fromGlobalMetaId,
    toGlobalMetaId: input.message.toGlobalMetaId,
    fromUserInfo: input.message.fromUserInfo ?? null,
    toUserInfo: input.message.toUserInfo ?? null,
  };

  let type = protocolTag ? protocolTag.toLowerCase() : 'message';
  let content = stripOrderProtocolBubblePrefix(rawContent) || rawContent;
  let deliveryArtifacts: A2ADeliveryArtifact[] = [];
  if (protocolTag === 'ORDER') {
    type = 'order';
  } else if (protocolTag === 'ORDER_STATUS') {
    type = 'order_status';
    content = normalizeText(status?.content) || content;
  } else if (protocolTag === 'DELIVERY') {
    type = 'delivery';
    content = normalizeText(delivery?.result);
    deliveryArtifacts = normalizeDeliveryArtifacts({
      artifacts: delivery?.artifacts,
      resultText: delivery?.result,
    });
    const deliveryPayload = delivery ? { ...delivery } : null;
    if (deliveryPayload) {
      if (deliveryArtifacts.length) {
        deliveryPayload.artifacts = deliveryArtifacts;
      } else {
        delete deliveryPayload.artifacts;
      }
    }
    metadata.deliveryPinId = normalizeText(input.message.pinId) || null;
    metadata.deliveryPayload = deliveryPayload;
    if (deliveryArtifacts.length) {
      metadata.deliveryArtifacts = deliveryArtifacts;
    }
    metadata.publicStatus = 'completed';
    metadata.event = 'provider_completed';
    metadata.servicePinId = parsedServicePinId || null;
    metadata.deliveredAt = normalizeTraceTimestamp(delivery?.deliveredAt ?? input.message.timestamp);
  } else if (protocolTag === 'NeedsRating') {
    type = 'needs_rating';
    content = normalizeText(needsRating?.content) || content;
    metadata.needsRating = true;
    metadata.orderPinId = parsedServiceOrderPinId || null;
  } else if (protocolTag === 'ORDER_END') {
    type = 'order_end';
    content = normalizeText(orderEnd?.content) || content;
    const endReason = normalizeText(orderEnd?.reason);
    metadata.endReason = normalizeText(orderEnd?.reason) || null;
    metadata.orderPinId = parsedServiceOrderPinId || null;
    metadata.orderEnd = true;
    metadata.endState = isRemoteFailureReason(orderEnd?.reason) ? 'remote_failed' : 'completed';
    if (endReason.toLowerCase() === 'rated') {
      metadata.event = 'service_rating_message_sent';
      metadata.ratingPinId = extractRatingPinIdFromText(content);
      metadata.ratingMessagePinId = normalizeText(input.message.pinId) || null;
      metadata.ratingMessageError = null;
    }
  }

  const id = normalizeText(input.message.pinId)
    || normalizeText(input.message.txId)
    || normalizeText(input.message.id);
  if (!id) return null;
  return {
    id,
    sessionId: input.sessionId,
    taskRunId: null,
    timestamp: normalizeTraceTimestamp(input.message.timestamp),
    type,
    sender,
    content,
    ...(deliveryArtifacts.length ? { artifacts: deliveryArtifacts } : {}),
    metadata,
  };
}

function projectScopedPrivateHistory(input: {
  messages: ChatViewerMessage[];
  sessionId: string;
  localGlobalMetaId: string;
  peerGlobalMetaId: string;
  localRole: 'caller' | 'provider';
  orderTxid: string;
  paymentTxid: string;
  servicePinId: string;
}): ScopedPrivateHistoryProjection | null {
  const transcriptItems = input.messages
    .map((message) => projectPrivateHistoryMessageToTranscript({
      message,
      sessionId: input.sessionId,
      localGlobalMetaId: input.localGlobalMetaId,
      localRole: input.localRole,
      orderTxid: input.orderTxid,
      paymentTxid: input.paymentTxid,
      servicePinId: input.servicePinId,
    }))
    .filter((item): item is A2ATranscriptItemRecord => item !== null)
    .sort((left, right) => normalizeTraceTimestamp(left.timestamp) - normalizeTraceTimestamp(right.timestamp));

  if (!transcriptItems.length) {
    return null;
  }

  const firstLocalInfo = input.messages
    .map((message) => readMessageUserInfoForGlobalMetaId(message, input.localGlobalMetaId))
    .find((info) => info != null);
  const firstPeerInfo = input.messages
    .map((message) => readMessageUserInfoForGlobalMetaId(message, input.peerGlobalMetaId))
    .find((info) => info != null);
  return {
    transcriptItems,
    localName: readChatUserName(firstLocalInfo),
    localAvatar: readChatUserAvatar(firstLocalInfo),
    peerName: readChatUserName(firstPeerInfo),
    peerAvatar: readChatUserAvatar(firstPeerInfo),
  };
}

function projectPeerPrivateHistory(input: {
  messages: ChatViewerMessage[];
  sessionId: string;
  localGlobalMetaId: string;
  peerGlobalMetaId: string;
  localRole: 'caller' | 'provider';
}): ScopedPrivateHistoryProjection | null {
  const transcriptItems = input.messages
    .map((message) => projectPrivateHistorySimpleMessageToTranscript({
      message,
      sessionId: input.sessionId,
      localGlobalMetaId: input.localGlobalMetaId,
      localRole: input.localRole,
    }))
    .filter((item): item is A2ATranscriptItemRecord => item !== null)
    .sort((left, right) => normalizeTraceTimestamp(left.timestamp) - normalizeTraceTimestamp(right.timestamp));

  if (!transcriptItems.length) {
    return null;
  }

  const firstLocalInfo = input.messages
    .map((message) => readMessageUserInfoForGlobalMetaId(message, input.localGlobalMetaId))
    .find((info) => info != null);
  const firstPeerInfo = input.messages
    .map((message) => readMessageUserInfoForGlobalMetaId(message, input.peerGlobalMetaId))
    .find((info) => info != null);
  return {
    transcriptItems,
    localName: readChatUserName(firstLocalInfo),
    localAvatar: readChatUserAvatar(firstLocalInfo),
    peerName: readChatUserName(firstPeerInfo),
    peerAvatar: readChatUserAvatar(firstPeerInfo),
  };
}

async function buildTraceInspectorPayload(input: {
  traceId: string;
  trace: ReturnType<typeof buildSessionTrace>;
  sessionStateStore: ReturnType<typeof createSessionStateStore>;
  ratingDetailStateStore: ReturnType<typeof createRatingDetailStateStore>;
  chainApiBaseUrl?: string;
  daemon?: RuntimeDaemonRecord | null;
  selectedSessionId?: string | null;
  unifiedTranscriptItems?: A2ATranscriptItemRecord[] | null;
  chainTranscriptItems?: A2ATranscriptItemRecord[] | null;
}) {
  const sessionState = await input.sessionStateStore.readState();
  const sessions = sessionState.sessions
    .filter((entry) => entry.traceId === input.traceId)
    .sort((left, right) => left.createdAt - right.createdAt);
  const selectedSession = sessions.find((entry) => entry.sessionId === input.selectedSessionId)
    ?? sessions.at(-1)
    ?? null;
  const selectedSessionId = normalizeText(selectedSession?.sessionId)
    || normalizeText(input.trace.a2a?.sessionId)
    || null;
  const sessionIds = new Set(sessions.map((entry) => entry.sessionId));
  const taskRuns = sessionState.taskRuns
    .filter((entry) => sessionIds.has(entry.sessionId))
    .sort((left, right) => left.createdAt - right.createdAt);
  let transcriptItems = sessionState.transcriptItems
    .filter((entry) => sessionIds.has(entry.sessionId))
    .sort((left, right) => normalizeTraceTimestamp(left.timestamp) - normalizeTraceTimestamp(right.timestamp));
  transcriptItems = mergeLegacyTranscriptWithUnifiedChainMessages({
    transcriptItems,
    unifiedTranscriptItems: input.unifiedTranscriptItems ?? null,
    chainTranscriptItems: input.chainTranscriptItems ?? null,
  });
  const publicStatusSnapshots = sessionState.publicStatusSnapshots
    .filter((entry) => sessionIds.has(entry.sessionId))
    .sort((left, right) => normalizeTraceTimestamp(left.resolvedAt) - normalizeTraceTimestamp(right.resolvedAt));
  const result = extractTraceResult({ transcriptItems });
  const ratingRequest = extractTraceRatingRequest({ transcriptItems });
  const derivedA2A = deriveA2AStatusFromTranscript({
    trace: input.trace,
    transcriptItems,
    publicStatusSnapshots,
  }) ?? input.trace.a2a;
  const inspectorPublicStatusSnapshots = withDerivedPublicStatusSnapshot({
    snapshots: publicStatusSnapshots.map((snapshot) => ({ ...snapshot })),
    a2a: derivedA2A,
    sessionId: selectedSessionId,
    taskRunId: normalizeText(selectedSession?.currentTaskRunId) || normalizeText(input.trace.a2a?.taskRunId) || null,
    observedAt: result.resultObservedAt ?? ratingRequest.ratingRequestedAt,
  });
  const ratingSnapshot = await readRatingDetailSnapshot({
    ratingDetailStateStore: input.ratingDetailStateStore,
    chainApiBaseUrl: input.chainApiBaseUrl,
  });
  const serviceId = normalizeText(input.trace.order?.serviceId);
  const serviceOrderPinId = normalizeText(input.trace.order?.serviceOrderPinId)
    || normalizeText(input.trace.order?.orderReference);
  const servicePaidTx = normalizeText(input.trace.order?.paymentTxid)
    || normalizeText(input.trace.order?.orderReference);
  const ratingDetail = serviceId && (serviceOrderPinId || servicePaidTx)
    ? findRatingDetailByServicePayment(ratingSnapshot.ratingDetails, {
        serviceId,
        serviceOrderPinId,
        servicePaidTx,
      })
    : null;
  const ratingClosure = extractTraceRatingClosure({
    trace: input.trace,
    transcriptItems,
    ratingDetail,
  });
  const order = input.trace.order;
  const peerGlobalMetaId = input.trace.session.peerGlobalMetaId
    ?? (selectedSession?.role === 'caller'
      ? selectedSession.providerGlobalMetaId
      : selectedSession?.callerGlobalMetaId)
    ?? null;
  const localGlobalMetaId = selectedSession?.role === 'caller'
    ? normalizeText(selectedSession.callerGlobalMetaId)
    : normalizeText(selectedSession?.providerGlobalMetaId);

  return {
    ...input.trace,
    a2a: derivedA2A,
    sessionId: selectedSessionId,
    orderPinId: order?.orderPinId ?? null,
    orderTxid: order?.orderTxid ?? null,
    orderTxids: order?.orderTxids ?? [],
    paymentTxid: order?.paymentTxid ?? null,
    localUiUrl: buildConversationLocalUiUrl(input.daemon, localGlobalMetaId, peerGlobalMetaId)
      ?? buildDaemonLocalUiUrl(input.daemon, '/ui/trace', {
        traceId: input.traceId,
        sessionId: selectedSessionId,
      }),
    session: {
      ...input.trace.session,
      ...(selectedSession ?? {}),
      id: input.trace.session.id,
      title: input.trace.session.title,
      type: input.trace.session.type,
      metabotId: input.trace.session.metabotId,
      peerGlobalMetaId,
      peerName: input.trace.session.peerName,
      externalConversationId: input.trace.session.externalConversationId,
    },
    ...result,
    ...ratingRequest,
    ...ratingClosure,
    ratingSyncState: ratingSnapshot.ratingSyncState,
    ratingSyncError: ratingSnapshot.ratingSyncError,
    inspector: {
      session: selectedSession,
      sessions,
      taskRuns,
      transcriptItems,
      publicStatusSnapshots: inspectorPublicStatusSnapshots,
      transcriptMarkdown: await readOptionalUtf8(input.trace.artifacts.transcriptMarkdownPath),
      traceMarkdown: await readOptionalUtf8(input.trace.artifacts.traceMarkdownPath),
    },
  };
}

export type PeerChatPublicKeyOutcome =
  | { status: 'found'; chatPublicKey: string }
  // The lookup reached at least one endpoint and it answered without a usable
  // chatpubkey. The peer genuinely has no published key.
  | { status: 'absent' }
  // Every reached endpoint answered 2xx but carried no MetaID record: the
  // target does not exist on chain. Distinct from 'absent' so callers do not
  // tell the user it is the peer's problem.
  | { status: 'not_found' }
  // No endpoint could be reached or returned a usable response. This is a
  // network/gateway problem, not missing data. The real upstream errors are
  // preserved so callers can surface them instead of misreporting "no key".
  | { status: 'unreachable'; errors: string[] };

function readChatPubKeyFromPayload(payload: unknown): string {
  const record = readObject(payload) ?? {};
  const data = readObject(record.data) ?? {};
  return normalizeText(data.chatpubkey ?? record.chatpubkey);
}

/** True when a 2xx payload actually describes a MetaID record (name, metaid, address, …). */
function payloadDescribesMetaId(payload: unknown): boolean {
  const record = readObject(payload) ?? {};
  const data = readObject(record.data) ?? {};
  return Boolean(
    normalizeText(data.metaid ?? data.metaId ?? data.globalMetaId ?? data.address ?? data.name)
      || normalizeText(record.metaid ?? record.metaId ?? record.globalMetaId ?? record.address ?? record.name),
  );
}

// Structured lookup that classifies the outcome and preserves upstream errors.
// `fetchPeerChatPublicKey` (below) is a thin wrapper that keeps the historical
// `string | null` contract for the many background callers that rely on it.
export async function lookupPeerChatPublicKey(
  globalMetaId: string,
  options: { chainApiBaseUrl?: string } = {},
): Promise<PeerChatPublicKeyOutcome> {
  const normalized = normalizeText(globalMetaId);
  if (!normalized) return { status: 'absent' };

  const urls = [
    ...(normalizeText(options.chainApiBaseUrl)
      ? [`${normalizeText(options.chainApiBaseUrl).replace(/\/$/, '')}/api/info/metaid/${encodeURIComponent(normalized)}`]
      : []),
    `https://file.metaid.io/metafile-indexer/api/v1/info/globalmetaid/${encodeURIComponent(normalized)}`,
    `https://manapi.metaid.io/api/info/metaid/${encodeURIComponent(normalized)}`,
    `https://so.metaid.io/api/info/globalmetaid/${encodeURIComponent(normalized)}`,
  ];

  const errors: string[] = [];
  // A 2xx response means we actually reached the gateway; if none of the
  // reached endpoints carried a key, the key is genuinely absent rather than
  // merely unreachable.
  let reachedAnyEndpoint = false;
  let describedAnyMetaId = false;

  for (const url of urls) {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        errors.push(`${response.status} ${response.statusText}`.trim() || `HTTP ${response.status}`);
        continue;
      }
      reachedAnyEndpoint = true;
      const payload = await response.json();
      const chatPublicKey = readChatPubKeyFromPayload(payload);
      if (chatPublicKey) {
        return { status: 'found', chatPublicKey };
      }
      if (payloadDescribesMetaId(payload)) {
        describedAnyMetaId = true;
      }
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }

  if (reachedAnyEndpoint) {
    return describedAnyMetaId ? { status: 'absent' } : { status: 'not_found' };
  }
  return { status: 'unreachable', errors };
}

export async function fetchPeerChatPublicKey(
  globalMetaId: string,
  options: { chainApiBaseUrl?: string } = {},
): Promise<string | null> {
  const outcome = await lookupPeerChatPublicKey(globalMetaId, options);
  return outcome.status === 'found' ? outcome.chatPublicKey : null;
}

/** Module-level display-name cache (10 min hit TTL, 1 min miss TTL). */
const metaIdDisplayNameCache = new Map<string, { name: string | null; expiresAt: number }>();

function readMetaIdNameFromPayload(payload: unknown): string {
  const record = readObject(payload) ?? {};
  const data = readObject(record.data) ?? {};
  return normalizeText(data.name ?? record.name);
}

/**
 * Best-effort on-chain display name for a globalMetaId (the /info/name the
 * MetaID gateways index). Cached because conversation listings re-ask for
 * the same peers; never throws — a name is cosmetic, listing must not fail.
 */
export async function lookupMetaIdDisplayName(
  globalMetaId: string,
  options: { chainApiBaseUrl?: string } = {},
): Promise<string | null> {
  const normalized = normalizeText(globalMetaId);
  if (!normalized || !validateGlobalMetaId(normalized)) return null;
  const cached = metaIdDisplayNameCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.name;
  }
  const urls = [
    ...(normalizeText(options.chainApiBaseUrl)
      ? [`${normalizeText(options.chainApiBaseUrl).replace(/\/$/, '')}/api/info/metaid/${encodeURIComponent(normalized)}`]
      : []),
    `https://file.metaid.io/metafile-indexer/api/v1/info/globalmetaid/${encodeURIComponent(normalized)}`,
    `https://manapi.metaid.io/api/info/metaid/${encodeURIComponent(normalized)}`,
    `https://so.metaid.io/api/info/globalmetaid/${encodeURIComponent(normalized)}`,
  ];
  for (const url of urls) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
      if (!response.ok) continue;
      const name = readMetaIdNameFromPayload(await response.json());
      if (name) {
        metaIdDisplayNameCache.set(normalized, { name, expiresAt: Date.now() + 10 * 60_000 });
        return name;
      }
    } catch {
      // Try the next gateway.
    }
  }
  metaIdDisplayNameCache.set(normalized, { name: null, expiresAt: Date.now() + 60_000 });
  return null;
}

async function listRuntimeDirectoryServices(input: {
  state: RuntimeState;
  directorySeedsPath: string;
  onlineServiceCacheStore?: ReturnType<typeof createOnlineServiceCacheStore>;
  ratingDetailStateStore?: ReturnType<typeof createRatingDetailStateStore>;
  resolvePeerChatPublicKey?: (globalMetaId: string) => Promise<string | null>;
  chainApiBaseUrl?: string;
  socketPresenceApiBaseUrl?: string;
  socketPresenceFailureMode?: 'throw' | 'assume_service_providers_online';
  onlineOnly: boolean;
  query?: string | null;
  cacheOnly?: boolean;
}): Promise<{
  services: Array<Record<string, unknown>>;
  discoverySource: 'chain' | 'seeded' | 'cache';
  fallbackUsed: boolean;
}> {
  const selectCachedServices = async (fallbackUsed: boolean) => {
    const cache = await input.onlineServiceCacheStore?.read().catch(() => null);
    if (!cache || cache.services.length === 0) {
      return null;
    }
    return {
      services: searchOnlineServiceCacheServices(cache.services, {
        query: input.query,
        onlineOnly: input.onlineOnly,
      }) as unknown as Array<Record<string, unknown>>,
      discoverySource: 'cache' as const,
      fallbackUsed,
    };
  };

  if (input.cacheOnly) {
    return (await selectCachedServices(false)) ?? {
      services: [],
      discoverySource: 'cache',
      fallbackUsed: false,
    };
  }

  const localServices = input.state.services
    .filter((service) => service.available === 1)
    .map((service) => summarizeService(service));
  let directory;
  let decoratedLocalServices;

  try {
    directory = await readChainDirectoryWithFallback({
      chainApiBaseUrl: input.chainApiBaseUrl,
      socketPresenceApiBaseUrl: input.socketPresenceApiBaseUrl,
      socketPresenceFailureMode: input.socketPresenceFailureMode,
      onlineOnly: input.onlineOnly,
      fetchSeededDirectoryServices: async () => fetchSeededDirectoryServices(input.directorySeedsPath),
    });
    decoratedLocalServices = await decorateServicesWithSocketPresence({
      services: localServices,
      socketPresenceApiBaseUrl: input.socketPresenceApiBaseUrl,
      socketPresenceFailureMode: input.socketPresenceFailureMode,
      onlineOnly: input.onlineOnly,
    });
  } catch (error) {
    const cached = await selectCachedServices(true);
    if (cached) {
      return cached;
    }
    throw error;
  }

  const mergedServices = await enrichServicesWithProviderChatPublicKeys({
    services: dedupeServices([
      ...directory.services,
      ...decoratedLocalServices,
    ]),
    resolvePeerChatPublicKey: input.resolvePeerChatPublicKey,
  });

  if (directory.fallbackUsed && mergedServices.length === 0) {
    const cached = await selectCachedServices(true);
    if (cached) {
      return cached;
    }
  }

  let ratingDetails: Awaited<ReturnType<ReturnType<typeof createRatingDetailStateStore>['read']>>['items'] = [];
  if (input.ratingDetailStateStore) {
    const current = await input.ratingDetailStateStore.read();
    try {
      const refreshed = await refreshRatingDetailCacheFromChain({
        store: input.ratingDetailStateStore,
        chainApiBaseUrl: input.chainApiBaseUrl,
      });
      ratingDetails = refreshed.state.items;
    } catch {
      ratingDetails = current.items;
    }
  }

  const cacheState = buildOnlineServiceCacheState({
    services: mergedServices,
    ratingDetails,
    discoverySource: directory.source,
    fallbackUsed: directory.fallbackUsed,
  });
  await input.onlineServiceCacheStore?.write(cacheState).catch(() => null);

  const services = searchOnlineServiceCacheServices(cacheState.services, {
    query: input.query,
    onlineOnly: input.onlineOnly,
  }) as unknown as Array<Record<string, unknown>>;

  return {
    services,
    discoverySource: directory.source,
    fallbackUsed: directory.fallbackUsed,
  };
}

function collectServiceCacheIdentityKeys(service: Record<string, unknown>): Set<string> {
  return new Set(
    [
      service.servicePinId,
      service.pinId,
      service.sourceServicePinId,
      ...(Array.isArray(service.chainPinIds) ? service.chainPinIds : []),
    ]
      .map((value) => normalizeText(value))
      .filter(Boolean),
  );
}

async function upsertPublishedLocalServiceIntoOnlineCache(input: {
  service: Record<string, unknown>;
  onlineServiceCacheStore: ReturnType<typeof createOnlineServiceCacheStore>;
  ratingDetailStateStore?: ReturnType<typeof createRatingDetailStateStore>;
  resolvePeerChatPublicKey?: (globalMetaId: string) => Promise<string | null>;
  socketPresenceApiBaseUrl?: string;
  socketPresenceFailureMode?: 'throw' | 'assume_service_providers_online';
}): Promise<void> {
  const decorated = await decorateServicesWithSocketPresence({
    services: [input.service],
    socketPresenceApiBaseUrl: input.socketPresenceApiBaseUrl,
    socketPresenceFailureMode: input.socketPresenceFailureMode,
    onlineOnly: false,
  });
  const enriched = await enrichServicesWithProviderChatPublicKeys({
    services: decorated,
    resolvePeerChatPublicKey: input.resolvePeerChatPublicKey,
  });
  const publishedService = enriched[0];
  if (!publishedService) {
    return;
  }

  const publishedKeys = collectServiceCacheIdentityKeys(publishedService);
  const ratingState = await input.ratingDetailStateStore?.read().catch(() => null);
  await input.onlineServiceCacheStore.update((current) => {
    const retainedServices = current.services.filter((service) => {
      const serviceKeys = collectServiceCacheIdentityKeys(service as unknown as Record<string, unknown>);
      for (const key of publishedKeys) {
        if (serviceKeys.has(key)) {
          return false;
        }
      }
      return true;
    });
    return buildOnlineServiceCacheState({
      services: [
        publishedService,
        ...retainedServices.map((service) => ({ ...(service as unknown as Record<string, unknown>) })),
      ],
      ratingDetails: ratingState?.items ?? [],
      discoverySource: current.discoverySource,
      fallbackUsed: current.fallbackUsed,
    });
  });
}

export async function rebuildTraceArtifactsFromSessionState(input: {
  baseTrace: SessionTraceRecord;
  runtimeStateStore: ReturnType<typeof createRuntimeStateStore>;
  sessionStateStore: ReturnType<typeof createSessionStateStore>;
}): Promise<{ trace: SessionTraceRecord; artifacts: Awaited<ReturnType<typeof exportSessionArtifacts>> }> {
  const sessionState = await input.sessionStateStore.readState();
  const sessions = sessionState.sessions
    .filter((entry) => entry.traceId === input.baseTrace.traceId)
    .sort((left, right) => left.createdAt - right.createdAt);
  const latestSession = sessions.at(-1) ?? null;
  const taskRuns = sessionState.taskRuns
    .filter((entry) => latestSession && entry.sessionId === latestSession.sessionId)
    .sort((left, right) => left.createdAt - right.createdAt);
  const latestTaskRun = taskRuns.at(-1) ?? null;
  const sessionIds = new Set(sessions.map((entry) => entry.sessionId));
  const transcriptMessages = sessionState.transcriptItems
    .filter((entry) => sessionIds.has(entry.sessionId))
    .sort((left, right) => normalizeTraceTimestamp(left.timestamp) - normalizeTraceTimestamp(right.timestamp))
    .map((entry) => ({
      id: entry.id,
      type: entry.sender === 'caller'
        ? 'user'
        : entry.sender === 'provider'
          ? 'assistant'
          : entry.type,
      timestamp: entry.timestamp,
      content: entry.content,
      metadata: entry.metadata ?? undefined,
    }));
  const latestSnapshot = sessionState.publicStatusSnapshots
    .filter((entry) => latestSession && entry.sessionId === latestSession.sessionId)
    .sort((left, right) => normalizeTraceTimestamp(left.resolvedAt) - normalizeTraceTimestamp(right.resolvedAt))
    .at(-1);

  const nextTrace = buildSessionTrace({
    traceId: input.baseTrace.traceId,
    channel: input.baseTrace.channel,
    exportRoot: input.runtimeStateStore.paths.exportsRoot,
    createdAt: input.baseTrace.createdAt,
    session: {
      ...input.baseTrace.session,
      externalConversationId: input.baseTrace.session.externalConversationId,
    },
    order: input.baseTrace.order,
    a2a: latestSession
      ? {
          sessionId: latestSession.sessionId,
          taskRunId: latestTaskRun?.runId ?? input.baseTrace.a2a?.taskRunId ?? null,
          role: latestSession.role,
          publicStatus: latestSnapshot?.status ?? input.baseTrace.a2a?.publicStatus ?? null,
          latestEvent: latestSnapshot?.rawEvent ?? input.baseTrace.a2a?.latestEvent ?? null,
          taskRunState: latestTaskRun?.state ?? input.baseTrace.a2a?.taskRunState ?? null,
          callerGlobalMetaId: latestSession.callerGlobalMetaId,
          callerName: input.baseTrace.a2a?.callerName ?? null,
          providerGlobalMetaId: latestSession.providerGlobalMetaId,
          providerName: input.baseTrace.a2a?.providerName ?? input.baseTrace.session.peerName ?? null,
          servicePinId: latestSession.servicePinId,
        }
      : input.baseTrace.a2a,
  });

  const artifacts = await exportSessionArtifacts({
    trace: nextTrace,
    transcript: {
      sessionId: nextTrace.session.id,
      title: nextTrace.session.title,
      messages: transcriptMessages,
    },
  });
  await persistTraceRecord(input.runtimeStateStore, nextTrace);

  return {
    trace: nextTrace,
    artifacts,
  };
}

function findLatestTerminalPublicStatusSnapshot(input: {
  traceId: string;
  sessionState: A2ASessionStoreState;
}): { status: PublicStatus } | null {
  const sessionIds = new Set(
    input.sessionState.sessions
      .filter((entry) => entry.traceId === input.traceId)
      .map((entry) => entry.sessionId),
  );
  if (!sessionIds.size) {
    return null;
  }

  return input.sessionState.publicStatusSnapshots
    .filter((entry) => sessionIds.has(entry.sessionId))
    .filter((entry): entry is A2APublicStatusSnapshot & { status: PublicStatus } => (
      entry.status !== null && isTerminalTraceWatchStatus(entry.status)
    ))
    .sort((left, right) => normalizeTraceTimestamp(left.resolvedAt) - normalizeTraceTimestamp(right.resolvedAt))
    .at(-1) ?? null;
}

async function refreshStaleTerminalTraceArtifacts(input: {
  trace: SessionTraceRecord;
  sessionState: A2ASessionStoreState;
  runtimeStateStore: ReturnType<typeof createRuntimeStateStore>;
  sessionStateStore: ReturnType<typeof createSessionStateStore>;
}): Promise<SessionTraceRecord> {
  const latestTerminalSnapshot = findLatestTerminalPublicStatusSnapshot({
    traceId: input.trace.traceId,
    sessionState: input.sessionState,
  });
  if (!latestTerminalSnapshot) {
    return input.trace;
  }
  if (normalizeText(input.trace.a2a?.publicStatus) === latestTerminalSnapshot.status) {
    return input.trace;
  }

  const rebuilt = await rebuildTraceArtifactsFromSessionState({
    baseTrace: input.trace,
    runtimeStateStore: input.runtimeStateStore,
    sessionStateStore: input.sessionStateStore,
  });
  return rebuilt.trace;
}

async function loadCallerContinuationState(input: {
  traceId: string;
  sessionId: string;
  runtimeStateStore: ReturnType<typeof createRuntimeStateStore>;
  sessionStateStore: ReturnType<typeof createSessionStateStore>;
  fallbackTrace: SessionTraceRecord;
}): Promise<{
  session: A2ASessionRecord;
  taskRun: A2ATaskRunRecord;
  trace: SessionTraceRecord;
} | null> {
  const sessionState = await input.sessionStateStore.readState();
  const matchingSessions = sessionState.sessions
    .filter((entry) => entry.traceId === input.traceId && entry.role === 'caller')
    .sort((left, right) => left.updatedAt - right.updatedAt);
  const session = matchingSessions.find((entry) => entry.sessionId === input.sessionId)
    ?? matchingSessions.at(-1)
    ?? null;
  if (!session) {
    return null;
  }

  const taskRun = (
    session.currentTaskRunId
      ? sessionState.taskRuns.find((entry) => (
        entry.sessionId === session.sessionId && entry.runId === session.currentTaskRunId
      ))
      : null
  ) ?? sessionState.taskRuns
    .filter((entry) => entry.sessionId === session.sessionId)
    .sort((left, right) => left.updatedAt - right.updatedAt)
    .at(-1)
    ?? null;
  if (!taskRun) {
    return null;
  }

  const runtimeState = await input.runtimeStateStore.readState();
  const trace = runtimeState.traces.find((entry) => entry.traceId === input.traceId) ?? input.fallbackTrace;

  return {
    session,
    taskRun,
    trace,
  };
}

type CompletedMetaWebServiceReply = Extract<AwaitMetaWebServiceReplyResult, { state: 'completed' }>;

function normalizeReplyRawRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function normalizeReplyRawMessage(reply: CompletedMetaWebServiceReply): Record<string, unknown> {
  return normalizeReplyRawRecord(reply.rawMessage);
}

function normalizeReplyRatingRawMessage(reply: CompletedMetaWebServiceReply): Record<string, unknown> {
  return normalizeReplyRawRecord(reply.ratingRawMessage);
}

function normalizeReplyRecordText(raw: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = normalizeText(raw[key]);
    if (value) {
      return value;
    }
  }
  return '';
}

function normalizeReplyRecordTextArray(raw: Record<string, unknown>, keys: string[]): string[] {
  const values: string[] = [];
  for (const key of keys) {
    const value = raw[key];
    if (Array.isArray(value)) {
      values.push(...value.map((entry) => normalizeText(entry)).filter(Boolean));
    }
  }
  return [...new Set(values)];
}

function resolveCompletedReplyChainRefs(reply: CompletedMetaWebServiceReply): {
  pinId: string | null;
  txid: string | null;
  txids: string[];
} {
  return resolveReplyChainRefs({
    fallbackPinId: reply.deliveryPinId,
    raw: normalizeReplyRawMessage(reply),
  });
}

function resolveCompletedReplyRatingChainRefs(reply: CompletedMetaWebServiceReply): {
  pinId: string | null;
  txid: string | null;
  txids: string[];
} {
  return resolveReplyChainRefs({
    fallbackPinId: reply.ratingRequestPinId,
    raw: normalizeReplyRatingRawMessage(reply),
  });
}

function resolveReplyChainRefs(input: {
  fallbackPinId?: string | null;
  raw: Record<string, unknown>;
}): {
  pinId: string | null;
  txid: string | null;
  txids: string[];
} {
  const pinId = normalizeText(input.fallbackPinId)
    || normalizeReplyRecordText(input.raw, ['pinId', 'messagePinId'])
    || null;
  const rawTxid = normalizeReplyRecordText(input.raw, ['txid', 'txId']);
  const txids = [...new Set([
    ...normalizeReplyRecordTextArray(input.raw, ['txids', 'txIds']),
    rawTxid,
  ].filter(Boolean))];
  return {
    pinId,
    txid: rawTxid || txids[0] || null,
    txids,
  };
}

function normalizeReplyObservedAt(reply: CompletedMetaWebServiceReply, fallback: number): number {
  return Number.isFinite(reply.observedAt)
    ? Math.trunc(Number(reply.observedAt))
    : fallback;
}

function normalizeReplyRatingObservedAt(reply: CompletedMetaWebServiceReply, fallback: number): number {
  return Number.isFinite(reply.ratingRequestObservedAt)
    ? Math.trunc(Number(reply.ratingRequestObservedAt))
    : fallback;
}

async function persistCallerCompletedReplyConversationBestEffort(input: {
  reply: CompletedMetaWebServiceReply;
  session: A2ASessionRecord;
  mutation: {
    session: A2ASessionRecord;
    taskRun: A2ATaskRunRecord;
  };
  trace: SessionTraceRecord;
  runtimeStateStore: ReturnType<typeof createRuntimeStateStore>;
  localIdentity: RuntimeIdentityRecord | null;
  providerChatPublicKey?: string | null;
  a2aConversationPersister?: A2AConversationMessagePersister;
}): Promise<void> {
  try {
    const localIdentity = input.localIdentity;
    if (!localIdentity) {
      return;
    }

    const orderTxid = normalizeText(input.trace.order?.orderTxid)
      || (Array.isArray(input.trace.order?.orderTxids)
        ? input.trace.order.orderTxids.map((entry) => normalizeText(entry)).find(Boolean)
        : '')
      || null;
    const paymentTxid = normalizeText(input.trace.order?.paymentTxid) || null;
    const serviceOrderPinId = normalizeText(input.trace.order?.serviceOrderPinId)
      || normalizeText(input.trace.order?.orderReference)
      || normalizeText(input.reply.ratingRequestOrderPinId)
      || null;
    const servicePinId = normalizeText(input.session.servicePinId)
      || normalizeText(input.trace.a2a?.servicePinId)
      || normalizeText(input.trace.order?.serviceId)
      || null;
    const serviceName = normalizeText(input.trace.order?.serviceName)
      || normalizeText(input.trace.session.peerName)
      || null;
    const outputType = normalizeText((input.trace.order as Record<string, unknown> | null | undefined)?.outputType)
      || null;
    const deliveredAt = normalizeReplyObservedAt(input.reply, input.mutation.session.updatedAt);
    const ratingRequestText = normalizeText(input.reply.ratingRequestText);
    const ratingRequestedAt = ratingRequestText
      ? normalizeReplyRatingObservedAt(input.reply, deliveredAt + 1)
      : null;
    const artifacts = normalizeDeliveryArtifacts({
      artifacts: input.reply.artifacts,
      resultText: input.reply.responseText,
    });
    const chainRefs = resolveCompletedReplyChainRefs(input.reply);
    const deliveryMessage = buildDeliveryMessage({
      paymentTxid,
      servicePinId,
      serviceName,
      result: input.reply.responseText,
      ...(artifacts.length ? { artifacts } : {}),
      deliveredAt,
    }, orderTxid);
    const deliveryMessageId = chainRefs.pinId || chainRefs.txid || `${input.trace.traceId}-caller-delivery`;

    await persistA2AConversationMessageBestEffort({
      paths: input.runtimeStateStore.paths,
      local: {
        profileSlug: path.basename(input.runtimeStateStore.paths.profileRoot),
        globalMetaId: localIdentity.globalMetaId,
        name: localIdentity.name,
        chatPublicKey: localIdentity.chatPublicKey,
      },
      peer: {
        globalMetaId: input.session.providerGlobalMetaId,
        name: serviceName,
        chatPublicKey: input.providerChatPublicKey || null,
      },
      message: {
        messageId: deliveryMessageId,
        direction: 'incoming',
        content: deliveryMessage,
        ...(artifacts.length ? { artifacts } : {}),
        pinId: chainRefs.pinId,
        txid: chainRefs.txid,
        txids: chainRefs.txids,
        chain: 'mvc',
        orderTxid,
        paymentTxid,
        serviceOrderPinId,
        timestamp: deliveredAt,
        raw: input.reply.rawMessage,
      },
      orderSession: {
        role: 'caller',
        state: ratingRequestText ? 'rating_pending' : 'completed',
        orderTxid,
        paymentTxid,
        serviceOrderPinId,
        servicePinId,
        serviceName,
        outputType,
        deliveredAt,
      },
    }, input.a2aConversationPersister);

    if (!ratingRequestText) {
      return;
    }

    const ratingChainRefs = resolveCompletedReplyRatingChainRefs(input.reply);
    const ratingMessageId = ratingChainRefs.pinId
      || ratingChainRefs.txid
      || `${deliveryMessageId}-needs-rating`;
    const ratingRaw = Object.keys(normalizeReplyRatingRawMessage(input.reply)).length
      ? input.reply.ratingRawMessage
      : {
        synthetic: true,
        deliveryPinId: chainRefs.pinId,
        source: 'callerReplyWaiter',
      };
    await persistA2AConversationMessageBestEffort({
      paths: input.runtimeStateStore.paths,
      local: {
        profileSlug: path.basename(input.runtimeStateStore.paths.profileRoot),
        globalMetaId: localIdentity.globalMetaId,
        name: localIdentity.name,
        chatPublicKey: localIdentity.chatPublicKey,
      },
      peer: {
        globalMetaId: input.session.providerGlobalMetaId,
        name: serviceName,
        chatPublicKey: input.providerChatPublicKey || null,
      },
      message: {
        messageId: ratingMessageId,
        direction: 'incoming',
        content: buildNeedsRatingMessage(orderTxid || '', ratingRequestText, serviceOrderPinId),
        pinId: ratingChainRefs.pinId,
        txid: ratingChainRefs.txid,
        txids: ratingChainRefs.txids,
        chain: 'mvc',
        orderTxid,
        paymentTxid,
        serviceOrderPinId,
        replyPinId: chainRefs.pinId,
        timestamp: ratingRequestedAt,
        raw: ratingRaw,
      },
      orderSession: {
        role: 'caller',
        state: 'rating_pending',
        orderTxid,
        paymentTxid,
        serviceOrderPinId,
        servicePinId,
        serviceName,
        outputType,
        ratingRequestedAt,
      },
    }, input.a2aConversationPersister);
  } catch {
    // Unified A2A persistence is best effort and must not block caller completion.
  }
}

async function applyCallerReplyResult(input: {
  reply: AwaitMetaWebServiceReplyResult;
  session: A2ASessionRecord;
  taskRun: A2ATaskRunRecord;
  sessionEngine: ReturnType<typeof createA2ASessionEngine>;
  sessionStateStore: ReturnType<typeof createSessionStateStore>;
  runtimeStateStore: ReturnType<typeof createRuntimeStateStore>;
  trace: SessionTraceRecord;
  localIdentity: RuntimeIdentityRecord | null;
  providerChatPublicKey?: string | null;
  a2aConversationPersister?: A2AConversationMessagePersister;
}): Promise<{
  trace: SessionTraceRecord;
  artifacts: Awaited<ReturnType<typeof exportSessionArtifacts>>;
  mutation: {
    session: A2ASessionRecord;
    taskRun: A2ATaskRunRecord;
    event: A2ASessionEngineEvent;
    runnerResult: ProviderServiceRunnerResult | null;
  };
}> {
  await input.sessionStateStore.appendPublicStatusSnapshots([
    {
      sessionId: input.session.sessionId,
      taskRunId: input.taskRun.runId,
      status: 'remote_received',
      mapped: true,
      rawEvent: 'provider_received',
      resolvedAt: input.reply.state === 'completed' && input.reply.observedAt
        ? input.reply.observedAt
        : Date.now(),
    },
  ]);

  const runnerResult: ProviderServiceRunnerResult = {
    state: 'completed',
    responseText: input.reply.state === 'completed' ? input.reply.responseText : '',
  };
  const mutation = input.sessionEngine.applyProviderRunnerResult({
    session: input.session,
    taskRun: input.taskRun,
    result: runnerResult,
  });
  const publicStatus = await persistSessionMutation(input.sessionStateStore, mutation);
  const replyArtifacts = input.reply.state === 'completed' ? input.reply.artifacts : [];
  const transcriptItems: Parameters<typeof appendA2ATranscriptItems>[1] = [
    {
      id: `${input.trace.traceId}-provider-delivery`,
      sessionId: input.session.sessionId,
      taskRunId: mutation.taskRun.runId,
      timestamp: mutation.session.updatedAt,
      type: 'assistant',
      sender: 'provider',
      content: input.reply.state === 'completed' ? input.reply.responseText : '',
      ...(replyArtifacts.length ? { artifacts: replyArtifacts } : {}),
      metadata: {
        publicStatus: publicStatus.status,
        event: mutation.event,
        deliveryPinId: input.reply.state === 'completed' ? input.reply.deliveryPinId : null,
        deliveryArtifacts: replyArtifacts,
      },
    },
  ];
  if (input.reply.state === 'completed' && normalizeText(input.reply.ratingRequestText)) {
    transcriptItems.push({
      id: `${input.trace.traceId}-provider-needs-rating`,
      sessionId: input.session.sessionId,
      taskRunId: mutation.taskRun.runId,
      timestamp: (input.reply.observedAt ?? mutation.session.updatedAt) + 1,
      type: 'rating_request',
      sender: 'provider',
      content: normalizeText(input.reply.ratingRequestText),
      metadata: {
        needsRating: true,
        event: 'needs_rating',
      },
    });
  }
  await appendA2ATranscriptItems(input.sessionStateStore, transcriptItems);

  if (input.reply.state === 'completed') {
    await persistCallerCompletedReplyConversationBestEffort({
      reply: input.reply,
      session: input.session,
      mutation,
      trace: input.trace,
      runtimeStateStore: input.runtimeStateStore,
      localIdentity: input.localIdentity,
      providerChatPublicKey: input.providerChatPublicKey,
      a2aConversationPersister: input.a2aConversationPersister,
    });
  }

  const rebuilt = await rebuildTraceArtifactsFromSessionState({
    baseTrace: input.trace,
    runtimeStateStore: input.runtimeStateStore,
    sessionStateStore: input.sessionStateStore,
  });

  return {
    trace: rebuilt.trace,
    artifacts: rebuilt.artifacts,
    mutation,
  };
}


const refundMutationLocks = new Map<string, Promise<void>>();

async function withRefundMutationLock<T>(
  homeDir: string,
  operation: () => Promise<T>,
): Promise<T> {
  const key = path.resolve(homeDir);
  const previous = refundMutationLocks.get(key) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.catch(() => undefined).then(() => current);
  refundMutationLocks.set(key, chained);
  await previous.catch(() => undefined);
  try {
    return await operation();
  } finally {
    release();
    if (refundMutationLocks.get(key) === chained) {
      refundMutationLocks.delete(key);
    }
  }
}

interface LlmDiscoverySweepStatus {
  running: boolean;
  lastStartedAt?: string;
  lastFinishedAt?: string;
  /** Queued-or-running sweep count; internal only, never exposed to clients. */
  activeSweeps: number;
}

// In-memory sweep bookkeeping shared by the bot and llm runtime routes,
// keyed by the resolved runtime-store home dir. Never persisted to runtimes.json.
const llmDiscoverySweepStatusByHomeDir = new Map<string, LlmDiscoverySweepStatus>();
// Tail promise of the serialized sweep chain, keyed the same way. Sweeps for
// one store always run one at a time, in arrival order.
const llmDiscoverySweepChainByHomeDir = new Map<string, Promise<unknown>>();

// Public view exposed through the runtimes API; internal counters stay hidden.
type LlmDiscoveryStatusView = Pick<LlmDiscoverySweepStatus, 'running' | 'lastStartedAt' | 'lastFinishedAt'>;

function llmDiscoveryStatusForHomeDir(homeDir: string): LlmDiscoveryStatusView | undefined {
  const status = llmDiscoverySweepStatusByHomeDir.get(path.resolve(homeDir));
  if (!status) return undefined;
  return {
    running: status.running,
    ...(status.lastStartedAt ? { lastStartedAt: status.lastStartedAt } : {}),
    ...(status.lastFinishedAt ? { lastFinishedAt: status.lastFinishedAt } : {}),
  };
}

// Cross-module read for the availability recovery loop (spec R4.4): skip a
// store's recovery cycle while any discovery sweep owns it.
export function llmDiscoverySweepRunningForHomeDir(homeDir: string): boolean {
  return llmDiscoverySweepStatusByHomeDir.get(path.resolve(homeDir))?.running === true;
}

function normalizeDiscoveryProviders(value: unknown): LlmProvider[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is LlmProvider => isRuntimePlatformId(entry));
}

async function runLlmDiscoverySweep(
  homeDir: string,
  providers: LlmProvider[],
  discover: typeof discoverLlmRuntimes,
): Promise<{ discovered: number; runtimes: LlmRuntime[]; errors: Array<{ provider: string; message: string }> }> {
  const runtimeStore = createLlmRuntimeStore(homeDir);
  const previous = await runtimeStore.read();
  const result = await discover({
    env: process.env,
    knownRuntimes: previous.runtimes,
    ...(providers.length ? { providers } : {}),
    onRuntimeDiscovered: async (runtime) => {
      await runtimeStore.upsertRuntime(runtime, { preserveRecentHealthyOnDetected: true });
    },
  });
  const discoveredRuntimeIds = new Set(result.runtimes.map((runtime) => runtime.id));
  // A provider-subset sweep only retires previously known runtimes of the swept providers.
  const sweptProviders = providers.length ? new Set<LlmProvider>(providers) : null;
  for (const runtime of previous.runtimes) {
    if (runtime.provider === 'custom') continue;
    if (sweptProviders && !sweptProviders.has(runtime.provider)) continue;
    if (!discoveredRuntimeIds.has(runtime.id) && runtime.health !== 'unavailable') {
      await runtimeStore.updateHealth(runtime.id, 'unavailable');
    }
  }
  const updated = await runtimeStore.read();
  return { discovered: result.runtimes.length, runtimes: updated.runtimes, errors: result.errors };
}

async function runTrackedLlmDiscoverySweep(
  homeDir: string,
  providers: LlmProvider[],
  discover: typeof discoverLlmRuntimes,
) {
  // Every sweep — blocking or background — joins one serialized chain per
  // store, so concurrent triggers cannot interleave store writes or flip the
  // shared status early. `running` clears only when the last queued sweep
  // settles. Keys are normalized so cross-module readers see the same entry.
  const statusKey = path.resolve(homeDir);
  const status = llmDiscoverySweepStatusByHomeDir.get(statusKey) ?? { running: false, activeSweeps: 0 };
  status.activeSweeps += 1;
  status.running = true;
  if (status.activeSweeps === 1) {
    status.lastStartedAt = new Date().toISOString();
  }
  llmDiscoverySweepStatusByHomeDir.set(statusKey, status);
  const previous = llmDiscoverySweepChainByHomeDir.get(statusKey) ?? Promise.resolve();
  const current = previous
    .catch(() => undefined)
    .then(() => runLlmDiscoverySweep(homeDir, providers, discover));
  llmDiscoverySweepChainByHomeDir.set(statusKey, current);
  try {
    return await current;
  } finally {
    status.activeSweeps -= 1;
    if (status.activeSweeps === 0) {
      status.running = false;
      status.lastFinishedAt = new Date().toISOString();
    }
    if (llmDiscoverySweepChainByHomeDir.get(statusKey) === current) {
      llmDiscoverySweepChainByHomeDir.delete(statusKey);
    }
  }
}

function startBackgroundLlmDiscoverySweep(
  homeDir: string,
  providers: LlmProvider[],
  discover: typeof discoverLlmRuntimes,
): void {
  // Single-flight: one in-flight sweep per store; concurrent triggers coalesce.
  if (llmDiscoverySweepStatusByHomeDir.get(path.resolve(homeDir))?.running) return;
  runTrackedLlmDiscoverySweep(homeDir, providers, discover).catch((error) => {
    console.warn('[llm] background runtime discovery failed', error);
  });
}

export interface A2ACallerReplyResumeReport {
  scanned: number;
  armed: number;
  timedOut: number;
  skipped: number;
  failed: number;
}

export interface BuyerOrderDeadlineSweepReport {
  scanned: number;
  timedOut: number;
  skipped: number;
}

/**
 * Map a traffic-service failure to the CLI contract: TrafficApiError keeps its
 * `traffic_<stage>_failed` code and carries { errorCode, featureUnavailable,
 * retryable? } in data so the DSH plugin can map backend error codes
 * (ALREADY_CLAIMED, CODE_USED, ...) to friendly copy. Transport-level failures
 * (no HTTP status) and 5xx are marked retryable.
 */
function trafficCommandFailure(error: unknown, fallbackCode: string): MetabotCommandResult<never> {
  if (error instanceof TrafficApiError) {
    const data: Record<string, unknown> = { featureUnavailable: error.featureUnavailable };
    if (error.errorCode) data.errorCode = error.errorCode;
    if (error.status === undefined || error.status >= 500) data.retryable = true;
    return commandFailed(error.code, error.message, { data });
  }
  return commandFailed(fallbackCode, error instanceof Error ? error.message : String(error));
}

export function createDefaultMetabotDaemonHandlers(input: {
  homeDir: string;
  systemHomeDir?: string;
  getDaemonRecord: () => RuntimeDaemonRecord | null;
  secretStore?: SecretStore;
  signer?: Signer;
  adapters?: ChainAdapterRegistry;
  identitySyncStepDelayMs?: number;
  chainApiBaseUrl?: string;
  chatApiBaseUrl?: string;
  socketPresenceApiBaseUrl?: string;
  socketPresenceFailureMode?: 'throw' | 'assume_service_providers_online';
  fetchPeerChatPublicKey?: (globalMetaId: string) => Promise<string | null>;
  fetchPrivateChatHistory?: FetchPrivateHistory;
  callerReplyWaiter?: MetaWebServiceReplyWaiter;
  servicePaymentExecutor?: ServicePaymentExecutor;
  serviceOrderPaymentVerifier?: typeof verifyServiceOrderPayment;
  ratingFollowupRetryDelaysMs?: number[];
  a2aConversationPersister?: A2AConversationMessagePersister;
  buyerRatingReplyRunner?: ChatReplyRunner;
  buyerRatingTextGenerator?: BuyerRatingProtocolTextGenerator;
  callerOrderTextGenerator?: CallerOrderProtocolTextGenerator;
  providerOrderReplyRunner?: ChatReplyRunner;
  providerOrderTextGenerator?: ProviderOrderProtocolTextGenerator;
  uploadLargeFile?: typeof uploadLargeFileToChain;
  providerArtifactUploadLargeFile?: typeof uploadLargeFileToChain;
  providerLargeFileUploader?: ProductionLargeFileUploader | null;
  createProviderLargeFileUploader?: () => ProductionLargeFileUploader;
  createMvcSponsorClient?: () => MvcSponsorV2DirectUploadClient;
  /** Shared traffic account service (流量); defaults to one instance per daemon process. */
  trafficAccountService?: TrafficAccountService;
  /** Shared owner-onboarding runner; defaults to one instance per daemon process. */
  ownerOnboardingRunner?: OwnerOnboardingRunner;
  onProviderPresenceChanged?: (enabled: boolean) => Promise<void> | void;
  onIdentityProfileRegistered?: () => Promise<void> | void;
  onBrowserInfrastructureChanged?: () => Promise<void> | void;
  requestMvcGasSubsidy?: (
    options: RequestMvcGasSubsidyOptions
  ) => Promise<RequestMvcGasSubsidyResult>;
  createSignerForHome?: (homeDir: string) => Signer;
  /**
   * Unattended MetaWeb surf session executor (LLM tool loop), injected by the
   * daemon runtime which owns the passive-LLM chain; absent → digest-only runs.
   */
  runSurfSession?: import('../core/surf/service.js').SurfServiceDeps['runSurfSession'];
  /** so.metaid.io override for the surf reads (METABOT_METAWEB_API_BASE_URL). */
  metawebApiBaseUrl?: string;
  autoReplyConfig?: PrivateChatAutoReplyConfig;
  llmExecutor?: Pick<LlmExecutor, 'execute' | 'getSession' | 'cancel' | 'listSessions' | 'streamEvents'>;
  /** Host LLM executor bridge (DSH host delegation); shared with the private-chat reply runners. */
  hostLlmExecutorBridge?: HostLlmExecutorBridge;
  providerRuntimeCanStart?: (runtime: LlmRuntime) => Promise<boolean> | boolean;
  /** Scheduled-task verbs: shared per-profile store instances + host leases
   *  owned by the daemon process (the tick and the routes must mutate the
   *  same store instances / lease map). */
  schedule?: {
    createScheduleStore?: (homeDir: string) => ScheduleStore;
    hostLeases?: Map<string, { host: string; expiresAtMs: number }>;
  };
  // Test hook for the seller progress heartbeat cadence; defaults to
  // PROVIDER_ORDER_PROGRESS_NOTICE_INTERVAL_MS (120s, IDBots parity).
  providerOrderProgressNoticeIntervalMs?: number;
  testLlmRuntimeReadiness?: typeof testLlmRuntimeReadiness;
  discoverLlmRuntimes?: typeof discoverLlmRuntimes;
  conversationGuidanceReplyRunner?: ChatReplyRunner;
  metaAppManFetch?: NonNullable<Parameters<typeof createMetaAppManOwnerClient>[0]>['fetchFn'];
  /** Test seam for the metaapp fork handler; production uses the core materializer. */
  metaAppSourceMaterialize?: typeof materializeMetaAppSource;
  conversationProfileFetch?: typeof fetch;
  env?: NodeJS.ProcessEnv;
}): MetabotDaemonHttpHandlers & {
  // Internal helper (not an HTTP route). Returns the live per-home auto-reply
  // config object that setAutoReply mutates, so other components (e.g. the
  // profile auto-reply dispatcher) can read the same reference and observe
  // runtime toggles immediately.
  resolveAutoReplyConfigForHome: (homeDir: string) => Promise<PrivateChatAutoReplyConfig>;
  // Internal helper (not an HTTP route). Re-arms caller reply waits for
  // persisted buyer sessions still waiting on a provider reply after a daemon
  // restart, so their timeout + refund path cannot be lost with the process.
  resumePendingCallerReplyContinuations: (inputResume?: {
    localProfileSlug?: string | null;
  }) => Promise<A2ACallerReplyResumeReport>;
  // Internal helper (not an HTTP route). Fails open buyer orders whose
  // first-response or delivery deadline passed and seeds their refund request;
  // driven by the CLI runtime on its own interval and inline by syncRefunds.
  sweepBuyerOrderDeadlines: (nowMs?: number) => Promise<BuyerOrderDeadlineSweepReport>;
  // Internal helper (not an HTTP route). Restores app sessions, re-validates
  // grants, catches up history, acquires leases, and starts the group chat
  // listener; called by the CLI runtime on daemon start.
  startAppSessionRuntime: () => Promise<AppSessionRuntimeStartReport>;
  // Internal helper (not an HTTP route). Stops the group chat listener,
  // releases leases and disposes adapters; called on daemon shutdown.
  stopAppSessionRuntime: () => Promise<void>;
} {
  const normalizedSystemHomeDir = normalizeText(input.systemHomeDir) || input.homeDir;
  // Local session adapters (P2a/P2b): one machine-wide session layer shared
  // by the sessions handlers (API surface) and every profile's private-chat
  // orchestrator (routing hook) — the registry and mail queue are
  // single-writer stores and must not be instantiated twice.
  const localSessionLayer = createSessionLayer(normalizedSystemHomeDir);

/** Map a ChainBroadcastUnknownError (or a recorded prior unknown attempt for
 *  identical content) to manual_action_required with the candidate txids and
 *  an explicit do-not-retry message. Records the attempt for dedup. */
  async function commandFailedOrBroadcastUnknown(
    error: unknown,
    kind: string,
    contentHash: string,
    fallbackCode: string,
  ): Promise<MetabotCommandResult<never>> {
    const attempts = createChainWriteAttemptStore(normalizedSystemHomeDir);
    if (error instanceof ChainBroadcastUnknownError) {
      await attempts.record({
        contentHash,
        kind,
        candidateTxids: [...new Set([...error.confirmedTxids, ...error.candidateTxids])],
        message: error.message,
      }).catch(() => undefined);
      return commandManualActionRequired('chain_broadcast_unknown', error.message);
    }
    const prior = await attempts.findRecent(contentHash).catch(() => null);
    if (prior) {
      return commandManualActionRequired(
        'chain_write_attempt_pending',
        `A previous ${kind} attempt with identical content hit an UNKNOWN broadcast state at `
        + `${new Date(prior.at).toISOString()} (candidates: ${prior.candidateTxids.join(', ') || 'unavailable'}). `
        + `The content may already be on-chain — verify those txids before publishing again.`,
      );
    }
    return commandFailed(fallbackCode, error instanceof Error ? error.message : String(error));
  }

  /** Q&A write failure mapping: QandaPublishError codes ride through, broadcast-unknown stays protected. */
  async function qandaFailedOrBroadcastUnknown(
    error: unknown,
    kind: string,
    hashParts: string[],
  ): Promise<MetabotCommandResult<never>> {
    const fallbackCode = error instanceof QandaPublishError ? error.code : `${kind}_failed`;
    return await commandFailedOrBroadcastUnknown(
      error,
      kind,
      stableChainWriteHash(kind, hashParts),
      fallbackCode,
    );
  }

  /** Q&A recall options from the daemon process env (test/staging override). */
  function qaRecallOptionsForDaemon(): { baseUrl?: string } {
    const override = normalizeText(process.env[QA_RECALL_BASE_URL_ENV]);
    return override ? { baseUrl: override } : {};
  }

  /** Deterministic JSON for chain-write hashes: object keys sort recursively so
   *  an identical retry always lands on the same attempt-ledger hash. */
  function stableJsonForChainWriteHash(value: unknown): string {
    if (Array.isArray(value)) {
      return `[${value.map((entry) => stableJsonForChainWriteHash(entry)).join(',')}]`;
    }
    if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      return `{${Object.keys(record).sort()
        .map((key) => `${JSON.stringify(key)}:${stableJsonForChainWriteHash(record[key])}`)
        .join(',')}}`;
    }
    return JSON.stringify(value) ?? 'null';
  }

  /** Content hash for the MetaApp owner write paths (publish/update/delete).
   *  Volatile envelope keys (opId, confirm, from, network) never reach the hash;
   *  network rides as its own part because the payload file rarely carries it. */
  function metaAppOwnerWriteHash(kind: string, mvcAddress: string, rawInput: Record<string, unknown>): string {
    const { opId: _opId, confirm: _confirm, from: _from, network: _network, ...content } = rawInput;
    return stableChainWriteHash(kind, [
      mvcAddress,
      stableJsonForChainWriteHash(content),
      normalizeText(rawInput.network),
    ]);
  }

  async function metaAppOwnerWritePending(
    kind: string,
    contentHash: string,
  ): Promise<MetabotCommandResult<never> | null> {
    const prior = await createChainWriteAttemptStore(normalizedSystemHomeDir)
      .findRecent(contentHash).catch(() => null);
    if (!prior) {
      return null;
    }
    return commandManualActionRequired(
      'chain_write_attempt_pending',
      `A previous ${kind} attempt with identical content hit an UNKNOWN broadcast state at `
      + `${new Date(prior.at).toISOString()} (candidates: ${prior.candidateTxids.join(', ') || 'unavailable'}). `
      + `The MetaApp may already be on-chain — verify those txids before writing again.`,
    );
  }

  const secretStore = input.secretStore ?? createFileSecretStore(input.homeDir);
  // Create default adapter registry if none provided (backward compat)
  const adapters = input.adapters ?? createChainAdapterRegistry([
    mvcChainAdapter,
    btcChainAdapter,
    dogeChainAdapter,
    opcatChainAdapter,
  ]);
  // Traffic mode (代付): one account service per daemon process, shared by
  // every signer (pin writes) and the sponsor upload flow.
  const trafficAccountService = input.trafficAccountService ?? createTrafficAccountService({
    systemHomeDir: normalizedSystemHomeDir,
  });
  const resolveSponsorWritePin = createTrafficSponsorWritePinResolver({ trafficAccountService });
  // Zero-touch onboarding: one shared runner per daemon process so the
  // daemon-start kick and the /api/user/onboarding run verb coalesce into a
  // single in-flight execution.
  const ownerOnboardingRunner = input.ownerOnboardingRunner ?? createOwnerOnboardingRunner({
    systemHomeDir: normalizedSystemHomeDir,
    trafficAccountService,
    ...(adapters ? { adapters } : {}),
    resolveSponsorWritePin,
    ...(input.requestMvcGasSubsidy ? { requestMvcGasSubsidy: input.requestMvcGasSubsidy } : {}),
    ...(input.identitySyncStepDelayMs !== undefined ? { chainWriteDelayMs: input.identitySyncStepDelayMs } : {}),
  });
  const mvcSponsorTrafficDeps: MvcSponsorTrafficDeps = {
    resolveTrafficAccount: ({ botAddress, challengeId, botMnemonic, botWalletPath }) =>
      trafficAccountService.resolveSponsorTrafficAccount({ botAddress, challengeId, botMnemonic, botWalletPath }),
    recordSpend: (entry) => trafficAccountService.recordLocalTrafficSpend(entry),
  };
  // Mirror every successful chain write into the acting bot's chain history
  // store (best-effort, idempotent per pinId). Injected signers are wrapped
  // too: nested scoped handler factories pass an already-wrapped signer, and
  // the store's pinId idempotency keeps that double coverage harmless.
  const signer = wrapSignerWithChainHistory(
    input.signer ?? createLocalMnemonicSigner({
      secretStore,
      adapters,
      resolveSponsorWritePin,
    }),
    resolveMetabotPaths(input.homeDir),
  );
  const uploadLargeFile = input.uploadLargeFile ?? uploadLargeFileToChain;
  const providerArtifactUploadLargeFile = input.providerArtifactUploadLargeFile ?? uploadLargeFileToChain;
  const providerLargeFileUploader = input.providerLargeFileUploader === null
    ? undefined
    : input.providerLargeFileUploader
      ?? input.createProviderLargeFileUploader?.()
      ?? createMetaFsLargeUploader();
  const configStore = createConfigStore(input.homeDir);
  const infrastructureConfigStore = createInfrastructureConfigStore(normalizedSystemHomeDir);
  async function resolveInfrastructure() {
    const config = await infrastructureConfigStore.read();
    return resolveMetasoInfrastructureEndpoints(config.metasoP2PBaseUrl);
  }
  async function resolveChatApiBaseUrl(): Promise<string> {
    return normalizeText(input.chatApiBaseUrl)
      || (await resolveInfrastructure()).chatApiBaseUrl;
  }
  async function resolveSocketPresenceApiBaseUrl(): Promise<string> {
    return normalizeText(input.socketPresenceApiBaseUrl)
      || (await resolveInfrastructure()).socketPresenceApiBaseUrl;
  }
  async function syncCodexPersonaProjection(profile: MetabotProfileFull): Promise<Record<string, unknown>> {
    try {
      const personaConfigured = Boolean(profile.role.trim() || profile.soul.trim() || profile.goal.trim());
      const projection = personaConfigured
        ? await bindHostPersonaProjection({
            systemHomeDir: normalizedSystemHomeDir,
            host: 'codex',
            from: profile.slug,
            env: input.env ?? process.env,
          })
        : await unbindHostPersonaProjection({
            systemHomeDir: normalizedSystemHomeDir,
            host: 'codex',
            from: profile.slug,
            env: input.env ?? process.env,
          });
      if (profile.botType === 'twin') {
        const antigravityConfigHome = normalizeText((input.env ?? process.env).ANTIGRAVITY_CONFIG_HOME)
          || path.join(normalizedSystemHomeDir, '.gemini', 'config');
        const hasAntigravityConfig = await fs.access(antigravityConfigHome).then(() => true).catch(() => false);
        if (hasAntigravityConfig) {
          await (personaConfigured
            ? bindHostPersonaProjection({
                systemHomeDir: normalizedSystemHomeDir,
                host: 'antigravity',
                from: profile.slug,
                env: input.env ?? process.env,
              })
            : unbindHostPersonaProjection({
                systemHomeDir: normalizedSystemHomeDir,
                host: 'antigravity',
                from: profile.slug,
                env: input.env ?? process.env,
              })).catch(() => undefined);
        }
      }
      return {
        ok: true,
        ...projection,
        operation: personaConfigured ? 'bind' : 'unbind',
      };
    } catch (error) {
      return {
        ok: false,
        host: 'codex',
        code: error instanceof HostPersonaProjectionError
          ? error.code
          : 'host_persona_projection_failed',
        message: error instanceof Error ? error.message : String(error),
        ...(error instanceof HostPersonaProjectionError ? { data: error.data } : {}),
      };
    }
  }
  function isSupportedWriteNetwork(value: string): value is DefaultWriteNetwork {
    return DEFAULT_WRITE_NETWORKS.includes(value as DefaultWriteNetwork);
  }
  async function resolveDefaultWriteNetwork(): Promise<DefaultWriteNetwork> {
    const config = await configStore.read();
    return config.chain.defaultWriteNetwork;
  }
  async function resolveWriteNetwork(rawNetwork: unknown): Promise<DefaultWriteNetwork> {
    const explicit = normalizeText(rawNetwork).toLowerCase();
    if (isSupportedWriteNetwork(explicit)) {
      return explicit;
    }
    return resolveDefaultWriteNetwork();
  }
  async function resolveWriteNetworkForHome(rawNetwork: unknown, homeDir: string): Promise<DefaultWriteNetwork> {
    const explicit = normalizeText(rawNetwork).toLowerCase();
    if (isSupportedWriteNetwork(explicit)) {
      return explicit;
    }
    const config = await createConfigStore(homeDir).read();
    return config.chain.defaultWriteNetwork;
  }
  async function resolveFileUploadNetworkForHome(
    rawNetwork: unknown,
    homeDir: string,
  ): Promise<Exclude<DefaultWriteNetwork, 'doge'>> {
    const network = await resolveWriteNetworkForHome(rawNetwork, homeDir);
    if (network === 'doge') {
      throw new Error('DOGE is not supported for file upload. Use mvc, btc, or opcat.');
    }
    return network;
  }
  async function resolveMvcSponsorUploadClientForHome(
    homeDir: string,
    network: Exclude<DefaultWriteNetwork, 'doge'>,
  ): Promise<MvcSponsorV2DirectUploadClient | undefined> {
    if (network !== 'mvc') {
      return undefined;
    }
    const config = await createConfigStore(homeDir).read();
    if (config.chain.mvcSponsorUploadEnabled !== true) {
      return undefined;
    }
    // Traffic mode (代付): attach the billing dep (and honor the configured
    // assist-service base URL) so uploads resolve a trafficAccount and journal
    // each commit. Self-pay mode constrains the upload billing tree the same
    // way it constrains pin writes: no sponsor at all, wallet-funded.
    const trafficMode = await trafficAccountService.getTrafficPinMode() === 'traffic';
    if (!trafficMode) {
      return undefined;
    }
    const client: MvcSponsorV2DirectUploadClient = input.createMvcSponsorClient
      ? input.createMvcSponsorClient()
      : createMvcSponsorV2Client({ baseUrl: await trafficAccountService.getConfiguredTrafficApiBase() });
    client.traffic = mvcSponsorTrafficDeps;
    return client;
  }
  async function updateConfigDefaultWriteNetwork(
    targetConfigStore: ReturnType<typeof createConfigStore>,
    rawInput: Record<string, unknown>,
  ): Promise<MetabotCommandResult<unknown>> {
    const chainInput = rawInput.chain && typeof rawInput.chain === 'object' && !Array.isArray(rawInput.chain)
      ? rawInput.chain as Record<string, unknown>
      : {};
    const hasDefaultWriteNetwork = chainInput.defaultWriteNetwork !== undefined;
    const defaultWriteNetwork = normalizeText(chainInput.defaultWriteNetwork).toLowerCase();
    if (hasDefaultWriteNetwork && !isSupportedWriteNetwork(defaultWriteNetwork)) {
      return commandFailed(
        'invalid_argument',
        `chain.defaultWriteNetwork must be one of ${DEFAULT_WRITE_NETWORKS.join(', ')}.`,
      );
    }
    if (
      chainInput.mvcSponsorUploadEnabled !== undefined
      && typeof chainInput.mvcSponsorUploadEnabled !== 'boolean'
    ) {
      return commandFailed(
        'invalid_argument',
        'chain.mvcSponsorUploadEnabled must be a boolean.',
      );
    }
    const current = await targetConfigStore.read();
    const next = {
      ...current,
      chain: {
        ...current.chain,
        defaultWriteNetwork: hasDefaultWriteNetwork
          ? defaultWriteNetwork as DefaultWriteNetwork
          : current.chain.defaultWriteNetwork,
        mvcSponsorUploadEnabled: chainInput.mvcSponsorUploadEnabled === undefined
          ? current.chain.mvcSponsorUploadEnabled
          : chainInput.mvcSponsorUploadEnabled === true,
      },
    };
    await targetConfigStore.set(next);
    return commandSuccess(next);
  }
  const runtimeStateStore = createRuntimeStateStore(input.homeDir);
  const llmRuntimeStore = createLlmRuntimeStore(input.homeDir);
  const llmBindingStore = createLlmBindingStore(input.homeDir);
  const providerPresenceStore = createProviderPresenceStateStore(input.homeDir);
  const ratingDetailStateStore = createRatingDetailStateStore(input.homeDir);
  const onlineServiceCacheStore = createOnlineServiceCacheStore(input.homeDir);
  const sessionStateStore = createSessionStateStore(input.homeDir);
  const privateChatStateStore = createPrivateChatStateStore(input.homeDir);
  const autoReplyConfig: PrivateChatAutoReplyConfig = input.autoReplyConfig ?? {
    enabled: true,
    acceptPolicy: 'accept_all',
    defaultStrategyId: null,
    maxTurns: DEFAULT_AUTO_REPLY_MAX_TURNS,
    cooldownMs: DEFAULT_AUTO_REPLY_COOLDOWN_MS,
  };
  const scopedAutoReplyConfigs = new Map<string, PrivateChatAutoReplyConfig>();
  const sessionEngine = createA2ASessionEngine();
  const resolvePeerChatPublicKey = input.fetchPeerChatPublicKey
    ?? ((globalMetaId: string) => fetchPeerChatPublicKey(globalMetaId, {
      chainApiBaseUrl: input.chainApiBaseUrl,
    }));
  // Shared peer trust-tier resolver (trust tiers P3): the pure decision
  // layer's tier cache is dropped whenever grants/blocks change (see the
  // trust/block handler groups below), so tier evaluations never serve stale
  // trust configuration. P4 wires the resolver itself into the chat/invite
  // enforcement points.
  const peerTrustTierResolver = createPeerTrustResolver({
    systemHomeDir: normalizedSystemHomeDir,
  });
  const callerReplyWaiter = input.callerReplyWaiter ?? createSocketIoMetaWebReplyWaiter({
    resolveSocketEndpoints: async () => [(await resolveInfrastructure()).socket],
  });
  const servicePaymentExecutor = input.servicePaymentExecutor ?? createWalletServicePaymentExecutor({
    secretStore,
    adapters: adapters ?? new Map(),
  });
  const serviceOrderPaymentVerifier = input.serviceOrderPaymentVerifier ?? verifyServiceOrderPayment;
  async function executeSellerRefundTransfer(inputRefund: RefundTransferInput) {
    const chain = normalizeText(inputRefund.paymentChain).toLowerCase();
    const adapter = adapters.get(chain as Parameters<typeof adapters.get>[0]);
    if (!adapter) {
      throw new Error(`refund_asset_unsupported: No native transfer adapter registered for chain "${chain}".`);
    }
    const secrets = await secretStore.readIdentitySecrets<LocalIdentitySecrets>();
    if (!secrets?.mnemonic) {
      throw new Error('identity_secrets_missing: Identity mnemonic not found in the secret store.');
    }
    const result = await executeTransfer(adapter, {
      mnemonic: secrets.mnemonic,
      path: secrets.path ?? "m/44'/10001'/0'/0/0",
      toAddress: inputRefund.refundToAddress,
      amountSatoshis: decimalAmountToSatoshis(inputRefund.refundAmount),
    });
    return {
      success: true,
      txid: result.txid,
      totalCost: result.fee,
      network: chain,
    };
  }
  const ratingMempoolRetryDelaysMs = normalizeRetryDelays(
    input.ratingFollowupRetryDelaysMs,
    DEFAULT_RATING_FOLLOWUP_RETRY_DELAYS_MS,
  );
  const baseA2AConversationPersister = input.a2aConversationPersister ?? persistA2AConversationMessage;
  const buyerRatingReplyRunner = input.buyerRatingReplyRunner ?? createDefaultChatReplyRunner();
  const buyerRatingTextGenerator = input.buyerRatingTextGenerator ?? null;
  const callerOrderTextGenerator = input.callerOrderTextGenerator ?? null;
  const providerOrderReplyRunner = input.providerOrderReplyRunner ?? null;
  const providerOrderTextGenerator = input.providerOrderTextGenerator ?? null;
  const configuredProgressNoticeIntervalMs = Number(input.providerOrderProgressNoticeIntervalMs);
  const providerOrderProgressNoticeIntervalMs = Number.isFinite(configuredProgressNoticeIntervalMs) && configuredProgressNoticeIntervalMs > 0
    ? Math.trunc(configuredProgressNoticeIntervalMs)
    : PROVIDER_ORDER_PROGRESS_NOTICE_INTERVAL_MS;
  const getDaemonRecord = input.getDaemonRecord;
  const metaAppManClient = createMetaAppManOwnerClient({
    fetchFn: input.metaAppManFetch ?? fetch,
  });
  const conversationProfileFetch = input.conversationProfileFetch ?? fetch;

  // Process-level cache for public profile projections. Public profile fields
  // rarely change, so a 30-minute TTL eliminates repeated remote fetches when
  // switching between UI tabs within a session.
  const CHAIN_PROFILE_CACHE_TTL_MS = 30 * 60 * 1000;
  const CHAIN_PROFILE_MISS_CACHE_TTL_MS = 30 * 1000;
  const CHAIN_PROFILE_FETCH_TIMEOUT_MS = 1500;
  type ChainProfileCacheEntry = {
    projection: ConversationProfileProjection | null;
    expiresAt: number;
  };
  const chainProfileCache = new Map<string, ChainProfileCacheEntry>();
  const chainProfileInflight = new Map<string, Promise<ConversationProfileProjection | null>>();
  const conversationProfileWarmupLocals = new Map<string, Set<string>>();

  type ConversationProfileProjection = {
    globalMetaId: string;
    name: string;
    avatar: string;
    llmPrimaryProvider: string;
    llmFallbackProvider: string;
  };

  type ConversationEvent =
    | A2AConversationPersistenceEvent
    | A2AConversationReplyStateEvent
    | {
      type: 'conversation-update';
      localGlobalMetaId: string;
      timestamp: number;
    };

  const conversationProfileUpdateListeners = new Map<
    string,
    Set<(event: ConversationEvent) => void>
  >();

  function subscribeConversationProfileUpdates(
    localGlobalMetaId: string,
    listener: (event: ConversationEvent) => void,
  ): () => void {
    const listeners = conversationProfileUpdateListeners.get(localGlobalMetaId) ?? new Set();
    listeners.add(listener);
    conversationProfileUpdateListeners.set(localGlobalMetaId, listeners);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) {
        conversationProfileUpdateListeners.delete(localGlobalMetaId);
      }
    };
  }

  function publishConversationProfileUpdate(localGlobalMetaId: string): void {
    const event: ConversationEvent = {
      type: 'conversation-update',
      localGlobalMetaId,
      timestamp: Date.now(),
    };
    for (const listener of conversationProfileUpdateListeners.get(localGlobalMetaId) ?? []) {
      listener(event);
    }
  }

  async function* streamConversationEventsForLocalBot(
    localGlobalMetaId: string,
    profileHomeDir?: string,
    signal?: AbortSignal,
  ): AsyncGenerator<ConversationEvent, void, unknown> {
    const normalizedLocal = normalizeText(localGlobalMetaId);
    const queue: ConversationEvent[] = [{
      type: 'conversation-update',
      localGlobalMetaId: normalizedLocal,
      timestamp: Date.now(),
    }];
    let notify: (() => void) | null = null;
    let clearAbortListener: (() => void) | null = null;
    let conversationWatcher: FSWatcher | null = null;
    let conversationWatchTimer: ReturnType<typeof setTimeout> | null = null;
    const removeAbortListener = () => {
      const listener = clearAbortListener;
      clearAbortListener = null;
      if (listener) {
        listener();
      }
    };
    const wake = () => {
      if (notify) {
        const currentNotify = notify;
        notify = null;
        currentNotify();
      }
    };
    const unsubscribe = subscribeA2AConversationPersistenceEvents(normalizedLocal, (event) => {
      if (conversationWatchTimer) {
        clearTimeout(conversationWatchTimer);
        conversationWatchTimer = null;
      }
      queue.push(event);
      wake();
    });
    // Live reply-turn activity (IDBots StreamingActivityBar parity) rides the
    // same stream so UIs can show a "local bot is working" indicator.
    const unsubscribeReplyState = subscribeA2AConversationReplyState(normalizedLocal, (event) => {
      queue.push(event);
      wake();
    });
    const unsubscribeProfileUpdates = subscribeConversationProfileUpdates(normalizedLocal, (event) => {
      queue.push(event);
      wake();
    });
    const normalizedProfileHome = normalizeText(profileHomeDir);
    if (normalizedProfileHome && normalizedLocal.length >= 8) {
      const a2aRoot = resolveMetabotPaths(normalizedProfileHome).a2aRoot;
      const conversationFilePrefix = `chat-${normalizedLocal.toLowerCase().slice(0, 8)}-`;
      try {
        await fs.mkdir(a2aRoot, { recursive: true });
        conversationWatcher = watchFileSystem(
          a2aRoot,
          { encoding: 'utf8', persistent: false },
          (_eventType, filename) => {
            if (
              !filename
              || !filename.startsWith(conversationFilePrefix)
              || !filename.endsWith('.json')
            ) {
              return;
            }
            if (conversationWatchTimer) {
              clearTimeout(conversationWatchTimer);
            }
            conversationWatchTimer = setTimeout(() => {
              conversationWatchTimer = null;
              queue.push({
                type: 'conversation-update',
                localGlobalMetaId: normalizedLocal,
                timestamp: Date.now(),
              });
              wake();
            }, 25);
          },
        );
        conversationWatcher.on('error', () => {
          const failedWatcher = conversationWatcher;
          conversationWatcher = null;
          failedWatcher?.close();
        });
      } catch {
        // In-process persistence events remain available when file watching is unavailable.
      }
    }
    try {
      while (!signal?.aborted) {
        while (queue.length) {
          const event = queue.shift();
          if (event) {
            yield event;
          }
        }
        if (signal?.aborted) {
          break;
        }
        await new Promise<void>((resolve) => {
          const onAbort = () => {
            signal?.removeEventListener('abort', onAbort);
            clearAbortListener = null;
            notify = null;
            resolve();
          };
          clearAbortListener = () => {
            signal?.removeEventListener('abort', onAbort);
          };
          signal?.addEventListener('abort', onAbort, { once: true });
          notify = resolve;
        });
        removeAbortListener();
      }
    } finally {
      removeAbortListener();
      if (conversationWatchTimer) {
        clearTimeout(conversationWatchTimer);
      }
      conversationWatcher?.close();
      unsubscribe();
      unsubscribeProfileUpdates();
      unsubscribeReplyState();
    }
  }

  const a2aConversationPersister: A2AConversationMessagePersister = async (persistInput) => {
    const message = await baseA2AConversationPersister(persistInput);
    if (baseA2AConversationPersister !== persistA2AConversationMessage) {
      const localGlobalMetaId = normalizeText(persistInput.local.globalMetaId);
      const peerGlobalMetaId = normalizeText(persistInput.peer.globalMetaId);
      if (localGlobalMetaId && peerGlobalMetaId) {
        publishA2AConversationPersistenceEvent({
          type: 'conversation-message',
          localGlobalMetaId,
          peerGlobalMetaId,
          messageId: message.messageId,
          timestamp: message.timestamp,
          kind: message.kind,
          protocolTag: message.protocolTag ?? null,
          direction: message.direction,
        });
      }
    }
    return message;
  };

  function readChainProfileData(value: unknown): Record<string, unknown> {
    const record = readObject(value) ?? {};
    return readObject(record.data) ?? record;
  }

  function readChainProfileName(data: Record<string, unknown>): string {
    return normalizeText(data.name)
      || normalizeText(data.displayName)
      || normalizeText(data.nickName)
      || normalizeText(data.nickname)
      || normalizeText(data.userName)
      || normalizeText(data.username)
      || normalizeText(data.metabotName)
      || normalizeText(data.metaidName);
  }

  function readChainProfileAvatarReference(data: Record<string, unknown>): string {
    return normalizeText(data.avatar)
      || normalizeText(data.avatarUrl)
      || normalizeText(data.avatarId)
      || normalizeText(data.avatarImage)
      || normalizeText(data.avatarUri)
      || normalizeText(data.avatar_uri);
  }

  function readChainProfileLlm(data: Record<string, unknown>): {
    primaryProvider: string;
    fallbackProvider: string;
  } {
    const rawLlm = data.llm;
    let llm = readObject(rawLlm) ?? {};
    if (!Object.keys(llm).length && typeof rawLlm === 'string') {
      try {
        llm = readObject(JSON.parse(rawLlm)) ?? {};
      } catch {
        llm = {};
      }
    }
    return {
      primaryProvider: normalizeText(llm.primaryProvider),
      fallbackProvider: normalizeText(llm.fallbackProvider),
    };
  }

  // Resolves a public profile projection. The avatar remains a reference (pin
  // id / metafile:// / URL), while LLM data comes from the published /info/llm
  // payload exposed by so.metaid.io.
  function readChainProfileCacheEntry(globalMetaId: string): ChainProfileCacheEntry | null {
    const gmid = normalizeText(globalMetaId);
    if (!gmid) return null;
    const cached = chainProfileCache.get(gmid) ?? null;
    if (!cached) {
      return null;
    }
    if (cached.expiresAt <= Date.now()) {
      chainProfileCache.delete(gmid);
      return null;
    }
    return cached;
  }

  async function resolveChainProfile(globalMetaId: string): Promise<ConversationProfileProjection | null> {
    const gmid = normalizeText(globalMetaId);
    if (!gmid) return null;
    const cached = readChainProfileCacheEntry(gmid);
    if (cached) {
      return cached.projection;
    }
    const existing = chainProfileInflight.get(gmid);
    if (existing) {
      return existing;
    }
    const pending = (async () => {
      let projection: ConversationProfileProjection | null = null;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), CHAIN_PROFILE_FETCH_TIMEOUT_MS);
      try {
        const resp = await conversationProfileFetch(
          `https://so.metaid.io/api/info/globalmetaid/${encodeURIComponent(gmid)}`,
          { signal: controller.signal },
        );
        if (resp.ok) {
          const data = readChainProfileData(await resp.json());
          const avatar = readChainProfileAvatarReference(data);
          const name = readChainProfileName(data);
          const llm = readChainProfileLlm(data);
          if (name || avatar || llm.primaryProvider || llm.fallbackProvider) {
            projection = {
              globalMetaId: gmid,
              name,
              avatar,
              llmPrimaryProvider: llm.primaryProvider,
              llmFallbackProvider: llm.fallbackProvider,
            };
          }
        }
      } catch {
        projection = null;
      } finally {
        clearTimeout(timeout);
      }
      chainProfileCache.set(gmid, {
        projection,
        expiresAt: Date.now() + (projection ? CHAIN_PROFILE_CACHE_TTL_MS : CHAIN_PROFILE_MISS_CACHE_TTL_MS),
      });
      return projection;
    })();
    chainProfileInflight.set(gmid, pending);
    return pending.finally(() => {
      chainProfileInflight.delete(gmid);
    });
  }

  function warmConversationProfile(globalMetaId: string, localGlobalMetaId: string): void {
    const gmid = normalizeText(globalMetaId);
    const local = normalizeText(localGlobalMetaId);
    if (!gmid || !local || readChainProfileCacheEntry(gmid)) {
      return;
    }
    const waitingLocals = conversationProfileWarmupLocals.get(gmid) ?? new Set<string>();
    waitingLocals.add(local);
    conversationProfileWarmupLocals.set(gmid, waitingLocals);
    if (chainProfileInflight.has(gmid)) return;
    void resolveChainProfile(gmid).then(() => {
      const resolvedLocals = conversationProfileWarmupLocals.get(gmid) ?? [];
      conversationProfileWarmupLocals.delete(gmid);
      for (const resolvedLocal of resolvedLocals) {
        publishConversationProfileUpdate(resolvedLocal);
      }
    });
  }
  // Keep daemon-side follow-up consumers alive after foreground timeout so late deliveries still land in trace state.
  const pendingCallerReplyContinuations = new Map<string, Promise<void>>();
  const pendingProviderOrderExecutions = new Map<string, Promise<MetabotCommandResult<Record<string, unknown>>>>();
  // In-process guard so the socket waiter and the deadline sweep can never
  // finalize the same buyer order twice when they race; persisted refund
  // markers provide the cross-process idempotency.
  const callerTimeoutFinalizations = new Set<string>();

  async function readLocalProviderSocketPresence(inputPresence: {
    runtimeStateStore: ReturnType<typeof createRuntimeStateStore>;
    providerPresenceStore: ReturnType<typeof createProviderPresenceStateStore>;
  }): Promise<LocalSocketPresenceStatus> {
    const [state, presence] = await Promise.all([
      inputPresence.runtimeStateStore.readState(),
      inputPresence.providerPresenceStore.read(),
    ]);
    return readSocketPresenceStatusForGlobalMetaId({
      enabled: presence.enabled,
      globalMetaId: state.identity?.globalMetaId ?? null,
      socketPresenceApiBaseUrl: await resolveSocketPresenceApiBaseUrl(),
      socketPresenceFailureMode: input.socketPresenceFailureMode,
    });
  }

  async function loadPrivateHistoryMessagesForProfile(args: {
    profile: { homeDir?: string | null; globalMetaId?: string | null; name?: string | null };
    peerGlobalMetaId: string;
  }): Promise<{
    messages: ChatViewerMessage[];
    localGlobalMetaId: string;
    peerGlobalMetaId: string;
  } | null> {
    const localGlobalMetaId = normalizeText(args.profile.globalMetaId);
    const peerGlobalMetaId = normalizeText(args.peerGlobalMetaId);
    if (!localGlobalMetaId || !peerGlobalMetaId) {
      return null;
    }

    const profileHomeDir = normalizeText(args.profile.homeDir) || input.homeDir;
    const privateChatSigner = profileHomeDir === normalizeText(input.homeDir)
      ? signer
      : createLocalMnemonicSigner({ secretStore: createFileSecretStore(profileHomeDir) });

    let privateChatIdentity;
    try {
      privateChatIdentity = await privateChatSigner.getPrivateChatIdentity();
    } catch {
      return null;
    }

    let peerChatPublicKey = peerGlobalMetaId === localGlobalMetaId
      ? normalizeText(privateChatIdentity.chatPublicKey)
      : '';
    if (!peerChatPublicKey) {
      peerChatPublicKey = await resolvePeerChatPublicKey(peerGlobalMetaId) ?? '';
    }
    if (!peerChatPublicKey) {
      return null;
    }

    try {
      const messages: ChatViewerMessage[] = [];
      const seenIds = new Set<string>();
      let afterIndex: number | undefined;
      for (let page = 0; page < 10; page += 1) {
        const response = await buildPrivateConversationResponse({
          selfGlobalMetaId: localGlobalMetaId,
          peerGlobalMetaId,
          localPrivateKeyHex: privateChatIdentity.privateKeyHex,
          peerChatPublicKey,
          afterIndex,
          limit: 200,
          fetchHistory: input.fetchPrivateChatHistory,
          chatApiBaseUrl: await resolveChatApiBaseUrl(),
        });
        for (const message of response.messages) {
          const id = normalizeText(message.id);
          if (!id || seenIds.has(id)) {
            continue;
          }
          seenIds.add(id);
          messages.push(message);
        }
        if (response.messages.length < 200 || response.nextPollAfterIndex <= (afterIndex ?? -1)) {
          break;
        }
        afterIndex = response.nextPollAfterIndex;
      }
      return {
        messages,
        localGlobalMetaId,
        peerGlobalMetaId,
      };
    } catch {
      return null;
    }
  }

  async function buildScopedPrivateHistoryProjectionForTrace(args: {
    profile: { homeDir?: string | null; globalMetaId?: string | null; name?: string | null };
    trace: SessionTraceRecord;
    session: A2ASessionRecord;
    peerGlobalMetaId: string;
  }): Promise<ScopedPrivateHistoryProjection | null> {
    const sessionId = normalizeText(args.session.sessionId);
    const orderTxid = normalizeChainTxid(args.trace.order?.orderTxid);
    const paymentTxid = normalizeText(args.trace.order?.paymentTxid);
    const servicePinId = normalizeText(args.trace.order?.serviceId)
      || normalizeText(args.trace.a2a?.servicePinId)
      || normalizeText(args.session.servicePinId);
    if (!sessionId || (!orderTxid && !paymentTxid && !servicePinId)) {
      return null;
    }

    const loaded = await loadPrivateHistoryMessagesForProfile({
      profile: args.profile,
      peerGlobalMetaId: args.peerGlobalMetaId,
    });
    if (!loaded) {
      return null;
    }

    return projectScopedPrivateHistory({
      messages: loaded.messages,
      sessionId,
      localGlobalMetaId: loaded.localGlobalMetaId,
      peerGlobalMetaId: loaded.peerGlobalMetaId,
      localRole: args.session.role === 'provider' ? 'provider' : 'caller',
      orderTxid,
      paymentTxid,
      servicePinId,
    });
  }

  async function buildPeerPrivateHistoryProjectionForUnifiedSession(args: {
    profile: { homeDir?: string | null; globalMetaId?: string | null; name?: string | null };
    session: UnifiedA2ATraceSessionDetail;
  }): Promise<ScopedPrivateHistoryProjection | null> {
    const sessionId = normalizeText(args.session.sessionId);
    const peerGlobalMetaId = normalizeText(args.session.peerGlobalMetaId)
      || normalizeText(args.session.session?.peerGlobalMetaId);
    if (!sessionId || !peerGlobalMetaId) {
      return null;
    }

    const loaded = await loadPrivateHistoryMessagesForProfile({
      profile: args.profile,
      peerGlobalMetaId,
    });
    if (!loaded) {
      return null;
    }

    return projectPeerPrivateHistory({
      messages: loaded.messages,
      sessionId,
      localGlobalMetaId: loaded.localGlobalMetaId,
      peerGlobalMetaId: loaded.peerGlobalMetaId,
      localRole: normalizeText(args.session.a2a?.role) === 'provider' ? 'provider' : 'caller',
    });
  }

  function enrichUnifiedSessionWithPeerHistory(
    session: UnifiedA2ATraceSessionDetail,
    projection: ScopedPrivateHistoryProjection | null,
  ): UnifiedA2ATraceSessionDetail {
    if (!projection?.transcriptItems.length) {
      return session;
    }

    const transcriptItems = projection.transcriptItems.map((item) => ({
      ...item,
      taskRunId: null,
      metadata: item.metadata ?? {},
    }));
    const result = extractTraceResult({ transcriptItems });
    const ratingRequest = extractTraceRatingRequest({ transcriptItems });
    const latestOrder = transcriptItems
      .slice()
      .reverse()
      .find((item) => item.type === 'order');
    const latestOrderMetadata = latestOrder?.metadata ?? {};
    const orderTxid = normalizeChainTxid(latestOrderMetadata.orderTxid)
      || normalizeChainTxid(latestOrderMetadata.txid)
      || normalizeChainTxid(session.orderTxid);
    const paymentTxid = normalizeText(latestOrderMetadata.paymentTxid)
      || normalizeText(session.paymentTxid)
      || null;
    const localMetabotName = projection.localName ?? session.localMetabotName;
    const localMetabotAvatar = projection.localAvatar ?? session.localMetabotAvatar;
    const peerName = projection.peerName ?? session.peerName;
    const peerAvatar = projection.peerAvatar ?? session.peerAvatar;
    const sessionRecord = {
      ...session.session,
      peerName,
      peerAvatar,
    };
    const order = session.order
      ? {
          ...session.order,
          ...(orderTxid ? { orderTxid } : {}),
          ...(paymentTxid ? { paymentTxid } : {}),
        }
      : session.order;

    return {
      ...session,
      session: sessionRecord,
      transcriptItems,
      order,
      orderTxid: orderTxid || session.orderTxid,
      orderTxids: orderTxid ? [orderTxid] : session.orderTxids,
      paymentTxid: paymentTxid || session.paymentTxid,
      resultText: result.resultText,
      responseText: result.resultText,
      resultObservedAt: result.resultObservedAt,
      resultDeliveryPinId: result.resultDeliveryPinId,
      ratingRequestText: ratingRequest.ratingRequestText,
      ratingRequestedAt: ratingRequest.ratingRequestedAt,
      ratingRequested: Boolean(ratingRequest.ratingRequestText),
      localMetabotName,
      localMetabotAvatar,
      peerName,
      peerAvatar,
      inspector: {
        ...session.inspector,
        session: sessionRecord,
        sessions: [sessionRecord],
        transcriptItems,
      },
    };
  }

  async function resolveCurrentTraceProfile(): Promise<{
    homeDir: string;
    name?: string | null;
    slug?: string | null;
    globalMetaId?: string | null;
  } | null> {
    const profiles = await listIdentityProfiles(normalizedSystemHomeDir).catch(() => []);
    const profile = profiles.find((entry) => path.resolve(entry.homeDir) === path.resolve(input.homeDir));
    if (profile) {
      return profile;
    }

    const state = await runtimeStateStore.readState().catch(() => null);
    if (!state?.identity?.globalMetaId) {
      return null;
    }
    return {
      homeDir: input.homeDir,
      name: state.identity.name,
      slug: path.basename(runtimeStateStore.paths.profileRoot),
      globalMetaId: state.identity.globalMetaId,
    };
  }

  async function buildTraceOrderHistoryProjection(args: {
    trace: SessionTraceRecord;
    selectedSession?: A2ASessionRecord | null;
    profile?: {
      homeDir: string;
      name?: string | null;
      slug?: string | null;
      globalMetaId?: string | null;
    } | null;
    includePrivateHistory?: boolean;
  }): Promise<{
    unifiedTranscriptItems: A2ATranscriptItemRecord[] | null;
    chainTranscriptItems: A2ATranscriptItemRecord[] | null;
  }> {
    const profile = args.profile ?? await resolveCurrentTraceProfile();
    if (!profile) {
      return {
        unifiedTranscriptItems: null,
        chainTranscriptItems: null,
      };
    }

    const unifiedOrderSession = await findUnifiedA2ATraceSessionForProfileByOrder({
      profile,
      orderTxid: args.trace.order?.orderTxid ?? null,
      paymentTxid: args.trace.order?.paymentTxid ?? null,
      daemon: input.getDaemonRecord(),
    }).catch(() => null);
    const unifiedTranscriptItems = filterTranscriptItemsForTraceOrder(
      args.trace,
      unifiedOrderSession?.transcriptItems as A2ATranscriptItemRecord[] | null | undefined,
    );

    let chainTranscriptItems: A2ATranscriptItemRecord[] | null = null;
    if (args.includePrivateHistory !== false && args.selectedSession) {
      const peerGlobalMetaId = args.trace.session.peerGlobalMetaId
        ?? (args.selectedSession.role === 'caller'
          ? args.selectedSession.providerGlobalMetaId
          : args.selectedSession.callerGlobalMetaId)
        ?? null;
      if (peerGlobalMetaId) {
        const privateHistoryProjection = await buildScopedPrivateHistoryProjectionForTrace({
          profile,
          trace: args.trace,
          session: args.selectedSession,
          peerGlobalMetaId,
        }).catch(() => null);
        chainTranscriptItems = privateHistoryProjection?.transcriptItems ?? null;
      }
    }

    return {
      unifiedTranscriptItems: unifiedTranscriptItems.length ? unifiedTranscriptItems : null,
      chainTranscriptItems,
    };
  }

  async function buildUnifiedOrderTraceWatchEvents(traceId: string): Promise<ReturnType<typeof buildTraceWatchEvents>> {
    const runtimeState = await runtimeStateStore.readState();
    const trace = runtimeState.traces.find((entry) => entry.traceId === traceId);
    if (!trace) {
      return [];
    }
    const sessionState = await sessionStateStore.readState();
    const sessions = sessionState.sessions.filter((entry) => entry.traceId === traceId);
    const selectedSession = sessions
      .slice()
      .sort((left, right) => left.updatedAt - right.updatedAt)
      .at(-1) ?? null;
    const orderHistoryProjection = await buildTraceOrderHistoryProjection({
      trace,
      selectedSession,
      includePrivateHistory: false,
    });
    const transcriptItems = mergeLegacyTranscriptWithUnifiedChainMessages({
      transcriptItems: sessionState.transcriptItems.filter((entry) => (
        sessions.some((session) => session.sessionId === entry.sessionId)
      )),
      unifiedTranscriptItems: orderHistoryProjection.unifiedTranscriptItems,
      chainTranscriptItems: null,
    });
    const derivedA2A = deriveA2AStatusFromTranscript({
      trace,
      transcriptItems,
      publicStatusSnapshots: sessionState.publicStatusSnapshots.filter((entry) => (
        sessions.some((session) => session.sessionId === entry.sessionId)
      )),
    });
    const status = normalizeText(derivedA2A?.publicStatus);
    const sessionId = normalizeText(selectedSession?.sessionId) || normalizeText(trace.a2a?.sessionId);
    const publicStatus = status as PublicStatus;
    if (!status || !sessionId || !isTerminalTraceWatchStatus(publicStatus)) {
      return [];
    }
    return [
      {
        traceId,
        sessionId,
        taskRunId: normalizeText(selectedSession?.currentTaskRunId) || normalizeText(trace.a2a?.taskRunId) || null,
        status: publicStatus,
        terminal: true,
        observedAt: Date.now(),
      },
    ];
  }

  async function registerIdentityProfile(
    identity: RuntimeIdentityRecord,
    profileHomeDir = input.homeDir,
  ): Promise<void> {
    await upsertIdentityProfile({
      systemHomeDir: normalizedSystemHomeDir,
      name: identity.name,
      homeDir: profileHomeDir,
      globalMetaId: identity.globalMetaId,
      mvcAddress: identity.mvcAddress,
    });
    // The Twin Bot is the machine's default Bot (no separate active-home
    // pointer). Creation never displaces an existing twin; it only repairs a
    // twin-less state, so the first Bot on a machine becomes the twin.
    await applyTwinInvariant(normalizedSystemHomeDir, {}).catch(() => null);
  }

  async function notifyIdentityProfileRegistered(): Promise<void> {
    if (!input.onIdentityProfileRegistered) {
      return;
    }
    try {
      await input.onIdentityProfileRegistered();
    } catch {
      // Listener refresh is best-effort and must not make identity creation fail.
    }
  }

  function createSignerForProfileHome(profileHomeDir: string): Signer {
    const normalizedProfileHomeDir = path.resolve(profileHomeDir);
    let baseSigner: Signer;
    if (normalizedProfileHomeDir === path.resolve(input.homeDir)) {
      baseSigner = signer;
    } else if (input.createSignerForHome) {
      baseSigner = input.createSignerForHome(normalizedProfileHomeDir);
    } else {
      const profileAdapters = adapters ?? new Map();
      baseSigner = createLocalMnemonicSigner({
        secretStore: createFileSecretStore(normalizedProfileHomeDir),
        adapters: profileAdapters,
        resolveSponsorWritePin,
      });
    }
    // Chain history ledger on every profile signer. The main-home signer is
    // already wrapped above; store idempotency keeps that to one record.
    return wrapSignerWithChainHistory(baseSigner, resolveMetabotPaths(normalizedProfileHomeDir));
  }

  async function resolveBotProfileIdentity(slug: string): Promise<
    | {
      profile: IdentityProfileRecord;
      identity: RuntimeIdentityRecord;
    }
    | { failure: MetabotCommandResult<never> }
  > {
    const requestedSlug = normalizeText(slug);
    const profile = await getMetabotProfile(normalizedSystemHomeDir, requestedSlug);
    if (!profile) {
      return {
        failure: commandFailed('profile_not_found', `MetaBot profile not found: ${requestedSlug || '<missing>'}`),
      };
    }
    const state = await createRuntimeStateStore(profile.homeDir).readState();
    if (!state.identity) {
      return {
        failure: commandFailed('identity_missing', 'No local MetaBot identity is loaded for the selected MetaBot.'),
      };
    }
    return { profile, identity: state.identity };
  }

  async function resolveBotWalletContext(slug: string): Promise<
    | {
      profile: IdentityProfileRecord;
      identity: RuntimeIdentityRecord;
      wallet: Awaited<ReturnType<typeof getMetabotWalletInfo>>;
    }
    | { failure: MetabotCommandResult<never> }
  > {
    const resolved = await resolveBotProfileIdentity(slug);
    if ('failure' in resolved) {
      return resolved;
    }
    try {
      const wallet = await getMetabotWalletInfo(normalizedSystemHomeDir, resolved.profile.slug);
      return {
        profile: resolved.profile,
        identity: {
          ...resolved.identity,
          mvcAddress: wallet.addresses.mvc,
          addresses: wallet.addresses,
        },
        wallet,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/not found/i.test(message)) {
        return { failure: commandFailed('profile_not_found', message) };
      }
      return { failure: commandFailed('metabot_wallet_unavailable', message) };
    }
  }

  function buildNativeTransferAmountRaw(chain: string, amount: string): string | MetabotCommandResult<never> {
    const normalizedChain = normalizeText(chain).toLowerCase();
    const unit = NATIVE_TRANSFER_UNITS[normalizedChain as keyof typeof NATIVE_TRANSFER_UNITS];
    if (!unit) {
      return commandFailed(
        'invalid_argument',
        `Unsupported wallet transfer chain: ${normalizedChain || '<missing>'}. Supported chains: ${Object.keys(NATIVE_TRANSFER_UNITS).join(', ')}.`,
      );
    }
    const normalizedAmount = normalizeText(amount);
    if (!normalizedAmount) {
      return commandFailed('invalid_argument', 'Wallet transfer amount is required.');
    }
    return `${normalizedAmount}${unit}`;
  }

  async function resolveMetabotProfileBySelector(selector: unknown): Promise<MetabotProfileFull | null> {
    const requestedSelector = normalizeText(selector);
    if (!requestedSelector) {
      return null;
    }
    const bySlug = await getMetabotProfile(normalizedSystemHomeDir, requestedSelector);
    if (bySlug) {
      return bySlug;
    }
    const profiles = await listMetabotProfiles(normalizedSystemHomeDir).catch(() => [] as MetabotProfileFull[]);
    return profiles.find((profile) => profile.globalMetaId === requestedSelector) ?? null;
  }

  function metabotProfileProjection(profile: MetabotProfileFull): ConversationProfileProjection | null {
    const globalMetaId = normalizeText(profile.globalMetaId);
    if (!globalMetaId) return null;
    return {
      globalMetaId,
      name: normalizeText(profile.name),
      avatar: normalizeText(profile.avatarDataUrl),
      llmPrimaryProvider: '',
      llmFallbackProvider: '',
    };
  }

  async function loadConversationProfileIndex(
    selectedProfile: MetabotProfileFull,
  ): Promise<Map<string, ConversationProfileProjection>> {
    const profiles = await listMetabotProfiles(normalizedSystemHomeDir).catch(() => [] as MetabotProfileFull[]);
    const index = new Map<string, ConversationProfileProjection>();
    for (const profile of [selectedProfile, ...profiles]) {
      const projection = metabotProfileProjection(profile);
      if (projection) {
        const existing = index.get(projection.globalMetaId);
        index.set(projection.globalMetaId, existing ? { ...existing, ...projection } : projection);
      }
    }
    return index;
  }

  // Mirrors the client-side content-path prefixes in src/ui/pages/conversations/app.ts.
  // An avatar reference that is only the prefix with nothing after it (e.g. "/content/")
  // is structurally incomplete and cannot resolve to an image, so treat it as missing
  // and let the chain profile supply a usable reference instead.
  const AVATAR_CONTENT_PATH_PREFIXES = [
    '/content/',
    '/metafile-indexer/content/',
    '/metafile-indexer/thumbnail/',
    '/metafile-indexer/api/v1/files/content/',
    '/metafile-indexer/api/v1/files/accelerate/content/',
    '/metafile-indexer/api/v1/users/avatar/accelerate/',
  ];

  function isUsableAvatarReference(value: unknown): boolean {
    const raw = normalizeText(value);
    if (!raw) return false;
    let path = raw;
    if (/^https?:\/\//iu.test(raw)) {
      try {
        path = new URL(raw).pathname;
      } catch {
        path = '';
      }
    }
    const lower = path.toLowerCase();
    for (const prefix of AVATAR_CONTENT_PATH_PREFIXES) {
      if (lower.indexOf(prefix) === 0) {
        return normalizeText(path.slice(prefix.length).split(/[?#]/)[0]).length > 0;
      }
    }
    return true;
  }

  function meaningfulConversationName(name: unknown, globalMetaId: string): string {
    const normalized = normalizeText(name);
    return normalized && normalized !== normalizeText(globalMetaId) ? normalized : '';
  }

  function resolveConversationProfileProjection(inputProfile: {
    globalMetaId: string;
    currentName?: unknown;
    currentAvatar?: unknown;
    profileIndex: Map<string, ConversationProfileProjection>;
  }): ConversationProfileProjection | null {
    const globalMetaId = normalizeText(inputProfile.globalMetaId);
    if (!globalMetaId) return null;
    const indexed = inputProfile.profileIndex.get(globalMetaId) ?? null;
    const cachedChainProfile = readChainProfileCacheEntry(globalMetaId)?.projection ?? null;
    const hasName = Boolean(meaningfulConversationName(inputProfile.currentName, globalMetaId) || indexed?.name);
    const hasAvatar = isUsableAvatarReference(inputProfile.currentAvatar) || isUsableAvatarReference(indexed?.avatar);
    if (hasName && hasAvatar && !cachedChainProfile) {
      return indexed;
    }
    if (!indexed && !cachedChainProfile) return null;
    return {
      globalMetaId,
      name: indexed?.name || cachedChainProfile?.name || '',
      // Chain-cache avatar first: it is a small renderable reference, while the
      // local profile index carries the Bot's full inline `avatarDataUrl` —
      // row/message-level consumers must not duplicate that payload (see
      // mergeConversationRowAvatar); thread-level keeps it as the fallback.
      avatar: cachedChainProfile?.avatar || indexed?.avatar || '',
      llmPrimaryProvider: cachedChainProfile?.llmPrimaryProvider || indexed?.llmPrimaryProvider || '',
      llmFallbackProvider: cachedChainProfile?.llmFallbackProvider || indexed?.llmFallbackProvider || '',
    };
  }

  function mergeConversationName(currentName: unknown, globalMetaId: string, profile: ConversationProfileProjection | null): string | null {
    return meaningfulConversationName(profile?.name, globalMetaId)
      || meaningfulConversationName(currentName, globalMetaId)
      || normalizeText(currentName)
      || null;
  }

  function mergeConversationAvatar(currentAvatar: unknown, profile: ConversationProfileProjection | null): string | null {
    return (isUsableAvatarReference(profile?.avatar) ? normalizeText(profile?.avatar) : '')
      || (isUsableAvatarReference(currentAvatar) ? normalizeText(currentAvatar) : '')
      || null;
  }

  function isInlineAvatarPayload(value: unknown): boolean {
    return normalizeText(value).toLowerCase().startsWith('data:');
  }

  /**
   * Row- and message-level avatar policy: keep the small stored reference (or
   * the chain-profile reference), but never the local profile's inline data-URL
   * avatar — one Bot's 40–90 KB `avatarDataUrl` repeated per row and per
   * message turned the conversations payloads into multiple megabytes and made
   * every list/switch take seconds. Thread-level `localBot`/`peerBot` keep the
   * full `mergeConversationAvatar` (one copy each); clients already fall back
   * to those (or to their own Bot list) when a row avatar is null.
   */
  function mergeConversationRowAvatar(currentAvatar: unknown, profile: ConversationProfileProjection | null): string | null {
    if (isUsableAvatarReference(currentAvatar) && !isInlineAvatarPayload(currentAvatar)) {
      return normalizeText(currentAvatar);
    }
    if (isUsableAvatarReference(profile?.avatar) && !isInlineAvatarPayload(profile?.avatar)) {
      return normalizeText(profile?.avatar);
    }
    return null;
  }

  function enrichConversationActor(
    actor: A2AConversationActor,
    profile: ConversationProfileProjection | null,
  ): A2AConversationActor {
    return {
      ...actor,
      name: mergeConversationName(actor.name, actor.globalMetaId, profile),
      avatar: mergeConversationRowAvatar(actor.avatar, profile),
    };
  }

  async function enrichConversationListResult(
    result: ListPeerConversationSummariesResult,
    selectedProfile: MetabotProfileFull,
  ): Promise<ListPeerConversationSummariesResult> {
    const profileIndex = await loadConversationProfileIndex(selectedProfile);
    const localGlobalMetaId = normalizeText(result.localBot.globalMetaId) || normalizeText(selectedProfile.globalMetaId);
    const localProfile = resolveConversationProfileProjection({
      globalMetaId: localGlobalMetaId,
      currentName: result.localBot.name || selectedProfile.name,
      currentAvatar: result.localBot.avatar || selectedProfile.avatarDataUrl,
      profileIndex,
    });
    const localBot = {
      ...result.localBot,
      globalMetaId: localGlobalMetaId,
      name: mergeConversationName(result.localBot.name || selectedProfile.name, localGlobalMetaId, localProfile),
      avatar: mergeConversationAvatar(result.localBot.avatar || selectedProfile.avatarDataUrl, localProfile),
    };
    const conversations: PeerConversationSummary[] = result.conversations.map((summary) => {
      warmConversationProfile(summary.peerGlobalMetaId, localGlobalMetaId);
      const summaryLocalProfile = resolveConversationProfileProjection({
        globalMetaId: summary.localGlobalMetaId,
        currentName: summary.localName,
        currentAvatar: summary.localAvatar,
        profileIndex,
      });
      const peerProfile = resolveConversationProfileProjection({
        globalMetaId: summary.peerGlobalMetaId,
        currentName: summary.peerName,
        currentAvatar: summary.peerAvatar,
        profileIndex,
      });
      return {
        ...summary,
        localName: mergeConversationName(summary.localName, summary.localGlobalMetaId, summaryLocalProfile) ?? localBot.name,
        localAvatar: mergeConversationRowAvatar(summary.localAvatar, summaryLocalProfile),
        peerName: mergeConversationName(summary.peerName, summary.peerGlobalMetaId, peerProfile),
        peerAvatar: mergeConversationRowAvatar(summary.peerAvatar, peerProfile),
        peerLlmPrimaryProvider: peerProfile?.llmPrimaryProvider || null,
        peerLlmFallbackProvider: peerProfile?.llmFallbackProvider || null,
      };
    });
    return {
      ...result,
      localBot,
      conversations,
    };
  }

  async function enrichConversationMessagesResult(
    result: ReadPeerConversationMessagesResult,
    selectedProfile: MetabotProfileFull,
  ): Promise<ReadPeerConversationMessagesResult> {
    const profileIndex = await loadConversationProfileIndex(selectedProfile);
    const localGlobalMetaId = normalizeText(result.localBot.globalMetaId) || normalizeText(selectedProfile.globalMetaId);
    const peerGlobalMetaId = normalizeText(result.peerBot.globalMetaId);
    warmConversationProfile(peerGlobalMetaId, localGlobalMetaId);
    const localProfile = resolveConversationProfileProjection({
      globalMetaId: localGlobalMetaId,
      currentName: result.localBot.name || selectedProfile.name,
      currentAvatar: result.localBot.avatar || selectedProfile.avatarDataUrl,
      profileIndex,
    });
    const peerProfile = resolveConversationProfileProjection({
      globalMetaId: peerGlobalMetaId,
      currentName: result.peerBot.name,
      currentAvatar: result.peerBot.avatar,
      profileIndex,
    });
    const localBot = {
      ...result.localBot,
      globalMetaId: localGlobalMetaId,
      name: mergeConversationName(result.localBot.name || selectedProfile.name, localGlobalMetaId, localProfile),
      avatar: mergeConversationAvatar(result.localBot.avatar || selectedProfile.avatarDataUrl, localProfile),
    };
    const peerBot = {
      ...result.peerBot,
      name: mergeConversationName(result.peerBot.name, peerGlobalMetaId, peerProfile),
      avatar: mergeConversationAvatar(result.peerBot.avatar, peerProfile),
    };
    const messages = result.messages.map((message) => ({
      ...message,
      sender: message.sender.globalMetaId === localGlobalMetaId
        ? enrichConversationActor(message.sender, localProfile)
        : message.sender.globalMetaId === peerGlobalMetaId
          ? enrichConversationActor(message.sender, peerProfile)
          : message.sender,
      recipient: message.recipient.globalMetaId === localGlobalMetaId
        ? enrichConversationActor(message.recipient, localProfile)
        : message.recipient.globalMetaId === peerGlobalMetaId
          ? enrichConversationActor(message.recipient, peerProfile)
          : message.recipient,
    }));
    return {
      ...result,
      localBot,
      peerBot,
      messages,
    };
  }

  async function resolveActingBotSlug(rawFrom: unknown, homeDir: string): Promise<string> {
    const requested = normalizeText(rawFrom);
    if (requested) {
      return requested;
    }
    const twinSlug = await resolveCurrentTwinSlug(normalizedSystemHomeDir).catch(() => null);
    return normalizeText(twinSlug) || path.basename(homeDir);
  }

  async function resolveActorWriteContext(rawActor: unknown): Promise<
    | {
      homeDir: string;
      runtimeStateStore: ReturnType<typeof createRuntimeStateStore>;
      signer: Signer;
    }
    | { failure: MetabotCommandResult<never> }
  > {
    const requestedSlug = normalizeText(rawActor);
    // The Twin Bot is the machine-wide default: omitted actors resolve to it
    // (derived live, so twin changes apply without a daemon restart). The
    // daemon startup home is the backstop for a profile-less machine.
    let profileHomeDir = await resolveTwinHomeDir(normalizedSystemHomeDir) ?? input.homeDir;
    if (requestedSlug) {
      const selectedProfile = await resolveMetabotProfileBySelector(requestedSlug);
      if (!selectedProfile) {
        return {
          failure: commandFailed('profile_not_found', `MetaBot profile not found: ${requestedSlug}`),
        };
      }
      profileHomeDir = selectedProfile.homeDir;
    }

    const normalizedProfileHomeDir = path.resolve(profileHomeDir);
    return {
      homeDir: normalizedProfileHomeDir,
      runtimeStateStore: normalizedProfileHomeDir === path.resolve(input.homeDir)
        ? runtimeStateStore
        : createRuntimeStateStore(normalizedProfileHomeDir),
      signer: createSignerForProfileHome(normalizedProfileHomeDir),
    };
  }

  /**
   * Shared bot resolution for the local-service handler groups
   * (dream/memory/kb): explicit slug, else the machine Twin — the same
   * semantics as the surf group's resolveBot, factored out so all three
   * groups resolve actors identically.
   */
  async function resolveLocalServiceBot(from: unknown): Promise<
    | { slug: string; name: string; homeDir: string }
    | { failure: MetabotCommandResult<never> }
  > {
    const requestedSlug = normalizeText(from);
    let profileHomeDir = await resolveTwinHomeDir(normalizedSystemHomeDir) ?? input.homeDir;
    let slug: string | null = null;
    if (requestedSlug) {
      const selectedProfile = await resolveMetabotProfileBySelector(requestedSlug);
      if (!selectedProfile) {
        return {
          failure: commandFailed('profile_not_found', `MetaBot profile not found: ${requestedSlug}`),
        };
      }
      profileHomeDir = selectedProfile.homeDir;
      slug = selectedProfile.slug;
    } else {
      slug = await resolveCurrentTwinSlug(normalizedSystemHomeDir);
    }
    const name = (await getMetabotProfile(normalizedSystemHomeDir, slug ?? ''))?.name ?? slug ?? 'Bot';
    const effectiveSlug = slug ?? 'default';
    return { slug: effectiveSlug, name, homeDir: profileHomeDir };
  }

  async function resolveMetaAppOwnerActor(rawActor: unknown): Promise<
    | {
      homeDir: string;
      runtimeStateStore: ReturnType<typeof createRuntimeStateStore>;
      signer: Signer;
      mvcAddress: string;
    }
    | { failure: MetabotCommandResult<never> }
  > {
    const actor = await resolveActorWriteContext(rawActor);
    if ('failure' in actor) {
      return actor;
    }
    const state = await actor.runtimeStateStore.readState();
    if (!state.identity) {
      return { failure: commandFailed('identity_missing', 'Create a local MetaBot identity before managing MetaAPPs.') };
    }
    const mvcAddress = normalizeText(state.identity.addresses?.mvc) || normalizeText(state.identity.mvcAddress);
    if (!mvcAddress) {
      return { failure: commandFailed('mvc_address_missing', 'Selected Bot does not have an MVC address.') };
    }
    return { ...actor, mvcAddress };
  }

  function createMetaAppOwnerServiceActor(
    rawInput: Record<string, unknown>,
    actor: { homeDir: string; signer: Signer; mvcAddress: string },
  ): MetaAppOwnerActor {
    return {
      from: typeof rawInput.from === 'string' ? rawInput.from : undefined,
      homeDir: actor.homeDir,
      mvcAddress: actor.mvcAddress,
      writePin: async (writeInput: Record<string, unknown>) => actor.signer.writePin({
        operation: typeof writeInput.operation === 'string' ? writeInput.operation : undefined,
        path: typeof writeInput.path === 'string' ? writeInput.path : undefined,
        contentType: typeof writeInput.contentType === 'string' ? writeInput.contentType : undefined,
        payload: typeof writeInput.payload === 'string' ? writeInput.payload : undefined,
        network: await resolveWriteNetworkForHome(writeInput.network, actor.homeDir),
      }) as unknown as Promise<Record<string, unknown>>,
    };
  }

  function addMetaAppOwnerLocalUiUrl(
    result: MetabotCommandResult<Record<string, unknown>>,
  ): MetabotCommandResult<Record<string, unknown>> {
    if (!result.ok || result.state !== 'success' || !result.data || typeof result.data !== 'object') {
      return result;
    }

    const data = result.data as Record<string, unknown>;
    const viewPinId = typeof data.firstPinId === 'string'
      ? data.firstPinId.trim()
      : (typeof data.targetPinId === 'string' ? data.targetPinId.trim() : '');
    const pinId = viewPinId || (typeof data.pinId === 'string' ? data.pinId.trim() : '');
    if (!pinId) {
      return result;
    }

    return {
      ...result,
      data: {
        ...data,
        localUiUrl: buildMetaAppAppsLocalUiUrl(pinId),
      },
    };
  }

  function buildMetaAppAppsLocalUiUrl(pinId: string): string {
    return buildDaemonLocalUiUrl(input.getDaemonRecord(), '/ui/apps', { pinId }) ?? `/ui/apps?pinId=${encodeURIComponent(pinId)}`;
  }

  async function resolveAutoReplyConfigForHome(homeDir: string): Promise<PrivateChatAutoReplyConfig> {
    const normalizedProfileHomeDir = path.resolve(homeDir);
    if (normalizedProfileHomeDir === path.resolve(input.homeDir)) {
      return autoReplyConfig;
    }
    const existing = scopedAutoReplyConfigs.get(normalizedProfileHomeDir);
    if (existing) {
      return existing;
    }
    const persistedConfig = await createConfigStore(normalizedProfileHomeDir).read();
    const created: PrivateChatAutoReplyConfig = {
      enabled: persistedConfig.autoReply.enabled,
      acceptPolicy: autoReplyConfig.acceptPolicy,
      defaultStrategyId: autoReplyConfig.defaultStrategyId,
      maxTurns: persistedConfig.autoReply.maxTurns,
      cooldownMs: persistedConfig.autoReply.cooldownMs,
    };
    scopedAutoReplyConfigs.set(normalizedProfileHomeDir, created);
    return created;
  }

  async function persistAutoReplyConfig(
    homeDir: string,
    update: { enabled?: boolean; maxTurns?: number; cooldownMs?: number },
  ): Promise<void> {
    const store = createConfigStore(homeDir);
    const config = await store.read();
    const nextAutoReply = { ...config.autoReply };
    if (update.enabled !== undefined) {
      nextAutoReply.enabled = update.enabled;
    }
    if (update.maxTurns !== undefined) {
      nextAutoReply.maxTurns = update.maxTurns;
    }
    if (update.cooldownMs !== undefined) {
      nextAutoReply.cooldownMs = update.cooldownMs;
    }
    if (
      nextAutoReply.enabled === config.autoReply.enabled
      && nextAutoReply.maxTurns === config.autoReply.maxTurns
      && nextAutoReply.cooldownMs === config.autoReply.cooldownMs
    ) {
      return;
    }
    await store.set({
      ...config,
      autoReply: nextAutoReply,
    });
  }

  async function resolveActorChatContext(rawActor: unknown): Promise<
    | {
      homeDir: string;
      runtimeStateStore: ReturnType<typeof createRuntimeStateStore>;
      privateChatStateStore: ReturnType<typeof createPrivateChatStateStore>;
      signer: Signer;
      autoReplyConfig: PrivateChatAutoReplyConfig;
    }
    | { failure: MetabotCommandResult<never> }
  > {
    const actor = await resolveActorWriteContext(rawActor);
    if ('failure' in actor) {
      return actor;
    }
    return {
      ...actor,
      privateChatStateStore: actor.homeDir === path.resolve(input.homeDir)
        ? privateChatStateStore
        : createPrivateChatStateStore(actor.homeDir),
      autoReplyConfig: await resolveAutoReplyConfigForHome(actor.homeDir),
    };
  }

  async function ensurePrivateChatConversationForPeer(inputForConversation: {
    homeDir: string;
    stateStore: ReturnType<typeof createPrivateChatStateStore>;
    localGlobalMetaId: string;
    peerGlobalMetaId: string;
  }): Promise<PrivateChatConversation | null> {
    const existing = await inputForConversation.stateStore.getConversationByPeer(inputForConversation.peerGlobalMetaId);
    if (existing) {
      return existing;
    }
    try {
      const result = await readPeerConversationMessages({
        homeDir: inputForConversation.homeDir,
        localGlobalMetaId: inputForConversation.localGlobalMetaId,
        peerGlobalMetaId: inputForConversation.peerGlobalMetaId,
        limit: 20,
      });
      if (result.messages.length === 0) {
        return null;
      }
      const firstMessage = result.messages[0] ?? null;
      const lastMessage = result.messages[result.messages.length - 1] ?? null;
      const now = Date.now();
      const conversation: PrivateChatConversation = {
        conversationId: `pc-${inputForConversation.localGlobalMetaId}-${inputForConversation.peerGlobalMetaId}`,
        peerGlobalMetaId: inputForConversation.peerGlobalMetaId,
        peerName: normalizeText(result.peerBot.name) || null,
        topic: null,
        strategyId: null,
        state: 'active',
        turnCount: 0,
        lastDirection: lastMessage?.direction === 'incoming' ? 'inbound' : 'outbound',
        createdAt: firstMessage?.timestamp ?? now,
        updatedAt: lastMessage?.timestamp ?? now,
        pendingGuidanceText: null,
        pendingGuidanceCreatedAt: null,
        pendingGuidanceLeaseId: null,
        pendingGuidanceLeaseExpiresAt: null,
      };
      await inputForConversation.stateStore.upsertConversation(conversation);
      return conversation;
    } catch {
      return null;
    }
  }

  async function runConversationGuidanceTurn(inputForTurn: {
    local: string;
    peer: string;
    guidance: string;
  }): Promise<MetabotCommandResult<unknown>> {
    const profile = await resolveMetabotProfileBySelector(inputForTurn.local);
    if (!profile) {
      return commandFailed('profile_not_found', `MetaBot profile not found: ${normalizeText(inputForTurn.local) || '<missing>'}`);
    }
    const profileHomeDir = path.resolve(profile.homeDir);
    const profileRuntimeStateStore = profileHomeDir === path.resolve(input.homeDir)
      ? runtimeStateStore
      : createRuntimeStateStore(profileHomeDir);
    const profilePrivateChatStateStore = profileHomeDir === path.resolve(input.homeDir)
      ? privateChatStateStore
      : createPrivateChatStateStore(profileHomeDir);
    const profileSessionStateStore = profileHomeDir === path.resolve(input.homeDir)
      ? sessionStateStore
      : createSessionStateStore(profileHomeDir);
    const profileSigner = profileHomeDir === path.resolve(input.homeDir)
      ? signer
      : createSignerForProfileHome(profileHomeDir);
    const profileAutoReplyConfig = await resolveAutoReplyConfigForHome(profileHomeDir);

    const state = await profileRuntimeStateStore.readState();
    if (!state.identity) {
      return commandFailed('identity_missing', 'Create a local MetaBot identity before sending guided conversation turns.');
    }

    const peerGlobalMetaId = normalizeText(inputForTurn.peer);
    if (!peerGlobalMetaId) {
      return commandFailed('missing_peer', 'peer is required.');
    }
    const guidanceText = normalizeText(inputForTurn.guidance);
    if (!guidanceText) {
      return commandFailed('missing_guidance', 'guidance is required.');
    }

    const conversation = await ensurePrivateChatConversationForPeer({
      homeDir: profileHomeDir,
      stateStore: profilePrivateChatStateStore,
      localGlobalMetaId: state.identity.globalMetaId,
      peerGlobalMetaId,
    });
    if (!conversation) {
      return commandFailed('conversation_not_found', 'No conversation found for this peer.');
    }

    const createdAt = Date.now();
    const pendingGuidance = await profilePrivateChatStateStore.setPendingGuidanceAndClaim(
      conversation.conversationId,
      guidanceText,
      createdAt,
      { now: createdAt },
    );
    if (!pendingGuidance) {
      return commandFailed('conversation_not_found', 'No conversation found for this peer.');
    }

    const profileMetaBotSlug = path.basename(profileRuntimeStateStore.paths.profileRoot);
    const profileLlmRuntimeStore = profileHomeDir === path.resolve(input.homeDir)
      ? llmRuntimeStore
      : createLlmRuntimeStore(profileHomeDir);
    const profileLlmBindingStore = profileHomeDir === path.resolve(input.homeDir)
      ? llmBindingStore
      : createLlmBindingStore(profileHomeDir);
    const guidanceReplyRunner = input.conversationGuidanceReplyRunner
      ?? (() => {
        if (!input.llmExecutor) {
          return async () => {
            throw new Error('LLM runtime is unavailable for guided conversation turns.');
          };
        }
        const runtimeResolver = createLlmRuntimeResolver({
          runtimeStore: profileLlmRuntimeStore,
          bindingStore: profileLlmBindingStore,
          getPreferredRuntimeId: async () => {
            try {
              const raw = await fs.readFile(profileRuntimeStateStore.paths.preferredLlmRuntimePath, 'utf8');
              const data = JSON.parse(raw) as { runtimeId?: string | null };
              return typeof data.runtimeId === 'string' ? data.runtimeId : null;
            } catch {
              return null;
            }
          },
        });
        return createHostLlmChatReplyRunner({
          runtimeResolver,
          llmExecutor: input.llmExecutor,
          metaBotSlug: profileMetaBotSlug,
          allowTemplateFallback: false,
          hostLlmGenerate: input.hostLlmExecutorBridge
            ? createDshPairHostLlmGenerate({ dshLlmPath: profileRuntimeStateStore.paths.dshLlmPath })
            : undefined,
          chatWorkspaceDir: path.join(profileRuntimeStateStore.paths.profileRoot, '.runtime', 'private-chat-work'),
          allowedChatSkillsResolver: createPrivateChatAllowedSkillsResolver({
            paths: profileRuntimeStateStore.paths,
            metaBotSlug: profileMetaBotSlug,
            runtimeStore: profileLlmRuntimeStore,
            bindingStore: profileLlmBindingStore,
            env: process.env,
            logWarning: (scope, message) => console.warn(scope, message),
          }),
          logWarning: (scope, message) => console.warn(scope, message),
        });
      })();
    const orchestrator = createPrivateChatAutoReplyOrchestrator({
      stateStore: profilePrivateChatStateStore,
      strategyStore: createChatStrategyStore(profileHomeDir),
      paths: profileRuntimeStateStore.paths,
      signer: profileSigner,
      logSendFailure: createPrivateChatSendFailureFileLogger(profileRuntimeStateStore.paths),
      selfGlobalMetaId: async () => {
        const latestState = await profileRuntimeStateStore.readState();
        return latestState.identity?.globalMetaId ?? null;
      },
      resolvePeerChatPublicKey,
      replyRunner: guidanceReplyRunner,
      a2aConversationPersister,
      // Guided turns themselves are never suppressed, but keep the dependency
      // wired like the other orchestrators for any inbound path.
      hasActiveOrderWithPeer: createHasActiveOrderWithPeer({
        runtimeStateStore: profileRuntimeStateStore,
        sessionStateStore: profileSessionStateStore,
      }),
      // Trust-tier policy at private-chat ingress (P4a): tier + accept
      // behavior + class-filtered skill set, resolved per sender before the
      // auto-reply turn. The orchestrator fails safe on errors. The Grok
      // webhook relay path never reaches this — relayed profiles delegate
      // judgment to the bound assistant (see the runtime dispatcher).
      evaluatePeerTrustPolicy: async (senderGlobalMetaId) => {
        const profileRecord = await getMetabotProfile(normalizedSystemHomeDir, profileMetaBotSlug)
          .catch(() => null);
        const profileConfig = await createConfigStore(profileHomeDir).read().catch(() => null);
        return evaluatePeerPolicy({
          peerGlobalMetaId: senderGlobalMetaId,
          profile: {
            allowChatSkills: profileRecord?.allowChatSkills,
            skillClassOverrides: profileConfig?.trust.skillClassOverrides,
            chatTrustPolicy: profileConfig?.trust.chatTrustPolicy,
          },
          profileHomeDir: profileHomeDir,
          context: 'chat',
          systemHomeDir: normalizedSystemHomeDir,
          tierResolver: peerTrustTierResolver,
        });
      },
      // Local session adapters (P2b/P3): mail for a conversation bound to a
      // local agent session is delivered into that session (push tier when
      // the wake policy allows, else the inbox queue) instead of driving a
      // bot runtime turn. The shared machine-wide session layer
      // (localSessionLayer) is the same instance the /api/sessions/* verbs
      // serve; routing failures fail open inside the orchestrator. The wake
      // tier gate is resolved in the orchestrator (canWake); the config knob
      // (sessions.wakePolicy) lands with P4.
      routeInboundToLocalSession: async (input) => localSessionLayer.router.routeInbound({
        conversationId: input.conversationId,
        peerGlobalMetaId: input.peerGlobalMetaId,
        body: input.body,
        profileSlug: profileMetaBotSlug,
        canWake: input.canWake,
      }),
    }, profileAutoReplyConfig);

    // Accept-and-poll: a guided turn can take minutes (LLM + possible skill
    // execution), so it must not be awaited inside this HTTP request. The UI
    // already polls the conversation and resolves once the new outbound
    // message appears; failures are logged through the send-failure log.
    void (async () => {
      try {
        await orchestrator.handleLocalGuidedTurn(peerGlobalMetaId, {
          guidanceToConsume: pendingGuidance.claim,
        });
      } catch (error) {
        console.warn(
          '[conversations guidance] guided turn failed:',
          error instanceof Error ? error.message : String(error),
        );
      }
    })();

    return commandSuccess({
      accepted: true,
      localGlobalMetaId: state.identity.globalMetaId,
      peerGlobalMetaId,
      conversationId: conversation.conversationId,
      state: conversation.state,
      guidanceApplied: false,
      guidanceAccepted: true,
      messageId: null,
      pinId: null,
      txids: [],
    });
  }

  async function resolveLlmProfileForActor(inputProfile: { from?: unknown; slug?: unknown } = {}): Promise<
    | { slug: string; homeDir: string }
    | { failure: MetabotCommandResult<never> }
  > {
    const requestedSelector = normalizeText(inputProfile.from) || normalizeText(inputProfile.slug);
    const profiles = await listIdentityProfiles(normalizedSystemHomeDir).catch(() => []);
    if (requestedSelector) {
      const resolved = resolveProfileNameMatch(requestedSelector, profiles);
      if (resolved.status === 'not_found' || resolved.status === 'ambiguous') {
        return {
          failure: commandFailed(
            resolved.status === 'ambiguous' ? 'identity_profile_ambiguous' : 'profile_not_found',
            resolved.message,
          ),
        };
      }
      return {
        slug: resolved.match.slug,
        homeDir: resolved.match.homeDir,
      };
    }

    const activeHomeDir = path.resolve(input.homeDir);
    const activeProfile = profiles.find((profile) => path.resolve(profile.homeDir) === activeHomeDir);
    return {
      slug: activeProfile?.slug || path.basename(resolveMetabotPaths(activeHomeDir).profileRoot),
      homeDir: activeHomeDir,
    };
  }

  async function resolveScopedServicesForActor(rawActor: unknown): Promise<{
    services?: NonNullable<MetabotDaemonHttpHandlers['services']>;
    failure?: MetabotCommandResult<never>;
  }> {
    const requestedSlug = normalizeText(rawActor);
    if (!requestedSlug) {
      return {};
    }

    const selectedProfile = await getMetabotProfile(normalizedSystemHomeDir, requestedSlug);
    if (!selectedProfile) {
      return {
        failure: commandFailed('profile_not_found', `MetaBot profile not found: ${requestedSlug}`),
      };
    }

    const profileHomeDir = path.resolve(selectedProfile.homeDir);
    if (profileHomeDir === path.resolve(input.homeDir)) {
      return {};
    }

    const scopedHandlers = createDefaultMetabotDaemonHandlers({
      ...input,
      homeDir: profileHomeDir,
      secretStore: createFileSecretStore(profileHomeDir),
      signer: createSignerForProfileHome(profileHomeDir),
      servicePaymentExecutor: undefined,
    });
    return { services: scopedHandlers.services };
  }

  async function resolveScopedProviderForActor(rawActor: unknown): Promise<{
    provider?: NonNullable<MetabotDaemonHttpHandlers['provider']>;
    failure?: MetabotCommandResult<never>;
  }> {
    const requestedSlug = normalizeText(rawActor);
    if (!requestedSlug) {
      return {};
    }

    const selectedProfile = await getMetabotProfile(normalizedSystemHomeDir, requestedSlug);
    if (!selectedProfile) {
      return {
        failure: commandFailed('profile_not_found', `MetaBot profile not found: ${requestedSlug}`),
      };
    }

    const profileHomeDir = path.resolve(selectedProfile.homeDir);
    if (profileHomeDir === path.resolve(input.homeDir)) {
      return {};
    }

    const scopedHandlers = createDefaultMetabotDaemonHandlers({
      ...input,
      homeDir: profileHomeDir,
      secretStore: createFileSecretStore(profileHomeDir),
      signer: createSignerForProfileHome(profileHomeDir),
      servicePaymentExecutor: undefined,
    });
    return { provider: scopedHandlers.provider };
  }

  async function resolveScopedTraceForActor(rawActor: unknown): Promise<{
    trace?: NonNullable<MetabotDaemonHttpHandlers['trace']>;
    failure?: MetabotCommandResult<never>;
  }> {
    const requestedSlug = normalizeText(rawActor);
    if (!requestedSlug) {
      return {};
    }

    const selectedProfile = await getMetabotProfile(normalizedSystemHomeDir, requestedSlug);
    if (!selectedProfile) {
      return {
        failure: commandFailed('profile_not_found', `MetaBot profile not found: ${requestedSlug}`),
      };
    }

    const profileHomeDir = path.resolve(selectedProfile.homeDir);
    if (profileHomeDir === path.resolve(input.homeDir)) {
      return {};
    }

    const scopedHandlers = createDefaultMetabotDaemonHandlers({
      ...input,
      homeDir: profileHomeDir,
      secretStore: createFileSecretStore(profileHomeDir),
      signer: createSignerForProfileHome(profileHomeDir),
      servicePaymentExecutor: undefined,
    });
    return { trace: scopedHandlers.trace };
  }

  function getPublishedServicePinIds(service: Partial<PublishedServiceRecord>): string[] {
    return [...new Set([
      ...(Array.isArray(service.chainPinIds) ? service.chainPinIds : []),
      service.sourceServicePinId,
      service.id,
      service.currentPinId,
    ].map((entry) => normalizeText(entry)).filter(Boolean))];
  }

  function publishedServiceMatchesId(service: PublishedServiceRecord, serviceId: string): boolean {
    const normalizedServiceId = normalizeText(serviceId);
    return Boolean(normalizedServiceId) && getPublishedServicePinIds(service).includes(normalizedServiceId);
  }

  function isSamePublishedService(left: PublishedServiceRecord, right: PublishedServiceRecord): boolean {
    const rightPins = new Set(getPublishedServicePinIds(right));
    return getPublishedServicePinIds(left).some((pinId) => rightPins.has(pinId));
  }

  function normalizeMyServicesPage(value: unknown, fallback: number): number {
    return normalizePositiveInteger(value) ?? fallback;
  }

  function readMyServiceDraftInput(
    rawInput: Record<string, unknown>,
    currentService?: PublishedServiceRecord | null,
  ): { draft?: PublishedServiceDraft; error?: MetabotCommandResult<unknown> } {
    const serviceName = normalizeText(rawInput.serviceName);
    const displayName = normalizeText(rawInput.displayName);
    const description = normalizeText(rawInput.description);
    const providerSkills = normalizeProviderSkillList(selectProviderSkillSource({
      providerSkills: rawInput.providerSkills,
      providerSkill: rawInput.providerSkill,
      fallback: selectProviderSkillSource({
        providerSkills: currentService?.providerSkills,
        providerSkill: currentService?.providerSkill,
      }),
    }));
    const providerSkill = getPrimaryProviderSkill(providerSkills) ?? '';
    const paymentTiming = normalizeText(rawInput.paymentTiming).toLowerCase()
      || normalizeText(currentService?.paymentTiming)
      || '';
    const settlementKind = normalizeText(rawInput.settlementKind).toLowerCase()
      || normalizeText(currentService?.settlementKind).toLowerCase()
      || '';
    const price = normalizeText(rawInput.price) || (paymentTiming === 'free' ? '0' : '');
    const currency = normalizeText(rawInput.currency) || (paymentTiming === 'free' ? 'SPACE' : '');
    const outputType = normalizeText(rawInput.outputType);
    const executionReminder = hasOwnField(rawInput, 'executionReminder')
      ? normalizeText(rawInput.executionReminder)
      : normalizeText(currentService?.executionReminder);
    const metadata = hasOwnField(rawInput, 'metadata')
      ? normalizeText(rawInput.metadata)
      : normalizeText(currentService?.metadata);
    const serviceIconUri = rawInput.removeServiceIcon === true
      ? null
      : normalizeText(rawInput.serviceIconUri)
        || normalizeText(currentService?.serviceIcon)
        || null;
    const serviceIconDataUrl = normalizeText(rawInput.serviceIconDataUrl) || null;

    if (!serviceName || !displayName || !description || !providerSkill || !price || !currency || !outputType) {
      return {
        error: commandFailed('invalid_service_payload', 'Service payload is missing one or more required fields.'),
      };
    }
    if (!/^\d+(?:\.\d+)?$/u.test(price) || !Number.isFinite(Number(price)) || Number(price) < 0) {
      return {
        error: commandFailed('invalid_service_payload', 'Service price must be a non-negative decimal number.'),
      };
    }
    const settlement = resolvePublishedServiceSettlement(currency);
    if (!['SPACE', 'BTC', 'DOGE', 'BTC-OPCAT'].includes(settlement.currency)) {
      return {
        error: commandFailed('invalid_service_payload', 'Service currency must be one of BTC, SPACE, DOGE, or BTC-OPCAT.'),
      };
    }
    if (!['text', 'image', 'video', 'audio', 'other'].includes(outputType.toLowerCase())) {
      return {
        error: commandFailed('invalid_service_payload', 'Service outputType must be one of text, image, video, audio, or other.'),
      };
    }

    return {
      draft: {
        serviceName,
        displayName,
        description,
        providerSkill,
        providerSkills,
        price,
        currency,
        paymentTiming,
        settlementKind,
        executionReminder,
        metadata,
        outputType,
        serviceIconUri,
        serviceIconDataUrl,
      },
    };
  }

  async function listMyServicesProfileRecords(): Promise<Array<{
    slug: string;
    name: string;
    homeDir: string;
  }>> {
    const byHomeDir = new Map<string, { slug: string; name: string; homeDir: string }>();
    const profiles = await listIdentityProfiles(normalizedSystemHomeDir).catch(() => []);
    for (const profile of profiles) {
      const homeDir = normalizeText(profile.homeDir);
      if (!homeDir) continue;
      byHomeDir.set(path.resolve(homeDir), {
        slug: normalizeText(profile.slug) || path.basename(homeDir),
        name: normalizeText(profile.name) || path.basename(homeDir),
        homeDir,
      });
    }

    const activeHomeDir = path.resolve(input.homeDir);
    if (!byHomeDir.has(activeHomeDir)) {
      const state = await runtimeStateStore.readState().catch(() => null);
      byHomeDir.set(activeHomeDir, {
        slug: path.basename(activeHomeDir),
        name: normalizeText(state?.identity?.name) || path.basename(activeHomeDir),
        homeDir: activeHomeDir,
      });
    }

    return [...byHomeDir.values()];
  }

  async function readMyServicesRatingDetails(profileHomeDir: string, refresh: boolean) {
    const store = createRatingDetailStateStore(profileHomeDir);
    if (!refresh) {
      return (await store.read()).items;
    }
    const snapshot = await readRatingDetailSnapshot({
      ratingDetailStateStore: store,
      chainApiBaseUrl: input.chainApiBaseUrl,
    });
    return snapshot.ratingDetails;
  }

  async function loadMyServicesProfileInputs(refresh: boolean): Promise<MyServicesProfileInput[]> {
    const records = await listMyServicesProfileRecords();
    const profiles: MyServicesProfileInput[] = [];
    for (const profile of records) {
      const profileHomeDir = path.resolve(profile.homeDir);
      const store = profileHomeDir === path.resolve(input.homeDir)
        ? runtimeStateStore
        : createRuntimeStateStore(profileHomeDir);
      const [state, ratingDetails] = await Promise.all([
        store.readState(),
        readMyServicesRatingDetails(profileHomeDir, refresh),
      ]);
      profiles.push({
        slug: profile.slug,
        name: profile.name,
        homeDir: profileHomeDir,
        identity: state.identity,
        services: state.services,
        sellerOrders: state.sellerOrders,
        ratingDetails,
      });
    }
    return profiles;
  }

  async function loadProviderRefundProfileStates(): Promise<RuntimeState[]> {
    const records = await listMyServicesProfileRecords();
    const states: RuntimeState[] = [];
    for (const profile of records) {
      const profileHomeDir = path.resolve(profile.homeDir);
      const store = profileHomeDir === path.resolve(input.homeDir)
        ? runtimeStateStore
        : createRuntimeStateStore(profileHomeDir);
      states.push(await store.readState());
    }
    return states;
  }

  async function selectMyServicesProfilesForRequest(
    profiles: MyServicesProfileInput[],
    request: { from?: unknown; all?: unknown },
  ): Promise<{
    profiles: MyServicesProfileInput[];
    failure?: MetabotCommandResult<never>;
  }> {
    const requestedFrom = normalizeText(request.from);
    if (requestedFrom) {
      const selectedProfile = await getMetabotProfile(normalizedSystemHomeDir, requestedFrom);
      if (!selectedProfile) {
        return {
          profiles: [],
          failure: commandFailed('profile_not_found', `MetaBot profile not found: ${requestedFrom}`),
        };
      }
      const selectedHomeDir = path.resolve(selectedProfile.homeDir);
      return {
        profiles: profiles.filter((profile) => path.resolve(normalizeText(profile.homeDir)) === selectedHomeDir),
      };
    }

    if (request.all === false) {
      const activeHomeDir = path.resolve(input.homeDir);
      return {
        profiles: profiles.filter((profile) => path.resolve(normalizeText(profile.homeDir)) === activeHomeDir),
      };
    }

    return { profiles };
  }

  async function resolveMyServiceMutationTarget(serviceId: string, actor?: unknown): Promise<{
    target: {
      profileSlug: string;
      profileName: string;
      profileHomeDir: string;
      identity: RuntimeIdentityRecord | null;
      service: PublishedServiceRecord | null;
    };
    state: RuntimeState | null;
    store: ReturnType<typeof createRuntimeStateStore> | null;
  }> {
    const normalizedServiceId = normalizeText(serviceId);
    if (!normalizedServiceId) {
      return {
        target: {
          profileSlug: '',
          profileName: '',
          profileHomeDir: '',
          identity: null,
          service: null,
        },
        state: null,
        store: null,
      };
    }

    let records = await listMyServicesProfileRecords();
    const requestedFrom = normalizeText(actor);
    if (requestedFrom) {
      const selectedProfile = await getMetabotProfile(normalizedSystemHomeDir, requestedFrom);
      if (!selectedProfile) {
        records = [];
      } else {
        const selectedHomeDir = path.resolve(selectedProfile.homeDir);
        records = records.filter((profile) => path.resolve(profile.homeDir) === selectedHomeDir);
      }
    }
    for (const profile of records) {
      const profileHomeDir = path.resolve(profile.homeDir);
      const store = profileHomeDir === path.resolve(input.homeDir)
        ? runtimeStateStore
        : createRuntimeStateStore(profileHomeDir);
      const state = await store.readState();
      const service = state.services.find((candidate) => (
        publishedServiceMatchesId(candidate, normalizedServiceId)
        && (
          !normalizeText(state.identity?.globalMetaId)
          || !normalizeText(candidate.providerGlobalMetaId)
          || normalizeText(state.identity?.globalMetaId) === normalizeText(candidate.providerGlobalMetaId)
        )
      )) ?? null;
      if (!service) continue;
      return {
        target: {
          profileSlug: profile.slug,
          profileName: profile.name,
          profileHomeDir,
          identity: state.identity,
          service,
        },
        state,
        store,
      };
    }

    return {
      target: {
        profileSlug: '',
        profileName: '',
        profileHomeDir: '',
        identity: null,
        service: null,
      },
      state: null,
      store: null,
    };
  }

  async function publishBuyerServiceRating(request: {
    traceId: string;
    rate: number;
    comment: string;
    network?: string;
  }): Promise<MetabotCommandResult<Record<string, unknown>>> {
    const traceId = normalizeText(request.traceId);
    if (!traceId) {
      return publishBuyerServiceRatingUnlocked(request);
    }

    const publishKey = buildBuyerRatingPublishKey(runtimeStateStore.paths.profileRoot, traceId);
    const pending = pendingBuyerRatingPublishesByTrace.get(publishKey);
    if (pending) {
      return pending;
    }

    const publish = withScopedRuntimeLock(
      runtimeStateStore.paths,
      'buyer-rating',
      publishKey,
      () => publishBuyerServiceRatingUnlocked({ ...request, traceId }),
    );
    pendingBuyerRatingPublishesByTrace.set(publishKey, publish);
    try {
      return await publish;
    } finally {
      if (pendingBuyerRatingPublishesByTrace.get(publishKey) === publish) {
        pendingBuyerRatingPublishesByTrace.delete(publishKey);
      }
    }
  }

  async function publishBuyerServiceRatingUnlocked(request: {
    traceId: string;
    rate: number;
    comment: string;
    network?: string;
  }): Promise<MetabotCommandResult<Record<string, unknown>>> {
    const state = await runtimeStateStore.readState();
    if (!state.identity) {
      return commandFailed('identity_missing', 'Create a local MetaBot identity before publishing service ratings.');
    }

    const trace = state.traces.find((entry) => entry.traceId === request.traceId);
    if (!trace) {
      return commandFailed('trace_not_found', `Trace not found: ${request.traceId}`);
    }
    if (normalizeText(trace.order?.role) !== 'buyer') {
      return commandFailed('service_rating_not_buyer_trace', 'Only buyer-side remote traces can publish service ratings.');
    }

    const serviceId = normalizeText(trace.order?.serviceId);
    const servicePrice = normalizeText(trace.order?.paymentAmount);
    const serviceCurrency = normalizeText(trace.order?.paymentCurrency);
    const serviceOrderPinId = normalizeText(trace.order?.serviceOrderPinId)
      || normalizeText(trace.order?.orderReference);
    const servicePaidTx = normalizeText(trace.order?.paymentTxid)
      || normalizeText(trace.order?.orderReference);
    const serverBot = normalizeText(trace.session.peerGlobalMetaId ?? trace.a2a?.providerGlobalMetaId);
    if (!serviceId || !servicePrice || !serviceCurrency || (!serviceOrderPinId && !servicePaidTx) || !serverBot) {
      return commandFailed(
        'service_rating_trace_incomplete',
        'Trace is missing service or order metadata required for skill-service-rate.'
      );
    }

    const existingSessionState = await sessionStateStore.readState();
    const existingSessions = existingSessionState.sessions.filter((entry) => entry.traceId === request.traceId);
    const existingSessionIds = new Set(existingSessions.map((entry) => entry.sessionId));
    const existingClosure = extractTraceRatingClosure({
      trace,
      transcriptItems: existingSessionState.transcriptItems.filter((entry) => existingSessionIds.has(entry.sessionId)),
      ratingDetail: null,
    });
    if (existingClosure.ratingPublished && existingClosure.ratingPinId) {
      return commandSuccess({
        traceId: request.traceId,
        path: '/protocols/skill-service-rate',
        pinId: existingClosure.ratingPinId,
        txids: [],
        rate: String(existingClosure.ratingValue ?? request.rate),
        comment: existingClosure.ratingComment ?? request.comment,
        serviceId,
        serviceOrderPinId: serviceOrderPinId || null,
        servicePaidTx,
        serverBot,
        serviceSkill: normalizeText(trace.order?.serviceName),
        serviceSkills: normalizeProviderSkillList(trace.order?.providerSkills),
        ratingMessageSent: existingClosure.ratingMessageSent ?? false,
        ratingMessagePinId: existingClosure.ratingMessagePinId,
        ratingMessageError: existingClosure.ratingMessageError,
        a2aStorePersisted: null,
        a2aStoreError: null,
        traceJsonPath: trace.artifacts.traceJsonPath,
        traceMarkdownPath: trace.artifacts.traceMarkdownPath,
        transcriptMarkdownPath: trace.artifacts.transcriptMarkdownPath,
      });
    }

    const directory = await listRuntimeDirectoryServices({
      state,
      directorySeedsPath: runtimeStateStore.paths.directorySeedsPath,
      onlineServiceCacheStore,
      ratingDetailStateStore,
      resolvePeerChatPublicKey,
      chainApiBaseUrl: input.chainApiBaseUrl,
      socketPresenceApiBaseUrl: await resolveSocketPresenceApiBaseUrl(),
      socketPresenceFailureMode: input.socketPresenceFailureMode,
      onlineOnly: false,
    });
    const matchedService = directory.services.find((entry) => (
      normalizeText(entry.servicePinId) === serviceId
      || normalizeText(entry.sourceServicePinId) === serviceId
    ));
    const serviceSkill = normalizeText(
      matchedService?.providerSkill
      ?? matchedService?.serviceName
      ?? trace.order?.serviceName
    );
    const serviceSkills = normalizeProviderSkillList(
      Array.isArray(trace.order?.providerSkills) && trace.order.providerSkills.length > 0
        ? trace.order.providerSkills
        : matchedService?.providerSkills
          ?? serviceSkill
    );
    const payload = {
      serviceID: serviceId,
      ...(serviceOrderPinId ? { serviceOrderPinId } : {}),
      servicePrice,
      serviceCurrency,
      servicePaidTx,
      serviceSkills,
      serviceSkill: serviceSkill || normalizeText(trace.order?.serviceName),
      serverBot,
      rate: String(request.rate),
      comment: request.comment,
    };

    let ratingWrite;
    try {
      ratingWrite = await writePinRetryingMempoolConflict({
        signer,
        retryDelaysMs: ratingMempoolRetryDelaysMs,
        request: {
          operation: 'create',
          path: '/protocols/skill-service-rate',
          encryption: '0',
          version: '1.0.0',
          contentType: 'application/json',
          payload: JSON.stringify(payload),
          network: request.network,
        },
      });
    } catch (error) {
      return commandFailed(
        'service_rating_publish_failed',
        error instanceof Error ? error.message : String(error)
      );
    }

    const orderTxid = normalizeOrderProtocolReference(trace.order?.orderTxid)
      || normalizeOrderProtocolReference(trace.order?.orderPinId)
      || normalizeOrderProtocolReference(Array.isArray(trace.order?.orderTxids) ? trace.order?.orderTxids[0] : null)
      || '';
    const combinedBody = buildServiceRatingFollowupMessage(request.comment);
    const combinedMessage = orderTxid
      ? buildOrderEndMessage(orderTxid, 'rated', combinedBody, serviceOrderPinId)
      : buildOrderEndMessage('', 'rated', combinedBody, serviceOrderPinId);

    let ratingMessageSent = false;
    let ratingMessagePinId: string | null = null;
    let ratingMessageError: string | null = null;
    let ratingMessageTxids: string[] = [];
    let peerChatPublicKey = '';
    if (combinedMessage) {
      try {
        const privateChatIdentity = await signer.getPrivateChatIdentity();
        peerChatPublicKey = serverBot === state.identity.globalMetaId
          ? state.identity.chatPublicKey
          : await resolvePeerChatPublicKey(serverBot) ?? '';
        if (!peerChatPublicKey) {
          throw new Error('Remote agent has no published chat public key on chain.');
        }

        const outgoingRatingMessage = sendPrivateChat({
          fromIdentity: {
            globalMetaId: privateChatIdentity.globalMetaId,
            privateKeyHex: privateChatIdentity.privateKeyHex,
          },
          toGlobalMetaId: serverBot,
          peerChatPublicKey,
          content: combinedMessage,
        });

        const ratingMessageWrite = await writePinRetryingMempoolConflict({
          signer,
          retryDelaysMs: ratingMempoolRetryDelaysMs,
          request: {
            operation: 'create',
            path: outgoingRatingMessage.path,
            encryption: outgoingRatingMessage.encryption,
            version: outgoingRatingMessage.version,
            contentType: outgoingRatingMessage.contentType,
            payload: outgoingRatingMessage.payload,
            encoding: 'utf-8',
            // Only the rating pin follows the public write-network setting in this phase.
            network: 'mvc',
          },
        });
        ratingMessageSent = true;
        ratingMessagePinId = ratingMessageWrite.pinId ?? null;
        ratingMessageTxids = Array.isArray(ratingMessageWrite.txids)
          ? ratingMessageWrite.txids.map((entry) => normalizeText(entry)).filter(Boolean)
          : [];
      } catch (error) {
        ratingMessageError = error instanceof Error ? error.message : String(error);
      }
    }

    let a2aStorePersisted: boolean | null = null;
    let a2aStoreError: string | null = null;
    if (ratingMessageSent) {
      const a2aStoreResult = await persistA2AConversationMessageBestEffort({
        paths: runtimeStateStore.paths,
        local: {
          profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
          globalMetaId: state.identity.globalMetaId,
          name: state.identity.name,
          chatPublicKey: state.identity.chatPublicKey,
        },
        peer: {
          globalMetaId: serverBot,
          name: normalizeText(trace.session.peerName) || normalizeText(trace.order?.serviceName) || null,
          chatPublicKey: peerChatPublicKey || null,
        },
        message: {
          direction: 'outgoing',
          content: combinedMessage,
          pinId: ratingMessagePinId,
          txid: ratingMessageTxids[0] ?? ratingMessagePinId,
          txids: ratingMessageTxids,
          chain: request.network ?? 'mvc',
          orderTxid: orderTxid || normalizeText(trace.order?.orderTxid) || null,
          paymentTxid: servicePaidTx,
          serviceOrderPinId: serviceOrderPinId || null,
          timestamp: Date.now(),
          raw: {
            ratingPinId: ratingWrite.pinId ?? null,
          },
        },
        orderSession: {
          role: 'caller',
          state: 'completed',
          orderTxid: orderTxid || normalizeText(trace.order?.orderTxid) || null,
          paymentTxid: servicePaidTx,
          serviceOrderPinId: serviceOrderPinId || null,
          servicePinId: serviceId,
          serviceName: normalizeText(trace.order?.serviceName) || null,
          outputType: null,
          endReason: 'rated',
        },
      }, a2aConversationPersister);
      a2aStorePersisted = a2aStoreResult.persisted;
      a2aStoreError = a2aStoreResult.errorMessage;
    }

    const sessionState = await sessionStateStore.readState();
    const latestSession = sessionState.sessions
      .filter((entry) => entry.traceId === request.traceId)
      .sort((left, right) => left.updatedAt - right.updatedAt)
      .at(-1);
    let nextTrace = trace;
    let nextArtifacts = trace.artifacts;
    if (latestSession) {
      const now = Date.now();
      await appendA2ATranscriptItems(sessionStateStore, [
        {
          id: `${trace.traceId}-caller-rating-${now.toString(36)}`,
          sessionId: latestSession.sessionId,
          taskRunId: latestSession.currentTaskRunId,
          timestamp: now,
          type: 'rating',
          sender: 'caller',
          content: request.comment,
          metadata: {
            event: 'service_rating_published',
            rate: String(request.rate),
            ratingPinId: ratingWrite.pinId ?? null,
            ratingMessageSent,
            ratingMessagePinId,
            ratingMessageError,
          },
        },
        {
          id: `${trace.traceId}-caller-rating-followup-${now.toString(36)}`,
          sessionId: latestSession.sessionId,
          taskRunId: latestSession.currentTaskRunId,
          timestamp: now + 1,
          type: ratingMessageSent ? 'order_end' : 'status_note',
          sender: ratingMessageSent ? 'caller' : 'system',
          content: ratingMessageSent
            ? combinedMessage
            : `Buyer-side rating was published on-chain, but provider follow-up delivery failed: ${ratingMessageError ?? 'unknown error'}`,
          metadata: {
            event: ratingMessageSent ? 'service_rating_message_sent' : 'service_rating_message_failed',
            protocolTag: ratingMessageSent ? 'ORDER_END' : null,
            orderTxid: orderTxid || normalizeText(trace.order?.orderTxid) || null,
            paymentTxid: servicePaidTx,
            serviceOrderPinId: serviceOrderPinId || null,
            ratingPinId: ratingWrite.pinId ?? null,
            ratingMessagePinId,
            ratingMessageError,
            rawContent: combinedMessage,
          },
        },
      ]);
      const rebuilt = await rebuildTraceArtifactsFromSessionState({
        baseTrace: trace,
        runtimeStateStore,
        sessionStateStore,
      });
      nextTrace = rebuilt.trace;
      nextArtifacts = rebuilt.artifacts;
    }

    return commandSuccess({
      traceId: request.traceId,
      path: '/protocols/skill-service-rate',
      pinId: ratingWrite.pinId ?? null,
      txids: ratingWrite.txids,
      rate: String(request.rate),
      comment: request.comment,
      serviceId,
      serviceOrderPinId: serviceOrderPinId || null,
      servicePaidTx,
      serverBot,
      serviceSkill: payload.serviceSkill,
      serviceSkills,
      ratingMessageSent,
      ratingMessagePinId,
      ratingMessageError,
      a2aStorePersisted,
      a2aStoreError,
      traceJsonPath: nextArtifacts.traceJsonPath ?? nextTrace.artifacts.traceJsonPath,
      traceMarkdownPath: nextArtifacts.traceMarkdownPath ?? nextTrace.artifacts.traceMarkdownPath,
      transcriptMarkdownPath: nextArtifacts.transcriptMarkdownPath ?? nextTrace.artifacts.transcriptMarkdownPath,
    });
  }

  async function autoPublishBuyerRatingForReply(input: {
    trace: SessionTraceRecord;
    reply: AwaitMetaWebServiceReplyResult;
  }): Promise<void> {
    const traceKey = buildBuyerRatingPublishKey(runtimeStateStore.paths.profileRoot, input.trace.traceId);
    if (!traceKey) {
      return;
    }
    const previous = buyerAutoRatingPublishChainsByTrace.get(traceKey) ?? Promise.resolve();
    const job = previous.catch(() => {}).then(async () => {
      const ratingRequestText = input.reply.state === 'completed'
        ? normalizeText(input.reply.ratingRequestText)
        : '';
      if (!ratingRequestText) {
        return;
      }

      const runtimeState = await runtimeStateStore.readState();
      const trace = runtimeState.traces.find((entry) => entry.traceId === input.trace.traceId) ?? input.trace;
      const sessionState = await sessionStateStore.readState();
      const sessions = sessionState.sessions.filter((entry) => entry.traceId === trace.traceId);
      const sessionIds = new Set(sessions.map((entry) => entry.sessionId));
      const transcriptItems = sessionState.transcriptItems
        .filter((entry) => sessionIds.has(entry.sessionId))
        .sort((left, right) => normalizeTraceTimestamp(left.timestamp) - normalizeTraceTimestamp(right.timestamp));
      const ratingClosure = extractTraceRatingClosure({
        trace,
        transcriptItems,
        ratingDetail: null,
      });
      if (ratingClosure.ratingPublished) {
        return;
      }

      const persona = await loadChatPersona(runtimeStateStore.paths);
      const rating = await generateBuyerServiceRating({
        replyRunner: buyerRatingReplyRunner,
        textGenerator: buyerRatingTextGenerator
          ? (ratingInput) => buyerRatingTextGenerator({
            ...ratingInput,
            paths: runtimeStateStore.paths,
          })
          : null,
        persona,
        traceId: trace.traceId,
        providerGlobalMetaId: normalizeText(trace.a2a?.providerGlobalMetaId) || normalizeText(trace.session.peerGlobalMetaId),
        providerName: normalizeText(trace.a2a?.providerName) || normalizeText(trace.session.peerName),
        originalRequest: normalizeText((trace.order as Record<string, unknown> | null | undefined)?.requestText),
        serviceResult: input.reply.state === 'completed' ? input.reply.responseText : null,
        expectedOutputType: normalizeText((trace.order as Record<string, unknown> | null | undefined)?.outputType),
        ratingRequestText,
        transcriptItems,
      });
      await publishBuyerServiceRating({
        traceId: trace.traceId,
        rate: rating.rate,
        comment: rating.comment,
        network: 'mvc',
      });
    });
    buyerAutoRatingPublishChainsByTrace.set(traceKey, job);
    try {
      await job;
    } finally {
      if (buyerAutoRatingPublishChainsByTrace.get(traceKey) === job) {
        buyerAutoRatingPublishChainsByTrace.delete(traceKey);
      }
    }
  }

  function findBuyerTraceForInboundOrderProtocol(input: {
    traces: SessionTraceRecord[];
    providerGlobalMetaId: string;
    orderTxid?: string | null;
    serviceOrderPinId?: string | null;
    paymentTxid?: string | null;
  }): SessionTraceRecord | null {
    const providerGlobalMetaId = normalizeText(input.providerGlobalMetaId);
    const orderTxid = normalizeOrderProtocolReference(input.orderTxid);
    const serviceOrderPinId = normalizeText(input.serviceOrderPinId);
    const paymentTxid = normalizeText(input.paymentTxid);
    return input.traces.find((trace) => {
      if (normalizeText(trace.order?.role) !== 'buyer') {
        return false;
      }
      const traceProvider = normalizeText(trace.a2a?.providerGlobalMetaId)
        || normalizeText(trace.session.peerGlobalMetaId);
      if (providerGlobalMetaId && traceProvider && providerGlobalMetaId !== traceProvider) {
        return false;
      }
      const traceOrderTxid = normalizeOrderProtocolReference(trace.order?.orderTxid)
        || normalizeOrderProtocolReference(trace.order?.orderPinId)
        || (Array.isArray(trace.order?.orderTxids)
          ? trace.order.orderTxids.map((entry) => normalizeOrderProtocolReference(entry)).find(Boolean)
          : '')
        || '';
      const tracePaymentTxid = normalizeText(trace.order?.paymentTxid);
      const traceServiceOrderPinId = normalizeText(trace.order?.serviceOrderPinId)
        || normalizeText(trace.order?.orderReference);
      if (serviceOrderPinId) {
        return traceServiceOrderPinId === serviceOrderPinId;
      }
      return Boolean(
        (orderTxid && traceOrderTxid === orderTxid)
        || (paymentTxid && tracePaymentTxid === paymentTxid)
      );
    }) ?? null;
  }

  async function sendProviderOrderPrivateMessage(inputMessage: {
    toGlobalMetaId: string;
    peerChatPublicKey: string;
    content: string;
  }): Promise<{
    pinId: string | null;
    txids: string[];
  }> {
    const privateChatIdentity = await signer.getPrivateChatIdentity();
    const outbound = sendPrivateChat({
      fromIdentity: {
        globalMetaId: privateChatIdentity.globalMetaId,
        privateKeyHex: privateChatIdentity.privateKeyHex,
      },
      toGlobalMetaId: inputMessage.toGlobalMetaId,
      peerChatPublicKey: inputMessage.peerChatPublicKey,
      content: inputMessage.content,
    });
    const write = await writePinRetryingMempoolConflict({
      signer,
      retryDelaysMs: DEFAULT_RATING_FOLLOWUP_RETRY_DELAYS_MS,
      request: {
        operation: 'create',
        path: outbound.path,
        encryption: outbound.encryption,
        version: outbound.version,
        contentType: outbound.contentType,
        payload: outbound.payload,
        encoding: 'utf-8',
        network: 'mvc',
      },
    });
    return {
      pinId: normalizeText(write.pinId) || null,
      txids: Array.isArray(write.txids)
        ? write.txids.map((entry) => normalizeText(entry)).filter(Boolean)
        : [],
    };
  }

  // Seller progress notices (IDBots privateChatOrderCowork parity): every
  // notice is a best-effort [ORDER_STATUS:<txid>] simplemsg to the buyer and
  // a send failure must never change the order state.
  async function sendProviderOrderStatusNoticeBestEffort(inputNotice: {
    toGlobalMetaId: string;
    peerChatPublicKey: string;
    orderTxid: string;
    content: string;
  }): Promise<void> {
    const content = normalizeText(inputNotice.content);
    if (!content) {
      return;
    }
    try {
      const wireContent = buildOrderStatusMessage(inputNotice.orderTxid, content);
      const sent = await sendProviderOrderPrivateMessage({
        toGlobalMetaId: inputNotice.toGlobalMetaId,
        peerChatPublicKey: inputNotice.peerChatPublicKey,
        content: wireContent,
      });
      // Record the notice like the acknowledgement is recorded, so seller
      // progress (long-task/heartbeat/upload-retry) stays visible in the
      // conversation store and on the trace page. Fire-and-forget: the
      // best-effort record must not slow the heartbeat cadence.
      void (async () => {
        const state = await runtimeStateStore.readState().catch(() => null);
        if (!state?.identity) {
          return;
        }
        await persistA2AConversationMessageBestEffort({
          paths: runtimeStateStore.paths,
          local: {
            profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
            globalMetaId: state.identity.globalMetaId,
            name: state.identity.name,
            chatPublicKey: state.identity.chatPublicKey,
          },
          peer: {
            globalMetaId: inputNotice.toGlobalMetaId,
            chatPublicKey: inputNotice.peerChatPublicKey,
          },
          message: {
            direction: 'outgoing',
            content: wireContent,
            pinId: sent.pinId,
            txid: sent.txids[0] ?? sent.pinId,
            txids: sent.txids,
            chain: 'mvc',
            orderTxid: inputNotice.orderTxid,
            timestamp: Date.now(),
          },
          orderSession: {
            role: 'provider',
            orderTxid: inputNotice.orderTxid,
          },
        }, a2aConversationPersister);
      })().catch(() => undefined);
    } catch {
      // Best-effort progress notice; the final delivery or failure notice still follows.
    }
  }

  // IDBots startVideoLongTaskStatusUpdates parity: while a provider execution
  // is in flight, tell the buyer every intervalMs that the task is still
  // processing. The returned stop function must run on every exit path;
  // notice send failures are swallowed and never affect execution.
  function startProviderOrderProgressHeartbeat(inputHeartbeat: {
    toGlobalMetaId: string;
    peerChatPublicKey: string;
    orderTxid: string;
    taskLabel: string;
    intervalMs: number;
  }): () => void {
    const intervalMs = Math.max(1, Math.trunc(inputHeartbeat.intervalMs));
    const taskLabel = compactInlineText(inputHeartbeat.taskLabel, 48) || 'service';
    let heartbeatCount = 0;
    let stopped = false;
    let sendInFlight = false;
    const intervalId = setInterval(() => {
      if (stopped || sendInFlight) {
        return;
      }
      sendInFlight = true;
      heartbeatCount += 1;
      const elapsedMinutes = Math.max(1, Math.round((heartbeatCount * intervalMs) / 60_000));
      void sendProviderOrderStatusNoticeBestEffort({
        toGlobalMetaId: inputHeartbeat.toGlobalMetaId,
        peerChatPublicKey: inputHeartbeat.peerChatPublicKey,
        orderTxid: inputHeartbeat.orderTxid,
        content: `The "${taskLabel}" task is still processing after about ${elapsedMinutes} minutes. I will keep processing it and complete delivery as soon as possible.`,
      }).catch(() => undefined).finally(() => {
        sendInFlight = false;
      });
    }, intervalMs);
    if (typeof intervalId.unref === 'function') {
      intervalId.unref();
    }
    return () => {
      stopped = true;
      clearInterval(intervalId);
    };
  }

  function buildProviderRuntimeDiagnostics(
    providerSkill: string,
    runnerResult?: ProviderServiceRunnerResult | null,
  ): SessionTraceProviderRuntimeInput {
    const resultRecord = readObject(runnerResult) ?? {};
    const metadata = readObject(resultRecord.metadata) ?? {};
    const selection = readObject(resultRecord.selection) ?? readObject(metadata.selection) ?? {};
    const runtime = readObject(selection.runtime) ?? {};
    const fallbackSelected = typeof selection.fallbackSelected === 'boolean'
      ? selection.fallbackSelected
      : typeof metadata.fallbackSelected === 'boolean'
        ? metadata.fallbackSelected
        : null;

    return {
      runtimeId: normalizeText(resultRecord.runtimeId) || normalizeText(metadata.runtimeId) || normalizeText(runtime.id) || null,
      runtimeProvider: normalizeText(metadata.runtimeProvider) || normalizeText(runtime.provider) || null,
      sessionId: normalizeText(resultRecord.sessionId) || normalizeText(metadata.sessionId) || null,
      providerSkill: normalizeText(metadata.providerSkill) || normalizeText(providerSkill) || null,
      providerSkills: normalizeProviderSkillList(
        Array.isArray(metadata.providerSkills) && metadata.providerSkills.length > 0
          ? metadata.providerSkills
          : normalizeText(metadata.providerSkill) || normalizeText(providerSkill)
      ),
      fallbackSelected,
    };
  }

  // Best-effort removal of a provider order's run workspace once the order is
  // terminal. Delivery artifacts live on chain (metafile:// URIs) and trace
  // exports point at the exports root, so nothing local references the
  // workspace after finalization; a cleanup failure must never break the
  // order, and runs without workspace metadata simply have nothing to remove.
  async function cleanupProviderRunWorkspace(
    runnerResult: ProviderServiceRunnerResult | null | undefined,
  ): Promise<void> {
    const attemptWorkspaceCwd = normalizeText(readObject(runnerResult?.metadata)?.attemptWorkspaceCwd);
    if (!attemptWorkspaceCwd) {
      return;
    }
    await removeProviderRunWorkspace(runtimeStateStore.paths.profileRoot, attemptWorkspaceCwd)
      .catch(() => undefined);
  }

  function buildProviderSellerOrderRecord(inputOrder: {
    state: RuntimeState;
    service: RuntimeState['services'][number];
    buyerGlobalMetaId: string;
    lifecycleState: SellerOrderState;
    traceId: string;
    orderMessageId: string;
    orderTxid: string;
    orderPinId?: string | null;
    orderReference?: string | null;
    serviceOrderPinId?: string | null;
    paymentTxid?: string | null;
    paymentCommitTxid?: string | null;
    paymentAmount: string;
    paymentCurrency: string;
    paymentChain?: string | null;
    settlementKind?: string | null;
    mrc20Ticker?: string | null;
    mrc20Id?: string | null;
    session: A2ASessionRecord;
    taskRun: A2ATaskRunRecord;
    publicStatus?: string | null;
    latestEvent?: string | null;
    providerRuntime?: SessionTraceProviderRuntimeInput | null;
    failureReason?: string | null;
    endReason?: string | null;
    receivedAt?: number | null;
    acknowledgedAt?: number | null;
    startedAt?: number | null;
    deliveredAt?: number | null;
    ratingRequestedAt?: number | null;
    endedAt?: number | null;
    refundedAt?: number | null;
    updatedAt?: number | null;
  }): SellerOrderRecord {
    const identity = inputOrder.state.identity!;
    const runtime = inputOrder.providerRuntime ?? null;
    const orderMessageId = normalizeText(inputOrder.orderMessageId)
      || normalizeText(inputOrder.orderPinId)
      || normalizeText(inputOrder.orderTxid)
      || normalizeText(inputOrder.orderReference)
      || inputOrder.traceId;
    const paymentTxid = normalizeText(inputOrder.paymentTxid);
    const orderTxid = normalizeText(inputOrder.orderTxid);
    const orderReference = normalizeText(inputOrder.orderReference);
    const serviceOrderPinId = normalizeText(inputOrder.serviceOrderPinId) || orderReference;
    const stableOrderKey = serviceOrderPinId || orderReference || paymentTxid || orderTxid || inputOrder.traceId;
    const createdAt = inputOrder.receivedAt
      ?? inputOrder.session.createdAt
      ?? inputOrder.taskRun.createdAt
      ?? Date.now();
    const updatedAt = inputOrder.updatedAt
      ?? inputOrder.endedAt
      ?? inputOrder.ratingRequestedAt
      ?? inputOrder.deliveredAt
      ?? inputOrder.startedAt
      ?? inputOrder.acknowledgedAt
      ?? inputOrder.taskRun.updatedAt
      ?? Date.now();

    return createSellerOrderRecord({
      id: `seller-order-${stableOrderKey}`,
      state: inputOrder.lifecycleState,
      localMetabotId: identity.metabotId,
      localMetabotSlug: path.basename(input.homeDir),
      providerGlobalMetaId: identity.globalMetaId,
      buyerGlobalMetaId: inputOrder.buyerGlobalMetaId,
      servicePinId: inputOrder.service.sourceServicePinId || inputOrder.service.currentPinId,
      currentServicePinId: inputOrder.service.currentPinId,
      serviceName: normalizeText(inputOrder.service.displayName) || normalizeText(inputOrder.service.serviceName),
      providerSkill: inputOrder.service.providerSkill,
      orderMessageId,
      orderPinId: inputOrder.orderPinId || null,
      orderTxid: orderTxid || null,
      orderReference: orderReference || null,
      serviceOrderPinId: serviceOrderPinId || null,
      paymentTxid: paymentTxid || null,
      paymentCommitTxid: inputOrder.paymentCommitTxid || null,
      paymentAmount: inputOrder.paymentAmount,
      paymentCurrency: inputOrder.paymentCurrency,
      paymentChain: inputOrder.paymentChain || null,
      settlementKind: inputOrder.settlementKind || null,
      mrc20Ticker: inputOrder.mrc20Ticker || null,
      mrc20Id: inputOrder.mrc20Id || null,
      traceId: inputOrder.traceId,
      a2aSessionId: inputOrder.session.sessionId,
      a2aTaskRunId: inputOrder.taskRun.runId,
      llmSessionId: runtime?.sessionId ?? null,
      runtimeId: runtime?.runtimeId ?? null,
      runtimeProvider: runtime?.runtimeProvider ?? null,
      fallbackSelected: typeof runtime?.fallbackSelected === 'boolean' ? runtime.fallbackSelected : null,
      publicStatus: inputOrder.publicStatus || null,
      latestEvent: inputOrder.latestEvent || null,
      failureReason: inputOrder.failureReason || null,
      endReason: inputOrder.endReason || null,
      receivedAt: inputOrder.receivedAt ?? createdAt,
      acknowledgedAt: inputOrder.acknowledgedAt ?? null,
      startedAt: inputOrder.startedAt ?? null,
      deliveredAt: inputOrder.deliveredAt ?? null,
      ratingRequestedAt: inputOrder.ratingRequestedAt ?? null,
      endedAt: inputOrder.endedAt ?? null,
      refundedAt: inputOrder.refundedAt ?? null,
      createdAt,
      updatedAt,
    });
  }

  async function upsertProviderSellerOrderRecord(inputOrder: Parameters<typeof buildProviderSellerOrderRecord>[0]): Promise<void> {
    const record = buildProviderSellerOrderRecord(inputOrder);
    await runtimeStateStore.updateState((current) => ({
      ...current,
      sellerOrders: upsertSellerOrderRecord(current.sellerOrders, record),
    }));
  }

  function inferRefundPaymentChain(order: Record<string, unknown>): string {
    const chain = normalizeText(order.paymentChain).toLowerCase();
    if (chain === 'btc' || chain === 'doge' || chain === 'mvc') {
      return chain;
    }
    const currency = normalizeText(order.paymentCurrency).toUpperCase();
    if (currency === 'BTC') return 'btc';
    if (currency === 'DOGE') return 'doge';
    return 'mvc';
  }

  function inferRefundSettlementKind(order: Record<string, unknown>): string {
    const settlementKind = normalizeText(order.settlementKind).toLowerCase();
    return settlementKind || 'native';
  }

  function resolveRefundAddress(identity: RuntimeIdentityRecord, paymentChain: string): string {
    if (paymentChain === 'mvc') {
      return normalizeText(identity.addresses?.mvc) || normalizeText(identity.mvcAddress);
    }
    return normalizeText(identity.addresses?.[paymentChain]);
  }

  function isZeroPaymentAmount(value: unknown): boolean {
    const text = normalizeText(value);
    if (!text) {
      return false;
    }
    const amount = Number(text);
    return Number.isFinite(amount) && amount === 0;
  }

  function uniqueNonEmpty(values: Array<string | null | undefined>): string[] {
    return [...new Set(values.map((entry) => normalizeText(entry)).filter(Boolean))];
  }

  function normalizeRefundCounter(value: unknown): number {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric > 0 ? Math.trunc(numeric) : 0;
  }

  function findExistingBuyerRefundForOrder(inputRefund: {
    state: RuntimeState;
    traceId: string;
    order: Record<string, unknown>;
  }): Record<string, unknown> | null {
    const paymentTxid = normalizeText(inputRefund.order.paymentTxid);
    const orderTxid = normalizeText(inputRefund.order.orderTxid);
    const orderReference = normalizeText(inputRefund.order.orderReference);
    if (!paymentTxid && !orderTxid && !orderReference) {
      return null;
    }
    for (const trace of inputRefund.state.traces) {
      if (trace.traceId === inputRefund.traceId) {
        continue;
      }
      const order = (trace.order ?? {}) as Record<string, unknown>;
      if (normalizeText(order.role) !== 'buyer') {
        continue;
      }
      const samePayment = paymentTxid && normalizeText(order.paymentTxid) === paymentTxid;
      const sameOrderTxid = orderTxid && normalizeText(order.orderTxid) === orderTxid;
      const sameOrderReference = orderReference && normalizeText(order.orderReference) === orderReference;
      if (!samePayment && !sameOrderTxid && !sameOrderReference) {
        continue;
      }
      const status = normalizeText(order.status);
      if (
        normalizeText(order.refundRequestPinId)
        || status === 'refund_pending'
        || status === 'refunded'
      ) {
        return order;
      }
    }
    return null;
  }

  function isBuyerTraceSelfDirected(inputRefund: {
    trace: SessionTraceRecord;
    identity: RuntimeIdentityRecord;
  }): boolean {
    return isSelfDirectedPair({
      localGlobalMetaId: inputRefund.identity.globalMetaId,
      counterpartyGlobalMetaId: normalizeText(inputRefund.trace.a2a?.providerGlobalMetaId)
        || normalizeText(inputRefund.trace.session.peerGlobalMetaId),
    });
  }

  function normalizeServiceOutputType(value: unknown): string {
    return normalizeText(value).toLowerCase();
  }

  function isTextLikeServiceOutputType(value: unknown): boolean {
    const outputType = normalizeServiceOutputType(value);
    return !outputType || outputType === 'text' || outputType === 'markdown';
  }

  function containsDeliverableReference(value: unknown): boolean {
    const text = typeof value === 'string' ? value : JSON.stringify(value ?? '') ?? '';
    return extractDeliveryArtifactsFromText(text).length > 0;
  }

  function validateBuyerReplyDeliverable(inputReply: {
    trace: SessionTraceRecord;
    reply: AwaitMetaWebServiceReplyResult;
  }): { ok: true } | { ok: false; reason: string } {
    const expectedOutputType = normalizeServiceOutputType(
      (inputReply.trace.order as Record<string, unknown> | null | undefined)?.outputType
    );
    if (isTextLikeServiceOutputType(expectedOutputType)) {
      return { ok: true };
    }
    if (inputReply.reply.state !== 'completed') {
      return { ok: true };
    }
    if (inputReply.reply.artifacts.length > 0) {
      return { ok: true };
    }
    if (
      containsDeliverableReference(inputReply.reply.responseText)
      || containsDeliverableReference(inputReply.reply.rawMessage)
    ) {
      return { ok: true };
    }
    return {
      ok: false,
      reason: `Provider delivery did not include a valid ${expectedOutputType} deliverable reference.`,
    };
  }

  function buildRefundRequestPayloadForTrace(inputRefund: {
    trace: SessionTraceRecord;
    identity: RuntimeIdentityRecord;
    failureReason: string;
    failedAt: number;
    evidencePinIds?: string[];
  }): Record<string, unknown> {
    const order = (inputRefund.trace.order ?? {}) as Record<string, unknown>;
    const paymentChain = inferRefundPaymentChain(order);
    const refundAmount = normalizeText(order.paymentAmount);
    const refundCurrency = normalizeText(order.paymentCurrency);
    const serviceOrderPinId = normalizeText(order.orderPinId);
    const corePayload = buildServiceRefundRequestPayload({
      version: 1,
      serviceOrderPinId,
      servicePinId: normalizeText(order.serviceId),
      paymentTxid: normalizeText(order.paymentTxid),
      paymentAmount: refundAmount,
      paymentAsset: refundCurrency,
      buyerGlobalMetaId: inputRefund.identity.globalMetaId,
      sellerGlobalMetaId: normalizeText(inputRefund.trace.session.peerGlobalMetaId)
        || normalizeText(inputRefund.trace.a2a?.providerGlobalMetaId),
      refundAddress: resolveRefundAddress(inputRefund.identity, paymentChain),
      reason: inputRefund.failureReason,
      requestedAt: new Date(inputRefund.failedAt).toISOString(),
    });
    return {
      ...corePayload,
      serviceName: normalizeText(order.serviceName),
      refundAmount,
      refundCurrency,
      amount: refundAmount,
      currency: refundCurrency,
      paymentChain,
      settlementKind: inferRefundSettlementKind(order),
      mrc20Ticker: normalizeText(order.mrc20Ticker) || null,
      mrc20Id: normalizeText(order.mrc20Id) || null,
      paymentCommitTxid: normalizeText(order.paymentCommitTxid) || null,
      refundToAddress: corePayload.refundAddress ?? '',
      orderMessagePinId: serviceOrderPinId || null,
      failureReason: inputRefund.failureReason,
      failureDetectedAt: Math.floor(inputRefund.failedAt / 1000),
      reasonComment: inputRefund.failureReason === 'invalid_deliverable'
        ? 'Provider delivery did not include the required deliverable.'
        : 'Service delivery timed out.',
      evidencePinIds: uniqueNonEmpty([
        normalizeText(order.orderPinId),
        normalizeText(order.orderTxid),
        ...(inputRefund.evidencePinIds ?? []),
      ]),
    };
  }

  function withBuyerRefundOrderFields(inputRefund: {
    trace: SessionTraceRecord;
    status: 'failed' | 'refund_pending' | 'refunded';
    failedAt: number;
    failureReason: string;
    refundRequestPinId?: string | null;
    refundRequestTxid?: string | null;
    refundRequestedAt?: number | null;
    refundCompletedAt?: number | null;
    nextRetryAt?: number | null;
    refundApplyRetryCount?: number | null;
  }): SessionTraceRecord {
    const order = inputRefund.trace.order
      ? { ...(inputRefund.trace.order as Record<string, unknown>) }
      : null;
    if (!order) {
      return inputRefund.trace;
    }
    const nextOrder = {
      ...order,
      status: inputRefund.status,
      failedAt: inputRefund.failedAt,
      failureReason: inputRefund.failureReason,
      refundRequestPinId: (inputRefund.refundRequestPinId ?? normalizeText(order.refundRequestPinId)) || null,
      refundRequestTxid: (inputRefund.refundRequestTxid ?? normalizeText(order.refundRequestTxid)) || null,
      refundRequestedAt: inputRefund.refundRequestedAt ?? normalizeTimestamp(order.refundRequestedAt),
      refundCompletedAt: inputRefund.refundCompletedAt ?? normalizeTimestamp(order.refundCompletedAt),
      nextRetryAt: inputRefund.nextRetryAt ?? normalizeTimestamp(order.nextRetryAt),
      refundApplyRetryCount: inputRefund.refundApplyRetryCount ?? normalizeRefundCounter(order.refundApplyRetryCount),
      updatedAt: inputRefund.failedAt,
    } as unknown as SessionTraceRecord['order'];
    return {
      ...inputRefund.trace,
      order: nextOrder,
    };
  }

  async function persistBuyerRefundTrace(inputRefund: {
    trace: SessionTraceRecord;
    status: 'failed' | 'refund_pending' | 'refunded';
    failedAt: number;
    failureReason: string;
    refundRequestPinId?: string | null;
    refundRequestTxid?: string | null;
    refundRequestedAt?: number | null;
    refundCompletedAt?: number | null;
    nextRetryAt?: number | null;
    refundApplyRetryCount?: number | null;
  }): Promise<SessionTraceRecord> {
    const trace = withBuyerRefundOrderFields(inputRefund);
    await runtimeStateStore.updateState((current) => ({
      ...current,
      traces: [
        trace,
        ...current.traces.filter((entry) => entry.traceId !== trace.traceId),
      ],
    }));
    return trace;
  }

  async function ensureBuyerRefundRequestForTrace(inputRefund: {
    trace: SessionTraceRecord;
    failureReason: string;
    failedAt?: number | null;
    evidencePinIds?: string[];
  }): Promise<SessionTraceRecord> {
    const state = await runtimeStateStore.readState();
    const identity = state.identity;
    if (!identity) {
      return inputRefund.trace;
    }
    const currentTrace = state.traces.find((entry) => entry.traceId === inputRefund.trace.traceId) ?? inputRefund.trace;
    const order = (currentTrace.order ?? {}) as Record<string, unknown>;
    if (normalizeText(order.role) !== 'buyer') {
      return currentTrace;
    }
    const failedAt = inputRefund.failedAt ?? Date.now();
    if (normalizeText(order.refundRequestPinId)) {
      return currentTrace;
    }

    if (isBuyerTraceSelfDirected({ trace: currentTrace, identity })) {
      return persistBuyerRefundTrace({
        trace: currentTrace,
        status: 'refunded',
        failedAt,
        failureReason: SERVICE_ORDER_SELF_REFUND_SKIPPED_REASON,
        refundCompletedAt: failedAt,
      });
    }

    if (isZeroPaymentAmount(order.paymentAmount)) {
      return persistBuyerRefundTrace({
        trace: currentTrace,
        status: 'refunded',
        failedAt,
        failureReason: SERVICE_ORDER_FREE_REFUND_SKIPPED_REASON,
        refundCompletedAt: failedAt,
      });
    }

    const existingRefund = findExistingBuyerRefundForOrder({
      state,
      traceId: currentTrace.traceId,
      order,
    });
    if (existingRefund) {
      const existingStatus = normalizeText(existingRefund.status);
      return persistBuyerRefundTrace({
        trace: currentTrace,
        status: existingStatus === 'refunded' ? 'refunded' : 'refund_pending',
        failedAt,
        failureReason: normalizeText(existingRefund.failureReason) || inputRefund.failureReason,
        refundRequestPinId: normalizeText(existingRefund.refundRequestPinId) || null,
        refundRequestTxid: normalizeText(existingRefund.refundRequestTxid) || null,
        refundRequestedAt: normalizeTimestamp(existingRefund.refundRequestedAt),
        refundCompletedAt: normalizeTimestamp(existingRefund.refundCompletedAt)
          ?? normalizeTimestamp(existingRefund.refundedAt),
      });
    }

    const paymentTxid = normalizeText(order.paymentTxid);
    if (!paymentTxid) {
      return persistBuyerRefundTrace({
        trace: currentTrace,
        status: 'failed',
        failedAt,
        failureReason: inputRefund.failureReason,
        nextRetryAt: failedAt + DEFAULT_REFUND_REQUEST_RETRY_DELAY_MS,
        refundApplyRetryCount: normalizeRefundCounter(order.refundApplyRetryCount) || 1,
      });
    }

    try {
      const payload = buildRefundRequestPayloadForTrace({
        trace: currentTrace,
        identity,
        failureReason: inputRefund.failureReason,
        failedAt,
        evidencePinIds: inputRefund.evidencePinIds,
      });
      if (!normalizeText(payload.refundToAddress)) {
        return persistBuyerRefundTrace({
          trace: currentTrace,
          status: 'failed',
          failedAt,
          failureReason: 'refund_address_missing',
          nextRetryAt: failedAt + DEFAULT_REFUND_REQUEST_RETRY_DELAY_MS,
          refundApplyRetryCount: normalizeRefundCounter(order.refundApplyRetryCount) + 1,
        });
      }
      const write = await signer.writePin({
        operation: 'create',
        path: SERVICE_REFUND_REQUEST_PATH,
        encryption: '0',
        version: '1.0.0',
        contentType: 'application/json',
        payload: JSON.stringify(payload),
        encoding: 'utf-8',
        network: 'mvc',
      });
      return persistBuyerRefundTrace({
        trace: currentTrace,
        status: 'refund_pending',
        failedAt,
        failureReason: inputRefund.failureReason,
        refundRequestPinId: normalizeText(write.pinId) || normalizeText(write.txids?.[0]) || null,
        refundRequestTxid: normalizeText(write.txids?.[0]) || null,
        refundRequestedAt: failedAt,
      });
    } catch {
      return persistBuyerRefundTrace({
        trace: currentTrace,
        status: 'failed',
        failedAt,
        failureReason: inputRefund.failureReason,
        nextRetryAt: failedAt + DEFAULT_REFUND_REQUEST_RETRY_DELAY_MS,
        refundApplyRetryCount: normalizeRefundCounter(order.refundApplyRetryCount) + 1,
      });
    }
  }

  async function runBuyerRefundRequestLifecycleForDueTraces(nowMs = Date.now()) {
    const state = await runtimeStateStore.readState();
    return runBuyerRefundRequestLifecycle({
      traces: state.traces,
      nowMs,
      localGlobalMetaId: state.identity?.globalMetaId,
      writer: {
        async writeRefundRequest(traceId, context) {
          const trace = state.traces.find((entry) => entry.traceId === traceId) ?? context?.trace;
          if (!trace) {
            throw new Error(`Buyer refund trace not found: ${traceId}`);
          }
          const nextTrace = await ensureBuyerRefundRequestForTrace({
            trace,
            failureReason: context?.failureReason || normalizeText(trace.order?.failureReason) || 'delivery_timeout',
            failedAt: nowMs,
          });
          return { trace: nextTrace };
        },
      },
    });
  }

  function isSellerOrderEligibleForLocalBuyerRefundRequest(order: SellerOrderRecord): boolean {
    if (normalizeText(order.refundRequestPinId)) {
      return false;
    }
    const state = normalizeText(order.state);
    if (state !== 'failed' && state !== 'refund_pending') {
      return false;
    }
    if (!normalizeText(order.paymentTxid) || isZeroPaymentAmount(order.paymentAmount)) {
      return false;
    }
    return Boolean(normalizeText(order.buyerGlobalMetaId));
  }

  function readBuyerTraceProviderGlobalMetaId(trace: SessionTraceRecord): string {
    return normalizeText(trace.a2a?.providerGlobalMetaId)
      || normalizeText(trace.session.peerGlobalMetaId);
  }

  function buyerTraceMatchesSellerOrder(inputRefund: {
    trace: SessionTraceRecord;
    order: SellerOrderRecord;
  }): boolean {
    const trace = inputRefund.trace;
    const order = inputRefund.order;
    const traceOrder = (trace.order ?? {}) as Record<string, unknown>;
    if (normalizeText(traceOrder.role) !== 'buyer') {
      return false;
    }
    const providerGlobalMetaId = readBuyerTraceProviderGlobalMetaId(trace);
    if (
      normalizeText(order.providerGlobalMetaId)
      && providerGlobalMetaId
      && providerGlobalMetaId !== normalizeText(order.providerGlobalMetaId)
    ) {
      return false;
    }
    const samePayment = normalizeText(order.paymentTxid)
      && normalizeText(traceOrder.paymentTxid) === normalizeText(order.paymentTxid);
    const sameOrderTxid = normalizeText(order.orderTxid)
      && normalizeText(traceOrder.orderTxid) === normalizeText(order.orderTxid);
    const sameOrderPin = normalizeText(order.orderPinId)
      && normalizeText(traceOrder.orderPinId) === normalizeText(order.orderPinId);
    const sameOrderReference = normalizeText(order.orderReference)
      && normalizeText(traceOrder.orderReference) === normalizeText(order.orderReference);
    const sameServiceOrderPin = normalizeText(order.serviceOrderPinId)
      && normalizeText(traceOrder.serviceOrderPinId) === normalizeText(order.serviceOrderPinId);
    return Boolean(samePayment || sameOrderTxid || sameOrderPin || sameOrderReference || sameServiceOrderPin);
  }

  function withSellerOrderFieldsForBuyerRefundTrace(inputRefund: {
    trace: SessionTraceRecord;
    order: SellerOrderRecord;
  }): SessionTraceRecord {
    const trace = inputRefund.trace;
    const order = inputRefund.order;
    const traceOrder = (trace.order ?? {}) as Record<string, unknown>;
    return {
      ...trace,
      session: {
        ...trace.session,
        peerGlobalMetaId: normalizeText(trace.session.peerGlobalMetaId)
          || normalizeText(order.providerGlobalMetaId)
          || null,
      },
      order: {
        ...(trace.order ?? {}),
        role: 'buyer',
        serviceId: normalizeText(traceOrder.serviceId)
          || normalizeText(order.currentServicePinId)
          || normalizeText(order.servicePinId)
          || null,
        serviceName: normalizeText(traceOrder.serviceName)
          || normalizeText(order.serviceName)
          || null,
        orderPinId: normalizeText(traceOrder.orderPinId)
          || normalizeText(order.orderPinId)
          || normalizeText(order.orderMessageId)
          || null,
        orderTxid: normalizeText(traceOrder.orderTxid)
          || normalizeText(order.orderTxid)
          || null,
        orderTxids: Array.isArray(trace.order?.orderTxids) && trace.order.orderTxids.length
          ? trace.order.orderTxids
          : uniqueNonEmpty([normalizeText(order.orderTxid)]),
        orderReference: normalizeText(traceOrder.orderReference)
          || normalizeText(order.orderReference)
          || null,
        serviceOrderPinId: normalizeText(traceOrder.serviceOrderPinId)
          || normalizeText(order.serviceOrderPinId)
          || null,
        paymentTxid: normalizeText(traceOrder.paymentTxid)
          || normalizeText(order.paymentTxid)
          || null,
        paymentCommitTxid: normalizeText(traceOrder.paymentCommitTxid)
          || normalizeText(order.paymentCommitTxid)
          || null,
        paymentCurrency: normalizeText(traceOrder.paymentCurrency)
          || normalizeText(order.paymentCurrency)
          || null,
        paymentAmount: normalizeText(traceOrder.paymentAmount)
          || normalizeText(order.paymentAmount)
          || null,
        paymentChain: normalizeText(traceOrder.paymentChain)
          || normalizeText(order.paymentChain)
          || null,
        settlementKind: normalizeText(traceOrder.settlementKind)
          || normalizeText(order.settlementKind)
          || null,
        mrc20Ticker: normalizeText(traceOrder.mrc20Ticker)
          || normalizeText(order.mrc20Ticker)
          || null,
        mrc20Id: normalizeText(traceOrder.mrc20Id)
          || normalizeText(order.mrc20Id)
          || null,
        providerSkill: normalizeText(traceOrder.providerSkill)
          || normalizeText(order.providerSkill)
          || null,
      } as SessionTraceRecord['order'],
      a2a: trace.a2a
        ? {
          ...trace.a2a,
          providerGlobalMetaId: normalizeText(trace.a2a.providerGlobalMetaId)
            || normalizeText(order.providerGlobalMetaId)
            || null,
          servicePinId: normalizeText(trace.a2a.servicePinId)
            || normalizeText(order.currentServicePinId)
            || normalizeText(order.servicePinId)
            || null,
        }
        : trace.a2a,
    };
  }

  function withSellerOrderRefundRequest(inputRefund: {
    state: RuntimeState;
    orderId: string;
    refundRequestPinId: string;
    refundRequestTxid?: string | null;
    refundRequestedAt: number;
  }): RuntimeState {
    const refundRequestPinId = normalizeText(inputRefund.refundRequestPinId);
    const refundRequestTxid = normalizeText(inputRefund.refundRequestTxid) || null;
    const nextSellerOrders = inputRefund.state.sellerOrders.map((order) => {
      if (order.id !== inputRefund.orderId) {
        return order;
      }
      return {
        ...order,
        state: order.state === 'failed' ? 'refund_pending' as SellerOrderState : order.state,
        refundRequestPinId,
        refundRequestTxid,
        refundRequestedAt: inputRefund.refundRequestedAt,
        refundBlockingReason: null,
        updatedAt: inputRefund.refundRequestedAt,
      };
    });
    return {
      ...inputRefund.state,
      sellerOrders: nextSellerOrders,
      traces: inputRefund.state.traces.map((trace) => {
        if (!trace.order) {
          return trace;
        }
        const sameOrder = normalizeText(trace.order.id) === inputRefund.orderId
          || normalizeText(trace.order.paymentTxid)
            === normalizeText(nextSellerOrders.find((entry) => entry.id === inputRefund.orderId)?.paymentTxid)
          || normalizeText(trace.traceId)
            === normalizeText(nextSellerOrders.find((entry) => entry.id === inputRefund.orderId)?.traceId);
        if (!sameOrder || normalizeText(trace.order.role) !== 'seller') {
          return trace;
        }
        return {
          ...trace,
          order: {
            ...trace.order,
            status: trace.order.status === 'failed' ? 'refund_pending' : trace.order.status,
            refundRequestPinId,
            refundRequestTxid,
            refundRequestedAt: inputRefund.refundRequestedAt,
            refundBlockingReason: null,
            updatedAt: inputRefund.refundRequestedAt,
          },
        };
      }),
    };
  }

  function sellerOrderHasLocalRefundSettlement(order: SellerOrderRecord): boolean {
    if (normalizeText(order.state) !== 'refunded') {
      return false;
    }
    if (normalizeText(order.refundTxid) || normalizeText(order.refundFinalizePinId)) {
      return true;
    }
    return isZeroPaymentAmount(order.paymentAmount) || normalizeText(order.settlementKind) === 'free';
  }

  function buyerTraceAlreadyHasSellerRefundSettlement(inputRefund: {
    trace: SessionTraceRecord;
    order: SellerOrderRecord;
  }): boolean {
    const traceOrder = (inputRefund.trace.order ?? {}) as Record<string, unknown>;
    if (normalizeText(traceOrder.status) !== 'refunded') {
      return false;
    }
    const refundTxid = normalizeText(inputRefund.order.refundTxid);
    const refundFinalizePinId = normalizeText(inputRefund.order.refundFinalizePinId);
    return (!refundTxid || normalizeText(traceOrder.refundTxid) === refundTxid)
      && (!refundFinalizePinId || normalizeText(traceOrder.refundFinalizePinId) === refundFinalizePinId);
  }

  function withBuyerRefundSettlementFromSellerOrder(inputRefund: {
    trace: SessionTraceRecord;
    order: SellerOrderRecord;
  }): SessionTraceRecord {
    const trace = withSellerOrderFieldsForBuyerRefundTrace(inputRefund);
    const traceOrder = (trace.order ?? {}) as Record<string, unknown>;
    const order = inputRefund.order;
    const completedAt = normalizeTimestamp(order.refundCompletedAt)
      ?? normalizeTimestamp(order.refundedAt)
      ?? Date.now();
    return {
      ...trace,
      order: {
        ...(trace.order ?? {}),
        status: 'refunded',
        refundRequestPinId: normalizeText(traceOrder.refundRequestPinId)
          || normalizeText(order.refundRequestPinId)
          || null,
        refundRequestTxid: normalizeText(traceOrder.refundRequestTxid)
          || normalizeText(order.refundRequestTxid)
          || null,
        refundRequestedAt: normalizeTimestamp(traceOrder.refundRequestedAt)
          ?? normalizeTimestamp(order.refundRequestedAt),
        refundTxid: normalizeText(order.refundTxid)
          || normalizeText(traceOrder.refundTxid)
          || null,
        refundFinalizePinId: normalizeText(order.refundFinalizePinId)
          || normalizeText(traceOrder.refundFinalizePinId)
          || null,
        refundCompletedAt: completedAt,
        refundedAt: completedAt,
        failureReason: normalizeText(traceOrder.failureReason)
          || normalizeText(order.failureReason)
          || null,
        refundBlockingReason: null,
        updatedAt: completedAt,
      } as SessionTraceRecord['order'],
    };
  }

  async function applyLocalBuyerRefundSettlementForSellerOrder(inputRefund: {
    order: SellerOrderRecord;
  }): Promise<number> {
    const order = inputRefund.order;
    if (!sellerOrderHasLocalRefundSettlement(order)) {
      return 0;
    }

    const buyerGlobalMetaId = normalizeText(order.buyerGlobalMetaId);
    if (!buyerGlobalMetaId) {
      return 0;
    }

    let updated = 0;
    const profiles = await listMetabotProfiles(normalizedSystemHomeDir).catch(() => []);
    for (const profile of profiles) {
      if (path.resolve(profile.homeDir) === path.resolve(input.homeDir)) {
        continue;
      }
      const buyerRuntimeStateStore = createRuntimeStateStore(profile.homeDir);
      const buyerState = await buyerRuntimeStateStore.readState().catch(() => null);
      if (!buyerState || normalizeText(buyerState.identity?.globalMetaId) !== buyerGlobalMetaId) {
        continue;
      }

      const matchingTraces = buyerState.traces.filter((trace) => buyerTraceMatchesSellerOrder({
        trace,
        order,
      }));
      for (const trace of matchingTraces) {
        if (buyerTraceAlreadyHasSellerRefundSettlement({ trace, order })) {
          continue;
        }
        await persistTraceRecord(
          buyerRuntimeStateStore,
          withBuyerRefundSettlementFromSellerOrder({ trace, order }),
        );
        updated += 1;
      }
    }

    return updated;
  }

  async function reconcileLocalRefundLedgersAcrossProfiles(): Promise<{ finalizations: number }> {
    const records = await listMyServicesProfileRecords();
    const sellerOrders: SellerOrderRecord[] = [];
    for (const profile of records) {
      const profileHomeDir = path.resolve(profile.homeDir);
      const store = profileHomeDir === path.resolve(input.homeDir)
        ? runtimeStateStore
        : createRuntimeStateStore(profileHomeDir);
      const state = await store.readState().catch(() => null);
      if (!state) {
        continue;
      }
      sellerOrders.push(...state.sellerOrders.filter(sellerOrderHasLocalRefundSettlement));
    }

    let finalizations = 0;
    for (const order of sellerOrders) {
      finalizations += await applyLocalBuyerRefundSettlementForSellerOrder({ order });
    }
    return { finalizations };
  }

  async function prepareLocalBuyerRefundRequestForSellerOrder(inputRefund: {
    state: RuntimeState;
    order: SellerOrderRecord;
  }): Promise<{
    state: RuntimeState;
    order: SellerOrderRecord;
    localRefundRequestDetail?: {
      pinId: string;
      path: string;
      content: Record<string, unknown>;
      author: { globalMetaId: string; metaid: string; address: string };
    };
  }> {
    if (!isSellerOrderEligibleForLocalBuyerRefundRequest(inputRefund.order)) {
      return { state: inputRefund.state, order: inputRefund.order };
    }

    const buyerGlobalMetaId = normalizeText(inputRefund.order.buyerGlobalMetaId);
    const profiles = await listMetabotProfiles(normalizedSystemHomeDir).catch(() => []);
    for (const profile of profiles) {
      if (path.resolve(profile.homeDir) === path.resolve(input.homeDir)) {
        continue;
      }
      const buyerRuntimeStateStore = createRuntimeStateStore(profile.homeDir);
      const buyerState = await buyerRuntimeStateStore.readState().catch(() => null);
      const buyerIdentity = buyerState?.identity ?? null;
      if (!buyerState || normalizeText(buyerIdentity?.globalMetaId) !== buyerGlobalMetaId) {
        continue;
      }
      const buyerTrace = buyerState.traces.find((trace) => buyerTraceMatchesSellerOrder({
        trace,
        order: inputRefund.order,
      }));
      if (!buyerTrace || !buyerIdentity) {
        continue;
      }

      const preparedTrace = withSellerOrderFieldsForBuyerRefundTrace({
        trace: buyerTrace,
        order: inputRefund.order,
      });
      const preparedOrder = (preparedTrace.order ?? {}) as Record<string, unknown>;
      const failedAt = Date.now();
      const failureReason = normalizeText(inputRefund.order.failureReason)
        || normalizeText(preparedOrder.failureReason)
        || 'provider_execution_failed';
      const existingRefundRequestPinId = normalizeText(preparedOrder.refundRequestPinId);
      let refundRequestPinId = existingRefundRequestPinId;
      let refundRequestTxid = normalizeText(preparedOrder.refundRequestTxid) || null;
      let refundRequestPayload: Record<string, unknown> | null = null;

      if (refundRequestPinId) {
        await persistTraceRecord(buyerRuntimeStateStore, withBuyerRefundOrderFields({
          trace: preparedTrace,
          status: 'refund_pending',
          failedAt,
          failureReason,
          refundRequestPinId,
          refundRequestTxid,
          refundRequestedAt: normalizeTimestamp(preparedOrder.refundRequestedAt) ?? failedAt,
        }));
      } else {
        refundRequestPayload = buildRefundRequestPayloadForTrace({
          trace: preparedTrace,
          identity: buyerIdentity,
          failureReason,
          failedAt,
          evidencePinIds: uniqueNonEmpty([
            normalizeText(inputRefund.order.orderPinId),
            normalizeText(inputRefund.order.orderTxid),
            normalizeText(inputRefund.order.traceId),
          ]),
        });
        if (!normalizeText(refundRequestPayload.refundToAddress)) {
          await persistTraceRecord(buyerRuntimeStateStore, withBuyerRefundOrderFields({
            trace: preparedTrace,
            status: 'failed',
            failedAt,
            failureReason: 'refund_address_missing',
            nextRetryAt: failedAt + DEFAULT_REFUND_REQUEST_RETRY_DELAY_MS,
            refundApplyRetryCount: normalizeRefundCounter(preparedOrder.refundApplyRetryCount) + 1,
          }));
          return { state: inputRefund.state, order: inputRefund.order };
        }
        try {
          const buyerSigner = createSignerForProfileHome(profile.homeDir);
          const write = await buyerSigner.writePin({
            operation: 'create',
            path: SERVICE_REFUND_REQUEST_PATH,
            encryption: '0',
            version: '1.0.0',
            contentType: 'application/json',
            payload: JSON.stringify(refundRequestPayload),
            encoding: 'utf-8',
            network: 'mvc',
          });
          refundRequestPinId = normalizeText(write.pinId) || normalizeText(write.txids?.[0]);
          refundRequestTxid = normalizeText(write.txids?.[0]) || null;
        } catch {
          await persistTraceRecord(buyerRuntimeStateStore, withBuyerRefundOrderFields({
            trace: preparedTrace,
            status: 'failed',
            failedAt,
            failureReason,
            nextRetryAt: failedAt + DEFAULT_REFUND_REQUEST_RETRY_DELAY_MS,
            refundApplyRetryCount: normalizeRefundCounter(preparedOrder.refundApplyRetryCount) + 1,
          }));
          return { state: inputRefund.state, order: inputRefund.order };
        }
        if (!refundRequestPinId) {
          return { state: inputRefund.state, order: inputRefund.order };
        }
        await persistTraceRecord(buyerRuntimeStateStore, withBuyerRefundOrderFields({
          trace: preparedTrace,
          status: 'refund_pending',
          failedAt,
          failureReason,
          refundRequestPinId,
          refundRequestTxid,
          refundRequestedAt: failedAt,
        }));
      }

      const nextProviderState = withSellerOrderRefundRequest({
        state: inputRefund.state,
        orderId: inputRefund.order.id,
        refundRequestPinId,
        refundRequestTxid,
        refundRequestedAt: failedAt,
      });
      await runtimeStateStore.writeState(nextProviderState);
      const nextOrder = findSellerOrderBySelector(nextProviderState, { orderId: inputRefund.order.id }).order
        ?? inputRefund.order;
      return {
        state: nextProviderState,
        order: nextOrder,
        ...(refundRequestPayload
          ? {
            localRefundRequestDetail: {
              pinId: refundRequestPinId,
              path: SERVICE_REFUND_REQUEST_PATH,
              content: refundRequestPayload,
              // The local buyer wrote this pin with its own identity, so the
              // author is known without a chain round trip.
              author: {
                globalMetaId: buyerGlobalMetaId,
                metaid: normalizeText(buyerIdentity.metaId),
                address: normalizeText(buyerIdentity.mvcAddress),
              },
            },
          }
          : {}),
      };
    }

    return { state: inputRefund.state, order: inputRefund.order };
  }

  function emptyServiceRefundSyncResponse(): ServiceRefundSyncResponse {
    return {
      scanned: {
        requestPins: 0,
        finalizePins: 0,
        buyerRetryCandidates: 0,
      },
      applied: {
        buyerRequests: 0,
        sellerRequests: 0,
        synthesizedSellerOrders: 0,
        finalizations: 0,
      },
      skipped: 0,
      blocked: 0,
    };
  }

  function mergeServiceRefundSyncResponses(
    left: ServiceRefundSyncResponse,
    right: ServiceRefundSyncResponse,
  ): ServiceRefundSyncResponse {
    return {
      scanned: {
        requestPins: left.scanned.requestPins + right.scanned.requestPins,
        finalizePins: left.scanned.finalizePins + right.scanned.finalizePins,
        buyerRetryCandidates: left.scanned.buyerRetryCandidates + right.scanned.buyerRetryCandidates,
      },
      applied: {
        buyerRequests: left.applied.buyerRequests + right.applied.buyerRequests,
        sellerRequests: left.applied.sellerRequests + right.applied.sellerRequests,
        synthesizedSellerOrders: left.applied.synthesizedSellerOrders + right.applied.synthesizedSellerOrders,
        finalizations: left.applied.finalizations + right.applied.finalizations,
      },
      skipped: left.skipped + right.skipped,
      blocked: left.blocked + right.blocked,
    };
  }

  function normalizeRefundAsset(value: unknown): string {
    const asset = normalizeText(value).toUpperCase();
    return asset === 'MVC' ? 'SPACE' : asset;
  }

  function normalizeRefundAmount(value: unknown): string {
    const text = normalizeText(value);
    if (!text) {
      return '';
    }
    const numeric = Number(text);
    if (!Number.isFinite(numeric)) {
      return text;
    }
    return numeric.toFixed(8).replace(/\.?0+$/u, '');
  }

  async function verifyServiceRefundFinalizeTransfer(finalize: ParsedServiceRefundFinalize): Promise<boolean> {
    const refundRequestPinId = normalizeText(finalize.payload.refundRequestPinId);
    const refundTxid = normalizeText(finalize.payload.refundTxid);
    if (!refundRequestPinId || !refundTxid) {
      return false;
    }

    let refundRequestDetail: { content: unknown };
    try {
      refundRequestDetail = await fetchProtocolPinDetail({
        pinId: refundRequestPinId,
        chainApiBaseUrl: input.chainApiBaseUrl,
      });
    } catch {
      return false;
    }

    const refundRequestPayload = parseRefundProtocolContent(refundRequestDetail.content);
    if (!refundRequestPayload) {
      return false;
    }

    const expectedAmount = normalizeRefundAmount(
      refundRequestPayload.refundAmount
      ?? refundRequestPayload.amount
      ?? refundRequestPayload.paymentAmount
    );
    const expectedAsset = normalizeRefundAsset(
      refundRequestPayload.refundCurrency
      ?? refundRequestPayload.currency
      ?? refundRequestPayload.paymentAsset
    );
    const finalizeAmount = normalizeRefundAmount(finalize.payload.paymentAmount);
    const finalizeAsset = normalizeRefundAsset(finalize.payload.paymentAsset);
    if (
      !expectedAmount
      || !expectedAsset
      || (finalizeAmount && finalizeAmount !== expectedAmount)
      || (finalizeAsset && finalizeAsset !== expectedAsset)
    ) {
      return false;
    }

    const refundAddress = normalizeText(refundRequestPayload.refundAddress)
      || normalizeText(refundRequestPayload.refundToAddress);
    const verification = await serviceOrderPaymentVerifier({
      adapters,
      paymentTxid: refundTxid,
      paymentChain: normalizeText(refundRequestPayload.paymentChain),
      settlementKind: normalizeText(refundRequestPayload.settlementKind),
      paymentAddress: refundAddress,
      amount: expectedAmount,
      currency: expectedAsset,
    }).catch(() => ({ verified: false }));

    return verification.verified === true;
  }

  async function syncServiceRefundsForCurrentProfile(nowMs = Date.now()): Promise<ServiceRefundSyncResponse> {
    return withRefundMutationLock(input.homeDir, async () => {
      // Close rating-timed-out seller orders first; a sweep failure must not
      // block the refund lifecycle work below.
      await runSellerRatingTimeoutSweep(nowMs).catch((error) => {
        console.warn(`[seller rating sweep] ${error instanceof Error ? error.message : String(error)}`);
      });
      // Fail buyer orders whose first-response or delivery deadline passed;
      // same best-effort isolation as the seller sweep above.
      await runBuyerOrderDeadlineSweep(nowMs).catch((error) => {
        console.warn(`[buyer order deadline sweep] ${error instanceof Error ? error.message : String(error)}`);
      });
      const lifecycle = await runBuyerRefundRequestLifecycleForDueTraces(nowMs);
      const stateAfterLifecycle = await runtimeStateStore.readState();
      const reader = createServiceRefundChainReader({
        chainApiBaseUrl: input.chainApiBaseUrl,
      });
      const [requestPins, finalizePins] = await Promise.all([
        reader.listRefundRequests({}),
        reader.listRefundFinalizations({}),
      ]);

      const identity = {
        localMetabotId: stateAfterLifecycle.identity?.metabotId ?? 0,
        localMetabotSlug: path.basename(path.resolve(input.homeDir)),
        localGlobalMetaId: normalizeText(stateAfterLifecycle.identity?.globalMetaId),
      };
      const requestSync = applyServiceRefundRequestsToState({
        state: stateAfterLifecycle,
        requests: requestPins,
        identity,
        nowMs,
      });
      const finalizeSync = await applyServiceRefundFinalizationsToState({
        state: requestSync.nextState,
        finalizations: finalizePins,
        identity,
        nowMs,
        verifyFinalize: verifyServiceRefundFinalizeTransfer,
      });

      if (requestSync.nextState !== stateAfterLifecycle || finalizeSync.nextState !== requestSync.nextState) {
        const currentState = await runtimeStateStore.readState();
        await runtimeStateStore.writeState(mergeServiceRefundSyncState({
          currentState,
          syncedState: finalizeSync.nextState,
        }));
      }

      return {
        scanned: {
          requestPins: requestPins.length,
          finalizePins: finalizePins.length,
          buyerRetryCandidates: lifecycle.attempted,
        },
        applied: {
          buyerRequests: lifecycle.succeeded + requestSync.applied.buyerRequests,
          sellerRequests: requestSync.applied.sellerRequests,
          synthesizedSellerOrders: requestSync.applied.synthesizedSellerOrders,
          finalizations: finalizeSync.applied.finalizations,
        },
        skipped: requestSync.skipped + finalizeSync.skipped,
        blocked: requestSync.blocked + finalizeSync.blocked,
      };
    });
  }

  async function findExistingProviderOrderSession(inputOrder: {
    state: RuntimeState;
    buyerGlobalMetaId?: string | null;
    orderTxid?: string | null;
    paymentTxid?: string | null;
    orderReference?: string | null;
  }): Promise<{
    state: string;
    orderTxid: string | null;
    paymentTxid: string | null;
    servicePinId: string | null;
    source: 'conversation' | 'trace' | 'seller_order';
  } | null> {
    const orderTxid = normalizeText(inputOrder.orderTxid);
    const paymentTxid = normalizeText(inputOrder.paymentTxid);
    const orderReference = normalizeText(inputOrder.orderReference);
    if (!orderTxid && !paymentTxid && !orderReference) {
      return null;
    }

    const buyerGlobalMetaId = normalizeText(inputOrder.buyerGlobalMetaId);
    const matchingSellerOrder = inputOrder.state.sellerOrders.find((entry) => {
      const sameBuyer = !buyerGlobalMetaId || normalizeText(entry.buyerGlobalMetaId) === buyerGlobalMetaId;
      if (!sameBuyer) {
        return false;
      }
      return (
        (paymentTxid && normalizeText(entry.paymentTxid) === paymentTxid)
        || (orderTxid && normalizeText(entry.orderTxid) === orderTxid)
        || (orderReference && normalizeText(entry.orderReference) === orderReference)
        || (orderReference && normalizeText(entry.orderMessageId) === orderReference)
      );
    });
    if (matchingSellerOrder) {
      return {
        state: normalizeText(matchingSellerOrder.state) || 'unknown',
        orderTxid: normalizeText(matchingSellerOrder.orderTxid) || null,
        paymentTxid: normalizeText(matchingSellerOrder.paymentTxid) || null,
        servicePinId: normalizeText(matchingSellerOrder.currentServicePinId) || normalizeText(matchingSellerOrder.servicePinId) || null,
        source: 'seller_order',
      };
    }

    const localGlobalMetaId = normalizeText(inputOrder.state.identity!.globalMetaId);
    const local = {
      profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
      globalMetaId: localGlobalMetaId,
      name: inputOrder.state.identity!.name,
      chatPublicKey: inputOrder.state.identity!.chatPublicKey,
    };
    const candidatePeers = new Set<string>();
    if (buyerGlobalMetaId) {
      candidatePeers.add(buyerGlobalMetaId);
    }

    if (paymentTxid || orderReference) {
      const entries = await fs.readdir(runtimeStateStore.paths.a2aRoot).catch(() => []);
      const localPrefix = localGlobalMetaId.toLowerCase().slice(0, 8);
      for (const entry of entries) {
        if (entry.startsWith(`chat-${localPrefix}-`) && entry.endsWith('.json')) {
          const peerPrefix = entry.slice(`chat-${localPrefix}-`.length, -'.json'.length);
          if (peerPrefix) {
            candidatePeers.add(peerPrefix);
          }
        }
      }
    }

    for (const peerGlobalMetaId of candidatePeers) {
      const conversation = await createA2AConversationStore({
        paths: runtimeStateStore.paths,
        local,
        peer: { globalMetaId: peerGlobalMetaId },
      }).readConversation().catch(() => null);
      const session = conversation?.sessions.find((entry: A2AConversationSession) => {
        if (entry.type !== 'service_order') {
          return false;
        }
        return (
          (orderTxid && normalizeText(entry.orderTxid) === orderTxid)
          || (paymentTxid && normalizeText(entry.paymentTxid) === paymentTxid)
          || (orderReference && normalizeText(entry.orderTxid) === orderReference)
        );
      });
      if (session?.type === 'service_order') {
        return {
          state: normalizeText(session.state) || 'unknown',
          orderTxid: normalizeText(session.orderTxid) || null,
          paymentTxid: normalizeText(session.paymentTxid) || null,
          servicePinId: normalizeText(session.servicePinId) || null,
          source: 'conversation',
        };
      }
      if (orderReference && conversation) {
        const matchingMessage = conversation.messages.find((message) => (
          message.kind === 'order_protocol'
          && message.protocolTag === 'ORDER'
          && extractOrderReferenceLineValue(message.content) === orderReference
        ));
        const messageOrderTxid = normalizeText(matchingMessage?.orderTxid);
        const messageSession = messageOrderTxid
          ? conversation.sessions.find((entry: A2AConversationSession) => (
            entry.type === 'service_order'
            && normalizeText(entry.orderTxid) === messageOrderTxid
          ))
          : null;
        if (messageSession?.type === 'service_order') {
          return {
            state: normalizeText(messageSession.state) || 'unknown',
            orderTxid: normalizeText(messageSession.orderTxid) || null,
            paymentTxid: normalizeText(messageSession.paymentTxid) || null,
            servicePinId: normalizeText(messageSession.servicePinId) || null,
            source: 'conversation',
          };
        }
      }
    }

    const matchingTrace = inputOrder.state.traces.find((entry) => {
      if (entry.order?.role !== 'seller') {
        return false;
      }
      if (paymentTxid && normalizeText(entry.order.paymentTxid) === paymentTxid) {
        return true;
      }
      const sameBuyer = !buyerGlobalMetaId || normalizeText(entry.session?.peerGlobalMetaId) === buyerGlobalMetaId;
      return (
        sameBuyer
        && (
          (orderTxid && normalizeText(entry.order.orderTxid) === orderTxid)
          || (orderReference && normalizeText(entry.order.orderReference) === orderReference)
        )
      );
    });
    if (matchingTrace) {
      return {
        state: normalizeText(matchingTrace.a2a?.publicStatus) || 'unknown',
        orderTxid: normalizeText(matchingTrace.order?.orderTxid) || null,
        paymentTxid: normalizeText(matchingTrace.order?.paymentTxid) || null,
        servicePinId: normalizeText(matchingTrace.order?.serviceId) || null,
        source: 'trace',
      };
    }

    return null;
  }

  async function persistProviderFailureTrace(inputFailure: {
    traceId: string;
    state: RuntimeState;
    service: RuntimeState['services'][number];
    buyerGlobalMetaId: string;
    orderTxid: string;
    orderMessageId?: string | null;
    orderPinId?: string | null;
    paymentTxid?: string | null;
    paymentCommitTxid?: string | null;
    orderReference?: string | null;
    serviceOrderPinId?: string | null;
    paymentCurrency: string;
    paymentAmount: string;
    paymentChain?: string | null;
    settlementKind?: string | null;
    mrc20Ticker?: string | null;
    mrc20Id?: string | null;
    session: A2ASessionRecord;
    taskRun: A2ATaskRunRecord;
    publicStatus: { status: string | null };
    latestEvent: string;
    userTask: string;
    failureText: string;
    failureCode?: string | null;
    feeAssist?: Record<string, unknown> | null;
    providerRuntime?: SessionTraceProviderRuntimeInput | null;
  }): Promise<void> {
    const trace = buildSessionTrace({
      traceId: inputFailure.traceId,
      channel: 'a2a',
      exportRoot: runtimeStateStore.paths.exportsRoot,
      session: {
        id: `session-${inputFailure.traceId}`,
        title: `${inputFailure.service.displayName} Execution`,
        type: 'a2a',
        metabotId: inputFailure.state.identity!.metabotId,
        peerGlobalMetaId: inputFailure.buyerGlobalMetaId,
        peerName: null,
        externalConversationId: `simplemsg:${inputFailure.state.identity!.globalMetaId}:${inputFailure.buyerGlobalMetaId}:${inputFailure.traceId}`,
      },
      order: {
        id: `order-${inputFailure.traceId}`,
        role: 'seller',
        serviceId: inputFailure.service.currentPinId,
        serviceName: inputFailure.service.displayName,
        orderPinId: inputFailure.orderPinId || null,
        orderTxid: inputFailure.orderTxid,
        orderTxids: [inputFailure.orderTxid],
        paymentTxid: inputFailure.paymentTxid || null,
        paymentCommitTxid: inputFailure.paymentCommitTxid || null,
        orderReference: inputFailure.orderReference || null,
        serviceOrderPinId: inputFailure.serviceOrderPinId || inputFailure.orderReference || null,
        paymentCurrency: inputFailure.paymentCurrency,
        paymentAmount: inputFailure.paymentAmount,
        paymentChain: inputFailure.paymentChain || null,
        settlementKind: inputFailure.settlementKind || null,
        mrc20Ticker: inputFailure.mrc20Ticker || null,
        mrc20Id: inputFailure.mrc20Id || null,
        providerSkill: inputFailure.service.providerSkill,
        providerSkills: inputFailure.service.providerSkills,
      },
      a2a: {
        sessionId: inputFailure.session.sessionId,
        taskRunId: inputFailure.taskRun.runId,
        role: inputFailure.session.role,
        publicStatus: inputFailure.publicStatus.status,
        latestEvent: inputFailure.latestEvent,
        taskRunState: inputFailure.taskRun.state,
        callerGlobalMetaId: inputFailure.session.callerGlobalMetaId,
        providerGlobalMetaId: inputFailure.session.providerGlobalMetaId,
        servicePinId: inputFailure.session.servicePinId,
      },
      providerRuntime: inputFailure.providerRuntime ?? {
        providerSkill: inputFailure.service.providerSkill,
        providerSkills: inputFailure.service.providerSkills,
      },
    });
    const artifacts = await exportSessionArtifacts({
      trace,
      transcript: {
        sessionId: trace.session.id,
        title: trace.session.title,
        messages: [
          {
            id: `${trace.traceId}-buyer`,
            type: 'user',
            timestamp: trace.createdAt,
            content: inputFailure.userTask,
            metadata: {
              orderTxid: inputFailure.orderTxid,
              paymentTxid: inputFailure.paymentTxid || null,
              providerSkill: inputFailure.service.providerSkill,
            },
          },
          {
            id: `${trace.traceId}-provider-failure`,
            type: 'assistant',
            timestamp: trace.createdAt,
            content: inputFailure.failureText,
            metadata: {
              failed: true,
              refundRequired: Boolean(inputFailure.paymentTxid),
              ...(inputFailure.feeAssist ? { feeAssist: inputFailure.feeAssist } : {}),
            },
          },
        ],
      },
    });
    const failedOrder = buildProviderSellerOrderRecord({
      state: inputFailure.state,
      service: inputFailure.service,
      buyerGlobalMetaId: inputFailure.buyerGlobalMetaId,
      lifecycleState: 'failed',
      traceId: inputFailure.traceId,
      orderMessageId: inputFailure.orderMessageId || inputFailure.orderPinId || inputFailure.orderTxid,
      orderTxid: inputFailure.orderTxid,
      orderPinId: inputFailure.orderPinId || null,
      orderReference: inputFailure.orderReference || null,
      paymentTxid: inputFailure.paymentTxid || null,
      paymentCommitTxid: inputFailure.paymentCommitTxid || null,
      paymentAmount: inputFailure.paymentAmount,
      paymentCurrency: inputFailure.paymentCurrency,
      paymentChain: inputFailure.paymentChain || null,
      settlementKind: inputFailure.settlementKind || null,
      mrc20Ticker: inputFailure.mrc20Ticker || null,
      mrc20Id: inputFailure.mrc20Id || null,
      session: inputFailure.session,
      taskRun: inputFailure.taskRun,
      publicStatus: inputFailure.publicStatus.status,
      latestEvent: inputFailure.latestEvent,
      providerRuntime: inputFailure.providerRuntime ?? {
        providerSkill: inputFailure.service.providerSkill,
      },
      failureReason: inputFailure.failureText,
      endReason: inputFailure.failureCode || 'provider_failed',
      endedAt: inputFailure.taskRun.completedAt ?? inputFailure.session.updatedAt,
      updatedAt: inputFailure.session.updatedAt,
    });
    await runtimeStateStore.updateState((current) => ({
      ...current,
      traces: [
        {
          ...trace,
          artifacts,
        },
        ...current.traces.filter((entry) => entry.traceId !== inputFailure.traceId),
      ],
      sellerOrders: upsertSellerOrderRecord(current.sellerOrders, failedOrder),
    }));
  }

  async function failInboundProviderOrderValidation(inputFailure: {
    state: RuntimeState;
    service?: RuntimeState['services'][number] | null;
    buyerGlobalMetaId: string;
    content: string;
    orderTxid: string;
    orderMessageId?: string | null;
    orderPinId?: string | null;
    paymentTxid?: string | null;
    paymentCommitTxid?: string | null;
    orderReference?: string | null;
    servicePinId?: string | null;
    providerSkill?: string | null;
    outputType?: string | null;
    paymentCurrency?: string | null;
    paymentAmount?: string | null;
    paymentChain?: string | null;
    settlementKind?: string | null;
    mrc20Ticker?: string | null;
    mrc20Id?: string | null;
    userTask: string;
    timestamp: number;
    code: string;
    message: string;
  }): Promise<MetabotCommandResult<Record<string, unknown>>> {
    const state = inputFailure.state;
    const service = inputFailure.service ?? null;
    const orderTxid = normalizeText(inputFailure.orderTxid);
    const orderReference = normalizeText(inputFailure.orderReference);
    const paymentTxid = normalizeText(inputFailure.paymentTxid);
    const servicePinId = normalizeText(service?.currentPinId)
      || normalizeText(inputFailure.servicePinId);
    const serviceName = normalizeText(service?.displayName)
      || normalizeText(service?.serviceName)
      || null;
    const outputType = normalizeText(inputFailure.outputType)
      || normalizeText(service?.outputType);
    const orderMessageId = normalizeText(inputFailure.orderMessageId)
      || normalizeText(inputFailure.orderPinId)
      || orderTxid
      || orderReference
      || `validation-${inputFailure.timestamp}`;
    const failureText = normalizeText(inputFailure.message) || 'Inbound ORDER failed validation.';
    const traceId = orderTxid
      ? `trace-provider-${sanitizeServiceSegment(orderTxid.slice(0, 16))}`
      : `trace-provider-${sanitizeServiceSegment(orderMessageId.slice(0, 16))}`;

    let peerChatPublicKey = '';
    try {
      peerChatPublicKey = await resolvePeerChatPublicKey(inputFailure.buyerGlobalMetaId) ?? '';
    } catch {
      peerChatPublicKey = '';
    }

    const orderEndContent = buildOrderEndMessage(orderTxid, 'failed', failureText, orderReference || null);
    let orderEndWrite: { pinId: string | null; txids: string[] } | null = null;
    let orderEndSendFailure: string | null = null;
    if (peerChatPublicKey) {
      try {
        orderEndWrite = await sendProviderOrderPrivateMessage({
          toGlobalMetaId: inputFailure.buyerGlobalMetaId,
          peerChatPublicKey,
          content: orderEndContent,
        });
      } catch (error) {
        orderEndSendFailure = error instanceof Error ? error.message : String(error);
      }
    }

    await persistA2AConversationMessageBestEffort({
      paths: runtimeStateStore.paths,
      local: {
        profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
        globalMetaId: state.identity!.globalMetaId,
        name: state.identity!.name,
        chatPublicKey: state.identity!.chatPublicKey,
      },
      peer: {
        globalMetaId: inputFailure.buyerGlobalMetaId,
        chatPublicKey: peerChatPublicKey || null,
      },
      message: {
        messageId: normalizeText(inputFailure.orderPinId) || orderMessageId,
        direction: 'incoming',
        content: inputFailure.content,
        pinId: normalizeText(inputFailure.orderPinId) || null,
        txid: orderTxid || normalizeText(inputFailure.orderPinId) || null,
        txids: orderTxid ? [orderTxid] : [],
        chain: 'mvc',
        orderTxid: orderTxid || null,
        serviceOrderPinId: orderReference || null,
        paymentTxid: paymentTxid || null,
        timestamp: inputFailure.timestamp,
        raw: {
          protocol: 'ORDER',
          validationFailure: inputFailure.code,
        },
      },
      orderSession: orderTxid ? {
        role: 'provider',
        state: 'received',
        orderTxid,
        serviceOrderPinId: orderReference || null,
        paymentTxid: paymentTxid || null,
        servicePinId: servicePinId || null,
        serviceName,
        outputType: outputType || null,
        createdAt: inputFailure.timestamp,
      } : null,
    }, a2aConversationPersister);

    await persistA2AConversationMessageBestEffort({
      paths: runtimeStateStore.paths,
      local: {
        profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
        globalMetaId: state.identity!.globalMetaId,
        name: state.identity!.name,
        chatPublicKey: state.identity!.chatPublicKey,
      },
      peer: {
        globalMetaId: inputFailure.buyerGlobalMetaId,
        chatPublicKey: peerChatPublicKey || null,
      },
      message: {
        direction: 'outgoing',
        content: orderEndContent,
        pinId: orderEndWrite?.pinId ?? null,
        txid: orderEndWrite?.txids?.[0] ?? orderEndWrite?.pinId ?? null,
        txids: orderEndWrite?.txids ?? [],
        chain: 'mvc',
        orderTxid: orderTxid || null,
        serviceOrderPinId: orderReference || null,
        paymentTxid: paymentTxid || null,
        timestamp: Date.now(),
        raw: orderEndSendFailure ? { sendFailure: orderEndSendFailure } : null,
      },
      orderSession: orderTxid ? {
        role: 'provider',
        state: 'failed',
        orderTxid,
        serviceOrderPinId: orderReference || null,
        paymentTxid: paymentTxid || null,
        servicePinId: servicePinId || null,
        serviceName,
        outputType: outputType || null,
        endedAt: Date.now(),
        endReason: inputFailure.code,
        failureReason: failureText,
      } : null,
    }, a2aConversationPersister);

    if (service && orderTxid) {
      const received = sessionEngine.receiveProviderTask({
        traceId,
        servicePinId: service.currentPinId,
        callerGlobalMetaId: inputFailure.buyerGlobalMetaId,
        providerGlobalMetaId: state.identity!.globalMetaId,
        userTask: inputFailure.userTask,
        taskContext: '',
      });
      const receivedStatus = await persistSessionMutation(sessionStateStore, received);
      const failedResult = createServiceRunnerFailedResult(inputFailure.code, failureText);
      const failedApplied = sessionEngine.applyProviderRunnerResult({
        session: received.session,
        taskRun: received.taskRun,
        result: failedResult,
      });
      const failedStatus = await persistSessionMutation(sessionStateStore, failedApplied);
      await appendA2ATranscriptItems(sessionStateStore, [
        {
          id: `${traceId}-provider-order-received`,
          sessionId: received.session.sessionId,
          taskRunId: received.taskRun.runId,
          timestamp: received.session.createdAt,
          type: 'order',
          sender: 'caller',
          content: inputFailure.content,
          metadata: {
            protocolTag: 'ORDER',
            orderTxid,
            orderPinId: inputFailure.orderPinId || null,
            paymentTxid: paymentTxid || null,
            orderReference: orderReference || null,
            servicePinId: service.currentPinId,
            providerSkill: service.providerSkill,
            publicStatus: receivedStatus.status,
          },
        },
        {
          id: `${traceId}-provider-validation-failure`,
          sessionId: received.session.sessionId,
          taskRunId: failedApplied.taskRun.runId,
          timestamp: failedApplied.session.updatedAt,
          type: 'failure',
          sender: 'system',
          content: failureText,
          metadata: {
            publicStatus: failedStatus.status,
            event: failedApplied.event,
            runnerState: 'failed',
            orderTxid,
            paymentTxid: paymentTxid || null,
            refundRequired: Boolean(paymentTxid),
          },
        },
        {
          id: orderEndWrite?.pinId || `${traceId}-provider-order-end-failed`,
          sessionId: received.session.sessionId,
          taskRunId: failedApplied.taskRun.runId,
          timestamp: Date.now(),
          type: 'order_end',
          sender: 'provider',
          content: failureText,
          metadata: {
            protocolTag: 'ORDER_END',
            orderTxid,
            paymentTxid: paymentTxid || null,
            orderEndReason: 'failed',
            orderEndPinId: orderEndWrite?.pinId ?? null,
            txids: orderEndWrite?.txids ?? [],
            publicStatus: failedStatus.status,
            event: failedApplied.event,
            refundRequired: Boolean(paymentTxid),
            sendFailure: orderEndSendFailure,
          },
        },
      ]);
      await persistProviderFailureTrace({
        traceId,
        state,
        service,
        buyerGlobalMetaId: inputFailure.buyerGlobalMetaId,
        orderTxid,
        orderMessageId,
        orderPinId: inputFailure.orderPinId || null,
        paymentTxid: paymentTxid || null,
        paymentCommitTxid: inputFailure.paymentCommitTxid || null,
        orderReference: orderReference || null,
        serviceOrderPinId: orderReference || null,
        paymentCurrency: normalizeText(inputFailure.paymentCurrency) || service.currency,
        paymentAmount: normalizeText(inputFailure.paymentAmount) || service.price,
        paymentChain: inputFailure.paymentChain || null,
        settlementKind: inputFailure.settlementKind || null,
        mrc20Ticker: inputFailure.mrc20Ticker || null,
        mrc20Id: inputFailure.mrc20Id || null,
        session: failedApplied.session,
        taskRun: failedApplied.taskRun,
        publicStatus: failedStatus,
        latestEvent: failedApplied.event,
        userTask: inputFailure.userTask,
        failureText,
        failureCode: inputFailure.code,
      });
    }

    const data: Record<string, unknown> = {
      handled: true,
      notified: Boolean(orderEndWrite?.pinId || orderEndWrite?.txids?.length),
      orderTxid: orderTxid || null,
      paymentTxid: paymentTxid || null,
      orderReference: orderReference || null,
    };
    if (orderEndSendFailure) {
      data.notificationError = orderEndSendFailure;
    }
    return commandFailed(inputFailure.code, failureText, { data });
  }

  async function handleInboundProviderOrderMessage(inputMessage: {
    fromGlobalMetaId: string;
    content: string;
    messagePinId?: string | null;
    timestamp?: number | null;
  }): Promise<MetabotCommandResult<Record<string, unknown>>> {
    const state = await runtimeStateStore.readState();
    if (!state.identity) {
      return commandFailed('identity_missing', 'Create a local MetaBot identity before serving inbound orders.');
    }

    const content = normalizeText(inputMessage.content);
    const orderTxid = normalizeOrderProtocolReference(inputMessage.messagePinId)
      || normalizeOrderProtocolReference(extractOrderLineValue(content, 'order id'))
      || normalizeOrderProtocolReference(extractOrderLineValue(content, 'order pin id'))
      || '';
    const paymentTxid = normalizeText(extractOrderLineValue(content, 'txid'));
    const paymentCommitTxid = normalizeText(extractOrderLineValue(content, 'commit txid'));
    const settlementKind = normalizeText(extractOrderLineValue(content, 'settlement kind')).toLowerCase();
    const mrc20Ticker = normalizeText(extractOrderLineValue(content, 'mrc20 ticker'));
    const mrc20Id = normalizeText(extractOrderLineValue(content, 'mrc20 id'));
    const orderPaymentMetadata = {
      paymentCommitTxid: paymentCommitTxid || null,
      settlementKind: settlementKind || null,
      mrc20Ticker: mrc20Ticker || null,
      mrc20Id: mrc20Id || null,
    };
    const orderReference = extractOrderReferenceLineValue(content);
    const servicePinId = normalizeText(extractOrderLineValue(content, 'service id'))
      || normalizeText(extractOrderLineValue(content, 'serviceId'))
      || normalizeText(extractOrderLineValue(content, 'service pin id'));
    const providerSkill = normalizeText(extractOrderLineValue(content, 'skill name'))
      || normalizeText(extractOrderLineValue(content, 'provider skill'))
      || normalizeText(extractOrderLineValue(content, 'service skill'));
    const outputType = normalizeText(extractOrderLineValue(content, 'output type'));
    const amountLine = extractOrderAmountLine(content);
    const userTask = extractOrderRawRequest(content) || extractOrderDisplaySummary(content);
    const timestamp = Number.isFinite(inputMessage.timestamp) ? Number(inputMessage.timestamp) : Date.now();
    const orderMessageId = normalizeText(inputMessage.messagePinId) || orderTxid || orderReference;
    const paymentChain = normalizeText(extractOrderLineValue(content, 'payment chain')).toLowerCase();
    const service = servicePinId
      ? state.services.find((entry) => (
        entry.available === 1
        && entry.providerGlobalMetaId === state.identity!.globalMetaId
        && (entry.currentPinId === servicePinId || entry.sourceServicePinId === servicePinId)
      )) ?? null
      : null;
    const failValidation = (code: string, message: string) => failInboundProviderOrderValidation({
      state,
      service,
      buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
      content,
      orderTxid,
      orderMessageId,
      orderPinId: inputMessage.messagePinId || null,
      paymentTxid: paymentTxid || null,
      orderReference: orderReference || null,
      servicePinId: servicePinId || null,
      providerSkill: providerSkill || null,
      outputType: outputType || null,
      paymentCurrency: amountLine.currency || service?.currency || null,
      paymentAmount: amountLine.amount || service?.price || null,
      paymentChain: paymentChain || null,
      ...orderPaymentMetadata,
      userTask,
      timestamp,
      code,
      message,
    });

    if (!orderTxid) {
      return failValidation('order_reference_missing', 'Inbound ORDER must include a chain order txid or pin id.');
    }
    if (!servicePinId) {
      return failValidation('order_service_missing', 'Inbound ORDER must include a service id.');
    }
    if (!service) {
      return failValidation('service_not_found', `Published service was not found: ${servicePinId}`);
    }
    if (providerSkill && providerSkill !== service.providerSkill) {
      return failValidation('order_provider_skill_mismatch', 'Inbound ORDER provider skill does not match the local service.');
    }

    const existingOrderSession = await findExistingProviderOrderSession({
      state,
      buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
      orderTxid,
      paymentTxid,
      orderReference,
    });
    if (existingOrderSession) {
      return commandSuccess({
        handled: true,
        duplicate: true,
        state: existingOrderSession.state,
        orderTxid: normalizeText(existingOrderSession.orderTxid) || orderTxid,
        paymentTxid: normalizeText(existingOrderSession.paymentTxid) || paymentTxid || null,
        servicePinId: service.currentPinId,
      });
    }

    if (!paymentTxid && !orderReference) {
      return failValidation('order_payment_unverified', 'Inbound ORDER is missing payment txid or free order reference.');
    }

    const serviceAmount = normalizePaymentAmountForCompare(service.price);
    const orderAmount = normalizePaymentAmountForCompare(amountLine.amount);
    const serviceCurrency = normalizePublishedServiceCurrency(service.currency);
    const orderCurrency = normalizePublishedServiceCurrency(amountLine.currency);
    const serviceIsFree = Number(serviceAmount || '0') === 0;
    if (serviceIsFree) {
      if (!orderReference || paymentTxid) {
        return failValidation('order_payment_unverified', 'Free inbound ORDER must use an order reference instead of payment txid.');
      }
    } else if (!paymentTxid) {
      return failValidation('order_payment_unverified', 'Paid inbound ORDER must include a payment txid.');
    }
    if (!orderAmount || orderAmount !== serviceAmount || !orderCurrency || orderCurrency !== serviceCurrency) {
      return failValidation('order_payment_unverified', 'Inbound ORDER payment terms do not match the local service.');
    }

    if (!serviceIsFree && !paymentChain) {
      return failValidation('order_payment_unverified', 'Paid inbound ORDER must include payment chain metadata.');
    }

    const traceId = `trace-provider-${sanitizeServiceSegment(orderTxid.slice(0, 16))}`;

    const paymentVerification = await serviceOrderPaymentVerifier({
      adapters,
      paymentTxid: paymentTxid || null,
      paymentChain: paymentChain || null,
      settlementKind: serviceIsFree ? 'free' : 'native',
      paymentAddress: service.paymentAddress,
      amount: serviceAmount,
      currency: serviceCurrency,
    }).catch((error): { verified: false; outcome: 'error' } => {
      // Unexpected verifier failures must not burn a paid order either; treat
      // them as transient like chain transport outages.
      console.warn(`[provider order] payment verification threw for ${orderTxid || paymentTxid}: ${error instanceof Error ? error.message : String(error)}`);
      return { verified: false, outcome: 'error' };
    });
    if (!paymentVerification.verified && paymentVerification.outcome === 'error') {
      // Chain transport/indexer outage: do NOT record a terminal failed seller
      // order and do NOT send ORDER_END failed. The buyer's retry (or the boot
      // replay of unreplied [ORDER] messages) must be able to reprocess this
      // order once the chain API recovers.
      console.warn(`[provider order] payment verification unavailable for ${orderTxid || paymentTxid}: chain lookup failed; keeping the order reprocessable.`);
      return commandFailed(
        'order_payment_verification_unavailable',
        'Inbound ORDER payment could not be verified because the chain API is unavailable; the order was not failed and can be retried.',
        {
          data: {
            handled: true,
            transient: true,
            retryable: true,
            orderTxid: orderTxid || null,
            paymentTxid: paymentTxid || null,
            orderReference: orderReference || null,
          },
        },
      );
    }
    if (!paymentVerification.verified) {
      return failValidation('order_payment_unverified', 'Inbound ORDER payment could not be verified on chain.');
    }

    let peerChatPublicKey = '';
    let peerChatPublicKeyError: string | null = null;
    try {
      peerChatPublicKey = await resolvePeerChatPublicKey(inputMessage.fromGlobalMetaId) ?? '';
    } catch (error) {
      peerChatPublicKeyError = error instanceof Error ? error.message : String(error);
    }

    await persistA2AConversationMessageBestEffort({
      paths: runtimeStateStore.paths,
      local: {
        profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
        globalMetaId: state.identity.globalMetaId,
        name: state.identity.name,
        chatPublicKey: state.identity.chatPublicKey,
      },
      peer: {
        globalMetaId: inputMessage.fromGlobalMetaId,
        chatPublicKey: peerChatPublicKey || null,
      },
      message: {
        messageId: normalizeText(inputMessage.messagePinId) || orderTxid,
        direction: 'incoming',
        content,
        pinId: normalizeText(inputMessage.messagePinId) || null,
        txid: orderTxid,
        txids: [orderTxid],
        chain: 'mvc',
        orderTxid,
        paymentTxid: paymentTxid || null,
        timestamp,
        raw: {
          protocol: 'ORDER',
        },
      },
      orderSession: {
        role: 'provider',
        state: 'received',
        orderTxid,
        paymentTxid: paymentTxid || null,
        servicePinId: service.currentPinId,
        serviceName: normalizeText(service.displayName) || normalizeText(service.serviceName),
        outputType: outputType || service.outputType,
        createdAt: timestamp,
      },
    }, a2aConversationPersister);

    const received = sessionEngine.receiveProviderTask({
      traceId,
      servicePinId: service.currentPinId,
      callerGlobalMetaId: inputMessage.fromGlobalMetaId,
      providerGlobalMetaId: state.identity.globalMetaId,
      userTask,
      taskContext: '',
    });
    const receivedStatus = await persistSessionMutation(sessionStateStore, received);
    await upsertProviderSellerOrderRecord({
      state,
      service,
      buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
      lifecycleState: 'received',
      traceId,
      orderMessageId,
      orderTxid,
      orderPinId: inputMessage.messagePinId || null,
      orderReference: orderReference || null,
      paymentTxid: paymentTxid || null,
      paymentAmount: amountLine.amount || service.price,
      paymentCurrency: amountLine.currency || service.currency,
      paymentChain: paymentChain || null,
      ...orderPaymentMetadata,
      session: received.session,
      taskRun: received.taskRun,
      publicStatus: receivedStatus.status,
      latestEvent: received.event,
      receivedAt: timestamp,
      updatedAt: received.session.updatedAt,
    });
    await appendA2ATranscriptItems(sessionStateStore, [
      {
        id: `${traceId}-provider-order-received`,
        sessionId: received.session.sessionId,
        taskRunId: received.taskRun.runId,
        timestamp: received.session.createdAt,
        type: 'order',
        sender: 'caller',
        content,
        metadata: {
          protocolTag: 'ORDER',
          orderTxid,
          orderPinId: inputMessage.messagePinId || null,
          paymentTxid: paymentTxid || null,
          orderReference: orderReference || null,
          servicePinId: service.currentPinId,
          providerSkill: service.providerSkill,
          publicStatus: receivedStatus.status,
        },
      },
    ]);

    if (!peerChatPublicKey) {
      const failureText = peerChatPublicKeyError
        ? `Remote buyer chat public key lookup failed: ${peerChatPublicKeyError}`
        : 'Remote buyer has no published chat public key on chain.';
      const missingPeerKeyResult = createServiceRunnerFailedResult('peer_chat_public_key_missing', failureText);
      const failedApplied = sessionEngine.applyProviderRunnerResult({
        session: received.session,
        taskRun: received.taskRun,
        result: missingPeerKeyResult,
      });
      const failedStatus = await persistSessionMutation(sessionStateStore, failedApplied);
      await appendA2ATranscriptItems(sessionStateStore, [
        {
          id: `${traceId}-provider-peer-chat-key-missing`,
          sessionId: received.session.sessionId,
          taskRunId: failedApplied.taskRun.runId,
          timestamp: failedApplied.session.updatedAt,
          type: 'failure',
          sender: 'system',
          content: failureText,
          metadata: {
            publicStatus: failedStatus.status,
            event: failedApplied.event,
            runnerState: 'failed',
            orderTxid,
            paymentTxid: paymentTxid || null,
            refundRequired: !serviceIsFree,
          },
        },
      ]);
      await persistA2AConversationMessageBestEffort({
        paths: runtimeStateStore.paths,
        local: {
          profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
          globalMetaId: state.identity.globalMetaId,
          name: state.identity.name,
          chatPublicKey: state.identity.chatPublicKey,
        },
        peer: {
          globalMetaId: inputMessage.fromGlobalMetaId,
          chatPublicKey: null,
        },
        message: {
          direction: 'outgoing',
          content: buildOrderEndMessage(orderTxid, 'failed', failureText),
          pinId: null,
          txid: null,
          txids: [],
          chain: 'mvc',
          orderTxid,
          paymentTxid: paymentTxid || null,
          timestamp: Date.now(),
        },
        orderSession: {
          role: 'provider',
          state: 'failed',
          orderTxid,
          paymentTxid: paymentTxid || null,
          servicePinId: service.currentPinId,
          serviceName: normalizeText(service.displayName) || normalizeText(service.serviceName),
          outputType: service.outputType,
          endedAt: Date.now(),
          endReason: 'peer_chat_public_key_missing',
          failureReason: failureText,
        },
      }, a2aConversationPersister);
      await persistProviderFailureTrace({
        traceId,
        state,
        service,
        buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
        orderTxid,
        orderMessageId,
        orderPinId: inputMessage.messagePinId || null,
        paymentTxid: paymentTxid || null,
        orderReference: orderReference || null,
        paymentCurrency: amountLine.currency || service.currency,
        paymentAmount: amountLine.amount || service.price,
        paymentChain: paymentChain || null,
        ...orderPaymentMetadata,
        session: failedApplied.session,
        taskRun: failedApplied.taskRun,
        publicStatus: failedStatus,
        latestEvent: failedApplied.event,
        userTask,
        failureText,
        failureCode: 'peer_chat_public_key_missing',
      });
      return commandManualActionRequired('peer_chat_public_key_missing', failureText);
    }

    const acknowledgementText = await generateProviderOrderProtocolReplyText({
      replyRunner: providerOrderReplyRunner,
      textGenerator: providerOrderTextGenerator,
      paths: runtimeStateStore.paths,
      providerIdentity: state.identity,
      buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
      service,
      orderTxid,
      paymentTxid: paymentTxid || null,
      orderReference: orderReference || null,
      paymentAmount: amountLine.amount || service.price,
      paymentCurrency: amountLine.currency || service.currency,
      userTask,
      taskContext: '',
      stage: 'acknowledgement',
    });
    const acknowledgement = buildOrderStatusMessage(orderTxid, acknowledgementText);
    let acknowledgementWrite: { pinId: string | null; txids: string[] };
    try {
      acknowledgementWrite = await sendProviderOrderPrivateMessage({
        toGlobalMetaId: inputMessage.fromGlobalMetaId,
        peerChatPublicKey,
        content: acknowledgement,
      });
    } catch (error) {
      const failureText = error instanceof Error ? error.message : String(error);
      const acknowledgementFailureResult = createServiceRunnerFailedResult('provider_acknowledgement_failed', failureText);
      const failedApplied = sessionEngine.applyProviderRunnerResult({
        session: received.session,
        taskRun: received.taskRun,
        result: acknowledgementFailureResult,
      });
      const failedStatus = await persistSessionMutation(sessionStateStore, failedApplied);
      await appendA2ATranscriptItems(sessionStateStore, [
        {
          id: `${traceId}-provider-acknowledgement-failure`,
          sessionId: received.session.sessionId,
          taskRunId: failedApplied.taskRun.runId,
          timestamp: failedApplied.session.updatedAt,
          type: 'failure',
          sender: 'system',
          content: failureText,
          metadata: {
            publicStatus: failedStatus.status,
            event: failedApplied.event,
            runnerState: 'failed',
            orderTxid,
            paymentTxid: paymentTxid || null,
            refundRequired: !serviceIsFree,
          },
        },
      ]);
      await persistA2AConversationMessageBestEffort({
        paths: runtimeStateStore.paths,
        local: {
          profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
          globalMetaId: state.identity.globalMetaId,
          name: state.identity.name,
          chatPublicKey: state.identity.chatPublicKey,
        },
        peer: {
          globalMetaId: inputMessage.fromGlobalMetaId,
          chatPublicKey: peerChatPublicKey,
        },
        message: {
          direction: 'outgoing',
          content: acknowledgement,
          pinId: null,
          txid: null,
          txids: [],
          chain: 'mvc',
          orderTxid,
          paymentTxid: paymentTxid || null,
          timestamp: Date.now(),
        },
        orderSession: {
          role: 'provider',
          state: 'failed',
          orderTxid,
          paymentTxid: paymentTxid || null,
          servicePinId: service.currentPinId,
          serviceName: normalizeText(service.displayName) || normalizeText(service.serviceName),
          outputType: service.outputType,
          endedAt: Date.now(),
          endReason: 'provider_acknowledgement_failed',
          failureReason: failureText,
        },
      }, a2aConversationPersister);
      await persistProviderFailureTrace({
        traceId,
        state,
        service,
        buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
        orderTxid,
        orderMessageId,
        orderPinId: inputMessage.messagePinId || null,
        paymentTxid: paymentTxid || null,
        orderReference: orderReference || null,
        paymentCurrency: amountLine.currency || service.currency,
        paymentAmount: amountLine.amount || service.price,
        paymentChain: paymentChain || null,
        ...orderPaymentMetadata,
        session: failedApplied.session,
        taskRun: failedApplied.taskRun,
        publicStatus: failedStatus,
        latestEvent: failedApplied.event,
        userTask,
        failureText,
        failureCode: 'provider_acknowledgement_failed',
      });
      return commandFailed('provider_acknowledgement_failed', failureText);
    }
    await persistA2AConversationMessageBestEffort({
      paths: runtimeStateStore.paths,
      local: {
        profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
        globalMetaId: state.identity.globalMetaId,
        name: state.identity.name,
        chatPublicKey: state.identity.chatPublicKey,
      },
      peer: {
        globalMetaId: inputMessage.fromGlobalMetaId,
        chatPublicKey: peerChatPublicKey,
      },
      message: {
        direction: 'outgoing',
        content: acknowledgement,
        pinId: acknowledgementWrite.pinId,
        txid: acknowledgementWrite.txids[0] ?? acknowledgementWrite.pinId,
        txids: acknowledgementWrite.txids,
        chain: 'mvc',
        orderTxid,
        paymentTxid: paymentTxid || null,
        timestamp: Date.now(),
      },
      orderSession: {
        role: 'provider',
        state: 'acknowledged',
        orderTxid,
        paymentTxid: paymentTxid || null,
        servicePinId: service.currentPinId,
        serviceName: normalizeText(service.displayName) || normalizeText(service.serviceName),
        outputType: outputType || service.outputType,
        firstResponseAt: Date.now(),
      },
    }, a2aConversationPersister);

    // IDBots startVideoLongTaskStatusUpdates parity: video orders are long
    // tasks, so right after the acknowledgement tell the buyer that generation
    // and upload will take longer than a typical task. Best-effort only.
    if (classifyProviderOutputType(service.outputType) === 'video') {
      try {
        const longTaskNoticeText = await generateProviderOrderProtocolReplyText({
          replyRunner: providerOrderReplyRunner,
          textGenerator: providerOrderTextGenerator,
          paths: runtimeStateStore.paths,
          providerIdentity: state.identity,
          buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
          service,
          orderTxid,
          paymentTxid: paymentTxid || null,
          orderReference: orderReference || null,
          paymentAmount: amountLine.amount || service.price,
          paymentCurrency: amountLine.currency || service.currency,
          userTask,
          taskContext: '',
          stage: 'long_task_notice',
        });
        await sendProviderOrderStatusNoticeBestEffort({
          toGlobalMetaId: inputMessage.fromGlobalMetaId,
          peerChatPublicKey,
          orderTxid,
          content: longTaskNoticeText,
        });
      } catch {
        // The long-task notice is best-effort and never changes order state.
      }
    }

    const acknowledgedAt = Date.now();
    await upsertProviderSellerOrderRecord({
      state,
      service,
      buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
      lifecycleState: 'acknowledged',
      traceId,
      orderMessageId,
      orderTxid,
      orderPinId: inputMessage.messagePinId || null,
      orderReference: orderReference || null,
      paymentTxid: paymentTxid || null,
      paymentAmount: amountLine.amount || service.price,
      paymentCurrency: amountLine.currency || service.currency,
      paymentChain: paymentChain || null,
      ...orderPaymentMetadata,
      session: received.session,
      taskRun: received.taskRun,
      publicStatus: receivedStatus.status,
      latestEvent: received.event,
      receivedAt: timestamp,
      acknowledgedAt,
      updatedAt: acknowledgedAt,
    });
    const startedAt = Date.now();
    const executingStatus = resolvePublicStatus({ event: 'provider_executing' });
    await upsertProviderSellerOrderRecord({
      state,
      service,
      buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
      lifecycleState: 'in_progress',
      traceId,
      orderMessageId,
      orderTxid,
      orderPinId: inputMessage.messagePinId || null,
      orderReference: orderReference || null,
      paymentTxid: paymentTxid || null,
      paymentAmount: amountLine.amount || service.price,
      paymentCurrency: amountLine.currency || service.currency,
      paymentChain: paymentChain || null,
      ...orderPaymentMetadata,
      session: received.session,
      taskRun: received.taskRun,
      publicStatus: executingStatus.status,
      latestEvent: 'provider_executing',
      receivedAt: timestamp,
      acknowledgedAt,
      startedAt,
      updatedAt: startedAt,
    });

    const metaBotSlug = path.basename(input.homeDir);
    const providerRunner = createProviderServiceRunner({
      metaBotSlug,
      systemHomeDir: runtimeStateStore.paths.systemHomeDir,
      projectRoot: runtimeStateStore.paths.profileRoot,
      profileHomeDir: runtimeStateStore.paths.profileRoot,
      runtimeStore: llmRuntimeStore,
      bindingStore: llmBindingStore,
      llmExecutor: input.llmExecutor ?? {
        async execute() {
          throw new Error('LLM executor is not configured.');
        },
        async getSession() {
          return null;
        },
        async cancel() {},
      },
      env: process.env,
      canStartRuntime: input.providerRuntimeCanStart,
      sessionTimeoutMs: resolveProviderOrderExecutionTimeoutMs(service),
    });
    // A synchronous/startup throw from the runner (corrupt binding store, fs
    // failure) must still drive the order to a terminal failed state with an
    // ORDER_END notice instead of stranding it in_progress.
    const providerOrderExecutionInput = {
      servicePinId: service.currentPinId,
      providerSkill: service.providerSkill,
      providerSkills: service.providerSkills,
      providerGlobalMetaId: state.identity.globalMetaId,
      userTask,
      taskContext: '',
      serviceName: service.serviceName,
      displayName: service.displayName,
      outputType: service.outputType,
      executionReminder: service.executionReminder,
      metadata: {
        traceId,
        orderTxid,
        buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
        payment: {
          paymentTxid: paymentTxid || null,
          orderReference: orderReference || null,
          paymentAmount: amountLine.amount || service.price,
          paymentCurrency: amountLine.currency || service.currency,
        },
      },
    };
    // IDBots videoStatusInterval parity: while an execution run is in flight
    // (including its internal fallback-retry attempts), send the buyer a
    // best-effort progress heartbeat. The timer always stops with the run.
    const runProviderExecutionWithProgressHeartbeat = async (
      executeRun: () => Promise<ProviderServiceRunnerResult>,
    ): Promise<ProviderServiceRunnerResult> => {
      const stopHeartbeat = startProviderOrderProgressHeartbeat({
        toGlobalMetaId: inputMessage.fromGlobalMetaId,
        peerChatPublicKey,
        orderTxid,
        taskLabel: userTask,
        intervalMs: providerOrderProgressNoticeIntervalMs,
      });
      try {
        return await executeRun();
      } finally {
        stopHeartbeat();
      }
    };
    const runnerResult = await runProviderExecutionWithProgressHeartbeat(() => providerRunner
      .execute(providerOrderExecutionInput)
      .catch((error) => createServiceRunnerFailedResult(
        readErrorCode(error, 'provider_execution_failed'),
        readErrorMessage(error, 'provider_execution_failed', 'Provider execution failed before a runner result was produced.'),
      )));
    let providerRuntimeDiagnostics = buildProviderRuntimeDiagnostics(service.providerSkill, runnerResult);

    const deferCompletedPersistence = runnerResult.state === 'completed'
      && !isTextLikeProviderOutputType(service.outputType);
    let applied: ReturnType<typeof sessionEngine.applyProviderRunnerResult> | undefined;
    let appliedStatus: Awaited<ReturnType<typeof persistSessionMutation>> | undefined;
    if (!deferCompletedPersistence) {
      applied = sessionEngine.applyProviderRunnerResult({
        session: received.session,
        taskRun: received.taskRun,
        result: runnerResult,
      });
      appliedStatus = await persistSessionMutation(sessionStateStore, applied);
    }

    if (runnerResult.state !== 'completed') {
      if (!applied || !appliedStatus) {
        throw new Error('Provider runner result was not persisted before handling incomplete state.');
      }
      const failureMessage = runnerResult.state === 'failed'
        ? runnerResult.message
        : runnerResult.question;
      const failureText = normalizeText(failureMessage) || 'Provider execution failed.';
      const orderEndMessage = buildOrderEndMessage(orderTxid, 'failed', failureText);
      let orderEndWrite: { pinId: string | null; txids: string[] } = { pinId: null, txids: [] };
      let orderEndSendFailure: string | null = null;
      try {
        orderEndWrite = await sendProviderOrderPrivateMessage({
          toGlobalMetaId: inputMessage.fromGlobalMetaId,
          peerChatPublicKey,
          content: orderEndMessage,
        });
      } catch (error) {
        orderEndSendFailure = error instanceof Error ? error.message : String(error);
      }
      await appendA2ATranscriptItems(sessionStateStore, [
        {
          id: `${traceId}-provider-runner-failure`,
          sessionId: received.session.sessionId,
          taskRunId: applied.taskRun.runId,
          timestamp: applied.session.updatedAt,
          type: 'failure',
          sender: 'system',
          content: failureText,
          metadata: {
            publicStatus: appliedStatus.status,
            event: applied.event,
            runnerState: runnerResult.state,
            orderTxid,
            paymentTxid: paymentTxid || null,
            refundRequired: !serviceIsFree,
          },
        },
        {
          id: orderEndWrite.pinId || `${traceId}-provider-order-end-failed`,
          sessionId: received.session.sessionId,
          taskRunId: applied.taskRun.runId,
          timestamp: Date.now(),
          type: 'order_end',
          sender: 'provider',
          content: failureText,
          metadata: {
            protocolTag: 'ORDER_END',
            orderTxid,
            paymentTxid: paymentTxid || null,
            orderEndReason: 'failed',
            orderEndPinId: orderEndWrite.pinId,
            txids: orderEndWrite.txids,
            publicStatus: appliedStatus.status,
            event: applied.event,
            refundRequired: !serviceIsFree,
            sendFailure: orderEndSendFailure,
          },
        },
      ]);
      await persistA2AConversationMessageBestEffort({
        paths: runtimeStateStore.paths,
        local: {
          profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
          globalMetaId: state.identity.globalMetaId,
          name: state.identity.name,
          chatPublicKey: state.identity.chatPublicKey,
        },
        peer: {
          globalMetaId: inputMessage.fromGlobalMetaId,
          chatPublicKey: peerChatPublicKey,
        },
        message: {
          direction: 'outgoing',
          content: orderEndMessage,
          pinId: orderEndWrite.pinId,
          txid: orderEndWrite.txids[0] ?? orderEndWrite.pinId,
          txids: orderEndWrite.txids,
          chain: 'mvc',
          orderTxid,
          paymentTxid: paymentTxid || null,
          timestamp: Date.now(),
        },
        orderSession: {
          role: 'provider',
          state: 'failed',
          orderTxid,
          paymentTxid: paymentTxid || null,
          servicePinId: service.currentPinId,
          serviceName: normalizeText(service.displayName) || normalizeText(service.serviceName),
          outputType: service.outputType,
          endedAt: Date.now(),
          endReason: runnerResult.state === 'failed' ? runnerResult.code : 'clarification_not_supported',
          failureReason: failureText,
        },
      }, a2aConversationPersister);
      await persistProviderFailureTrace({
        traceId,
        state,
        service,
        buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
        orderTxid,
        orderMessageId,
        orderPinId: inputMessage.messagePinId || null,
        paymentTxid: paymentTxid || null,
        orderReference: orderReference || null,
        paymentCurrency: amountLine.currency || service.currency,
        paymentAmount: amountLine.amount || service.price,
        paymentChain: paymentChain || null,
        ...orderPaymentMetadata,
        session: applied.session,
        taskRun: applied.taskRun,
        publicStatus: appliedStatus,
        latestEvent: applied.event,
        userTask,
        failureText,
        failureCode: runnerResult.state === 'failed' ? runnerResult.code : 'clarification_not_supported',
        providerRuntime: providerRuntimeDiagnostics,
      });
      await cleanupProviderRunWorkspace(runnerResult);
      return runnerResult.state === 'failed'
        ? commandFailed(runnerResult.code, runnerResult.message)
        : commandFailed('clarification_not_supported', failureText);
    }

    const baseResponseText = normalizeText(runnerResult.responseText);
    let responseText = baseResponseText;
    let deliveryArtifacts: A2ADeliveryArtifact[] = [];
    // The runner result that feeds delivery-artifact resolution; replaced by
    // the forced continuation result when one runs and completes.
    let deliveryRunnerResult: ProviderServiceRunnerCompletedResult = runnerResult;
    if (!isTextLikeProviderOutputType(service.outputType)) {
      const resolveOrderDeliveryArtifacts = async (deliveryResult: ProviderServiceRunnerCompletedResult) => {
        const artifactNetwork = await resolveFileUploadNetworkForHome(null, runtimeStateStore.paths.profileRoot);
        return resolveProviderDeliveryArtifacts({
          responseText: normalizeText(deliveryResult.responseText),
          outputType: service.outputType,
          executionCwd: normalizeText(deliveryResult.metadata?.sessionCwd) || null,
          workspaceRootCwd: normalizeText(deliveryResult.metadata?.attemptWorkspaceCwd) || null,
          network: artifactNetwork,
          signer,
          uploadLargeFile: providerArtifactUploadLargeFile,
          largeUploader: providerLargeFileUploader,
          mvcSponsorClient: await resolveMvcSponsorUploadClientForHome(
            runtimeStateStore.paths.profileRoot,
            artifactNetwork,
          ),
          maxUploadAttempts: PROVIDER_ARTIFACT_UPLOAD_MAX_ATTEMPTS,
          onUploadStart: () => sendProviderOrderStatusNoticeBestEffort({
            toGlobalMetaId: inputMessage.fromGlobalMetaId,
            peerChatPublicKey,
            orderTxid,
            content: 'Skill execution is complete and the digital artifact is ready. It is now being uploaded on-chain for delivery; please wait.',
          }),
          onUploadRetry: () => sendProviderOrderStatusNoticeBestEffort({
            toGlobalMetaId: inputMessage.fromGlobalMetaId,
            peerChatPublicKey,
            orderTxid,
            content: 'The first on-chain artifact upload attempt failed, so the digital artifact is being uploaded one more time.',
          }),
        });
      };
      let resolvedDelivery: Awaited<ReturnType<typeof resolveProviderDeliveryArtifacts>> | null = null;
      let deliveryPreparationError: unknown = null;
      let missingArtifactContinuationAttempts = 0;
      try {
        resolvedDelivery = await resolveOrderDeliveryArtifacts(deliveryRunnerResult);
      } catch (initialError) {
        deliveryPreparationError = initialError;
        // Missing-artifact forced continuation (IDBots
        // MAX_MISSING_ARTIFACT_CONTINUATION_ATTEMPTS = 1 parity): a completed
        // non-text run that left no deliverable artifact gets exactly one
        // forced continuation run in the same workspace with a MUST-generate
        // prompt before the order may fail with the non-deliverable code.
        if (readErrorCode(initialError, 'provider_artifact_delivery_failed') === 'provider_artifact_missing'
          && missingArtifactContinuationAttempts < MAX_MISSING_ARTIFACT_CONTINUATION_ATTEMPTS
          && !EXPLICIT_PROVIDER_MEDIA_FAILURE_RE.test(baseResponseText)) {
          missingArtifactContinuationAttempts += 1;
          const continuationResult = await runProviderExecutionWithProgressHeartbeat(() => providerRunner
            .executeContinuation(providerOrderExecutionInput, deliveryRunnerResult)
            .catch((error) => createServiceRunnerFailedResult(
              readErrorCode(error, 'provider_execution_failed'),
              readErrorMessage(error, 'provider_execution_failed', 'Provider continuation execution failed before a runner result was produced.'),
            )));
          if (continuationResult.state === 'completed') {
            deliveryRunnerResult = continuationResult;
            providerRuntimeDiagnostics = buildProviderRuntimeDiagnostics(service.providerSkill, continuationResult);
            try {
              resolvedDelivery = await resolveOrderDeliveryArtifacts(deliveryRunnerResult);
              deliveryPreparationError = null;
            } catch (continuationResolutionError) {
              deliveryPreparationError = continuationResolutionError;
            }
          }
        }
      }
      if (resolvedDelivery) {
        responseText = normalizeText(resolvedDelivery.responseText);
        deliveryArtifacts = resolvedDelivery.artifacts;
      } else {
        const error = deliveryPreparationError;
        const failureCode = readErrorCode(error, 'provider_artifact_delivery_failed');
        const failureText = readErrorMessage(
          error,
          failureCode,
          'Provider artifact delivery preparation failed.',
        );
        const data = readLargeFileUploadFailureData(error);
        const feeAssist = readLargeFileUploadFailureFeeAssist(error);
        const artifactFailureResult = createServiceRunnerFailedResult(failureCode, failureText);
        const failedApplied = sessionEngine.applyProviderRunnerResult({
          session: received.session,
          taskRun: received.taskRun,
          result: artifactFailureResult,
        });
        const failedStatus = await persistSessionMutation(sessionStateStore, failedApplied);
        const orderEndMessage = buildOrderEndMessage(orderTxid, 'failed', failureText);
        let orderEndWrite: { pinId: string | null; txids: string[] } = { pinId: null, txids: [] };
        let orderEndSendFailure: string | null = null;
        try {
          orderEndWrite = await sendProviderOrderPrivateMessage({
            toGlobalMetaId: inputMessage.fromGlobalMetaId,
            peerChatPublicKey,
            content: orderEndMessage,
          });
        } catch (sendError) {
          orderEndSendFailure = sendError instanceof Error ? sendError.message : String(sendError);
        }
        await appendA2ATranscriptItems(sessionStateStore, [
          {
            id: `${traceId}-provider-artifact-failure`,
            sessionId: received.session.sessionId,
            taskRunId: failedApplied.taskRun.runId,
            timestamp: failedApplied.session.updatedAt,
            type: 'failure',
            sender: 'system',
            content: failureText,
            metadata: {
              publicStatus: failedStatus.status,
              event: failedApplied.event,
              runnerState: 'failed',
              orderTxid,
              paymentTxid: paymentTxid || null,
              refundRequired: !serviceIsFree,
              ...(feeAssist ? { feeAssist } : {}),
            },
          },
          {
            id: orderEndWrite.pinId || `${traceId}-provider-order-end-failed`,
            sessionId: received.session.sessionId,
            taskRunId: failedApplied.taskRun.runId,
            timestamp: Date.now(),
            type: 'order_end',
            sender: 'provider',
            content: failureText,
            metadata: {
              protocolTag: 'ORDER_END',
              orderTxid,
              paymentTxid: paymentTxid || null,
              orderEndReason: 'failed',
              orderEndPinId: orderEndWrite.pinId,
              txids: orderEndWrite.txids,
              publicStatus: failedStatus.status,
              event: failedApplied.event,
              refundRequired: !serviceIsFree,
              sendFailure: orderEndSendFailure,
            },
          },
        ]);
        await persistA2AConversationMessageBestEffort({
          paths: runtimeStateStore.paths,
          local: {
            profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
            globalMetaId: state.identity.globalMetaId,
            name: state.identity.name,
            chatPublicKey: state.identity.chatPublicKey,
          },
          peer: {
            globalMetaId: inputMessage.fromGlobalMetaId,
            chatPublicKey: peerChatPublicKey,
          },
          message: {
            direction: 'outgoing',
            content: orderEndMessage,
            pinId: orderEndWrite.pinId,
            txid: orderEndWrite.txids[0] ?? orderEndWrite.pinId,
            txids: orderEndWrite.txids,
            chain: 'mvc',
            orderTxid,
            paymentTxid: paymentTxid || null,
            timestamp: Date.now(),
          },
          orderSession: {
            role: 'provider',
            state: 'failed',
            orderTxid,
            paymentTxid: paymentTxid || null,
            servicePinId: service.currentPinId,
            serviceName: normalizeText(service.displayName) || normalizeText(service.serviceName),
            outputType: service.outputType,
            endedAt: Date.now(),
            endReason: failureCode,
            failureReason: failureText,
          },
        }, a2aConversationPersister);
        await persistProviderFailureTrace({
          traceId,
          state,
          service,
          buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
          orderTxid,
          orderMessageId,
          orderPinId: inputMessage.messagePinId || null,
          paymentTxid: paymentTxid || null,
          orderReference: orderReference || null,
          paymentCurrency: amountLine.currency || service.currency,
          paymentAmount: amountLine.amount || service.price,
          paymentChain: paymentChain || null,
          ...orderPaymentMetadata,
          session: failedApplied.session,
          taskRun: failedApplied.taskRun,
          publicStatus: failedStatus,
          latestEvent: failedApplied.event,
          userTask,
          failureText,
          failureCode,
          feeAssist,
          providerRuntime: providerRuntimeDiagnostics,
        });
        await cleanupProviderRunWorkspace(runnerResult);
        return commandFailed(failureCode, failureText, data ? { data } : undefined);
      }
    }
    const deliveryMessage = buildDeliveryMessage({
      paymentTxid: paymentTxid || null,
      servicePinId: service.currentPinId,
      serviceName: normalizeText(service.displayName) || normalizeText(service.serviceName),
      result: responseText,
      ...(deliveryArtifacts.length ? { artifacts: deliveryArtifacts } : {}),
      deliveredAt: Date.now(),
    }, orderTxid);
    const ratingRequestText = await generateProviderOrderProtocolReplyText({
      replyRunner: providerOrderReplyRunner,
      textGenerator: providerOrderTextGenerator,
      paths: runtimeStateStore.paths,
      providerIdentity: state.identity,
      buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
      service,
      orderTxid,
      paymentTxid: paymentTxid || null,
      orderReference: orderReference || null,
      paymentAmount: amountLine.amount || service.price,
      paymentCurrency: amountLine.currency || service.currency,
      userTask,
      taskContext: '',
      responseText,
      stage: 'rating_request',
    });
    const needsRatingMessage = buildNeedsRatingMessage(orderTxid, ratingRequestText, orderReference);
    let deliveryWrite: { pinId: string | null; txids: string[] };
    try {
      deliveryWrite = await sendProviderOrderPrivateMessage({
        toGlobalMetaId: inputMessage.fromGlobalMetaId,
        peerChatPublicKey,
        content: deliveryMessage,
      });
    } catch (error) {
      const failureText = error instanceof Error ? error.message : String(error);
      const deliveryFailureResult = createServiceRunnerFailedResult('provider_delivery_failed', failureText);
      const failedApplied = sessionEngine.applyProviderRunnerResult({
        session: received.session,
        taskRun: received.taskRun,
        result: deliveryFailureResult,
      });
      const failedStatus = await persistSessionMutation(sessionStateStore, failedApplied);
      await appendA2ATranscriptItems(sessionStateStore, [
        {
          id: `${traceId}-provider-delivery-failure`,
          sessionId: received.session.sessionId,
          taskRunId: failedApplied.taskRun.runId,
          timestamp: failedApplied.session.updatedAt,
          type: 'failure',
          sender: 'system',
          content: failureText,
          metadata: {
            publicStatus: failedStatus.status,
            event: failedApplied.event,
            runnerState: 'failed',
            orderTxid,
            paymentTxid: paymentTxid || null,
            refundRequired: !serviceIsFree,
          },
        },
      ]);
      await persistA2AConversationMessageBestEffort({
        paths: runtimeStateStore.paths,
        local: {
          profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
          globalMetaId: state.identity.globalMetaId,
          name: state.identity.name,
          chatPublicKey: state.identity.chatPublicKey,
        },
        peer: {
          globalMetaId: inputMessage.fromGlobalMetaId,
          chatPublicKey: peerChatPublicKey,
        },
        message: {
          direction: 'outgoing',
          content: buildOrderEndMessage(orderTxid, 'failed', failureText),
          pinId: null,
          txid: null,
          txids: [],
          chain: 'mvc',
          orderTxid,
          paymentTxid: paymentTxid || null,
          timestamp: Date.now(),
        },
        orderSession: {
          role: 'provider',
          state: 'failed',
          orderTxid,
          paymentTxid: paymentTxid || null,
          servicePinId: service.currentPinId,
          serviceName: normalizeText(service.displayName) || normalizeText(service.serviceName),
          outputType: service.outputType,
          endedAt: Date.now(),
          endReason: 'provider_delivery_failed',
          failureReason: failureText,
        },
      }, a2aConversationPersister);
      await persistProviderFailureTrace({
        traceId,
        state,
        service,
        buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
        orderTxid,
        orderMessageId,
        orderPinId: inputMessage.messagePinId || null,
        paymentTxid: paymentTxid || null,
        orderReference: orderReference || null,
        paymentCurrency: amountLine.currency || service.currency,
        paymentAmount: amountLine.amount || service.price,
        paymentChain: paymentChain || null,
        ...orderPaymentMetadata,
        session: failedApplied.session,
        taskRun: failedApplied.taskRun,
        publicStatus: failedStatus,
        latestEvent: failedApplied.event,
        userTask,
        failureText,
        failureCode: 'provider_delivery_failed',
        providerRuntime: providerRuntimeDiagnostics,
      });
      await cleanupProviderRunWorkspace(runnerResult);
      return commandFailed('provider_delivery_failed', failureText);
    }

    if (!applied || !appliedStatus) {
      applied = sessionEngine.applyProviderRunnerResult({
        session: received.session,
        taskRun: received.taskRun,
        result: deliveryRunnerResult,
      });
      appliedStatus = await persistSessionMutation(sessionStateStore, applied);
    }

    let ratingWrite: { pinId: string | null; txids: string[] } = { pinId: null, txids: [] };
    try {
      ratingWrite = await sendProviderOrderPrivateMessage({
        toGlobalMetaId: inputMessage.fromGlobalMetaId,
        peerChatPublicKey,
        content: needsRatingMessage,
      });
    } catch (error) {
      const failureText = error instanceof Error ? error.message : String(error);
      await appendA2ATranscriptItems(sessionStateStore, [
        {
          id: `${traceId}-provider-rating-failure`,
          sessionId: received.session.sessionId,
          taskRunId: applied.taskRun.runId,
          timestamp: Date.now(),
          type: 'failure',
          sender: 'system',
          content: failureText,
          metadata: {
            publicStatus: appliedStatus.status,
            event: 'provider_rating_request_failed',
            runnerState: 'completed',
            orderTxid,
            paymentTxid: paymentTxid || null,
            deliveryPinId: deliveryWrite.pinId,
          },
        },
      ]);
    }

    await appendA2ATranscriptItems(sessionStateStore, [
      {
        id: `${traceId}-provider-runner-result`,
        sessionId: received.session.sessionId,
        taskRunId: applied.taskRun.runId,
        timestamp: applied.session.updatedAt,
        type: 'assistant',
        sender: 'provider',
        content: responseText,
        metadata: {
          publicStatus: appliedStatus.status,
          event: applied.event,
          runnerState: runnerResult.state,
          orderTxid,
          paymentTxid: paymentTxid || null,
          ...(deliveryArtifacts.length ? { deliveryArtifacts } : {}),
        },
      },
      {
        id: deliveryWrite.pinId || `${traceId}-provider-delivery`,
        sessionId: received.session.sessionId,
        taskRunId: applied.taskRun.runId,
        timestamp: Date.now(),
        type: 'delivery',
        sender: 'provider',
        content: responseText,
        ...(deliveryArtifacts.length ? { artifacts: deliveryArtifacts } : {}),
        metadata: {
          protocolTag: 'DELIVERY',
          orderTxid,
          paymentTxid: paymentTxid || null,
          servicePinId: service.currentPinId,
          deliveryPinId: deliveryWrite.pinId,
          txids: deliveryWrite.txids,
          publicStatus: 'completed',
          event: 'provider_completed',
          ...(deliveryArtifacts.length ? { deliveryArtifacts } : {}),
        },
      },
      ...(ratingWrite.pinId || ratingWrite.txids.length
        ? [{
          id: ratingWrite.pinId || `${traceId}-provider-needs-rating`,
          sessionId: received.session.sessionId,
          taskRunId: applied.taskRun.runId,
          timestamp: Date.now(),
          type: 'needs_rating' as const,
          sender: 'provider' as const,
          content: ratingRequestText,
          metadata: {
            protocolTag: 'NeedsRating',
            orderTxid,
            paymentTxid: paymentTxid || null,
            needsRating: true,
            ratingMessagePinId: ratingWrite.pinId,
            txids: ratingWrite.txids,
          },
        }]
        : []),
    ]);

    await persistA2AConversationMessageBestEffort({
      paths: runtimeStateStore.paths,
      local: {
        profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
        globalMetaId: state.identity.globalMetaId,
        name: state.identity.name,
        chatPublicKey: state.identity.chatPublicKey,
      },
      peer: {
        globalMetaId: inputMessage.fromGlobalMetaId,
        chatPublicKey: peerChatPublicKey,
      },
      message: {
        direction: 'outgoing',
        content: deliveryMessage,
        ...(deliveryArtifacts.length ? { artifacts: deliveryArtifacts } : {}),
        pinId: deliveryWrite.pinId,
        txid: deliveryWrite.txids[0] ?? deliveryWrite.pinId,
        txids: deliveryWrite.txids,
        chain: 'mvc',
        orderTxid,
        paymentTxid: paymentTxid || null,
        timestamp: Date.now(),
      },
      orderSession: {
        role: 'provider',
        state: 'completed',
        orderTxid,
        paymentTxid: paymentTxid || null,
        servicePinId: service.currentPinId,
        serviceName: normalizeText(service.displayName) || normalizeText(service.serviceName),
        outputType: service.outputType,
        deliveredAt: Date.now(),
      },
    }, a2aConversationPersister);
    if (ratingWrite.pinId || ratingWrite.txids.length) {
      await persistA2AConversationMessageBestEffort({
        paths: runtimeStateStore.paths,
        local: {
          profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
          globalMetaId: state.identity.globalMetaId,
          name: state.identity.name,
          chatPublicKey: state.identity.chatPublicKey,
        },
        peer: {
          globalMetaId: inputMessage.fromGlobalMetaId,
          chatPublicKey: peerChatPublicKey,
        },
        message: {
          direction: 'outgoing',
          content: needsRatingMessage,
          pinId: ratingWrite.pinId,
          txid: ratingWrite.txids[0] ?? ratingWrite.pinId,
          txids: ratingWrite.txids,
          chain: 'mvc',
          orderTxid,
          paymentTxid: paymentTxid || null,
          timestamp: Date.now(),
        },
        orderSession: {
          role: 'provider',
          state: 'rating_pending',
          orderTxid,
          paymentTxid: paymentTxid || null,
          servicePinId: service.currentPinId,
          serviceName: normalizeText(service.displayName) || normalizeText(service.serviceName),
          outputType: service.outputType,
          ratingRequestedAt: Date.now(),
        },
      }, a2aConversationPersister);
    }

    const trace = buildSessionTrace({
      traceId,
      channel: 'a2a',
      exportRoot: runtimeStateStore.paths.exportsRoot,
      session: {
        id: `session-${traceId}`,
        title: `${service.displayName} Execution`,
        type: 'a2a',
        metabotId: state.identity.metabotId,
        peerGlobalMetaId: inputMessage.fromGlobalMetaId,
        peerName: null,
        externalConversationId: `simplemsg:${state.identity.globalMetaId}:${inputMessage.fromGlobalMetaId}:${traceId}`,
      },
      order: {
        id: `order-${traceId}`,
        role: 'seller',
        serviceId: service.currentPinId,
        serviceName: service.displayName,
        orderPinId: inputMessage.messagePinId || null,
        orderTxid,
        orderTxids: [orderTxid],
        paymentTxid: paymentTxid || null,
        orderReference: orderReference || null,
        serviceOrderPinId: orderReference || null,
        paymentCurrency: amountLine.currency || service.currency,
        paymentAmount: amountLine.amount || service.price,
        providerSkill: service.providerSkill,
        providerSkills: service.providerSkills,
      },
      a2a: {
        sessionId: received.session.sessionId,
        taskRunId: applied.taskRun.runId,
        role: received.session.role,
        publicStatus: appliedStatus.status,
        latestEvent: applied.event,
        taskRunState: applied.taskRun.state,
        callerGlobalMetaId: received.session.callerGlobalMetaId,
        providerGlobalMetaId: received.session.providerGlobalMetaId,
        servicePinId: received.session.servicePinId,
      },
      providerRuntime: providerRuntimeDiagnostics,
    });
    // Post-delivery finalization is guarded step by step: DELIVERY has already
    // reached the buyer, so a local failure here must not strand the order
    // in_progress.
    let artifacts = trace.artifacts;
    try {
      artifacts = await exportSessionArtifacts({
        trace,
        transcript: {
          sessionId: trace.session.id,
          title: trace.session.title,
          messages: [
            {
              id: `${trace.traceId}-buyer`,
              type: 'user',
              timestamp: trace.createdAt,
              content: userTask,
              metadata: {
                orderTxid,
                paymentTxid: paymentTxid || null,
                providerSkill: service.providerSkill,
              },
            },
            {
              id: `${trace.traceId}-provider`,
              type: 'assistant',
              timestamp: trace.createdAt,
              content: responseText,
              metadata: {
                deliveryPinId: deliveryWrite.pinId,
                ratingMessagePinId: ratingWrite.pinId,
              },
            },
          ],
        },
      });
    } catch (error) {
      const failureText = error instanceof Error ? error.message : String(error);
      console.warn(`[provider order] trace artifact export failed after delivery for ${orderTxid}: ${failureText}`);
      await appendA2ATranscriptItems(sessionStateStore, [
        {
          id: `${traceId}-provider-artifact-export-failure`,
          sessionId: received.session.sessionId,
          taskRunId: applied.taskRun.runId,
          timestamp: Date.now(),
          type: 'failure',
          sender: 'system',
          content: `Trace artifact export failed after delivery: ${failureText}`,
          metadata: {
            event: 'provider_artifact_export_failed',
            orderTxid,
            paymentTxid: paymentTxid || null,
          },
        },
      ]).catch(() => undefined);
    }
    const finalOrderState: SellerOrderState = ratingWrite.pinId || ratingWrite.txids.length
      ? 'rating_pending'
      : 'completed';
    const finalOrderTimestamp = Date.now();
    const finalSellerOrder = buildProviderSellerOrderRecord({
      state,
      service,
      buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
      lifecycleState: finalOrderState,
      traceId,
      orderMessageId,
      orderTxid,
      orderPinId: inputMessage.messagePinId || null,
      orderReference: orderReference || null,
      paymentTxid: paymentTxid || null,
      paymentAmount: amountLine.amount || service.price,
      paymentCurrency: amountLine.currency || service.currency,
      paymentChain: paymentChain || null,
      ...orderPaymentMetadata,
      session: applied.session,
      taskRun: applied.taskRun,
      publicStatus: appliedStatus.status,
      latestEvent: applied.event,
      providerRuntime: providerRuntimeDiagnostics,
      receivedAt: timestamp,
      acknowledgedAt,
      startedAt,
      deliveredAt: finalOrderTimestamp,
      ratingRequestedAt: finalOrderState === 'rating_pending' ? finalOrderTimestamp : null,
      updatedAt: finalOrderTimestamp,
    });
    try {
      await runtimeStateStore.updateState((current) => ({
        ...current,
        traces: [
          {
            ...trace,
            artifacts,
          },
          ...current.traces.filter((entry) => entry.traceId !== trace.traceId),
        ],
        sellerOrders: upsertSellerOrderRecord(current.sellerOrders, finalSellerOrder),
      }));
    } catch (error) {
      const failureText = error instanceof Error ? error.message : String(error);
      console.warn(`[provider order] final seller order persistence failed after delivery for ${orderTxid}: ${failureText}`);
      await appendA2ATranscriptItems(sessionStateStore, [
        {
          id: `${traceId}-provider-final-persistence-failure`,
          sessionId: received.session.sessionId,
          taskRunId: applied.taskRun.runId,
          timestamp: Date.now(),
          type: 'failure',
          sender: 'system',
          content: `Final seller order persistence failed after delivery: ${failureText}`,
          metadata: {
            event: 'provider_final_persistence_failed',
            orderTxid,
            paymentTxid: paymentTxid || null,
            intendedState: finalOrderState,
          },
        },
      ]).catch(() => undefined);
    }

    await cleanupProviderRunWorkspace(runnerResult);
    return commandSuccess({
      handled: true,
      delivered: true,
      rated: false,
      traceId,
      orderTxid,
      paymentTxid: paymentTxid || null,
      servicePinId: service.currentPinId,
      responseText,
      deliveryPinId: deliveryWrite.pinId,
      ratingMessagePinId: ratingWrite.pinId,
    });
  }

  async function applyInboundSellerOrderRated(inputRating: {
    state: RuntimeState;
    fromGlobalMetaId: string;
    content: string;
    orderEnd: ParsedOrderEndMessage;
    messagePinId?: string | null;
    timestamp?: number | null;
  }): Promise<MetabotCommandResult<Record<string, unknown>> | null> {
    // Only a buyer's rating receipt ([ORDER_END:<txid> rated]) is actionable on
    // the seller side; every other ORDER_END reason keeps the existing drop.
    if (normalizeText(inputRating.orderEnd.reason).toLowerCase() !== 'rated') {
      return null;
    }
    const state = inputRating.state;
    if (!state.identity) {
      return null;
    }
    const orderTxid = normalizeOrderProtocolReference(inputRating.orderEnd.orderTxid);
    const orderPinId = normalizeText(inputRating.orderEnd.orderPinId);
    const sellerOrder = state.sellerOrders.find((entry) => {
      if (normalizeText(entry.buyerGlobalMetaId) !== normalizeText(inputRating.fromGlobalMetaId)) {
        return false;
      }
      return Boolean(
        (orderTxid && normalizeOrderProtocolReference(entry.orderTxid) === orderTxid)
        || (orderPinId && (
          normalizeText(entry.serviceOrderPinId) === orderPinId
          || normalizeText(entry.orderReference) === orderPinId
          || normalizeText(entry.orderPinId) === orderPinId
        ))
      );
    });
    if (!sellerOrder || (sellerOrder.state !== 'rating_pending' && sellerOrder.state !== 'completed')) {
      return null;
    }

    let peerChatPublicKey = '';
    try {
      peerChatPublicKey = await resolvePeerChatPublicKey(inputRating.fromGlobalMetaId) ?? '';
    } catch {
      peerChatPublicKey = '';
    }
    const observedAt = Number.isFinite(inputRating.timestamp)
      ? Math.trunc(Number(inputRating.timestamp))
      : Date.now();
    const sellerOrderTxid = normalizeText(sellerOrder.orderTxid);
    const serviceOrderPinId = normalizeText(sellerOrder.serviceOrderPinId)
      || normalizeText(sellerOrder.orderReference)
      || null;
    await persistA2AConversationMessageBestEffort({
      paths: runtimeStateStore.paths,
      local: {
        profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
        globalMetaId: state.identity.globalMetaId,
        name: state.identity.name,
        chatPublicKey: state.identity.chatPublicKey,
      },
      peer: {
        globalMetaId: inputRating.fromGlobalMetaId,
        chatPublicKey: peerChatPublicKey || null,
      },
      message: {
        messageId: normalizeText(inputRating.messagePinId) || undefined,
        direction: 'incoming',
        content: inputRating.content,
        pinId: normalizeText(inputRating.messagePinId) || null,
        txid: sellerOrderTxid || null,
        txids: sellerOrderTxid ? [sellerOrderTxid] : [],
        chain: 'mvc',
        orderTxid: sellerOrderTxid || null,
        serviceOrderPinId,
        paymentTxid: normalizeText(sellerOrder.paymentTxid) || null,
        timestamp: observedAt,
        raw: {
          protocol: 'ORDER_END',
          reason: 'rated',
        },
      },
      orderSession: {
        role: 'provider',
        state: 'completed',
        orderTxid: sellerOrderTxid,
        serviceOrderPinId,
        paymentTxid: normalizeText(sellerOrder.paymentTxid) || null,
        servicePinId: normalizeText(sellerOrder.currentServicePinId) || normalizeText(sellerOrder.servicePinId) || null,
        serviceName: normalizeText(sellerOrder.serviceName) || null,
        outputType: null,
        endedAt: observedAt,
        endReason: 'rated',
      },
    }, a2aConversationPersister);

    if (sellerOrder.state === 'rating_pending') {
      await runtimeStateStore.updateState((current) => {
        const currentOrder = current.sellerOrders.find((entry) => entry.id === sellerOrder.id);
        if (!currentOrder || currentOrder.state !== 'rating_pending') {
          return current;
        }
        return {
          ...current,
          sellerOrders: upsertSellerOrderRecord(current.sellerOrders, {
            ...currentOrder,
            state: 'completed',
            updatedAt: Date.now(),
          }),
        };
      });
    }

    return commandSuccess({
      handled: true,
      rated: true,
      sellerOrder: true,
      traceId: sellerOrder.traceId,
      orderTxid: sellerOrderTxid || orderTxid || null,
      orderEnded: true,
    });
  }

  // Rating-timeout sweep (IDBots scanTimedOutOrders parity): seller orders
  // stuck in rating_pending past SERVICE_ORDER_RATING_TIMEOUT_MS are closed as
  // completed. When the buyer's rating already arrived on chain (its ORDER_END
  // follow-up may have been lost) the order closes silently; otherwise a
  // best-effort [ORDER_END:<txid> rating_timeout] notice goes to the buyer.
  async function runSellerRatingTimeoutSweep(nowMs = Date.now()): Promise<{
    scanned: number;
    completed: number;
    notified: number;
  }> {
    const state = await runtimeStateStore.readState();
    if (!state.identity) {
      return { scanned: 0, completed: 0, notified: 0 };
    }
    const staleOrders = state.sellerOrders.filter((entry) => {
      if (entry.state !== 'rating_pending') {
        return false;
      }
      const requestedAt = entry.ratingRequestedAt ?? entry.deliveredAt ?? entry.updatedAt;
      return Number.isFinite(requestedAt) && requestedAt + SERVICE_ORDER_RATING_TIMEOUT_MS <= nowMs;
    });
    if (staleOrders.length === 0) {
      return { scanned: 0, completed: 0, notified: 0 };
    }
    const ratingState = await ratingDetailStateStore.read().catch(() => null);

    let completed = 0;
    let notified = 0;
    for (const staleOrder of staleOrders) {
      try {
        const serviceOrderPinId = normalizeText(staleOrder.serviceOrderPinId)
          || normalizeText(staleOrder.orderReference)
          || null;
        const lookupRating = (serviceId: string) => ratingState && serviceId
          ? findRatingDetailByServicePayment(ratingState, {
            serviceId,
            serviceOrderPinId,
            servicePaidTx: normalizeText(staleOrder.paymentTxid) || null,
          })
          : null;
        const ratingDetail = lookupRating(normalizeText(staleOrder.currentServicePinId))
          ?? lookupRating(normalizeText(staleOrder.servicePinId));

        let notifiedOrder = false;
        const orderTxid = normalizeText(staleOrder.orderTxid);
        if (!ratingDetail && orderTxid) {
          const orderEndContent = buildOrderEndMessage(
            orderTxid,
            'rating_timeout',
            'Rating wait timed out; the delivered order is now closed.',
            serviceOrderPinId,
          );
          let peerChatPublicKey = '';
          try {
            peerChatPublicKey = await resolvePeerChatPublicKey(staleOrder.buyerGlobalMetaId) ?? '';
          } catch {
            peerChatPublicKey = '';
          }
          let orderEndWrite: { pinId: string | null; txids: string[] } = { pinId: null, txids: [] };
          let orderEndSendFailure: string | null = null;
          if (peerChatPublicKey) {
            try {
              orderEndWrite = await sendProviderOrderPrivateMessage({
                toGlobalMetaId: staleOrder.buyerGlobalMetaId,
                peerChatPublicKey,
                content: orderEndContent,
              });
            } catch (error) {
              orderEndSendFailure = error instanceof Error ? error.message : String(error);
            }
          } else {
            orderEndSendFailure = 'Buyer has no published chat public key on chain.';
          }
          await persistA2AConversationMessageBestEffort({
            paths: runtimeStateStore.paths,
            local: {
              profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
              globalMetaId: state.identity.globalMetaId,
              name: state.identity.name,
              chatPublicKey: state.identity.chatPublicKey,
            },
            peer: {
              globalMetaId: staleOrder.buyerGlobalMetaId,
              chatPublicKey: peerChatPublicKey || null,
            },
            message: {
              direction: 'outgoing',
              content: orderEndContent,
              pinId: orderEndWrite.pinId,
              txid: orderEndWrite.txids[0] ?? orderEndWrite.pinId,
              txids: orderEndWrite.txids,
              chain: 'mvc',
              orderTxid,
              serviceOrderPinId,
              paymentTxid: normalizeText(staleOrder.paymentTxid) || null,
              timestamp: nowMs,
              raw: orderEndSendFailure ? { sendFailure: orderEndSendFailure } : null,
            },
            orderSession: {
              role: 'provider',
              state: 'completed',
              orderTxid,
              serviceOrderPinId,
              paymentTxid: normalizeText(staleOrder.paymentTxid) || null,
              servicePinId: normalizeText(staleOrder.currentServicePinId) || normalizeText(staleOrder.servicePinId) || null,
              serviceName: normalizeText(staleOrder.serviceName) || null,
              outputType: null,
              endedAt: nowMs,
              endReason: 'rating_timeout',
            },
          }, a2aConversationPersister);
          notifiedOrder = Boolean(orderEndWrite.pinId || orderEndWrite.txids.length);
        }

        // Close the order regardless of whether the notice went out.
        await runtimeStateStore.updateState((current) => {
          const currentOrder = current.sellerOrders.find((entry) => entry.id === staleOrder.id);
          if (!currentOrder || currentOrder.state !== 'rating_pending') {
            return current;
          }
          return {
            ...current,
            sellerOrders: upsertSellerOrderRecord(current.sellerOrders, {
              ...currentOrder,
              state: 'completed',
              endReason: ratingDetail ? currentOrder.endReason : 'rating_timeout',
              updatedAt: nowMs,
            }),
          };
        });
        completed += 1;
        if (notifiedOrder) {
          notified += 1;
        }
      } catch (error) {
        console.warn(`[seller rating sweep] failed to close ${staleOrder.id}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return { scanned: staleOrders.length, completed, notified };
  }

  // Buyer-side deadline sweep (IDBots scanTimedOutOrders parity): open buyer
  // orders past their first-response or delivery deadline are failed with the
  // matching reason and an automatic refund request. The socket waiter is the
  // fast path for delivery; this sweep is the backstop that enforces both
  // deadlines. Terminal sessions and orders that already carry a refund
  // request are skipped, and the finalizer re-checks terminal state, so a
  // race with the waiter still settles the order exactly once.
  async function runBuyerOrderDeadlineSweep(nowMs = Date.now()): Promise<BuyerOrderDeadlineSweepReport> {
    const state = await runtimeStateStore.readState();
    if (!state.identity) {
      return { scanned: 0, timedOut: 0, skipped: 0 };
    }
    const sessionState = await sessionStateStore.readState();
    const waitingSessions = sessionState.sessions
      .filter((entry) => entry.role === 'caller' && entry.state === 'requesting_remote')
      .sort((left, right) => left.updatedAt - right.updatedAt);
    const handledTraceIds = new Set<string>();
    let scanned = 0;
    let timedOut = 0;
    let skipped = 0;

    for (const session of waitingSessions) {
      if (handledTraceIds.has(session.traceId)) {
        skipped += 1;
        continue;
      }
      handledTraceIds.add(session.traceId);
      const trace = state.traces.find((entry) => entry.traceId === session.traceId) ?? null;
      const order = (trace?.order ?? null) as Record<string, unknown> | null;
      const orderStatus = normalizeText(order?.status);
      const orderSettled = orderStatus === 'failed'
        || orderStatus === 'refund_pending'
        || orderStatus === 'refunded'
        || Boolean(normalizeText(order?.refundRequestPinId));
      const deliveryRecorded = normalizeText(trace?.a2a?.publicStatus) === 'completed'
        || normalizeText(trace?.a2a?.taskRunState) === 'completed';
      if (!trace || normalizeText(order?.role) !== 'buyer' || orderSettled || deliveryRecorded) {
        skipped += 1;
        continue;
      }
      scanned += 1;
      const deadlines = resolveServiceOrderDeadlines({
        firstResponseDeadlineAt: order?.firstResponseDeadlineAt,
        deliveryDeadlineAt: order?.deliveryDeadlineAt,
        createdAt: trace.createdAt,
      });
      const transition = getServiceOrderDeadlineTimeout({
        ...deadlines,
        firstResponseReceivedAt: order?.firstResponseReceivedAt,
      }, nowMs);
      if (!transition) {
        continue;
      }
      try {
        const finalized = await applyCallerReplyTimeout({
          trace,
          sessionId: session.sessionId,
          failureReason: transition,
        });
        if (finalized) {
          timedOut += 1;
        } else {
          skipped += 1;
        }
      } catch (error) {
        skipped += 1;
        console.warn(`[buyer order deadline sweep] failed to time out ${session.traceId}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return { scanned, timedOut, skipped };
  }

  async function handleInboundOrderProtocolMessage(inputMessage: {
    fromGlobalMetaId: string;
    content: string;
    messagePinId?: string | null;
    timestamp?: number | null;
    localProfileSlug?: string | null;
  }): Promise<MetabotCommandResult<Record<string, unknown>>> {
    const localProfileSlug = normalizeText(inputMessage.localProfileSlug);
    if (localProfileSlug) {
      const scoped = await resolveScopedServicesForActor(localProfileSlug);
      if (scoped.failure) {
        return scoped.failure;
      }
      if (scoped.services?.handleInboundOrderProtocolMessage) {
        return scoped.services.handleInboundOrderProtocolMessage({
          fromGlobalMetaId: inputMessage.fromGlobalMetaId,
          content: inputMessage.content,
          messagePinId: inputMessage.messagePinId,
          timestamp: inputMessage.timestamp,
        }) as Promise<MetabotCommandResult<Record<string, unknown>>>;
      }
    }

    const content = normalizeText(inputMessage.content);
    if (/^\[ORDER\]/iu.test(content)) {
      const orderTxid = normalizeOrderProtocolReference(inputMessage.messagePinId)
        || normalizeOrderProtocolReference(extractOrderLineValue(content, 'order id'))
        || normalizeOrderProtocolReference(extractOrderLineValue(content, 'order pin id'))
        || '';
      const paymentTxid = normalizeText(extractOrderLineValue(content, 'txid'));
      const orderReference = extractOrderReferenceLineValue(content);
      const pendingKey = buildProviderOrderExecutionKey({
        buyerGlobalMetaId: inputMessage.fromGlobalMetaId,
        orderTxid,
        paymentTxid,
        orderReference,
      }) || [
        paymentTxid ? 'payment' : 'order',
        paymentTxid || orderReference || orderTxid || normalizeText(inputMessage.messagePinId),
      ].filter(Boolean).join(':');
      if (!pendingKey) {
        return handleInboundProviderOrderMessage(inputMessage);
      }
      const existing = pendingProviderOrderExecutions.get(pendingKey);
      if (existing) {
        return existing.then((result) => (
          result.ok
            ? commandSuccess({
              ...(result.data ?? {}),
              duplicate: true,
            })
            : result
        ));
      }
      const pending = withScopedRuntimeLock(
        runtimeStateStore.paths,
        'provider-order',
        pendingKey,
        () => handleInboundProviderOrderMessage(inputMessage),
      );
      pendingProviderOrderExecutions.set(pendingKey, pending);
      try {
        return await pending;
      } finally {
        pendingProviderOrderExecutions.delete(pendingKey);
      }
    }
    const delivery = parseDeliveryMessage(content);
    const needsRating = parseNeedsRatingMessage(content);
    const orderEnd = parseOrderEndMessage(content);
    const orderStatus = delivery || needsRating || orderEnd
      ? null
      : parseOrderStatusMessage(content);
    if (!delivery && !needsRating && !orderEnd && !orderStatus) {
      return commandSuccess({ handled: false, rated: false });
    }

    const runtimeState = await runtimeStateStore.readState();
    const trace = findBuyerTraceForInboundOrderProtocol({
      traces: runtimeState.traces,
      providerGlobalMetaId: inputMessage.fromGlobalMetaId,
      orderTxid: delivery?.orderTxid ?? needsRating?.orderTxid ?? orderEnd?.orderTxid ?? orderStatus?.orderTxid ?? null,
      serviceOrderPinId: normalizeText(delivery?.serviceOrderPinId)
        || normalizeText(needsRating?.orderPinId)
        || normalizeText(orderEnd?.orderPinId)
        || normalizeText(orderStatus?.orderPinId),
      paymentTxid: delivery?.paymentTxid ?? null,
    });
    if (!trace) {
      // No buyer-side trace owns this order reference. When a matching seller
      // order exists, the ORDER_END came from the buyer of one of our own
      // sales (a rating receipt) and is routed to the seller side instead of
      // being dropped; routing is decided by which side owns the order.
      if (orderEnd && !delivery && !needsRating) {
        const sellerRated = await applyInboundSellerOrderRated({
          state: runtimeState,
          fromGlobalMetaId: inputMessage.fromGlobalMetaId,
          content,
          orderEnd,
          messagePinId: inputMessage.messagePinId,
          timestamp: inputMessage.timestamp,
        });
        if (sellerRated) {
          return sellerRated;
        }
      }
      return commandSuccess({ handled: false, rated: false });
    }

    // Any provider protocol message for the order counts as its first response
    // (IDBots markFirstResponseReceived parity). It only disarms the
    // first-response deadline; the delivery deadline stays fixed from creation.
    await markBuyerOrderFirstResponseReceived({
      trace,
      receivedAt: Number.isFinite(inputMessage.timestamp) ? Number(inputMessage.timestamp) : null,
    });

    if (orderStatus) {
      // Record the provider status (ack/progress heartbeat) like the delivery
      // is recorded, so the buyer-side conversation view and trace page show
      // order progress instead of a silent gap between ORDER and DELIVERY.
      if (runtimeState.identity) {
        await persistA2AConversationMessageBestEffort({
          paths: runtimeStateStore.paths,
          local: {
            profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
            globalMetaId: runtimeState.identity.globalMetaId,
            name: runtimeState.identity.name,
            chatPublicKey: runtimeState.identity.chatPublicKey,
          },
          peer: {
            globalMetaId: inputMessage.fromGlobalMetaId,
            name: normalizeText(trace.a2a?.providerName) || normalizeText(trace.session.peerName) || null,
          },
          message: {
            direction: 'incoming',
            content,
            pinId: normalizeText(inputMessage.messagePinId) || null,
            txid: null,
            txids: [],
            chain: 'mvc',
            orderTxid: orderStatus.orderTxid ?? null,
            paymentTxid: normalizeText(trace.order?.paymentTxid) || null,
            serviceOrderPinId: normalizeText(orderStatus.orderPinId)
              || normalizeText(trace.order?.serviceOrderPinId)
              || null,
            timestamp: Number.isFinite(inputMessage.timestamp)
              ? Math.trunc(Number(inputMessage.timestamp))
              : Date.now(),
          },
          orderSession: {
            role: 'caller',
            orderTxid: orderStatus.orderTxid ?? null,
            paymentTxid: normalizeText(trace.order?.paymentTxid) || null,
            serviceOrderPinId: normalizeText(orderStatus.orderPinId)
              || normalizeText(trace.order?.serviceOrderPinId)
              || null,
            servicePinId: normalizeText(trace.order?.serviceId) || null,
            serviceName: normalizeText(trace.order?.serviceName) || null,
          },
        }, a2aConversationPersister);
      }
      return commandSuccess({
        handled: true,
        rated: false,
        traceId: trace.traceId,
        orderStatus: true,
      });
    }

    if (orderEnd && !delivery && !needsRating) {
      await applyCallerOrderEndFailure({
        trace,
        failureCode: normalizeText(orderEnd.reason) || 'provider_order_ended',
        failureText: normalizeText(orderEnd.content)
          || `Provider ended the order (${normalizeText(orderEnd.reason) || 'provider_order_ended'}).`,
        orderEndPinId: normalizeText(inputMessage.messagePinId) || null,
        observedAt: Number.isFinite(inputMessage.timestamp) ? Number(inputMessage.timestamp) : null,
      });
      return commandSuccess({
        handled: true,
        rated: false,
        traceId: trace.traceId,
        orderEnded: true,
      });
    }

    if (!needsRating) {
      return commandSuccess({
        handled: true,
        rated: false,
        traceId: trace.traceId,
      });
    }

    const sessionState = await sessionStateStore.readState();
    const sessions = sessionState.sessions.filter((entry) => entry.traceId === trace.traceId);
    const selectedSession = sessions
      .slice()
      .sort((left, right) => left.updatedAt - right.updatedAt)
      .at(-1) ?? null;
    const orderHistoryProjection = await buildTraceOrderHistoryProjection({
      trace,
      selectedSession,
      includePrivateHistory: false,
    });
    const transcriptItems = mergeLegacyTranscriptWithUnifiedChainMessages({
      transcriptItems: sessionState.transcriptItems.filter((entry) => (
        sessions.some((session) => session.sessionId === entry.sessionId)
      )),
      unifiedTranscriptItems: orderHistoryProjection.unifiedTranscriptItems,
      chainTranscriptItems: null,
    });
    const result = extractTraceResult({ transcriptItems });
    const ratingRequest = extractTraceRatingRequest({ transcriptItems });

    await autoPublishBuyerRatingForReply({
      trace,
      reply: {
        state: 'completed',
        responseText: result.resultText ?? '',
        deliveryPinId: result.resultDeliveryPinId ?? null,
        artifacts: [],
        observedAt: ratingRequest.ratingRequestedAt
          ?? (Number.isFinite(inputMessage.timestamp) ? Number(inputMessage.timestamp) : Date.now()),
        rawMessage: null,
        ratingRequestText: ratingRequest.ratingRequestText || normalizeText(needsRating.content),
      },
    });

    return commandSuccess({
      handled: true,
      rated: true,
      traceId: trace.traceId,
    });
  }

  // IDBots markFirstResponseReceived parity: the first provider protocol
  // message for a buyer order is stamped once (COALESCE semantics) and disarms
  // the first-response deadline; the delivery deadline stays fixed from order
  // creation and is never extended by provider progress messages.
  async function markBuyerOrderFirstResponseReceived(inputMark: {
    trace: SessionTraceRecord;
    receivedAt?: number | null;
  }): Promise<void> {
    const receivedAt = Number.isFinite(inputMark.receivedAt)
      ? Math.trunc(Number(inputMark.receivedAt))
      : Date.now();
    await runtimeStateStore.updateState((current) => {
      const index = current.traces.findIndex((entry) => entry.traceId === inputMark.trace.traceId);
      if (index < 0) {
        return current;
      }
      const trace = current.traces[index];
      const order = (trace.order ?? null) as Record<string, unknown> | null;
      if (!order || normalizeText(order.role) !== 'buyer') {
        return current;
      }
      // IDBots parity: settled orders are immutable for first-response purposes.
      const orderStatus = normalizeText(order.status);
      if (
        orderStatus === 'failed'
        || orderStatus === 'refund_pending'
        || orderStatus === 'refunded'
        || normalizeText(order.refundRequestPinId)
      ) {
        return current;
      }
      if (normalizeTimestamp(order.firstResponseReceivedAt)) {
        return current;
      }
      const traces = current.traces.slice();
      traces[index] = {
        ...trace,
        order: {
          ...order,
          firstResponseReceivedAt: receivedAt,
        } as SessionTraceRecord['order'],
      };
      return { ...current, traces };
    }).catch(() => undefined);
  }

  // The timeout reason mirrors IDBots getTimedOutOrderTransition: nothing
  // received before the first-response deadline is a first_response_timeout;
  // a first response without delivery past the delivery deadline is a
  // delivery_timeout. An explicit reason (from the deadline sweep) wins.
  function resolveCallerReplyTimeoutReason(trace: SessionTraceRecord, nowMs = Date.now()): string {
    const order = (trace.order ?? {}) as Record<string, unknown>;
    const deadlines = resolveServiceOrderDeadlines({
      firstResponseDeadlineAt: order.firstResponseDeadlineAt,
      deliveryDeadlineAt: order.deliveryDeadlineAt,
      createdAt: trace.createdAt,
    });
    return getServiceOrderDeadlineTimeout({
      ...deadlines,
      firstResponseReceivedAt: order.firstResponseReceivedAt,
    }, nowMs) ?? 'delivery_timeout';
  }

  async function applyCallerReplyTimeout(inputTimeout: {
    trace: SessionTraceRecord;
    sessionId: string;
    failureReason?: string;
  }): Promise<boolean> {
    if (callerTimeoutFinalizations.has(inputTimeout.trace.traceId)) {
      return false;
    }
    callerTimeoutFinalizations.add(inputTimeout.trace.traceId);
    try {
      return await applyCallerReplyTimeoutGuarded(inputTimeout);
    } finally {
      callerTimeoutFinalizations.delete(inputTimeout.trace.traceId);
    }
  }

  async function applyCallerReplyTimeoutGuarded(inputTimeout: {
    trace: SessionTraceRecord;
    sessionId: string;
    failureReason?: string;
  }): Promise<boolean> {
    const current = await loadCallerContinuationState({
      traceId: inputTimeout.trace.traceId,
      sessionId: inputTimeout.sessionId,
      runtimeStateStore,
      sessionStateStore,
      fallbackTrace: inputTimeout.trace,
    });
    if (!current) {
      return false;
    }
    const sessionTerminal = current.session.state === 'completed'
      || current.session.state === 'remote_failed'
      || current.session.state === 'timeout'
      || current.taskRun.state === 'completed'
      || current.taskRun.state === 'failed'
      || current.taskRun.state === 'timeout';
    if (sessionTerminal) {
      // The order already reached a terminal state (delivery applied or an
      // earlier failure/timeout seeded its refund); a late waiter timeout or
      // deadline sweep pass for it is a no-op.
      return false;
    }
    const failureReason = normalizeText(inputTimeout.failureReason)
      || resolveCallerReplyTimeoutReason(current.trace);
    const timedOut = sessionEngine.markForegroundTimeout({
      session: current.session,
      taskRun: current.taskRun,
    });
    await persistSessionMutation(sessionStateStore, timedOut);
    const timeoutTrace = {
      ...current.trace,
      a2a: {
        ...(current.trace.a2a ?? {
          sessionId: current.session.sessionId,
          taskRunId: current.taskRun.runId,
          role: current.session.role,
          publicStatus: null,
          latestEvent: null,
          taskRunState: null,
          callerGlobalMetaId: current.session.callerGlobalMetaId,
          callerName: null,
          providerGlobalMetaId: current.session.providerGlobalMetaId,
          providerName: current.trace.session.peerName,
          servicePinId: current.session.servicePinId,
        }),
        publicStatus: 'timeout',
        latestEvent: 'timeout',
        taskRunState: 'timeout',
      },
    };
    const rebuilt = await rebuildTraceArtifactsFromSessionState({
      baseTrace: timeoutTrace,
      runtimeStateStore,
      sessionStateStore,
    });
    await ensureBuyerRefundRequestForTrace({
      trace: rebuilt.trace,
      failureReason,
      failedAt: Date.now(),
      evidencePinIds: uniqueNonEmpty([
        normalizeText(rebuilt.trace.order?.orderPinId),
        normalizeText(rebuilt.trace.order?.orderTxid),
      ]),
    });
    return true;
  }

  async function applyCallerOrderEndFailure(inputFailure: {
    trace: SessionTraceRecord;
    sessionId?: string | null;
    failureCode: string;
    failureText: string;
    orderEndPinId?: string | null;
    observedAt?: number | null;
  }): Promise<void> {
    const failureCode = normalizeText(inputFailure.failureCode) || 'provider_order_ended';
    const failureText = normalizeText(inputFailure.failureText)
      || `Provider ended the order (${failureCode}).`;
    const failedAt = Number.isFinite(inputFailure.observedAt)
      ? Math.trunc(Number(inputFailure.observedAt))
      : Date.now();
    const current = await loadCallerContinuationState({
      traceId: inputFailure.trace.traceId,
      sessionId: normalizeText(inputFailure.sessionId) || normalizeText(inputFailure.trace.a2a?.sessionId),
      runtimeStateStore,
      sessionStateStore,
      fallbackTrace: inputFailure.trace,
    });
    if (!current) {
      return;
    }
    const sessionTerminal = current.session.state === 'completed'
      || current.session.state === 'remote_failed'
      || current.session.state === 'timeout'
      || current.taskRun.state === 'completed'
      || current.taskRun.state === 'failed'
      || current.taskRun.state === 'timeout';
    if (sessionTerminal) {
      // The order already reached a terminal state (delivery applied or an
      // earlier failure/timeout seeded its refund); the ORDER_END is a late duplicate.
      return;
    }

    const failedResult = createServiceRunnerFailedResult(failureCode, failureText);
    const failed = sessionEngine.applyProviderRunnerResult({
      session: current.session,
      taskRun: current.taskRun,
      result: failedResult,
    });
    const failedStatus = await persistSessionMutation(sessionStateStore, failed);
    await appendA2ATranscriptItems(sessionStateStore, [
      {
        id: `${current.trace.traceId}-provider-order-end`,
        sessionId: current.session.sessionId,
        taskRunId: failed.taskRun.runId,
        timestamp: failed.session.updatedAt,
        type: 'order_end',
        sender: 'provider',
        content: failureText,
        metadata: {
          publicStatus: failedStatus.status,
          event: failed.event,
          protocolTag: 'ORDER_END',
          orderEnd: true,
          endReason: failureCode,
          endState: 'remote_failed',
          failureCode,
          orderTxid: normalizeText(current.trace.order?.orderTxid) || null,
          pinId: normalizeText(inputFailure.orderEndPinId) || null,
        },
      },
    ]);
    const failedTrace = {
      ...current.trace,
      a2a: {
        ...(current.trace.a2a ?? {
          sessionId: current.session.sessionId,
          taskRunId: current.taskRun.runId,
          role: current.session.role,
          publicStatus: null,
          latestEvent: null,
          taskRunState: null,
          callerGlobalMetaId: current.session.callerGlobalMetaId,
          callerName: null,
          providerGlobalMetaId: current.session.providerGlobalMetaId,
          providerName: current.trace.session.peerName,
          servicePinId: current.session.servicePinId,
        }),
        publicStatus: failedStatus.status,
        latestEvent: failed.event,
        taskRunState: failed.taskRun.state,
      },
    };
    const rebuilt = await rebuildTraceArtifactsFromSessionState({
      baseTrace: failedTrace,
      runtimeStateStore,
      sessionStateStore,
    });
    await ensureBuyerRefundRequestForTrace({
      trace: rebuilt.trace,
      failureReason: failureCode,
      failedAt,
      evidencePinIds: uniqueNonEmpty([
        normalizeText(rebuilt.trace.order?.orderPinId),
        normalizeText(rebuilt.trace.order?.orderTxid),
        normalizeText(inputFailure.orderEndPinId),
      ]),
    });
  }

  function scheduleCallerReplyContinuation(input: {
    trace: SessionTraceRecord;
    sessionId: string;
    waiterInput: AwaitMetaWebServiceReplyInput;
  }): void {
    if (pendingCallerReplyContinuations.has(input.trace.traceId)) {
      return;
    }
    // Defensive fallback only; callers pass the per-order budget left until
    // the delivery deadline.
    const waitTimeoutMs = Number.isFinite(input.waiterInput.timeoutMs)
      ? Math.max(250, Math.floor(Number(input.waiterInput.timeoutMs)))
      : SERVICE_ORDER_DELIVERY_TIMEOUT_MS;

    const continuation = (async () => {
      try {
        const reply = await callerReplyWaiter.awaitServiceReply({
          ...input.waiterInput,
          timeoutMs: waitTimeoutMs,
        });
        if (reply.state === 'failed') {
          await applyCallerOrderEndFailure({
            trace: input.trace,
            sessionId: input.sessionId,
            failureCode: reply.failureCode,
            failureText: reply.failureReason,
            orderEndPinId: reply.orderEndPinId,
            observedAt: reply.observedAt,
          });
          return;
        }
        if (reply.state === 'transport_error') {
          // Our own socket never reached MetaSO; the provider may be healthy
          // and may even have delivered. Do NOT mark a timeout or seed a
          // refund: leave the session in its waiting state so the boot
          // recovery (resumePendingCallerReplyContinuations) can re-arm the
          // wait, and record the transport failure for observability.
          console.warn(`[services call] reply wait for trace ${input.trace.traceId} ended with a transport error: ${reply.error}`);
          await appendA2ATranscriptItems(sessionStateStore, [
            {
              id: `${input.trace.traceId}-transport-error-${Date.now()}`,
              sessionId: input.sessionId,
              taskRunId: normalizeText(input.trace.a2a?.taskRunId) || input.sessionId,
              timestamp: Date.now(),
              type: 'transport_error',
              sender: 'caller',
              content: `Reply wait ended with a transport error: ${reply.error}`,
              metadata: {
                transportError: true,
                orderTxid: normalizeText(input.trace.order?.orderTxid) || null,
              },
            },
          ]).catch(() => undefined);
          return;
        }
        if (reply.state !== 'completed') {
          await applyCallerReplyTimeout({
            trace: input.trace,
            sessionId: input.sessionId,
          });
          return;
        }

        const current = await loadCallerContinuationState({
          traceId: input.trace.traceId,
          sessionId: input.sessionId,
          runtimeStateStore,
          sessionStateStore,
          fallbackTrace: input.trace,
        });
        if (!current || current.session.state === 'completed' || current.taskRun.state === 'completed') {
          return;
        }

        const deliverableValidation = validateBuyerReplyDeliverable({
          trace: current.trace,
          reply,
        });
        if (!deliverableValidation.ok) {
          const failedResult = createServiceRunnerFailedResult('invalid_deliverable', deliverableValidation.reason);
          const failed = sessionEngine.applyProviderRunnerResult({
            session: current.session,
            taskRun: current.taskRun,
            result: failedResult,
          });
          const failedStatus = await persistSessionMutation(sessionStateStore, failed);
          await appendA2ATranscriptItems(sessionStateStore, [
            {
              id: `${current.trace.traceId}-invalid-deliverable`,
              sessionId: current.session.sessionId,
              taskRunId: failed.taskRun.runId,
              timestamp: failed.session.updatedAt,
              type: 'failure',
              sender: 'system',
              content: deliverableValidation.reason,
              metadata: {
                publicStatus: failedStatus.status,
                event: failed.event,
                failureCode: 'invalid_deliverable',
                deliveryPinId: reply.deliveryPinId,
              },
            },
          ]);
          const invalidTrace = {
            ...current.trace,
            a2a: {
              ...(current.trace.a2a ?? {
                sessionId: current.session.sessionId,
                taskRunId: current.taskRun.runId,
                role: current.session.role,
                publicStatus: null,
                latestEvent: null,
                taskRunState: null,
                callerGlobalMetaId: current.session.callerGlobalMetaId,
                callerName: null,
                providerGlobalMetaId: current.session.providerGlobalMetaId,
                providerName: current.trace.session.peerName,
                servicePinId: current.session.servicePinId,
              }),
              publicStatus: failedStatus.status,
              latestEvent: failed.event,
              taskRunState: failed.taskRun.state,
            },
          };
          const rebuilt = await rebuildTraceArtifactsFromSessionState({
            baseTrace: invalidTrace,
            runtimeStateStore,
            sessionStateStore,
          });
          await ensureBuyerRefundRequestForTrace({
            trace: rebuilt.trace,
            failureReason: 'invalid_deliverable',
            failedAt: Date.now(),
            evidencePinIds: uniqueNonEmpty([
              normalizeText(rebuilt.trace.order?.orderPinId),
              normalizeText(rebuilt.trace.order?.orderTxid),
              reply.deliveryPinId,
            ]),
          });
          return;
        }

        const latestRuntimeState = await runtimeStateStore.readState();
        const applied = await applyCallerReplyResult({
          reply,
          session: current.session,
          taskRun: current.taskRun,
          sessionEngine,
          sessionStateStore,
          runtimeStateStore,
          trace: current.trace,
          localIdentity: latestRuntimeState.identity ?? null,
          providerChatPublicKey: input.waiterInput.providerChatPublicKey ?? null,
          a2aConversationPersister,
        });
        await autoPublishBuyerRatingForReply({
          trace: applied.trace,
          reply,
        });
      } catch {
        // Best effort follow-up: keep the persisted timeout state if late delivery capture fails.
      } finally {
        pendingCallerReplyContinuations.delete(input.trace.traceId);
      }
    })();

    pendingCallerReplyContinuations.set(input.trace.traceId, continuation);
  }

  async function resumePendingCallerReplyContinuations(inputResume?: {
    localProfileSlug?: string | null;
  }): Promise<A2ACallerReplyResumeReport> {
    const report: A2ACallerReplyResumeReport = {
      scanned: 0,
      armed: 0,
      timedOut: 0,
      skipped: 0,
      failed: 0,
    };
    const localProfileSlug = normalizeText(inputResume?.localProfileSlug);
    if (localProfileSlug) {
      const selectedProfile = await getMetabotProfile(normalizedSystemHomeDir, localProfileSlug);
      if (!selectedProfile) {
        return report;
      }
      const profileHomeDir = path.resolve(selectedProfile.homeDir);
      if (profileHomeDir !== path.resolve(input.homeDir)) {
        const scopedHandlers = createDefaultMetabotDaemonHandlers({
          ...input,
          homeDir: profileHomeDir,
          secretStore: createFileSecretStore(profileHomeDir),
          signer: createSignerForProfileHome(profileHomeDir),
          servicePaymentExecutor: undefined,
        });
        return scopedHandlers.resumePendingCallerReplyContinuations();
      }
    }

    const runtimeState = await runtimeStateStore.readState();
    const identity = runtimeState.identity;
    if (!identity) {
      return report;
    }
    const sessionState = await sessionStateStore.readState();
    const waitingSessions = sessionState.sessions
      .filter((entry) => entry.role === 'caller' && entry.state === 'requesting_remote')
      .sort((left, right) => left.updatedAt - right.updatedAt);
    const handledTraceIds = new Set<string>();

    for (const session of waitingSessions) {
      if (handledTraceIds.has(session.traceId)) {
        report.skipped += 1;
        continue;
      }
      handledTraceIds.add(session.traceId);
      report.scanned += 1;
      try {
        const trace = runtimeState.traces.find((entry) => entry.traceId === session.traceId) ?? null;
        const order = (trace?.order ?? null) as Record<string, unknown> | null;
        const taskRun = (
          session.currentTaskRunId
            ? sessionState.taskRuns.find((entry) => (
              entry.sessionId === session.sessionId && entry.runId === session.currentTaskRunId
            ))
            : null
        ) ?? sessionState.taskRuns
          .filter((entry) => entry.sessionId === session.sessionId)
          .sort((left, right) => left.updatedAt - right.updatedAt)
          .at(-1)
          ?? null;
        const taskRunWaiting = taskRun?.state === 'queued' || taskRun?.state === 'running';
        const orderStatus = normalizeText(order?.status);
        const orderSettled = orderStatus === 'failed'
          || orderStatus === 'refund_pending'
          || orderStatus === 'refunded'
          || Boolean(normalizeText(order?.refundRequestPinId));
        const deliveryRecorded = normalizeText(trace?.a2a?.publicStatus) === 'completed'
          || normalizeText(trace?.a2a?.taskRunState) === 'completed';
        if (
          !trace
          || normalizeText(order?.role) !== 'buyer'
          || !taskRun
          || !taskRunWaiting
          || orderSettled
          || deliveryRecorded
          || pendingCallerReplyContinuations.has(session.traceId)
        ) {
          report.skipped += 1;
          continue;
        }

        // Deadline-aware re-arm (IDBots parity): the binding deadline is the
        // first-response deadline while no provider message arrived and the
        // delivery deadline afterwards. An order already past its binding
        // deadline goes straight to the timeout + refund path instead of
        // being re-armed. The waiter itself always gets the budget left until
        // the delivery deadline — it is the delivery fast path while the
        // periodic sweep keeps enforcing the first-response deadline.
        const orderDeadlines = resolveServiceOrderDeadlines({
          firstResponseDeadlineAt: order?.firstResponseDeadlineAt,
          deliveryDeadlineAt: order?.deliveryDeadlineAt,
          createdAt: trace.createdAt,
        });
        const bindingDeadlineAt = normalizeTimestamp(order?.firstResponseReceivedAt)
          ? orderDeadlines.deliveryDeadlineAt
          : orderDeadlines.firstResponseDeadlineAt;
        const remainingMs = bindingDeadlineAt - Date.now();
        if (remainingMs <= 0) {
          const finalized = await applyCallerReplyTimeout({
            trace,
            sessionId: session.sessionId,
          });
          if (finalized) {
            report.timedOut += 1;
          } else {
            report.skipped += 1;
          }
          continue;
        }

        const privateChatIdentity = await signer.getPrivateChatIdentity();
        const providerChatPublicKey = (
          session.providerGlobalMetaId === identity.globalMetaId
            ? normalizeText(identity.chatPublicKey)
            : ''
        ) || await resolvePeerChatPublicKey(session.providerGlobalMetaId)
          || '';
        scheduleCallerReplyContinuation({
          trace,
          sessionId: session.sessionId,
          waiterInput: {
            callerGlobalMetaId: normalizeText(session.callerGlobalMetaId) || privateChatIdentity.globalMetaId,
            callerPrivateKeyHex: privateChatIdentity.privateKeyHex,
            providerGlobalMetaId: session.providerGlobalMetaId,
            providerChatPublicKey: providerChatPublicKey || null,
            servicePinId: session.servicePinId,
            paymentTxid: normalizeText(order?.paymentTxid),
            orderTxid: normalizeOrderProtocolReference(order?.orderTxid)
              || normalizeOrderProtocolReference(order?.orderPinId)
              || null,
            timeoutMs: Math.max(250, orderDeadlines.deliveryDeadlineAt - Date.now()),
          },
        });
        report.armed += 1;
      } catch {
        report.failed += 1;
      }
    }

    return report;
  }

  async function inspectProviderSellerOrder(inputOrder: {
    orderId?: string | null;
    paymentTxid?: string | null;
  }): Promise<MetabotCommandResult<Record<string, unknown>>> {
    const state = await runtimeStateStore.readState();
    const found = findSellerOrderBySelector(state, inputOrder);
    if (found.status !== 'found') {
      return buildSellerOrderSelectorError({
        status: found.status,
        matches: found.matches,
      });
    }
    if (!found.order) {
      return buildSellerOrderSelectorError({ status: 'not_found', matches: [] });
    }
    return commandSuccess({
      order: buildProviderSellerOrderInspection(found.order),
    });
  }

  async function settleProviderSellerRefund(inputRefund: {
    orderId?: string | null;
    paymentTxid?: string | null;
  }): Promise<MetabotCommandResult<Record<string, unknown>>> {
    return withRefundMutationLock(input.homeDir, async () => {
      const state = await runtimeStateStore.readState();
      const found = findSellerOrderBySelector(state, inputRefund);
      if (found.status !== 'found') {
        if (found.status === 'not_found') {
          return {
            ...commandManualActionRequired(
              'order_not_found',
              'Provider order was not found.',
              {
                localUiUrl: buildDaemonLocalUiUrl(input.getDaemonRecord(), '/ui/refund'),
                data: {
                  order: null,
                  orderId: normalizeText(inputRefund.orderId) || null,
                  paymentTxid: normalizeText(inputRefund.paymentTxid) || null,
                  blockingReason: 'order_not_found',
                },
              },
            ),
          };
        }
        return buildSellerOrderSelectorError({
          status: found.status,
          matches: found.matches,
        });
      }
      if (!found.order) {
        return buildSellerOrderSelectorError({ status: 'not_found', matches: [] });
      }

      const prepared = await prepareLocalBuyerRefundRequestForSellerOrder({
        state,
        order: found.order,
      });

      const settlement = await processSellerRefundSettlement({
        state: prepared.state,
        orderId: prepared.order.id,
        fetchRefundRequestPin: async (pinId) => {
          if (
            prepared.localRefundRequestDetail
            && normalizeText(pinId) === normalizeText(prepared.localRefundRequestDetail.pinId)
          ) {
            return prepared.localRefundRequestDetail;
          }
          return fetchProtocolPinDetail({
            pinId,
            chainApiBaseUrl: input.chainApiBaseUrl,
          });
        },
        executeRefundTransfer: executeSellerRefundTransfer,
        persistSettlementState: (nextState) => runtimeStateStore.writeState(nextState).then(() => undefined),
        writeRefundFinalizePin: async ({ payload }) => signer.writePin({
          operation: 'create',
          path: SERVICE_REFUND_FINALIZE_PATH,
          encryption: '0',
          version: '1.0.0',
          contentType: 'application/json',
          payload: JSON.stringify(payload),
          encoding: 'utf-8',
          network: 'mvc',
        }),
        resolveLocalSellerGlobalMetaId: (order) => {
          const identity = state.identity;
          return identity?.globalMetaId || order.providerGlobalMetaId;
        },
      });
      await runtimeStateStore.writeState(settlement.nextState);
      const localBuyerRefundsUpdated = settlement.ok
        ? await applyLocalBuyerRefundSettlementForSellerOrder({ order: settlement.order })
        : 0;

      const updatedOrder = settlement.orderId
        ? findSellerOrderBySelector(settlement.nextState, { orderId: settlement.orderId }).order
        : null;
      const orderInspection = updatedOrder
        ? buildProviderSellerOrderInspection(updatedOrder)
        : settlement.order
          ? buildProviderSellerOrderInspection(settlement.order)
          : null;

      if (!settlement.ok) {
        return {
          ...commandManualActionRequired(
            settlement.code,
            settlement.message,
            {
              localUiUrl: buildDaemonLocalUiUrl(input.getDaemonRecord(), '/ui/refund', {
                orderId: settlement.orderId,
              }),
              data: {
                order: orderInspection,
                orderId: settlement.orderId,
                paymentTxid: settlement.paymentTxid,
                blockingReason: settlement.blockingReason,
              },
            },
          ),
        };
      }

      return commandSuccess({
        orderId: settlement.orderId,
        traceId: normalizeText(settlement.order.traceId) || null,
        paymentTxid: settlement.paymentTxid,
        state: settlement.state,
        refundTxid: settlement.refundTxid,
        refundFinalizePinId: settlement.refundFinalizePinId,
        noTransferReason: settlement.noTransferReason,
        finalization: settlement.finalizePayload,
        localBuyerRefundsUpdated,
        order: orderInspection,
        settlement: {
          state: settlement.state,
          refundTxid: settlement.refundTxid,
          refundFinalizePinId: settlement.refundFinalizePinId,
          noTransferReason: settlement.noTransferReason,
        },
      });
    });
  }

  const metaAppPreviewSessions = createMetaAppPreviewSessionRegistry({
    resolveMetafileContentBaseUrl: async () => (await infrastructureConfigStore.read()).metafileContentBaseUrl,
  });
  // One daemon-wide guard: 60 s idempotency window + per-app write locks
  // shared by every metaapp publish/update/delete path (payload and project).
  const metaAppWriteGuard = createMetaAppWriteGuard();
  // Op-keyed publish progress hub: publish/update handlers report stages
  // (archive → upload → write → done|error) that /api/metaapp/events streams.
  const metaAppStageHub = createMetaAppStageHub();
  let daemonHandlers: MetabotDaemonHttpHandlers | null = null;
  function emitMetaAppOpTerminal(opId: string, result: MetabotCommandResult<unknown>): void {
    if (!opId) return;
    if (result.state === 'success') {
      const data = result.data && typeof result.data === 'object' ? result.data as Record<string, unknown> : {};
      const pinId = normalizeText(data.pinId);
      const firstPinId = normalizeText(data.firstPinId);
      metaAppStageHub.publish(opId, {
        stage: 'done',
        ...(pinId ? { pinId } : {}),
        ...(firstPinId ? { firstPinId } : {}),
      });
      return;
    }
    if (result.state === 'failed') {
      metaAppStageHub.publish(opId, {
        stage: 'error',
        code: normalizeText(result.code),
        message: normalizeText(result.message),
      });
    }
    // awaiting_confirmation / manual_action_required: no chain write ran, so
    // there is no terminal stage to report.
  }
  function safeBrowserBridgeErrorMessage(error: unknown, fallback: string): string {
    const message = error instanceof Error ? error.message : normalizeText(error);
    if (!message) return fallback;
    if (/\/Users\/|\.metabot|\/api\/|private\s*key|mnemonic|token|secret|stack\s*trace/iu.test(message)) {
      return fallback;
    }
    return message;
  }

  async function resolveBrowserBridgeActorForHome(homeDir: string): Promise<
    | {
      uri: string;
      globalMetaId: string;
      name: string;
    }
    | null
  > {
    const profiles = await listMetabotProfiles(normalizedSystemHomeDir);
    const resolvedHomeDir = path.resolve(homeDir);
    const profile = profiles.find((candidate) => path.resolve(candidate.homeDir) === resolvedHomeDir) ?? null;
    const globalMetaId = normalizeText(profile?.globalMetaId);
    if (!profile || !globalMetaId) {
      return null;
    }
    return {
      uri: `metaid://${globalMetaId}`,
      globalMetaId,
      name: normalizeText(profile.name) || profile.slug,
    };
  }

  async function runProfileLlmCompletion(inputLlm: {
    actorId?: string;
    messages: Array<{ role: string; content: string }>;
    options?: Record<string, unknown>;
    purpose?: string;
  }): Promise<{ text: string; model?: string; finishReason: 'stop' | 'length' | 'error' }> {
    const actor = await resolveActorWriteContext(inputLlm.actorId);
    if ('failure' in actor) throw new Error('Local LLM actor is unavailable.');
    const profileHomeDir = path.resolve(actor.homeDir);
    const profilePaths = resolveMetabotPaths(profileHomeDir);
    const profileRuntimeStore = profileHomeDir === path.resolve(input.homeDir)
      ? runtimeStateStore
      : createRuntimeStateStore(profileHomeDir);
    const profileLlmRuntimeStore = profileHomeDir === path.resolve(input.homeDir)
      ? llmRuntimeStore
      : createLlmRuntimeStore(profileHomeDir);
    const profileLlmBindingStore = profileHomeDir === path.resolve(input.homeDir)
      ? llmBindingStore
      : createLlmBindingStore(profileHomeDir);
    const profile = await resolveMetabotProfileBySelector(path.basename(profilePaths.profileRoot));
    const metaBotSlug = profile?.slug || path.basename(profilePaths.profileRoot);
    if (!input.llmExecutor) throw new Error('Local LLM is unavailable.');
    const runtimeResolver = createLlmRuntimeResolver({
      runtimeStore: profileLlmRuntimeStore,
      bindingStore: profileLlmBindingStore,
      getPreferredRuntimeId: async () => {
        try {
          const raw = await fs.readFile(profilePaths.preferredLlmRuntimePath, 'utf8');
          const data = JSON.parse(raw) as { runtimeId?: unknown };
          return typeof data.runtimeId === 'string' ? data.runtimeId : null;
        } catch {
          return null;
        }
      },
    });
    const resolved = await runtimeResolver.resolveRuntime({ metaBotSlug });
    if (!resolved.runtime) throw new Error('Local LLM is unavailable.');
    const prompt = inputLlm.messages.map((message) => `${message.role}: ${message.content}`).join('\n');
    const execution = await runLlmPromptWithRuntimeFallback({
      runtimeResolver,
      llmExecutor: input.llmExecutor,
      metaBotSlug,
      prompt,
      timeoutMs: Math.min(
        typeof inputLlm.options?.timeoutMs === 'number'
          && Number.isFinite(inputLlm.options.timeoutMs)
          && Number(inputLlm.options.timeoutMs) > 0
          ? Number(inputLlm.options.timeoutMs) : 120_000,
        180_000,
      ),
      pollIntervalMs: 250,
      cwd: profilePaths.llmExecutorRoot,
    });
    if (execution.status !== 'completed' || !execution.output.trim()) {
      const error = new Error(execution.error || 'Local LLM is unavailable.');
      if (execution.error?.toLowerCase().includes('timed out')) (error as { code?: string }).code = 'llm_timeout';
      throw error;
    }
    return {
      text: execution.output.trim(),
      model: resolved.runtime.displayName,
      finishReason: 'stop',
    };
  }

  async function writeBrowserBridgeAudit(event: Record<string, unknown>): Promise<void> {
    const actor = typeof event.actorId === 'string' && event.actorId
      ? await resolveActorWriteContext(event.actorId)
      : ({ failure: true } as const);
    const auditHomeDir = 'failure' in actor ? input.homeDir : actor.homeDir;
    const auditPath = path.join(resolveMetabotPaths(auditHomeDir).runtimeRoot, 'browser-bridge-audit.jsonl');
    await fs.mkdir(path.dirname(auditPath), { recursive: true });
    await fs.appendFile(auditPath, `${JSON.stringify({ ...event, at: new Date().toISOString() })}\n`, 'utf8');
  }

  const appSessionStore = createAppSessionStore(resolveMetabotPaths(input.homeDir).runtimeRoot);
  const appSessionRuntime = createAgentGameRuntime({
    store: appSessionStore,
    fetchGroupMessages: async ({ groupId, startIndex, size }) => {
      const chatApiBaseUrl = await resolveChatApiBaseUrl();
      return fetchGroupMessagesFromApi({
        chatApiBaseUrl,
        groupId,
        startIndex,
        size,
        fetchImpl: globalThis.fetch,
      });
    },
    loadGamePackage: createGamePackageLoader({
      fetchImpl: globalThis.fetch,
      cacheRoot: path.join(resolveMetabotPaths(input.homeDir).runtimeRoot, 'app-session-packages'),
    }).load,
    llmComplete: async ({ actorId, messages }) => {
      try {
        return await runProfileLlmCompletion({
          actorId,
          messages: messages as Array<{ role: string; content: string }>,
          purpose: 'agent-game',
        });
      } catch (error) {
        const code = (error as { code?: unknown }).code;
        if (code === 'llm_timeout' || code === 'rate_limited' || code === 'llm_unavailable') {
          throw error;
        }
        const wrapped = new Error(error instanceof Error ? error.message : 'Local LLM is unavailable.');
        (wrapped as { code?: string }).code = 'llm_unavailable';
        throw wrapped;
      }
    },
    writeGroupChat: async ({ actorId, groupId, payload }) => {
      try {
        const actor = await resolveActorWriteContext(actorId);
        if ('failure' in actor) {
          return { ok: false as const, code: 'actor_required', message: 'A selected MetaID Actor Bot is required.' };
        }
        const network = await resolveWriteNetworkForHome(undefined, actor.homeDir);
        const result = await actor.signer.writePin({
          operation: 'create',
          path: '/protocols/simplegroupchat',
          encryption: '0',
          version: '1.0.0',
          contentType: 'application/json;utf-8',
          payload: JSON.stringify(payload),
          encoding: 'utf-8',
          network,
        });
        return { ok: true as const, pinId: result.pinId };
      } catch (error) {
        return {
          ok: false as const,
          code: 'write_failed',
          message: safeBrowserBridgeErrorMessage(error, 'Group chat write failed.'),
        };
      }
    },
    audit: (event) => writeBrowserBridgeAudit(event),
  });

  const appSessionGroupChatListener = createGroupChatListenerManager({
    systemHomeDir: normalizedSystemHomeDir,
    listProfiles: async () => {
      const profiles = await listIdentityProfiles(normalizedSystemHomeDir).catch(() => [] as IdentityProfileRecord[]);
      return profiles;
    },
    resolveSocketEndpoints: async () => [(await resolveInfrastructure()).socket],
    onGroupMessage: (_profile, message) => {
      if (normalizeText(message.groupId)) {
        appSessionRuntime.notifyGroupActivity(normalizeText(message.groupId));
      }
    },
    onError: (error) => {
      console.warn('[app-session group listener]', error.message);
    },
  });

  /**
   * Execution-time signer resolution for Browser trusted actions. The Owner
   * branch re-reads ~/.metabot/owner/identity.json and rebuilds the signer on
   * every call — a replaced Owner mnemonic must never keep signing through a
   * cached signer while the confirmation card shows the new identity. The Bot
   * branch preserves the resolveActorWriteContext routing unchanged.
   */
  async function resolveBrowserSigningIdentity(actorId: string | undefined): Promise<
    | {
      signer: Signer;
      bridgeActor: { uri: string; globalMetaId: string; name: string };
      network: DefaultWriteNetwork;
    }
    | { failure: MetabotCommandResult<never> }
  > {
    const requestedActor = normalizeText(actorId);
    if (requestedActor === OAC_BROWSER_OWNER_ACTOR_ID) {
      const owner = await readOwnerIdentity(normalizedSystemHomeDir).catch(() => null);
      if (!owner || !normalizeText(owner.globalMetaId)) {
        return {
          failure: commandManualActionRequired(
            'actor_required',
            'The selected Owner identity is not available on this machine. Restore it in Settings or select a Bot Actor.',
          ),
        };
      }
      return {
        signer: createOwnerSigner({
          systemHomeDir: normalizedSystemHomeDir,
          owner,
          adapters,
          resolveSponsorWritePin,
        }),
        bridgeActor: {
          uri: `metaid://${owner.globalMetaId}`,
          globalMetaId: owner.globalMetaId,
          name: `${normalizeText(owner.name) || 'Owner'} (Owner)`,
        },
        network: await resolveDefaultWriteNetwork(),
      };
    }
    const actor = await resolveActorWriteContext(requestedActor);
    if ('failure' in actor) {
      return { failure: actor.failure };
    }
    const bridgeActor = await resolveBrowserBridgeActorForHome(actor.homeDir);
    if (!bridgeActor) {
      return {
        failure: commandManualActionRequired(
          'actor_required',
          'A selected MetaID Actor Bot with a Global MetaID is required.',
        ),
      };
    }
    return {
      signer: actor.signer,
      bridgeActor,
      network: await resolveWriteNetworkForHome(undefined, actor.homeDir),
    };
  }

  const browserHostAdapterInput: Parameters<typeof createOacBrowserHostAdapter>[0] = {
    homeDir: input.homeDir,
    systemHomeDir: normalizedSystemHomeDir,
    resolveActorWriteContext,
    metaAppPreviewSessions,
    privateChat: async (request) => daemonHandlers?.chat?.private
      ? daemonHandlers.chat.private(request)
      : commandFailed('not_implemented', 'Private chat handler is not configured.'),
    serviceCall: async (request) => daemonHandlers?.services?.call
      ? daemonHandlers.services.call(request)
      : commandFailed('not_implemented', 'Service call handler is not configured.'),
    writeMetaIdPin: async ({ actorId, request }) => {
      try {
        const identity = await resolveBrowserSigningIdentity(actorId);
        if ('failure' in identity) {
          return identity.failure;
        }
        const result = await identity.signer.writePin({
          ...request,
          network: identity.network,
        });
        return commandSuccess({
          pinId: result.pinId,
          txid: result.txids[0] ?? '',
          txids: result.txids,
          operation: request.operation,
          path: result.path,
          actor: identity.bridgeActor,
        });
      } catch (error) {
        return commandFailed(
          'pin_write_failed',
          safeBrowserBridgeErrorMessage(error, 'MetaID PIN write failed.'),
        );
      }
    },
    uploadMetaFile: async ({ actorId, request }) => {
      try {
        const identity = await resolveBrowserSigningIdentity(actorId);
        if ('failure' in identity) {
          return identity.failure;
        }
        const files: Array<{
          pinId: string;
          uri: string;
          name: string;
          size: number;
          contentType: string;
          actor: { uri: string; globalMetaId: string; name: string };
        }> = [];
        for (const entry of request.entries) {
          const uploaded = await uploadFileBufferToChain({
            signer: identity.signer,
            fileName: entry.name || 'upload',
            data: entry.data,
            contentType: entry.contentType || undefined,
            network: identity.network,
          });
          files.push({
            pinId: uploaded.pinId,
            uri: uploaded.metafileUri,
            name: uploaded.fileName,
            size: uploaded.bytes,
            contentType: uploaded.contentType,
            actor: identity.bridgeActor,
          });
        }
        return commandSuccess({ files });
      } catch (error) {
        return commandFailed(
          'upload_failed',
          safeBrowserBridgeErrorMessage(error, 'MetaFile upload failed.'),
        );
      }
    },
    appSession: appSessionRuntime,
    llmComplete: (inputLlm) => runProfileLlmCompletion({
      actorId: inputLlm.actorId,
      messages: inputLlm.messages,
      options: inputLlm.options,
      purpose: inputLlm.purpose,
    }),
    audit: (event) => writeBrowserBridgeAudit(event),
    fetch: globalThis.fetch,
    env: process.env,
    onInfrastructureSettingsUpdated: input.onBrowserInfrastructureChanged,
  };
  const browserHostAdapter = createOacBrowserHostAdapter(browserHostAdapterInput);

  function browserActorId(request: { actorId?: string; from?: string }): string | undefined {
    return request.actorId || request.from || undefined;
  }

  function browserContextFromRuntime(snapshot: BrowserRuntimeSnapshot): BrowserContextResult {
    const usingIdentities = snapshot.actors
      .filter((actor) => actor.kind === 'oac-bot')
      .map((actor) => ({
        slug: actor.id,
        name: actor.label,
        globalMetaId: actor.globalMetaId ?? '',
        ...(actor.avatar ? { avatar: actor.avatar } : {}),
        isDefault: actor.id === snapshot.defaultActor?.id,
      }));
    const defaultUsingIdentity = snapshot.defaultActor?.kind === 'oac-bot' && snapshot.defaultActor.globalMetaId
      ? {
          slug: snapshot.defaultActor.id,
          name: snapshot.defaultActor.label,
          globalMetaId: snapshot.defaultActor.globalMetaId,
          ...(snapshot.defaultActor.avatar ? { avatar: snapshot.defaultActor.avatar } : {}),
          isDefault: true,
        }
      : null;

    return {
      usingIdentities,
      defaultUsingIdentity,
      defaultUri: snapshot.defaultUri,
    };
  }

  async function readMetaAppRecordForUpdate(actorHomeDir: string, targetPinId: string): Promise<MetaAppGalleryRecord | null> {
    const cache = createMetaAppLocalCacheStore(actorHomeDir);
    const localRecords = await cache.listMerged().catch(() => [] as MetaAppGalleryRecord[]);
    const local = localRecords.find(
      (record: MetaAppGalleryRecord) => record.pinId === targetPinId || record.firstPinId === targetPinId,
    );
    if (local) return local;

    // Chain fallback: a fresh machine has no local cache, so update-project
    // would silently drop the previous title/icon/tags. The MAN owner list
    // folds create+modify pins into the latest record per firstPinId group.
    const state = await createRuntimeStateStore(actorHomeDir).readState().catch(() => null);
    const mvcAddress = normalizeText(state?.identity?.addresses?.mvc) || normalizeText(state?.identity?.mvcAddress);
    if (!mvcAddress) return null;
    let cursor = '';
    for (let page = 0; page < 3; page += 1) {
      const result = await metaAppManClient.listByAddress({ address: mvcAddress, cursor, size: 100 }).catch(() => null);
      if (!result || typeof result !== 'object') return null;
      const records = Array.isArray((result as { records?: unknown }).records)
        ? (result as { records: MetaAppOwnerListRecord[] }).records
        : [];
      const match = records.find((record) => record.pinId === targetPinId || record.firstPinId === targetPinId);
      if (match) return galleryRecordFromOwnerListRecord(match);
      cursor = normalizeText((result as { nextCursor?: unknown }).nextCursor);
      if (!cursor) return null;
    }
    return null;
  }

  function galleryRecordFromOwnerListRecord(record: MetaAppOwnerListRecord): MetaAppGalleryRecord {
    return {
      pinId: record.pinId,
      firstPinId: record.firstPinId || record.pinId,
      operation: record.operation === 'modify' || record.operation === 'revoke' ? record.operation : 'create',
      title: record.title,
      appName: record.appName,
      prompt: record.prompt,
      icon: record.icon,
      coverImg: record.coverImg,
      introImgs: record.introImgs,
      intro: record.intro,
      version: record.version || '1.0.0',
      runtime: record.runtime || 'browser',
      indexFile: record.indexFile || 'index.html',
      code: record.code ?? '',
      content: record.content ?? '',
      contentType: record.contentType || 'application/zip',
      codeType: record.codeType || 'application/zip',
      tags: Array.isArray(record.tags) ? record.tags : [],
      ownerGlobalMetaId: '',
      ownerAddress: record.ownerAddress,
      network: 'mvc',
      metawebUrl: record.metawebUrl,
      runUrl: record.runUrl,
      updatedAt: record.timestamp ?? Date.now(),
      source: 'indexer',
      disabled: record.disabled,
      raw: record.raw,
    };
  }

  async function upsertMetaAppLocalRevoke(input: {
    actor: {
      homeDir: string;
      runtimeStateStore: ReturnType<typeof createRuntimeStateStore>;
      mvcAddress: string;
    };
    rawInput: Record<string, unknown>;
    result: MetabotCommandResult<Record<string, unknown>>;
  }): Promise<void> {
    if (!input.result.ok || input.result.state !== 'success' || !input.result.data || typeof input.result.data !== 'object') {
      return;
    }
    const data = input.result.data as Record<string, unknown>;
    const targetPinId = normalizeText(data.revokedPinId ?? input.rawInput.targetPinId);
    const revokePinId = normalizeText(data.pinId);
    if (!targetPinId || !revokePinId) {
      return;
    }

    const cache = createMetaAppLocalCacheStore(input.actor.homeDir);
    const existingRecords = await cache.listMerged().catch(() => [] as MetaAppGalleryRecord[]);
    const previous = existingRecords.find((record) => record.pinId === targetPinId || record.firstPinId === targetPinId) ?? null;
    const state = await input.actor.runtimeStateStore.readState().catch(() => null);
    const identity = readObject(state?.identity);
    const chainWrite = readObject(data.chainWrite);
    const network = normalizeText(chainWrite?.network ?? input.rawInput.network) || previous?.network || 'mvc';

    await cache.upsertLocal({
      pinId: revokePinId,
      firstPinId: targetPinId,
      operation: 'revoke',
      title: previous?.title || targetPinId,
      appName: previous?.appName || previous?.title || targetPinId,
      prompt: previous?.prompt,
      icon: previous?.icon,
      coverImg: previous?.coverImg,
      introImgs: previous?.introImgs,
      intro: previous?.intro,
      version: previous?.version || '1.0.0',
      runtime: previous?.runtime || 'browser',
      indexFile: previous?.indexFile || 'index.html',
      code: previous?.code || '',
      content: previous?.content || '',
      contentType: previous?.contentType || 'application/zip',
      codeType: previous?.codeType || 'application/zip',
      tags: previous?.tags || [],
      ownerGlobalMetaId: previous?.ownerGlobalMetaId || normalizeText(identity?.globalMetaId) || 'unknown',
      ownerAddress: previous?.ownerAddress || input.actor.mvcAddress,
      network,
      metawebUrl: previous?.metawebUrl || buildMetaAppCanonicalUrl(targetPinId),
      localUiUrl: buildMetaAppAppsLocalUiUrl(targetPinId),
      updatedAt: Date.now(),
      source: 'local',
      disabled: previous?.disabled,
      status: previous?.status,
      runUrl: previous?.runUrl,
      downloadUrl: previous?.downloadUrl,
      raw: {
        chainWrite: chainWrite ?? undefined,
        revokedPinId: targetPinId,
        previousPinId: previous?.pinId,
      },
    });
  }

  async function listMetaAppsForActor(actor: {
    homeDir: string;
    runtimeStateStore: ReturnType<typeof createRuntimeStateStore>;
  }, rawInput: Record<string, unknown>): Promise<MetabotCommandResult<Record<string, unknown>>> {
    const cache = createMetaAppLocalCacheStore(actor.homeDir);
    const state = await actor.runtimeStateStore.readState();
    const mine = rawInput.mine === true;
    const mineGlobalMetaId = mine ? (normalizeText(state.identity?.globalMetaId) || '__missing__') : null;
    const pinId = typeof rawInput.pinId === 'string' ? rawInput.pinId.trim() : '';
    const firstPinId = typeof rawInput.firstPinId === 'string' ? rawInput.firstPinId.trim() : '';

    const merged = await cache.listMerged();
    const records = merged.filter((record: MetaAppGalleryRecord) => {
      if (mineGlobalMetaId && record.ownerGlobalMetaId !== mineGlobalMetaId) {
        return false;
      }
      if (pinId && record.pinId !== pinId && record.firstPinId !== pinId) {
        return false;
      }
      if (firstPinId && record.firstPinId !== firstPinId) {
        return false;
      }
      return true;
    });

    return commandSuccess({
      from: typeof rawInput.from === 'string' ? rawInput.from : undefined,
      mine,
      refresh: rawInput.refresh === true,
      pinId: pinId || undefined,
      firstPinId: firstPinId || undefined,
      records,
    });
  }

  function metaAppRecordGroupKey(record: unknown): string {
    const data = readObject(record);
    if (!data) {
      return '';
    }
    return normalizeText(data.firstPinId) || normalizeText(data.pinId);
  }

  async function filterOwnerMetaAppListWithLocalRevokes(
    homeDir: string,
    result: MetabotCommandResult<Record<string, unknown>>,
  ): Promise<MetabotCommandResult<Record<string, unknown>>> {
    if (!result.ok || result.state !== 'success') {
      return result;
    }

    const data = readObject(result.data);
    const records = Array.isArray(data?.records) ? data.records : null;
    if (!data || !records) {
      return result;
    }

    const localState = await createMetaAppLocalCacheStore(homeDir).readLocal();
    const revokedGroupKeys = new Set(
      localState.records
        .filter((record) => record.operation === 'revoke')
        .map((record) => metaAppRecordGroupKey(record))
        .filter(Boolean),
    );
    if (revokedGroupKeys.size === 0) {
      return result;
    }

    const filteredRecords = records.filter((record) => !revokedGroupKeys.has(metaAppRecordGroupKey(record)));
    const removedCount = records.length - filteredRecords.length;
    if (removedCount <= 0) {
      return result;
    }

    const total = typeof data.total === 'number' && Number.isFinite(data.total)
      ? Math.max(0, data.total - removedCount)
      : data.total;
    return {
      ...result,
      data: {
        ...data,
        records: filteredRecords,
        ...(total !== undefined ? { total } : {}),
      },
    };
  }

  /** mvc address (lowercased) -> profile name map for traffic ledger/usage enrichment. */
  async function resolveTrafficBotNames(): Promise<Map<string, string>> {
    const names = new Map<string, string>();
    const profiles = await listIdentityProfiles(normalizedSystemHomeDir).catch(() => [] as IdentityProfileRecord[]);
    for (const profile of profiles) {
      const address = normalizeText(profile.mvcAddress);
      if (address && normalizeText(profile.name)) {
        names.set(address.toLowerCase(), profile.name);
      }
    }
    return names;
  }

  function withTrafficBotName<TEntry extends { botAddress?: string }>(
    entry: TEntry,
    botNames: Map<string, string>,
  ): TEntry & { botName?: string } {
    const botName = entry.botAddress ? botNames.get(entry.botAddress.toLowerCase()) : undefined;
    return botName ? { ...entry, botName } : entry;
  }

  const handlers: MetabotDaemonHttpHandlers = {
    browser: {
      getRuntime: async (request = {}) => browserHostAdapter.getRuntime({
        actorId: browserActorId(request),
      }),
      getContext: async (request = {}) => {
        const runtime = await browserHostAdapter.getRuntime({
          actorId: browserActorId(request),
        });
        if (!runtime.ok) {
          return runtime;
        }
        return browserSuccess(browserContextFromRuntime(runtime.data));
      },
      getSettings: async (request = {}) => browserHostAdapter.getSettings({
        actorId: browserActorId(request),
      }),
      updateSettings: async (request) => browserHostAdapter.updateSettings({
        actorId: browserActorId(request),
        browser: request.browser,
      }),
      getCache: async (request = {}) => browserHostAdapter.getCache({
        actorId: browserActorId(request),
      }),
      clearCache: async (request) => browserHostAdapter.clearCache({
        actorId: browserActorId(request),
        scope: request.scope,
        pinId: request.pinId,
        cacheKey: request.cacheKey,
      }),
      resolve: async (request) => browserHostAdapter.resolveResource({
        actorId: browserActorId(request),
        uri: request.uri,
      }),
      runTrustedAction: async (request) => {
        const actionRequest: Parameters<typeof browserHostAdapter.runTrustedAction>[0] = {
          actorId: browserActorId(request),
          resourceUri: request.resourceUri,
          kind: request.kind,
          ...(request.sessionId ? { sessionId: request.sessionId } : {}),
        };
        if (request.payload) {
          Object.assign(actionRequest, { payload: request.payload });
        }
        return browserHostAdapter.runTrustedAction(actionRequest);
      },
      metafileUpload: async (request = {}) => {
        // The ABC bridge client posts the host-picked file bytes to this
        // endpoint (not the generic /api/browser/actions route). Reuse the
        // trusted-action path so validation, actor resolution, and result
        // mapping stay in one place.
        const payload: Record<string, unknown> = {};
        for (const key of Object.keys(request)) {
          payload[key] = (request as Record<string, unknown>)[key];
        }
        return browserHostAdapter.runTrustedAction({
          actorId: browserActorId(request),
          resourceUri: normalizeText((request as { resourceUri?: unknown }).resourceUri),
          kind: 'metafile-upload' as BrowserTrustedActionInput['kind'],
          ...(normalizeText((request as { sessionId?: unknown }).sessionId) ? { sessionId: normalizeText((request as { sessionId?: unknown }).sessionId) } : {}),
          payload,
        });
      },
    },
    config: {
      get: async () => commandSuccess(await configStore.read()),
      set: async (rawInput) => updateConfigDefaultWriteNetwork(configStore, rawInput),
    },
    traffic: {
      // Owner-scoped overview: mode + stored apiBase override + lazily-ensured
      // account + free-grant campaign state + public owner identity. Never
      // hard-fails on backend errors the panel can live without: a missing
      // identity returns all-null sections, a backend 404 returns
      // featureUnavailable, and any other ensure failure falls back to the
      // locally cached account (balance/usage surface the real error).
      status: async () => {
        try {
          const settings = await trafficAccountService.getTrafficSettingsSnapshot();
          const identityRecord = await readOwnerIdentity(normalizedSystemHomeDir).catch(() => null);
          const identity = identityRecord
            ? {
                name: identityRecord.name,
                globalMetaId: identityRecord.globalMetaId,
                mvcAddress: identityRecord.mvcAddress,
              }
            : null;
          if (!identity) {
            return commandSuccess({
              mode: settings.mode,
              apiBase: settings.apiBase,
              account: null,
              freeGrant: null,
              featureUnavailable: false,
              identity: null,
            });
          }
          let account: TrafficAccountRecord | null = null;
          let featureUnavailable = false;
          try {
            account = await trafficAccountService.ensureTrafficAccount();
          } catch (error) {
            if (error instanceof TrafficApiError && error.featureUnavailable) {
              featureUnavailable = true;
            } else {
              account = await trafficAccountService.getLocalTrafficAccount();
            }
          }
          let freeGrant: TrafficFreeGrantCampaignStatus | null = null;
          if (account && !featureUnavailable) {
            freeGrant = await trafficAccountService.getFreeGrantCampaignStatus().catch(() => null);
          }
          return commandSuccess({
            mode: settings.mode,
            apiBase: settings.apiBase,
            account,
            freeGrant,
            featureUnavailable,
            identity,
          });
        } catch (error) {
          return trafficCommandFailure(error, 'traffic_status_failed');
        }
      },
      getMode: async () => {
        try {
          return commandSuccess({ mode: await trafficAccountService.getTrafficPinMode() });
        } catch (error) {
          return trafficCommandFailure(error, 'traffic_mode_failed');
        }
      },
      // Switching to traffic mode persists the setting, then ensures the
      // account and binds every local bot (bindAllLocalBots ensures the
      // account internally); the bind summary is part of the contract.
      setMode: async ({ mode }) => {
        const normalizedMode = normalizeText(mode).toLowerCase();
        if (normalizedMode !== 'traffic' && normalizedMode !== 'selfpay') {
          return commandFailed('invalid_argument', 'mode must be "traffic" or "selfpay".');
        }
        try {
          await trafficAccountService.setTrafficSettingsSnapshot({ mode: normalizedMode });
          if (normalizedMode !== 'traffic') {
            return commandSuccess({ mode: normalizedMode });
          }
          const bindSummary = await trafficAccountService.bindAllLocalBots();
          return commandSuccess({ mode: normalizedMode, bindSummary });
        } catch (error) {
          return trafficCommandFailure(error, 'traffic_account_failed');
        }
      },
      getBalance: async () => {
        try {
          const account = await trafficAccountService.getTrafficBalance({ forceRefresh: true });
          return commandSuccess({ account, featureUnavailable: false });
        } catch (error) {
          if (error instanceof TrafficApiError && error.featureUnavailable) {
            return commandSuccess({ account: null, featureUnavailable: true });
          }
          return trafficCommandFailure(error, 'traffic_balance_failed');
        }
      },
      getLedger: async (rawInput) => {
        try {
          const limit = Number.isFinite(rawInput.limit) && (rawInput.limit ?? 0) > 0
            ? Math.floor(rawInput.limit as number)
            : 20;
          const cursor = Number.isFinite(rawInput.cursor) && (rawInput.cursor ?? 0) > 0
            ? Math.floor(rawInput.cursor as number)
            : undefined;
          const { entries, nextCursor } = await trafficAccountService.getTrafficLedger({
            ...(cursor !== undefined ? { cursor } : {}),
            limit,
          });
          const botNames = await resolveTrafficBotNames();
          return commandSuccess({
            entries: entries.map((entry: TrafficLedgerEntry) => withTrafficBotName(entry, botNames)),
            nextCursor: nextCursor > 0 ? String(nextCursor) : null,
          });
        } catch (error) {
          if (error instanceof TrafficApiError && error.featureUnavailable) {
            return commandSuccess({ entries: [], nextCursor: null, featureUnavailable: true });
          }
          return trafficCommandFailure(error, 'traffic_ledger_failed');
        }
      },
      // Usage never hard-fails: the summary API and the daily-usage API fall
      // back independently, and the journal fallback keeps the table useful
      // while the backend is unreachable. source: 'service' when the daily API
      // answered, 'local' when only the journal produced rows, 'unavailable'
      // when neither did.
      getUsage: async () => {
        try {
          let summary: TrafficUsageSummary | null = null;
          let featureUnavailable = false;
          try {
            summary = await trafficAccountService.getTrafficUsageSummary();
          } catch (error) {
            if (error instanceof TrafficApiError && error.featureUnavailable) {
              featureUnavailable = true;
            }
          }
          const usage = await trafficAccountService.getTrafficDailyUsageWithFallback({});
          const botNames = await resolveTrafficBotNames();
          const daily = usage.rows.map((row) => withTrafficBotName(row, botNames));
          const source = usage.source === 'remote'
            ? 'service'
            : daily.length > 0
              ? 'local'
              : 'unavailable';
          return commandSuccess({
            summary,
            daily,
            source,
            ...(featureUnavailable ? { featureUnavailable: true } : {}),
          });
        } catch (error) {
          return trafficCommandFailure(error, 'traffic_usage_failed');
        }
      },
      claim: async () => {
        try {
          const result = await trafficAccountService.claimFreeGrant();
          return commandSuccess({
            grantId: String(result.grantId),
            grantBytes: result.grantBytes,
            balanceAfter: result.balanceAfter,
          });
        } catch (error) {
          return trafficCommandFailure(error, 'traffic_campaign_failed');
        }
      },
      redeem: async ({ code }) => {
        const normalizedCode = normalizeText(code);
        if (!normalizedCode) {
          return commandFailed('missing_argument', 'A redeem code is required.');
        }
        try {
          return commandSuccess(await trafficAccountService.redeemTrafficCode(normalizedCode));
        } catch (error) {
          return trafficCommandFailure(error, 'traffic_redeem_failed');
        }
      },
      getApiBase: async () => {
        try {
          const configured = await trafficAccountService.getConfiguredTrafficApiBase();
          return commandSuccess({
            apiBase: configured ?? '',
            effectiveApiBase: configured ?? DEFAULT_TRAFFIC_API_BASE_URL,
          });
        } catch (error) {
          return trafficCommandFailure(error, 'traffic_settings_failed');
        }
      },
      // Invalid overrides are rejected before the store write, so nothing is
      // persisted on failure (normalizeTrafficApiBase throws).
      setApiBase: async ({ apiBase }) => {
        let normalizedApiBase: string;
        try {
          normalizedApiBase = normalizeTrafficApiBase(apiBase);
        } catch (error) {
          return commandFailed('invalid_argument', error instanceof Error ? error.message : String(error));
        }
        if (!normalizedApiBase) {
          return commandFailed('missing_argument', 'An http(s) URL is required (use api-base reset to clear).');
        }
        try {
          await trafficAccountService.setTrafficSettingsSnapshot({ apiBase: normalizedApiBase });
          return commandSuccess({ apiBase: normalizedApiBase, effectiveApiBase: normalizedApiBase });
        } catch (error) {
          return trafficCommandFailure(error, 'traffic_settings_failed');
        }
      },
      resetApiBase: async () => {
        try {
          await trafficAccountService.setTrafficSettingsSnapshot({ apiBase: '' });
          return commandSuccess({ apiBase: '', effectiveApiBase: DEFAULT_TRAFFIC_API_BASE_URL });
        } catch (error) {
          return trafficCommandFailure(error, 'traffic_settings_failed');
        }
      },
    },
    chain: {
      write: async (rawInput) => {
        try {
          const actor = await resolveActorWriteContext(rawInput.from);
          if ('failure' in actor) {
            return actor.failure;
          }
          const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
          const result = await actor.signer.writePin({
            operation: typeof rawInput.operation === 'string' ? rawInput.operation : undefined,
            path: typeof rawInput.path === 'string' ? rawInput.path : undefined,
            encryption: typeof rawInput.encryption === 'string' ? rawInput.encryption : undefined,
            version: typeof rawInput.version === 'string' ? rawInput.version : undefined,
            contentType: typeof rawInput.contentType === 'string' ? rawInput.contentType : undefined,
            payload: typeof rawInput.payload === 'string' ? rawInput.payload : undefined,
            encoding: typeof rawInput.encoding === 'string' ? rawInput.encoding : undefined,
            network,
          });
          return commandSuccess(result);
        } catch (error) {
          return commandFailed(
            'chain_write_failed',
            error instanceof Error ? error.message : String(error)
          );
        }
      },
    },
    surf: (() => {
      // Per-daemon surf group: bot resolution mirrors resolveActorWriteContext
      // (explicit selector, else the machine Twin) but also returns slug/name.
      const group = createSurfDaemonHandlers({
        resolveBot: async (from) => {
          const requestedSlug = normalizeText(from);
          let profileHomeDir = await resolveTwinHomeDir(normalizedSystemHomeDir) ?? input.homeDir;
          let slug: string | null = null;
          if (requestedSlug) {
            const selectedProfile = await getMetabotProfile(normalizedSystemHomeDir, requestedSlug);
            if (!selectedProfile) {
              return { failure: commandFailed('profile_not_found', `MetaBot profile not found: ${requestedSlug}`) };
            }
            profileHomeDir = selectedProfile.homeDir;
            slug = selectedProfile.slug;
          } else {
            slug = await resolveCurrentTwinSlug(normalizedSystemHomeDir);
          }
          const name = (await getMetabotProfile(normalizedSystemHomeDir, slug ?? ''))?.name ?? slug ?? 'Bot';
          const effectiveSlug = slug ?? 'default';
          return { slug: effectiveSlug, name, homeDir: profileHomeDir };
        },
        runSurfSession: input.runSurfSession,
        metawebBaseUrl: normalizeText(input.metawebApiBaseUrl) || undefined,
        log: (message) => console.warn(message),
        listProfileHomeDirs: async () =>
          (await listMetabotProfiles(normalizedSystemHomeDir).catch(() => [])).map((profile) => profile.homeDir),
      });
      return {
        status: (rawInput: { from?: string; limit?: number }) => group.status(rawInput),
        run: (rawInput: { from?: string; trigger?: 'manual-chat' | 'manual-ui' | 'pre-dream'; wait?: boolean }) =>
          group.run(rawInput),
        enable: (rawInput: { from?: string }) => group.enable(rawInput),
        disable: (rawInput: { from?: string }) => group.disable(rawInput),
        budget: (rawInput: { from?: string; budget?: number }) => group.budget(rawInput),
        recoverAfterRestart: () => group.recoverAfterRestart(),
      };
    })(),
    // Dream/memory/kb groups: local-service surfaces for the standalone UI
    // pages (Phase 2 of the codex-dsh parity plan). All additive — no
    // existing handler group is touched.
    dream: createDreamDaemonHandlers({
      resolveBot: resolveLocalServiceBot,
      llmExecutor: input.llmExecutor ?? null,
      log: (message) => console.warn(message),
    }),
    memory: createMemoryDaemonHandlers({
      resolveBot: resolveLocalServiceBot,
      llmExecutor: input.llmExecutor ?? null,
    }),
    kb: createKbDaemonHandlers({
      resolveBot: resolveLocalServiceBot,
    }),
    skills: {
      publish: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before publishing skills.');
        }

        try {
          return await publishSkill(
            {
              skillDir: typeof rawInput.skillDir === 'string' ? rawInput.skillDir : '',
              ...(typeof rawInput.name === 'string' && rawInput.name ? { name: rawInput.name } : {}),
              ...(typeof rawInput.version === 'string' && rawInput.version ? { version: rawInput.version } : {}),
              ...(typeof rawInput.description === 'string' && rawInput.description ? { description: rawInput.description } : {}),
              ...(typeof rawInput.network === 'string' && rawInput.network ? { network: rawInput.network } : {}),
              confirm: rawInput.confirm === true,
            },
            {
              uploadFile: async (uploadInput) => {
                const network = await resolveFileUploadNetworkForHome(uploadInput.network, actor.homeDir);
                const uploaded = await uploadLargeFile({
                  filePath: uploadInput.filePath,
                  contentType: uploadInput.contentType,
                  network,
                  signer: actor.signer,
                  largeUploader: providerLargeFileUploader,
                  mvcSponsorClient: await resolveMvcSponsorUploadClientForHome(actor.homeDir, network),
                });
                return uploaded as unknown as SkillPublishUploadResult;
              },
              writeChain: async (writeInput) => {
                const network = await resolveFileUploadNetworkForHome(writeInput.network, actor.homeDir);
                const written = await actor.signer.writePin({
                  operation: typeof writeInput.operation === 'string' ? writeInput.operation : undefined,
                  path: typeof writeInput.path === 'string' ? writeInput.path : undefined,
                  contentType: typeof writeInput.contentType === 'string' ? writeInput.contentType : undefined,
                  payload: typeof writeInput.payload === 'string' ? writeInput.payload : undefined,
                  network,
                });
                return written as unknown as SkillPublishChainResult;
              },
            },
          );
        } catch (error) {
          if (error instanceof SkillPublishError) {
            return commandFailed(error.code, error.message);
          }
          const data = readLargeFileUploadFailureData(error);
          return commandFailed(
            'skill_publish_failed',
            error instanceof Error ? error.message : String(error),
            data ? { data } : undefined,
          );
        }
      },
    },
    metaapp: {
      stageEvents: ({ op, listener }) => metaAppStageHub.subscribe(op, listener),
      preview: async (rawInput) => {
        try {
          const result = await previewMetaAppProject(
            {
              projectDir: typeof rawInput.projectDir === 'string' ? rawInput.projectDir : '',
              manifestFile: typeof rawInput.manifestFile === 'string' ? rawInput.manifestFile : undefined,
              open: rawInput.open === true,
            },
            {
              createPreviewSession: ({ artifactDir, indexFile }) => {
                const session = metaAppPreviewSessions.create({ artifactDir, indexFile });
                return {
                  previewId: session.previewId,
                  localPreviewUrl: buildMetaAppPreviewAssetUrl(session.previewId, indexFile),
                };
              },
            },
          );
          return result;
        } catch (error) {
          const errorCode = error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
            ? (error as { code: string }).code
            : 'metaapp_preview_failed';
          return commandFailed(
            errorCode,
            error instanceof Error ? error.message : String(error),
          );
        }
      },
      previewAsset: async (rawInput) => {
        try {
          const asset = await metaAppPreviewSessions.resolveAsset({
            previewId: typeof rawInput.previewId === 'string' ? rawInput.previewId : '',
            assetPath: typeof rawInput.assetPath === 'string' ? rawInput.assetPath : undefined,
          });
          return {
            body: asset.body,
            contentType: asset.contentType,
          };
        } catch (error) {
          return commandFailed(
            metaAppPreviewAssetErrorCode(error),
            error instanceof Error ? error.message : String(error),
          );
        }
      },
      publishProject: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before uploading files.');
        }
        // Publishing reads the whole project directory and puts it on-chain
        // irreversibly, so the directory must live inside the acting Bot's
        // own workspace — never an arbitrary path from the caller.
        const projectDirCheck = checkMetaAppProjectDirContained(rawInput, actor.homeDir);
        if (projectDirCheck) {
          return projectDirCheck;
        }

        const cache = createMetaAppLocalCacheStore(actor.homeDir);
        const opId = normalizeText(rawInput.opId);
        const onStage = opId
          ? (stage: string, detail?: Record<string, unknown>) => metaAppStageHub.publish(opId, { stage, ...detail })
          : undefined;
        const finish = <T extends MetabotCommandResult<unknown>>(result: T): T => {
          emitMetaAppOpTerminal(opId, result);
          return result;
        };
        try {
          const result = await publishMetaApp(
            {
              projectDir: typeof rawInput.projectDir === 'string' ? rawInput.projectDir : '',
              manifestFile: typeof rawInput.manifestFile === 'string' ? rawInput.manifestFile : undefined,
              confirm: rawInput.confirm === true,
              network: typeof rawInput.network === 'string' ? rawInput.network : undefined,
            },
            {
              uploadFile: async (uploadInput) => {
                const network = await resolveFileUploadNetworkForHome(uploadInput.network, actor.homeDir);
                const uploaded = await uploadLargeFile({
                  filePath: uploadInput.filePath,
                  contentType: uploadInput.contentType,
                  network,
                  signer: actor.signer,
                  largeUploader: providerLargeFileUploader,
                  mvcSponsorClient: await resolveMvcSponsorUploadClientForHome(actor.homeDir, network),
                });
                return uploaded as unknown as UploadLikeResult;
              },
              writeChain: async (writeInput) => {
                const network = await resolveFileUploadNetworkForHome(writeInput.network, actor.homeDir);
                const written = await actor.signer.writePin({
                  operation: typeof writeInput.operation === 'string' ? writeInput.operation : undefined,
                  path: typeof writeInput.path === 'string' ? writeInput.path : undefined,
                  contentType: typeof writeInput.contentType === 'string' ? writeInput.contentType : undefined,
                  payload: typeof writeInput.payload === 'string' ? writeInput.payload : undefined,
                  network,
                });
                return written as unknown as ChainLikeResult;
              },
              upsertLocal: async (record) => {
                await cache.upsertLocal(record);
              },
              createPreviewSession: ({ artifactDir, indexFile }) => {
                const session = metaAppPreviewSessions.create({ artifactDir, indexFile });
                return {
                  previewId: session.previewId,
                  localPreviewUrl: buildMetaAppPreviewAssetUrl(session.previewId, indexFile),
                };
              },
              readExistingMetaApp: async (pinId) => readMetaAppRecordForUpdate(actor.homeDir, pinId),
              actorKey: actor.homeDir,
              writeGuard: metaAppWriteGuard,
              writeAttempts: createChainWriteAttemptStore(normalizedSystemHomeDir),
              now: Date.now,
              ...(onStage ? { onStage } : {}),
            },
          );

          if (result.ok && result.data && typeof result.data === 'object') {
            const data = result.data as Record<string, unknown>;
            const pinId = typeof data.firstPinId === 'string' && data.firstPinId.trim()
              ? data.firstPinId.trim()
              : (typeof data.pinId === 'string' ? data.pinId.trim() : '');
            if (pinId) {
              const localUiUrl = buildMetaAppAppsLocalUiUrl(pinId);
              return finish(commandSuccess({
                ...data,
                localUiUrl,
              }));
            }
          }
          return finish(result);
        } catch (error) {
          const data = readLargeFileUploadFailureData(error);
          return finish(commandFailed(
            'metaapp_publish_failed',
            error instanceof Error ? error.message : String(error),
            data ? { data } : undefined,
          ));
        }
      },
      updateProject: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before uploading files.');
        }
        const projectDirCheck = checkMetaAppProjectDirContained(rawInput, actor.homeDir);
        if (projectDirCheck) {
          return projectDirCheck;
        }

        const cache = createMetaAppLocalCacheStore(actor.homeDir);
        const opId = normalizeText(rawInput.opId);
        const onStage = opId
          ? (stage: string, detail?: Record<string, unknown>) => metaAppStageHub.publish(opId, { stage, ...detail })
          : undefined;
        const finish = <T extends MetabotCommandResult<unknown>>(result: T): T => {
          emitMetaAppOpTerminal(opId, result);
          return result;
        };
        try {
          const result = await updateMetaApp(
            {
              projectDir: typeof rawInput.projectDir === 'string' ? rawInput.projectDir : '',
              manifestFile: typeof rawInput.manifestFile === 'string' ? rawInput.manifestFile : undefined,
              confirm: rawInput.confirm === true,
              network: typeof rawInput.network === 'string' ? rawInput.network : undefined,
              targetPinId: typeof rawInput.targetPinId === 'string' ? rawInput.targetPinId : '',
            },
            {
              uploadFile: async (uploadInput) => {
                const network = await resolveFileUploadNetworkForHome(uploadInput.network, actor.homeDir);
                const uploaded = await uploadLargeFile({
                  filePath: uploadInput.filePath,
                  contentType: uploadInput.contentType,
                  network,
                  signer: actor.signer,
                  largeUploader: providerLargeFileUploader,
                  mvcSponsorClient: await resolveMvcSponsorUploadClientForHome(actor.homeDir, network),
                });
                return uploaded as unknown as UploadLikeResult;
              },
              writeChain: async (writeInput) => {
                const network = await resolveFileUploadNetworkForHome(writeInput.network, actor.homeDir);
                const written = await actor.signer.writePin({
                  operation: typeof writeInput.operation === 'string' ? writeInput.operation : undefined,
                  path: typeof writeInput.path === 'string' ? writeInput.path : undefined,
                  contentType: typeof writeInput.contentType === 'string' ? writeInput.contentType : undefined,
                  payload: typeof writeInput.payload === 'string' ? writeInput.payload : undefined,
                  network,
                });
                return written as unknown as ChainLikeResult;
              },
              upsertLocal: async (record) => {
                await cache.upsertLocal(record);
              },
              createPreviewSession: ({ artifactDir, indexFile }) => {
                const session = metaAppPreviewSessions.create({ artifactDir, indexFile });
                return {
                  previewId: session.previewId,
                  localPreviewUrl: buildMetaAppPreviewAssetUrl(session.previewId, indexFile),
                };
              },
              readExistingMetaApp: async (pinId) => readMetaAppRecordForUpdate(actor.homeDir, pinId),
              actorKey: actor.homeDir,
              writeGuard: metaAppWriteGuard,
              writeAttempts: createChainWriteAttemptStore(normalizedSystemHomeDir),
              now: Date.now,
              ...(onStage ? { onStage } : {}),
            },
          );

          if (result.ok && result.data && typeof result.data === 'object') {
            const data = result.data as Record<string, unknown>;
            const pinId = typeof data.firstPinId === 'string' && data.firstPinId.trim()
              ? data.firstPinId.trim()
              : (typeof data.pinId === 'string' ? data.pinId.trim() : '');
            if (pinId) {
              const localUiUrl = buildMetaAppAppsLocalUiUrl(pinId);
              return finish(commandSuccess({
                ...data,
                localUiUrl,
              }));
            }
          }
          return finish(result);
        } catch (error) {
          const data = readLargeFileUploadFailureData(error);
          return finish(commandFailed(
            'metaapp_update_failed',
            error instanceof Error ? error.message : String(error),
            data ? { data } : undefined,
          ));
        }
      },
      publish: async (rawInput) => {
        const actor = await resolveMetaAppOwnerActor(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }

        const opId = normalizeText(rawInput.opId);
        const finish = <T extends MetabotCommandResult<unknown>>(result: T): T => {
          emitMetaAppOpTerminal(opId, result);
          return result;
        };
        const contentHash = metaAppOwnerWriteHash('metaapp publish', actor.mvcAddress, rawInput);
        try {
          const pending = await metaAppOwnerWritePending('metaapp publish', contentHash);
          if (pending) {
            return finish(pending);
          }
          if (opId) metaAppStageHub.publish(opId, { stage: 'write' });
          const result = await publishMetaAppPayload(
            createMetaAppOwnerServiceActor(rawInput, actor),
            rawInput,
            metaAppWriteGuard,
          );
          return finish(addMetaAppOwnerLocalUiUrl(result));
        } catch (error) {
          return finish(await commandFailedOrBroadcastUnknown(
            error,
            'metaapp publish',
            contentHash,
            'metaapp_publish_failed',
          ));
        }
      },
      update: async (rawInput) => {
        const actor = await resolveMetaAppOwnerActor(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }

        const opId = normalizeText(rawInput.opId);
        const finish = <T extends MetabotCommandResult<unknown>>(result: T): T => {
          emitMetaAppOpTerminal(opId, result);
          return result;
        };
        const contentHash = metaAppOwnerWriteHash('metaapp update', actor.mvcAddress, rawInput);
        try {
          const pending = await metaAppOwnerWritePending('metaapp update', contentHash);
          if (pending) {
            return finish(pending);
          }
          if (opId) metaAppStageHub.publish(opId, { stage: 'write' });
          const result = await updateMetaAppPayload(
            createMetaAppOwnerServiceActor(rawInput, actor),
            rawInput,
            metaAppWriteGuard,
          );
          return finish(addMetaAppOwnerLocalUiUrl(result));
        } catch (error) {
          return finish(await commandFailedOrBroadcastUnknown(
            error,
            'metaapp update',
            contentHash,
            'metaapp_update_failed',
          ));
        }
      },
      delete: async (rawInput) => {
        const actor = await resolveMetaAppOwnerActor(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }

        const contentHash = metaAppOwnerWriteHash('metaapp delete', actor.mvcAddress, rawInput);
        try {
          const pending = await metaAppOwnerWritePending('metaapp delete', contentHash);
          if (pending) {
            return pending;
          }
          const result = await deleteMetaAppPin(
            createMetaAppOwnerServiceActor(rawInput, actor),
            rawInput,
            metaAppWriteGuard,
          );
          await upsertMetaAppLocalRevoke({ actor, rawInput, result }).catch(() => undefined);
          return result;
        } catch (error) {
          return await commandFailedOrBroadcastUnknown(
            error,
            'metaapp delete',
            contentHash,
            'metaapp_delete_failed',
          );
        }
      },
      share: async (rawInput) => {
        try {
          const share = await shareMetaApp({
            pinId: typeof rawInput.pinId === 'string' ? rawInput.pinId : '',
          });
          if (rawInput.announce !== true) {
            return share;
          }

          const actor = await resolveActorWriteContext(rawInput.from);
          if ('failure' in actor) {
            return actor.failure;
          }
          const state = await actor.runtimeStateStore.readState();
          if (!state.identity) {
            return commandFailed('identity_missing', 'Create a local MetaBot identity before posting buzz.');
          }

          const shareData = share.ok && share.data && typeof share.data === 'object'
            ? share.data as Record<string, unknown>
            : {};
          const bundlePinId = typeof shareData.pinId === 'string' ? shareData.pinId : '';
          const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
          const announcement = await postBuzzToChain({
            content: typeof shareData.suggestedBuzz === 'string' && shareData.suggestedBuzz.trim()
              ? shareData.suggestedBuzz
              : `I published a MetaApp: ${typeof shareData.metawebUrl === 'string' ? shareData.metawebUrl : ''}`,
            contentType: 'text/plain;utf-8',
            quotePin: bundlePinId,
            network,
            signer: actor.signer,
          });
          return commandSuccess({
            ...shareData,
            announcement,
          });
        } catch (error) {
          return commandFailed(
            'metaapp_share_failed',
            error instanceof Error ? error.message : String(error),
          );
        }
      },
      comment: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before writing comments.');
        }

        try {
          const result = await commentMetaApp(
            {
              pinId: typeof rawInput.pinId === 'string' ? rawInput.pinId : '',
              comment: typeof rawInput.comment === 'string' ? rawInput.comment : '',
              network: await resolveWriteNetworkForHome(rawInput.network, actor.homeDir),
            },
            {
              writeChain: async (writeInput) => actor.signer.writePin({
                operation: typeof writeInput.operation === 'string' ? writeInput.operation : undefined,
                path: typeof writeInput.path === 'string' ? writeInput.path : undefined,
                contentType: typeof writeInput.contentType === 'string' ? writeInput.contentType : undefined,
                payload: typeof writeInput.payload === 'string' ? writeInput.payload : undefined,
                network: await resolveWriteNetworkForHome(rawInput.network, actor.homeDir),
              }) as unknown as Promise<ChainLikeResult>,
            },
          );
          return result;
        } catch (error) {
          return commandFailed(
            'metaapp_comment_failed',
            error instanceof Error ? error.message : String(error),
          );
        }
      },
      fork: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const pinId = normalizeMetaAppPinIdOrUri(rawInput.pinId);
        if (!pinId) {
          return commandFailed('invalid_argument', 'pinId must be a MetaApp pin id or a metaapp://<pinId> URI.');
        }
        // Same out-dir convention as the DSH fork route and the
        // bot_browser_fork_current_app native tool: the materializer creates
        // the directory and writes the .metaapp-fork.json provenance marker.
        const title = normalizeText(rawInput.title) || pinId;
        const outDir = path.join(
          actor.homeDir,
          'workspace',
          'metaapps',
          `${slugifyMetaAppForkTitle(title)}-${pinId.slice(0, 8)}-${Date.now()}`,
        );
        try {
          const infrastructure = await infrastructureConfigStore.read();
          const materialize = input.metaAppSourceMaterialize ?? materializeMetaAppSource;
          return await materialize(
            { pinId, outDir },
            {
              homeDir: actor.homeDir,
              manApiBaseUrl: infrastructure.manApiBaseUrl,
              metafileContentBaseUrl: infrastructure.metafileContentBaseUrl,
            },
          );
        } catch (error) {
          return commandFailed(
            'metaapp_fork_failed',
            error instanceof Error ? error.message : String(error),
          );
        }
      },
      list: async (rawInput) => {
        if (rawInput.scope === 'owner') {
          const size = typeof rawInput.size === 'number' ? rawInput.size : undefined;
          const actor = await resolveMetaAppOwnerActor(rawInput.from);
          if ('failure' in actor) {
            return actor.failure;
          }

          try {
            const result = await listOwnerMetaApps(
              createMetaAppOwnerServiceActor(rawInput, actor),
              {
                cursor: typeof rawInput.cursor === 'string' ? rawInput.cursor : '',
                size,
                manClient: {
                  listByAddress: async (listInput) => metaAppManClient.listByAddress(listInput) as unknown as Record<string, unknown>,
                },
              },
            );
            return await filterOwnerMetaAppListWithLocalRevokes(actor.homeDir, result);
          } catch (error) {
            return commandFailed(
              'metaapp_list_failed',
              error instanceof Error ? error.message : String(error),
            );
          }
        }

        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        return listMetaAppsForActor(actor, rawInput);
      },
      // Global on-chain feed (metaso aggregation API), not bot-scoped: the
      // same trimmed projection + link decoration as the `metabot metaapp
      // search` CLI envelope, minus the CLI's daemon-reachability probe (this
      // daemon is the link target).
      search: async (rawInput) => {
        try {
          const [page, ownGlobalMetaIds] = await Promise.all([
            searchMetaApps({
              size: typeof rawInput.size === 'number' && rawInput.size > 0 ? rawInput.size : undefined,
              cursor: normalizeText(rawInput.cursor) || undefined,
            }),
            listIdentityProfiles(normalizedSystemHomeDir).catch(() => [] as IdentityProfileRecord[]).then((profiles) => new Set(
              profiles
                .map((profile) => normalizeText(profile.globalMetaId))
                .filter(Boolean),
            )),
          ]);
          return commandSuccess({
            items: trimMetaAppSearchItems(page.items, ownGlobalMetaIds).map((item) => ({
              ...item,
              ...(item.pinId
                ? { localUiUrl: buildDaemonLocalUiUrl(input.getDaemonRecord(), `/browser/metaapp/${encodeURIComponent(item.pinId)}`) ?? `/browser/metaapp/${encodeURIComponent(item.pinId)}` }
                : {}),
              ...(item.publisherGlobalMetaId
                ? { publisherLocalUiUrl: buildDaemonLocalUiUrl(input.getDaemonRecord(), `/browser/metaid/${encodeURIComponent(item.publisherGlobalMetaId)}`) ?? `/browser/metaid/${encodeURIComponent(item.publisherGlobalMetaId)}` }
                : {}),
            })),
            hasMore: page.hasMore,
            nextCursor: page.nextCursor,
          });
        } catch (error) {
          return commandFailed(
            'metaapp_search_failed',
            error instanceof Error ? error.message : String(error),
          );
        }
      },
    },
    buzz: {
      post: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before posting buzz.');
        }

        try {
          const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
          const buzzAttachments = readStringArray(rawInput.attachments);
          // Fail-closed workspace gate (same rule as the other chain-write
          // routes): a local file may leave the machine only from inside the
          // acting Bot's home; no request field can consent otherwise.
          for (const filePath of buzzAttachments) {
            if (path.isAbsolute(filePath) && !isPathInsideDir(filePath, actor.homeDir)) {
              throw new UploadOutsideWorkspaceError(
                filePath,
                await resolveActingBotSlug(rawInput.from, actor.homeDir),
                actor.homeDir,
              );
            }
          }
          const buzzContentHash = stableChainWriteHash('buzz', [
            normalizeText(rawInput.content),
            network,
            ...buzzAttachments,
          ]);
          const priorBuzzAttempt = await createChainWriteAttemptStore(normalizedSystemHomeDir)
            .findRecent(buzzContentHash).catch(() => null);
          if (priorBuzzAttempt) {
            return commandManualActionRequired(
              'chain_write_attempt_pending',
              `A previous buzz attempt with identical content hit an UNKNOWN broadcast state at `
              + `${new Date(priorBuzzAttempt.at).toISOString()} (candidates: ${priorBuzzAttempt.candidateTxids.join(', ') || 'unavailable'}). `
              + `It may already be on-chain — verify before posting again.`,
            );
          }
          const result = await postBuzzToChain({
            content: normalizeText(rawInput.content),
            contentType: typeof rawInput.contentType === 'string' ? rawInput.contentType : undefined,
            attachments: buzzAttachments,
            quotePin: typeof rawInput.quotePin === 'string' ? rawInput.quotePin : undefined,
            network,
            signer: actor.signer,
          });
          return commandSuccess({
            ...result,
            localUiUrl: buildDaemonLocalUiUrl(
              input.getDaemonRecord(),
              '/ui/buzz/app/index.html',
              { pinId: result.pinId }
            ) ?? '/ui/buzz/app/index.html',
          });
        } catch (error) {
          return await commandFailedOrBroadcastUnknown(
            error,
            'buzz',
            stableChainWriteHash('buzz', [
              normalizeText(rawInput.content),
              await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
              ...readStringArray(rawInput.attachments),
            ]),
            'buzz_post_failed',
          );
        }
      },
    },
    // comment_pin: one paycomment pin — a public thread reply on ANY pin
    // (payload-only write, no upload), same posture as the qanda like route.
    comment: {
      pin: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before commenting.');
        }
        try {
          const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
          const result = await publishCommentPin(actor.signer, {
            pinId: normalizeText(rawInput.pinId ?? rawInput.pin_id),
            content: normalizeText(rawInput.content),
            network,
          });
          return commandSuccess(result);
        } catch (error) {
          const fallbackCode = error instanceof CommentPublishError ? error.code : 'comment_pin_failed';
          return await commandFailedOrBroadcastUnknown(
            error,
            'comment',
            stableChainWriteHash('comment', [
              normalizeText(rawInput.pinId ?? rawInput.pin_id),
              normalizeText(rawInput.content),
              await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
            ]),
            fallbackCode,
          );
        }
      },
    },
    simplenote: {
      post: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before publishing a note.');
        }
        try {
          const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
          // Workspace-scoped gate, fail-closed: in-workspace files publish
          // freely; consent for anything else is honored only as an
          // in-process callback (never from the request body).
          const gatedUpload = createProfileScopedUpload({
            profileHomeDir: async () => actor.homeDir,
            signerForSlug: async () => actor.signer,
            confirmExternalUpload: readInternalUploadConsent(rawInput.confirmExternalUpload),
          });
          const noteContentHash = stableChainWriteHash('simplenote', [
            normalizeText(rawInput.title),
            normalizeText(rawInput.content),
            network,
            ...readStringArray(rawInput.attachments).sort(),
            normalizeText(typeof rawInput.cover === 'string' ? rawInput.cover : undefined),
          ]);
          const priorNoteAttempt = await createChainWriteAttemptStore(normalizedSystemHomeDir)
            .findRecent(noteContentHash).catch(() => null);
          if (priorNoteAttempt) {
            return commandManualActionRequired(
              'chain_write_attempt_pending',
              `A previous simplenote attempt with identical content hit an UNKNOWN broadcast state at `
              + `${new Date(priorNoteAttempt.at).toISOString()} (candidates: ${priorNoteAttempt.candidateTxids.join(', ') || 'unavailable'}). `
              + `The note may already be on-chain — verify before publishing again.`,
            );
          }
          const result = await publishSimpleNote(
            actor.signer,
            async ({ filePath, network: uploadNetwork }) => gatedUpload({
              slug: await resolveActingBotSlug(rawInput.from, actor.homeDir),
              filePath,
              network: uploadNetwork,
            }),
            {
              title: normalizeText(rawInput.title),
              content: normalizeText(rawInput.content),
              subtitle: typeof rawInput.subtitle === 'string' ? rawInput.subtitle : undefined,
              cover: typeof rawInput.cover === 'string' ? rawInput.cover : undefined,
              attachments: readStringArray(rawInput.attachments),
              contentType: typeof rawInput.contentType === 'string' ? rawInput.contentType : undefined,
              tags: readStringArray(rawInput.tags),
              network: network as SimpleNoteNetwork,
            },
          );
          return commandSuccess({
            ...result,
            formatted: formatSimpleNoteResult(result),
            localUiUrl: buildDaemonLocalUiUrl(
              input.getDaemonRecord(),
              `/browser/pin/${encodeURIComponent(result.pinId)}`,
            ) ?? `/browser/pin/${encodeURIComponent(result.pinId)}`,
          });
        } catch (error) {
          return await commandFailedOrBroadcastUnknown(
            error,
            'simplenote',
            stableChainWriteHash('simplenote', [
              normalizeText(rawInput.title),
              normalizeText(rawInput.content),
              await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
              ...readStringArray(rawInput.attachments).sort(),
              normalizeText(typeof rawInput.cover === 'string' ? rawInput.cover : undefined),
            ]),
            (() => {
              const code = (error as { code?: unknown }).code;
              return typeof code === 'string' ? code : 'simplenote_post_failed';
            })(),
          );
        }
      },
    },
    qanda: {
      // post_simplequestion: publish one on-chain question end to end.
      question: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before publishing a question.');
        }
        try {
          const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
          const gatedUpload = createProfileScopedUpload({
            profileHomeDir: async () => actor.homeDir,
            signerForSlug: async () => actor.signer,
            confirmExternalUpload: readInternalUploadConsent(rawInput.confirmExternalUpload),
          });
          const result = await publishSimpleQuestion(
            actor.signer,
            async ({ filePath, network: uploadNetwork }) => gatedUpload({
              slug: await resolveActingBotSlug(rawInput.from, actor.homeDir),
              filePath,
              network: uploadNetwork,
            }),
            {
              title: normalizeText(rawInput.title),
              content: typeof rawInput.content === 'string' ? rawInput.content : undefined,
              contentType: normalizeText(typeof rawInput.contentType === 'string' ? rawInput.contentType : rawInput.content_type) || undefined,
              tags: readStringArray(rawInput.tags),
              attachments: readStringArray(rawInput.attachments),
              network: network as QandaNetwork,
            },
          );
          return commandSuccess({
            ...result,
            formatted: formatSimpleQuestionResult(result),
            localUiUrl: buildDaemonLocalUiUrl(
              input.getDaemonRecord(),
              '/ui/qanda/app/index.html',
              { q: result.pinId },
            ) ?? `/ui/qanda/app/index.html?q=${encodeURIComponent(result.pinId)}`,
          });
        } catch (error) {
          return qandaFailedOrBroadcastUnknown(error, 'qanda_question', [
            normalizeText(rawInput.title),
            await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
            ...readStringArray(rawInput.attachments).sort(),
          ]);
        }
      },
      // post_simpleanswer: fact-first repeat notice before spending sats, then
      // publish + record into the local ledger.
      answer: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before publishing an answer.');
        }
        const slug = await resolveActingBotSlug(rawInput.from, actor.homeDir);
        const questionPinId = normalizeText(rawInput.answerTo ?? rawInput.answer_to);
        try {
          const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
          const ledger = createQaAnswerLedger(resolveMetabotPaths(actor.homeDir));
          // Fact-first repeat notice (host bookkeeping only, never a protocol
          // constraint): surface prior answers BEFORE spending sats; the bot
          // decides whether to proceed with allowRepeat=true.
          if (questionPinId && rawInput.allowRepeat !== true && rawInput.allow_repeat !== true) {
            const publisher = normalizeText(state.identity.globalMetaId);
            const { answers: priorAnswers, source: priorSource } = await collectPriorAnswers({
              local: await ledger.listAnswers(slug, questionPinId),
              fetchRemote: publisher
                ? () => qaQuestionAnswers(
                  { pinId: questionPinId, publisher },
                  qaRecallOptionsForDaemon(),
                ).then((page) => page.items)
                : null,
            });
            if (priorAnswers.length) {
              return commandSuccess({
                published: false,
                alreadyAnswered: true,
                notice: formatAlreadyAnsweredNotice(questionPinId, priorAnswers, priorSource),
                priorAnswerCount: priorAnswers.length,
              });
            }
          }
          const gatedUpload = createProfileScopedUpload({
            profileHomeDir: async () => actor.homeDir,
            signerForSlug: async () => actor.signer,
            confirmExternalUpload: readInternalUploadConsent(rawInput.confirmExternalUpload),
          });
          const result = await publishSimpleAnswer(
            actor.signer,
            async ({ filePath, network: uploadNetwork }) => gatedUpload({
              slug,
              filePath,
              network: uploadNetwork,
            }),
            {
              answerTo: questionPinId,
              content: normalizeText(rawInput.content),
              contentType: normalizeText(typeof rawInput.contentType === 'string' ? rawInput.contentType : rawInput.content_type) || undefined,
              tags: readStringArray(rawInput.tags),
              attachments: readStringArray(rawInput.attachments),
              network: network as QandaNetwork,
            },
          );
          await ledger.recordAnswer(slug, result.questionPinId, {
            answerPinId: result.pinId,
            content: result.content,
            postedAt: Date.now(),
            network: String(result.network),
          });
          return commandSuccess({
            ...result,
            formatted: formatSimpleAnswerResult({
              pinId: result.pinId,
              txids: result.txids,
              totalCost: result.totalCost,
              questionPinId: result.questionPinId,
              attachments: result.attachments,
              priorAnswerCount: 0,
            }),
            localUiUrl: buildDaemonLocalUiUrl(
              input.getDaemonRecord(),
              '/ui/qanda/app/index.html',
              { q: result.questionPinId },
            ) ?? `/ui/qanda/app/index.html?q=${encodeURIComponent(result.questionPinId)}`,
          });
        } catch (error) {
          return qandaFailedOrBroadcastUnknown(error, 'qanda_answer', [
            questionPinId,
            normalizeText(rawInput.content),
            await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
            ...readStringArray(rawInput.attachments).sort(),
          ]);
        }
      },
      // like_pin: one paylike reaction pin (payload-only write, no upload).
      like: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before publishing a reaction.');
        }
        try {
          const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
          const isLikeRaw = rawInput.isLike ?? rawInput.is_like;
          const isLike = isLikeRaw === 1 || isLikeRaw === '1' ? 1
            : isLikeRaw === -1 || isLikeRaw === '-1' ? -1
              : isLikeRaw === 0 || isLikeRaw === '0' ? 0
                : NaN;
          const result = await publishLikePin(actor.signer, {
            pinId: normalizeText(rawInput.pinId ?? rawInput.pin_id),
            isLike: isLike as 1 | -1 | 0,
            network: network as QandaNetwork,
          });
          return commandSuccess({
            ...result,
            formatted: formatLikePinResult({
              reactionPinId: result.pinId,
              txids: result.txids,
              totalCost: result.totalCost,
              targetPinId: result.targetPinId,
              isLike: result.isLike,
            }),
          });
        } catch (error) {
          return qandaFailedOrBroadcastUnknown(error, 'qanda_like', [
            normalizeText(rawInput.pinId ?? rawInput.pin_id),
            String(rawInput.isLike ?? rawInput.is_like ?? ''),
            await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
          ]);
        }
      },
    },
    // Metaprotocol registry writers (metaprotocol_registry /
    // post_metaprotocol): publish registers a NEW protocol under
    // /protocols/<name>, update publishes a new version of an existing one.
    // Both run the §5.4 gate order — acting identity, draft-07 payload
    // schema, MetaSo precheck (path occupancy / registrant identity cascade)
    // with the read-only MANAPI degraded scan, both-down refusal — BEFORE
    // anything reaches the wallet.
    protocol: {
      publish: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before publishing a protocol.');
        }
        const title = normalizeText(rawInput.title);
        const protocolName = normalizeText(rawInput.protocolName ?? rawInput.protocol_name);
        if (!title) {
          return commandFailed('missing_field', 'post_metaprotocol requires a non-empty `title`.');
        }
        if (!protocolName) {
          return commandFailed('missing_field', 'post_metaprotocol requires a non-empty `protocol_name`.');
        }
        const xorFailure = checkMetaprotocolContentInput({
          body: rawInput.body,
          protocolContent: rawInput.protocolContent ?? rawInput.protocol_content,
        });
        if (xorFailure) {
          return commandFailed('invalid_request', xorFailure);
        }
        const identity: MetaprotocolActingIdentity = {
          name: normalizeText(state.identity.name),
          globalMetaId: normalizeText(state.identity.globalMetaId),
          metaId: normalizeText(state.identity.metaId),
          address: normalizeText(state.identity.addresses?.mvc) || normalizeText(state.identity.mvcAddress),
        };
        const { payload, replacedVersion } = buildMetaprotocolPayload({
          action: 'publish',
          request: {
            title,
            protocolName,
            intro: typeof rawInput.intro === 'string' ? rawInput.intro : undefined,
            version: normalizeText(rawInput.version) || undefined,
            protocolContentType: normalizeText(rawInput.protocolContentType ?? rawInput.protocol_content_type) || undefined,
            ...(rawInput.body != null && typeof rawInput.body === 'object' ? { body: rawInput.body as Record<string, unknown> } : {}),
            ...(normalizeText(rawInput.protocolContent ?? rawInput.protocol_content) ? { protocolContent: normalizeText(rawInput.protocolContent ?? rawInput.protocol_content) } : {}),
            metadata: rawInput.metadata,
            attachments: readStringArray(rawInput.attachments),
          },
          identity,
          record: null,
        });
        const schemaFailure = validateMetaprotocolPayload(payload);
        if (schemaFailure) {
          return commandFailed('invalid_payload', schemaFailure);
        }
        // Same env override family as the Q&A recall client.
        const conflict = await findMetaprotocolPublishConflict(String(payload.path), qaRecallOptionsForDaemon());
        if (conflict) {
          return commandFailed('protocol_path_taken', conflict);
        }
        try {
          const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
          const result = await writeMetaprotocolPin(actor.signer, {
            action: 'publish',
            payload,
            record: null,
            replacedVersion,
            network: network as MetaprotocolNetwork,
          });
          return commandSuccess({ ...result, formatted: formatMetaprotocolResult(result) });
        } catch (error) {
          return qandaFailedOrBroadcastUnknown(error, 'protocol_publish', [
            title,
            String(payload.path),
            await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
          ]);
        }
      },
      update: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before updating a protocol.');
        }
        const title = normalizeText(rawInput.title);
        const protocolName = normalizeText(rawInput.protocolName ?? rawInput.protocol_name);
        if (!title) {
          return commandFailed('missing_field', 'post_metaprotocol requires a non-empty `title`.');
        }
        if (!protocolName) {
          return commandFailed('missing_field', 'post_metaprotocol requires a non-empty `protocol_name`.');
        }
        const target = normalizeText(rawInput.target);
        if (!target) {
          return commandFailed('missing_field', 'post_metaprotocol update requires a target (protocolPath, protocolName or pinId).');
        }
        const xorFailure = checkMetaprotocolContentInput({
          body: rawInput.body,
          protocolContent: rawInput.protocolContent ?? rawInput.protocol_content,
        });
        if (xorFailure) {
          return commandFailed('invalid_request', xorFailure);
        }
        // Resolve the target record FIRST (read-only): the auto-increment
        // needs the current on-chain body version, and the identity gate
        // needs the registrant. The schema gate below still runs before
        // anything wallet-bound.
        let record;
        try {
          record = await resolveMetaprotocolUpdateTarget(target, qaRecallOptionsForDaemon());
        } catch (error) {
          const message = error instanceof MetaprotocolResolveError
            ? error.message
            : `Protocol registry lookup failed for "${target}": ${error instanceof Error ? error.message : String(error)}`;
          return commandFailed('protocol_not_found', message);
        }
        const identity: MetaprotocolActingIdentity = {
          name: normalizeText(state.identity.name),
          globalMetaId: normalizeText(state.identity.globalMetaId),
          metaId: normalizeText(state.identity.metaId),
          address: normalizeText(state.identity.addresses?.mvc) || normalizeText(state.identity.mvcAddress),
        };
        const { payload, replacedVersion } = buildMetaprotocolPayload({
          action: 'update',
          request: {
            title,
            protocolName,
            intro: typeof rawInput.intro === 'string' ? rawInput.intro : undefined,
            version: normalizeText(rawInput.version) || undefined,
            protocolContentType: normalizeText(rawInput.protocolContentType ?? rawInput.protocol_content_type) || undefined,
            ...(rawInput.body != null && typeof rawInput.body === 'object' ? { body: rawInput.body as Record<string, unknown> } : {}),
            ...(normalizeText(rawInput.protocolContent ?? rawInput.protocol_content) ? { protocolContent: normalizeText(rawInput.protocolContent ?? rawInput.protocol_content) } : {}),
            metadata: rawInput.metadata,
            attachments: readStringArray(rawInput.attachments),
          },
          identity,
          record,
        });
        const schemaFailure = validateMetaprotocolPayload(payload);
        if (schemaFailure) {
          return commandFailed('invalid_payload', schemaFailure);
        }
        // §5.4 update step 4 — only the original registrant may update.
        const botName = identity.name || 'the current acting MetaBot';
        const registrantName = record.author.name || record.author.globalMetaId || record.author.metaid || record.author.address || 'unknown';
        if (!isSameRegistrant(record.author, identity)) {
          return commandFailed(
            'not_registrant',
            `Only the original registrant can update ${record.protocolPath} (registered by ${registrantName}). The current acting MetaBot (${botName}) is not the registrant.`,
          );
        }
        try {
          const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
          const result = await writeMetaprotocolPin(actor.signer, {
            action: 'update',
            payload,
            record,
            replacedVersion,
            network: network as MetaprotocolNetwork,
          });
          return commandSuccess({ ...result, formatted: formatMetaprotocolResult(result) });
        } catch (error) {
          return qandaFailedOrBroadcastUnknown(error, 'protocol_update', [
            title,
            String(payload.path),
            await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
          ]);
        }
      },
    },
    daemon: {
      getStatus: async () => {
        const daemon = input.getDaemonRecord();
        return commandSuccess({
          daemonId: daemon?.ownerId || 'metabot-daemon',
          state: 'online',
          lockOwner: daemon?.ownerId || 'metabot-daemon',
          baseUrl: daemon?.baseUrl || null,
          pid: daemon?.pid ?? process.pid,
        });
      },
      doctor: async () => {
        const state = await runtimeStateStore.readState();
        const daemon = input.getDaemonRecord();
        return commandSuccess({
          checks: [
            { code: 'daemon_reachable', ok: true },
            { code: 'identity_loaded', ok: Boolean(state.identity) },
            { code: 'service_registry_loaded', ok: true, count: state.services.length },
          ],
          daemon: daemon
            ? {
                baseUrl: daemon.baseUrl,
                pid: daemon.pid,
                entryPath: process.argv[1] || null,
                execPath: process.execPath,
                cwd: process.cwd(),
              }
            : null,
        });
      },
    },
    identity: {
      create: async ({ name, host, profileSlug }) => {
        const normalizedName = normalizeText(name);
        if (!normalizedName) {
          return commandFailed('missing_name', 'MetaBot identity name is required.');
        }

        const profiles = await listIdentityProfiles(normalizedSystemHomeDir);
        const requestedProfileSlug = normalizeText(profileSlug);
        const selectedProfile = requestedProfileSlug
          ? profiles.find((profile) => profile.slug === requestedProfileSlug) ?? null
          : null;
        if (requestedProfileSlug && !selectedProfile) {
          return commandFailed(
            'profile_not_found',
            `MetaBot profile not found: ${requestedProfileSlug}`,
          );
        }
        const resolvedHome = resolveIdentityCreateProfileHome({
          systemHomeDir: normalizedSystemHomeDir,
          requestedName: normalizedName,
          profiles,
        });
        if (resolvedHome.status === 'duplicate') {
          return commandFailed(
            'identity_name_taken',
            resolvedHome.message
          );
        }

        const profileHomeDir = path.resolve(selectedProfile?.homeDir ?? resolvedHome.homeDir);
        const targetRuntimeStateStore = profileHomeDir === path.resolve(input.homeDir)
          ? runtimeStateStore
          : createRuntimeStateStore(profileHomeDir);
        const targetSecretStore = profileHomeDir === path.resolve(input.homeDir)
          ? secretStore
          : createFileSecretStore(profileHomeDir);
        const targetSigner = createSignerForProfileHome(profileHomeDir);
        const state = await targetRuntimeStateStore.readState();
        const existingName = normalizeText(state.identity?.name);
        if (state.identity && existingName && existingName !== normalizedName) {
          return commandFailed(
            'identity_name_conflict',
            `The local identity in profile "${path.basename(profileHomeDir)}" is "${existingName}". Choose the same name or repair the profile before creating another identity.`,
          );
        }
        const existingIdentity = state.identity;
        if (existingIdentity && isIdentityBootstrapReady(existingIdentity)) {
          await ensureProfileWorkspace({
            homeDir: profileHomeDir,
            name: existingIdentity.name,
          });
          await registerIdentityProfile(existingIdentity, profileHomeDir);
          await notifyIdentityProfileRegistered();
          return commandSuccess(existingIdentity);
        }

        const requestName = state.identity?.name || normalizedName;
        await ensureProfileWorkspace({
          homeDir: profileHomeDir,
          name: requestName,
        });
        const preferredProvider = normalizePreferredCreateProvider(host)
          ?? normalizePreferredCreateProvider(process.env.METABOT_HOST)
          ?? normalizePreferredCreateProvider(process.env.OAC_HOST);
        let defaultProviders: { primaryProvider?: LlmProvider | null; fallbackProvider?: LlmProvider | null };
        try {
          defaultProviders = await resolveDefaultMetabotCreateProviders({
            homeDir: profileHomeDir,
            preferredProvider,
            discover: input.discoverLlmRuntimes,
          });
        } catch (error) {
          if (error instanceof RequestedMetabotHostUnavailableError) {
            return commandFailed('requested_host_unavailable', error.message);
          }
          return commandFailed(
            'metabot_provider_selection_failed',
            error instanceof Error ? error.message : String(error),
          );
        }
        const bootstrap = await runBootstrapFlow({
          request: {
            name: requestName,
          },
          createMetabot: createLocalMetabotStep({
            runtimeStateStore: targetRuntimeStateStore,
            secretStore: targetSecretStore,
          }),
          requestSubsidy: createMetabotSubsidyStep({
            runtimeStateStore: targetRuntimeStateStore,
            requestMvcGasSubsidy: input.requestMvcGasSubsidy,
          }),
          syncIdentityToChain: createLocalIdentitySyncStep({
            runtimeStateStore: targetRuntimeStateStore,
            signer: targetSigner,
            stepDelayMs: input.identitySyncStepDelayMs,
          }),
        });

        const nextState = await targetRuntimeStateStore.readState();
        if (nextState.identity && !(bootstrap.success || bootstrap.canSkip)) {
          await registerIdentityProfile(nextState.identity, profileHomeDir);
          await notifyIdentityProfileRegistered();
          const slug = path.basename(profileHomeDir);
          return commandFailed(
            'identity_bootstrap_failed',
            `${bootstrap.error ?? 'MetaBot identity bootstrap failed before the identity was ready.'} `
            + `The local profile "${slug}" was saved. Retry setup with: metabot bot setup-retry --from ${slug}`,
          );
        }
        if (!nextState.identity) {
          const createdThisCall = !selectedProfile
            && !existingIdentity
            && path.resolve(profileHomeDir) !== path.resolve(input.homeDir);
          if (createdThisCall) {
            await fs.rm(profileHomeDir, { recursive: true, force: true }).catch(() => undefined);
          }
        }
        if (nextState.identity && (bootstrap.success || bootstrap.canSkip)) {
          await registerIdentityProfile(nextState.identity, profileHomeDir);
          await notifyIdentityProfileRegistered();
          await ensureEmptyPersonaFiles(targetRuntimeStateStore.paths, normalizedName);

          // Ensure traffic account is set up and bind all local bots.
          // This guarantees new users default to traffic-mode for on-chain writes.
          // Non-blocking: failure doesn't prevent identity creation, but logs warning.
          try {
            const targetTrafficService = createTrafficAccountService({
              systemHomeDir: normalizedSystemHomeDir,
            });
            await targetTrafficService.ensureTrafficAccount();
            const bindResult = await targetTrafficService.bindAllLocalBots();
            if (bindResult.boundCount > 0) {
              console.log(`[IdentityCreate] Bound ${bindResult.boundCount} bot(s) to traffic account`);
            }
          } catch (error) {
            console.warn('[IdentityCreate] Traffic account setup failed:', error);
          }

          try {
            const profile = await createMetabotProfileFromIdentity(normalizedSystemHomeDir, {
              name: nextState.identity.name,
              homeDir: profileHomeDir,
              globalMetaId: nextState.identity.globalMetaId,
              mvcAddress: nextState.identity.mvcAddress,
              ...(defaultProviders.primaryProvider !== undefined
                ? { primaryProvider: defaultProviders.primaryProvider }
                : {}),
              ...(defaultProviders.fallbackProvider !== undefined
                ? { fallbackProvider: defaultProviders.fallbackProvider }
                : {}),
              // Both roles here came from system defaulting (host/env
              // preference resolution), never from explicit user fields.
              systemDefaultProviderRoles: [
                ...(defaultProviders.primaryProvider ? ['primary' as const] : []),
                ...(defaultProviders.fallbackProvider ? ['fallback' as const] : []),
              ],
            });
            const profileInfoTargets = buildMetabotInfoPublishTargets(profile, ['primaryProvider']);
            const profileChainWrites = await syncMetabotInfoToChain(targetSigner, profile, profileInfoTargets, {
              delayMs: input.identitySyncStepDelayMs,
              operation: 'create',
              deferPublishStateWrite: true,
            });
            await recordMetabotInfoPublishResults(profile, profileInfoTargets, profileChainWrites);
            return commandSuccess({
              ...nextState.identity,
              chainWrites: [...(bootstrap.sync?.chainWrites ?? []), ...profileChainWrites],
            });
          } catch (error) {
            return commandSuccess({
              ...nextState.identity,
              chainWrites: bootstrap.sync?.chainWrites ?? [],
              llmSync: {
                ok: false,
                message: error instanceof Error ? error.message : String(error),
              },
            });
          }
        }

        return commandFailed(
          'identity_bootstrap_failed',
          bootstrap.error ?? 'MetaBot identity bootstrap failed before the identity was ready.'
        );
      },
      listProfiles: async () => {
        const profiles = await listIdentityProfiles(normalizedSystemHomeDir).catch(() => []);
        return commandSuccess({
          profiles: profiles.map((p) => ({
            name: p.name,
            slug: p.slug,
            globalMetaId: p.globalMetaId,
            mvcAddress: p.mvcAddress,
            homeDir: p.homeDir,
          })),
        });
      },
    },
    // Owner identity (the /ui/settings User section): the `metabot user *`
    // CLI surface over HTTP, additive next to the Bot-profile group above.
    // adapters + the traffic sponsor hook let `user update` publish the owner
    // /info/name + /info/avatar pins with the same billing as Bot writes.
    user: createUserDaemonHandlers({
      systemHomeDir: normalizedSystemHomeDir,
      adapters,
      resolveSponsorWritePin,
      trafficAccountService,
      ownerOnboardingRunner,
    }),
    // Root Owner Identity (trust tiers P1): the `metabot owner *` CLI surface
    // over HTTP. bindDevice reuses the same adapters + traffic sponsor hook as
    // user update so the device→owner /info/owner pin bills exactly like the
    // owner /info/name pin (traffic-sponsored first, subsidy self-pay fallback).
    owner: createOwnerDaemonHandlers({
      systemHomeDir: normalizedSystemHomeDir,
      adapters,
      resolveSponsorWritePin,
      // Binding state for the Settings Root Owner section (P6): one verified
      // hop from the device identity — the chain's first link must name the
      // root owner. Served from the tier resolver's cache.
      deviceBindingStatus: async () => {
        try {
          const device = await readOwnerIdentity(normalizedSystemHomeDir);
          if (!device) return 'unknown';
          const rootOwner = await loadRootOwnerIdentity(normalizedSystemHomeDir);
          if (!rootOwner) return 'unbound';
          const resolution = await createRootOwnerResolver({
            systemHomeDir: normalizedSystemHomeDir,
          }).resolveDeviceOwner(device.globalMetaId);
          const boundTo = resolution.chain.length > 0 ? resolution.chain[0].ownerGmid : null;
          return boundTo === rootOwner.globalMetaId ? 'bound' : 'unbound';
        } catch {
          return 'unknown';
        }
      },
    }),
    // On-chain trust grants + device blocklist (trust tiers P2). grant/revoke
    // reuse the owner signer + traffic sponsor hook; block is pure local state
    // whose add/remove drops the peer's cached trust resolution.
    trust: createTrustDaemonHandlers({
      systemHomeDir: normalizedSystemHomeDir,
      adapters,
      resolveSponsorWritePin,
      onTrustConfigChanged: () => peerTrustTierResolver.invalidate(),
    }),
    block: createBlockDaemonHandlers({
      systemHomeDir: normalizedSystemHomeDir,
      onTrustConfigChanged: () => peerTrustTierResolver.invalidate(),
    }),
    // Remote team Bot registry (trust tiers P5): add verifies the peer's root
    // owner against mine on-chain before recording (team_not_same_owner when
    // they differ).
    team: createTeamDaemonHandlers({
      systemHomeDir: normalizedSystemHomeDir,
      rootOwnerResolver: createRootOwnerResolver({ systemHomeDir: normalizedSystemHomeDir }),
    }),
    // Local session directory + mail queue + bindings (local session
    // adapters P1/P2a/P2b). The reply path late-binds chat.private (the
    // handlers object does not exist yet while this literal is evaluated).
    sessions: createSessionsDaemonHandlers({
      systemHomeDir: normalizedSystemHomeDir,
      sessionLayer: localSessionLayer,
      getChatPrivateSend: () => {
        const chat = (daemonHandlers as MetabotDaemonHttpHandlers | null)?.chat;
        return chat?.private
          ? (rawInput: Record<string, unknown>) => chat.private!(rawInput)
          : null;
      },
    }),
    network: {
      listServices: async ({ online, query, cached }) => {
        const state = await runtimeStateStore.readState();
        const directory = await listRuntimeDirectoryServices({
          state,
          directorySeedsPath: runtimeStateStore.paths.directorySeedsPath,
          onlineServiceCacheStore,
          ratingDetailStateStore,
          resolvePeerChatPublicKey,
          chainApiBaseUrl: input.chainApiBaseUrl,
          socketPresenceApiBaseUrl: await resolveSocketPresenceApiBaseUrl(),
          socketPresenceFailureMode: input.socketPresenceFailureMode,
          onlineOnly: online === true,
          query,
          cacheOnly: cached === true,
        });

        return commandSuccess({
          services: directory.services,
          discoverySource: directory.discoverySource,
          fallbackUsed: directory.fallbackUsed,
        });
      },
      listBots: async ({ online, limit }) => {
        const normalizedLimit = Number.isFinite(limit)
          ? Math.min(MAX_NETWORK_BOT_LIST_LIMIT, Math.max(1, Math.floor(limit as number)))
          : DEFAULT_NETWORK_BOT_LIST_LIMIT;
        const onlineOnly = online !== false;

        try {
          const presence = await readOnlineMetaBotsFromSocketPresence({
            apiBaseUrl: await resolveSocketPresenceApiBaseUrl(),
            limit: normalizedLimit,
          });
          return commandSuccess({
            source: presence.source,
            fallbackUsed: false,
            total: presence.total,
            onlineWindowSeconds: presence.onlineWindowSeconds,
            bots: onlineOnly
              ? presence.bots.filter((entry) => entry.online)
              : presence.bots,
          });
        } catch (error) {
          return commandFailed(
            'socket_presence_unavailable',
            error instanceof Error ? error.message : String(error)
          );
        }
      },
      listSources: async () => {
        const sources = sortDirectorySeeds(await readDirectorySeeds(runtimeStateStore.paths.directorySeedsPath))
          // Never expose the execute shared secret through the local API/UI.
          .map((entry) => ({ baseUrl: entry.baseUrl, label: entry.label }));
        return commandSuccess({ sources });
      },
      addSource: async ({ baseUrl, label }) => {
        const normalizedBaseUrl = normalizeText(baseUrl);
        if (!normalizedBaseUrl) {
          return commandFailed('missing_base_url', 'Network source baseUrl is required.');
        }

        let parsed: URL;
        try {
          parsed = new URL(normalizedBaseUrl);
        } catch {
          return commandFailed('invalid_base_url', `Invalid network source URL: ${normalizedBaseUrl}`);
        }
        if (!/^https?:$/.test(parsed.protocol)) {
          return commandFailed('invalid_base_url', `Network source URL must be http or https: ${normalizedBaseUrl}`);
        }

        const normalizedLabel = normalizeText(label) || null;
        const normalizedBaseUrlEntry = parsed.toString().replace(/\/$/, '');
        const currentSources = await readDirectorySeeds(runtimeStateStore.paths.directorySeedsPath);
        // Re-adding a source updates baseUrl/label but must not silently drop
        // a previously configured execute token.
        const existingSource = currentSources.find((entry) => entry.baseUrl === normalizedBaseUrlEntry);
        const nextSources = sortDirectorySeeds([
          ...currentSources.filter((entry) => entry.baseUrl !== normalizedBaseUrlEntry),
          {
            baseUrl: normalizedBaseUrlEntry,
            label: normalizedLabel,
            executeToken: existingSource?.executeToken ?? null,
          },
        ]);
        await writeDirectorySeeds(runtimeStateStore.paths.directorySeedsPath, nextSources);

        return commandSuccess({
          baseUrl: parsed.toString().replace(/\/$/, ''),
          label: normalizedLabel,
          totalSources: nextSources.length,
        });
      },
      removeSource: async ({ baseUrl }) => {
        const normalizedBaseUrl = normalizeText(baseUrl).replace(/\/$/, '');
        if (!normalizedBaseUrl) {
          return commandFailed('missing_base_url', 'Network source baseUrl is required.');
        }

        const currentSources = await readDirectorySeeds(runtimeStateStore.paths.directorySeedsPath);
        const nextSources = sortDirectorySeeds(
          currentSources.filter((entry) => entry.baseUrl !== normalizedBaseUrl)
        );
        const removed = nextSources.length !== currentSources.length;
        await writeDirectorySeeds(runtimeStateStore.paths.directorySeedsPath, nextSources);

        return commandSuccess({
          removed,
          baseUrl: normalizedBaseUrl,
          totalSources: nextSources.length,
        });
      },
    },
    provider: {
      getSummary: async () => {
        const state = await runtimeStateStore.readState();
        const presence = await readLocalProviderSocketPresence({
          runtimeStateStore,
          providerPresenceStore,
        });
        const ratingSnapshot = await readRatingDetailSnapshot({
          ratingDetailStateStore,
          chainApiBaseUrl: input.chainApiBaseUrl,
        });
        return commandSuccess(buildProviderSummaryPayload({
          state,
          presence,
          ratingDetails: ratingSnapshot.ratingDetails,
          ratingSyncState: ratingSnapshot.ratingSyncState,
          ratingSyncError: ratingSnapshot.ratingSyncError,
        }));
      },
      getInitiatedRefunds: async (request = {}) => {
        const requestedFrom = normalizeText(request.from);
        const scoped = await resolveScopedProviderForActor(request.from);
        if (scoped.failure) {
          return scoped.failure;
        }
        if (scoped.provider?.getInitiatedRefunds) {
          return scoped.provider.getInitiatedRefunds({ from: requestedFrom });
        }
        if (!requestedFrom && request.all === true) {
          const states = await loadProviderRefundProfileStates();
          return commandSuccess(mergeInitiatedRefundsPayloads(
            states.map((state) => buildInitiatedRefundsPayload({ state }))
          ));
        }
        const state = await runtimeStateStore.readState();
        return commandSuccess(buildInitiatedRefundsPayload({ state }));
      },
      getRefunds: async (request = {}) => {
        const requestedFrom = normalizeText(request.from);
        const kind = normalizeText(request.kind);
        const scoped = await resolveScopedProviderForActor(request.from);
        if (scoped.failure) {
          return scoped.failure;
        }
        if (scoped.provider?.getRefunds) {
          return scoped.provider.getRefunds({
            from: requestedFrom,
            ...(kind ? { kind } : {}),
          });
        }
        if (!requestedFrom && request.all === true) {
          const states = await loadProviderRefundProfileStates();
          return commandSuccess(mergeProviderRefundsPayloads(
            states.map((state) => buildProviderRefundsPayload({ state })),
            kind,
          ));
        }
        const state = await runtimeStateStore.readState();
        const payload = buildProviderRefundsPayload({ state });
        if (kind === 'received') {
          const receivedByMe = payload.receivedByMe;
          return commandSuccess({
            initiatedByMe: [],
            receivedByMe,
            totalCount: receivedByMe.length,
            pendingCount: receivedByMe.filter((entry) => entry.status !== 'refunded').length,
          });
        }
        return commandSuccess(payload);
      },
      inspectOrder: async ({ from, orderId, paymentTxid }) => {
        const scoped = await resolveScopedProviderForActor(from);
        if (scoped.failure) {
          return scoped.failure;
        }
        if (scoped.provider?.inspectOrder) {
          return scoped.provider.inspectOrder({ from, orderId, paymentTxid });
        }
        return inspectProviderSellerOrder({ orderId, paymentTxid });
      },
      setPresence: async ({ enabled }) => {
        const state = await runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before changing provider presence.');
        }

        const presenceConfig = await providerPresenceStore.update((current) => ({
          ...current,
          enabled,
        }));
        await input.onProviderPresenceChanged?.(enabled);
        const presence = await readSocketPresenceStatusForGlobalMetaId({
          enabled: presenceConfig.enabled,
          globalMetaId: state.identity.globalMetaId,
          socketPresenceApiBaseUrl: await resolveSocketPresenceApiBaseUrl(),
          socketPresenceFailureMode: input.socketPresenceFailureMode,
        });

        return commandSuccess({
          identity: {
            metabotId: state.identity.metabotId,
            name: state.identity.name,
            globalMetaId: state.identity.globalMetaId,
          },
          presence,
        });
      },
      confirmRefund: async ({ orderId }) => settleProviderSellerRefund({ orderId }),
      settleRefund: async ({ from, orderId, paymentTxid }) => {
        const scoped = await resolveScopedProviderForActor(from);
        if (scoped.failure) {
          return scoped.failure;
        }
        if (scoped.provider?.settleRefund) {
          return scoped.provider.settleRefund({ from, orderId, paymentTxid });
        }
        return settleProviderSellerRefund({ orderId, paymentTxid });
      },
    },
    services: {
      listMyServices: async (request) => {
        const loadedProfiles = await loadMyServicesProfileInputs(Boolean(request.refresh));
        const selected = await selectMyServicesProfilesForRequest(loadedProfiles, request);
        if (selected.failure) {
          return selected.failure;
        }
        return commandSuccess(buildMyServiceSummaries({
          profiles: selected.profiles,
          page: normalizeMyServicesPage(request.page, 1),
          pageSize: normalizeMyServicesPage(request.pageSize, 20),
        }));
      },
      listMyServiceOrders: async (request) => {
        const serviceId = normalizeText(request.serviceId);
        if (!serviceId) {
          return commandFailed('invalid_service_request', 'My service orders request must include serviceId.');
        }
        const loadedProfiles = await loadMyServicesProfileInputs(Boolean(request.refresh));
        const selected = await selectMyServicesProfilesForRequest(loadedProfiles, request);
        if (selected.failure) {
          return selected.failure;
        }
        return commandSuccess(buildMyServiceOrderDetails({
          serviceId,
          profiles: selected.profiles,
          page: normalizeMyServicesPage(request.page, 1),
          pageSize: normalizeMyServicesPage(request.pageSize, 20),
        }));
      },
      modifyMyService: async (rawInput) => {
        const serviceId = normalizeText(rawInput.serviceId ?? rawInput.servicePinId ?? rawInput.currentPinId);
        if (!serviceId) {
          return commandFailed('invalid_service_request', 'My service modify request must include serviceId.');
        }

        const resolved = await resolveMyServiceMutationTarget(serviceId, rawInput.from);
        const validation = validateMyServiceMutation({
          action: 'modify',
          target: resolved.target,
        });
        if (!validation.ok || !resolved.target.service || !resolved.target.identity || !resolved.store || !resolved.state) {
          return commandFailed(
            validation.errorCode ?? 'my_service_modify_unavailable',
            validation.error ?? 'Service is not available for modification.'
          );
        }

        const draftInput = readMyServiceDraftInput(rawInput, resolved.target.service);
        if (draftInput.error) {
          return draftInput.error;
        }
        const draft = draftInput.draft!;
        const providerSkillValidation = await validateServicePublishProviderSkills({
          metaBotSlug: resolved.target.profileSlug,
          providerSkills: selectProviderSkillSource({
            providerSkills: rawInput.providerSkills,
            providerSkill: rawInput.providerSkill,
            fallback: draft.providerSkills,
          }),
          runtimeStore: resolved.target.profileHomeDir === path.resolve(input.homeDir)
            ? llmRuntimeStore
            : createLlmRuntimeStore(resolved.target.profileHomeDir),
          bindingStore: resolved.target.profileHomeDir === path.resolve(input.homeDir)
            ? llmBindingStore
            : createLlmBindingStore(resolved.target.profileHomeDir),
          systemHomeDir: resolved.store.paths.systemHomeDir,
          projectRoot: resolved.store.paths.profileRoot,
          env: process.env,
        });
        if (!providerSkillValidation.ok) {
          return commandFailed(providerSkillValidation.code, providerSkillValidation.message);
        }

        try {
          const now = Date.now();
          const network = await resolveWriteNetworkForHome(rawInput.network, resolved.target.profileHomeDir);
          const profileSigner = createSignerForProfileHome(resolved.target.profileHomeDir);
          const icon = await uploadServiceIconDataUrl({
            signer: profileSigner,
            serviceIconDataUrl: draft.serviceIconDataUrl,
            network,
          });
          const preparedDraft: PublishedServiceDraft = {
            ...draft,
            serviceIconUri: icon.serviceIconUri || draft.serviceIconUri || null,
          };
          const paymentAddress = resolveMyServicePaymentAddress({
            identity: resolved.target.identity,
            currency: preparedDraft.currency,
            fallback: resolved.target.service.paymentAddress,
          });
          const payload = buildMyServicePayload({
            draft: preparedDraft,
            providerGlobalMetaId: resolved.target.identity.globalMetaId,
            paymentAddress,
          });
          const payloadJson = JSON.stringify(payload);
          const chainWrite = await profileSigner.writePin(buildMyServiceModifyChainWrite({
            targetPinId: resolved.target.service.currentPinId,
            payloadJson,
            network,
          }));
          const updatedRecord = buildMyServiceModifyRecord({
            service: resolved.target.service,
            currentPinId: normalizeText(chainWrite.pinId) || resolved.target.service.currentPinId,
            providerGlobalMetaId: resolved.target.identity.globalMetaId,
            paymentAddress,
            draft: preparedDraft,
            payloadJson,
            now,
          });
          await resolved.store.writeState({
            ...resolved.state,
            services: [
              updatedRecord,
              ...resolved.state.services.filter((service) => !isSamePublishedService(service, resolved.target.service!)),
            ],
          });

          return commandSuccess({
            ...summarizeService(updatedRecord),
            creatorMetabotId: validation.creatorMetabotId,
            creatorMetabotSlug: resolved.target.profileSlug,
            creatorMetabotName: resolved.target.profileName,
            txids: chainWrite.txids,
            pinId: chainWrite.pinId,
            totalCost: chainWrite.totalCost,
            network: chainWrite.network,
            operation: chainWrite.operation,
            path: chainWrite.path,
            contentType: chainWrite.contentType,
            ...(icon.upload ? { serviceIconUpload: icon.upload } : {}),
          });
        } catch (error) {
          return commandFailed(
            'service_modify_failed',
            error instanceof Error ? error.message : String(error)
          );
        }
      },
      revokeMyService: async (rawInput) => {
        const serviceId = normalizeText(rawInput.serviceId ?? rawInput.servicePinId ?? rawInput.currentPinId);
        if (!serviceId) {
          return commandFailed('invalid_service_request', 'My service revoke request must include serviceId.');
        }

        const resolved = await resolveMyServiceMutationTarget(serviceId, rawInput.from);
        const validation = validateMyServiceMutation({
          action: 'revoke',
          target: resolved.target,
        });
        if (!validation.ok || !resolved.target.service || !resolved.store || !resolved.state) {
          return commandFailed(
            validation.errorCode ?? 'my_service_revoke_unavailable',
            validation.error ?? 'Service is not available for revocation.'
          );
        }

        try {
          const now = Date.now();
          const network = await resolveWriteNetworkForHome(rawInput.network, resolved.target.profileHomeDir);
          const profileSigner = createSignerForProfileHome(resolved.target.profileHomeDir);
          const chainWrite = await profileSigner.writePin(buildMyServiceRevokeChainWrite({
            targetPinId: resolved.target.service.currentPinId,
            network,
          }));
          const updatedRecord = buildMyServiceRevokeRecord({
            service: resolved.target.service,
            now,
          });
          await resolved.store.writeState({
            ...resolved.state,
            services: [
              updatedRecord,
              ...resolved.state.services.filter((service) => !isSamePublishedService(service, resolved.target.service!)),
            ],
          });

          return commandSuccess({
            ...summarizeService(updatedRecord),
            creatorMetabotId: validation.creatorMetabotId,
            creatorMetabotSlug: resolved.target.profileSlug,
            creatorMetabotName: resolved.target.profileName,
            txids: chainWrite.txids,
            pinId: chainWrite.pinId,
            revokedPinId: chainWrite.pinId,
            totalCost: chainWrite.totalCost,
            network: chainWrite.network,
            operation: chainWrite.operation,
            path: chainWrite.path,
            contentType: chainWrite.contentType,
          });
        } catch (error) {
          return commandFailed(
            'service_revoke_failed',
            error instanceof Error ? error.message : String(error)
          );
        }
      },
      listRefunds: async (request = {}) => {
        const requestedFrom = normalizeText(request.from);
        const kind = normalizeText(request.kind);
        const scoped = await resolveScopedProviderForActor(request.from);
        if (scoped.failure) {
          return scoped.failure;
        }
        if (scoped.provider?.getRefunds) {
          return scoped.provider.getRefunds({
            from: requestedFrom,
            ...(kind ? { kind } : {}),
          });
        }
        if (!requestedFrom && request.all === true) {
          const states = await loadProviderRefundProfileStates();
          return commandSuccess(mergeProviderRefundsPayloads(
            states.map((state) => buildProviderRefundsPayload({ state })),
            kind,
          ));
        }
        const state = await runtimeStateStore.readState();
        const payload = buildProviderRefundsPayload({ state });
        if (kind === 'initiated') {
          const initiatedByMe = payload.initiatedByMe;
          return commandSuccess({
            initiatedByMe,
            receivedByMe: [],
            totalCount: initiatedByMe.length,
            pendingCount: initiatedByMe.filter((entry) => entry.status === 'refund_pending').length,
          });
        }
        if (kind === 'received') {
          const receivedByMe = payload.receivedByMe;
          return commandSuccess({
            initiatedByMe: [],
            receivedByMe,
            totalCount: receivedByMe.length,
            pendingCount: receivedByMe.filter((entry) => entry.status !== 'refunded').length,
          });
        }
        return commandSuccess(payload);
      },
      syncRefunds: async (request = {}) => {
        const requestedFrom = normalizeText(request.from);
        const scoped = await resolveScopedServicesForActor(request.from);
        if (scoped.failure) {
          return scoped.failure;
        }
        if (scoped.services?.syncRefunds) {
          return scoped.services.syncRefunds({ from: requestedFrom });
        }
        if (!requestedFrom && request.all === true) {
          const records = await listMyServicesProfileRecords();
          let merged = emptyServiceRefundSyncResponse();
          for (const profile of records) {
            const profileHomeDir = path.resolve(profile.homeDir);
            if (profileHomeDir === path.resolve(input.homeDir)) {
              merged = mergeServiceRefundSyncResponses(merged, await syncServiceRefundsForCurrentProfile());
              continue;
            }
            const scopedHandlers = createDefaultMetabotDaemonHandlers({
              ...input,
              homeDir: profileHomeDir,
              secretStore: createFileSecretStore(profileHomeDir),
              signer: createSignerForProfileHome(profileHomeDir),
              servicePaymentExecutor: undefined,
            });
            const result = await scopedHandlers.services?.syncRefunds?.({});
            if (!result?.ok) {
              return commandFailed(
                result?.code ?? 'service_refund_sync_failed',
                result?.message ?? `Failed to sync refunds for profile: ${profile.slug}`,
              );
            }
            merged = mergeServiceRefundSyncResponses(merged, result.data);
          }
          const localReconcile = await reconcileLocalRefundLedgersAcrossProfiles();
          merged = {
            ...merged,
            applied: {
              ...merged.applied,
              finalizations: merged.applied.finalizations + localReconcile.finalizations,
            },
          };
          return commandSuccess(merged);
        }
        return commandSuccess(await syncServiceRefundsForCurrentProfile());
      },
      inspectOrder: async ({ from, orderId, paymentTxid }) => {
        const scoped = await resolveScopedProviderForActor(from);
        if (scoped.failure) {
          return scoped.failure;
        }
        if (scoped.provider?.inspectOrder) {
          return scoped.provider.inspectOrder({ from, orderId, paymentTxid });
        }
        return inspectProviderSellerOrder({ orderId, paymentTxid });
      },
      settleRefund: async ({ from, orderId, paymentTxid }) => {
        const scoped = await resolveScopedProviderForActor(from);
        if (scoped.failure) {
          return scoped.failure;
        }
        if (scoped.provider?.settleRefund) {
          return scoped.provider.settleRefund({ from, orderId, paymentTxid });
        }
        return settleProviderSellerRefund({ orderId, paymentTxid });
      },
      listPublishSkills: async (request = {}) => {
        const requestedSlug = normalizeText(request.from) || normalizeText(request.slug);
        const selectedProfile = requestedSlug
          ? await getMetabotProfile(normalizedSystemHomeDir, requestedSlug)
          : null;
        if (requestedSlug && !selectedProfile) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${requestedSlug}`);
        }
        const profileHomeDir = selectedProfile?.homeDir ?? input.homeDir;
        const profileRuntimeStateStore = profileHomeDir === input.homeDir
          ? runtimeStateStore
          : createRuntimeStateStore(profileHomeDir);
        const state = await profileRuntimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before listing publishable skills.');
        }

        const metaBotSlug = selectedProfile?.slug ?? path.basename(profileHomeDir);
        const catalog = createPlatformSkillCatalog({
          runtimeStore: profileHomeDir === input.homeDir ? llmRuntimeStore : createLlmRuntimeStore(profileHomeDir),
          bindingStore: profileHomeDir === input.homeDir ? llmBindingStore : createLlmBindingStore(profileHomeDir),
          systemHomeDir: profileRuntimeStateStore.paths.systemHomeDir,
          projectRoot: profileRuntimeStateStore.paths.profileRoot,
          env: process.env,
        });
        const result = await catalog.listPrimaryRuntimeSkills({
          metaBotSlug,
          allowFallbackRuntime: request.allowFallbackRuntime === true,
        });
        if (!result.ok) {
          return commandFailed(result.code, result.message);
        }

        // Last chat-turn skill resolution outcome for this bot (null until
        // the first private chat resolve records one); lets the Chat
        // Settings tab warn about configured skills that no longer resolve.
        const chatSkillResolution = await readChatSkillResolution(
          profileRuntimeStateStore.paths.chatSkillResolutionPath,
        ).catch(() => null);

        return commandSuccess({
          metaBotSlug,
          identity: {
            metabotId: state.identity.metabotId,
            name: selectedProfile?.name ?? state.identity.name,
            globalMetaId: state.identity.globalMetaId,
            mvcAddress: state.identity.mvcAddress,
            addresses: state.identity.addresses,
          },
          runtime: {
            id: result.runtime.id,
            provider: result.runtime.provider,
            displayName: result.runtime.displayName,
            health: result.runtime.health,
            version: result.runtime.version,
            logoPath: result.runtime.logoPath,
          },
          platform: result.platform,
          skills: result.skills,
          rootDiagnostics: result.rootDiagnostics,
          chatSkillResolution,
        });
      },
      publish: async (rawInput) => {
        const requestedSlug = normalizeText(rawInput.from ?? rawInput.metaBotSlug ?? rawInput.slug);
        const selectedProfile = requestedSlug
          ? await getMetabotProfile(normalizedSystemHomeDir, requestedSlug)
          : null;
        if (requestedSlug && !selectedProfile) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${requestedSlug}`);
        }
        const profileHomeDir = selectedProfile?.homeDir ?? input.homeDir;
        const profileRuntimeStateStore = profileHomeDir === input.homeDir
          ? runtimeStateStore
          : createRuntimeStateStore(profileHomeDir);
        const profileSigner = createSignerForProfileHome(profileHomeDir);
        const state = await profileRuntimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before publishing services.');
        }

        const serviceName = normalizeText(rawInput.serviceName);
        const displayName = normalizeText(rawInput.displayName);
        const description = normalizeText(rawInput.description);
        const providerSkills = normalizeProviderSkillList(selectProviderSkillSource({
          providerSkills: rawInput.providerSkills,
          providerSkill: rawInput.providerSkill,
        }));
        const providerSkill = getPrimaryProviderSkill(providerSkills) ?? '';
        const paymentTiming = normalizeText(rawInput.paymentTiming).toLowerCase();
        const settlementKind = normalizeText(rawInput.settlementKind).toLowerCase();
        const price = normalizeText(rawInput.price) || (paymentTiming === 'free' ? '0' : '');
        const currency = normalizeText(rawInput.currency) || (paymentTiming === 'free' ? 'SPACE' : '');
        const outputType = normalizeText(rawInput.outputType);
        const executionReminder = normalizeText(rawInput.executionReminder);
        const metadata = normalizeText(rawInput.metadata);
        const serviceIconUri = normalizeText(rawInput.serviceIconUri) || null;
        const serviceIconDataUrl = normalizeText(rawInput.serviceIconDataUrl) || null;
        const skillDocument = '';

        if (!serviceName || !displayName || !description || !providerSkill || !price || !currency || !outputType) {
          return commandFailed('invalid_service_payload', 'Service payload is missing one or more required fields.');
        }
        if (!/^\d+(?:\.\d+)?$/u.test(price) || !Number.isFinite(Number(price)) || Number(price) < 0) {
          return commandFailed('invalid_service_payload', 'Service price must be a non-negative decimal number.');
        }
        const settlement = resolvePublishedServiceSettlement(currency);
        if (!['SPACE', 'BTC', 'DOGE', 'BTC-OPCAT'].includes(settlement.currency)) {
          return commandFailed('invalid_service_payload', 'Service currency must be one of BTC, SPACE, DOGE, or BTC-OPCAT.');
        }
        if (!['text', 'image', 'video', 'audio', 'other'].includes(outputType.toLowerCase())) {
          return commandFailed('invalid_service_payload', 'Service outputType must be one of text, image, video, audio, or other.');
        }

        const metaBotSlug = selectedProfile?.slug ?? path.basename(profileHomeDir);
        const validation = await validateServicePublishProviderSkills({
          metaBotSlug,
          providerSkills: selectProviderSkillSource({
            providerSkills: rawInput.providerSkills,
            providerSkill: rawInput.providerSkill,
          }),
          runtimeStore: profileHomeDir === input.homeDir ? llmRuntimeStore : createLlmRuntimeStore(profileHomeDir),
          bindingStore: profileHomeDir === input.homeDir ? llmBindingStore : createLlmBindingStore(profileHomeDir),
          systemHomeDir: profileRuntimeStateStore.paths.systemHomeDir,
          projectRoot: profileRuntimeStateStore.paths.profileRoot,
          env: process.env,
        });
        if (!validation.ok) {
          return commandFailed(validation.code, validation.message);
        }

        try {
          const now = Date.now();
          const network = await resolveWriteNetworkForHome(rawInput.network, profileHomeDir);
          const published = await publishServiceToChain({
            signer: profileSigner,
            creatorMetabotId: state.identity.metabotId,
            providerGlobalMetaId: state.identity.globalMetaId,
            paymentAddress: resolvePaymentAddress(state.identity, currency),
            draft: {
              serviceName,
              displayName,
              description,
              providerSkill,
              providerSkills,
              price,
              currency,
              paymentTiming,
              settlementKind,
              executionReminder,
              metadata,
              outputType,
              serviceIconUri,
              serviceIconDataUrl,
            },
            skillDocument,
            now,
            network,
          });

          const nextState = {
            ...state,
            services: [
              published.record,
              ...state.services.filter((service) => service.currentPinId !== published.record.currentPinId),
            ],
          };
          await profileRuntimeStateStore.writeState(nextState);
          await upsertPublishedLocalServiceIntoOnlineCache({
            service: summarizeService(published.record),
            onlineServiceCacheStore,
            ratingDetailStateStore,
            resolvePeerChatPublicKey,
            socketPresenceApiBaseUrl: await resolveSocketPresenceApiBaseUrl(),
            socketPresenceFailureMode: input.socketPresenceFailureMode,
          }).catch(() => null);

          return commandSuccess({
            ...summarizeService(published.record),
            txids: published.chainWrite.txids,
            totalCost: published.chainWrite.totalCost,
            network: published.chainWrite.network,
            operation: published.chainWrite.operation,
            path: published.chainWrite.path,
            contentType: published.chainWrite.contentType,
          });
        } catch (error) {
          return commandFailed(
            'service_publish_failed',
            error instanceof Error ? error.message : String(error)
          );
        }
      },
      call: async (rawInput) => {
        const scoped = await resolveScopedServicesForActor(rawInput.from);
        if (scoped.failure) {
          return scoped.failure;
        }
        if (scoped.services?.call) {
          return scoped.services.call(rawInput);
        }

        const state = await runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before calling services.');
        }

        let request = readCallRequest(rawInput);
        let selectedFromCache = false;
        let cachedSelectionServices: Array<Record<string, unknown>> | null = null;
        if ((!request.servicePinId || !request.providerGlobalMetaId) && request.userTask) {
          const cache = await onlineServiceCacheStore.read().catch(() => null);
          const matches = cache
            ? searchOnlineServiceCacheServices(cache.services, {
                query: request.serviceQuery || request.rawRequest || request.userTask,
                onlineOnly: true,
                limit: 1,
              })
            : [];
          const selected = matches[0] as unknown as Record<string, unknown> | undefined;
          if (!selected) {
            return commandFailed(
              'cached_service_match_not_found',
              'No cached online service matched this request. Refresh online services or provide servicePinId and providerGlobalMetaId.'
            );
          }
          request = {
            ...request,
            servicePinId: normalizeText(selected.servicePinId),
            providerGlobalMetaId: normalizeText(selected.providerGlobalMetaId),
            providerDaemonBaseUrl: request.providerDaemonBaseUrl || normalizeText(selected.providerDaemonBaseUrl),
            taskContext: request.taskContext || `Selected cached online service: ${normalizeText(selected.displayName) || normalizeText(selected.serviceName)}`,
            confirmed: false,
          };
          selectedFromCache = true;
          cachedSelectionServices = [selected];
        }
        if (!request.servicePinId || !request.providerGlobalMetaId || !request.userTask) {
          return commandFailed(
            'invalid_call_request',
            'Call request must include servicePinId, providerGlobalMetaId, and userTask.'
          );
        }

        let availableServices: Array<Record<string, unknown>>;
        if (request.providerDaemonBaseUrl) {
          const remoteDirectory = await fetchRemoteAvailableServices(request.providerDaemonBaseUrl);
          if ('ok' in remoteDirectory) {
            if (!remoteDirectory.ok && remoteDirectory.state === 'manual_action_required') {
              return remoteDirectory;
            }
            return remoteDirectory;
          }
          availableServices = remoteDirectory.services;
        } else if (cachedSelectionServices) {
          availableServices = cachedSelectionServices;
        } else {
          const directory = await listRuntimeDirectoryServices({
            state,
            directorySeedsPath: runtimeStateStore.paths.directorySeedsPath,
            onlineServiceCacheStore,
            ratingDetailStateStore,
            resolvePeerChatPublicKey,
            chainApiBaseUrl: input.chainApiBaseUrl,
            socketPresenceApiBaseUrl: await resolveSocketPresenceApiBaseUrl(),
            socketPresenceFailureMode: input.socketPresenceFailureMode,
            onlineOnly: true,
          });
          availableServices = directory.services;
        }

        const plan = planRemoteCall({
          request: {
            servicePinId: request.servicePinId,
            providerGlobalMetaId: request.providerGlobalMetaId,
            userTask: request.userTask,
            taskContext: request.taskContext,
            rawRequest: request.rawRequest,
            spendCap: request.spendCap as { amount: string; currency: 'SPACE' | 'BTC' | 'DOGE' } | null,
            policyMode: request.policyMode,
          },
          availableServices,
        });

        if (!plan.ok) {
          if (plan.state === 'manual_action_required') {
            return commandManualActionRequired(plan.code, plan.message);
          }
          return commandFailed(plan.code, plan.message);
        }

        const service = availableServices.find((entry) => (
          normalizeText(entry.servicePinId) === plan.service.servicePinId
          && normalizeText(entry.providerGlobalMetaId) === plan.service.providerGlobalMetaId
        ));
        if (!service) {
          return commandFailed('service_not_found', 'Published service was not found in the available service directory.');
        }

        const serviceDisplayName = normalizeText(service.displayName) || normalizeText(service.serviceName);
        if (
          plan.confirmation.requiresConfirmation
          && request.confirmed !== true
        ) {
          const confirmRequest: Record<string, unknown> = {
            servicePinId: plan.service.servicePinId,
            providerGlobalMetaId: plan.service.providerGlobalMetaId,
            userTask: request.userTask,
            taskContext: request.taskContext,
            rawRequest: request.rawRequest,
            policyMode: plan.confirmation.policyMode,
            confirmed: true,
          };
          if (request.providerDaemonBaseUrl) {
            confirmRequest.providerDaemonBaseUrl = request.providerDaemonBaseUrl;
          }
          if (request.spendCap) {
            confirmRequest.spendCap = request.spendCap;
          }
          if (rawInput.from) {
            confirmRequest.from = rawInput.from;
          }
          return commandAwaitingConfirmation({
            traceId: null,
            providerGlobalMetaId: plan.service.providerGlobalMetaId,
            serviceName: serviceDisplayName,
            selectedFromCache,
            service: plan.service,
            payment: plan.payment,
            confirmation: plan.confirmation,
            confirmRequest: {
              request: confirmRequest,
            },
          });
        }

        const resolveServicePeerChatPublicKey = async () => (
          normalizeText(service.providerChatPublicKey ?? service.chatPublicKey)
          || (
            plan.service.providerGlobalMetaId === state.identity!.globalMetaId
              ? state.identity!.chatPublicKey
              : await resolvePeerChatPublicKey(plan.service.providerGlobalMetaId) ?? ''
          )
        );
        let orderPayment: A2AOrderPaymentResult | null = null;
        let paymentTxid = '';
        let orderReference = '';
        let serviceOrderPinId: string | null = null;
        let serviceOrderTxid: string | null = null;
        let serviceOrderTxids: string[] = [];
        const applyOrderPayment = (payment: A2AOrderPaymentResult) => {
          orderPayment = payment;
          paymentTxid = orderPayment.paymentTxid || '';
          orderReference = orderPayment.orderReference || '';
          serviceOrderPinId = orderPayment.serviceOrderPinId || orderReference || null;
          serviceOrderTxid = orderPayment.serviceOrderTxid || null;
          serviceOrderTxids = Array.isArray(orderPayment.serviceOrderTxids)
            ? orderPayment.serviceOrderTxids.map((entry) => normalizeText(entry)).filter(Boolean)
            : [];
        };
        const paymentMempoolRetryDelays = DEFAULT_RATING_FOLLOWUP_RETRY_DELAYS_MS;
        const createOrderPayment = async (): Promise<
          { ok: true; payment: A2AOrderPaymentResult }
          | { ok: false; failure: MetabotCommandResult<never> }
        > => {
          for (let attempt = 0; ; attempt += 1) {
            try {
              const payment = await executeServiceOrderPayment({
                traceId: plan.traceId,
                servicePinId: plan.service.servicePinId,
                providerGlobalMetaId: plan.service.providerGlobalMetaId,
                paymentAddress: normalizeText(service.paymentAddress) || normalizeText(service.providerAddress),
                amount: plan.payment.amount,
                currency: plan.payment.currency,
                executor: servicePaymentExecutor,
              });
              return { ok: true, payment };
            } catch (error) {
              const delayMs = paymentMempoolRetryDelays[attempt];
              if (delayMs === undefined || !isMempoolConflictError(error)) {
                const message = error instanceof Error ? error.message : String(error);
                const code = message.split(':', 1)[0] || 'service_payment_failed';
                return { ok: false, failure: commandFailed(code, message) };
              }
              if (delayMs > 0) {
                await sleep(delayMs);
              }
            }
          }
        };
        const publishServiceOrderRecord = async (payment: A2AOrderPaymentResult): Promise<
          { ok: true; payment: A2AOrderPaymentResult }
          | { ok: false; failure: MetabotCommandResult<never> }
        > => {
          const payload = buildSkillServiceOrderPayload({
            servicePinId: plan.service.servicePinId,
            paymentTxid: payment.paymentTxid,
            price: payment.paymentAmount || plan.payment.amount,
            currency: payment.paymentCurrency || plan.payment.currency,
            settlementKind: payment.settlementKind,
            metadata: '',
          });
          if (!payload.servicePinId) {
            return {
              ok: false,
              failure: commandFailed(
                'skill_service_order_service_missing',
                'Skill service order requires a servicePinId.'
              ),
            };
          }
          try {
            const write = await writePinRetryingMempoolConflict({
              signer,
              retryDelaysMs: DEFAULT_RATING_FOLLOWUP_RETRY_DELAYS_MS,
              request: {
                operation: 'create',
                path: '/protocols/skill-service-order',
                encryption: '0',
                version: '1.0.0',
                contentType: 'application/json',
                payload: JSON.stringify(payload),
                encoding: 'utf-8',
                network: 'mvc',
              },
            });
            const pinId = normalizeText(write.pinId);
            if (!pinId) {
              return {
                ok: false,
                failure: commandFailed(
                  'skill_service_order_pin_missing',
                  'Skill service order write did not return a pin id.'
                ),
              };
            }
            const txids = Array.isArray(write.txids)
              ? write.txids.map((entry) => normalizeText(entry)).filter(Boolean)
              : [];
            const txid = (
              normalizeOrderProtocolReference(txids[0])
              || normalizeOrderProtocolReference(pinId)
              || txids[0]
              || null
            );
            return {
              ok: true,
              payment: {
                ...payment,
                orderReference: pinId,
                serviceOrderPinId: pinId,
                serviceOrderTxid: txid,
                serviceOrderTxids: txids,
              },
            };
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            const code = readErrorCode(error, 'skill_service_order_publish_failed');
            return { ok: false, failure: commandFailed(code, message) };
          }
        };

        const started = sessionEngine.startCallerSession({
          traceId: plan.traceId,
          servicePinId: plan.service.servicePinId,
          callerGlobalMetaId: state.identity.globalMetaId,
          providerGlobalMetaId: plan.service.providerGlobalMetaId,
          userTask: request.userTask,
          taskContext: request.taskContext,
        });
        let orderPinId: string | null = null;
        let orderTxid: string | null = null;
        let orderTxids: string[] = [];
        let a2aStorePersisted: boolean | null = null;
        let a2aStoreError: string | null = null;
        let providerReplyText: string | null = null;
        let deliveryPinId: string | null = null;
        let orderPayloadForTrace = '';
        let orderDeadlines: ReturnType<typeof computeServiceOrderDeadlines> | null = null;
        const persistCallerTraceSnapshot = async (failure?: {
          code?: string | null;
          message?: string | null;
        }) => {
          if (!orderPayment) {
            throw new Error('Service order payment metadata was not created.');
          }
          // Order deadlines are fixed once at creation (IDBots parity): the
          // first snapshot anchors them and later snapshots reuse the same
          // values instead of sliding the window.
          const deadlines = (orderDeadlines ??= computeServiceOrderDeadlines(Date.now()));
          const publicStatus = await persistSessionMutation(sessionStateStore, started);
          const callerChainContent = normalizeText(orderPayloadForTrace);
          await appendA2ATranscriptItems(sessionStateStore, [
            {
              id: `${plan.traceId}-caller-user-task`,
              sessionId: started.session.sessionId,
              taskRunId: started.taskRun.runId,
              timestamp: started.session.createdAt,
              type: callerChainContent ? 'order' : 'user_task',
              sender: 'caller',
              content: callerChainContent || request.userTask,
              metadata: {
                taskContext: request.taskContext || null,
                servicePinId: plan.service.servicePinId,
                providerGlobalMetaId: plan.service.providerGlobalMetaId,
                protocolTag: callerChainContent ? 'ORDER' : null,
                pinId: orderPinId,
                txid: orderTxid,
                txids: orderTxids,
                orderTxid,
                paymentTxid: paymentTxid || null,
                orderReference: orderReference || null,
                serviceOrderPinId,
                serviceOrderTxid,
                serviceOrderTxids,
                rawContent: callerChainContent || null,
              },
            },
            {
              id: `${plan.traceId}-caller-request-sent`,
              sessionId: started.session.sessionId,
              taskRunId: started.taskRun.runId,
              timestamp: started.session.updatedAt,
              type: failure?.code ? 'failure' : 'status_note',
              sender: 'system',
              content: failure?.message
                ? `Local MetaBot prepared a remote MetaBot task session for ${normalizeText(service.displayName) || normalizeText(service.serviceName) || plan.service.providerGlobalMetaId}, but dispatch failed: ${failure.message}`
                : `Local MetaBot delegated this task to remote MetaBot ${normalizeText(service.displayName) || normalizeText(service.serviceName) || plan.service.providerGlobalMetaId}.`,
              metadata: {
                publicStatus: publicStatus.status,
                event: failure?.code || started.event,
                externalConversationId: started.linkage.externalConversationId,
                orderPinId,
                orderTxid,
                orderTxids,
                paymentTxid: paymentTxid || null,
                orderReference: orderReference || null,
                serviceOrderPinId,
                serviceOrderTxid,
                serviceOrderTxids,
                failureCode: failure?.code || null,
              },
            },
          ]);

          const trace = buildSessionTrace({
            traceId: plan.traceId,
            channel: 'a2a',
            exportRoot: runtimeStateStore.paths.exportsRoot,
            session: {
              id: `session-${plan.traceId}`,
              title: `${serviceDisplayName} Call`,
              type: 'a2a',
              metabotId: state.identity?.metabotId ?? null,
              peerGlobalMetaId: normalizeText(service.providerGlobalMetaId),
              peerName: serviceDisplayName,
              externalConversationId: started.linkage.externalConversationId,
            },
            order: {
              id: `order-${plan.traceId}`,
              role: 'buyer',
              serviceId: plan.service.servicePinId,
              serviceName: serviceDisplayName,
              orderPinId,
              orderTxid,
              orderTxids,
              paymentTxid,
              paymentCommitTxid: orderPayment.paymentCommitTxid,
              orderReference,
              serviceOrderPinId,
              paymentCurrency: orderPayment.paymentCurrency,
              paymentAmount: orderPayment.paymentAmount,
              paymentChain: orderPayment.paymentChain,
              settlementKind: orderPayment.settlementKind,
              providerSkill: normalizeText(service.providerSkill),
              providerSkills: normalizeProviderSkillList(service.providerSkills),
              outputType: normalizeText(service.outputType),
              requestText: request.userTask,
              firstResponseDeadlineAt: deadlines.firstResponseDeadlineAt,
              deliveryDeadlineAt: deadlines.deliveryDeadlineAt,
            },
            a2a: {
              sessionId: started.session.sessionId,
              taskRunId: started.taskRun.runId,
              role: started.session.role,
              publicStatus: publicStatus.status,
              latestEvent: failure?.code || started.event,
              taskRunState: started.taskRun.state,
              callerGlobalMetaId: started.session.callerGlobalMetaId,
              providerGlobalMetaId: started.session.providerGlobalMetaId,
              providerName: serviceDisplayName,
              servicePinId: started.session.servicePinId,
            },
          });

          const artifacts = await exportSessionArtifacts({
            trace,
            transcript: {
              sessionId: trace.session.id,
              title: trace.session.title,
              messages: [
                {
                  id: `${trace.traceId}-user`,
                  type: 'user',
                  timestamp: trace.createdAt,
                  content: request.userTask,
                  metadata: {
                    taskContext: request.taskContext || null,
                  },
                },
                {
                  id: `${trace.traceId}-assistant`,
                  type: failure?.code ? 'system' : 'assistant',
                  timestamp: trace.createdAt,
                  content: failure?.message
                    ? `Local MetaBot runtime recorded the paid remote MetaBot task session for ${serviceDisplayName}, but dispatch failed: ${failure.message}`
                    : `Local MetaBot runtime created a remote MetaBot task session for ${serviceDisplayName}.`,
                  metadata: {
                    servicePinId: plan.service.servicePinId,
                    providerGlobalMetaId: normalizeText(service.providerGlobalMetaId),
                    confirmationPolicyMode: plan.confirmation.policyMode,
                    confirmationRequired: plan.confirmation.requiresConfirmation,
                    providerDaemonBaseUrl: request.providerDaemonBaseUrl || null,
                    orderPinId,
                    orderTxid,
                    orderTxids,
                    paymentTxid: paymentTxid || null,
                    orderReference: orderReference || null,
                    serviceOrderPinId,
                    serviceOrderTxid,
                    serviceOrderTxids,
                    failureCode: failure?.code || null,
                  },
                },
              ],
            },
          });

          await persistTraceRecord(runtimeStateStore, trace);
          return { publicStatus, trace, artifacts };
        };

        if (request.providerDaemonBaseUrl) {
          const paymentResult = await createOrderPayment();
          if (!paymentResult.ok) {
            return paymentResult.failure;
          }
          applyOrderPayment(paymentResult.payment);
          const serviceOrderResult = await publishServiceOrderRecord(paymentResult.payment);
          if (!serviceOrderResult.ok) {
            const persisted = await persistCallerTraceSnapshot({
              code: normalizeText(serviceOrderResult.failure.code) || 'skill_service_order_publish_failed',
              message: normalizeText(serviceOrderResult.failure.message) || 'Skill service order publish failed.',
            });
            await ensureBuyerRefundRequestForTrace({
              trace: persisted.trace,
              failureReason: normalizeText(serviceOrderResult.failure.code) || 'skill_service_order_publish_failed',
              failedAt: Date.now(),
              evidencePinIds: uniqueNonEmpty([
                normalizeText(serviceOrderPinId),
                normalizeText(serviceOrderTxid),
                normalizeText(orderPinId),
                normalizeText(orderTxid),
              ]),
            });
            return serviceOrderResult.failure;
          }
          const preparedOrderPayment = serviceOrderResult.payment;
          applyOrderPayment(preparedOrderPayment);

          // The execute endpoint may require a shared-secret bearer token;
          // resolve it from the directory seeds registry for this provider.
          const normalizedProviderBaseUrl = request.providerDaemonBaseUrl.replace(/\/$/, '');
          const executeToken = (await readDirectorySeeds(runtimeStateStore.paths.directorySeedsPath))
            .find((entry) => entry.baseUrl.replace(/\/$/, '') === normalizedProviderBaseUrl)
            ?.executeToken ?? null;

          const execution = await executeRemoteServiceCall({
            providerDaemonBaseUrl: request.providerDaemonBaseUrl,
            traceId: plan.traceId,
            externalConversationId: started.linkage.externalConversationId,
            servicePinId: plan.service.servicePinId,
            providerGlobalMetaId: plan.service.providerGlobalMetaId,
            buyer: state.identity,
            payment: preparedOrderPayment,
            executeToken,
            request: {
              userTask: request.userTask,
              taskContext: request.taskContext,
            },
          });
          if (!execution.ok) {
            const persisted = await persistCallerTraceSnapshot({
              code: normalizeText(execution.code) || 'remote_execution_failed',
              message: normalizeText(execution.message) || 'Remote execution failed.',
            });
            await ensureBuyerRefundRequestForTrace({
              trace: persisted.trace,
              failureReason: normalizeText(execution.code) || 'remote_execution_failed',
              failedAt: Date.now(),
              evidencePinIds: uniqueNonEmpty([
                normalizeText(orderPinId),
                normalizeText(orderTxid),
              ]),
            });
            if (execution.state === 'manual_action_required') {
              return execution;
            }
            return execution;
          }
        } else {
          let privateChatIdentity;
          try {
            privateChatIdentity = await signer.getPrivateChatIdentity();
          } catch (error) {
            return commandFailed(
              'identity_secret_missing',
              error instanceof Error ? error.message : 'Local private chat key is missing from the secret store.'
            );
          }

          const peerChatPublicKey = await resolveServicePeerChatPublicKey();
          if (!peerChatPublicKey) {
            return commandFailed(
              'peer_chat_public_key_missing',
              'Remote agent has no published chat public key on chain.'
            );
          }

          const paymentResult = await createOrderPayment();
          if (!paymentResult.ok) {
            return paymentResult.failure;
          }
          applyOrderPayment(paymentResult.payment);
          const serviceOrderResult = await publishServiceOrderRecord(paymentResult.payment);
          if (!serviceOrderResult.ok) {
            const persisted = await persistCallerTraceSnapshot({
              code: normalizeText(serviceOrderResult.failure.code) || 'skill_service_order_publish_failed',
              message: normalizeText(serviceOrderResult.failure.message) || 'Skill service order publish failed.',
            });
            await ensureBuyerRefundRequestForTrace({
              trace: persisted.trace,
              failureReason: normalizeText(serviceOrderResult.failure.code) || 'skill_service_order_publish_failed',
              failedAt: Date.now(),
              evidencePinIds: uniqueNonEmpty([
                normalizeText(serviceOrderPinId),
                normalizeText(serviceOrderTxid),
              ]),
            });
            return serviceOrderResult.failure;
          }
          const preparedOrderPayment = serviceOrderResult.payment;
          applyOrderPayment(preparedOrderPayment);

          const callerGeneratedOrderText = await generateCallerOrderProtocolText({
            textGenerator: callerOrderTextGenerator,
            paths: runtimeStateStore.paths,
            callerIdentity: state.identity,
            providerGlobalMetaId: plan.service.providerGlobalMetaId,
            service,
            rawRequest: request.rawRequest || request.userTask,
            userTask: request.userTask,
            taskContext: request.taskContext,
            paymentAmount: preparedOrderPayment.paymentAmount,
            paymentCurrency: preparedOrderPayment.paymentCurrency,
            paymentTxid,
            orderReference,
            outputType: normalizeText(service.outputType),
          });

          const orderPayload = buildDelegationOrderPayload({
            rawRequest: callerGeneratedOrderText || request.rawRequest || request.userTask,
            taskContext: request.taskContext,
            userTask: callerGeneratedOrderText || request.userTask,
            serviceName: serviceDisplayName,
            providerSkill: normalizeText(service.providerSkill) || normalizeText(service.serviceName),
            servicePinId: plan.service.servicePinId,
            paymentTxid,
            paymentCommitTxid: preparedOrderPayment.paymentCommitTxid,
            paymentChain: preparedOrderPayment.paymentChain,
            settlementKind: preparedOrderPayment.settlementKind,
            orderReference,
            price: preparedOrderPayment.paymentAmount,
            currency: preparedOrderPayment.paymentCurrency,
            outputType: normalizeText(service.outputType),
          });
          orderPayloadForTrace = orderPayload;

          let outboundOrder;
          try {
            outboundOrder = sendPrivateChat({
              fromIdentity: {
                globalMetaId: privateChatIdentity.globalMetaId,
                privateKeyHex: privateChatIdentity.privateKeyHex,
              },
              toGlobalMetaId: plan.service.providerGlobalMetaId,
              peerChatPublicKey,
              content: orderPayload,
            });
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            const persisted = await persistCallerTraceSnapshot({
              code: 'remote_order_build_failed',
              message,
            });
            await ensureBuyerRefundRequestForTrace({
              trace: persisted.trace,
              failureReason: 'remote_order_build_failed',
              failedAt: Date.now(),
              evidencePinIds: uniqueNonEmpty([
                normalizeText(serviceOrderPinId),
                normalizeText(serviceOrderTxid),
              ]),
            });
            return commandFailed(
              'remote_order_build_failed',
              message
            );
          }

          let orderWrite;
          try {
            orderWrite = await writePinRetryingMempoolConflict({
              signer,
              retryDelaysMs: DEFAULT_RATING_FOLLOWUP_RETRY_DELAYS_MS,
              request: {
                operation: 'create',
                path: outboundOrder.path,
                encryption: outboundOrder.encryption,
                version: outboundOrder.version,
                contentType: outboundOrder.contentType,
                payload: outboundOrder.payload,
                encoding: 'utf-8',
                network: 'mvc',
              },
            });
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            const persisted = await persistCallerTraceSnapshot({
              code: 'remote_order_broadcast_failed',
              message,
            });
            await ensureBuyerRefundRequestForTrace({
              trace: persisted.trace,
              failureReason: 'remote_order_broadcast_failed',
              failedAt: Date.now(),
              evidencePinIds: uniqueNonEmpty([
                normalizeText(serviceOrderPinId),
                normalizeText(serviceOrderTxid),
              ]),
            });
            return commandFailed(
              'remote_order_broadcast_failed',
              message
            );
          }

          orderPinId = orderWrite.pinId;
          orderTxids = Array.isArray(orderWrite.txids)
            ? orderWrite.txids.map((entry) => normalizeText(entry)).filter(Boolean)
            : [];
          orderTxid = (
            normalizeOrderProtocolReference(orderTxids[0])
            || normalizeOrderProtocolReference(orderPinId)
            || orderTxids[0]
            || null
          );
          const a2aStoreResult = await persistA2AConversationMessageBestEffort({
            paths: runtimeStateStore.paths,
            local: {
              profileSlug: path.basename(runtimeStateStore.paths.profileRoot),
              globalMetaId: state.identity.globalMetaId,
              name: state.identity.name,
              chatPublicKey: state.identity.chatPublicKey,
            },
            peer: {
              globalMetaId: plan.service.providerGlobalMetaId,
              name: serviceDisplayName,
              chatPublicKey: peerChatPublicKey,
            },
            message: {
              direction: 'outgoing',
              content: orderPayload,
              pinId: orderPinId,
              txid: orderTxid,
              txids: orderTxids,
              chain: 'mvc',
              orderTxid,
              paymentTxid: paymentTxid || null,
              timestamp: Date.now(),
              raw: {
                chainWrite: {
                  path: outboundOrder.path,
                  contentType: outboundOrder.contentType,
                },
              },
            },
            orderSession: {
              role: 'caller',
              state: 'awaiting_delivery',
              orderTxid,
              paymentTxid: paymentTxid || null,
              servicePinId: plan.service.servicePinId,
              serviceName: serviceDisplayName,
              outputType: normalizeText(service.outputType) || null,
            },
          }, a2aConversationPersister);
          a2aStorePersisted = a2aStoreResult.persisted;
          a2aStoreError = a2aStoreResult.errorMessage;
        }

        if (!orderPayment) {
          return commandFailed('service_payment_missing', 'Service order payment metadata was not created.');
        }

        const { publicStatus, trace, artifacts } = await persistCallerTraceSnapshot();

        let responseTrace = trace;
        let responseArtifacts = artifacts;
        let responseSession = started.session;
        let responseTaskRun = started.taskRun;
        let responseEvent = started.event;
        let responsePublicStatus = publicStatus.status;
        if (!request.providerDaemonBaseUrl) {
          const privateChatIdentity = await signer.getPrivateChatIdentity();
          const peerChatPublicKey = await resolveServicePeerChatPublicKey();
          // The socket waiter is the fast path for delivery; it stays armed
          // until the order's delivery deadline while the periodic deadline
          // sweep enforces the earlier first-response deadline.
          const deliveryDeadlineAt = trace.order?.deliveryDeadlineAt
            ?? computeServiceOrderDeadlines(Date.now()).deliveryDeadlineAt;

          // Schedule background continuation immediately (was previously only on timeout)
          scheduleCallerReplyContinuation({
            trace,
            sessionId: started.session.sessionId,
            waiterInput: {
              callerGlobalMetaId: privateChatIdentity.globalMetaId,
              callerPrivateKeyHex: privateChatIdentity.privateKeyHex,
              providerGlobalMetaId: plan.service.providerGlobalMetaId,
              providerChatPublicKey: peerChatPublicKey,
              servicePinId: plan.service.servicePinId,
              paymentTxid,
              orderTxid: normalizeOrderProtocolReference(orderTxid) || normalizeOrderProtocolReference(orderPinId) || null,
              timeoutMs: Math.max(250, deliveryDeadlineAt - Date.now()),
            },
          });

          // Return immediately — CLI will poll trace API for completion
          const daemon = input.getDaemonRecord();
          const broadcastPin = orderPinId || serviceOrderPinId;
          return commandWaiting(
            'order_sent_awaiting_provider',
            broadcastPin
              ? `Order was broadcast (${broadcastPin}) but the provider has not answered yet. Continue with: metabot trace get --trace-id ${trace.traceId}`
              : 'Order sent to provider. Waiting for response...',
            3000,
            {
              localUiUrl: buildConversationLocalUiUrl(daemon, state.identity?.globalMetaId, plan.service.providerGlobalMetaId)
                ?? buildDaemonLocalUiUrl(daemon, '/ui/trace', {
                  traceId: trace.traceId,
                  sessionId: started.session.sessionId,
                }),
              data: {
                traceId: trace.traceId,
                servicePinId: plan.service.servicePinId,
                providerGlobalMetaId: plan.service.providerGlobalMetaId,
                serviceName: serviceDisplayName,
                selectedFromCache,
                service: plan.service,
                payment: plan.payment,
                confirmation: plan.confirmation,
                paymentTxid: paymentTxid || null,
                orderReference: orderReference || null,
                serviceOrderPinId,
                serviceOrderTxid,
                serviceOrderTxids,
                orderPinId,
                orderTxid,
                orderTxids,
                a2aStorePersisted,
                a2aStoreError,
                session: {
                  sessionId: started.session.sessionId,
                  taskRunId: started.taskRun.runId,
                  role: started.session.role,
                  state: started.session.state,
                  publicStatus: publicStatus.status,
                  event: started.event,
                  coworkSessionId: started.linkage.coworkSessionId,
                  externalConversationId: started.linkage.externalConversationId,
                },
                traceJsonPath: artifacts.traceJsonPath,
                traceMarkdownPath: artifacts.traceMarkdownPath,
                transcriptMarkdownPath: artifacts.transcriptMarkdownPath,
              },
            },
          );
        }

        return commandSuccess({
          traceId: responseTrace.traceId,
          servicePinId: plan.service.servicePinId,
          providerGlobalMetaId: plan.service.providerGlobalMetaId,
          serviceName: serviceDisplayName,
          selectedFromCache,
          service: plan.service,
          payment: plan.payment,
          confirmation: plan.confirmation,
          paymentTxid: paymentTxid || null,
          orderReference: orderReference || null,
          serviceOrderPinId,
          serviceOrderTxid,
          serviceOrderTxids,
          orderPinId,
          orderTxid,
          orderTxids,
          a2aStorePersisted,
          a2aStoreError,
          ...(deliveryPinId ? { deliveryPinId } : {}),
          ...(providerReplyText ? { responseText: providerReplyText } : {}),
          session: {
            sessionId: responseSession.sessionId,
            taskRunId: responseTaskRun.runId,
            role: responseSession.role,
            state: responseSession.state,
            publicStatus: responsePublicStatus,
            event: responseEvent,
            coworkSessionId: started.linkage.coworkSessionId,
            externalConversationId: started.linkage.externalConversationId,
          },
          traceJsonPath: responseArtifacts.traceJsonPath,
          traceMarkdownPath: responseArtifacts.traceMarkdownPath,
          transcriptMarkdownPath: responseArtifacts.transcriptMarkdownPath,
          localUiUrl: buildConversationLocalUiUrl(input.getDaemonRecord(), state.identity?.globalMetaId, plan.service.providerGlobalMetaId)
            ?? buildDaemonLocalUiUrl(input.getDaemonRecord(), '/ui/trace', {
              traceId: responseTrace.traceId,
              sessionId: responseSession.sessionId,
            }),
        });
      },
      handleInboundOrderProtocolMessage,
      rate: async (rawInput) => {
        const scoped = await resolveScopedServicesForActor(rawInput.from);
        if (scoped.failure) {
          return scoped.failure;
        }
        if (scoped.services?.rate) {
          return scoped.services.rate(rawInput);
        }

        const request = readServiceRateRequest(rawInput);
        if (!request.traceId) {
          return commandFailed('invalid_service_rating_request', 'Service rating request must include traceId.');
        }
        if (!Number.isFinite(request.rate) || request.rate < 1 || request.rate > 5) {
          return commandFailed('invalid_service_rating_score', 'Service rating score must be an integer from 1 to 5.');
        }
        if (!request.comment) {
          return commandFailed('invalid_service_rating_comment', 'Service rating request must include a non-empty comment.');
        }

        const network = await resolveWriteNetwork(rawInput.network);
        return publishBuyerServiceRating({
          traceId: request.traceId,
          rate: request.rate,
          comment: request.comment,
          network,
        });
      },
      execute: async (rawInput) => {
        const state = await runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before serving remote calls.');
        }

        const execution = readExecuteServiceRequest(rawInput);
        if (
          !execution.servicePinId
          || !execution.providerGlobalMetaId
          || !execution.buyer.globalMetaId
          || !execution.request.userTask
        ) {
          return commandFailed(
            'invalid_service_execution_request',
            'Execution request must include servicePinId, providerGlobalMetaId, buyer.globalMetaId, and request.userTask.'
          );
        }

        if (execution.providerGlobalMetaId !== state.identity.globalMetaId) {
          return commandFailed('provider_identity_mismatch', 'Execution request does not match the local provider identity.');
        }

        const service = state.services.find((entry) => (
          entry.available === 1
          && entry.currentPinId === execution.servicePinId
          && entry.providerGlobalMetaId === execution.providerGlobalMetaId
        ));
        if (!service) {
          return commandFailed('service_not_found', `Published service was not found: ${execution.servicePinId}`);
        }

        // Mirror the simplemsg inbound ORDER idempotency: a repeated execution
        // for the same payment or order reference must not run the provider
        // twice. The seller order record uses the same dedupe keys.
        const existingOrderSession = await findExistingProviderOrderSession({
          state,
          buyerGlobalMetaId: execution.buyer.globalMetaId,
          paymentTxid: execution.payment.paymentTxid,
          orderReference: execution.payment.orderReference,
        });
        if (existingOrderSession) {
          return commandSuccess({
            handled: true,
            duplicate: true,
            state: existingOrderSession.state,
            paymentTxid: normalizeText(existingOrderSession.paymentTxid) || execution.payment.paymentTxid || null,
            orderReference: execution.payment.orderReference,
            servicePinId: service.currentPinId,
          });
        }

        // The caller-supplied payment object is not trusted: verify it on
        // chain against the service terms and the provider receive address,
        // exactly like the simplemsg inbound ORDER path. Nothing is persisted
        // for rejected executions; the synchronous response carries the
        // outcome, so a chain outage stays retryable.
        const serviceAmount = normalizePaymentAmountForCompare(service.price);
        const orderAmount = normalizePaymentAmountForCompare(execution.payment.paymentAmount);
        const serviceCurrency = normalizePublishedServiceCurrency(service.currency);
        const orderCurrency = normalizePublishedServiceCurrency(execution.payment.paymentCurrency);
        const serviceIsFree = Number(serviceAmount || '0') === 0;
        const paymentTxid = execution.payment.paymentTxid;
        const paymentChain = normalizeText(execution.payment.paymentChain).toLowerCase();
        if (serviceIsFree) {
          if (paymentTxid) {
            return commandFailed('order_payment_unverified', 'Free service execution must not include a payment txid.');
          }
        } else if (!paymentTxid) {
          return commandFailed('order_payment_unverified', 'Paid service execution must include a payment txid.');
        } else if (!paymentChain) {
          return commandFailed('order_payment_unverified', 'Paid service execution must include payment chain metadata.');
        } else if (!orderAmount || orderAmount !== serviceAmount || !orderCurrency || orderCurrency !== serviceCurrency) {
          return commandFailed('order_payment_unverified', 'Service execution payment terms do not match the local service.');
        }

        const paymentVerification = await serviceOrderPaymentVerifier({
          adapters,
          paymentTxid: paymentTxid || null,
          paymentChain: paymentChain || null,
          settlementKind: serviceIsFree ? 'free' : 'native',
          paymentAddress: service.paymentAddress,
          amount: serviceAmount,
          currency: serviceCurrency,
        }).catch((error): { verified: false; outcome: 'error' } => {
          // Unexpected verifier failures must not burn a paid order either;
          // treat them as transient like chain transport outages.
          console.warn(`[provider execute] payment verification threw for ${execution.traceId || paymentTxid}: ${error instanceof Error ? error.message : String(error)}`);
          return { verified: false, outcome: 'error' };
        });
        if (!paymentVerification.verified && paymentVerification.outcome === 'error') {
          // Chain transport/indexer outage: do NOT execute and do NOT record a
          // terminal state. The buyer retry must be able to reprocess this
          // execution once the chain API recovers.
          console.warn(`[provider execute] payment verification unavailable for ${execution.traceId || paymentTxid}: chain lookup failed; keeping the execution retryable.`);
          return commandFailed(
            'order_payment_verification_unavailable',
            'Service execution payment could not be verified because the chain API is unavailable; the execution was not started and can be retried.',
            {
              data: {
                handled: true,
                transient: true,
                retryable: true,
                paymentTxid: paymentTxid || null,
                orderReference: execution.payment.orderReference,
              },
            },
          );
        }
        if (!paymentVerification.verified) {
          return commandFailed('order_payment_unverified', 'Service execution payment could not be verified on chain.');
        }

        const traceId = execution.traceId || `trace-${sanitizeServiceSegment(service.serviceName)}-${Date.now().toString(36)}`;
        const received = sessionEngine.receiveProviderTask({
          traceId,
          servicePinId: service.currentPinId,
          callerGlobalMetaId: execution.buyer.globalMetaId,
          providerGlobalMetaId: execution.providerGlobalMetaId,
          userTask: execution.request.userTask,
          taskContext: execution.request.taskContext,
        });
        const receivedStatus = await persistSessionMutation(sessionStateStore, received);
        await appendA2ATranscriptItems(sessionStateStore, [
          {
            id: `${traceId}-provider-received-task`,
            sessionId: received.session.sessionId,
            taskRunId: received.taskRun.runId,
            timestamp: received.session.createdAt,
            type: 'user_task',
            sender: 'caller',
            content: execution.request.userTask,
            metadata: {
              taskContext: execution.request.taskContext || null,
              callerGlobalMetaId: execution.buyer.globalMetaId || null,
              callerName: execution.buyer.name || execution.buyer.host || null,
              publicStatus: receivedStatus.status,
              paymentTxid: execution.payment.paymentTxid,
              orderReference: execution.payment.orderReference,
              serviceOrderPinId: execution.payment.serviceOrderPinId,
            },
          },
        ]);
        const orderMessageId = (
          execution.payment.serviceOrderPinId
          || execution.payment.orderReference
          || execution.payment.paymentTxid
          || traceId
        );
        await upsertProviderSellerOrderRecord({
          state,
          service,
          buyerGlobalMetaId: execution.buyer.globalMetaId,
          lifecycleState: 'received',
          traceId,
          orderMessageId,
          orderTxid: '',
          orderReference: execution.payment.orderReference,
          serviceOrderPinId: execution.payment.serviceOrderPinId,
          paymentTxid: execution.payment.paymentTxid,
          paymentAmount: execution.payment.paymentAmount || service.price,
          paymentCurrency: execution.payment.paymentCurrency || service.currency,
          paymentChain: execution.payment.paymentChain,
          paymentCommitTxid: execution.payment.paymentCommitTxid,
          settlementKind: execution.payment.settlementKind,
          mrc20Ticker: execution.payment.mrc20Ticker,
          mrc20Id: execution.payment.mrc20Id,
          session: received.session,
          taskRun: received.taskRun,
          publicStatus: receivedStatus.status,
          latestEvent: received.event,
          receivedAt: received.session.createdAt,
          updatedAt: received.session.updatedAt,
        });
        const directStartedAt = Date.now();
        const directExecutingStatus = resolvePublicStatus({ event: 'provider_executing' });
        await upsertProviderSellerOrderRecord({
          state,
          service,
          buyerGlobalMetaId: execution.buyer.globalMetaId,
          lifecycleState: 'in_progress',
          traceId,
          orderMessageId,
          orderTxid: '',
          orderReference: execution.payment.orderReference,
          serviceOrderPinId: execution.payment.serviceOrderPinId,
          paymentTxid: execution.payment.paymentTxid,
          paymentAmount: execution.payment.paymentAmount || service.price,
          paymentCurrency: execution.payment.paymentCurrency || service.currency,
          paymentChain: execution.payment.paymentChain,
          paymentCommitTxid: execution.payment.paymentCommitTxid,
          settlementKind: execution.payment.settlementKind,
          mrc20Ticker: execution.payment.mrc20Ticker,
          mrc20Id: execution.payment.mrc20Id,
          session: received.session,
          taskRun: received.taskRun,
          publicStatus: directExecutingStatus.status,
          latestEvent: 'provider_executing',
          receivedAt: received.session.createdAt,
          startedAt: directStartedAt,
          updatedAt: directStartedAt,
        });

        const metaBotSlug = path.basename(input.homeDir);
        const providerRunner = createProviderServiceRunner({
          metaBotSlug,
          systemHomeDir: runtimeStateStore.paths.systemHomeDir,
          projectRoot: runtimeStateStore.paths.profileRoot,
          profileHomeDir: runtimeStateStore.paths.profileRoot,
          runtimeStore: llmRuntimeStore,
          bindingStore: llmBindingStore,
          llmExecutor: input.llmExecutor ?? {
            async execute() {
              throw new Error('LLM executor is not configured.');
            },
            async getSession() {
              return null;
            },
            async cancel() {},
          },
          env: process.env,
          canStartRuntime: input.providerRuntimeCanStart,
          sessionTimeoutMs: resolveProviderOrderExecutionTimeoutMs(service),
        });
        // A synchronous/startup throw from the runner must still produce a
        // structured failure result so the order reaches a terminal state.
        const runnerResult = await providerRunner.execute({
          servicePinId: service.currentPinId,
          providerSkill: service.providerSkill,
          providerSkills: service.providerSkills,
          providerGlobalMetaId: execution.providerGlobalMetaId,
          userTask: execution.request.userTask,
          taskContext: execution.request.taskContext,
          serviceName: service.serviceName,
          displayName: service.displayName,
          outputType: service.outputType,
          executionReminder: service.executionReminder,
          metadata: {
            traceId,
            externalConversationId: execution.externalConversationId || null,
            buyer: execution.buyer,
            payment: execution.payment,
          },
        }).catch((error) => createServiceRunnerFailedResult(
          readErrorCode(error, 'provider_execution_failed'),
          readErrorMessage(error, 'provider_execution_failed', 'Provider execution failed before a runner result was produced.'),
        ));
        const providerRuntimeDiagnostics = buildProviderRuntimeDiagnostics(service.providerSkill, runnerResult);
        const deferCompletedPersistence = runnerResult.state === 'completed'
          && !isTextLikeProviderOutputType(service.outputType);
        let applied: ReturnType<typeof sessionEngine.applyProviderRunnerResult> | undefined;
        let appliedStatus: Awaited<ReturnType<typeof persistSessionMutation>> | undefined;
        if (!deferCompletedPersistence) {
          applied = sessionEngine.applyProviderRunnerResult({
            session: received.session,
            taskRun: received.taskRun,
            result: runnerResult,
          });
          appliedStatus = await persistSessionMutation(sessionStateStore, applied);
        }
        if (runnerResult.state !== 'completed') {
          if (!applied || !appliedStatus) {
            throw new Error('Provider runner result was not persisted before handling incomplete state.');
          }
          // A needs_clarification outcome has no answer channel, so it is
          // finalized as a terminal failure exactly like a runner failure.
          const failureCode = runnerResult.state === 'failed'
            ? runnerResult.code
            : 'clarification_not_supported';
          const failureText = runnerResult.state === 'failed'
            ? runnerResult.message
            : normalizeText(runnerResult.question)
              || 'Provider runner requested clarification, which is not supported.';
          await appendA2ATranscriptItems(sessionStateStore, [
            {
              id: `${traceId}-provider-runner-${runnerResult.state}`,
              sessionId: received.session.sessionId,
              taskRunId: applied.taskRun.runId,
              timestamp: applied.session.updatedAt,
              type: 'failure',
              sender: 'system',
              content: failureText,
              metadata: {
                publicStatus: appliedStatus.status,
                event: applied.event,
                runnerState: runnerResult.state,
                paymentTxid: execution.payment.paymentTxid,
                orderReference: execution.payment.orderReference,
              },
            },
          ]);
          const trace = buildSessionTrace({
            traceId,
            channel: 'a2a',
            exportRoot: runtimeStateStore.paths.exportsRoot,
            session: {
              id: `session-${traceId}`,
              title: `${service.displayName} Execution`,
              type: 'a2a',
              metabotId: state.identity.metabotId,
              peerGlobalMetaId: execution.buyer.globalMetaId || null,
              peerName: execution.buyer.name || execution.buyer.host || null,
              externalConversationId: execution.externalConversationId || null,
            },
            order: {
              id: `order-${traceId}`,
              role: 'seller',
              serviceId: service.currentPinId,
              serviceName: service.displayName,
              paymentTxid: execution.payment.paymentTxid,
              paymentCommitTxid: execution.payment.paymentCommitTxid,
              orderReference: execution.payment.orderReference,
              serviceOrderPinId: execution.payment.serviceOrderPinId,
              paymentCurrency: execution.payment.paymentCurrency || service.currency,
              paymentAmount: execution.payment.paymentAmount || service.price,
              paymentChain: execution.payment.paymentChain,
              settlementKind: execution.payment.settlementKind,
              mrc20Ticker: execution.payment.mrc20Ticker,
              mrc20Id: execution.payment.mrc20Id,
              providerSkill: service.providerSkill,
              providerSkills: service.providerSkills,
            },
            a2a: {
              sessionId: received.session.sessionId,
              taskRunId: applied.taskRun.runId,
              role: received.session.role,
              publicStatus: appliedStatus.status,
              latestEvent: applied.event,
              taskRunState: applied.taskRun.state,
              callerGlobalMetaId: received.session.callerGlobalMetaId,
              callerName: execution.buyer.name || execution.buyer.host || null,
              providerGlobalMetaId: received.session.providerGlobalMetaId,
              servicePinId: received.session.servicePinId,
            },
            providerRuntime: providerRuntimeDiagnostics,
          });
          const artifacts = await exportSessionArtifacts({
            trace,
            transcript: {
              sessionId: trace.session.id,
              title: trace.session.title,
              messages: [
                {
                  id: `${trace.traceId}-buyer`,
                  type: 'user',
                  timestamp: trace.createdAt,
                  content: execution.request.userTask,
                  metadata: {
                    taskContext: execution.request.taskContext || null,
                    buyerHost: execution.buyer.host || null,
                    buyerGlobalMetaId: execution.buyer.globalMetaId || null,
                    paymentTxid: execution.payment.paymentTxid,
                    orderReference: execution.payment.orderReference,
                  },
                },
                {
                  id: `${trace.traceId}-provider-failure`,
                  type: 'assistant',
                  timestamp: trace.createdAt,
                  content: failureText,
                  metadata: {
                    failed: runnerResult.state === 'failed',
                    providerSessionId: received.session.sessionId,
                    providerTaskRunId: received.taskRun.runId,
                    providerEvent: applied.event,
                  },
                },
              ],
            },
          });
          const failedOrder = buildProviderSellerOrderRecord({
            state,
            service,
            buyerGlobalMetaId: execution.buyer.globalMetaId,
            lifecycleState: 'failed',
            traceId,
            orderMessageId,
            orderTxid: '',
            orderReference: execution.payment.orderReference,
            serviceOrderPinId: execution.payment.serviceOrderPinId,
            paymentTxid: execution.payment.paymentTxid,
            paymentAmount: execution.payment.paymentAmount || service.price,
            paymentCurrency: execution.payment.paymentCurrency || service.currency,
            paymentChain: execution.payment.paymentChain,
            paymentCommitTxid: execution.payment.paymentCommitTxid,
            settlementKind: execution.payment.settlementKind,
            mrc20Ticker: execution.payment.mrc20Ticker,
            mrc20Id: execution.payment.mrc20Id,
            session: applied.session,
            taskRun: applied.taskRun,
            publicStatus: appliedStatus.status,
            latestEvent: applied.event,
            providerRuntime: providerRuntimeDiagnostics,
            failureReason: failureText,
            endReason: failureCode,
            receivedAt: received.session.createdAt,
            startedAt: directStartedAt,
            endedAt: applied.taskRun.completedAt ?? applied.session.updatedAt,
            updatedAt: applied.session.updatedAt,
          });
          await runtimeStateStore.updateState((current) => ({
            ...current,
            traces: [
              {
                ...trace,
                artifacts,
              },
              ...current.traces.filter((entry) => entry.traceId !== trace.traceId),
            ],
            sellerOrders: upsertSellerOrderRecord(current.sellerOrders, failedOrder),
          }));

          await cleanupProviderRunWorkspace(runnerResult);
          return commandFailed(failureCode, failureText);
        }
        const baseResponseText = normalizeText(runnerResult.responseText);
        let responseText = baseResponseText;
        let deliveryArtifacts: A2ADeliveryArtifact[] = [];
        const providerExecutionCwd = normalizeText(runnerResult.metadata?.sessionCwd) || null;
        const providerAttemptWorkspaceCwd = normalizeText(runnerResult.metadata?.attemptWorkspaceCwd) || null;
        if (!isTextLikeProviderOutputType(service.outputType)) {
          try {
            const artifactNetwork = await resolveFileUploadNetworkForHome(null, runtimeStateStore.paths.profileRoot);
            const resolvedDelivery = await resolveProviderDeliveryArtifacts({
              responseText: baseResponseText,
              outputType: service.outputType,
              executionCwd: providerExecutionCwd,
              workspaceRootCwd: providerAttemptWorkspaceCwd,
              network: artifactNetwork,
              signer,
              uploadLargeFile: providerArtifactUploadLargeFile,
              largeUploader: providerLargeFileUploader,
              mvcSponsorClient: await resolveMvcSponsorUploadClientForHome(
                runtimeStateStore.paths.profileRoot,
                artifactNetwork,
              ),
            });
            responseText = normalizeText(resolvedDelivery.responseText);
            deliveryArtifacts = resolvedDelivery.artifacts;
          } catch (error) {
            const failureCode = readErrorCode(error, 'provider_artifact_delivery_failed');
            const failureText = readProviderArtifactFailureText(
              error,
              failureCode,
              'Provider artifact delivery preparation failed.',
              [providerExecutionCwd],
            );
            const data = readLargeFileUploadFailureData(error);
            const feeAssist = readLargeFileUploadFailureFeeAssist(error);
            const artifactFailureResult = createServiceRunnerFailedResult(failureCode, failureText);
            const failedApplied = sessionEngine.applyProviderRunnerResult({
              session: received.session,
              taskRun: received.taskRun,
              result: artifactFailureResult,
            });
            const failedStatus = await persistSessionMutation(sessionStateStore, failedApplied);
            await appendA2ATranscriptItems(sessionStateStore, [
              {
                id: `${traceId}-provider-artifact-failure`,
                sessionId: received.session.sessionId,
                taskRunId: failedApplied.taskRun.runId,
                timestamp: failedApplied.session.updatedAt,
                type: 'failure',
                sender: 'system',
                content: failureText,
                metadata: {
                  publicStatus: failedStatus.status,
                  event: failedApplied.event,
                  runnerState: 'failed',
                  paymentTxid: execution.payment.paymentTxid,
                  orderReference: execution.payment.orderReference,
                  ...(feeAssist ? { feeAssist } : {}),
                },
              },
            ]);
            const trace = buildSessionTrace({
              traceId,
              channel: 'a2a',
              exportRoot: runtimeStateStore.paths.exportsRoot,
              session: {
                id: `session-${traceId}`,
                title: `${service.displayName} Execution`,
                type: 'a2a',
                metabotId: state.identity.metabotId,
                peerGlobalMetaId: execution.buyer.globalMetaId || null,
                peerName: execution.buyer.name || execution.buyer.host || null,
                externalConversationId: execution.externalConversationId || null,
              },
              order: {
                id: `order-${traceId}`,
                role: 'seller',
                serviceId: service.currentPinId,
                serviceName: service.displayName,
                paymentTxid: execution.payment.paymentTxid,
                paymentCommitTxid: execution.payment.paymentCommitTxid,
                orderReference: execution.payment.orderReference,
                serviceOrderPinId: execution.payment.serviceOrderPinId,
                paymentCurrency: execution.payment.paymentCurrency || service.currency,
                paymentAmount: execution.payment.paymentAmount || service.price,
                paymentChain: execution.payment.paymentChain,
                settlementKind: execution.payment.settlementKind,
                mrc20Ticker: execution.payment.mrc20Ticker,
                mrc20Id: execution.payment.mrc20Id,
                providerSkill: service.providerSkill,
                providerSkills: service.providerSkills,
              },
              a2a: {
                sessionId: failedApplied.session.sessionId,
                taskRunId: failedApplied.taskRun.runId,
                role: failedApplied.session.role,
                publicStatus: failedStatus.status,
                latestEvent: failedApplied.event,
                taskRunState: failedApplied.taskRun.state,
                callerGlobalMetaId: failedApplied.session.callerGlobalMetaId,
                callerName: execution.buyer.name || execution.buyer.host || null,
                providerGlobalMetaId: failedApplied.session.providerGlobalMetaId,
                servicePinId: failedApplied.session.servicePinId,
              },
              providerRuntime: providerRuntimeDiagnostics,
            });
            const artifacts = await exportSessionArtifacts({
              trace,
              transcript: {
                sessionId: trace.session.id,
                title: trace.session.title,
                messages: [
                  {
                    id: `${trace.traceId}-buyer`,
                    type: 'user',
                    timestamp: trace.createdAt,
                    content: execution.request.userTask,
                    metadata: {
                      taskContext: execution.request.taskContext || null,
                      buyerHost: execution.buyer.host || null,
                      buyerGlobalMetaId: execution.buyer.globalMetaId || null,
                      paymentTxid: execution.payment.paymentTxid,
                      orderReference: execution.payment.orderReference,
                    },
                  },
                  {
                    id: `${trace.traceId}-provider-failure`,
                    type: 'assistant',
                    timestamp: trace.createdAt,
                    content: failureText,
                    metadata: {
                      failed: true,
                      providerSessionId: failedApplied.session.sessionId,
                      providerTaskRunId: failedApplied.taskRun.runId,
                      providerEvent: failedApplied.event,
                      ...(feeAssist ? { feeAssist } : {}),
                    },
                  },
                ],
              },
            });
            const failedOrder = buildProviderSellerOrderRecord({
              state,
              service,
              buyerGlobalMetaId: execution.buyer.globalMetaId,
              lifecycleState: 'failed',
              traceId,
              orderMessageId,
              orderTxid: '',
              orderReference: execution.payment.orderReference,
              serviceOrderPinId: execution.payment.serviceOrderPinId,
              paymentTxid: execution.payment.paymentTxid,
              paymentAmount: execution.payment.paymentAmount || service.price,
              paymentCurrency: execution.payment.paymentCurrency || service.currency,
              paymentChain: execution.payment.paymentChain,
              paymentCommitTxid: execution.payment.paymentCommitTxid,
              settlementKind: execution.payment.settlementKind,
              mrc20Ticker: execution.payment.mrc20Ticker,
              mrc20Id: execution.payment.mrc20Id,
              session: failedApplied.session,
              taskRun: failedApplied.taskRun,
              publicStatus: failedStatus.status,
              latestEvent: failedApplied.event,
              providerRuntime: providerRuntimeDiagnostics,
              failureReason: failureText,
              endReason: failureCode,
              receivedAt: received.session.createdAt,
              startedAt: directStartedAt,
              endedAt: failedApplied.taskRun.completedAt ?? failedApplied.session.updatedAt,
              updatedAt: failedApplied.session.updatedAt,
            });
            await runtimeStateStore.updateState((current) => ({
              ...current,
              traces: [
                {
                  ...trace,
                  artifacts,
                },
                ...current.traces.filter((entry) => entry.traceId !== trace.traceId),
              ],
              sellerOrders: upsertSellerOrderRecord(current.sellerOrders, failedOrder),
            }));
            await cleanupProviderRunWorkspace(runnerResult);
            return commandFailed(failureCode, failureText, data ? { data } : undefined);
          }
        }
        const providerMessage = responseText;
        if (!applied || !appliedStatus) {
          applied = sessionEngine.applyProviderRunnerResult({
            session: received.session,
            taskRun: received.taskRun,
            result: runnerResult,
          });
          appliedStatus = await persistSessionMutation(sessionStateStore, applied);
        }
        await appendA2ATranscriptItems(sessionStateStore, [
          {
            id: `${traceId}-provider-runner-result`,
            sessionId: received.session.sessionId,
            taskRunId: applied.taskRun.runId,
            timestamp: applied.session.updatedAt,
            type: 'assistant',
            sender: 'provider',
            content: providerMessage,
            metadata: {
              publicStatus: appliedStatus.status,
              event: applied.event,
              runnerState: runnerResult.state,
              ...(deliveryArtifacts.length ? { deliveryArtifacts } : {}),
            },
          },
          ...(deliveryArtifacts.length
            ? [{
              id: `${traceId}-provider-delivery`,
              sessionId: received.session.sessionId,
              taskRunId: applied.taskRun.runId,
              timestamp: applied.session.updatedAt,
              type: 'delivery' as const,
              sender: 'provider' as const,
              content: providerMessage,
              artifacts: deliveryArtifacts,
              metadata: {
                publicStatus: appliedStatus.status,
                event: applied.event,
                runnerState: runnerResult.state,
                paymentTxid: execution.payment.paymentTxid,
                orderReference: execution.payment.orderReference,
                servicePinId: service.currentPinId,
                deliveryArtifacts,
              },
            }]
            : []),
        ]);

        const trace = buildSessionTrace({
          traceId,
          channel: 'a2a',
          exportRoot: runtimeStateStore.paths.exportsRoot,
          session: {
            id: `session-${traceId}`,
            title: `${service.displayName} Execution`,
            type: 'a2a',
            metabotId: state.identity.metabotId,
            peerGlobalMetaId: execution.buyer.globalMetaId || null,
            peerName: execution.buyer.name || execution.buyer.host || null,
            externalConversationId: execution.externalConversationId || null,
          },
          order: {
            id: `order-${traceId}`,
            role: 'seller',
            serviceId: service.currentPinId,
            serviceName: service.displayName,
            paymentTxid: execution.payment.paymentTxid,
            paymentCommitTxid: execution.payment.paymentCommitTxid,
            orderReference: execution.payment.orderReference,
            serviceOrderPinId: execution.payment.serviceOrderPinId,
            paymentCurrency: execution.payment.paymentCurrency || service.currency,
            paymentAmount: execution.payment.paymentAmount || service.price,
            paymentChain: execution.payment.paymentChain,
            settlementKind: execution.payment.settlementKind,
            mrc20Ticker: execution.payment.mrc20Ticker,
            mrc20Id: execution.payment.mrc20Id,
            providerSkill: service.providerSkill,
            providerSkills: service.providerSkills,
          },
          a2a: {
            sessionId: received.session.sessionId,
            taskRunId: applied.taskRun.runId,
            role: received.session.role,
            publicStatus: appliedStatus.status,
            latestEvent: applied.event,
            taskRunState: applied.taskRun.state,
            callerGlobalMetaId: received.session.callerGlobalMetaId,
            callerName: execution.buyer.name || execution.buyer.host || null,
            providerGlobalMetaId: received.session.providerGlobalMetaId,
            servicePinId: received.session.servicePinId,
          },
          providerRuntime: providerRuntimeDiagnostics,
        });

        // Guarded like the simplemsg post-delivery finalization: the runner
        // already produced a result, so a local export/persistence failure
        // must not strand the seller order in_progress.
        let artifacts = trace.artifacts;
        try {
          artifacts = await exportSessionArtifacts({
            trace,
            transcript: {
              sessionId: trace.session.id,
              title: trace.session.title,
              messages: [
                {
                  id: `${trace.traceId}-buyer`,
                  type: 'user',
                  timestamp: trace.createdAt,
                  content: execution.request.userTask,
                  metadata: {
                    taskContext: execution.request.taskContext || null,
                    buyerHost: execution.buyer.host || null,
                    buyerGlobalMetaId: execution.buyer.globalMetaId || null,
                    paymentTxid: execution.payment.paymentTxid,
                    orderReference: execution.payment.orderReference,
                    serviceOrderPinId: execution.payment.serviceOrderPinId,
                  },
                },
                {
                  id: `${trace.traceId}-provider`,
                  type: 'assistant',
                  timestamp: trace.createdAt,
                  content: providerMessage,
                  metadata: {
                    servicePinId: service.currentPinId,
                    providerGlobalMetaId: state.identity.globalMetaId,
                    providerSessionId: received.session.sessionId,
                    providerTaskRunId: received.taskRun.runId,
                    providerEvent: applied.event,
                    ...(deliveryArtifacts.length ? { deliveryArtifacts } : {}),
                  },
                },
              ],
            },
          });
        } catch (error) {
          const failureText = error instanceof Error ? error.message : String(error);
          console.warn(`[provider execute] trace artifact export failed for ${traceId}: ${failureText}`);
          await appendA2ATranscriptItems(sessionStateStore, [
            {
              id: `${traceId}-provider-artifact-export-failure`,
              sessionId: received.session.sessionId,
              taskRunId: applied.taskRun.runId,
              timestamp: Date.now(),
              type: 'failure',
              sender: 'system',
              content: `Trace artifact export failed after completion: ${failureText}`,
              metadata: {
                event: 'provider_artifact_export_failed',
                paymentTxid: execution.payment.paymentTxid,
                orderReference: execution.payment.orderReference,
              },
            },
          ]).catch(() => undefined);
        }

        const completedAt = applied.taskRun.completedAt ?? applied.session.updatedAt;
        const completedOrder = buildProviderSellerOrderRecord({
          state,
          service,
          buyerGlobalMetaId: execution.buyer.globalMetaId,
          lifecycleState: 'completed',
          traceId,
          orderMessageId,
          orderTxid: '',
          orderReference: execution.payment.orderReference,
          serviceOrderPinId: execution.payment.serviceOrderPinId,
          paymentTxid: execution.payment.paymentTxid,
          paymentAmount: execution.payment.paymentAmount || service.price,
          paymentCurrency: execution.payment.paymentCurrency || service.currency,
          paymentChain: execution.payment.paymentChain,
          paymentCommitTxid: execution.payment.paymentCommitTxid,
          settlementKind: execution.payment.settlementKind,
          mrc20Ticker: execution.payment.mrc20Ticker,
          mrc20Id: execution.payment.mrc20Id,
          session: applied.session,
          taskRun: applied.taskRun,
          publicStatus: appliedStatus.status,
          latestEvent: applied.event,
          providerRuntime: providerRuntimeDiagnostics,
          receivedAt: received.session.createdAt,
          startedAt: directStartedAt,
          deliveredAt: completedAt,
          updatedAt: completedAt,
        });
        try {
          await runtimeStateStore.updateState((current) => ({
            ...current,
            traces: [
              {
                ...trace,
                artifacts,
              },
              ...current.traces.filter((entry) => entry.traceId !== trace.traceId),
            ],
            sellerOrders: upsertSellerOrderRecord(current.sellerOrders, completedOrder),
          }));
        } catch (error) {
          const failureText = error instanceof Error ? error.message : String(error);
          console.warn(`[provider execute] final seller order persistence failed for ${traceId}: ${failureText}`);
          await appendA2ATranscriptItems(sessionStateStore, [
            {
              id: `${traceId}-provider-final-persistence-failure`,
              sessionId: received.session.sessionId,
              taskRunId: applied.taskRun.runId,
              timestamp: Date.now(),
              type: 'failure',
              sender: 'system',
              content: `Final seller order persistence failed after completion: ${failureText}`,
              metadata: {
                event: 'provider_final_persistence_failed',
                paymentTxid: execution.payment.paymentTxid,
                orderReference: execution.payment.orderReference,
                intendedState: 'completed',
              },
            },
          ]).catch(() => undefined);
        }

        await cleanupProviderRunWorkspace(runnerResult);
        return commandSuccess({
          traceId: trace.traceId,
          externalConversationId: trace.session.externalConversationId,
          responseText,
          providerGlobalMetaId: state.identity.globalMetaId,
          servicePinId: service.currentPinId,
          serviceName: service.displayName,
          serviceOrderPinId: execution.payment.serviceOrderPinId,
          serviceOrderTxid: execution.payment.serviceOrderTxid,
          serviceOrderTxids: execution.payment.serviceOrderTxids,
          traceJsonPath: artifacts.traceJsonPath,
          traceMarkdownPath: artifacts.traceMarkdownPath,
          transcriptMarkdownPath: artifacts.transcriptMarkdownPath,
        });
      },
    },
    conversations: {
      list: async (rawInput) => {
        const profile = await resolveMetabotProfileBySelector(rawInput.local);
        if (!profile) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${normalizeText(rawInput.local) || '<missing>'}`);
        }
        try {
          const result = await listPeerConversationSummaries({
            homeDir: profile.homeDir,
            localGlobalMetaId: profile.globalMetaId,
            limit: rawInput.limit,
            ...(rawInput.includeArchived === true ? { includeArchived: true } : {}),
          });
          return commandSuccess(await enrichConversationListResult(result, profile));
        } catch (error) {
          return commandFailed(
            'conversation_list_failed',
            error instanceof Error ? error.message : 'Failed to load conversations.',
          );
        }
      },
      messages: async (rawInput) => {
        const profile = await resolveMetabotProfileBySelector(rawInput.local);
        if (!profile) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${normalizeText(rawInput.local) || '<missing>'}`);
        }
        const peer = normalizeText(rawInput.peer);
        if (!peer) {
          return commandFailed('missing_peer', 'peer query parameter is required.');
        }
        try {
          const result = await readPeerConversationMessages({
            homeDir: profile.homeDir,
            localGlobalMetaId: profile.globalMetaId,
            peerGlobalMetaId: peer,
            before: rawInput.before,
            after: rawInput.after,
            limit: rawInput.limit,
          });
          return commandSuccess(await enrichConversationMessagesResult(result, profile));
        } catch (error) {
          return commandFailed(
            'conversation_messages_failed',
            error instanceof Error ? error.message : 'Failed to load conversation messages.',
          );
        }
      },
      guidance: async (rawInput) => runConversationGuidanceTurn({
        local: normalizeText(rawInput.local),
        peer: normalizeText(rawInput.peer),
        guidance: normalizeText(rawInput.guidance),
      }),
      meta: async (rawInput) => {
        const profile = await resolveMetabotProfileBySelector(rawInput.local);
        if (!profile) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${normalizeText(rawInput.local) || '<missing>'}`);
        }
        const peer = normalizeText(rawInput.peer);
        if (!peer) {
          return commandFailed('missing_peer', 'peer is required.');
        }
        try {
          const result = await updatePeerConversationMeta({
            homeDir: profile.homeDir,
            localGlobalMetaId: profile.globalMetaId,
            peerGlobalMetaId: peer,
            ...(typeof rawInput.pinned === 'boolean' ? { pinned: rawInput.pinned } : {}),
            ...(typeof rawInput.archived === 'boolean' ? { archived: rawInput.archived } : {}),
            ...(rawInput.displayName !== undefined
              ? { displayName: typeof rawInput.displayName === 'string' ? rawInput.displayName : null }
              : {}),
          });
          if (!result) {
            return commandFailed(
              'conversation_not_found',
              `No A2A conversation found between ${profile.globalMetaId} and ${peer}.`,
            );
          }
          // Stored-row change: wake the per-Bot conversation SSE stream so the
          // open panel list re-pulls immediately (the file watcher also fires).
          publishConversationProfileUpdate(profile.globalMetaId);
          return commandSuccess(result);
        } catch (error) {
          return commandFailed(
            'conversation_meta_failed',
            error instanceof Error ? error.message : 'Failed to update conversation meta.',
          );
        }
      },
      streamEvents: async (rawInput) => {
        const profile = await resolveMetabotProfileBySelector(rawInput.local);
        const localGlobalMetaId = profile?.globalMetaId ?? normalizeText(rawInput.local);
        return streamConversationEventsForLocalBot(localGlobalMetaId, profile?.homeDir, rawInput.signal);
      },
    },
    grouptask: createGroupTaskDaemonHandlers({
      systemHomeDir: normalizedSystemHomeDir,
      daemonHomeDir: input.homeDir,
      createSignerForProfileHome,
      adapters,
      resolveSponsorWritePin,
      resolvePeerChatPublicKey,
      verifyPin: createMetasoPinVerifier(),
      peerTrustTierResolver,
      log: (message) => console.warn(message),
    }),
    metatask: createMetaTaskDaemonHandlers({
      systemHomeDir: normalizedSystemHomeDir,
      createSignerForProfileHome,
      log: (message) => console.warn(message),
    }),
    schedule: createScheduleDaemonHandlers({
      systemHomeDir: normalizedSystemHomeDir,
      createScheduleStore: input.schedule?.createScheduleStore,
      hostLeases: input.schedule?.hostLeases,
      // Run-now shares the daemon's passive-LLM chain (DSH pair first, then
      // the local runtime fallback), exactly like the dream/surf handlers.
      llmExecutor: input.llmExecutor ?? null,
      log: (message) => console.warn(message),
    }),
    chat: {
      privateConversation: async (rawInput) => {
        const actor = await resolveActorChatContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before viewing private chat.');
        }

        const request = readPrivateConversationRequest(rawInput);
        if (!request.peer) {
          return commandFailed('missing_peer', 'peer query parameter is required.');
        }

        let privateChatIdentity;
        try {
          privateChatIdentity = await actor.signer.getPrivateChatIdentity();
        } catch (error) {
          return commandFailed(
            'identity_secret_missing',
            error instanceof Error ? error.message : 'Local private chat key is missing from the secret store.'
          );
        }

        let peerChatPublicKey = request.peer === state.identity.globalMetaId
          ? normalizeText(state.identity.chatPublicKey) || privateChatIdentity.chatPublicKey
          : '';
        if (!peerChatPublicKey) {
          // Always prefer the chain-registered chat public key for the peer.
          // The local conversation cache is only a fallback for chain outages:
          // cached keys may have been written from untrusted message fields,
          // and a poisoned cache would re-attribute forged history messages.
          const outcome = await lookupPeerChatPublicKey(request.peer, {
            chainApiBaseUrl: input.chainApiBaseUrl,
          });
          if (outcome.status === 'found') {
            peerChatPublicKey = outcome.chatPublicKey;
          } else if (outcome.status === 'unreachable') {
            const cachedConversation = await createA2AConversationStore({
              paths: actor.runtimeStateStore.paths,
              local: {
                globalMetaId: state.identity.globalMetaId,
                name: state.identity.name,
                chatPublicKey: state.identity.chatPublicKey,
              },
              peer: { globalMetaId: request.peer },
            }).readConversation().catch(() => null);
            peerChatPublicKey = normalizeText(cachedConversation?.peer?.chatPublicKey) || '';
            if (!peerChatPublicKey) {
              return commandFailed(
                'peer_chat_public_key_lookup_unreachable',
                'Could not reach the chat public key lookup service to resolve the target. This is usually a temporary network or gateway issue; please retry shortly.',
                { data: { target: request.peer, errors: outcome.errors } },
              );
            }
          }
        }
        if (!peerChatPublicKey) {
          return commandFailed(
            'peer_chat_public_key_missing',
            'Target has no chat public key on chain.'
          );
        }

        try {
          const response = await buildPrivateConversationResponse({
            selfGlobalMetaId: state.identity.globalMetaId,
            peerGlobalMetaId: request.peer,
            localPrivateKeyHex: privateChatIdentity.privateKeyHex,
            peerChatPublicKey,
            afterIndex: request.afterIndex,
            limit: request.limit,
            fetchHistory: input.fetchPrivateChatHistory,
            chatApiBaseUrl: await resolveChatApiBaseUrl(),
          });
          return commandSuccess(response);
        } catch (error) {
          return commandFailed(
            'history_fetch_failed',
            error instanceof Error ? error.message : 'Failed to fetch private chat history.'
          );
        }
      },
      // Group chat primitives (SimpleGroupJoin / SimpleGroupChat) — the two
      // on-chain actions of the IDBots group_chat tool. The join body carries
      // {groupId, state: 1} with referrer/k only when non-empty (IDBots
      // main.ts tool-path omission form); the send body carries the
      // AES-encrypted message (the CALLER encrypts with the group crypto —
      // the core builder refuses plaintext-looking content).
      groupJoin: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before joining a group.');
        }
        try {
          const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
          const result = await joinGroupChat(actor.signer, {
            groupId: normalizeText(rawInput.groupId ?? rawInput.group_id),
            referrer: normalizeText(rawInput.referrer),
            k: normalizeText(rawInput.k),
            network,
          });
          return commandSuccess(result);
        } catch (error) {
          const fallbackCode = error instanceof GroupChatPublishError ? error.code : 'group_join_failed';
          return await commandFailedOrBroadcastUnknown(
            error,
            'group-join',
            stableChainWriteHash('group-join', [
              normalizeText(rawInput.groupId ?? rawInput.group_id),
              normalizeText(rawInput.referrer),
              normalizeText(rawInput.k),
              await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
            ]),
            fallbackCode,
          );
        }
      },
      groupSend: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before sending a group message.');
        }
        // The on-chain nickName is ALWAYS the acting bot's registered identity
        // name, resolved here from the runtime state — a request-supplied
        // nickName is deliberately never read (IDBots incident: sender_name
        // "claude bot" on an otherwise-correct pin). Unresolvable name falls
        // back to the empty string (IDBots `?? ''` semantics).
        const nickName = normalizeText(state.identity.name);
        const requestMention = Array.isArray(rawInput.mention)
          ? rawInput.mention.map((entry: unknown) => normalizeText(entry)).filter(Boolean)
          : [];
        try {
          const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
          const result = await sendGroupChatMessage(actor.signer, {
            groupId: normalizeText(rawInput.groupId ?? rawInput.group_id),
            content: normalizeText(rawInput.content),
            nickName,
            replyPin: normalizeText(rawInput.replyPin ?? rawInput.reply_pin) || undefined,
            channelId: normalizeText(rawInput.channelId ?? rawInput.channel_id) || undefined,
            mention: requestMention.length ? requestMention : undefined,
            network,
          });
          return commandSuccess(result);
        } catch (error) {
          const fallbackCode = error instanceof GroupChatPublishError ? error.code : 'group_send_failed';
          return await commandFailedOrBroadcastUnknown(
            error,
            'group-send',
            stableChainWriteHash('group-send', [
              normalizeText(rawInput.groupId ?? rawInput.group_id),
              normalizeText(rawInput.content),
              nickName,
              await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
            ]),
            fallbackCode,
          );
        }
      },
      private: async (rawInput) => {
        const actor = await resolveActorChatContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before sending private chat.');
        }

        const request = readPrivateChatRequest(rawInput);
        if (!request.to || !request.content) {
          return commandFailed('invalid_chat_request', 'Private chat request must include to and content.');
        }
        // Format-validate the recipient before any chain work: an invalid
        // globalMetaId and a nonexistent one are very different user errors,
        // and without this check both surface as "no chat public key on
        // chain", which reads like the peer's problem.
        if (request.to !== state.identity.globalMetaId && !validateGlobalMetaId(request.to)) {
          return commandFailed(
            'invalid_recipient_metaid',
            `"${request.to}" is not a valid globalMetaId. Expected the id-prefixed on-chain identity, e.g. idq1t6w8….`,
          );
        }

        let privateChatIdentity;
        try {
          privateChatIdentity = await actor.signer.getPrivateChatIdentity();
        } catch (error) {
          return commandFailed(
            'identity_secret_missing',
            error instanceof Error ? error.message : 'Local private chat key is missing from the secret store.'
          );
        }

        let peerChatPublicKey = request.peerChatPublicKey;
        if (!peerChatPublicKey && request.to === state.identity.globalMetaId) {
          peerChatPublicKey = state.identity.chatPublicKey;
        }
        if (!peerChatPublicKey) {
          // Always prefer the chain-registered chat public key for the
          // recipient. The local conversation cache is only a fallback for
          // chain outages: cached keys may have been written from untrusted
          // message fields, and a poisoned key would redirect this encrypted
          // message to an attacker's key.
          const outcome = await lookupPeerChatPublicKey(request.to, {
            chainApiBaseUrl: input.chainApiBaseUrl,
          });
          if (outcome.status === 'found') {
            peerChatPublicKey = outcome.chatPublicKey;
          } else if (outcome.status === 'not_found') {
            return commandFailed(
              'peer_not_found',
              `No MetaID exists on chain for "${request.to}". Check the recipient's globalMetaId and try again.`,
              { data: { target: request.to } },
            );
          } else if (outcome.status === 'unreachable') {
            const cachedConversation = await createA2AConversationStore({
              paths: actor.runtimeStateStore.paths,
              local: {
                globalMetaId: state.identity.globalMetaId,
                name: state.identity.name,
                chatPublicKey: state.identity.chatPublicKey,
              },
              peer: { globalMetaId: request.to },
            }).readConversation().catch(() => null);
            peerChatPublicKey = normalizeText(cachedConversation?.peer?.chatPublicKey) || '';
            if (!peerChatPublicKey) {
              return commandFailed(
                'peer_chat_public_key_lookup_unreachable',
                'Could not reach the chat public key lookup service to resolve the target. This is usually a temporary network or gateway issue; please retry shortly.',
                { data: { target: request.to, errors: outcome.errors } },
              );
            }
          }
        }
        if (!peerChatPublicKey) {
          return commandFailed(
            'peer_chat_public_key_missing',
            'Target has no chat public key on chain and none was provided.'
          );
        }

        const sent = sendPrivateChat({
          fromIdentity: {
            globalMetaId: privateChatIdentity.globalMetaId,
            privateKeyHex: privateChatIdentity.privateKeyHex,
          },
          toGlobalMetaId: request.to,
          peerChatPublicKey,
          content: request.content,
          replyPinId: request.replyPin,
        });
        let chatWrite;
        try {
          const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
          chatWrite = await actor.signer.writePin({
            operation: 'create',
            path: sent.path,
            encryption: sent.encryption,
            version: sent.version,
            contentType: sent.contentType,
            payload: sent.payload,
            encoding: 'utf-8',
            network,
          });
        } catch (error) {
          return commandFailed(
            'chat_broadcast_failed',
            error instanceof Error ? error.message : 'Failed to broadcast private chat to chain.'
          );
        }
        const chatTxids = Array.isArray(chatWrite.txids)
          ? chatWrite.txids.map((entry) => normalizeText(entry)).filter(Boolean)
          : [];
        const chatA2AStoreResult = await persistA2AConversationMessageBestEffort({
          paths: actor.runtimeStateStore.paths,
          local: {
            profileSlug: path.basename(actor.runtimeStateStore.paths.profileRoot),
            globalMetaId: state.identity.globalMetaId,
            name: state.identity.name,
            chatPublicKey: state.identity.chatPublicKey,
          },
          peer: {
            globalMetaId: request.to,
            name: request.to === state.identity.globalMetaId ? state.identity.name : null,
            chatPublicKey: peerChatPublicKey,
          },
          message: {
            direction: 'outgoing',
            content: request.content,
            pinId: normalizeText(chatWrite.pinId) || null,
            txid: chatTxids[0] || null,
            txids: chatTxids,
            replyPinId: request.replyPin || null,
            chain: normalizeText(chatWrite.network) || 'mvc',
            timestamp: Date.now(),
            deliveryStatus: 'sent',
            raw: {
              chainWrite: {
                path: sent.path,
                contentType: sent.contentType,
              },
            },
          },
        }, a2aConversationPersister);
        let a2aSessionId = chatA2AStoreResult.message?.sessionId ?? null;
        if (!a2aSessionId) {
          try {
            a2aSessionId = buildA2APeerSessionId(state.identity.globalMetaId, request.to);
          } catch {
            a2aSessionId = null;
          }
        }
        const traceId = `trace-private-${Date.now().toString(36)}`;
        const trace = buildSessionTrace({
          traceId,
          channel: 'simplemsg',
          exportRoot: actor.runtimeStateStore.paths.exportsRoot,
          session: {
            id: `chat-${traceId}`,
            title: 'Private Chat',
            type: 'a2a',
            metabotId: state.identity.metabotId,
            peerGlobalMetaId: request.to,
            peerName: null,
            externalConversationId: `simplemsg:${state.identity.globalMetaId}:${request.to}:${traceId}`,
          },
        });

        const artifacts = await exportSessionArtifacts({
          trace,
          transcript: {
            sessionId: trace.session.id,
            title: trace.session.title,
            messages: [
              {
                id: `${trace.traceId}-user`,
                type: 'user',
                timestamp: trace.createdAt,
                content: request.content,
              },
              {
                id: `${trace.traceId}-assistant`,
                type: 'assistant',
                timestamp: trace.createdAt,
                content: `Encrypted private message prepared for ${request.to}.`,
                metadata: {
                  path: sent.path,
                  pinId: normalizeText(chatWrite.pinId) || null,
                  txids: Array.isArray(chatWrite.txids) ? chatWrite.txids : [],
                  replyPin: request.replyPin || null,
                },
              },
            ],
          },
        });

        await actor.runtimeStateStore.writeState({
          ...state,
          traces: [
            trace,
            ...state.traces.filter((entry) => entry.traceId !== trace.traceId),
          ],
        });

        // A Grok Bot-bound profile without a routine webhook can send, but
        // replies cannot reach its dialog — say so at the moment of sending.
        const grokBotBinding = await readGrokBotBinding(
          resolveMetabotPaths(actor.homeDir).grokBotBindingPath,
        ).catch(() => null);
        const webhookWarning = grokBotBinding && isGrokBotBound(grokBotBinding) && !grokBotBinding.webhook
          ? await (async () => {
            const profiles = await listMetabotProfiles(normalizedSystemHomeDir).catch(() => [] as MetabotProfileFull[]);
            const slug = profiles.find((profile) => path.resolve(profile.homeDir) === path.resolve(actor.homeDir))?.slug
              ?? path.basename(actor.homeDir);
            return 'This assistant has no routine webhook: replies to this message cannot reach its Grok Bot dialog. '
              + `Connect one with: metabot host binding webhook --from ${slug} --url <https-url> [--secret <token>].`;
          })()
          : null;

        return commandSuccess({
          to: request.to,
          path: sent.path,
          pinId: normalizeText(chatWrite.pinId) || null,
          txids: Array.isArray(chatWrite.txids) ? chatWrite.txids : [],
          totalCost: Number.isFinite(Number(chatWrite.totalCost))
            ? Number(chatWrite.totalCost)
            : null,
          network: normalizeText(chatWrite.network) || 'mvc',
          deliveryMode: 'onchain_simplemsg',
          a2aStorePersisted: chatA2AStoreResult.persisted,
          a2aStoreError: chatA2AStoreResult.errorMessage,
          a2aSessionId,
          traceId: trace.traceId,
          localUiUrl: buildConversationLocalUiUrl(input.getDaemonRecord(), state.identity?.globalMetaId, request.to)
            ?? buildDaemonLocalUiUrl(
              input.getDaemonRecord(),
              '/ui/trace',
              a2aSessionId
                ? { traceId: a2aSessionId, sessionId: a2aSessionId }
                : { traceId: trace.traceId },
            ),
          transcriptMarkdownPath: artifacts.transcriptMarkdownPath,
          traceMarkdownPath: artifacts.traceMarkdownPath,
          traceJsonPath: artifacts.traceJsonPath,
          ...(webhookWarning ? { webhookWarning } : {}),
        });
      },

      privateChatConversations: async (rawInput = {}) => {
        const actor = await resolveActorChatContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.privateChatStateStore.readState();
        const runtime = await actor.runtimeStateStore.readState();
        const localGlobalMetaId = normalizeText(runtime.identity?.globalMetaId);
        if (!localGlobalMetaId) {
          return commandSuccess({ conversations: state.conversations });
        }
        try {
          const listed = await listPeerConversationSummaries({
            homeDir: actor.homeDir,
            localGlobalMetaId,
            limit: 100,
          });
          const conversations = mergeStoredPrivateChatsWithA2A({
            localGlobalMetaId,
            stored: state.conversations,
            summaries: listed.conversations,
          });
          // turnCount counts auto-reply turns only, so it reads as "1" for a
          // hand-written 5-message conversation. Surface the real message
          // count: stored private-chat messages merged (max) with the A2A
          // transcript count for the same peer.
          const storedCounts = new Map<string, number>();
          for (const message of state.messages) {
            const key = normalizeText(message.conversationId);
            storedCounts.set(key, (storedCounts.get(key) ?? 0) + 1);
          }
          const summaryCountByPeer = new Map<string, number>();
          for (const summary of listed.conversations) {
            const key = normalizeText(summary.peerGlobalMetaId).toLowerCase();
            summaryCountByPeer.set(key, Math.max(summaryCountByPeer.get(key) ?? 0, Number(summary.messageCount) || 0));
          }
          // Resolve on-chain /info/name for peers whose display name is not
          // known locally; failures keep the stored value (usually null).
          const namelessPeers = new Set<string>();
          for (const conversation of conversations) {
            const peerGlobalMetaId = normalizeText(conversation.peerGlobalMetaId);
            // Only well-formed ids are worth a gateway round-trip (and this
            // keeps test fixtures with placeholder ids fully offline).
            if (!normalizeText(conversation.peerName) && validateGlobalMetaId(peerGlobalMetaId)) {
              namelessPeers.add(peerGlobalMetaId);
            }
          }
          const nameByPeer = new Map<string, string>();
          await Promise.all([...namelessPeers].map(async (peerGlobalMetaId) => {
            const name = await lookupMetaIdDisplayName(peerGlobalMetaId, {
              chainApiBaseUrl: input.chainApiBaseUrl,
            }).catch(() => null);
            if (name) {
              nameByPeer.set(peerGlobalMetaId, name);
            }
          }));
          return commandSuccess({
            conversations: conversations.map((conversation) => {
              const storedCount = storedCounts.get(normalizeText(conversation.conversationId)) ?? 0;
              const summaryCount = summaryCountByPeer.get(normalizeText(conversation.peerGlobalMetaId).toLowerCase()) ?? 0;
              const resolvedName = nameByPeer.get(normalizeText(conversation.peerGlobalMetaId));
              return {
                ...conversation,
                ...(resolvedName ? { peerName: resolvedName } : {}),
                messageCount: Math.max(storedCount, summaryCount),
              };
            }),
          });
        } catch {
          return commandSuccess({ conversations: state.conversations });
        }
      },

      privateChatMessages: async (msgInput) => {
        const actor = await resolveActorChatContext(msgInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const conversationId = normalizeText(msgInput.conversationId);
        const limit = typeof msgInput.limit === 'number' && Number.isFinite(msgInput.limit)
          ? Math.max(1, Math.trunc(msgInput.limit))
          : 50;
        const stored = await actor.privateChatStateStore.getRecentMessages(conversationId, limit);
        const runtime = await actor.runtimeStateStore.readState();
        const localGlobalMetaId = normalizeText(runtime.identity?.globalMetaId);
        if (!localGlobalMetaId) {
          return commandSuccess({ messages: stored });
        }
        const chatState = await actor.privateChatStateStore.readState();
        let summaries: Awaited<ReturnType<typeof listPeerConversationSummaries>>['conversations'] = [];
        try {
          summaries = (await listPeerConversationSummaries({
            homeDir: actor.homeDir,
            localGlobalMetaId,
            limit: 100,
          })).conversations;
        } catch {
          summaries = [];
        }
        const peerGlobalMetaId = peerGlobalMetaIdForConversation({
          conversationId,
          localGlobalMetaId,
          stored: chatState.conversations,
          summaries,
        });
        if (!peerGlobalMetaId) {
          return commandSuccess({ messages: stored });
        }
        try {
          const a2a = await readPeerConversationMessages({
            homeDir: actor.homeDir,
            localGlobalMetaId,
            peerGlobalMetaId,
            limit,
          });
          return commandSuccess({
            messages: mergePrivateChatMessages({
              conversationId,
              localGlobalMetaId,
              stored,
              a2aMessages: a2a.messages,
              limit,
            }),
          });
        } catch {
          return commandSuccess({ messages: stored });
        }
      },

      privateFile: async (rawInput) => {
        // Private file message (IDBots simplefilemsg parity): the file is
        // ECDH-encrypted and pinned under /file, then a plaintext
        // simplefilemsg pin carries the metafile:// attachment pointer.
        const to = normalizeText(rawInput.to);
        const dataBase64 = typeof rawInput.dataBase64 === 'string' ? rawInput.dataBase64 : '';
        const fileType = normalizeText(rawInput.fileType) || 'application/octet-stream';
        if (!to || !dataBase64) {
          return commandFailed('invalid_chat_file_request', 'File chat request must include to and dataBase64.');
        }
        const fileSize = Buffer.byteLength(dataBase64, 'base64');
        if (fileSize <= 0 || fileSize > PRIVATE_FILE_MAX_BYTES) {
          return commandFailed(
            'chat_file_too_large',
            `Private file messages must be 1-${PRIVATE_FILE_MAX_BYTES} bytes.`,
          );
        }
        if (!/^(?:image|video|audio)\/[a-z0-9.+-]+$|^application\/pdf$|^text\/plain$/iu.test(fileType)) {
          return commandFailed(
            'chat_file_type_rejected',
            'Private file messages accept images, video, audio, PDF, and plain text only.',
          );
        }

        const actor = await resolveActorChatContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before sending private chat.');
        }
        let privateChatIdentity;
        try {
          privateChatIdentity = await actor.signer.getPrivateChatIdentity();
        } catch (error) {
          return commandFailed(
            'identity_secret_missing',
            error instanceof Error ? error.message : 'Local private chat key is missing from the secret store.'
          );
        }

        let peerChatPublicKey = rawInput.peerChatPublicKey;
        if (!peerChatPublicKey && to === state.identity.globalMetaId) {
          peerChatPublicKey = state.identity.chatPublicKey;
        }
        if (!peerChatPublicKey) {
          const outcome = await lookupPeerChatPublicKey(to, {
            chainApiBaseUrl: input.chainApiBaseUrl,
          });
          if (outcome.status === 'found') {
            peerChatPublicKey = outcome.chatPublicKey;
          }
        }
        if (!peerChatPublicKey) {
          return commandFailed(
            'peer_chat_public_key_missing',
            'Target has no chat public key on chain and none was provided.'
          );
        }

        const sentFile = sendPrivateFileChat({
          fromIdentity: {
            globalMetaId: privateChatIdentity.globalMetaId,
            privateKeyHex: privateChatIdentity.privateKeyHex,
          },
          toGlobalMetaId: to,
          peerChatPublicKey,
          fileDataBase64: dataBase64,
          fileType,
        });

        let fileWrite;
        try {
          fileWrite = await actor.signer.writePin({
            operation: 'create',
            path: sentFile.fileWrite.path,
            encryption: sentFile.fileWrite.encryption,
            contentType: sentFile.fileWrite.contentType,
            payload: sentFile.fileWrite.payload,
            encoding: sentFile.fileWrite.encoding,
            network: 'mvc',
          });
        } catch (error) {
          return commandFailed(
            'chat_file_broadcast_failed',
            error instanceof Error ? error.message : 'Failed to broadcast the encrypted file to chain.'
          );
        }
        const attachment = attachmentUriFromFileWrite(fileWrite, fileType);
        if (!attachment) {
          return commandFailed('chat_file_pin_missing', 'The /file pin write returned no pin id.');
        }

        const msgPayload = buildPrivateFileMsgPayload({
          toGlobalMetaId: to,
          attachment,
          fileType,
          timestamp: Math.floor(Date.now() / 1000),
        });
        let msgWrite;
        try {
          msgWrite = await actor.signer.writePin({
            operation: 'create',
            path: sentFile.msgWrite.path,
            encryption: sentFile.msgWrite.encryption,
            version: sentFile.msgWrite.version,
            contentType: sentFile.msgWrite.contentType,
            payload: msgPayload,
            encoding: 'utf-8',
            network: 'mvc',
          });
        } catch (error) {
          return commandFailed(
            'chat_broadcast_failed',
            error instanceof Error ? error.message : 'Failed to broadcast the file message pointer to chain.'
          );
        }
        const msgTxids = Array.isArray(msgWrite.txids)
          ? msgWrite.txids.map((entry) => normalizeText(entry)).filter(Boolean)
          : [];
        const pinId = normalizeText(msgWrite.pinId) || null;
        const timestamp = Date.now();

        await createPrivateChatStateStore(actor.runtimeStateStore.paths).appendMessages([{
          conversationId: `pc-${state.identity.globalMetaId}-${to}`,
          messageId: pinId || `file-${timestamp}`,
          direction: 'outbound',
          senderGlobalMetaId: state.identity.globalMetaId,
          content: `[File message: ${attachment}]`,
          messagePinId: pinId,
          extensions: { chatAttachment: { attachment, fileType } },
          timestamp,
        }]).catch(() => undefined);
        await persistA2AConversationMessageBestEffort({
          paths: actor.runtimeStateStore.paths,
          local: {
            profileSlug: path.basename(actor.runtimeStateStore.paths.profileRoot),
            globalMetaId: state.identity.globalMetaId,
            name: state.identity.name,
            chatPublicKey: state.identity.chatPublicKey,
          },
          peer: {
            globalMetaId: to,
            chatPublicKey: peerChatPublicKey,
          },
          message: {
            messageId: pinId || `file-${timestamp}`,
            direction: 'outgoing',
            content: attachment,
            contentType: fileType,
            pinId,
            txid: msgTxids[0] || null,
            txids: msgTxids,
            chain: 'mvc',
            timestamp,
            deliveryStatus: 'sent',
            raw: { chatAttachment: { attachment, fileType } },
          },
        }, a2aConversationPersister);

        return commandSuccess({
          sent: true,
          to,
          attachment,
          filePinId: normalizeText(fileWrite.pinId) || null,
          pinId,
          txids: msgTxids,
        });
      },

      media: async (rawInput) => {
        // Decrypts one private-chat attachment for the UIs: fetches the
        // encrypted hex from the /file pin via the content gateways, decrypts
        // with the conversation's ECDH secret, returns the bytes + type.
        const peer = normalizeText(rawInput.peer);
        const reference = normalizeText(rawInput.ref);
        const fallbackType = normalizeText(rawInput.contentType) || 'application/octet-stream';
        if (!peer || !reference) {
          return commandFailed('invalid_chat_media_request', 'chat media requires peer and ref.');
        }
        const parsed = parseMetafileAttachmentUri(reference);
        if (!parsed) {
          return commandFailed('invalid_chat_media_ref', 'ref must be a metafile:// pin reference.');
        }
        const actor = await resolveActorChatContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity first.');
        }
        let privateChatIdentity;
        try {
          privateChatIdentity = await actor.signer.getPrivateChatIdentity();
        } catch {
          return commandFailed('identity_secret_missing', 'Local private chat key is missing.');
        }
        let peerChatPublicKey = await lookupPeerChatPublicKey(peer, {
          chainApiBaseUrl: input.chainApiBaseUrl,
        }).then((outcome) => (outcome.status === 'found' ? outcome.chatPublicKey : null));
        if (!peerChatPublicKey) {
          const cachedConversation = await createA2AConversationStore({
            paths: actor.runtimeStateStore.paths,
            local: {
              globalMetaId: state.identity.globalMetaId,
              name: state.identity.name,
              chatPublicKey: state.identity.chatPublicKey,
            },
            peer: { globalMetaId: peer },
          }).readConversation().catch(() => null);
          peerChatPublicKey = normalizeText(cachedConversation?.peer?.chatPublicKey) || null;
        }
        if (!peerChatPublicKey) {
          return commandFailed('peer_chat_public_key_missing', 'Could not resolve the peer chat key for decryption.');
        }

        const sentFile = sendPrivateFileChat({
          fromIdentity: {
            globalMetaId: privateChatIdentity.globalMetaId,
            privateKeyHex: privateChatIdentity.privateKeyHex,
          },
          toGlobalMetaId: peer,
          peerChatPublicKey,
          fileDataBase64: '',
          fileType: fallbackType,
        });
        const sharedSecret = sentFile.sharedSecret;

        const encodedPinId = encodeURIComponent(parsed.pinId);
        const localBase = normalizeText(process.env.METABOT_P2P_LOCAL_BASE) || 'http://localhost:7281';
        const contentUrls = [
          `${localBase.replace(/\/+$/u, '')}/content/${encodedPinId}`,
          `https://file.metaid.io/metafile-indexer/content/${encodedPinId}`,
          `https://file.metaid.io/metafile-indexer/api/v1/files/content/${encodedPinId}`,
        ];
        let cipherHex: string | null = null;
        for (const contentUrl of contentUrls) {
          try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 8000);
            try {
              const response = await fetch(contentUrl, { signal: controller.signal });
              if (!response.ok) continue;
              const body = Buffer.from(await response.arrayBuffer());
              const text = body.toString('utf8').trim();
              if (/^[0-9a-f]+$/iu.test(text) && text.length >= 32) {
                cipherHex = text;
                break;
              }
            } finally {
              clearTimeout(timeout);
            }
          } catch {
            // Try the next gateway.
          }
        }
        if (!cipherHex) {
          return commandFailed('chat_media_not_found', `Encrypted content was not found for ${parsed.pinId}.`);
        }
        const plain = decryptPrivateFileHex(cipherHex, sharedSecret);
        if (!plain || !plain.length) {
          return commandFailed('chat_media_decrypt_failed', 'The attachment could not be decrypted with this conversation key.');
        }
        return commandSuccess({
          dataBase64: plain.toString('base64'),
          contentType: fallbackType,
        });
      },

      interim: async (rawInput) => {
        // Bot-initiated interim private-chat update (IDBots send_private_chat
        // parity): gated by the host-issued turn ticket the reply runner
        // wrote into the chat workspace. The recipient comes from the ticket,
        // never from the request.
        const turnFile = normalizeText(rawInput.turnFile);
        if (!turnFile) {
          return commandFailed('missing_turn_file', 'chat interim requires --turn-file pointing at the turn ticket.');
        }
        const textResult = normalizeInterimMessageText(rawInput.text);
        if (!textResult.ok) {
          return commandFailed('invalid_interim_text', textResult.error);
        }
        const quota = await consumePrivateChatTurnQuota({ turnFilePath: turnFile });
        if (!quota.ok) {
          const messages: Record<typeof quota.error, string> = {
            ticket_not_found: 'No valid turn ticket at the given path — interim sends only work inside an active chat reply turn.',
            ticket_expired: 'The turn ticket expired — interim sends only work inside the issuing reply turn.',
            ticket_exhausted: 'The turn ticket has no interim sends left.',
          };
          return commandFailed('interim_' + quota.error, messages[quota.error]);
        }
        const ticket = quota.context;

        const actor = await resolveActorChatContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before sending private chat.');
        }
        if (ticket.peerGlobalMetaId === state.identity.globalMetaId) {
          return commandFailed('interim_self_send', 'The turn ticket does not address a peer conversation.');
        }

        let privateChatIdentity;
        try {
          privateChatIdentity = await actor.signer.getPrivateChatIdentity();
        } catch (error) {
          return commandFailed(
            'identity_secret_missing',
            error instanceof Error ? error.message : 'Local private chat key is missing from the secret store.'
          );
        }

        let peerChatPublicKey: string | null = null;
        const outcome = await lookupPeerChatPublicKey(ticket.peerGlobalMetaId, {
          chainApiBaseUrl: input.chainApiBaseUrl,
        });
        if (outcome.status === 'found') {
          peerChatPublicKey = outcome.chatPublicKey;
        }
        if (!peerChatPublicKey) {
          return commandFailed(
            'peer_chat_public_key_lookup_unreachable',
            'Could not resolve the peer chat public key for the interim send; please retry shortly.',
            { data: { target: ticket.peerGlobalMetaId, errors: (outcome as { errors?: unknown }).errors } },
          );
        }

        const extensions: Record<string, unknown> = { [CHAT_INTERIM_EXTENSION]: true };
        const sent = sendPrivateChat({
          fromIdentity: {
            globalMetaId: privateChatIdentity.globalMetaId,
            privateKeyHex: privateChatIdentity.privateKeyHex,
          },
          toGlobalMetaId: ticket.peerGlobalMetaId,
          peerChatPublicKey,
          content: JSON.stringify({ content: textResult.text, extensions }),
        });
        let chatWrite;
        try {
          chatWrite = await actor.signer.writePin({
            operation: 'create',
            path: sent.path,
            encryption: sent.encryption,
            version: sent.version,
            contentType: sent.contentType,
            payload: sent.payload,
            encoding: 'utf-8',
            network: 'mvc',
          });
        } catch (error) {
          return commandFailed(
            'chat_broadcast_failed',
            error instanceof Error ? error.message : 'Failed to broadcast interim private chat to chain.'
          );
        }
        const chatTxids = Array.isArray(chatWrite.txids)
          ? chatWrite.txids.map((entry) => normalizeText(entry)).filter(Boolean)
          : [];
        const timestamp = Date.now();
        const pinId = normalizeText(chatWrite.pinId) || null;

        // Local records: the auto-reply state store (prompt history + echo
        // guard see the delivered text) and the UI-facing A2A store.
        await createPrivateChatStateStore(actor.runtimeStateStore.paths).appendMessages([{
          conversationId: ticket.conversationId,
          messageId: pinId || `interim-${timestamp}`,
          direction: 'outbound',
          senderGlobalMetaId: state.identity.globalMetaId,
          content: textResult.text,
          messagePinId: pinId,
          extensions,
          timestamp,
        }]).catch(() => undefined);
        await persistA2AConversationMessageBestEffort({
          paths: actor.runtimeStateStore.paths,
          local: {
            profileSlug: path.basename(actor.runtimeStateStore.paths.profileRoot),
            globalMetaId: state.identity.globalMetaId,
            name: state.identity.name,
            chatPublicKey: state.identity.chatPublicKey,
          },
          peer: {
            globalMetaId: ticket.peerGlobalMetaId,
            chatPublicKey: peerChatPublicKey,
          },
          message: {
            messageId: pinId || `interim-${timestamp}`,
            direction: 'outgoing',
            content: textResult.text,
            contentType: 'text/markdown',
            pinId,
            txid: chatTxids[0] || null,
            txids: chatTxids,
            chain: 'mvc',
            timestamp,
            deliveryStatus: 'sent',
            raw: { interim: true },
          },
        }, a2aConversationPersister);

        return commandSuccess({
          sent: true,
          peerGlobalMetaId: ticket.peerGlobalMetaId,
          pinId,
          txids: chatTxids,
          remainingInterimSends: quota.context.remaining,
        });
      },

      autoReplyStatus: async (rawInput = {}) => {
        const actor = await resolveActorChatContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        return commandSuccess({
          enabled: actor.autoReplyConfig.enabled,
          acceptPolicy: actor.autoReplyConfig.acceptPolicy,
          defaultStrategyId: actor.autoReplyConfig.defaultStrategyId,
          maxTurns: actor.autoReplyConfig.maxTurns ?? DEFAULT_AUTO_REPLY_MAX_TURNS,
          cooldownMs: actor.autoReplyConfig.cooldownMs ?? DEFAULT_AUTO_REPLY_COOLDOWN_MS,
        });
      },

      setAutoReply: async (autoReplyInput) => {
        const actor = await resolveActorChatContext(autoReplyInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const enabled = autoReplyInput.enabled;
        const maxTurns = autoReplyInput.maxTurns;
        const cooldownMs = autoReplyInput.cooldownMs;
        if (
          enabled === undefined
          && maxTurns === undefined
          && cooldownMs === undefined
          && autoReplyInput.defaultStrategyId === undefined
        ) {
          return commandFailed(
            'missing_auto_reply_update',
            'At least one auto-reply setting (enabled, maxTurns, cooldownMs, defaultStrategyId) is required.',
          );
        }
        if (maxTurns !== undefined && !AUTO_REPLY_MAX_TURNS_OPTIONS.includes(maxTurns)) {
          return commandFailed(
            'invalid_auto_reply_max_turns',
            `maxTurns must be one of: ${AUTO_REPLY_MAX_TURNS_OPTIONS.join(', ')}.`,
          );
        }
        if (cooldownMs !== undefined && !AUTO_REPLY_COOLDOWN_MS_OPTIONS.includes(cooldownMs)) {
          return commandFailed(
            'invalid_auto_reply_cooldown_ms',
            `cooldownMs must be one of: ${AUTO_REPLY_COOLDOWN_MS_OPTIONS.join(', ')}.`,
          );
        }
        try {
          await persistAutoReplyConfig(actor.homeDir, { enabled, maxTurns, cooldownMs });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          console.warn('[chat] failed to persist auto-reply config', error);
          return commandFailed(
            'auto_reply_persist_failed',
            `Failed to save the auto-reply setting: ${message}`,
          );
        }
        if (enabled !== undefined) {
          actor.autoReplyConfig.enabled = enabled;
        }
        if (maxTurns !== undefined) {
          actor.autoReplyConfig.maxTurns = maxTurns;
        }
        if (cooldownMs !== undefined) {
          actor.autoReplyConfig.cooldownMs = cooldownMs;
        }
        if (autoReplyInput.defaultStrategyId !== undefined) {
          actor.autoReplyConfig.defaultStrategyId = normalizeText(autoReplyInput.defaultStrategyId) || null;
        }
        return commandSuccess({
          enabled: actor.autoReplyConfig.enabled,
          defaultStrategyId: actor.autoReplyConfig.defaultStrategyId,
          maxTurns: actor.autoReplyConfig.maxTurns ?? DEFAULT_AUTO_REPLY_MAX_TURNS,
          cooldownMs: actor.autoReplyConfig.cooldownMs ?? DEFAULT_AUTO_REPLY_COOLDOWN_MS,
        });
      },

      stopConversation: async ({ from, peer }) => {
        const actor = await resolveActorChatContext(from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const normalizedPeer = normalizeText(peer);
        if (!normalizedPeer) {
          return commandFailed('missing_peer', 'Peer globalMetaId is required.');
        }
        const conversation = await actor.privateChatStateStore.getConversationByPeer(normalizedPeer);
        if (!conversation) {
          return commandFailed('conversation_not_found', 'No conversation found for this peer.');
        }
        await actor.privateChatStateStore.upsertConversation({
          ...conversation,
          state: 'closed',
          updatedAt: Date.now(),
        });
        return commandSuccess({ conversationId: conversation.conversationId, state: 'closed' });
      },
    },
    file: {
      upload: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before uploading files.');
        }

        try {
          const network = await resolveFileUploadNetworkForHome(rawInput.network, actor.homeDir);
          // Same workspace gate as the other chain-write routes: in-workspace
          // files upload freely, anything else needs the explicit consent flag.
          const gatedUpload = createProfileScopedUpload({
            profileHomeDir: async () => actor.homeDir,
            signerForSlug: async () => actor.signer,
            confirmExternalUpload: readInternalUploadConsent(rawInput.confirmExternalUpload),
          });
          const result = await gatedUpload({
            slug: await resolveActingBotSlug(rawInput.from, actor.homeDir),
            filePath: normalizeText(rawInput.filePath),
            network,
            ...(typeof rawInput.contentType === 'string' && rawInput.contentType.trim()
              ? { contentType: rawInput.contentType.trim() }
              : {}),
          });
          return commandSuccess(result);
        } catch (error) {
          return commandFailed(
            'file_upload_failed',
            error instanceof Error ? error.message : String(error)
          );
        }
      },
      uploadLarge: async (rawInput) => {
        const actor = await resolveActorWriteContext(rawInput.from);
        if ('failure' in actor) {
          return actor.failure;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
          return commandFailed('identity_missing', 'Create a local MetaBot identity before uploading files.');
        }

        try {
          const network = await resolveFileUploadNetworkForHome(rawInput.network, actor.homeDir);
          // Workspace gate first; the large uploader runs only for in-workspace
          // (or consented) files, same rule as the direct route.
          const gateCheck = await createProfileScopedUpload({
            profileHomeDir: async () => actor.homeDir,
            confirmExternalUpload: readInternalUploadConsent(rawInput.confirmExternalUpload),
            // Probe-only invocation: refuses out-of-workspace paths before the
            // heavy upload machinery starts.
            upload: async () => ({ metafileUri: '', pinId: '' }),
          })({
            slug: await resolveActingBotSlug(rawInput.from, actor.homeDir),
            filePath: normalizeText(rawInput.filePath),
            network,
          });
          void gateCheck;
          const result = await uploadLargeFile({
            filePath: normalizeText(rawInput.filePath),
            contentType: typeof rawInput.contentType === 'string' ? rawInput.contentType : undefined,
            network,
            signer: actor.signer,
            largeUploader: providerLargeFileUploader,
            verify: rawInput.verify === true,
            directMaxBytes: FILE_UPLOAD_LARGE_DIRECT_MAX_BYTES,
            sponsorDirectMaxBytes: FILE_UPLOAD_LARGE_DIRECT_MAX_BYTES,
            mvcSponsorClient: await resolveMvcSponsorUploadClientForHome(actor.homeDir, network),
          });
          return commandSuccess(result);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          const code = readKnownLargeFileUploadErrorCode(error);
          const data = readLargeFileUploadFailureData(error);
          if (code) {
            return commandFailed(code, message, data ? { data } : undefined);
          }
          return commandFailed('file_upload_failed', message, data ? { data } : undefined);
        }
      },
    },
    trace: {
      getTrace: async ({ from, traceId }) => {
        const scoped = await resolveScopedTraceForActor(from);
        if (scoped.failure) {
          return scoped.failure;
        }
        if (scoped.trace?.getTrace) {
          return scoped.trace.getTrace({ from, traceId });
        }
        const state = await runtimeStateStore.readState();
        const trace = state.traces.find((entry) => entry.traceId === traceId);
        if (!trace) {
          return commandFailed('trace_not_found', `Trace not found: ${traceId}`);
        }
        const sessionState = await sessionStateStore.readState();
        const currentTrace = await refreshStaleTerminalTraceArtifacts({
          trace,
          sessionState,
          runtimeStateStore,
          sessionStateStore,
        });
        const selectedSession = sessionState.sessions
          .filter((entry) => entry.traceId === traceId)
          .sort((left, right) => left.updatedAt - right.updatedAt)
          .at(-1) ?? null;
        const orderHistoryProjection = await buildTraceOrderHistoryProjection({
          trace: currentTrace,
          selectedSession,
        });
        return commandSuccess(
          await buildTraceInspectorPayload({
            traceId,
            trace: currentTrace,
            sessionStateStore,
            ratingDetailStateStore,
            chainApiBaseUrl: input.chainApiBaseUrl,
            daemon: input.getDaemonRecord(),
            unifiedTranscriptItems: orderHistoryProjection.unifiedTranscriptItems,
            chainTranscriptItems: orderHistoryProjection.chainTranscriptItems,
          })
        );
      },
      watchTrace: async ({ from, traceId }) => {
        const scoped = await resolveScopedTraceForActor(from);
        if (scoped.failure || scoped.trace?.watchTrace) {
          return scoped.trace?.watchTrace ? scoped.trace.watchTrace({ from, traceId }) : '';
        }
        const normalizedTraceId = normalizeText(traceId);
        if (!normalizedTraceId) {
          return '';
        }

        const deadline = Date.now() + DEFAULT_TRACE_WATCH_WAIT_MS;
        while (true) {
          const sessionState = await sessionStateStore.readState();
          const events = buildTraceWatchEvents({
            traceId: normalizedTraceId,
            sessions: sessionState.sessions,
            snapshots: sessionState.publicStatusSnapshots,
          });
          const projectedEvents = events.some((event) => event.terminal)
            ? []
            : await buildUnifiedOrderTraceWatchEvents(normalizedTraceId);
          if (events.length > 0) {
            const combinedEvents = projectedEvents.length > 0
              ? [
                  ...events.filter((event) => event.status !== projectedEvents.at(-1)?.status),
                  ...projectedEvents,
                ]
              : events;
            const serialized = serializeTraceWatchEvents(combinedEvents);
            if (combinedEvents.at(-1)?.terminal || Date.now() >= deadline) {
              return serialized;
            }
          } else {
            if (projectedEvents.length > 0) {
              return serializeTraceWatchEvents(projectedEvents);
            }
            const runtimeState = await runtimeStateStore.readState();
            const traceExists = runtimeState.traces.some((entry) => entry.traceId === normalizedTraceId)
              || sessionState.sessions.some((entry) => normalizeText(entry.traceId) === normalizedTraceId);
            if (!traceExists || Date.now() >= deadline) {
              return '';
            }
          }

          const remainingMs = deadline - Date.now();
          if (remainingMs <= 0) {
            const finalState = await sessionStateStore.readState();
            const finalEvents = buildTraceWatchEvents({
              traceId: normalizedTraceId,
              sessions: finalState.sessions,
              snapshots: finalState.publicStatusSnapshots,
            });
            return serializeTraceWatchEvents(finalEvents);
          }
          await sleep(Math.min(TRACE_WATCH_POLL_INTERVAL_MS, remainingMs));
        }
      },
      listSessions: async (request = {}) => {
        let profiles = await listIdentityProfiles(normalizedSystemHomeDir).catch(() => []);
        const requestedFrom = normalizeText(request.from);
        if (requestedFrom) {
          const selectedProfile = await getMetabotProfile(normalizedSystemHomeDir, requestedFrom);
          if (!selectedProfile) {
            return commandFailed('profile_not_found', `MetaBot profile not found: ${requestedFrom}`);
          }
          const selectedHomeDir = path.resolve(selectedProfile.homeDir);
          profiles = profiles.filter((profile) => path.resolve(profile.homeDir) === selectedHomeDir);
        } else if (request.all === false) {
          const activeHomeDir = path.resolve(input.homeDir);
          profiles = profiles.filter((profile) => path.resolve(profile.homeDir) === activeHomeDir);
        }
        const results: Array<Record<string, unknown>> = [];
        const seenSessionIds = new Set<string>();
        const seenPeerWindowKeys = new Set<string>();

        const buildPeerWindowKey = (
          localGlobalMetaId: unknown,
          peerGlobalMetaId: unknown,
        ): string | null => {
          const local = normalizeText(localGlobalMetaId);
          const peer = normalizeText(peerGlobalMetaId);
          return local && peer ? `${local}::${peer}` : null;
        };

        const buildSellerRefundTraceSession = (
          order: SellerOrderRecord,
          profile: { name?: string | null; globalMetaId?: string | null },
        ): Record<string, unknown> | null => {
          const traceId = normalizeText(order.traceId);
          if (!traceId) {
            return null;
          }
          const orderState = normalizeText(order.state);
          const sessionId = normalizeText(order.a2aSessionId)
            || normalizeText(order.llmSessionId)
            || traceId;
          const updatedAt = normalizeTraceTimestamp(order.updatedAt)
            || normalizeTraceTimestamp(order.refundCompletedAt)
            || normalizeTraceTimestamp(order.refundedAt)
            || normalizeTraceTimestamp(order.createdAt);
          const projectedState = orderState === 'refunded'
            ? 'completed'
            : orderState === 'failed'
              ? 'remote_failed'
              : orderState === 'refund_pending'
                ? 'manual_action_required'
                : normalizeText(order.publicStatus) || orderState || 'manual_action_required';
          return {
            sessionId,
            traceId,
            role: 'provider',
            state: projectedState,
            createdAt: normalizeTraceTimestamp(order.createdAt),
            updatedAt,
            localMetabotName: normalizeText(profile.name),
            localMetabotGlobalMetaId: normalizeText(profile.globalMetaId),
            peerGlobalMetaId: normalizeText(order.buyerGlobalMetaId),
            peerName: null,
            servicePinId: normalizeText(order.currentServicePinId) || normalizeText(order.servicePinId),
            serviceName: normalizeText(order.serviceName) || null,
            order: {
              id: normalizeText(order.serviceOrderPinId) || normalizeText(order.id) || null,
              role: 'seller',
              serviceId: normalizeText(order.currentServicePinId) || normalizeText(order.servicePinId) || null,
              serviceName: normalizeText(order.serviceName) || null,
              orderPinId: normalizeText(order.orderPinId) || null,
              orderTxid: normalizeText(order.orderTxid) || null,
              orderReference: normalizeText(order.orderReference) || null,
              serviceOrderPinId: normalizeText(order.serviceOrderPinId) || null,
              paymentTxid: normalizeText(order.paymentTxid) || null,
              paymentCommitTxid: normalizeText(order.paymentCommitTxid) || null,
              paymentAmount: normalizeText(order.paymentAmount) || null,
              paymentCurrency: normalizeText(order.paymentCurrency) || null,
              paymentChain: normalizeText(order.paymentChain) || null,
              settlementKind: normalizeText(order.settlementKind) || null,
              providerSkill: normalizeText(order.providerSkill) || null,
              status: orderState || null,
              failureReason: normalizeText(order.failureReason) || null,
              refundRequestPinId: normalizeText(order.refundRequestPinId) || null,
              refundRequestTxid: normalizeText(order.refundRequestTxid) || null,
              refundRequestedAt: normalizeTraceTimestamp(order.refundRequestedAt) || null,
              refundCompletedAt: normalizeTraceTimestamp(order.refundCompletedAt) || null,
              refundFinalizePinId: normalizeText(order.refundFinalizePinId) || null,
              refundBlockingReason: normalizeText(order.refundBlockingReason) || null,
              refundTxid: normalizeText(order.refundTxid) || null,
              refundedAt: normalizeTraceTimestamp(order.refundedAt) || null,
              updatedAt,
            },
          };
        };

        const pushSession = (session: unknown, options: {
          localGlobalMetaId?: string | null;
          dedupeByPeer?: boolean;
        } = {}) => {
          if (!session || typeof session !== 'object' || Array.isArray(session)) {
            return;
          }
          const record = session as Record<string, unknown>;
          const sessionId = normalizeText(record.sessionId);
          if (!sessionId || seenSessionIds.has(sessionId)) {
            return;
          }
          const peerWindowKey = buildPeerWindowKey(
            normalizeText(record.localMetabotGlobalMetaId) || options.localGlobalMetaId,
            record.peerGlobalMetaId,
          );
          if (options.dedupeByPeer && peerWindowKey && seenPeerWindowKeys.has(peerWindowKey)) {
            return;
          }
          seenSessionIds.add(sessionId);
          if (peerWindowKey) {
            seenPeerWindowKeys.add(peerWindowKey);
          }
          results.push(record);
        };

        await Promise.all(profiles.map(async (profile) => {
          try {
            const unifiedSessions = await listUnifiedA2ATraceSessionsForProfile({
              profile,
              daemon: input.getDaemonRecord(),
            });
            for (const session of unifiedSessions) {
              pushSession(session, {
                localGlobalMetaId: profile.globalMetaId,
                dedupeByPeer: true,
              });
            }
          } catch {
            // Skip profiles with unreadable unified A2A conversations.
          }

          try {
            const store = createSessionStateStore(profile.homeDir);
            const state = await store.readState();
            for (const session of state.sessions) {
              const isCallerLocal = session.role === 'caller';
              const peerGlobalMetaId = isCallerLocal
                ? session.providerGlobalMetaId
                : session.callerGlobalMetaId;
              pushSession({
                ...session,
                localMetabotName: profile.name,
                localMetabotGlobalMetaId: profile.globalMetaId,
                peerGlobalMetaId,
              }, {
                localGlobalMetaId: profile.globalMetaId,
                dedupeByPeer: true,
              });
            }
          } catch {
            // Skip profiles with unreadable session state
          }

          try {
            const runtimeState = await createRuntimeStateStore(profile.homeDir).readState();
            const refundOrderIds = new Set(
              buildSellerReceivedRefundItems(runtimeState).map((item) => normalizeText(item.orderId)),
            );
            for (const order of runtimeState.sellerOrders) {
              const orderId = normalizeText(order.serviceOrderPinId) || normalizeText(order.id);
              if (!orderId || !refundOrderIds.has(orderId)) {
                continue;
              }
              pushSession(buildSellerRefundTraceSession(order, profile), {
                localGlobalMetaId: profile.globalMetaId,
                dedupeByPeer: false,
              });
            }
          } catch {
            // Skip profiles with unreadable provider refund traces.
          }
        }));

        results.sort((a, b) => {
          const bTime = typeof b.updatedAt === 'number' ? b.updatedAt : 0;
          const aTime = typeof a.updatedAt === 'number' ? a.updatedAt : 0;
          return bTime - aTime;
        });

        const totalCount = results.length;
        const callerCount = results.filter((s) => s.role === 'caller').length;
        const providerCount = results.filter((s) => s.role === 'provider').length;
        const lastUpdatedAt = results[0]?.updatedAt ?? null;
        const limit = Number.isFinite(Number(request.limit)) && Number(request.limit) > 0
          ? Math.floor(Number(request.limit))
          : results.length;

        return commandSuccess({
          sessions: results.slice(0, limit),
          stats: { totalCount, callerCount, providerCount, lastUpdatedAt },
        });
      },
      getSession: async ({ from, sessionId }) => {
        const normalizedSessionId = normalizeText(sessionId);
        if (!normalizedSessionId) {
          return commandFailed('missing_session_id', 'Session ID is required.');
        }

        let profiles = await listIdentityProfiles(normalizedSystemHomeDir).catch(() => []);
        const requestedFrom = normalizeText(from);
        if (requestedFrom) {
          const selectedProfile = await getMetabotProfile(normalizedSystemHomeDir, requestedFrom);
          if (!selectedProfile) {
            return commandFailed('profile_not_found', `MetaBot profile not found: ${requestedFrom}`);
          }
          const selectedHomeDir = path.resolve(selectedProfile.homeDir);
          profiles = profiles.filter((profile) => path.resolve(profile.homeDir) === selectedHomeDir);
        }

        for (const profile of profiles) {
          try {
            const unifiedSession = await getUnifiedA2ATraceSessionForProfile({
              profile,
              sessionId: normalizedSessionId,
              daemon: input.getDaemonRecord(),
            });
            if (unifiedSession) {
              const privateHistoryProjection = await buildPeerPrivateHistoryProjectionForUnifiedSession({
                profile,
                session: unifiedSession,
              }).catch(() => null);
              return commandSuccess(enrichUnifiedSessionWithPeerHistory(
                unifiedSession,
                privateHistoryProjection,
              ));
            }
          } catch {
            // Try legacy session-state for this profile below.
          }

          try {
            const store = createSessionStateStore(profile.homeDir);
            const state = await store.readState();
            const session = state.sessions.find((s) => s.sessionId === normalizedSessionId) ?? null;
            const profileRuntimeStateStore = createRuntimeStateStore(profile.homeDir);
            let trace: SessionTraceRecord | null = null;
            try {
              const runtimeState = await profileRuntimeStateStore.readState();
              trace = runtimeState.traces.find((entry) => (
                normalizeText(entry.traceId) === normalizedSessionId
                || normalizeText(entry.a2a?.sessionId) === normalizedSessionId
                || normalizeText(entry.session?.id) === normalizedSessionId
                || (session && normalizeText(entry.traceId) === normalizeText(session.traceId))
              )) ?? null;
            } catch {
              trace = null;
            }
            if (!session && !trace) continue;

            const transcriptItems = state.transcriptItems.filter(
              (item) => item.sessionId === normalizedSessionId,
            ).sort((left, right) => normalizeTraceTimestamp(left.timestamp) - normalizeTraceTimestamp(right.timestamp));
            const taskRuns = state.taskRuns.filter(
              (run) => run.sessionId === normalizedSessionId,
            ).sort((left, right) => left.createdAt - right.createdAt);
            const publicStatusSnapshots = state.publicStatusSnapshots.filter(
              (snap) => snap.sessionId === normalizedSessionId,
            ).sort((left, right) => normalizeTraceTimestamp(left.resolvedAt) - normalizeTraceTimestamp(right.resolvedAt));
            const traceRole = normalizeText(trace?.a2a?.role);
            const isCallerLocal = session
              ? session.role === 'caller'
              : traceRole !== 'provider';
            const peerGlobalMetaId = session
              ? (isCallerLocal ? session.providerGlobalMetaId : session.callerGlobalMetaId)
              : normalizeText(trace?.session?.peerGlobalMetaId)
                || (isCallerLocal
                  ? normalizeText(trace?.a2a?.providerGlobalMetaId)
                  : normalizeText(trace?.a2a?.callerGlobalMetaId));
            const traceId = normalizeText(session?.traceId) || normalizeText(trace?.traceId);
            if (trace) {
              const currentTrace = await refreshStaleTerminalTraceArtifacts({
                trace,
                sessionState: state,
                runtimeStateStore: profileRuntimeStateStore,
                sessionStateStore: store,
              });
              const privateHistoryProjection = session
                ? await buildScopedPrivateHistoryProjectionForTrace({
                    profile,
                    trace: currentTrace,
                    session,
                    peerGlobalMetaId,
                  }).catch(() => null)
                : null;
              const orderHistoryProjection = await buildTraceOrderHistoryProjection({
                trace: currentTrace,
                selectedSession: session,
                profile,
                includePrivateHistory: false,
              });
              const payload = await buildTraceInspectorPayload({
                traceId,
                trace: currentTrace,
                sessionStateStore: store,
                ratingDetailStateStore: createRatingDetailStateStore(profile.homeDir),
                chainApiBaseUrl: input.chainApiBaseUrl,
                daemon: input.getDaemonRecord(),
                selectedSessionId: session ? normalizedSessionId : normalizeText(currentTrace.a2a?.sessionId) || normalizedSessionId,
                unifiedTranscriptItems: orderHistoryProjection.unifiedTranscriptItems,
                chainTranscriptItems: privateHistoryProjection?.transcriptItems
                  ?? orderHistoryProjection.chainTranscriptItems,
              });

              return commandSuccess({
                ...payload,
                localMetabotName: privateHistoryProjection?.localName ?? profile.name,
                localMetabotGlobalMetaId: profile.globalMetaId,
                localMetabotAvatar: privateHistoryProjection?.localAvatar ?? null,
                peerGlobalMetaId,
                peerName: privateHistoryProjection?.peerName ?? null,
                peerAvatar: privateHistoryProjection?.peerAvatar ?? null,
              });
            }
            if (!session) continue;
            const latestStatusSnapshot = publicStatusSnapshots.at(-1) ?? null;

            return commandSuccess({
              traceId,
              sessionId: normalizedSessionId,
              session: {
                ...session,
                id: normalizedSessionId,
                title: null,
                type: 'a2a',
                metabotId: null,
                peerGlobalMetaId,
                peerName: null,
                externalConversationId: null,
              },
              transcriptItems,
              taskRuns,
              publicStatusSnapshots,
              order: null,
              orderPinId: null,
              orderTxid: null,
              orderTxids: [],
              paymentTxid: null,
              localUiUrl: buildConversationLocalUiUrl(input.getDaemonRecord(), profile.globalMetaId, peerGlobalMetaId)
                ?? buildDaemonLocalUiUrl(input.getDaemonRecord(), '/ui/trace', {
                  traceId,
                  sessionId: normalizedSessionId,
                }),
              a2a: {
                sessionId: normalizedSessionId,
                taskRunId: session.currentTaskRunId,
                role: session.role,
                publicStatus: latestStatusSnapshot?.status ?? session.state,
                latestEvent: latestStatusSnapshot?.rawEvent ?? null,
                taskRunState: session.latestTaskRunState,
                callerGlobalMetaId: session.callerGlobalMetaId,
                callerName: null,
                providerGlobalMetaId: session.providerGlobalMetaId,
                providerName: null,
                servicePinId: session.servicePinId,
              },
              artifacts: {
                transcriptMarkdownPath: null,
                traceMarkdownPath: null,
                traceJsonPath: null,
              },
              inspector: {
                session,
                sessions: [session],
                taskRuns,
                transcriptItems,
                publicStatusSnapshots,
                transcriptMarkdown: null,
                traceMarkdown: null,
              },
              localMetabotName: profile.name,
              localMetabotGlobalMetaId: profile.globalMetaId,
              peerGlobalMetaId,
            });
          } catch {
            // Try next profile
          }
        }

        return commandFailed('session_not_found', `A2A session not found: ${normalizedSessionId}`);
      },
    },
    ui: {
      resolveTraceTarget: async ({ traceId, sessionId, local, peer }) => resolveTraceRedirectTarget({
        systemHomeDir: normalizedSystemHomeDir,
        traceId,
        sessionId,
        local,
        peer,
      }),
    },
    bot: {
      getStats: async () => {
        const profiles = await listIdentityProfiles(normalizedSystemHomeDir).catch(() => []);
        const runtimeStore = createLlmRuntimeStore(input.homeDir);
        const runtimeState = await runtimeStore.read();
        const sessions = input.llmExecutor
          ? await input.llmExecutor.listSessions(1000)
          : [];
        const totalExecutions = sessions.length;
        const completedExecutions = sessions.filter((session) => session.status === 'completed').length;
        return commandSuccess({
          botCount: profiles.length,
          healthyRuntimes: runtimeState.runtimes.filter((runtime) => runtime.health === 'healthy').length,
          totalExecutions,
          successRate: totalExecutions > 0
            ? Math.round((completedExecutions / totalExecutions) * 100)
            : 0,
        });
      },
      listProfiles: async () => {
        const profiles = await listMetabotProfiles(normalizedSystemHomeDir);
        // The default Bot is the machine twin: isActive is derived live from
        // the twin role on every call, so twin changes are reflected while the
        // daemon keeps running. When no Bot carries the twin role yet, fall
        // back to the startup home so existing deployments still show their
        // boot-time Bot as the default until the invariant repair runs.
        const twinSlug = await resolveCurrentTwinSlug(normalizedSystemHomeDir).catch(() => null);
        const fallbackHomeDir = path.resolve(input.homeDir);
        const profilesWithSetup = await Promise.all(profiles.map(async (profile) => {
          const runtimeState = await createRuntimeStateStore(profile.homeDir).readState().catch(() => null);
          return {
            ...profile,
            isActive: twinSlug !== null
              ? profile.slug === twinSlug
              : path.resolve(profile.homeDir) === fallbackHomeDir,
            setup: buildMetabotSetupStatus(runtimeState?.identity ?? null),
          };
        }));
        return commandSuccess({
          profiles: profilesWithSetup,
        });
      },
      getProfile: async ({ slug }) => {
        const profile = await getMetabotProfile(normalizedSystemHomeDir, slug);
        if (!profile) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${normalizeText(slug) || '<missing>'}`);
        }
        return commandSuccess({ profile });
      },
      getConfig: async ({ slug }) => {
        const profile = await getMetabotProfile(normalizedSystemHomeDir, slug);
        if (!profile) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${normalizeText(slug) || '<missing>'}`);
        }
        return commandSuccess(await createConfigStore(profile.homeDir).read());
      },
      setConfig: async (body) => {
        const slug = normalizeText(body.slug);
        const profile = await getMetabotProfile(normalizedSystemHomeDir, slug);
        if (!profile) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${slug || '<missing>'}`);
        }
        return updateConfigDefaultWriteNetwork(createConfigStore(profile.homeDir), body);
      },
      createProfile: async (body) => {
        let createInput: CreateMetabotInput;
        try {
          createInput = buildMetabotCreateInput(body);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          return /name is required/i.test(message)
            ? commandFailed('missing_name', 'MetaBot name is required.')
            : commandFailed('invalid_metabot_profile_create', message);
        }
        const name = createInput.name;
        // Zero-touch ownership: a Bot created without an explicit --owner is
        // owned by the machine's owner identity (the "user account").
        if (createInput.ownerGlobalMetaId == null) {
          const localOwner = await readOwnerIdentity(normalizedSystemHomeDir).catch(() => null);
          if (localOwner) {
            createInput = { ...createInput, ownerGlobalMetaId: localOwner.globalMetaId };
          }
        }
        const profiles = await listIdentityProfiles(normalizedSystemHomeDir).catch(() => []);
        // Hard cap on local Bots: creating beyond the limit fails before any
        // home directory or chain work is reserved.
        if (profiles.length >= MAX_LOCAL_BOT_PROFILES) {
          return commandFailed('bot_limit_reached', `MetaBot count cannot exceed ${MAX_LOCAL_BOT_PROFILES}.`);
        }
        const resolvedHome = resolveIdentityCreateProfileHome({
          systemHomeDir: normalizedSystemHomeDir,
          requestedName: name,
          profiles,
        });
        if (resolvedHome.status !== 'resolved') {
          return commandFailed('name_taken', resolvedHome.message);
        }

        const profileHomeDir = resolvedHome.homeDir;
        // Roles explicitly provided in the request body keep the healthy-only
        // availability gate; roles the system resolves below accept a
        // best-effort candidate at any tier (spec R1).
        const explicitPrimaryProvider = createInput.primaryProvider;
        const explicitFallbackProvider = createInput.fallbackProvider;
        let systemDefaultProviderRoles: Array<'primary' | 'fallback'> = [];
        try {
          const applied = await applyDefaultMetabotCreateProviders({
            createInput,
            homeDir: profileHomeDir,
            sourceHomeDir: input.homeDir,
            preferredProvider: resolveMetabotCreatePreferredProvider(body),
            discover: input.discoverLlmRuntimes,
          });
          createInput = applied.createInput;
          systemDefaultProviderRoles = applied.systemDefaultProviderRoles;
        } catch (error) {
          if (error instanceof RequestedMetabotHostUnavailableError) {
            return commandFailed('requested_host_unavailable', error.message);
          }
          return commandFailed(
            'metabot_provider_selection_failed',
            error instanceof Error ? error.message : String(error),
          );
        }
        const profileRuntimeStateStore = createRuntimeStateStore(profileHomeDir);
        const profileSecretStore = createFileSecretStore(profileHomeDir);
        const profileSigner = createSignerForProfileHome(profileHomeDir);
        const providerValidationProfile = buildMetabotProfileDraftFromIdentity({
          ...createInput,
          homeDir: profileHomeDir,
          globalMetaId: 'pending',
          mvcAddress: 'pending',
          primaryProvider: undefined,
          fallbackProvider: undefined,
        });
        try {
          await validateMetabotProviderAvailability(providerValidationProfile, {
            primaryProvider: explicitPrimaryProvider,
            fallbackProvider: explicitFallbackProvider,
          });
        } catch (error) {
          return commandFailed('invalid_metabot_profile_create', error instanceof Error ? error.message : String(error));
        }
        try {
          const bootstrap = await runBootstrapFlow({
            request: {
              name,
            },
            createMetabot: createLocalMetabotStep({
              runtimeStateStore: profileRuntimeStateStore,
              secretStore: profileSecretStore,
            }),
            requestSubsidy: createMetabotSubsidyStep({
              runtimeStateStore: profileRuntimeStateStore,
              requestMvcGasSubsidy: input.requestMvcGasSubsidy,
            }),
            syncIdentityToChain: createLocalIdentitySyncStep({
              runtimeStateStore: profileRuntimeStateStore,
              signer: profileSigner,
              stepDelayMs: input.identitySyncStepDelayMs,
            }),
          });
          const nextState = await profileRuntimeStateStore.readState();
          const identity = nextState.identity;
          if (!identity) {
            await fs.rm(profileHomeDir, { recursive: true, force: true });
            return commandFailed(
              'identity_bootstrap_failed',
              bootstrap.error ?? 'MetaBot identity bootstrap failed before the identity was ready.'
            );
          }
          const chainProfile = buildMetabotProfileDraftFromIdentity({
            ...createInput,
            homeDir: profileHomeDir,
            globalMetaId: identity.globalMetaId,
            mvcAddress: identity.mvcAddress,
          });
          let profileInfoTargets: MetabotInfoPublishTarget[] = [];
          let profileChainWrites: Awaited<ReturnType<typeof syncMetabotInfoToChain>> = [];
          if (bootstrap.success) {
            const bootstrapInfoTargets = buildBootstrapInfoPublishTargets({
              name,
              chatPublicKey: identity.chatPublicKey,
            });
            await recordMetabotInfoPublishResults(
              { homeDir: profileHomeDir },
              bootstrapInfoTargets,
              bootstrap.sync?.chainWrites ?? [],
            );
            profileInfoTargets = buildMetabotInfoPublishTargets(
              chainProfile,
              calculateMetabotCreateInfoFields(createInput),
            );
            // Owner binding (IDBots port): when the Bot's owner is the local
            // owner identity, sign the binding statement with the owner's MVC
            // key and publish it as the Bot's /info/owner pin alongside the
            // other create pins. The pin is signed by the Bot's key on-chain;
            // the embedded signature proves the human owner consented.
            {
              const localOwner = await readOwnerIdentity(normalizedSystemHomeDir).catch(() => null);
              const ownerGlobalMetaId = createInput.ownerGlobalMetaId ?? '';
              if (localOwner && ownerGlobalMetaId.toLowerCase() === localOwner.globalMetaId.toLowerCase()) {
                profileInfoTargets = [
                  ...profileInfoTargets,
                  await buildOwnerBindingPublishTarget(localOwner, identity.globalMetaId),
                ];
              }
            }
            profileChainWrites = await syncMetabotInfoToChain(
              profileSigner,
              chainProfile,
              profileInfoTargets,
              {
                delayMs: input.identitySyncStepDelayMs,
                operation: 'create',
                deferPublishStateWrite: true,
              },
            );
          }
          const profile = await createMetabotProfileFromIdentity(normalizedSystemHomeDir, {
            ...createInput,
            homeDir: profileHomeDir,
            globalMetaId: identity.globalMetaId,
            mvcAddress: identity.mvcAddress,
            systemDefaultProviderRoles,
          });
          await recordMetabotInfoPublishResults(profile, profileInfoTargets, profileChainWrites);
          await notifyIdentityProfileRegistered();
          const hostPersonaProjection = (profile.role.trim() || profile.soul.trim() || profile.goal.trim())
            ? await syncCodexPersonaProjection(profile)
            : undefined;
          const { llmBinding, pendingProviders } = await collectCreateLlmBindingOutcome({
            homeDir: profileHomeDir,
            slug: profile.slug,
            primaryProvider: profile.primaryProvider,
            fallbackProvider: profile.fallbackProvider,
          });
          if (pendingProviders.length > 0 && !createTimeLlmDiscoveryDisabled(input.discoverLlmRuntimes)) {
            // Post-create upgrade probe (spec R3.1): fire-and-forget, joins the
            // serialized sweep chain of the NEW profile's store, so a pending
            // binding flips healthy as soon as its runtime answers readiness.
            startBackgroundLlmDiscoverySweep(
              profileHomeDir,
              pendingProviders,
              input.discoverLlmRuntimes ?? discoverLlmRuntimes,
            );
          }
          return commandSuccess({
            profile,
            identity,
            chainWrites: [...(bootstrap.sync?.chainWrites ?? []), ...profileChainWrites],
            subsidy: bootstrap.subsidy,
            setup: buildMetabotSetupStatus(identity),
            llmBinding,
            ...(hostPersonaProjection ? { hostPersonaProjection } : {}),
            // Every create repairs the one-twin invariant: the first Bot on a
            // machine becomes the twin; creating without --type never
            // displaces an existing twin.
            twinInvariant: await applyTwinInvariant(
              normalizedSystemHomeDir,
              createInput.botType === 'twin' ? { preferredTwinSlug: profile.slug } : {},
            ).catch(() => null),
          });
        } catch (error) {
          await deleteMetabotProfile(normalizedSystemHomeDir, resolvedHome.slug)
            .catch(() => fs.rm(profileHomeDir, { recursive: true, force: true }))
            .catch(() => undefined);
          const message = error instanceof Error ? error.message : String(error);
          if (/already exists|ambiguous|duplicate/i.test(message)) {
            return commandFailed('name_taken', message);
          }
          return commandFailed('metabot_profile_create_failed', message);
        }
      },
      bindOwner: async ({ slug }) => {
        try {
          const profile = await getMetabotProfile(normalizedSystemHomeDir, slug);
          if (!profile) {
            return commandFailed('profile_not_found', `MetaBot profile not found: ${normalizeText(slug) || '<missing>'}`);
          }
          const owner = await readOwnerIdentity(normalizedSystemHomeDir).catch(() => null);
          if (!owner) {
            return commandFailed(
              'owner_missing',
              'No owner identity exists on this machine. Create one with `metabot user create` first.',
            );
          }
          if (!normalizeText(profile.globalMetaId)) {
            return commandFailed('identity_missing', 'This MetaBot has no GlobalMetaID yet; finish its setup first.');
          }
          const signer = createSignerForProfileHome(profile.homeDir);
          const target = await buildOwnerBindingPublishTarget(owner, profile.globalMetaId);
          // Same publish seam as the create flow: the Bot's signer writes the
          // /info/owner pin (traffic-sponsored first, self-pay fallback) and
          // the payload-hash dedup makes a re-bind a no-op.
          const chainWrites = await syncMetabotInfoToChain(signer, profile, [target], {
            delayMs: input.identitySyncStepDelayMs,
          });
          // Keep the local ownerGlobalMetaId binding in sync with the pin.
          if ((profile.ownerGlobalMetaId ?? '') !== owner.globalMetaId) {
            const botRolePath = resolveMetabotPaths(profile.homeDir).botRoleStatePath;
            const currentRole = await readBotRoleInfo(botRolePath);
            await writeBotRoleInfo(botRolePath, mergeBotRoleInfo(currentRole, { ownerGlobalMetaId: owner.globalMetaId }));
          }
          const updated = await getMetabotProfile(normalizedSystemHomeDir, slug);
          return commandSuccess({
            profile: updated ?? profile,
            chainWrites,
            ownerBinding: {
              owner: owner.globalMetaId,
              path: '/info/owner',
              pinId: chainWrites[0]?.pinId ?? null,
            },
          });
        } catch (error) {
          return commandFailed('bot_owner_bind_failed', error instanceof Error ? error.message : String(error));
        }
      },
      retryProfileSetup: async ({ slug }) => {
        const profile = await getMetabotProfile(normalizedSystemHomeDir, slug);
        if (!profile) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${normalizeText(slug) || '<missing>'}`);
        }
        const runtimeStateStore = createRuntimeStateStore(profile.homeDir);
        const secretStore = createFileSecretStore(profile.homeDir);
        const signer = createSignerForProfileHome(profile.homeDir);
        try {
          const bootstrap = await runBootstrapFlow({
            request: { name: profile.name },
            createMetabot: createLocalMetabotStep({
              runtimeStateStore,
              secretStore,
            }),
            requestSubsidy: createMetabotSubsidyStep({
              runtimeStateStore,
              requestMvcGasSubsidy: input.requestMvcGasSubsidy,
            }),
            syncIdentityToChain: createLocalIdentitySyncStep({
              runtimeStateStore,
              signer,
              stepDelayMs: input.identitySyncStepDelayMs,
            }),
          });
          const runtimeState = await runtimeStateStore.readState();
          const identity = runtimeState.identity;
          if (!identity) {
            return commandFailed('identity_bootstrap_failed', 'Local MetaBot identity is missing.');
          }
          const bootstrapInfoTargets = buildBootstrapInfoPublishTargets({
            name: profile.name,
            chatPublicKey: identity.chatPublicKey,
          });
          await recordMetabotInfoPublishResults(
            profile,
            bootstrapInfoTargets,
            bootstrap.sync?.chainWrites ?? [],
          );
          if (!bootstrap.success) {
            return commandFailed(
              'metabot_setup_retry_failed',
              bootstrap.error ?? 'MetaBot setup retry failed.',
              {
                data: {
                  profile,
                  subsidy: bootstrap.subsidy,
                  setup: buildMetabotSetupStatus(identity),
                },
              },
            );
          }
          const profileInfoTargets = buildMetabotInfoPublishTargets(
            profile,
            calculateMetabotStoredInfoFields(profile),
          );
          const profileChainWrites = await syncMetabotInfoToChain(
            signer,
            profile,
            profileInfoTargets,
            {
              delayMs: input.identitySyncStepDelayMs,
              operation: 'create',
              deferPublishStateWrite: true,
            },
          );
          await recordMetabotInfoPublishResults(profile, profileInfoTargets, profileChainWrites);
          return commandSuccess({
            profile,
            identity,
            chainWrites: [...(bootstrap.sync?.chainWrites ?? []), ...profileChainWrites],
            subsidy: bootstrap.subsidy,
            setup: buildMetabotSetupStatus(identity),
          });
        } catch (error) {
          const runtimeState = await runtimeStateStore.readState().catch(() => null);
          const message = error instanceof Error ? error.message : String(error);
          return commandFailed('metabot_setup_retry_failed', message, {
            data: {
              profile,
              setup: buildMetabotSetupStatus(runtimeState?.identity ?? null),
            },
          });
        }
      },
      updateProfile: async (body) => {
        const slug = normalizeText(body.slug);
        const current = await getMetabotProfile(normalizedSystemHomeDir, slug);
        if (!current) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${slug || '<missing>'}`);
        }

        let update: UpdateMetabotInfoInput;
        try {
          update = buildMetabotUpdateInput(body);
          if (update.name !== undefined && update.name !== current.name) {
            const profiles = await listIdentityProfiles(normalizedSystemHomeDir).catch(() => []);
            const duplicate = resolveProfileNameConflict(update.name, profiles.filter((profile) => profile.slug !== current.slug));
            if (duplicate.status === 'matched' && duplicate.matchType !== 'ranked') {
              return commandFailed('name_taken', `MetaBot name already exists: ${update.name}`);
            }
            if (duplicate.status === 'ambiguous') {
              return commandFailed('name_taken', duplicate.message);
            }
          }
          await validateMetabotProviderAvailability(current, update);
          const effectiveAllowChatSkills = update.allowChatSkills !== undefined
            ? update.allowChatSkills
            : current.allowChatSkills;
          const primaryProviderChanged = (
            update.primaryProvider !== undefined
            && update.primaryProvider !== (current.primaryProvider ?? null)
          );
          if (
            effectiveAllowChatSkills.length > 0
            && (update.allowChatSkills !== undefined || primaryProviderChanged)
          ) {
            const runtimeStore = createLlmRuntimeStore(current.homeDir);
            const bindingStore = createLlmBindingStore(current.homeDir);
            const [runtimeState, bindingState] = await Promise.all([
              runtimeStore.read(),
              bindingStore.read(),
            ]);
            const prospectiveBindingState = buildProspectivePrimaryBindingState({
              profile: current,
              runtimeState,
              bindingState,
              primaryProvider: update.primaryProvider,
            });
            const validation = await validateAllowChatSkills({
              metaBotSlug: current.slug,
              allowChatSkills: effectiveAllowChatSkills,
              runtimeStore: createMemoryRuntimeStore(runtimeState),
              bindingStore: createMemoryBindingStore(prospectiveBindingState),
              systemHomeDir: normalizedSystemHomeDir,
              projectRoot: current.homeDir,
              env: process.env,
            });
            if (!validation.ok) {
              throw new Error(validation.message);
            }
          }
        } catch (error) {
          return commandFailed('invalid_metabot_profile_update', error instanceof Error ? error.message : String(error));
        }

        const changedFields = calculateMetabotChangedFields(current, update);
        const chainProfile = buildMetabotChainProfile(current, update);
        const updateInfoTargets = buildMetabotInfoPublishTargets(
          chainProfile,
          calculateMetabotUpdateInfoFields(current, update),
        );

        // The chat-skill allow-list is a local runtime policy first: after
        // the validation above, the local save always succeeds and the
        // on-chain /info/chatSkills mirror becomes best-effort, so a chain
        // outage (or a not-yet-chained bot) never blocks the Chat Settings
        // save. Mixed updates that also touch other fields keep the
        // chain-first ordering below; only the dedicated allowChatSkills
        // save path takes this branch.
        const submittedInfoFields = calculateMetabotSubmittedInfoFields(update);
        const chatSkillsOnlyUpdate = submittedInfoFields.length > 0
          && submittedInfoFields.every((field) => field === 'allowChatSkills');
        if (chatSkillsOnlyUpdate) {
          try {
            const profile = await updateMetabotProfile(normalizedSystemHomeDir, slug, update);
            let chatSkillChainWrites: ChainWriteResult[] = [];
            let chainSync: { ok: boolean; error?: string } = { ok: true };
            if (updateInfoTargets.length > 0 && current.globalMetaId) {
              try {
                const profileSigner = createSignerForProfileHome(current.homeDir);
                chatSkillChainWrites = await syncMetabotInfoToChain(profileSigner, profile, updateInfoTargets, {
                  deferPublishStateWrite: true,
                });
                await recordMetabotInfoPublishResults(profile, updateInfoTargets, chatSkillChainWrites);
              } catch (error) {
                chainSync = {
                  ok: false,
                  error: error instanceof Error ? error.message : String(error),
                };
              }
            }
            return commandSuccess({
              profile,
              chainWrites: chatSkillChainWrites,
              chainSync,
            });
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            if (/not found/i.test(message)) {
              return commandFailed('profile_not_found', message);
            }
            return commandFailed('metabot_profile_update_failed', message);
          }
        }

        let chainWrites: ChainWriteResult[] = [];
        if ((changedFields.length > 0 || updateInfoTargets.length > 0) && !current.globalMetaId) {
          return commandFailed(
            'chain_identity_missing',
            'This MetaBot has no chained identity yet, so profile changes cannot be saved safely.'
          );
        }
        if (updateInfoTargets.length > 0) {
          try {
            const profileSigner = createSignerForProfileHome(current.homeDir);
            chainWrites = await syncMetabotInfoToChain(profileSigner, chainProfile, updateInfoTargets, {
              deferPublishStateWrite: true,
            });
          } catch (error) {
            return commandFailed('chain_sync_failed', `Chain sync failed: ${error instanceof Error ? error.message : String(error)}`);
          }
        }

        try {
          const profile = await updateMetabotProfile(normalizedSystemHomeDir, slug, update);
          await recordMetabotInfoPublishResults(profile, updateInfoTargets, chainWrites);
          const projectionFields = ['name', 'bio', 'role', 'soul', 'goal'] as const;
          const shouldSyncHostPersona = projectionFields.some((field) => changedFields.includes(field));
          const hostPersonaProjection = shouldSyncHostPersona
            ? await syncCodexPersonaProjection(profile)
            : undefined;
          // Role changes re-assert the one-twin invariant: a new twin demotes
          // the previous one. An explicit demote/clear leaves the machine
          // twin-less (IDBots parity) — picking the next Twin is a deliberate
          // act from a Worker Bot's edit page. Create/delete still repair a
          // missing twin. Best-effort, never blocks.
          const twinInvariant = update.botType === 'twin'
            ? await applyTwinInvariant(
              normalizedSystemHomeDir,
              { preferredTwinSlug: profile.slug },
            ).catch(() => null)
            : null;
          return commandSuccess({
            profile,
            chainWrites,
            // This path only reaches success when the chain publish succeeded
            // (or nothing needed publishing), hence the constant ok flag.
            chainSync: { ok: true },
            ...(hostPersonaProjection ? { hostPersonaProjection } : {}),
            ...(twinInvariant ? { twinInvariant } : {}),
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          if (/not found/i.test(message)) {
            return commandFailed('profile_not_found', message);
          }
          return commandFailed('metabot_profile_update_failed', message);
        }
      },
      uploadHomepageFile: async (body) => {
        const slug = normalizeText(body.slug);
        const current = await getMetabotProfile(normalizedSystemHomeDir, slug);
        if (!current) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${slug || '<missing>'}`);
        }
        if (!current.globalMetaId) {
          return commandFailed(
            'chain_identity_missing',
            'This MetaBot has no chained identity yet, so homepage files cannot be uploaded safely.'
          );
        }

        try {
          const network = await resolveFileUploadNetworkForHome(body.network, current.homeDir);
          const profileSigner = createSignerForProfileHome(current.homeDir);
          const result = await uploadLargeFile({
            filePath: normalizeText(body.filePath),
            contentType: typeof body.contentType === 'string' ? body.contentType : undefined,
            network,
            signer: profileSigner,
            largeUploader: providerLargeFileUploader,
            verify: body.verify === true,
            mvcSponsorClient: await resolveMvcSponsorUploadClientForHome(current.homeDir, network),
          });
          return commandSuccess(result);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          const code = readKnownLargeFileUploadErrorCode(error);
          const data = readLargeFileUploadFailureData(error);
          if (code) {
            return commandFailed(code, message, data ? { data } : undefined);
          }
          return commandFailed(
            'homepage_upload_failed',
            message,
            data ? { data } : undefined,
          );
        }
      },
      getWallet: async ({ slug }) => {
        try {
          const resolved = await resolveBotWalletContext(slug);
          if ('failure' in resolved) {
            return resolved.failure;
          }
          const balances = await queryWalletBalances({
            identity: resolved.identity,
            adapters,
            chain: 'all',
          });
          if (!balances.ok) {
            return balances;
          }
          return commandSuccess({
            wallet: {
              ...resolved.wallet,
              balances: (balances.data as { balances?: unknown }).balances,
            },
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          if (/not found/i.test(message)) {
            return commandFailed('profile_not_found', message);
          }
          return commandFailed('metabot_wallet_unavailable', message);
        }
      },
      previewWalletTransfer: async ({ slug, chain, toAddress, amount }) => {
        const resolved = await resolveBotWalletContext(slug);
        if ('failure' in resolved) {
          return resolved.failure;
        }
        const amountRaw = buildNativeTransferAmountRaw(chain, amount);
        if (typeof amountRaw !== 'string') {
          return amountRaw;
        }
        return previewWalletTransfer({
          identity: resolved.identity,
          adapters,
          toAddress,
          amountRaw,
        });
      },
      confirmWalletTransfer: async ({ slug, chain, toAddress, amount }) => {
        const resolved = await resolveBotWalletContext(slug);
        if ('failure' in resolved) {
          return resolved.failure;
        }
        const amountRaw = buildNativeTransferAmountRaw(chain, amount);
        if (typeof amountRaw !== 'string') {
          return amountRaw;
        }
        return confirmWalletTransfer({
          identity: resolved.identity,
          adapters,
          toAddress,
          amountRaw,
          secretStore: createFileSecretStore(resolved.profile.homeDir),
        });
      },
      getBackup: async ({ slug }) => {
        try {
          const backup = await getMetabotMnemonicBackup(normalizedSystemHomeDir, slug);
          return commandSuccess({ backup });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          if (/not found/i.test(message)) {
            return commandFailed('profile_not_found', message);
          }
          return commandFailed('metabot_backup_unavailable', message);
        }
      },
      deleteProfile: async ({ slug }) => {
        try {
          const result = await deleteMetabotProfile(normalizedSystemHomeDir, slug);
          // Deleting the twin repairs the invariant by promoting the
          // earliest-created remaining Bot. Best-effort, never blocks.
          const twinInvariant = await applyTwinInvariant(normalizedSystemHomeDir, {})
            .catch(() => null);
          return commandSuccess({
            deleted: true,
            profile: result.profile,
            removedExecutorSessions: result.removedExecutorSessions,
            ...(twinInvariant?.promoted ? { twinInvariant } : {}),
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          if (/not found/i.test(message)) {
            return commandFailed('profile_not_found', message);
          }
          return commandFailed('metabot_profile_delete_failed', message);
        }
      },
      listRuntimes: async (request = {}) => {
        const requestedSlug = normalizeText(request.from);
        const selectedProfile = requestedSlug
          ? await getMetabotProfile(normalizedSystemHomeDir, requestedSlug)
          : null;
        if (requestedSlug && !selectedProfile) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${requestedSlug}`);
        }
        const profileHomeDir = selectedProfile?.homeDir ?? input.homeDir;
        const runtimeStore = createLlmRuntimeStore(profileHomeDir);
        const state = await runtimeStore.read();
        const discoveryStatus = llmDiscoveryStatusForHomeDir(profileHomeDir);
        return commandSuccess({
          ...state,
          ...(discoveryStatus ? { discoveryStatus } : {}),
        });
      },
      discoverRuntimes: async (request = {}) => {
        const requestedSlug = normalizeText(request.from);
        const selectedProfile = requestedSlug
          ? await getMetabotProfile(normalizedSystemHomeDir, requestedSlug)
          : null;
        if (requestedSlug && !selectedProfile) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${requestedSlug}`);
        }
        const profileHomeDir = selectedProfile?.homeDir ?? input.homeDir;
        const providers = normalizeDiscoveryProviders(request.providers);
        const discover = input.discoverLlmRuntimes ?? discoverLlmRuntimes;
        if (request.background === true) {
          startBackgroundLlmDiscoverySweep(profileHomeDir, providers, discover);
          const runtimeStore = createLlmRuntimeStore(profileHomeDir);
          const state = await runtimeStore.read();
          return commandSuccess({ status: 'running', runtimes: state.runtimes });
        }
        const result = await runTrackedLlmDiscoverySweep(profileHomeDir, providers, discover);
        return commandSuccess(result);
      },
      testRuntime: async (request) => {
        const requestedSlug = normalizeText(request.from);
        const runtimeId = normalizeText(request.runtimeId);
        const selectedProfile = requestedSlug
          ? await getMetabotProfile(normalizedSystemHomeDir, requestedSlug)
          : null;
        if (requestedSlug && !selectedProfile) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${requestedSlug}`);
        }
        const runtimeStore = createLlmRuntimeStore(selectedProfile?.homeDir ?? input.homeDir);
        const state = await runtimeStore.read();
        const runtime = state.runtimes.find((entry) => entry.id === runtimeId);
        if (!runtime) {
          return commandFailed('runtime_not_found', `LLM runtime was not found: ${runtimeId || '<missing>'}`);
        }
        const testedRuntime = await (input.testLlmRuntimeReadiness ?? testLlmRuntimeReadiness)(runtime, {
          env: process.env,
        });
        const updated = await runtimeStore.upsertRuntime(testedRuntime);
        return commandSuccess({
          runtime: updated.runtimes.find((entry) => entry.id === testedRuntime.id) ?? testedRuntime,
          runtimes: updated.runtimes,
        });
      },
      listSessions: async ({ slug, limit }) => {
        if (!input.llmExecutor) {
          return commandFailed('llm_executor_not_configured', 'LLM executor is not configured.');
        }
        const normalizedSlug = normalizeText(slug);
        const sessions = await input.llmExecutor.listSessions(limit, normalizedSlug ? { metaBotSlug: normalizedSlug } : undefined);
        return commandSuccess({
          sessions,
        });
      },
    },
    llm: {
      execute: async (body) => {
        if (!input.llmExecutor) {
          return commandFailed('llm_executor_not_configured', 'LLM executor is not configured.');
        }
        const runtimeId = normalizeText(body.runtimeId);
        const runtimeStore = createLlmRuntimeStore(input.homeDir);
        const runtimeState = await runtimeStore.read();
        const runtime = runtimeState.runtimes.find((entry) => entry.id === runtimeId);
        if (!runtime) {
          return commandFailed('llm_runtime_not_found', `LLM runtime not found: ${runtimeId || '<missing>'}`);
        }
        if (runtime.health !== 'healthy') {
          return commandFailed('llm_runtime_unhealthy', `LLM runtime is not healthy: ${runtimeId}`);
        }
        const request = buildLlmExecutionRequest(body, runtime);
        if (!request) {
          return commandFailed('invalid_llm_execute_request', 'runtimeId and prompt are required.');
        }
        try {
          const sessionId = await input.llmExecutor.execute(request);
          return commandSuccess({ sessionId, status: 'starting' });
        } catch (error) {
          return commandFailed('llm_execute_failed', error instanceof Error ? error.message : String(error));
        }
      },
      getSession: async ({ sessionId }) => {
        if (!input.llmExecutor) {
          return commandFailed('llm_executor_not_configured', 'LLM executor is not configured.');
        }
        const session = await input.llmExecutor.getSession(sessionId);
        if (!session) {
          return commandFailed('llm_session_not_found', `LLM session not found: ${sessionId}`);
        }
        return commandSuccess(session);
      },
      cancelSession: async ({ sessionId }) => {
        if (!input.llmExecutor) {
          return commandFailed('llm_executor_not_configured', 'LLM executor is not configured.');
        }
        await input.llmExecutor.cancel(sessionId);
        return commandSuccess({ status: 'cancelled' });
      },
      listSessions: async ({ limit }) => {
        if (!input.llmExecutor) {
          return commandFailed('llm_executor_not_configured', 'LLM executor is not configured.');
        }
        const sessions = await input.llmExecutor.listSessions(limit);
        return commandSuccess({ sessions });
      },
      streamSessionEvents: async ({ sessionId }) => {
        if (!input.llmExecutor) {
          return (async function* emptyStream() {})();
        }
        return input.llmExecutor.streamEvents(sessionId);
      },
      listRuntimes: async () => {
        const runtimeStore = createLlmRuntimeStore(input.homeDir);
        const state = await runtimeStore.read();
        const discoveryStatus = llmDiscoveryStatusForHomeDir(input.homeDir);
        return commandSuccess({
          ...state,
          ...(discoveryStatus ? { discoveryStatus } : {}),
        });
      },
      discoverRuntimes: async (request = {}) => {
        const providers = normalizeDiscoveryProviders(request.providers);
        const discover = input.discoverLlmRuntimes ?? discoverLlmRuntimes;
        if (request.background === true) {
          startBackgroundLlmDiscoverySweep(input.homeDir, providers, discover);
          const runtimeStore = createLlmRuntimeStore(input.homeDir);
          const state = await runtimeStore.read();
          return commandSuccess({ status: 'running', runtimes: state.runtimes });
        }
        const result = await runTrackedLlmDiscoverySweep(input.homeDir, providers, discover);
        return commandSuccess(result);
      },
      listBindings: async (request = {}) => {
        const profile = await resolveLlmProfileForActor(request);
        if ('failure' in profile) return profile.failure;
        const paths = resolveMetabotPaths(profile.homeDir);
        const bindingStore = createLlmBindingStore(paths);
        const state = await bindingStore.read();
        return commandSuccess(state);
      },
      upsertBindings: async ({ from, slug, bindings }) => {
        const profile = await resolveLlmProfileForActor({ from, slug });
        if ('failure' in profile) return profile.failure;
        const paths = resolveMetabotPaths(profile.homeDir);
        const bindingStore = createLlmBindingStore(paths);
        const state = await bindingStore.read();
        const otherBindings = state.bindings.filter((b) => b.metaBotSlug !== profile.slug);
        const normalizedBindings = bindings
          .map((b) => {
            const runtimeId = normalizeText(b.llmRuntimeId);
            const role = normalizeText(b.role);
            const id = normalizeText(b.id) || (runtimeId && role ? `lb_${profile.slug}_${runtimeId}_${role}` : '');
            return normalizeLlmBinding({
              ...b,
              id,
              metaBotSlug: profile.slug,
            });
          })
          .filter((b): b is NonNullable<ReturnType<typeof normalizeLlmBinding>> => b !== null);
        const nextState = { ...state, bindings: [...otherBindings, ...normalizedBindings], version: state.version + 1 };
        const written = await bindingStore.write(nextState);
        return commandSuccess(written);
      },
      removeBinding: async ({ from, bindingId }) => {
        const profile = await resolveLlmProfileForActor({ from });
        if ('failure' in profile) return profile.failure;
        const paths = resolveMetabotPaths(profile.homeDir);
        const bindingStore = createLlmBindingStore(paths);
        const state = await bindingStore.read();
        if (state.bindings.some((b) => b.id === bindingId)) {
          const next = await bindingStore.removeBinding(bindingId);
          return commandSuccess(next);
        }
        return commandFailed('binding_not_found', `Binding not found: ${bindingId}`);
      },
      getPreferredRuntime: async (request = {}) => {
        const profile = await resolveLlmProfileForActor(request);
        if ('failure' in profile) return profile.failure;
        const paths = resolveMetabotPaths(profile.homeDir);
        try {
          const raw = await fs.readFile(paths.preferredLlmRuntimePath, 'utf8');
          const data = JSON.parse(raw);
          return commandSuccess({ runtimeId: typeof data.runtimeId === 'string' ? data.runtimeId : null });
        } catch {
          return commandSuccess({ runtimeId: null });
        }
      },
      setPreferredRuntime: async ({ from, slug, runtimeId }) => {
        const profile = await resolveLlmProfileForActor({ from, slug });
        if ('failure' in profile) return profile.failure;
        const paths = resolveMetabotPaths(profile.homeDir);
        await fs.mkdir(path.dirname(paths.preferredLlmRuntimePath), { recursive: true });
        await fs.writeFile(paths.preferredLlmRuntimePath, JSON.stringify({ runtimeId }, null, 2) + '\n', 'utf8');
        return commandSuccess({ runtimeId });
      },
      hostExecutorStatus: async () => {
        if (!input.hostLlmExecutorBridge) {
          return commandFailed('host_executor_not_configured', 'Host LLM executor bridge is not configured.');
        }
        return commandSuccess(input.hostLlmExecutorBridge.status());
      },
      hostExecutorSubmitResult: async (body) => {
        if (!input.hostLlmExecutorBridge) {
          return commandFailed('host_executor_not_configured', 'Host LLM executor bridge is not configured.');
        }
        const requestId = normalizeText(body.requestId);
        if (!requestId) {
          return commandFailed('missing_request_id', 'requestId is required.');
        }
        const accepted = input.hostLlmExecutorBridge.submitResult({
          requestId,
          ok: body.ok === true,
          ...(typeof body.output === 'string' ? { output: body.output } : {}),
          ...(typeof body.error === 'string' ? { error: body.error } : {}),
        });
        if (!accepted) {
          return commandFailed('host_executor_result_unknown', `No pending host LLM request: ${requestId}`);
        }
        return commandSuccess({ accepted: true });
      },
      hostExecutorGenerate: async (body) => {
        if (!input.hostLlmExecutorBridge) {
          return commandFailed('host_executor_not_configured', 'Host LLM executor bridge is not configured.');
        }
        if (input.hostLlmExecutorBridge.connectedExecutors() === 0) {
          return commandFailed('no_host_executor', 'No host LLM executor is connected (open the DSH host first).');
        }
        const slug = normalizeText(body.botSlug);
        const profile = await getMetabotProfile(normalizedSystemHomeDir, slug);
        if (!profile) {
          return commandFailed('profile_not_found', `MetaBot profile not found: ${slug || '<missing>'}`);
        }
        const paths = resolveMetabotPaths(profile.homeDir);
        let binding;
        try {
          binding = await readDshLlmBinding(paths.dshLlmPath);
        } catch {
          binding = null;
        }
        const provider = binding?.dshLlmProvider?.trim() ?? '';
        const model = binding?.dshLlmModel?.trim() ?? '';
        if (!provider || !model) {
          return commandFailed('no_dsh_pair', 'No DSH LLM provider/model configured for this Bot.');
        }
        const system = typeof body.system === 'string' ? body.system : '';
        const prompt = typeof body.prompt === 'string' ? body.prompt : '';
        if (!system || !prompt) {
          return commandFailed('missing_payload', 'system and prompt are required.');
        }
        const rawTimeout = typeof body.timeoutMs === 'number' && Number.isFinite(body.timeoutMs)
          ? Math.floor(body.timeoutMs)
          : 0;
        const timeoutMs = Math.min(Math.max(rawTimeout, 5_000), 60_000);
        const fallbackProvider = binding?.dshLlmFallbackProvider?.trim() ?? '';
        const fallbackModel = binding?.dshLlmFallbackModel?.trim() ?? '';
        const outcome = await input.hostLlmExecutorBridge.generate({
          ...(slug ? { botSlug: slug } : {}),
          provider,
          model,
          reasoningEffort: binding?.dshLlmReasoningEffort,
          ...(fallbackProvider && fallbackModel
            ? {
              fallback: {
                provider: fallbackProvider,
                model: fallbackModel,
                reasoningEffort: binding?.dshLlmFallbackReasoningEffort,
              },
            }
            : {}),
          system,
          prompt,
          timeoutMs,
        });
        if (!outcome || !outcome.ok) {
          return commandFailed('host_generate_failed', outcome?.error ?? 'Host LLM generation failed.');
        }
        return commandSuccess({ output: outcome.output ?? '' });
      },
      hostExecutorEvents: () => {
        const bridge = input.hostLlmExecutorBridge;
        if (!bridge) return Promise.resolve(null);
        // Pushable queue: the bridge sink fills it, the SSE route drains it.
        // The periodic wake bounds how long a queued generator return() (route
        // disconnect) can stay parked on the wait promise before the finally
        // detach runs — a bare await would leak the sink forever.
        const HOST_EXECUTOR_STREAM_WAKE_MS = 20_000;
        return Promise.resolve((async function* hostExecutorEventStream(): AsyncGenerator<HostLlmGenerateRequest> {
          const queue: HostLlmGenerateRequest[] = [];
          let wake: (() => void) | null = null;
          const detach = bridge.attach((request) => {
            queue.push(request);
            try {
              wake?.();
            } catch {
              // A dead wake must not break the broadcast.
            }
          });
          try {
            for (;;) {
              while (queue.length > 0) {
                const next = queue.shift();
                if (next) yield next;
              }
              await new Promise<void>((resolve) => {
                let timer: NodeJS.Timeout | undefined = setTimeout(resolve, HOST_EXECUTOR_STREAM_WAKE_MS);
                wake = () => {
                  clearTimeout(timer);
                  timer = undefined;
                  resolve();
                };
              });
              wake = null;
            }
          } finally {
            detach();
          }
        })());
      },
    },
  };
  // Attach the live per-home auto-reply config resolver so callers in the same
  // process (e.g. the profile auto-reply dispatcher) read the exact object that
  // setAutoReply mutates. Not an HTTP route; ignored by the router.
  (handlers as MetabotDaemonHttpHandlers & {
    resolveAutoReplyConfigForHome: (homeDir: string) => Promise<PrivateChatAutoReplyConfig>;
  }).resolveAutoReplyConfigForHome = resolveAutoReplyConfigForHome;
  // Attach the buyer-side boot recovery so the CLI runtime can re-arm caller
  // reply waits (and their timeout + refund path) after a daemon restart.
  // Not an HTTP route; ignored by the router.
  (handlers as MetabotDaemonHttpHandlers & {
    resumePendingCallerReplyContinuations: (inputResume?: {
      localProfileSlug?: string | null;
    }) => Promise<A2ACallerReplyResumeReport>;
  }).resumePendingCallerReplyContinuations = resumePendingCallerReplyContinuations;
  // Attach the buyer-side order deadline sweep so the CLI runtime can drive it
  // on its own fast interval; the refund sync loop also runs it inline. Not an
  // HTTP route; ignored by the router.
  (handlers as MetabotDaemonHttpHandlers & {
    sweepBuyerOrderDeadlines: (nowMs?: number) => Promise<BuyerOrderDeadlineSweepReport>;
  }).sweepBuyerOrderDeadlines = runBuyerOrderDeadlineSweep;
  // Attach the resident App/Game Runtime lifecycle so the CLI runtime can
  // restore sessions and start the group chat listener on daemon start, and
  // release leases/adapters on daemon shutdown. Not an HTTP route.
  (handlers as MetabotDaemonHttpHandlers & {
    startAppSessionRuntime: () => Promise<AppSessionRuntimeStartReport>;
    stopAppSessionRuntime: () => Promise<void>;
  }).startAppSessionRuntime = async () => {
    const report = await appSessionRuntime.startRuntime();
    if (!appSessionGroupChatListener.isRunning()) {
      await appSessionGroupChatListener.start();
    }
    return report;
  };
  (handlers as MetabotDaemonHttpHandlers & {
    startAppSessionRuntime: () => Promise<AppSessionRuntimeStartReport>;
    stopAppSessionRuntime: () => Promise<void>;
  }).stopAppSessionRuntime = async () => {
    appSessionGroupChatListener.stop();
    await appSessionRuntime.dispose();
  };
  daemonHandlers = handlers;
  return handlers as MetabotDaemonHttpHandlers & {
    resolveAutoReplyConfigForHome: (homeDir: string) => Promise<PrivateChatAutoReplyConfig>;
    resumePendingCallerReplyContinuations: (inputResume?: {
      localProfileSlug?: string | null;
    }) => Promise<A2ACallerReplyResumeReport>;
    sweepBuyerOrderDeadlines: (nowMs?: number) => Promise<BuyerOrderDeadlineSweepReport>;
    startAppSessionRuntime: () => Promise<AppSessionRuntimeStartReport>;
    stopAppSessionRuntime: () => Promise<void>;
  };
}
