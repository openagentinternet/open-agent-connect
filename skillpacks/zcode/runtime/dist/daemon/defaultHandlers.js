"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveServiceOrderPaymentMetadata = resolveServiceOrderPaymentMetadata;
exports.lookupPeerChatPublicKey = lookupPeerChatPublicKey;
exports.fetchPeerChatPublicKey = fetchPeerChatPublicKey;
exports.lookupMetaIdDisplayName = lookupMetaIdDisplayName;
exports.rebuildTraceArtifactsFromSessionState = rebuildTraceArtifactsFromSessionState;
exports.llmDiscoverySweepRunningForHomeDir = llmDiscoverySweepRunningForHomeDir;
exports.createDefaultMetabotDaemonHandlers = createDefaultMetabotDaemonHandlers;
const node_fs_1 = require("node:fs");
const node_crypto_1 = require("node:crypto");
const node_path_1 = __importDefault(require("node:path"));
const agent_browser_host_contract_1 = require("@openagentinternet/agent-browser-host-contract");
const commandResult_1 = require("../core/contracts/commandResult");
const fileSecretStore_1 = require("../core/secrets/fileSecretStore");
const identityProfiles_1 = require("../core/identity/identityProfiles");
const deriveIdentity_1 = require("../core/identity/deriveIdentity");
const profileWorkspace_1 = require("../core/identity/profileWorkspace");
const profileNameResolution_1 = require("../core/identity/profileNameResolution");
const runtimeStateStore_1 = require("../core/state/runtimeStateStore");
const paths_1 = require("../core/state/paths");
const llmRuntimeStore_1 = require("../core/llm/llmRuntimeStore");
const llmBindingStore_1 = require("../core/llm/llmBindingStore");
const llmRuntimeDiscovery_1 = require("../core/llm/llmRuntimeDiscovery");
const platformRegistry_1 = require("../core/platform/platformRegistry");
const llmTypes_1 = require("../core/llm/llmTypes");
const metabotProfileManager_1 = require("../core/bot/metabotProfileManager");
const metabotHomepage_1 = require("../core/bot/metabotHomepage");
const dshLlm_1 = require("../core/bot/dshLlm");
const grokBotBinding_1 = require("../core/host/grokBotBinding");
const botRole_1 = require("../core/bot/botRole");
const twinRole_1 = require("../core/bot/twinRole");
const surfHandlers_1 = require("./surfHandlers");
const dreamHandlers_1 = require("./dreamHandlers");
const memoryHandlers_1 = require("./memoryHandlers");
const kbHandlers_1 = require("./kbHandlers");
const publishService_1 = require("../core/services/publishService");
const servicePublishChain_1 = require("../core/services/servicePublishChain");
const myServices_1 = require("../core/services/myServices");
const platformSkillCatalog_1 = require("../core/services/platformSkillCatalog");
const servicePublishValidation_1 = require("../core/services/servicePublishValidation");
const skillServiceProtocol_1 = require("../core/services/skillServiceProtocol");
const chatSkillPolicy_1 = require("../core/services/chatSkillPolicy");
const hostPersonaProjection_1 = require("../core/host/hostPersonaProjection");
const providerServiceRunner_1 = require("../core/a2a/provider/providerServiceRunner");
const providerWorkspaceCleanup_1 = require("../core/a2a/provider/providerWorkspaceCleanup");
const providerConsole_1 = require("../core/provider/providerConsole");
const providerOperations_1 = require("../core/provider/providerOperations");
const sellerOrderState_1 = require("../core/orders/sellerOrderState");
const orderLifecycle_1 = require("../core/orders/orderLifecycle");
const serviceRefundSettlement_1 = require("../core/orders/serviceRefundSettlement");
const serviceRefundProtocol_1 = require("../core/orders/serviceRefundProtocol");
const serviceRefundLifecycle_1 = require("../core/orders/serviceRefundLifecycle");
const serviceRefundChainReader_1 = require("../core/orders/serviceRefundChainReader");
const serviceRefundSync_1 = require("../core/orders/serviceRefundSync");
const orderChatSuppression_1 = require("../core/orders/orderChatSuppression");
const providerPresenceState_1 = require("../core/provider/providerPresenceState");
const ratingDetailState_1 = require("../core/ratings/ratingDetailState");
const ratingDetailSync_1 = require("../core/ratings/ratingDetailSync");
const remoteCall_1 = require("../core/delegation/remoteCall");
const sessionTrace_1 = require("../core/chat/sessionTrace");
const transcriptExport_1 = require("../core/chat/transcriptExport");
const privateChat_1 = require("../core/chat/privateChat");
const privateChatListing_1 = require("../core/chat/privateChatListing");
const chatPersonaLoader_1 = require("../core/chat/chatPersonaLoader");
const defaultChatReplyRunner_1 = require("../core/chat/defaultChatReplyRunner");
const hostLlmChatReplyRunner_1 = require("../core/chat/hostLlmChatReplyRunner");
const hostLlmExecutorBridge_1 = require("../core/llm/hostLlmExecutorBridge");
const privateChatAllowedSkills_1 = require("../core/chat/privateChatAllowedSkills");
const chatStrategyStore_1 = require("../core/chat/chatStrategyStore");
const privateChatAutoReply_1 = require("../core/chat/privateChatAutoReply");
const privateChatSendFailureLog_1 = require("../core/chat/privateChatSendFailureLog");
const writeLedger_1 = require("../core/chainhistory/writeLedger");
const privateConversation_1 = require("../core/chat/privateConversation");
const localMnemonicSigner_1 = require("../core/signing/localMnemonicSigner");
const grouptaskHandlers_1 = require("./grouptaskHandlers");
const metataskHandlers_1 = require("./metataskHandlers");
const deliverableVerification_1 = require("../core/grouptask/deliverableVerification");
const scheduleHandlers_1 = require("./scheduleHandlers");
const userHandlers_1 = require("./userHandlers");
const ownerHandlers_1 = require("./ownerHandlers");
const trustHandlers_1 = require("./trustHandlers");
const blockHandlers_1 = require("./blockHandlers");
const teamHandlers_1 = require("./teamHandlers");
const sessionsHandlers_1 = require("./sessionsHandlers");
const peerTrustResolver_1 = require("../core/trust/peerTrustResolver");
const rootOwnerResolver_1 = require("../core/trust/rootOwnerResolver");
const trustPolicy_1 = require("../core/trust/trustPolicy");
const rootOwnerIdentity_1 = require("../core/owner/rootOwnerIdentity");
const nativeWallet_1 = require("../core/wallet/nativeWallet");
const uploadLargeFile_1 = require("../core/files/uploadLargeFile");
const metaFsLargeUploader_1 = require("../core/files/metaFsLargeUploader");
const uploadFile_1 = require("../core/files/uploadFile");
const trafficAccountService_1 = require("../core/traffic/trafficAccountService");
const trafficStore_1 = require("../core/traffic/trafficStore");
const ownerIdentity_1 = require("../core/owner/ownerIdentity");
const ownerSigner_1 = require("../core/owner/ownerSigner");
const ownerBinding_1 = require("../core/owner/ownerBinding");
const ownerOnboarding_1 = require("../core/owner/ownerOnboarding");
const mvcSponsorWritePin_1 = require("../core/subsidy/mvcSponsorWritePin");
const postBuzz_1 = require("../core/buzz/postBuzz");
const publish_1 = require("../core/simplenote/publish");
const publishCommentPin_1 = require("../core/comment/publishCommentPin");
const groupChatPins_1 = require("../core/group/groupChatPins");
const publish_2 = require("../core/qanda/publish");
const ledger_1 = require("../core/qanda/ledger");
const recall_1 = require("../core/qanda/recall");
const format_1 = require("../core/qanda/format");
const publish_3 = require("../core/metaprotocol/publish");
const registry_1 = require("../core/metaprotocol/registry");
const profileUploadGate_1 = require("../core/files/profileUploadGate");
const chainUploadGate_1 = require("../core/files/chainUploadGate");
const localMnemonicSigner_2 = require("../core/signing/localMnemonicSigner");
const writeAttempts_1 = require("../core/chain/writeAttempts");
const previewSessions_1 = require("../core/metaapp/previewSessions");
const localCache_1 = require("../core/metaapp/localCache");
const writeGuard_1 = require("../core/metaapp/writeGuard");
const stageEvents_1 = require("../core/metaapp/stageEvents");
const ownerService_1 = require("../core/metaapp/ownerService");
const manOwnerList_1 = require("../core/metaapp/manOwnerList");
const metaAppSource_1 = require("../core/metaapp/metaAppSource");
const metaAppSearchApi_1 = require("../core/metaapp/metaAppSearchApi");
const pinId_1 = require("../core/metaapp/pinId");
const publish_4 = require("../core/metaapp/publish");
const skillPublish_1 = require("../core/skills/skillPublish");
const share_1 = require("../core/metaapp/share");
const bootstrapFlow_1 = require("../core/bootstrap/bootstrapFlow");
const chainDirectoryReader_1 = require("../core/discovery/chainDirectoryReader");
const onlineServiceCache_1 = require("../core/discovery/onlineServiceCache");
const socketPresenceDirectory_1 = require("../core/discovery/socketPresenceDirectory");
const sessionStateStore_1 = require("../core/a2a/sessionStateStore");
const privateChatStateStore_1 = require("../core/chat/privateChatStateStore");
const privateChat_2 = require("../core/chat/privateChat");
const privateChatInterimTurn_1 = require("../core/chat/privateChatInterimTurn");
const sessionEngine_1 = require("../core/a2a/sessionEngine");
const publicStatus_1 = require("../core/a2a/publicStatus");
const serviceRunnerContracts_1 = require("../core/a2a/provider/serviceRunnerContracts");
const providerDeliveryArtifacts_1 = require("../core/a2a/provider/providerDeliveryArtifacts");
const traceWatch_1 = require("../core/a2a/watch/traceWatch");
const watchEvents_1 = require("../core/a2a/watch/watchEvents");
const conversationStore_1 = require("../core/a2a/conversationStore");
const conversationPersistence_1 = require("../core/a2a/conversationPersistence");
const conversationProjection_1 = require("../core/a2a/conversationProjection");
const conversationMeta_1 = require("../core/a2a/conversationMeta");
const traceProjection_1 = require("../core/a2a/traceProjection");
const conversationUrl_1 = require("../core/a2a/conversationUrl");
const localIdentityBootstrap_1 = require("../core/bootstrap/localIdentityBootstrap");
const llmRuntimeResolver_1 = require("../core/llm/llmRuntimeResolver");
const llmRuntimeExecution_1 = require("../core/llm/llmRuntimeExecution");
const delegationOrderMessage_1 = require("../core/orders/delegationOrderMessage");
const orderMessage_1 = require("../core/orders/orderMessage");
const servicePayment_1 = require("../core/payments/servicePayment");
const servicePaymentVerification_1 = require("../core/payments/servicePaymentVerification");
const registry_2 = require("../core/chain/adapters/registry");
const utxoBroadcastErrors_1 = require("../core/chain/utxoBroadcastErrors");
const mvc_1 = require("../core/chain/adapters/mvc");
const btc_1 = require("../core/chain/adapters/btc");
const doge_1 = require("../core/chain/adapters/doge");
const opcat_1 = require("../core/chain/adapters/opcat");
const configStore_1 = require("../core/config/configStore");
const infrastructureConfigStore_1 = require("../core/config/infrastructureConfigStore");
const metasoInfrastructure_1 = require("../core/network/metasoInfrastructure");
const mvcSponsorV2Client_1 = require("../core/subsidy/mvcSponsorV2Client");
const oacBrowserHostAdapter_1 = require("./browser/oacBrowserHostAdapter");
const runtime_1 = require("../core/appSession/runtime");
const store_1 = require("../core/appSession/store");
const gamePackage_1 = require("../core/appSession/gamePackage");
const groupChatListener_1 = require("../core/appSession/groupChatListener");
const groupChat_1 = require("../core/appSession/groupChat");
const configTypes_1 = require("../core/config/configTypes");
const metawebReplyWaiter_1 = require("../core/a2a/metawebReplyWaiter");
const deliveryArtifacts_1 = require("../core/a2a/deliveryArtifacts");
const orderProtocol_1 = require("../core/a2a/protocol/orderProtocol");
const callerRating_1 = require("../core/a2a/callerRating");
const orderProtocolTextGenerator_1 = require("../core/a2a/orderProtocolTextGenerator");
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
function normalizeText(value) {
    return typeof value === 'string' ? value.trim() : '';
}
function readErrorCode(error, fallback) {
    const code = error instanceof Error ? error.code : undefined;
    return normalizeText(code) || fallback;
}
function readKnownLargeFileUploadErrorCode(error) {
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
function readInternalUploadConsent(value) {
    return typeof value === 'function'
        ? value
        : undefined;
}
/**
 * MetaApp project publishing reads the whole project directory and puts it
 * on-chain irreversibly, so the directory must live inside the acting Bot's
 * own workspace. The daemon has no interactive surface to consent to
 * anything else, and a caller-supplied path is attacker-controlled.
 */
function checkMetaAppProjectDirContained(rawInput, actorHomeDir) {
    const requested = typeof rawInput.projectDir === 'string' ? rawInput.projectDir.trim() : '';
    const resolved = node_path_1.default.resolve(requested || '.');
    const outsideWorkspace = !(0, chainUploadGate_1.isPathInsideDir)(resolved, actorHomeDir);
    if (outsideWorkspace && rawInput.confirm !== true) {
        const verb = typeof rawInput.targetPinId === 'string' && rawInput.targetPinId.trim()
            ? 'update-project'
            : 'publish-project';
        // The confirm command must keep acting as the same Bot: without --from it
        // would silently re-run against the Twin Bot (chain publishes are
        // irreversible), so echo the caller's actor selector back.
        const fromSelector = normalizeText(rawInput.from);
        const fromFlag = fromSelector ? ` --from ${fromSelector}` : '';
        return (0, commandResult_1.commandAwaitingConfirmation)({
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
        const resolvedManifest = node_path_1.default.resolve(manifestFile);
        const manifestRoot = outsideWorkspace ? resolved : actorHomeDir;
        if (!(0, chainUploadGate_1.isPathInsideDir)(resolvedManifest, manifestRoot)) {
            return (0, commandResult_1.commandFailed)('metaapp_project_dir_outside_workspace', `Refused to read a manifest from outside the project directory: ${resolvedManifest}. `
                + 'Keep the manifest file inside the project directory.');
        }
    }
    return null;
}
function readLargeFileUploadFailureData(error) {
    const data = error?.data;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        return undefined;
    }
    const feeAssist = data.feeAssist;
    if (!feeAssist || typeof feeAssist !== 'object' || Array.isArray(feeAssist)) {
        return undefined;
    }
    return {
        feeAssist: feeAssist,
    };
}
function readLargeFileUploadFailureFeeAssist(error) {
    return readLargeFileUploadFailureData(error)?.feeAssist;
}
function readErrorMessage(error, code, fallback) {
    const rawMessage = normalizeText(error instanceof Error ? error.message : String(error ?? ''));
    const prefix = code ? `${code}:` : '';
    const withoutCode = prefix && rawMessage.startsWith(prefix)
        ? rawMessage.slice(prefix.length).trim()
        : rawMessage;
    return withoutCode || fallback;
}
function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function sanitizeProviderArtifactFailureText(value, localPaths = []) {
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
function readProviderArtifactFailureText(error, code, fallback, localPaths = []) {
    return sanitizeProviderArtifactFailureText(readErrorMessage(error, code, fallback), localPaths) || fallback;
}
const buyerAutoRatingPublishChainsByTrace = new Map();
const pendingBuyerRatingPublishesByTrace = new Map();
const RUNTIME_LOCKFILE_BASE_DELAY_MS = 25;
const RUNTIME_LOCKFILE_MAX_ATTEMPTS = 200;
const RUNTIME_LOCKFILE_STALE_WITH_PID_MS = 5 * 60 * 1000;
const RUNTIME_LOCKFILE_STALE_WITHOUT_PID_MS = 30_000;
function buildBuyerRatingPublishKey(profileRoot, traceId) {
    const normalizedTraceId = normalizeText(traceId);
    return normalizedTraceId ? `${node_path_1.default.resolve(profileRoot)}:${normalizedTraceId}` : '';
}
function buildProviderOrderExecutionKey(input) {
    const buyerGlobalMetaId = normalizeText(input.buyerGlobalMetaId).toLowerCase();
    const orderTxid = (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(input.orderTxid);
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
function isProcessAlive(pid) {
    if (!Number.isInteger(pid) || pid <= 0) {
        return false;
    }
    try {
        process.kill(pid, 0);
        return true;
    }
    catch (error) {
        const code = error.code;
        return code !== 'ESRCH';
    }
}
async function readRuntimeLockInfo(lockPath) {
    try {
        const raw = await node_fs_1.promises.readFile(lockPath, 'utf8');
        const parsed = JSON.parse(raw);
        return {
            pid: typeof parsed.pid === 'number' ? parsed.pid : undefined,
            acquiredAt: typeof parsed.acquiredAt === 'number' ? parsed.acquiredAt : undefined,
        };
    }
    catch {
        return null;
    }
}
function buildScopedRuntimeLockPath(paths, scope, key) {
    const normalizedScope = normalizeText(scope).replace(/[^a-z0-9-]+/giu, '-').replace(/^-+|-+$/gu, '') || 'runtime';
    const normalizedKey = normalizeText(key);
    const digest = (0, node_crypto_1.createHash)('sha256')
        .update(`${node_path_1.default.resolve(paths.profileRoot)}:${normalizedScope}:${normalizedKey}`)
        .digest('hex');
    return node_path_1.default.join(paths.locksRoot, `${normalizedScope}-${digest}.lock`);
}
async function withScopedRuntimeLock(paths, scope, key, operation) {
    const normalizedKey = normalizeText(key);
    if (!normalizedKey) {
        return operation();
    }
    const lockPath = buildScopedRuntimeLockPath(paths, scope, normalizedKey);
    await node_fs_1.promises.mkdir(paths.locksRoot, { recursive: true });
    for (let attempt = 0; attempt < RUNTIME_LOCKFILE_MAX_ATTEMPTS; attempt += 1) {
        try {
            const handle = await node_fs_1.promises.open(lockPath, 'wx');
            try {
                await handle.writeFile(`${JSON.stringify({ pid: process.pid, acquiredAt: Date.now() })}\n`, 'utf8');
                return await operation();
            }
            finally {
                await handle.close();
                try {
                    await node_fs_1.promises.rm(lockPath, { force: true });
                }
                catch {
                    // Best effort cleanup; stale lock recovery handles leftovers.
                }
            }
        }
        catch (error) {
            const code = error.code;
            if (code !== 'EEXIST') {
                throw error;
            }
            try {
                const lockInfo = await readRuntimeLockInfo(lockPath);
                const stat = await node_fs_1.promises.stat(lockPath);
                const lockPid = typeof lockInfo?.pid === 'number' ? lockInfo.pid : null;
                const acquiredAt = typeof lockInfo?.acquiredAt === 'number'
                    ? lockInfo.acquiredAt
                    : stat.mtimeMs;
                const ownerAlive = lockPid ? isProcessAlive(lockPid) : false;
                if (lockPid && !ownerAlive) {
                    await node_fs_1.promises.rm(lockPath, { force: true });
                    continue;
                }
                const staleThreshold = lockPid
                    ? RUNTIME_LOCKFILE_STALE_WITH_PID_MS
                    : RUNTIME_LOCKFILE_STALE_WITHOUT_PID_MS;
                if (!lockPid && Date.now() - acquiredAt > staleThreshold) {
                    await node_fs_1.promises.rm(lockPath, { force: true });
                    continue;
                }
            }
            catch {
                // Another worker may have released the lock between stat/remove attempts.
            }
            await sleep(Math.min(RUNTIME_LOCKFILE_BASE_DELAY_MS * (attempt + 1), 250));
        }
    }
    throw new Error(`Timed out acquiring runtime lock: ${lockPath}`);
}
function compactInlineText(value, maxChars) {
    const text = normalizeText(value).replace(/\s+/gu, ' ');
    if (text.length <= maxChars) {
        return text;
    }
    return `${text.slice(0, Math.max(0, maxChars - 3)).trimEnd()}...`;
}
function containsCjk(value) {
    return /[\u3400-\u9fff]/u.test(value);
}
function stripProtocolTagsFromReply(value) {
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
function isGenericPrivateChatFallbackReply(value) {
    const text = normalizeText(value);
    if (!text) {
        return true;
    }
    return /^(Hello!|Thanks for your message\.|Thanks for sharing that\.|It has been a great conversation\.|We have been chatting for a while now\.|Thank you for the conversation! It was nice chatting with you\. See you next time!)/u.test(text);
}
function isUnsuitableProviderOrderProtocolReply(value) {
    const text = normalizeText(value);
    if (!text) {
        return true;
    }
    return (isGenericPrivateChatFallbackReply(text)
        || /(?:has accepted|has delivered|In my role as|Result summary|https?:\/\/|\|.+\|)/iu.test(text));
}
function buildProviderOrderProtocolInstruction(input) {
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
function buildProviderOrderProtocolFallbackText(input, persona) {
    const serviceName = compactInlineText(normalizeText(input.service.displayName) || normalizeText(input.service.serviceName) || 'this service', 48);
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
async function generateProviderOrderProtocolReplyText(input) {
    const persona = await (0, chatPersonaLoader_1.loadChatPersona)(input.paths);
    const fallback = buildProviderOrderProtocolFallbackText(input, persona);
    if (input.textGenerator) {
        try {
            const generated = (0, orderProtocolTextGenerator_1.normalizeGeneratedOrderProtocolText)(await input.textGenerator({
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
        }
        catch {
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
        direction: 'inbound',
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
    const runnerInput = {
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
                        direction: 'outbound',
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
    }
    catch {
        return fallback;
    }
    return fallback;
}
async function generateCallerOrderProtocolText(input) {
    if (!input.textGenerator) {
        return '';
    }
    const persona = await (0, chatPersonaLoader_1.loadChatPersona)(input.paths);
    try {
        return (0, orderProtocolTextGenerator_1.normalizeGeneratedOrderProtocolText)(await input.textGenerator({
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
    }
    catch {
        return '';
    }
}
async function sleep(ms) {
    await new Promise((resolve) => {
        setTimeout(resolve, ms);
    });
}
function isMempoolConflictError(error) {
    return (0, utxoBroadcastErrors_1.isRetryableUtxoFundingError)(error);
}
function normalizeRetryDelays(value, fallback) {
    if (!Array.isArray(value)) {
        return fallback;
    }
    return value
        .map((entry) => Number(entry))
        .filter((entry) => Number.isFinite(entry) && entry >= 0)
        .map((entry) => Math.trunc(entry));
}
function normalizePositiveInteger(value) {
    const parsed = typeof value === 'number' ? value : Number.parseInt(String(value), 10);
    if (!Number.isFinite(parsed) || parsed <= 0)
        return undefined;
    return Math.trunc(parsed);
}
function normalizeStringArray(value) {
    if (!Array.isArray(value))
        return undefined;
    const normalized = value
        .map((entry) => normalizeText(entry))
        .filter(Boolean);
    return normalized.length > 0 ? normalized : undefined;
}
function normalizeStringRecord(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return undefined;
    const result = {};
    for (const [key, entry] of Object.entries(value)) {
        if (typeof entry === 'string') {
            result[key] = entry;
        }
    }
    return Object.keys(result).length > 0 ? result : undefined;
}
function buildLlmExecutionRequest(body, runtime) {
    const runtimeId = normalizeText(body.runtimeId);
    const prompt = normalizeText(body.prompt);
    if (!runtimeId || !prompt)
        return null;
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
function hasOwnField(input, field) {
    return Object.prototype.hasOwnProperty.call(input, field);
}
function normalizeMetabotProviderInput(value) {
    if (value === null)
        return null;
    const provider = normalizeText(value);
    if (!provider)
        return null;
    if (!(0, llmTypes_1.isLlmProvider)(provider) || provider === 'custom') {
        throw new Error(`Unsupported LLM provider: ${provider}`);
    }
    return provider;
}
function buildMetabotUpdateInput(input) {
    const update = {};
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
        const avatarValidation = (0, metabotProfileManager_1.validateAvatarDataUrl)(update.avatarDataUrl);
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
        update.allowChatSkills = (0, chatSkillPolicy_1.normalizeAllowChatSkills)(input.allowChatSkills);
    }
    if (hasOwnField(input, 'homepage')) {
        update.homepage = (0, metabotHomepage_1.normalizeMetabotHomepage)(input.homepage);
    }
    if (hasOwnField(input, 'dshLlmProvider')) {
        update.dshLlmProvider = (0, dshLlm_1.normalizeOptionalDshLlmId)(input.dshLlmProvider);
    }
    if (hasOwnField(input, 'dshLlmModel')) {
        update.dshLlmModel = (0, dshLlm_1.normalizeOptionalDshLlmId)(input.dshLlmModel);
    }
    if (hasOwnField(input, 'dshLlmFallbackProvider')) {
        update.dshLlmFallbackProvider = (0, dshLlm_1.normalizeOptionalDshLlmId)(input.dshLlmFallbackProvider);
    }
    if (hasOwnField(input, 'dshLlmFallbackModel')) {
        update.dshLlmFallbackModel = (0, dshLlm_1.normalizeOptionalDshLlmId)(input.dshLlmFallbackModel);
    }
    if (hasOwnField(input, 'dshLlmReasoningEffort')) {
        update.dshLlmReasoningEffort = (0, dshLlm_1.normalizeOptionalDshLlmReasoningEffort)(input.dshLlmReasoningEffort);
    }
    if (hasOwnField(input, 'dshLlmFallbackReasoningEffort')) {
        update.dshLlmFallbackReasoningEffort = (0, dshLlm_1.normalizeOptionalDshLlmReasoningEffort)(input.dshLlmFallbackReasoningEffort);
    }
    if (hasOwnField(input, 'botType')) {
        const botType = (0, botRole_1.normalizeBotType)(input.botType);
        if (input.botType !== null && input.botType !== undefined && !botType) {
            throw new Error('botType must be "twin" or "worker".');
        }
        update.botType = botType;
    }
    if (hasOwnField(input, 'ownerGlobalMetaId')) {
        update.ownerGlobalMetaId = (0, botRole_1.normalizeOptionalGlobalMetaId)(input.ownerGlobalMetaId);
    }
    if (hasOwnField(input, 'isAvailable')) {
        if (typeof input.isAvailable !== 'boolean') {
            throw new Error('isAvailable must be a boolean.');
        }
        update.isAvailable = input.isAvailable;
    }
    return update;
}
function buildMetabotCreateInput(input) {
    const name = normalizeText(input.name);
    if (!name) {
        throw new Error('MetaBot name is required.');
    }
    const createInput = { name };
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
        const avatarValidation = (0, metabotProfileManager_1.validateAvatarDataUrl)(createInput.avatarDataUrl);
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
        const allowChatSkills = (0, chatSkillPolicy_1.normalizeAllowChatSkills)(input.allowChatSkills);
        if (allowChatSkills.length > 0) {
            throw new Error('allowChatSkills can be configured after MetaBot creation from the Bot detail page.');
        }
        createInput.allowChatSkills = allowChatSkills;
    }
    if (hasOwnField(input, 'dshLlmProvider')) {
        createInput.dshLlmProvider = (0, dshLlm_1.normalizeOptionalDshLlmId)(input.dshLlmProvider);
    }
    if (hasOwnField(input, 'dshLlmModel')) {
        createInput.dshLlmModel = (0, dshLlm_1.normalizeOptionalDshLlmId)(input.dshLlmModel);
    }
    if (hasOwnField(input, 'dshLlmFallbackProvider')) {
        createInput.dshLlmFallbackProvider = (0, dshLlm_1.normalizeOptionalDshLlmId)(input.dshLlmFallbackProvider);
    }
    if (hasOwnField(input, 'dshLlmFallbackModel')) {
        createInput.dshLlmFallbackModel = (0, dshLlm_1.normalizeOptionalDshLlmId)(input.dshLlmFallbackModel);
    }
    if (hasOwnField(input, 'dshLlmReasoningEffort')) {
        createInput.dshLlmReasoningEffort = (0, dshLlm_1.normalizeOptionalDshLlmReasoningEffort)(input.dshLlmReasoningEffort);
    }
    if (hasOwnField(input, 'dshLlmFallbackReasoningEffort')) {
        createInput.dshLlmFallbackReasoningEffort = (0, dshLlm_1.normalizeOptionalDshLlmReasoningEffort)(input.dshLlmFallbackReasoningEffort);
    }
    if (hasOwnField(input, 'botType')) {
        const botType = (0, botRole_1.normalizeBotType)(input.botType);
        if (input.botType !== null && input.botType !== undefined && !botType) {
            throw new Error('botType must be "twin" or "worker".');
        }
        createInput.botType = botType;
    }
    if (hasOwnField(input, 'ownerGlobalMetaId')) {
        createInput.ownerGlobalMetaId = (0, botRole_1.normalizeOptionalGlobalMetaId)(input.ownerGlobalMetaId);
    }
    return createInput;
}
function calculateMetabotCreateInfoFields(input) {
    const fields = [];
    if (input.bio !== undefined)
        fields.push('bio');
    if (input.role !== undefined)
        fields.push('role');
    if (input.soul !== undefined)
        fields.push('soul');
    if (input.goal !== undefined)
        fields.push('goal');
    if (input.avatarDataUrl !== undefined)
        fields.push('avatar');
    if (input.primaryProvider !== undefined || input.fallbackProvider !== undefined)
        fields.push('primaryProvider');
    if (input.allowChatSkills !== undefined)
        fields.push('allowChatSkills');
    return fields;
}
function calculateMetabotStoredInfoFields(profile) {
    const fields = [];
    if (normalizeText(profile.bio))
        fields.push('bio');
    if (normalizeText(profile.role))
        fields.push('role');
    if (normalizeText(profile.soul))
        fields.push('soul');
    if (normalizeText(profile.goal))
        fields.push('goal');
    if (normalizeText(profile.avatarDataUrl))
        fields.push('avatar');
    if (profile.primaryProvider || profile.fallbackProvider)
        fields.push('primaryProvider');
    if (profile.allowChatSkills.length > 0)
        fields.push('allowChatSkills');
    if (profile.homepage)
        fields.push('homepage');
    return fields;
}
function buildMetabotSetupStatus(identity) {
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
function buildBootstrapInfoPublishTargets(input) {
    const targets = [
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
function normalizePreferredCreateProvider(value) {
    const provider = normalizeText(value);
    if (!provider || provider === 'custom' || !(0, llmTypes_1.isLlmProvider)(provider)) {
        return null;
    }
    return provider;
}
function resolveMetabotCreatePreferredProvider(input) {
    return normalizePreferredCreateProvider(input.host)
        ?? normalizePreferredCreateProvider(process.env.METABOT_HOST)
        ?? normalizePreferredCreateProvider(process.env.OAC_HOST);
}
class RequestedMetabotHostUnavailableError extends Error {
    provider;
    constructor(provider) {
        super(`The requested host provider "${provider}" is not available. Make sure its local runtime is installed and signed in, then try again.`);
        this.name = 'RequestedMetabotHostUnavailableError';
        this.provider = provider;
    }
}
// Kept in sync with cli/runtime.ts: end-to-end tests set this to keep daemon
// behavior hermetic on machines that really have provider CLIs installed.
// Injected discover functions always win over this gate (unit tests).
const TEST_SKIP_BACKGROUND_LLM_DISCOVERY_ENV = 'METABOT_TEST_SKIP_BACKGROUND_LLM_DISCOVERY';
function createTimeLlmDiscoveryDisabled(discover) {
    return !discover && process.env[TEST_SKIP_BACKGROUND_LLM_DISCOVERY_ENV] === '1';
}
function mergeMetabotCreateRuntimeCandidates(...groups) {
    const runtimeById = new Map();
    for (const group of groups) {
        for (const runtime of group) {
            runtimeById.set(runtime.id, runtime);
        }
    }
    return [...runtimeById.values()];
}
function hasMetabotCreateProviderCandidate(runtimes, provider) {
    return runtimes.some((runtime) => runtime.provider !== 'custom' && runtime.provider === provider);
}
async function resolveDefaultMetabotCreateProviders(input) {
    const targetRuntimeStore = (0, llmRuntimeStore_1.createLlmRuntimeStore)((0, paths_1.resolveMetabotPaths)(input.homeDir));
    const targetRuntimeState = await targetRuntimeStore.read();
    const sourceHomeDir = input.sourceHomeDir ? node_path_1.default.resolve(input.sourceHomeDir) : node_path_1.default.resolve(input.homeDir);
    const sourceRuntimeState = sourceHomeDir === node_path_1.default.resolve(input.homeDir)
        ? targetRuntimeState
        : await (0, llmRuntimeStore_1.createLlmRuntimeStore)((0, paths_1.resolveMetabotPaths)(sourceHomeDir)).read();
    let candidateRuntimes = mergeMetabotCreateRuntimeCandidates(targetRuntimeState.runtimes, sourceRuntimeState.runtimes);
    const discover = input.discover ?? llmRuntimeDiscovery_1.discoverLlmRuntimes;
    // Presence scan (spec R2): on a fresh install neither store has ever seen
    // a runtime, so run ONE bounded scan with readiness probes skipped. It only
    // feeds selection here — it writes nothing to either store and never
    // retires known runtimes.
    let presenceScanRan = false;
    if (!candidateRuntimes.some((runtime) => runtime.provider !== 'custom')
        && !createTimeLlmDiscoveryDisabled(input.discover)) {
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
    if (preferredProvider
        && input.primaryProvider === undefined
        && !presenceScanRan
        && !hasMetabotCreateProviderCandidate(candidateRuntimes, preferredProvider)
        && !createTimeLlmDiscoveryDisabled(input.discover)) {
        const discoveryResult = await discover({
            env: process.env,
            providers: [preferredProvider],
            knownRuntimes: candidateRuntimes,
        });
        candidateRuntimes = mergeMetabotCreateRuntimeCandidates(candidateRuntimes, discoveryResult.runtimes);
    }
    const defaults = (0, metabotProfileManager_1.selectDefaultMetabotProviders)({
        runtimes: candidateRuntimes,
        preferredProvider,
        primaryProvider: input.primaryProvider,
        fallbackProvider: input.fallbackProvider,
    });
    if (preferredProvider
        && input.primaryProvider === undefined
        && defaults.primaryProvider !== preferredProvider) {
        throw new RequestedMetabotHostUnavailableError(preferredProvider);
    }
    for (const provider of [defaults.primaryProvider, defaults.fallbackProvider]) {
        if (!provider || provider === 'custom')
            continue;
        // System-resolved providers may sit at any availability tier (spec R1.3);
        // carry the best-tier row into the target store so the binding write can
        // reference it. A provider with no candidate at all never reaches this
        // loop, but skip defensively instead of failing creation.
        const runtime = (0, metabotProfileManager_1.selectBestRuntimeForProvider)(candidateRuntimes, provider);
        if (!runtime)
            continue;
        await targetRuntimeStore.upsertRuntime(runtime, { preserveRecentHealthyOnDetected: true });
    }
    return defaults;
}
async function applyDefaultMetabotCreateProviders(input) {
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
    const systemDefaultProviderRoles = [];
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
// Reads the freshly written bindings of a created profile and derives the
// machine-readable creation outcome (spec R3.3) plus the providers that still
// need an upgrade probe. Status follows the effective (primary, else
// fallback) binding: 'healthy' when its runtime is healthy, 'pending' when
// bound below healthy, 'none' when nothing could be bound at any tier.
async function collectCreateLlmBindingOutcome(input) {
    const [bindingState, runtimeState] = await Promise.all([
        (0, llmBindingStore_1.createLlmBindingStore)(input.homeDir).read(),
        (0, llmRuntimeStore_1.createLlmRuntimeStore)((0, paths_1.resolveMetabotPaths)(input.homeDir)).read(),
    ]);
    const runtimeById = new Map(runtimeState.runtimes.map((runtime) => [runtime.id, runtime]));
    const slugBindings = bindingState.bindings.filter((binding) => binding.metaBotSlug === input.slug);
    const primaryBinding = selectVisibleRoleBinding(slugBindings.filter((binding) => binding.role === 'primary'));
    const fallbackBinding = selectVisibleRoleBinding(slugBindings.filter((binding) => binding.role === 'fallback'));
    const pendingProviders = [];
    for (const binding of [primaryBinding, fallbackBinding]) {
        if (!binding)
            continue;
        const runtime = runtimeById.get(binding.llmRuntimeId);
        if (runtime && runtime.provider !== 'custom' && runtime.health !== 'healthy'
            && !pendingProviders.includes(runtime.provider)) {
            pendingProviders.push(runtime.provider);
        }
    }
    const effectiveBinding = primaryBinding ?? fallbackBinding;
    const effectiveRuntime = effectiveBinding ? runtimeById.get(effectiveBinding.llmRuntimeId) : undefined;
    const llmBinding = {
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
function buildDefaultBindingId(slug, runtimeId, role) {
    const safeRuntime = runtimeId.replace(/[^a-zA-Z0-9._-]+/g, '_');
    return `lb_${slug}_${safeRuntime}_${role}`;
}
function sortRoleBindings(bindings) {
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
function selectVisibleRoleBinding(bindings) {
    return sortRoleBindings(bindings.filter((binding) => binding.enabled)).at(0)
        ?? sortRoleBindings(bindings).at(0);
}
function createMemoryRuntimeStore(state) {
    return {
        read: async () => state,
        write: async () => state,
        upsertRuntime: async () => state,
        removeRuntime: async () => state,
        markSeen: async () => state,
        updateHealth: async () => state,
    };
}
function createMemoryBindingStore(state) {
    return {
        read: async () => state,
        write: async () => state,
        upsertBinding: async () => state,
        removeBinding: async () => state,
        updateLastUsed: async () => state,
        listByMetaBotSlug: async (slug) => state.bindings.filter((binding) => binding.metaBotSlug === slug),
        listEnabledByMetaBotSlug: async (slug) => (state.bindings.filter((binding) => binding.metaBotSlug === slug && binding.enabled)),
    };
}
function buildBindingForRuntime(input) {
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
function buildProspectivePrimaryBindingState(input) {
    if (input.primaryProvider === undefined) {
        return input.bindingState;
    }
    let nextBindings = [...input.bindingState.bindings];
    const existing = selectVisibleRoleBinding(nextBindings.filter((binding) => (binding.metaBotSlug === input.profile.slug && binding.role === 'primary')));
    if (input.primaryProvider === null) {
        return {
            ...input.bindingState,
            bindings: existing ? nextBindings.filter((binding) => binding.id !== existing.id) : nextBindings,
        };
    }
    const runtime = (0, metabotProfileManager_1.selectRuntimeForProvider)(input.runtimeState.runtimes, input.primaryProvider);
    const binding = (0, llmTypes_1.normalizeLlmBinding)(buildBindingForRuntime({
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
function sameStringArray(left = [], right = []) {
    return left.length === right.length && left.every((value, index) => value === right[index]);
}
function calculateMetabotChangedFields(current, update) {
    const changedFields = [];
    if (update.name !== undefined && update.name !== current.name)
        changedFields.push('name');
    if (update.bio !== undefined && update.bio !== current.bio)
        changedFields.push('bio');
    if (update.role !== undefined && update.role !== current.role)
        changedFields.push('role');
    if (update.soul !== undefined && update.soul !== current.soul)
        changedFields.push('soul');
    if (update.goal !== undefined && update.goal !== current.goal)
        changedFields.push('goal');
    if (update.avatarDataUrl !== undefined && (update.avatarDataUrl || undefined) !== current.avatarDataUrl) {
        changedFields.push('avatar');
    }
    if (update.primaryProvider !== undefined && update.primaryProvider !== (current.primaryProvider ?? null)) {
        changedFields.push('primaryProvider');
    }
    if (update.fallbackProvider !== undefined && update.fallbackProvider !== (current.fallbackProvider ?? null)) {
        changedFields.push('fallbackProvider');
    }
    if (update.allowChatSkills !== undefined
        && !sameStringArray(update.allowChatSkills, current.allowChatSkills)) {
        changedFields.push('allowChatSkills');
    }
    if (update.homepage !== undefined
        && !(0, metabotHomepage_1.sameMetabotHomepage)(update.homepage, current.homepage)) {
        changedFields.push('homepage');
    }
    return changedFields;
}
function calculateMetabotSubmittedInfoFields(update) {
    const fields = [];
    if (update.name !== undefined)
        fields.push('name');
    if (update.bio !== undefined)
        fields.push('bio');
    if (update.role !== undefined)
        fields.push('role');
    if (update.soul !== undefined)
        fields.push('soul');
    if (update.goal !== undefined)
        fields.push('goal');
    if (update.avatarDataUrl !== undefined)
        fields.push('avatar');
    if (update.primaryProvider !== undefined || update.fallbackProvider !== undefined)
        fields.push('primaryProvider');
    if (update.allowChatSkills !== undefined)
        fields.push('allowChatSkills');
    if (update.homepage !== undefined)
        fields.push('homepage');
    return fields;
}
function isPublicIdentityUpdate(update) {
    return update.name !== undefined
        || update.bio !== undefined
        || update.avatarDataUrl !== undefined
        || update.primaryProvider !== undefined
        || update.fallbackProvider !== undefined
        || update.homepage !== undefined;
}
function calculateMetabotUpdateInfoFields(current, update) {
    const fields = calculateMetabotSubmittedInfoFields(update);
    const profile = buildMetabotChainProfile(current, update);
    if (isPublicIdentityUpdate(update) && (profile.primaryProvider || profile.fallbackProvider)) {
        fields.push('primaryProvider');
    }
    return [...new Set(fields)];
}
function buildMetabotChainProfile(current, update) {
    const profile = {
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
        }
        else {
            profile.homepage = update.homepage;
        }
    }
    return profile;
}
async function validateMetabotProviderAvailability(profile, update) {
    const requestedProviders = [];
    if (update.primaryProvider !== undefined
        && update.primaryProvider !== null
        && update.primaryProvider !== (profile.primaryProvider ?? null)) {
        requestedProviders.push(update.primaryProvider);
    }
    if (update.fallbackProvider !== undefined
        && update.fallbackProvider !== null
        && update.fallbackProvider !== (profile.fallbackProvider ?? null)) {
        requestedProviders.push(update.fallbackProvider);
    }
    if (requestedProviders.length === 0) {
        return;
    }
    const runtimeState = await (0, llmRuntimeStore_1.createLlmRuntimeStore)((0, paths_1.resolveMetabotPaths)(profile.homeDir)).read();
    for (const provider of requestedProviders) {
        const available = runtimeState.runtimes.some((runtime) => (runtime.provider === provider && runtime.health === 'healthy'));
        if (!available) {
            throw new Error(`No healthy runtime found for provider: ${provider}`);
        }
    }
}
async function writePinRetryingMempoolConflict(input) {
    for (let attempt = 0;; attempt += 1) {
        try {
            return await input.signer.writePin(input.request);
        }
        catch (error) {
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
async function ensureEmptyPersonaFiles(paths, metabotName) {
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
    const files = [
        { filePath: paths.roleMdPath, starterValues: [oldRoleStarter] },
        { filePath: paths.soulMdPath, starterValues: [workspaceSoulStarter, oldSoulStarter] },
        { filePath: paths.goalMdPath, starterValues: [oldGoalStarter] },
    ];
    for (const file of files) {
        try {
            const current = (await node_fs_1.promises.readFile(file.filePath, 'utf8')).trim();
            if (current && !file.starterValues.includes(current)) {
                continue;
            }
        }
        catch (error) {
            if (error.code !== 'ENOENT') {
                continue;
            }
        }
        try {
            await node_fs_1.promises.writeFile(file.filePath, '\n', 'utf8');
        }
        catch {
            // Best effort: do not fail identity creation if persona files cannot be written.
        }
    }
}
function sanitizeServiceSegment(value) {
    return value.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'service';
}
function resolvePaymentAddress(identity, currency) {
    const settlement = (0, publishService_1.resolvePublishedServiceSettlement)(currency);
    if (settlement.paymentChain === 'btc')
        return identity.addresses.btc ?? identity.mvcAddress;
    if (settlement.paymentChain === 'doge')
        return identity.addresses.doge ?? identity.mvcAddress;
    if (settlement.paymentChain === 'opcat')
        return identity.addresses.opcat ?? identity.addresses.btc ?? identity.mvcAddress;
    return identity.mvcAddress;
}
function resolveServiceOrderPaymentMetadata(currency) {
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
function buildDaemonLocalUiUrl(daemon, pathname, query = {}) {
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
async function resolveTraceRedirectTarget(input) {
    const local = normalizeText(input.local);
    const peer = normalizeText(input.peer);
    if (local && peer) {
        return (0, conversationUrl_1.buildConversationHref)(local, peer);
    }
    const referenceId = normalizeText(input.sessionId) || normalizeText(input.traceId);
    if (!referenceId) {
        return (0, conversationUrl_1.buildConversationHref)(local, peer);
    }
    const profiles = await (0, identityProfiles_1.listIdentityProfiles)(input.systemHomeDir).catch(() => []);
    for (const profile of profiles) {
        try {
            const session = await (0, traceProjection_1.getUnifiedA2ATraceSessionForProfile)({
                profile,
                sessionId: referenceId,
                daemon: null,
            });
            if (session) {
                const resolvedLocal = local || normalizeText(session.localMetabotGlobalMetaId);
                const resolvedPeer = peer || normalizeText(session.peerGlobalMetaId);
                if (resolvedLocal && resolvedPeer) {
                    return (0, conversationUrl_1.buildConversationHref)(resolvedLocal, resolvedPeer);
                }
            }
        }
        catch {
            // Try the next profile.
        }
    }
    return (0, conversationUrl_1.buildConversationHref)(local, peer);
}
function buildMetaAppPreviewAssetUrl(previewId, assetPath) {
    const previewSegments = encodeURIComponent(previewId);
    const normalizedAssetPath = assetPath.split('/').filter(Boolean).map((segment) => encodeURIComponent(segment)).join('/');
    return `/api/metaapp/preview-assets/${previewSegments}/${normalizedAssetPath}`;
}
function metaAppPreviewAssetErrorCode(error) {
    const code = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
        ? error.code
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
function slugifyMetaAppForkTitle(title) {
    const slug = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);
    return slug || 'metaapp';
}
function summarizeService(record) {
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
function normalizeComparableGlobalMetaId(value) {
    return normalizeText(value).toLowerCase();
}
function buildSocketPresenceLastSeenIndex(bots) {
    const index = new Map();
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
function markServicesOnlineForFallback(services) {
    const nowMs = Date.now();
    const nowSec = Math.floor(nowMs / 1000);
    return services.map((service) => ({
        ...service,
        online: true,
        lastSeenAt: nowMs,
        lastSeenSec: nowSec,
    }));
}
function markServicesOfflineForPresenceUnavailable(services) {
    return services.map((service) => ({
        ...service,
        online: false,
        lastSeenAt: null,
        lastSeenSec: null,
    }));
}
async function decorateServicesWithSocketPresence(input) {
    try {
        const presence = await (0, socketPresenceDirectory_1.readOnlineMetaBotsFromSocketPresence)({
            apiBaseUrl: input.socketPresenceApiBaseUrl,
            limit: MAX_NETWORK_BOT_LIST_LIMIT,
        });
        const lastSeenIndex = buildSocketPresenceLastSeenIndex(presence.bots);
        const decorated = input.services.map((service) => {
            const globalMetaId = normalizeComparableGlobalMetaId(service.providerGlobalMetaId ?? service.globalMetaId);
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
    }
    catch (error) {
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
function offlineSocketPresenceStatus(input) {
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
async function readSocketPresenceStatusForGlobalMetaId(input) {
    const enabled = input.enabled === true;
    const globalMetaId = normalizeComparableGlobalMetaId(input.globalMetaId);
    if (!enabled || !globalMetaId) {
        return offlineSocketPresenceStatus({ enabled });
    }
    try {
        const presence = await (0, socketPresenceDirectory_1.readOnlineMetaBotsFromSocketPresence)({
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
    }
    catch (error) {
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
function readObject(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }
    return value;
}
function normalizeChainApiBaseUrl(value) {
    return (normalizeText(value) || 'https://manapi.metaid.io').replace(/\/$/, '');
}
function selectProtocolPinContent(payload) {
    const root = readObject(payload) ?? {};
    const data = readObject(root.data) ?? {};
    return data.contentSummary
        ?? data.content
        ?? root.contentSummary
        ?? root.content
        ?? payload;
}
async function fetchProtocolPinDetail(inputFetch) {
    const pinId = normalizeText(inputFetch.pinId);
    if (!pinId) {
        throw new Error('pin_id_missing: Refund request pin id is required.');
    }
    const response = await fetch(`${normalizeChainApiBaseUrl(inputFetch.chainApiBaseUrl)}/pin/${encodeURIComponent(pinId)}`);
    if (!response.ok) {
        throw new Error(`pin_fetch_failed: Chain API returned HTTP ${response.status}.`);
    }
    const payload = await response.json();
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
function decimalAmountToSatoshis(value) {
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
function readStringArray(value) {
    if (!Array.isArray(value)) {
        return [];
    }
    return value
        .filter((entry) => typeof entry === 'string')
        .map((entry) => normalizeText(entry))
        .filter(Boolean);
}
async function persistTraceRecord(runtimeStateStore, trace) {
    await runtimeStateStore.updateState((state) => ({
        ...state,
        traces: [
            trace,
            ...state.traces.filter((entry) => entry.traceId !== trace.traceId),
        ],
    }));
}
function buildProviderSummaryPayload(input) {
    const snapshot = (0, providerConsole_1.buildProviderConsoleSnapshot)({
        services: input.state.services,
        traces: input.state.traces,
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
function normalizeTimestamp(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) {
        return null;
    }
    return Math.trunc(numeric);
}
function normalizeTraceTimestamp(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) {
        return 0;
    }
    if (numeric >= 1_000_000_000 && numeric < 1_000_000_000_000) {
        return Math.trunc(numeric * 1000);
    }
    return Math.trunc(numeric);
}
function getInitiatedRefundSortTimestamp(item) {
    if (item.status === 'refunded') {
        return item.refundCompletedAt ?? item.updatedAt ?? item.createdAt;
    }
    return item.refundRequestedAt ?? item.updatedAt ?? item.createdAt;
}
function compareInitiatedRefundItems(left, right) {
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
function buildInitiatedRefundsPayload(input) {
    const initiatedByMe = input.state.traces
        .map((trace) => {
        const traceRecord = trace;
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
        };
    })
        .filter((entry) => Boolean(entry))
        .sort(compareInitiatedRefundItems);
    return {
        initiatedByMe,
        totalCount: initiatedByMe.length,
        pendingCount: initiatedByMe.filter((entry) => entry.status === 'refund_pending').length,
    };
}
function buildProviderRefundsPayload(input) {
    const initiated = buildInitiatedRefundsPayload(input);
    const receivedByMe = (0, providerOperations_1.buildSellerReceivedRefundItems)(input.state);
    const sellerPendingCount = receivedByMe.filter((entry) => entry.status !== 'refunded').length;
    return {
        initiatedByMe: initiated.initiatedByMe,
        receivedByMe,
        totalCount: initiated.totalCount + receivedByMe.length,
        pendingCount: initiated.pendingCount + sellerPendingCount,
    };
}
function compareSellerReceivedRefundItems(left, right) {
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
function mergeInitiatedRefundsPayloads(payloads) {
    const initiatedByMe = payloads
        .flatMap((payload) => payload.initiatedByMe)
        .sort(compareInitiatedRefundItems);
    return {
        initiatedByMe,
        totalCount: initiatedByMe.length,
        pendingCount: initiatedByMe.filter((entry) => entry.status === 'refund_pending').length,
    };
}
function mergeProviderRefundsPayloads(payloads, kind) {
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
function buildSellerOrderSelectorError(input) {
    if (input.status === 'missing_selector') {
        return (0, commandResult_1.commandFailed)('seller_order_selector_missing', 'Provide either orderId or paymentTxid to inspect or settle a seller order.');
    }
    if (input.status === 'ambiguous_selector') {
        return (0, commandResult_1.commandFailed)('seller_order_selector_ambiguous', 'Use only one seller order selector: orderId or paymentTxid.');
    }
    if (input.status === 'ambiguous') {
        return (0, commandResult_1.commandFailed)('seller_order_selector_ambiguous', `Payment txid matched ${input.matches?.length ?? 0} seller orders. Use orderId instead.`);
    }
    return (0, commandResult_1.commandFailed)('seller_order_not_found', 'No seller order matched the provided selector.');
}
async function readRatingDetailSnapshot(input) {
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
        const refreshed = await (0, ratingDetailSync_1.refreshRatingDetailCacheFromChain)({
            store: input.ratingDetailStateStore,
            chainApiBaseUrl: input.chainApiBaseUrl,
            now,
        });
        return {
            ratingDetails: refreshed.state.items,
            ratingSyncState: 'ready',
            ratingSyncError: null,
        };
    }
    catch (error) {
        return {
            ratingDetails: current.items,
            ratingSyncState: 'sync_error',
            ratingSyncError: error instanceof Error ? error.message : String(error),
        };
    }
}
function readCallRequest(rawInput) {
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
function readPrivateChatRequest(rawInput) {
    let content = normalizeText(rawInput.content);
    if (!content && rawInput.content && typeof rawInput.content === 'object') {
        try {
            content = JSON.stringify(rawInput.content);
        }
        catch {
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
function readPrivateConversationRequest(rawInput) {
    return {
        peer: normalizeText(rawInput.peer),
        afterIndex: (0, privateConversation_1.normalizeConversationAfterIndex)(rawInput.afterIndex),
        limit: (0, privateConversation_1.normalizeConversationLimit)(rawInput.limit),
    };
}
function readExecuteServiceRequest(rawInput) {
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
function readServiceRateRequest(rawInput) {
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
function buildServiceRatingFollowupMessage(comment) {
    return normalizeText(comment);
}
function isSuccessfulCommandEnvelope(value) {
    return Boolean(value && typeof value === 'object' && value.ok === true);
}
function isManualActionEnvelope(value) {
    return Boolean(value
        && typeof value === 'object'
        && value.ok === false
        && value.state === 'manual_action_required');
}
function isFailedCommandEnvelope(value) {
    return Boolean(value && typeof value === 'object' && value.ok === false);
}
async function fetchRemoteAvailableServices(providerDaemonBaseUrl) {
    try {
        const response = await fetch(`${providerDaemonBaseUrl}/api/network/services?online=true`);
        const payload = await response.json();
        if (!response.ok) {
            return (0, commandResult_1.commandFailed)('remote_directory_unreachable', `Remote service directory returned HTTP ${response.status}.`);
        }
        if (!isSuccessfulCommandEnvelope(payload)) {
            if (isManualActionEnvelope(payload)) {
                return (0, commandResult_1.commandManualActionRequired)(normalizeText(payload.code) || 'remote_directory_manual_action_required', normalizeText(payload.message) || 'Remote directory requires manual action.', normalizeText(payload.localUiUrl) || undefined);
            }
            if (isFailedCommandEnvelope(payload)) {
                return (0, commandResult_1.commandFailed)(normalizeText(payload.code) || 'remote_directory_unavailable', normalizeText(payload.message) || 'Remote directory is unavailable.');
            }
            return (0, commandResult_1.commandFailed)('remote_directory_invalid_response', 'Remote directory returned an invalid command envelope.');
        }
        const services = Array.isArray(payload.data.services)
            ? payload.data.services
                .filter((entry) => Boolean(entry && typeof entry === 'object'))
                .filter((entry) => entry.online === true)
            : [];
        return { services };
    }
    catch (error) {
        return (0, commandResult_1.commandFailed)('remote_directory_unreachable', error instanceof Error ? error.message : String(error));
    }
}
async function readDirectorySeeds(directorySeedsPath) {
    let payload;
    try {
        payload = JSON.parse(await node_fs_1.promises.readFile(directorySeedsPath, 'utf8'));
    }
    catch (error) {
        if (error.code === 'ENOENT') {
            return [];
        }
        throw error;
    }
    const providers = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.providers)
            ? payload.providers
            : [];
    const seen = new Set();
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
async function writeDirectorySeeds(directorySeedsPath, providers) {
    await node_fs_1.promises.mkdir(node_path_1.default.dirname(directorySeedsPath), { recursive: true });
    await node_fs_1.promises.writeFile(directorySeedsPath, `${JSON.stringify({
        providers: providers.map((entry) => ({
            baseUrl: entry.baseUrl,
            label: entry.label,
            // Keep seed files clean: the shared secret is only written when set.
            ...(entry.executeToken ? { executeToken: entry.executeToken } : {}),
        })),
    }, null, 2)}\n`, 'utf8');
}
function sortDirectorySeeds(providers) {
    return [...providers].sort((left, right) => left.baseUrl.localeCompare(right.baseUrl));
}
function dedupeServices(services) {
    const deduped = new Map();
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
async function enrichServicesWithProviderChatPublicKeys(input) {
    if (!input.resolvePeerChatPublicKey) {
        return input.services;
    }
    const chatKeyByProvider = new Map();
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
                chatKeyByProvider.set(providerGlobalMetaId, normalizeText(await input.resolvePeerChatPublicKey(providerGlobalMetaId)) || null);
            }
            catch {
                chatKeyByProvider.set(providerGlobalMetaId, null);
            }
        }
        const providerChatPublicKey = chatKeyByProvider.get(providerGlobalMetaId);
        enriched.push(providerChatPublicKey ? { ...service, providerChatPublicKey } : service);
    }
    return enriched;
}
function normalizeEpochSeconds(value) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        return null;
    }
    // Accept either second-based or millisecond-based timestamps.
    if (value > 1e12) {
        return Math.floor(value / 1000);
    }
    return Math.floor(value);
}
function dedupeOnlineBotsFromServices(services, limit, nowMs = Date.now()) {
    const byGlobalMetaId = new Map();
    for (const service of services) {
        const globalMetaId = normalizeText(service.providerGlobalMetaId);
        if (!globalMetaId) {
            continue;
        }
        const online = service.online !== false;
        if (!online) {
            continue;
        }
        const lastSeenSec = normalizeEpochSeconds(Number.isFinite(Number(service.lastSeenSec))
            ? Number(service.lastSeenSec)
            : Number(service.updatedAt));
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
async function fetchSeededDirectoryServices(directorySeedsPath) {
    const seeds = await readDirectorySeeds(directorySeedsPath);
    const mergedServices = [];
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
async function executeRemoteServiceCall(input) {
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
        const payload = await response.json();
        if (!response.ok) {
            return (0, commandResult_1.commandFailed)('remote_execution_failed', `Remote execution returned HTTP ${response.status}.`);
        }
        if (isSuccessfulCommandEnvelope(payload)) {
            return (0, commandResult_1.commandSuccess)(payload.data);
        }
        if (isManualActionEnvelope(payload)) {
            return (0, commandResult_1.commandManualActionRequired)(normalizeText(payload.code) || 'remote_execution_manual_action_required', normalizeText(payload.message) || 'Remote execution requires manual action.', normalizeText(payload.localUiUrl) || undefined);
        }
        if (isFailedCommandEnvelope(payload)) {
            return (0, commandResult_1.commandFailed)(normalizeText(payload.code) || 'remote_execution_failed', normalizeText(payload.message) || 'Remote execution failed.');
        }
        return (0, commandResult_1.commandFailed)('remote_execution_invalid_response', 'Remote execution returned an invalid command envelope.');
    }
    catch (error) {
        return (0, commandResult_1.commandFailed)('remote_execution_failed', error instanceof Error ? error.message : String(error));
    }
}
async function persistSessionMutation(sessionStateStore, mutation) {
    await sessionStateStore.writeSession(mutation.session);
    await sessionStateStore.writeTaskRun(mutation.taskRun);
    const publicStatus = (0, publicStatus_1.resolvePublicStatus)({ event: mutation.event });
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
async function appendA2ATranscriptItems(sessionStateStore, items) {
    const normalizedItems = items
        .map((item) => ({
        ...item,
        id: normalizeText(item.id),
        sessionId: normalizeText(item.sessionId),
        taskRunId: normalizeText(item.taskRunId) || null,
        type: normalizeText(item.type) || 'message',
        content: normalizeText(item.content),
    }))
        .filter((item) => (item.id
        && item.sessionId
        && (item.content || (Array.isArray(item.artifacts) && item.artifacts.length > 0))));
    if (!normalizedItems.length) {
        return;
    }
    await sessionStateStore.appendTranscriptItems(normalizedItems);
}
async function readOptionalUtf8(filePath) {
    const normalizedPath = normalizeText(filePath);
    if (!normalizedPath) {
        return null;
    }
    try {
        return await node_fs_1.promises.readFile(normalizedPath, 'utf8');
    }
    catch (error) {
        const code = error.code;
        if (code === 'ENOENT') {
            return null;
        }
        throw error;
    }
}
function extractTraceResult(input) {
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
        const looksLikeCompletedResult = Boolean(deliveryPinId
            || publicStatus === 'completed'
            || event === 'provider_completed');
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
function extractTraceRatingRequest(input) {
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
function extractTraceRatingClosure(input) {
    let ratingPublished = Boolean(input.ratingDetail);
    let ratingPinId = normalizeText(input.ratingDetail?.pinId) || null;
    let ratingValue = Number.isFinite(input.ratingDetail?.rate)
        ? Number(input.ratingDetail?.rate)
        : null;
    let ratingComment = normalizeText(input.ratingDetail?.comment) || null;
    let ratingCreatedAt = Number.isFinite(input.ratingDetail?.createdAt)
        ? normalizeTraceTimestamp(input.ratingDetail?.createdAt)
        : null;
    let ratingMessageSent = null;
    let ratingMessagePinId = null;
    let ratingMessageError = null;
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
function readTranscriptMetadata(item) {
    return item.metadata && typeof item.metadata === 'object' && !Array.isArray(item.metadata)
        ? item.metadata
        : {};
}
function normalizedMetadataValue(item, key) {
    return normalizeText(readTranscriptMetadata(item)[key]);
}
function normalizePinOrTxReference(value) {
    const text = normalizeText(value).toLowerCase();
    const txid = normalizeChainTxid(text);
    if (!txid)
        return '';
    return text.endsWith('i0') ? `${txid}i0` : txid;
}
function readTranscriptNestedMetadataValue(item, objectKey, valueKey) {
    const metadata = readTranscriptMetadata(item);
    const nested = metadata[objectKey];
    if (!nested || typeof nested !== 'object' || Array.isArray(nested)) {
        return '';
    }
    return normalizeText(nested[valueKey]);
}
function transcriptItemsShareOrderReference(legacyItem, unifiedItem) {
    const keys = ['orderTxid', 'paymentTxid', 'txid', 'pinId', 'deliveryPinId', 'ratingPinId'];
    return keys.some((key) => {
        const left = normalizedMetadataValue(legacyItem, key);
        const right = normalizedMetadataValue(unifiedItem, key);
        return Boolean(left && right && left === right);
    });
}
function extractRatingPinIdFromText(value) {
    const match = normalizeText(value).match(/\b([0-9a-f]{64}i\d+)\b/iu);
    return match?.[1]?.toLowerCase() ?? null;
}
function stripRatingReceiptText(value) {
    return stripOrderProtocolBubblePrefix(normalizeText(value))
        .split(/\r?\n/u)
        .filter((line) => !/^\s*order\s+pin\s+id\s*[:：=]/iu.test(line))
        .join('\n')
        .replace(/\n+\s*我的评分已记录在链上[\s\S]*$/u, '')
        .trim();
}
function isLocalRatingPublicationItem(item) {
    const metadata = readTranscriptMetadata(item);
    const metadataEvent = normalizeText(metadata.event);
    const ratingPinId = normalizeText(metadata.ratingPinId);
    return Boolean(ratingPinId
        && (item.type === 'rating' || metadataEvent === 'service_rating_published'));
}
function chainTranscriptConfirmsLocalRatingPublication(localItem, chainItems) {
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
        return Boolean((localRatingPinId && chainRatingPinId === localRatingPinId)
            || (localRatingMessagePinId && chainMessagePinId === localRatingMessagePinId));
    });
}
function transcriptItemMatchesTraceOrder(item, trace) {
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
    const delivery = (0, orderProtocol_1.parseDeliveryMessage)(rawContent);
    const needsRating = (0, orderProtocol_1.parseNeedsRatingMessage)(rawContent);
    const orderEnd = (0, orderProtocol_1.parseOrderEndMessage)(rawContent);
    const status = (0, orderProtocol_1.parseOrderStatusMessage)(rawContent);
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
    return Boolean((serviceOrderPinId && itemServiceOrderPinId === serviceOrderPinId)
        || (orderTxid && itemOrderTxid === orderTxid)
        || (paymentTxid && itemPaymentTxid === paymentTxid)
        || (!orderTxid && !paymentTxid && servicePinId && itemServicePinId === servicePinId));
}
function filterTranscriptItemsForTraceOrder(trace, items) {
    return (items ?? [])
        .filter((item) => normalizeText(item.id) && normalizeText(item.content))
        .filter((item) => transcriptItemMatchesTraceOrder(item, trace));
}
function deriveA2AStatusFromTranscript(input) {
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
function withDerivedPublicStatusSnapshot(input) {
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
function mergeLegacyTranscriptWithUnifiedChainMessages(input) {
    const chainTranscriptItems = (input.chainTranscriptItems ?? [])
        .filter((item) => normalizeText(item.id) && normalizeText(item.content));
    if (chainTranscriptItems.length > 0) {
        const merged = chainTranscriptItems.slice();
        const existingIds = new Set(merged.map((item) => item.id));
        for (const item of input.transcriptItems) {
            if (existingIds.has(item.id)
                || !isLocalRatingPublicationItem(item)
                || !chainTranscriptConfirmsLocalRatingPublication(item, chainTranscriptItems)) {
                continue;
            }
            existingIds.add(item.id);
            merged.push(item);
        }
        return merged.sort((left, right) => (normalizeTraceTimestamp(left.timestamp) - normalizeTraceTimestamp(right.timestamp)));
    }
    const unifiedItems = (input.unifiedTranscriptItems ?? [])
        .filter((item) => normalizeText(item.id) && normalizeText(item.content));
    const unifiedOrders = unifiedItems
        .filter((item) => item.sender === 'caller' && item.type === 'order' && normalizeText(item.content));
    if (!unifiedItems.length) {
        return input.transcriptItems;
    }
    const usedUnifiedIds = new Set();
    const merged = input.transcriptItems.map((item) => {
        const canReplace = item.sender === 'caller' && (item.type === 'user_task'
            || item.type === 'order'
            || item.type === 'message');
        if (!canReplace) {
            return item;
        }
        const replacement = unifiedOrders.find((candidate) => (!usedUnifiedIds.has(candidate.id)
            && transcriptItemsShareOrderReference(item, candidate)));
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
    return merged.sort((left, right) => (normalizeTraceTimestamp(left.timestamp) - normalizeTraceTimestamp(right.timestamp)));
}
function normalizeChainTxid(value) {
    const normalized = normalizeText(value).replace(/i\d+$/iu, '').toLowerCase();
    return /^[0-9a-f]{64}$/iu.test(normalized) ? normalized : '';
}
function normalizeMessageProtocolTag(content) {
    const trimmed = String(content || '').trim();
    if (/^\[ORDER\]/iu.test(trimmed))
        return 'ORDER';
    if ((0, orderProtocol_1.parseOrderStatusMessage)(trimmed))
        return 'ORDER_STATUS';
    if ((0, orderProtocol_1.parseDeliveryMessage)(trimmed))
        return 'DELIVERY';
    if ((0, orderProtocol_1.parseNeedsRatingMessage)(trimmed))
        return 'NeedsRating';
    if ((0, orderProtocol_1.parseOrderEndMessage)(trimmed))
        return 'ORDER_END';
    return '';
}
function stripOrderProtocolBubblePrefix(content) {
    return String(content || '').replace(/^\[[A-Za-z_]+(?::[0-9a-fA-F]{64})?(?:\s+[A-Za-z0-9_-]+)?\]\s*/u, '').trim();
}
function extractOrderLineValue(content, label) {
    const escapedLabel = label.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    const match = String(content || '').match(new RegExp(`(?:^|\\n)\\s*${escapedLabel}\\s*[:：=]\\s*([^\\n]+)`, 'iu'));
    return normalizeText(match?.[1]);
}
function extractOrderReferenceLineValue(content) {
    return normalizeText(extractOrderLineValue(content, 'order id'))
        || normalizeText(extractOrderLineValue(content, 'order reference'))
        || normalizeText(extractOrderLineValue(content, 'order pin id'));
}
function extractOrderAmountLine(content) {
    const match = String(content || '').match(/(?:^|\n)\s*支付金额\s+([0-9]+(?:\.[0-9]+)?)\s+([A-Za-z0-9._-]+)/iu);
    return {
        amount: normalizeText(match?.[1]),
        currency: normalizeText(match?.[2]).toUpperCase(),
    };
}
function normalizePaymentAmountForCompare(value) {
    const normalized = normalizeText(value);
    if (!normalized)
        return '';
    const numeric = Number(normalized);
    return Number.isFinite(numeric) ? numeric.toFixed(8).replace(/\.?0+$/u, '') : normalized;
}
function readChatUserName(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return null;
    const record = value;
    return normalizeText(record.name)
        || normalizeText(record.nickname)
        || normalizeText(record.nickName)
        || null;
}
function readChatUserAvatar(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return null;
    const record = value;
    return normalizeText(record.avatar)
        || normalizeText(record.avatarUrl)
        || normalizeText(record.avatarImage)
        || normalizeText(record.avatarUri)
        || normalizeText(record.avatar_uri)
        || null;
}
function readMessageUserInfoForGlobalMetaId(message, globalMetaId) {
    if (!globalMetaId)
        return null;
    if (message.fromGlobalMetaId === globalMetaId) {
        return message.fromUserInfo ?? message.userInfo ?? null;
    }
    if (message.toGlobalMetaId === globalMetaId) {
        return message.toUserInfo ?? null;
    }
    return null;
}
function privateHistoryMessageMatchesOrder(input) {
    const content = String(input.message.content || '');
    const hasStrongOrderReference = Boolean(input.orderTxid || input.paymentTxid);
    const messageTxid = normalizeChainTxid(input.message.txId ?? input.message.pinId ?? input.message.id);
    if (input.orderTxid && messageTxid === input.orderTxid) {
        return true;
    }
    const status = (0, orderProtocol_1.parseOrderStatusMessage)(content);
    if (input.orderTxid && normalizeChainTxid(status?.orderTxid) === input.orderTxid) {
        return true;
    }
    const delivery = (0, orderProtocol_1.parseDeliveryMessage)(content);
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
    const needsRating = (0, orderProtocol_1.parseNeedsRatingMessage)(content);
    if (input.orderTxid && normalizeChainTxid(needsRating?.orderTxid) === input.orderTxid) {
        return true;
    }
    const orderEnd = (0, orderProtocol_1.parseOrderEndMessage)(content);
    if (input.orderTxid && normalizeChainTxid(orderEnd?.orderTxid) === input.orderTxid) {
        return true;
    }
    if (/^\[ORDER\]/iu.test(content)) {
        return Boolean((input.paymentTxid && content.includes(input.paymentTxid))
            || (!hasStrongOrderReference && input.servicePinId && content.includes(input.servicePinId)));
    }
    return false;
}
function isRemoteFailureReason(reason) {
    const normalized = normalizeText(reason).toLowerCase();
    return /\b(fail|failed|failure|error|declined|cancelled|canceled)\b/u.test(normalized);
}
function projectPrivateHistoryMessageToTranscript(input) {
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
function projectPrivateHistorySimpleMessageToTranscript(input) {
    if (normalizeText(input.message.protocol) !== '/protocols/simplemsg') {
        return null;
    }
    const rawContent = String(input.message.content || '');
    const protocolTag = normalizeMessageProtocolTag(rawContent);
    const messageTxid = normalizeChainTxid(input.message.txId ?? input.message.pinId ?? input.message.id);
    const status = (0, orderProtocol_1.parseOrderStatusMessage)(rawContent);
    const delivery = (0, orderProtocol_1.parseDeliveryMessage)(rawContent);
    const needsRating = (0, orderProtocol_1.parseNeedsRatingMessage)(rawContent);
    const orderEnd = (0, orderProtocol_1.parseOrderEndMessage)(rawContent);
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
        || (protocolTag === 'ORDER' ? (extractOrderLineValue(rawContent, 'service id')
            || extractOrderLineValue(rawContent, 'serviceId')
            || extractOrderLineValue(rawContent, 'service pin id')) : '');
    const sender = input.message.fromGlobalMetaId === input.localGlobalMetaId
        ? input.localRole
        : (input.localRole === 'caller' ? 'provider' : 'caller');
    const metadata = {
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
    let deliveryArtifacts = [];
    if (protocolTag === 'ORDER') {
        type = 'order';
    }
    else if (protocolTag === 'ORDER_STATUS') {
        type = 'order_status';
        content = normalizeText(status?.content) || content;
    }
    else if (protocolTag === 'DELIVERY') {
        type = 'delivery';
        content = normalizeText(delivery?.result);
        deliveryArtifacts = (0, deliveryArtifacts_1.normalizeDeliveryArtifacts)({
            artifacts: delivery?.artifacts,
            resultText: delivery?.result,
        });
        const deliveryPayload = delivery ? { ...delivery } : null;
        if (deliveryPayload) {
            if (deliveryArtifacts.length) {
                deliveryPayload.artifacts = deliveryArtifacts;
            }
            else {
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
    }
    else if (protocolTag === 'NeedsRating') {
        type = 'needs_rating';
        content = normalizeText(needsRating?.content) || content;
        metadata.needsRating = true;
        metadata.orderPinId = parsedServiceOrderPinId || null;
    }
    else if (protocolTag === 'ORDER_END') {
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
    if (!id)
        return null;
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
function projectScopedPrivateHistory(input) {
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
        .filter((item) => item !== null)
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
function projectPeerPrivateHistory(input) {
    const transcriptItems = input.messages
        .map((message) => projectPrivateHistorySimpleMessageToTranscript({
        message,
        sessionId: input.sessionId,
        localGlobalMetaId: input.localGlobalMetaId,
        localRole: input.localRole,
    }))
        .filter((item) => item !== null)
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
async function buildTraceInspectorPayload(input) {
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
        ? (0, ratingDetailSync_1.findRatingDetailByServicePayment)(ratingSnapshot.ratingDetails, {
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
        localUiUrl: (0, conversationUrl_1.buildConversationLocalUiUrl)(input.daemon, localGlobalMetaId, peerGlobalMetaId)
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
function readChatPubKeyFromPayload(payload) {
    const record = readObject(payload) ?? {};
    const data = readObject(record.data) ?? {};
    return normalizeText(data.chatpubkey ?? record.chatpubkey);
}
/** True when a 2xx payload actually describes a MetaID record (name, metaid, address, …). */
function payloadDescribesMetaId(payload) {
    const record = readObject(payload) ?? {};
    const data = readObject(record.data) ?? {};
    return Boolean(normalizeText(data.metaid ?? data.metaId ?? data.globalMetaId ?? data.address ?? data.name)
        || normalizeText(record.metaid ?? record.metaId ?? record.globalMetaId ?? record.address ?? record.name));
}
// Structured lookup that classifies the outcome and preserves upstream errors.
// `fetchPeerChatPublicKey` (below) is a thin wrapper that keeps the historical
// `string | null` contract for the many background callers that rely on it.
async function lookupPeerChatPublicKey(globalMetaId, options = {}) {
    const normalized = normalizeText(globalMetaId);
    if (!normalized)
        return { status: 'absent' };
    const urls = [
        ...(normalizeText(options.chainApiBaseUrl)
            ? [`${normalizeText(options.chainApiBaseUrl).replace(/\/$/, '')}/api/info/metaid/${encodeURIComponent(normalized)}`]
            : []),
        `https://file.metaid.io/metafile-indexer/api/v1/info/globalmetaid/${encodeURIComponent(normalized)}`,
        `https://manapi.metaid.io/api/info/metaid/${encodeURIComponent(normalized)}`,
        `https://so.metaid.io/api/info/globalmetaid/${encodeURIComponent(normalized)}`,
    ];
    const errors = [];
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
        }
        catch (error) {
            errors.push(error instanceof Error ? error.message : String(error));
        }
    }
    if (reachedAnyEndpoint) {
        return describedAnyMetaId ? { status: 'absent' } : { status: 'not_found' };
    }
    return { status: 'unreachable', errors };
}
async function fetchPeerChatPublicKey(globalMetaId, options = {}) {
    const outcome = await lookupPeerChatPublicKey(globalMetaId, options);
    return outcome.status === 'found' ? outcome.chatPublicKey : null;
}
/** Module-level display-name cache (10 min hit TTL, 1 min miss TTL). */
const metaIdDisplayNameCache = new Map();
function readMetaIdNameFromPayload(payload) {
    const record = readObject(payload) ?? {};
    const data = readObject(record.data) ?? {};
    return normalizeText(data.name ?? record.name);
}
/**
 * Best-effort on-chain display name for a globalMetaId (the /info/name the
 * MetaID gateways index). Cached because conversation listings re-ask for
 * the same peers; never throws — a name is cosmetic, listing must not fail.
 */
async function lookupMetaIdDisplayName(globalMetaId, options = {}) {
    const normalized = normalizeText(globalMetaId);
    if (!normalized || !(0, deriveIdentity_1.validateGlobalMetaId)(normalized))
        return null;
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
            if (!response.ok)
                continue;
            const name = readMetaIdNameFromPayload(await response.json());
            if (name) {
                metaIdDisplayNameCache.set(normalized, { name, expiresAt: Date.now() + 10 * 60_000 });
                return name;
            }
        }
        catch {
            // Try the next gateway.
        }
    }
    metaIdDisplayNameCache.set(normalized, { name: null, expiresAt: Date.now() + 60_000 });
    return null;
}
async function listRuntimeDirectoryServices(input) {
    const selectCachedServices = async (fallbackUsed) => {
        const cache = await input.onlineServiceCacheStore?.read().catch(() => null);
        if (!cache || cache.services.length === 0) {
            return null;
        }
        return {
            services: (0, onlineServiceCache_1.searchOnlineServiceCacheServices)(cache.services, {
                query: input.query,
                onlineOnly: input.onlineOnly,
            }),
            discoverySource: 'cache',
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
        directory = await (0, chainDirectoryReader_1.readChainDirectoryWithFallback)({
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
    }
    catch (error) {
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
    let ratingDetails = [];
    if (input.ratingDetailStateStore) {
        const current = await input.ratingDetailStateStore.read();
        try {
            const refreshed = await (0, ratingDetailSync_1.refreshRatingDetailCacheFromChain)({
                store: input.ratingDetailStateStore,
                chainApiBaseUrl: input.chainApiBaseUrl,
            });
            ratingDetails = refreshed.state.items;
        }
        catch {
            ratingDetails = current.items;
        }
    }
    const cacheState = (0, onlineServiceCache_1.buildOnlineServiceCacheState)({
        services: mergedServices,
        ratingDetails,
        discoverySource: directory.source,
        fallbackUsed: directory.fallbackUsed,
    });
    await input.onlineServiceCacheStore?.write(cacheState).catch(() => null);
    const services = (0, onlineServiceCache_1.searchOnlineServiceCacheServices)(cacheState.services, {
        query: input.query,
        onlineOnly: input.onlineOnly,
    });
    return {
        services,
        discoverySource: directory.source,
        fallbackUsed: directory.fallbackUsed,
    };
}
function collectServiceCacheIdentityKeys(service) {
    return new Set([
        service.servicePinId,
        service.pinId,
        service.sourceServicePinId,
        ...(Array.isArray(service.chainPinIds) ? service.chainPinIds : []),
    ]
        .map((value) => normalizeText(value))
        .filter(Boolean));
}
async function upsertPublishedLocalServiceIntoOnlineCache(input) {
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
            const serviceKeys = collectServiceCacheIdentityKeys(service);
            for (const key of publishedKeys) {
                if (serviceKeys.has(key)) {
                    return false;
                }
            }
            return true;
        });
        return (0, onlineServiceCache_1.buildOnlineServiceCacheState)({
            services: [
                publishedService,
                ...retainedServices.map((service) => ({ ...service })),
            ],
            ratingDetails: ratingState?.items ?? [],
            discoverySource: current.discoverySource,
            fallbackUsed: current.fallbackUsed,
        });
    });
}
async function rebuildTraceArtifactsFromSessionState(input) {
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
    const nextTrace = (0, sessionTrace_1.buildSessionTrace)({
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
    const artifacts = await (0, transcriptExport_1.exportSessionArtifacts)({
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
function findLatestTerminalPublicStatusSnapshot(input) {
    const sessionIds = new Set(input.sessionState.sessions
        .filter((entry) => entry.traceId === input.traceId)
        .map((entry) => entry.sessionId));
    if (!sessionIds.size) {
        return null;
    }
    return input.sessionState.publicStatusSnapshots
        .filter((entry) => sessionIds.has(entry.sessionId))
        .filter((entry) => (entry.status !== null && (0, watchEvents_1.isTerminalTraceWatchStatus)(entry.status)))
        .sort((left, right) => normalizeTraceTimestamp(left.resolvedAt) - normalizeTraceTimestamp(right.resolvedAt))
        .at(-1) ?? null;
}
async function refreshStaleTerminalTraceArtifacts(input) {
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
async function loadCallerContinuationState(input) {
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
    const taskRun = (session.currentTaskRunId
        ? sessionState.taskRuns.find((entry) => (entry.sessionId === session.sessionId && entry.runId === session.currentTaskRunId))
        : null) ?? sessionState.taskRuns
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
function normalizeReplyRawRecord(value) {
    return value && typeof value === 'object' && !Array.isArray(value)
        ? value
        : {};
}
function normalizeReplyRawMessage(reply) {
    return normalizeReplyRawRecord(reply.rawMessage);
}
function normalizeReplyRatingRawMessage(reply) {
    return normalizeReplyRawRecord(reply.ratingRawMessage);
}
function normalizeReplyRecordText(raw, keys) {
    for (const key of keys) {
        const value = normalizeText(raw[key]);
        if (value) {
            return value;
        }
    }
    return '';
}
function normalizeReplyRecordTextArray(raw, keys) {
    const values = [];
    for (const key of keys) {
        const value = raw[key];
        if (Array.isArray(value)) {
            values.push(...value.map((entry) => normalizeText(entry)).filter(Boolean));
        }
    }
    return [...new Set(values)];
}
function resolveCompletedReplyChainRefs(reply) {
    return resolveReplyChainRefs({
        fallbackPinId: reply.deliveryPinId,
        raw: normalizeReplyRawMessage(reply),
    });
}
function resolveCompletedReplyRatingChainRefs(reply) {
    return resolveReplyChainRefs({
        fallbackPinId: reply.ratingRequestPinId,
        raw: normalizeReplyRatingRawMessage(reply),
    });
}
function resolveReplyChainRefs(input) {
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
function normalizeReplyObservedAt(reply, fallback) {
    return Number.isFinite(reply.observedAt)
        ? Math.trunc(Number(reply.observedAt))
        : fallback;
}
function normalizeReplyRatingObservedAt(reply, fallback) {
    return Number.isFinite(reply.ratingRequestObservedAt)
        ? Math.trunc(Number(reply.ratingRequestObservedAt))
        : fallback;
}
async function persistCallerCompletedReplyConversationBestEffort(input) {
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
        const outputType = normalizeText(input.trace.order?.outputType)
            || null;
        const deliveredAt = normalizeReplyObservedAt(input.reply, input.mutation.session.updatedAt);
        const ratingRequestText = normalizeText(input.reply.ratingRequestText);
        const ratingRequestedAt = ratingRequestText
            ? normalizeReplyRatingObservedAt(input.reply, deliveredAt + 1)
            : null;
        const artifacts = (0, deliveryArtifacts_1.normalizeDeliveryArtifacts)({
            artifacts: input.reply.artifacts,
            resultText: input.reply.responseText,
        });
        const chainRefs = resolveCompletedReplyChainRefs(input.reply);
        const deliveryMessage = (0, orderProtocol_1.buildDeliveryMessage)({
            paymentTxid,
            servicePinId,
            serviceName,
            result: input.reply.responseText,
            ...(artifacts.length ? { artifacts } : {}),
            deliveredAt,
        }, orderTxid);
        const deliveryMessageId = chainRefs.pinId || chainRefs.txid || `${input.trace.traceId}-caller-delivery`;
        await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
            paths: input.runtimeStateStore.paths,
            local: {
                profileSlug: node_path_1.default.basename(input.runtimeStateStore.paths.profileRoot),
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
        await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
            paths: input.runtimeStateStore.paths,
            local: {
                profileSlug: node_path_1.default.basename(input.runtimeStateStore.paths.profileRoot),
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
                content: (0, orderProtocol_1.buildNeedsRatingMessage)(orderTxid || '', ratingRequestText, serviceOrderPinId),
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
    }
    catch {
        // Unified A2A persistence is best effort and must not block caller completion.
    }
}
async function applyCallerReplyResult(input) {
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
    const runnerResult = {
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
    const transcriptItems = [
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
const refundMutationLocks = new Map();
async function withRefundMutationLock(homeDir, operation) {
    const key = node_path_1.default.resolve(homeDir);
    const previous = refundMutationLocks.get(key) ?? Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
        release = resolve;
    });
    const chained = previous.catch(() => undefined).then(() => current);
    refundMutationLocks.set(key, chained);
    await previous.catch(() => undefined);
    try {
        return await operation();
    }
    finally {
        release();
        if (refundMutationLocks.get(key) === chained) {
            refundMutationLocks.delete(key);
        }
    }
}
// In-memory sweep bookkeeping shared by the bot and llm runtime routes,
// keyed by the resolved runtime-store home dir. Never persisted to runtimes.json.
const llmDiscoverySweepStatusByHomeDir = new Map();
// Tail promise of the serialized sweep chain, keyed the same way. Sweeps for
// one store always run one at a time, in arrival order.
const llmDiscoverySweepChainByHomeDir = new Map();
function llmDiscoveryStatusForHomeDir(homeDir) {
    const status = llmDiscoverySweepStatusByHomeDir.get(node_path_1.default.resolve(homeDir));
    if (!status)
        return undefined;
    return {
        running: status.running,
        ...(status.lastStartedAt ? { lastStartedAt: status.lastStartedAt } : {}),
        ...(status.lastFinishedAt ? { lastFinishedAt: status.lastFinishedAt } : {}),
    };
}
// Cross-module read for the availability recovery loop (spec R4.4): skip a
// store's recovery cycle while any discovery sweep owns it.
function llmDiscoverySweepRunningForHomeDir(homeDir) {
    return llmDiscoverySweepStatusByHomeDir.get(node_path_1.default.resolve(homeDir))?.running === true;
}
function normalizeDiscoveryProviders(value) {
    if (!Array.isArray(value))
        return [];
    return value.filter((entry) => (0, platformRegistry_1.isRuntimePlatformId)(entry));
}
async function runLlmDiscoverySweep(homeDir, providers, discover) {
    const runtimeStore = (0, llmRuntimeStore_1.createLlmRuntimeStore)(homeDir);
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
    const sweptProviders = providers.length ? new Set(providers) : null;
    for (const runtime of previous.runtimes) {
        if (runtime.provider === 'custom')
            continue;
        if (sweptProviders && !sweptProviders.has(runtime.provider))
            continue;
        if (!discoveredRuntimeIds.has(runtime.id) && runtime.health !== 'unavailable') {
            await runtimeStore.updateHealth(runtime.id, 'unavailable');
        }
    }
    const updated = await runtimeStore.read();
    return { discovered: result.runtimes.length, runtimes: updated.runtimes, errors: result.errors };
}
async function runTrackedLlmDiscoverySweep(homeDir, providers, discover) {
    // Every sweep — blocking or background — joins one serialized chain per
    // store, so concurrent triggers cannot interleave store writes or flip the
    // shared status early. `running` clears only when the last queued sweep
    // settles. Keys are normalized so cross-module readers see the same entry.
    const statusKey = node_path_1.default.resolve(homeDir);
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
    }
    finally {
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
function startBackgroundLlmDiscoverySweep(homeDir, providers, discover) {
    // Single-flight: one in-flight sweep per store; concurrent triggers coalesce.
    if (llmDiscoverySweepStatusByHomeDir.get(node_path_1.default.resolve(homeDir))?.running)
        return;
    runTrackedLlmDiscoverySweep(homeDir, providers, discover).catch((error) => {
        console.warn('[llm] background runtime discovery failed', error);
    });
}
/**
 * Map a traffic-service failure to the CLI contract: TrafficApiError keeps its
 * `traffic_<stage>_failed` code and carries { errorCode, featureUnavailable,
 * retryable? } in data so the DSH plugin can map backend error codes
 * (ALREADY_CLAIMED, CODE_USED, ...) to friendly copy. Transport-level failures
 * (no HTTP status) and 5xx are marked retryable.
 */
function trafficCommandFailure(error, fallbackCode) {
    if (error instanceof trafficAccountService_1.TrafficApiError) {
        const data = { featureUnavailable: error.featureUnavailable };
        if (error.errorCode)
            data.errorCode = error.errorCode;
        if (error.status === undefined || error.status >= 500)
            data.retryable = true;
        return (0, commandResult_1.commandFailed)(error.code, error.message, { data });
    }
    return (0, commandResult_1.commandFailed)(fallbackCode, error instanceof Error ? error.message : String(error));
}
function createDefaultMetabotDaemonHandlers(input) {
    const normalizedSystemHomeDir = normalizeText(input.systemHomeDir) || input.homeDir;
    // Local session adapters (P2a/P2b): one machine-wide session layer shared
    // by the sessions handlers (API surface) and every profile's private-chat
    // orchestrator (routing hook) — the registry and mail queue are
    // single-writer stores and must not be instantiated twice.
    const localSessionLayer = (0, sessionsHandlers_1.createSessionLayer)(normalizedSystemHomeDir);
    /** Map a ChainBroadcastUnknownError (or a recorded prior unknown attempt for
     *  identical content) to manual_action_required with the candidate txids and
     *  an explicit do-not-retry message. Records the attempt for dedup. */
    async function commandFailedOrBroadcastUnknown(error, kind, contentHash, fallbackCode) {
        const attempts = (0, writeAttempts_1.createChainWriteAttemptStore)(normalizedSystemHomeDir);
        if (error instanceof localMnemonicSigner_2.ChainBroadcastUnknownError) {
            await attempts.record({
                contentHash,
                kind,
                candidateTxids: [...new Set([...error.confirmedTxids, ...error.candidateTxids])],
                message: error.message,
            }).catch(() => undefined);
            return (0, commandResult_1.commandManualActionRequired)('chain_broadcast_unknown', error.message);
        }
        const prior = await attempts.findRecent(contentHash).catch(() => null);
        if (prior) {
            return (0, commandResult_1.commandManualActionRequired)('chain_write_attempt_pending', `A previous ${kind} attempt with identical content hit an UNKNOWN broadcast state at `
                + `${new Date(prior.at).toISOString()} (candidates: ${prior.candidateTxids.join(', ') || 'unavailable'}). `
                + `The content may already be on-chain — verify those txids before publishing again.`);
        }
        return (0, commandResult_1.commandFailed)(fallbackCode, error instanceof Error ? error.message : String(error));
    }
    /** Q&A write failure mapping: QandaPublishError codes ride through, broadcast-unknown stays protected. */
    async function qandaFailedOrBroadcastUnknown(error, kind, hashParts) {
        const fallbackCode = error instanceof publish_2.QandaPublishError ? error.code : `${kind}_failed`;
        return await commandFailedOrBroadcastUnknown(error, kind, (0, writeAttempts_1.stableChainWriteHash)(kind, hashParts), fallbackCode);
    }
    /** Q&A recall options from the daemon process env (test/staging override). */
    function qaRecallOptionsForDaemon() {
        const override = normalizeText(process.env[recall_1.QA_RECALL_BASE_URL_ENV]);
        return override ? { baseUrl: override } : {};
    }
    /** Deterministic JSON for chain-write hashes: object keys sort recursively so
     *  an identical retry always lands on the same attempt-ledger hash. */
    function stableJsonForChainWriteHash(value) {
        if (Array.isArray(value)) {
            return `[${value.map((entry) => stableJsonForChainWriteHash(entry)).join(',')}]`;
        }
        if (value && typeof value === 'object') {
            const record = value;
            return `{${Object.keys(record).sort()
                .map((key) => `${JSON.stringify(key)}:${stableJsonForChainWriteHash(record[key])}`)
                .join(',')}}`;
        }
        return JSON.stringify(value) ?? 'null';
    }
    /** Content hash for the MetaApp owner write paths (publish/update/delete).
     *  Volatile envelope keys (opId, confirm, from, network) never reach the hash;
     *  network rides as its own part because the payload file rarely carries it. */
    function metaAppOwnerWriteHash(kind, mvcAddress, rawInput) {
        const { opId: _opId, confirm: _confirm, from: _from, network: _network, ...content } = rawInput;
        return (0, writeAttempts_1.stableChainWriteHash)(kind, [
            mvcAddress,
            stableJsonForChainWriteHash(content),
            normalizeText(rawInput.network),
        ]);
    }
    async function metaAppOwnerWritePending(kind, contentHash) {
        const prior = await (0, writeAttempts_1.createChainWriteAttemptStore)(normalizedSystemHomeDir)
            .findRecent(contentHash).catch(() => null);
        if (!prior) {
            return null;
        }
        return (0, commandResult_1.commandManualActionRequired)('chain_write_attempt_pending', `A previous ${kind} attempt with identical content hit an UNKNOWN broadcast state at `
            + `${new Date(prior.at).toISOString()} (candidates: ${prior.candidateTxids.join(', ') || 'unavailable'}). `
            + `The MetaApp may already be on-chain — verify those txids before writing again.`);
    }
    const secretStore = input.secretStore ?? (0, fileSecretStore_1.createFileSecretStore)(input.homeDir);
    // Create default adapter registry if none provided (backward compat)
    const adapters = input.adapters ?? (0, registry_2.createChainAdapterRegistry)([
        mvc_1.mvcChainAdapter,
        btc_1.btcChainAdapter,
        doge_1.dogeChainAdapter,
        opcat_1.opcatChainAdapter,
    ]);
    // Traffic mode (代付): one account service per daemon process, shared by
    // every signer (pin writes) and the sponsor upload flow.
    const trafficAccountService = input.trafficAccountService ?? (0, trafficAccountService_1.createTrafficAccountService)({
        systemHomeDir: normalizedSystemHomeDir,
    });
    const resolveSponsorWritePin = (0, mvcSponsorWritePin_1.createTrafficSponsorWritePinResolver)({ trafficAccountService });
    // Zero-touch onboarding: one shared runner per daemon process so the
    // daemon-start kick and the /api/user/onboarding run verb coalesce into a
    // single in-flight execution.
    const ownerOnboardingRunner = input.ownerOnboardingRunner ?? (0, ownerOnboarding_1.createOwnerOnboardingRunner)({
        systemHomeDir: normalizedSystemHomeDir,
        trafficAccountService,
        ...(adapters ? { adapters } : {}),
        resolveSponsorWritePin,
        ...(input.requestMvcGasSubsidy ? { requestMvcGasSubsidy: input.requestMvcGasSubsidy } : {}),
        ...(input.identitySyncStepDelayMs !== undefined ? { chainWriteDelayMs: input.identitySyncStepDelayMs } : {}),
    });
    const mvcSponsorTrafficDeps = {
        resolveTrafficAccount: ({ botAddress, challengeId, botMnemonic, botWalletPath }) => trafficAccountService.resolveSponsorTrafficAccount({ botAddress, challengeId, botMnemonic, botWalletPath }),
        recordSpend: (entry) => trafficAccountService.recordLocalTrafficSpend(entry),
    };
    // Mirror every successful chain write into the acting bot's chain history
    // store (best-effort, idempotent per pinId). Injected signers are wrapped
    // too: nested scoped handler factories pass an already-wrapped signer, and
    // the store's pinId idempotency keeps that double coverage harmless.
    const signer = (0, writeLedger_1.wrapSignerWithChainHistory)(input.signer ?? (0, localMnemonicSigner_1.createLocalMnemonicSigner)({
        secretStore,
        adapters,
        resolveSponsorWritePin,
    }), (0, paths_1.resolveMetabotPaths)(input.homeDir));
    const uploadLargeFile = input.uploadLargeFile ?? uploadLargeFile_1.uploadLargeFileToChain;
    const providerArtifactUploadLargeFile = input.providerArtifactUploadLargeFile ?? uploadLargeFile_1.uploadLargeFileToChain;
    const providerLargeFileUploader = input.providerLargeFileUploader === null
        ? undefined
        : input.providerLargeFileUploader
            ?? input.createProviderLargeFileUploader?.()
            ?? (0, metaFsLargeUploader_1.createMetaFsLargeUploader)();
    const configStore = (0, configStore_1.createConfigStore)(input.homeDir);
    const infrastructureConfigStore = (0, infrastructureConfigStore_1.createInfrastructureConfigStore)(normalizedSystemHomeDir);
    async function resolveInfrastructure() {
        const config = await infrastructureConfigStore.read();
        return (0, metasoInfrastructure_1.resolveMetasoInfrastructureEndpoints)(config.metasoP2PBaseUrl);
    }
    async function resolveChatApiBaseUrl() {
        return normalizeText(input.chatApiBaseUrl)
            || (await resolveInfrastructure()).chatApiBaseUrl;
    }
    async function resolveSocketPresenceApiBaseUrl() {
        return normalizeText(input.socketPresenceApiBaseUrl)
            || (await resolveInfrastructure()).socketPresenceApiBaseUrl;
    }
    async function syncCodexPersonaProjection(profile) {
        try {
            const personaConfigured = Boolean(profile.role.trim() || profile.soul.trim() || profile.goal.trim());
            const projection = personaConfigured
                ? await (0, hostPersonaProjection_1.bindHostPersonaProjection)({
                    systemHomeDir: normalizedSystemHomeDir,
                    host: 'codex',
                    from: profile.slug,
                    env: input.env ?? process.env,
                })
                : await (0, hostPersonaProjection_1.unbindHostPersonaProjection)({
                    systemHomeDir: normalizedSystemHomeDir,
                    host: 'codex',
                    from: profile.slug,
                    env: input.env ?? process.env,
                });
            if (profile.botType === 'twin') {
                const antigravityConfigHome = normalizeText((input.env ?? process.env).ANTIGRAVITY_CONFIG_HOME)
                    || node_path_1.default.join(normalizedSystemHomeDir, '.gemini', 'config');
                const hasAntigravityConfig = await node_fs_1.promises.access(antigravityConfigHome).then(() => true).catch(() => false);
                if (hasAntigravityConfig) {
                    await (personaConfigured
                        ? (0, hostPersonaProjection_1.bindHostPersonaProjection)({
                            systemHomeDir: normalizedSystemHomeDir,
                            host: 'antigravity',
                            from: profile.slug,
                            env: input.env ?? process.env,
                        })
                        : (0, hostPersonaProjection_1.unbindHostPersonaProjection)({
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
        }
        catch (error) {
            return {
                ok: false,
                host: 'codex',
                code: error instanceof hostPersonaProjection_1.HostPersonaProjectionError
                    ? error.code
                    : 'host_persona_projection_failed',
                message: error instanceof Error ? error.message : String(error),
                ...(error instanceof hostPersonaProjection_1.HostPersonaProjectionError ? { data: error.data } : {}),
            };
        }
    }
    function isSupportedWriteNetwork(value) {
        return configTypes_1.DEFAULT_WRITE_NETWORKS.includes(value);
    }
    async function resolveDefaultWriteNetwork() {
        const config = await configStore.read();
        return config.chain.defaultWriteNetwork;
    }
    async function resolveWriteNetwork(rawNetwork) {
        const explicit = normalizeText(rawNetwork).toLowerCase();
        if (isSupportedWriteNetwork(explicit)) {
            return explicit;
        }
        return resolveDefaultWriteNetwork();
    }
    async function resolveWriteNetworkForHome(rawNetwork, homeDir) {
        const explicit = normalizeText(rawNetwork).toLowerCase();
        if (isSupportedWriteNetwork(explicit)) {
            return explicit;
        }
        const config = await (0, configStore_1.createConfigStore)(homeDir).read();
        return config.chain.defaultWriteNetwork;
    }
    async function resolveFileUploadNetworkForHome(rawNetwork, homeDir) {
        const network = await resolveWriteNetworkForHome(rawNetwork, homeDir);
        if (network === 'doge') {
            throw new Error('DOGE is not supported for file upload. Use mvc, btc, or opcat.');
        }
        return network;
    }
    async function resolveMvcSponsorUploadClientForHome(homeDir, network) {
        if (network !== 'mvc') {
            return undefined;
        }
        const config = await (0, configStore_1.createConfigStore)(homeDir).read();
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
        const client = input.createMvcSponsorClient
            ? input.createMvcSponsorClient()
            : (0, mvcSponsorV2Client_1.createMvcSponsorV2Client)({ baseUrl: await trafficAccountService.getConfiguredTrafficApiBase() });
        client.traffic = mvcSponsorTrafficDeps;
        return client;
    }
    async function updateConfigDefaultWriteNetwork(targetConfigStore, rawInput) {
        const chainInput = rawInput.chain && typeof rawInput.chain === 'object' && !Array.isArray(rawInput.chain)
            ? rawInput.chain
            : {};
        const hasDefaultWriteNetwork = chainInput.defaultWriteNetwork !== undefined;
        const defaultWriteNetwork = normalizeText(chainInput.defaultWriteNetwork).toLowerCase();
        if (hasDefaultWriteNetwork && !isSupportedWriteNetwork(defaultWriteNetwork)) {
            return (0, commandResult_1.commandFailed)('invalid_argument', `chain.defaultWriteNetwork must be one of ${configTypes_1.DEFAULT_WRITE_NETWORKS.join(', ')}.`);
        }
        if (chainInput.mvcSponsorUploadEnabled !== undefined
            && typeof chainInput.mvcSponsorUploadEnabled !== 'boolean') {
            return (0, commandResult_1.commandFailed)('invalid_argument', 'chain.mvcSponsorUploadEnabled must be a boolean.');
        }
        const current = await targetConfigStore.read();
        const next = {
            ...current,
            chain: {
                ...current.chain,
                defaultWriteNetwork: hasDefaultWriteNetwork
                    ? defaultWriteNetwork
                    : current.chain.defaultWriteNetwork,
                mvcSponsorUploadEnabled: chainInput.mvcSponsorUploadEnabled === undefined
                    ? current.chain.mvcSponsorUploadEnabled
                    : chainInput.mvcSponsorUploadEnabled === true,
            },
        };
        await targetConfigStore.set(next);
        return (0, commandResult_1.commandSuccess)(next);
    }
    const runtimeStateStore = (0, runtimeStateStore_1.createRuntimeStateStore)(input.homeDir);
    const llmRuntimeStore = (0, llmRuntimeStore_1.createLlmRuntimeStore)(input.homeDir);
    const llmBindingStore = (0, llmBindingStore_1.createLlmBindingStore)(input.homeDir);
    const providerPresenceStore = (0, providerPresenceState_1.createProviderPresenceStateStore)(input.homeDir);
    const ratingDetailStateStore = (0, ratingDetailState_1.createRatingDetailStateStore)(input.homeDir);
    const onlineServiceCacheStore = (0, onlineServiceCache_1.createOnlineServiceCacheStore)(input.homeDir);
    const sessionStateStore = (0, sessionStateStore_1.createSessionStateStore)(input.homeDir);
    const privateChatStateStore = (0, privateChatStateStore_1.createPrivateChatStateStore)(input.homeDir);
    const autoReplyConfig = input.autoReplyConfig ?? {
        enabled: true,
        acceptPolicy: 'accept_all',
        defaultStrategyId: null,
        maxTurns: configTypes_1.DEFAULT_AUTO_REPLY_MAX_TURNS,
        cooldownMs: configTypes_1.DEFAULT_AUTO_REPLY_COOLDOWN_MS,
    };
    const scopedAutoReplyConfigs = new Map();
    const sessionEngine = (0, sessionEngine_1.createA2ASessionEngine)();
    const resolvePeerChatPublicKey = input.fetchPeerChatPublicKey
        ?? ((globalMetaId) => fetchPeerChatPublicKey(globalMetaId, {
            chainApiBaseUrl: input.chainApiBaseUrl,
        }));
    // Shared peer trust-tier resolver (trust tiers P3): the pure decision
    // layer's tier cache is dropped whenever grants/blocks change (see the
    // trust/block handler groups below), so tier evaluations never serve stale
    // trust configuration. P4 wires the resolver itself into the chat/invite
    // enforcement points.
    const peerTrustTierResolver = (0, peerTrustResolver_1.createPeerTrustResolver)({
        systemHomeDir: normalizedSystemHomeDir,
    });
    const callerReplyWaiter = input.callerReplyWaiter ?? (0, metawebReplyWaiter_1.createSocketIoMetaWebReplyWaiter)({
        resolveSocketEndpoints: async () => [(await resolveInfrastructure()).socket],
    });
    const servicePaymentExecutor = input.servicePaymentExecutor ?? (0, servicePayment_1.createWalletServicePaymentExecutor)({
        secretStore,
        adapters: adapters ?? new Map(),
    });
    const serviceOrderPaymentVerifier = input.serviceOrderPaymentVerifier ?? servicePaymentVerification_1.verifyServiceOrderPayment;
    async function executeSellerRefundTransfer(inputRefund) {
        const chain = normalizeText(inputRefund.paymentChain).toLowerCase();
        const adapter = adapters.get(chain);
        if (!adapter) {
            throw new Error(`refund_asset_unsupported: No native transfer adapter registered for chain "${chain}".`);
        }
        const secrets = await secretStore.readIdentitySecrets();
        if (!secrets?.mnemonic) {
            throw new Error('identity_secrets_missing: Identity mnemonic not found in the secret store.');
        }
        const result = await (0, localMnemonicSigner_1.executeTransfer)(adapter, {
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
    const ratingMempoolRetryDelaysMs = normalizeRetryDelays(input.ratingFollowupRetryDelaysMs, DEFAULT_RATING_FOLLOWUP_RETRY_DELAYS_MS);
    const baseA2AConversationPersister = input.a2aConversationPersister ?? conversationPersistence_1.persistA2AConversationMessage;
    const buyerRatingReplyRunner = input.buyerRatingReplyRunner ?? (0, defaultChatReplyRunner_1.createDefaultChatReplyRunner)();
    const buyerRatingTextGenerator = input.buyerRatingTextGenerator ?? null;
    const callerOrderTextGenerator = input.callerOrderTextGenerator ?? null;
    const providerOrderReplyRunner = input.providerOrderReplyRunner ?? null;
    const providerOrderTextGenerator = input.providerOrderTextGenerator ?? null;
    const configuredProgressNoticeIntervalMs = Number(input.providerOrderProgressNoticeIntervalMs);
    const providerOrderProgressNoticeIntervalMs = Number.isFinite(configuredProgressNoticeIntervalMs) && configuredProgressNoticeIntervalMs > 0
        ? Math.trunc(configuredProgressNoticeIntervalMs)
        : PROVIDER_ORDER_PROGRESS_NOTICE_INTERVAL_MS;
    const getDaemonRecord = input.getDaemonRecord;
    const metaAppManClient = (0, manOwnerList_1.createMetaAppManOwnerClient)({
        fetchFn: input.metaAppManFetch ?? fetch,
    });
    const conversationProfileFetch = input.conversationProfileFetch ?? fetch;
    // Process-level cache for public profile projections. Public profile fields
    // rarely change, so a 30-minute TTL eliminates repeated remote fetches when
    // switching between UI tabs within a session.
    const CHAIN_PROFILE_CACHE_TTL_MS = 30 * 60 * 1000;
    const CHAIN_PROFILE_MISS_CACHE_TTL_MS = 30 * 1000;
    const CHAIN_PROFILE_FETCH_TIMEOUT_MS = 1500;
    const chainProfileCache = new Map();
    const chainProfileInflight = new Map();
    const conversationProfileWarmupLocals = new Map();
    const conversationProfileUpdateListeners = new Map();
    function subscribeConversationProfileUpdates(localGlobalMetaId, listener) {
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
    function publishConversationProfileUpdate(localGlobalMetaId) {
        const event = {
            type: 'conversation-update',
            localGlobalMetaId,
            timestamp: Date.now(),
        };
        for (const listener of conversationProfileUpdateListeners.get(localGlobalMetaId) ?? []) {
            listener(event);
        }
    }
    async function* streamConversationEventsForLocalBot(localGlobalMetaId, profileHomeDir, signal) {
        const normalizedLocal = normalizeText(localGlobalMetaId);
        const queue = [{
                type: 'conversation-update',
                localGlobalMetaId: normalizedLocal,
                timestamp: Date.now(),
            }];
        let notify = null;
        let clearAbortListener = null;
        let conversationWatcher = null;
        let conversationWatchTimer = null;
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
        const unsubscribe = (0, conversationPersistence_1.subscribeA2AConversationPersistenceEvents)(normalizedLocal, (event) => {
            if (conversationWatchTimer) {
                clearTimeout(conversationWatchTimer);
                conversationWatchTimer = null;
            }
            queue.push(event);
            wake();
        });
        // Live reply-turn activity (IDBots StreamingActivityBar parity) rides the
        // same stream so UIs can show a "local bot is working" indicator.
        const unsubscribeReplyState = (0, conversationPersistence_1.subscribeA2AConversationReplyState)(normalizedLocal, (event) => {
            queue.push(event);
            wake();
        });
        const unsubscribeProfileUpdates = subscribeConversationProfileUpdates(normalizedLocal, (event) => {
            queue.push(event);
            wake();
        });
        const normalizedProfileHome = normalizeText(profileHomeDir);
        if (normalizedProfileHome && normalizedLocal.length >= 8) {
            const a2aRoot = (0, paths_1.resolveMetabotPaths)(normalizedProfileHome).a2aRoot;
            const conversationFilePrefix = `chat-${normalizedLocal.toLowerCase().slice(0, 8)}-`;
            try {
                await node_fs_1.promises.mkdir(a2aRoot, { recursive: true });
                conversationWatcher = (0, node_fs_1.watch)(a2aRoot, { encoding: 'utf8', persistent: false }, (_eventType, filename) => {
                    if (!filename
                        || !filename.startsWith(conversationFilePrefix)
                        || !filename.endsWith('.json')) {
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
                });
                conversationWatcher.on('error', () => {
                    const failedWatcher = conversationWatcher;
                    conversationWatcher = null;
                    failedWatcher?.close();
                });
            }
            catch {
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
                await new Promise((resolve) => {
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
        }
        finally {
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
    const a2aConversationPersister = async (persistInput) => {
        const message = await baseA2AConversationPersister(persistInput);
        if (baseA2AConversationPersister !== conversationPersistence_1.persistA2AConversationMessage) {
            const localGlobalMetaId = normalizeText(persistInput.local.globalMetaId);
            const peerGlobalMetaId = normalizeText(persistInput.peer.globalMetaId);
            if (localGlobalMetaId && peerGlobalMetaId) {
                (0, conversationPersistence_1.publishA2AConversationPersistenceEvent)({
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
    function readChainProfileData(value) {
        const record = readObject(value) ?? {};
        return readObject(record.data) ?? record;
    }
    function readChainProfileName(data) {
        return normalizeText(data.name)
            || normalizeText(data.displayName)
            || normalizeText(data.nickName)
            || normalizeText(data.nickname)
            || normalizeText(data.userName)
            || normalizeText(data.username)
            || normalizeText(data.metabotName)
            || normalizeText(data.metaidName);
    }
    function readChainProfileAvatarReference(data) {
        return normalizeText(data.avatar)
            || normalizeText(data.avatarUrl)
            || normalizeText(data.avatarId)
            || normalizeText(data.avatarImage)
            || normalizeText(data.avatarUri)
            || normalizeText(data.avatar_uri);
    }
    function readChainProfileLlm(data) {
        const rawLlm = data.llm;
        let llm = readObject(rawLlm) ?? {};
        if (!Object.keys(llm).length && typeof rawLlm === 'string') {
            try {
                llm = readObject(JSON.parse(rawLlm)) ?? {};
            }
            catch {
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
    function readChainProfileCacheEntry(globalMetaId) {
        const gmid = normalizeText(globalMetaId);
        if (!gmid)
            return null;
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
    async function resolveChainProfile(globalMetaId) {
        const gmid = normalizeText(globalMetaId);
        if (!gmid)
            return null;
        const cached = readChainProfileCacheEntry(gmid);
        if (cached) {
            return cached.projection;
        }
        const existing = chainProfileInflight.get(gmid);
        if (existing) {
            return existing;
        }
        const pending = (async () => {
            let projection = null;
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), CHAIN_PROFILE_FETCH_TIMEOUT_MS);
            try {
                const resp = await conversationProfileFetch(`https://so.metaid.io/api/info/globalmetaid/${encodeURIComponent(gmid)}`, { signal: controller.signal });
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
            }
            catch {
                projection = null;
            }
            finally {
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
    function warmConversationProfile(globalMetaId, localGlobalMetaId) {
        const gmid = normalizeText(globalMetaId);
        const local = normalizeText(localGlobalMetaId);
        if (!gmid || !local || readChainProfileCacheEntry(gmid)) {
            return;
        }
        const waitingLocals = conversationProfileWarmupLocals.get(gmid) ?? new Set();
        waitingLocals.add(local);
        conversationProfileWarmupLocals.set(gmid, waitingLocals);
        if (chainProfileInflight.has(gmid))
            return;
        void resolveChainProfile(gmid).then(() => {
            const resolvedLocals = conversationProfileWarmupLocals.get(gmid) ?? [];
            conversationProfileWarmupLocals.delete(gmid);
            for (const resolvedLocal of resolvedLocals) {
                publishConversationProfileUpdate(resolvedLocal);
            }
        });
    }
    // Keep daemon-side follow-up consumers alive after foreground timeout so late deliveries still land in trace state.
    const pendingCallerReplyContinuations = new Map();
    const pendingProviderOrderExecutions = new Map();
    // In-process guard so the socket waiter and the deadline sweep can never
    // finalize the same buyer order twice when they race; persisted refund
    // markers provide the cross-process idempotency.
    const callerTimeoutFinalizations = new Set();
    async function readLocalProviderSocketPresence(inputPresence) {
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
    async function loadPrivateHistoryMessagesForProfile(args) {
        const localGlobalMetaId = normalizeText(args.profile.globalMetaId);
        const peerGlobalMetaId = normalizeText(args.peerGlobalMetaId);
        if (!localGlobalMetaId || !peerGlobalMetaId) {
            return null;
        }
        const profileHomeDir = normalizeText(args.profile.homeDir) || input.homeDir;
        const privateChatSigner = profileHomeDir === normalizeText(input.homeDir)
            ? signer
            : (0, localMnemonicSigner_1.createLocalMnemonicSigner)({ secretStore: (0, fileSecretStore_1.createFileSecretStore)(profileHomeDir) });
        let privateChatIdentity;
        try {
            privateChatIdentity = await privateChatSigner.getPrivateChatIdentity();
        }
        catch {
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
            const messages = [];
            const seenIds = new Set();
            let afterIndex;
            for (let page = 0; page < 10; page += 1) {
                const response = await (0, privateConversation_1.buildPrivateConversationResponse)({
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
        }
        catch {
            return null;
        }
    }
    async function buildScopedPrivateHistoryProjectionForTrace(args) {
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
    async function buildPeerPrivateHistoryProjectionForUnifiedSession(args) {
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
    function enrichUnifiedSessionWithPeerHistory(session, projection) {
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
    async function resolveCurrentTraceProfile() {
        const profiles = await (0, identityProfiles_1.listIdentityProfiles)(normalizedSystemHomeDir).catch(() => []);
        const profile = profiles.find((entry) => node_path_1.default.resolve(entry.homeDir) === node_path_1.default.resolve(input.homeDir));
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
            slug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
            globalMetaId: state.identity.globalMetaId,
        };
    }
    async function buildTraceOrderHistoryProjection(args) {
        const profile = args.profile ?? await resolveCurrentTraceProfile();
        if (!profile) {
            return {
                unifiedTranscriptItems: null,
                chainTranscriptItems: null,
            };
        }
        const unifiedOrderSession = await (0, traceProjection_1.findUnifiedA2ATraceSessionForProfileByOrder)({
            profile,
            orderTxid: args.trace.order?.orderTxid ?? null,
            paymentTxid: args.trace.order?.paymentTxid ?? null,
            daemon: input.getDaemonRecord(),
        }).catch(() => null);
        const unifiedTranscriptItems = filterTranscriptItemsForTraceOrder(args.trace, unifiedOrderSession?.transcriptItems);
        let chainTranscriptItems = null;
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
    async function buildUnifiedOrderTraceWatchEvents(traceId) {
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
            transcriptItems: sessionState.transcriptItems.filter((entry) => (sessions.some((session) => session.sessionId === entry.sessionId))),
            unifiedTranscriptItems: orderHistoryProjection.unifiedTranscriptItems,
            chainTranscriptItems: null,
        });
        const derivedA2A = deriveA2AStatusFromTranscript({
            trace,
            transcriptItems,
            publicStatusSnapshots: sessionState.publicStatusSnapshots.filter((entry) => (sessions.some((session) => session.sessionId === entry.sessionId))),
        });
        const status = normalizeText(derivedA2A?.publicStatus);
        const sessionId = normalizeText(selectedSession?.sessionId) || normalizeText(trace.a2a?.sessionId);
        const publicStatus = status;
        if (!status || !sessionId || !(0, watchEvents_1.isTerminalTraceWatchStatus)(publicStatus)) {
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
    async function registerIdentityProfile(identity, profileHomeDir = input.homeDir) {
        await (0, identityProfiles_1.upsertIdentityProfile)({
            systemHomeDir: normalizedSystemHomeDir,
            name: identity.name,
            homeDir: profileHomeDir,
            globalMetaId: identity.globalMetaId,
            mvcAddress: identity.mvcAddress,
        });
        // The Twin Bot is the machine's default Bot (no separate active-home
        // pointer). Creation never displaces an existing twin; it only repairs a
        // twin-less state, so the first Bot on a machine becomes the twin.
        await (0, twinRole_1.applyTwinInvariant)(normalizedSystemHomeDir, {}).catch(() => null);
    }
    async function notifyIdentityProfileRegistered() {
        if (!input.onIdentityProfileRegistered) {
            return;
        }
        try {
            await input.onIdentityProfileRegistered();
        }
        catch {
            // Listener refresh is best-effort and must not make identity creation fail.
        }
    }
    function createSignerForProfileHome(profileHomeDir) {
        const normalizedProfileHomeDir = node_path_1.default.resolve(profileHomeDir);
        let baseSigner;
        if (normalizedProfileHomeDir === node_path_1.default.resolve(input.homeDir)) {
            baseSigner = signer;
        }
        else if (input.createSignerForHome) {
            baseSigner = input.createSignerForHome(normalizedProfileHomeDir);
        }
        else {
            const profileAdapters = adapters ?? new Map();
            baseSigner = (0, localMnemonicSigner_1.createLocalMnemonicSigner)({
                secretStore: (0, fileSecretStore_1.createFileSecretStore)(normalizedProfileHomeDir),
                adapters: profileAdapters,
                resolveSponsorWritePin,
            });
        }
        // Chain history ledger on every profile signer. The main-home signer is
        // already wrapped above; store idempotency keeps that to one record.
        return (0, writeLedger_1.wrapSignerWithChainHistory)(baseSigner, (0, paths_1.resolveMetabotPaths)(normalizedProfileHomeDir));
    }
    async function resolveBotProfileIdentity(slug) {
        const requestedSlug = normalizeText(slug);
        const profile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedSlug);
        if (!profile) {
            return {
                failure: (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedSlug || '<missing>'}`),
            };
        }
        const state = await (0, runtimeStateStore_1.createRuntimeStateStore)(profile.homeDir).readState();
        if (!state.identity) {
            return {
                failure: (0, commandResult_1.commandFailed)('identity_missing', 'No local MetaBot identity is loaded for the selected MetaBot.'),
            };
        }
        return { profile, identity: state.identity };
    }
    async function resolveBotWalletContext(slug) {
        const resolved = await resolveBotProfileIdentity(slug);
        if ('failure' in resolved) {
            return resolved;
        }
        try {
            const wallet = await (0, metabotProfileManager_1.getMetabotWalletInfo)(normalizedSystemHomeDir, resolved.profile.slug);
            return {
                profile: resolved.profile,
                identity: {
                    ...resolved.identity,
                    mvcAddress: wallet.addresses.mvc,
                    addresses: wallet.addresses,
                },
                wallet,
            };
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            if (/not found/i.test(message)) {
                return { failure: (0, commandResult_1.commandFailed)('profile_not_found', message) };
            }
            return { failure: (0, commandResult_1.commandFailed)('metabot_wallet_unavailable', message) };
        }
    }
    function buildNativeTransferAmountRaw(chain, amount) {
        const normalizedChain = normalizeText(chain).toLowerCase();
        const unit = nativeWallet_1.NATIVE_TRANSFER_UNITS[normalizedChain];
        if (!unit) {
            return (0, commandResult_1.commandFailed)('invalid_argument', `Unsupported wallet transfer chain: ${normalizedChain || '<missing>'}. Supported chains: ${Object.keys(nativeWallet_1.NATIVE_TRANSFER_UNITS).join(', ')}.`);
        }
        const normalizedAmount = normalizeText(amount);
        if (!normalizedAmount) {
            return (0, commandResult_1.commandFailed)('invalid_argument', 'Wallet transfer amount is required.');
        }
        return `${normalizedAmount}${unit}`;
    }
    async function resolveMetabotProfileBySelector(selector) {
        const requestedSelector = normalizeText(selector);
        if (!requestedSelector) {
            return null;
        }
        const bySlug = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedSelector);
        if (bySlug) {
            return bySlug;
        }
        const profiles = await (0, metabotProfileManager_1.listMetabotProfiles)(normalizedSystemHomeDir).catch(() => []);
        return profiles.find((profile) => profile.globalMetaId === requestedSelector) ?? null;
    }
    function metabotProfileProjection(profile) {
        const globalMetaId = normalizeText(profile.globalMetaId);
        if (!globalMetaId)
            return null;
        return {
            globalMetaId,
            name: normalizeText(profile.name),
            avatar: normalizeText(profile.avatarDataUrl),
            llmPrimaryProvider: '',
            llmFallbackProvider: '',
        };
    }
    async function loadConversationProfileIndex(selectedProfile) {
        const profiles = await (0, metabotProfileManager_1.listMetabotProfiles)(normalizedSystemHomeDir).catch(() => []);
        const index = new Map();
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
    function isUsableAvatarReference(value) {
        const raw = normalizeText(value);
        if (!raw)
            return false;
        let path = raw;
        if (/^https?:\/\//iu.test(raw)) {
            try {
                path = new URL(raw).pathname;
            }
            catch {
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
    function meaningfulConversationName(name, globalMetaId) {
        const normalized = normalizeText(name);
        return normalized && normalized !== normalizeText(globalMetaId) ? normalized : '';
    }
    function resolveConversationProfileProjection(inputProfile) {
        const globalMetaId = normalizeText(inputProfile.globalMetaId);
        if (!globalMetaId)
            return null;
        const indexed = inputProfile.profileIndex.get(globalMetaId) ?? null;
        const cachedChainProfile = readChainProfileCacheEntry(globalMetaId)?.projection ?? null;
        const hasName = Boolean(meaningfulConversationName(inputProfile.currentName, globalMetaId) || indexed?.name);
        const hasAvatar = isUsableAvatarReference(inputProfile.currentAvatar) || isUsableAvatarReference(indexed?.avatar);
        if (hasName && hasAvatar && !cachedChainProfile) {
            return indexed;
        }
        if (!indexed && !cachedChainProfile)
            return null;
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
    function mergeConversationName(currentName, globalMetaId, profile) {
        return meaningfulConversationName(profile?.name, globalMetaId)
            || meaningfulConversationName(currentName, globalMetaId)
            || normalizeText(currentName)
            || null;
    }
    function mergeConversationAvatar(currentAvatar, profile) {
        return (isUsableAvatarReference(profile?.avatar) ? normalizeText(profile?.avatar) : '')
            || (isUsableAvatarReference(currentAvatar) ? normalizeText(currentAvatar) : '')
            || null;
    }
    function isInlineAvatarPayload(value) {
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
    function mergeConversationRowAvatar(currentAvatar, profile) {
        if (isUsableAvatarReference(currentAvatar) && !isInlineAvatarPayload(currentAvatar)) {
            return normalizeText(currentAvatar);
        }
        if (isUsableAvatarReference(profile?.avatar) && !isInlineAvatarPayload(profile?.avatar)) {
            return normalizeText(profile?.avatar);
        }
        return null;
    }
    function enrichConversationActor(actor, profile) {
        return {
            ...actor,
            name: mergeConversationName(actor.name, actor.globalMetaId, profile),
            avatar: mergeConversationRowAvatar(actor.avatar, profile),
        };
    }
    async function enrichConversationListResult(result, selectedProfile) {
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
        const conversations = result.conversations.map((summary) => {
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
    async function enrichConversationMessagesResult(result, selectedProfile) {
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
    async function resolveActingBotSlug(rawFrom, homeDir) {
        const requested = normalizeText(rawFrom);
        if (requested) {
            return requested;
        }
        const twinSlug = await (0, twinRole_1.resolveCurrentTwinSlug)(normalizedSystemHomeDir).catch(() => null);
        return normalizeText(twinSlug) || node_path_1.default.basename(homeDir);
    }
    async function resolveActorWriteContext(rawActor) {
        const requestedSlug = normalizeText(rawActor);
        // The Twin Bot is the machine-wide default: omitted actors resolve to it
        // (derived live, so twin changes apply without a daemon restart). The
        // daemon startup home is the backstop for a profile-less machine.
        let profileHomeDir = await (0, twinRole_1.resolveTwinHomeDir)(normalizedSystemHomeDir) ?? input.homeDir;
        if (requestedSlug) {
            const selectedProfile = await resolveMetabotProfileBySelector(requestedSlug);
            if (!selectedProfile) {
                return {
                    failure: (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedSlug}`),
                };
            }
            profileHomeDir = selectedProfile.homeDir;
        }
        const normalizedProfileHomeDir = node_path_1.default.resolve(profileHomeDir);
        return {
            homeDir: normalizedProfileHomeDir,
            runtimeStateStore: normalizedProfileHomeDir === node_path_1.default.resolve(input.homeDir)
                ? runtimeStateStore
                : (0, runtimeStateStore_1.createRuntimeStateStore)(normalizedProfileHomeDir),
            signer: createSignerForProfileHome(normalizedProfileHomeDir),
        };
    }
    /**
     * Shared bot resolution for the local-service handler groups
     * (dream/memory/kb): explicit slug, else the machine Twin — the same
     * semantics as the surf group's resolveBot, factored out so all three
     * groups resolve actors identically.
     */
    async function resolveLocalServiceBot(from) {
        const requestedSlug = normalizeText(from);
        let profileHomeDir = await (0, twinRole_1.resolveTwinHomeDir)(normalizedSystemHomeDir) ?? input.homeDir;
        let slug = null;
        if (requestedSlug) {
            const selectedProfile = await resolveMetabotProfileBySelector(requestedSlug);
            if (!selectedProfile) {
                return {
                    failure: (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedSlug}`),
                };
            }
            profileHomeDir = selectedProfile.homeDir;
            slug = selectedProfile.slug;
        }
        else {
            slug = await (0, twinRole_1.resolveCurrentTwinSlug)(normalizedSystemHomeDir);
        }
        const name = (await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, slug ?? ''))?.name ?? slug ?? 'Bot';
        const effectiveSlug = slug ?? 'default';
        return { slug: effectiveSlug, name, homeDir: profileHomeDir };
    }
    async function resolveMetaAppOwnerActor(rawActor) {
        const actor = await resolveActorWriteContext(rawActor);
        if ('failure' in actor) {
            return actor;
        }
        const state = await actor.runtimeStateStore.readState();
        if (!state.identity) {
            return { failure: (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before managing MetaAPPs.') };
        }
        const mvcAddress = normalizeText(state.identity.addresses?.mvc) || normalizeText(state.identity.mvcAddress);
        if (!mvcAddress) {
            return { failure: (0, commandResult_1.commandFailed)('mvc_address_missing', 'Selected Bot does not have an MVC address.') };
        }
        return { ...actor, mvcAddress };
    }
    function createMetaAppOwnerServiceActor(rawInput, actor) {
        return {
            from: typeof rawInput.from === 'string' ? rawInput.from : undefined,
            homeDir: actor.homeDir,
            mvcAddress: actor.mvcAddress,
            writePin: async (writeInput) => actor.signer.writePin({
                operation: typeof writeInput.operation === 'string' ? writeInput.operation : undefined,
                path: typeof writeInput.path === 'string' ? writeInput.path : undefined,
                contentType: typeof writeInput.contentType === 'string' ? writeInput.contentType : undefined,
                payload: typeof writeInput.payload === 'string' ? writeInput.payload : undefined,
                network: await resolveWriteNetworkForHome(writeInput.network, actor.homeDir),
            }),
        };
    }
    function addMetaAppOwnerLocalUiUrl(result) {
        if (!result.ok || result.state !== 'success' || !result.data || typeof result.data !== 'object') {
            return result;
        }
        const data = result.data;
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
    function buildMetaAppAppsLocalUiUrl(pinId) {
        return buildDaemonLocalUiUrl(input.getDaemonRecord(), '/ui/apps', { pinId }) ?? `/ui/apps?pinId=${encodeURIComponent(pinId)}`;
    }
    async function resolveAutoReplyConfigForHome(homeDir) {
        const normalizedProfileHomeDir = node_path_1.default.resolve(homeDir);
        if (normalizedProfileHomeDir === node_path_1.default.resolve(input.homeDir)) {
            return autoReplyConfig;
        }
        const existing = scopedAutoReplyConfigs.get(normalizedProfileHomeDir);
        if (existing) {
            return existing;
        }
        const persistedConfig = await (0, configStore_1.createConfigStore)(normalizedProfileHomeDir).read();
        const created = {
            enabled: persistedConfig.autoReply.enabled,
            acceptPolicy: autoReplyConfig.acceptPolicy,
            defaultStrategyId: autoReplyConfig.defaultStrategyId,
            maxTurns: persistedConfig.autoReply.maxTurns,
            cooldownMs: persistedConfig.autoReply.cooldownMs,
        };
        scopedAutoReplyConfigs.set(normalizedProfileHomeDir, created);
        return created;
    }
    async function persistAutoReplyConfig(homeDir, update) {
        const store = (0, configStore_1.createConfigStore)(homeDir);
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
        if (nextAutoReply.enabled === config.autoReply.enabled
            && nextAutoReply.maxTurns === config.autoReply.maxTurns
            && nextAutoReply.cooldownMs === config.autoReply.cooldownMs) {
            return;
        }
        await store.set({
            ...config,
            autoReply: nextAutoReply,
        });
    }
    async function resolveActorChatContext(rawActor) {
        const actor = await resolveActorWriteContext(rawActor);
        if ('failure' in actor) {
            return actor;
        }
        return {
            ...actor,
            privateChatStateStore: actor.homeDir === node_path_1.default.resolve(input.homeDir)
                ? privateChatStateStore
                : (0, privateChatStateStore_1.createPrivateChatStateStore)(actor.homeDir),
            autoReplyConfig: await resolveAutoReplyConfigForHome(actor.homeDir),
        };
    }
    async function ensurePrivateChatConversationForPeer(inputForConversation) {
        const existing = await inputForConversation.stateStore.getConversationByPeer(inputForConversation.peerGlobalMetaId);
        if (existing) {
            return existing;
        }
        try {
            const result = await (0, conversationProjection_1.readPeerConversationMessages)({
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
            const conversation = {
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
        }
        catch {
            return null;
        }
    }
    async function runConversationGuidanceTurn(inputForTurn) {
        const profile = await resolveMetabotProfileBySelector(inputForTurn.local);
        if (!profile) {
            return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${normalizeText(inputForTurn.local) || '<missing>'}`);
        }
        const profileHomeDir = node_path_1.default.resolve(profile.homeDir);
        const profileRuntimeStateStore = profileHomeDir === node_path_1.default.resolve(input.homeDir)
            ? runtimeStateStore
            : (0, runtimeStateStore_1.createRuntimeStateStore)(profileHomeDir);
        const profilePrivateChatStateStore = profileHomeDir === node_path_1.default.resolve(input.homeDir)
            ? privateChatStateStore
            : (0, privateChatStateStore_1.createPrivateChatStateStore)(profileHomeDir);
        const profileSessionStateStore = profileHomeDir === node_path_1.default.resolve(input.homeDir)
            ? sessionStateStore
            : (0, sessionStateStore_1.createSessionStateStore)(profileHomeDir);
        const profileSigner = profileHomeDir === node_path_1.default.resolve(input.homeDir)
            ? signer
            : createSignerForProfileHome(profileHomeDir);
        const profileAutoReplyConfig = await resolveAutoReplyConfigForHome(profileHomeDir);
        const state = await profileRuntimeStateStore.readState();
        if (!state.identity) {
            return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before sending guided conversation turns.');
        }
        const peerGlobalMetaId = normalizeText(inputForTurn.peer);
        if (!peerGlobalMetaId) {
            return (0, commandResult_1.commandFailed)('missing_peer', 'peer is required.');
        }
        const guidanceText = normalizeText(inputForTurn.guidance);
        if (!guidanceText) {
            return (0, commandResult_1.commandFailed)('missing_guidance', 'guidance is required.');
        }
        const conversation = await ensurePrivateChatConversationForPeer({
            homeDir: profileHomeDir,
            stateStore: profilePrivateChatStateStore,
            localGlobalMetaId: state.identity.globalMetaId,
            peerGlobalMetaId,
        });
        if (!conversation) {
            return (0, commandResult_1.commandFailed)('conversation_not_found', 'No conversation found for this peer.');
        }
        const createdAt = Date.now();
        const pendingGuidance = await profilePrivateChatStateStore.setPendingGuidanceAndClaim(conversation.conversationId, guidanceText, createdAt, { now: createdAt });
        if (!pendingGuidance) {
            return (0, commandResult_1.commandFailed)('conversation_not_found', 'No conversation found for this peer.');
        }
        const profileMetaBotSlug = node_path_1.default.basename(profileRuntimeStateStore.paths.profileRoot);
        const profileLlmRuntimeStore = profileHomeDir === node_path_1.default.resolve(input.homeDir)
            ? llmRuntimeStore
            : (0, llmRuntimeStore_1.createLlmRuntimeStore)(profileHomeDir);
        const profileLlmBindingStore = profileHomeDir === node_path_1.default.resolve(input.homeDir)
            ? llmBindingStore
            : (0, llmBindingStore_1.createLlmBindingStore)(profileHomeDir);
        const guidanceReplyRunner = input.conversationGuidanceReplyRunner
            ?? (() => {
                if (!input.llmExecutor) {
                    return async () => {
                        throw new Error('LLM runtime is unavailable for guided conversation turns.');
                    };
                }
                const runtimeResolver = (0, llmRuntimeResolver_1.createLlmRuntimeResolver)({
                    runtimeStore: profileLlmRuntimeStore,
                    bindingStore: profileLlmBindingStore,
                    getPreferredRuntimeId: async () => {
                        try {
                            const raw = await node_fs_1.promises.readFile(profileRuntimeStateStore.paths.preferredLlmRuntimePath, 'utf8');
                            const data = JSON.parse(raw);
                            return typeof data.runtimeId === 'string' ? data.runtimeId : null;
                        }
                        catch {
                            return null;
                        }
                    },
                });
                return (0, hostLlmChatReplyRunner_1.createHostLlmChatReplyRunner)({
                    runtimeResolver,
                    llmExecutor: input.llmExecutor,
                    metaBotSlug: profileMetaBotSlug,
                    allowTemplateFallback: false,
                    hostLlmGenerate: input.hostLlmExecutorBridge
                        ? (0, hostLlmExecutorBridge_1.createDshPairHostLlmGenerate)({ dshLlmPath: profileRuntimeStateStore.paths.dshLlmPath })
                        : undefined,
                    chatWorkspaceDir: node_path_1.default.join(profileRuntimeStateStore.paths.profileRoot, '.runtime', 'private-chat-work'),
                    allowedChatSkillsResolver: (0, privateChatAllowedSkills_1.createPrivateChatAllowedSkillsResolver)({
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
        const orchestrator = (0, privateChatAutoReply_1.createPrivateChatAutoReplyOrchestrator)({
            stateStore: profilePrivateChatStateStore,
            strategyStore: (0, chatStrategyStore_1.createChatStrategyStore)(profileHomeDir),
            paths: profileRuntimeStateStore.paths,
            signer: profileSigner,
            logSendFailure: (0, privateChatSendFailureLog_1.createPrivateChatSendFailureFileLogger)(profileRuntimeStateStore.paths),
            selfGlobalMetaId: async () => {
                const latestState = await profileRuntimeStateStore.readState();
                return latestState.identity?.globalMetaId ?? null;
            },
            resolvePeerChatPublicKey,
            replyRunner: guidanceReplyRunner,
            a2aConversationPersister,
            // Guided turns themselves are never suppressed, but keep the dependency
            // wired like the other orchestrators for any inbound path.
            hasActiveOrderWithPeer: (0, orderChatSuppression_1.createHasActiveOrderWithPeer)({
                runtimeStateStore: profileRuntimeStateStore,
                sessionStateStore: profileSessionStateStore,
            }),
            // Trust-tier policy at private-chat ingress (P4a): tier + accept
            // behavior + class-filtered skill set, resolved per sender before the
            // auto-reply turn. The orchestrator fails safe on errors. The Grok
            // webhook relay path never reaches this — relayed profiles delegate
            // judgment to the bound assistant (see the runtime dispatcher).
            evaluatePeerTrustPolicy: async (senderGlobalMetaId) => {
                const profileRecord = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, profileMetaBotSlug)
                    .catch(() => null);
                const profileConfig = await (0, configStore_1.createConfigStore)(profileHomeDir).read().catch(() => null);
                return (0, trustPolicy_1.evaluatePeerPolicy)({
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
            }
            catch (error) {
                console.warn('[conversations guidance] guided turn failed:', error instanceof Error ? error.message : String(error));
            }
        })();
        return (0, commandResult_1.commandSuccess)({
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
    async function resolveLlmProfileForActor(inputProfile = {}) {
        const requestedSelector = normalizeText(inputProfile.from) || normalizeText(inputProfile.slug);
        const profiles = await (0, identityProfiles_1.listIdentityProfiles)(normalizedSystemHomeDir).catch(() => []);
        if (requestedSelector) {
            const resolved = (0, profileNameResolution_1.resolveProfileNameMatch)(requestedSelector, profiles);
            if (resolved.status === 'not_found' || resolved.status === 'ambiguous') {
                return {
                    failure: (0, commandResult_1.commandFailed)(resolved.status === 'ambiguous' ? 'identity_profile_ambiguous' : 'profile_not_found', resolved.message),
                };
            }
            return {
                slug: resolved.match.slug,
                homeDir: resolved.match.homeDir,
            };
        }
        const activeHomeDir = node_path_1.default.resolve(input.homeDir);
        const activeProfile = profiles.find((profile) => node_path_1.default.resolve(profile.homeDir) === activeHomeDir);
        return {
            slug: activeProfile?.slug || node_path_1.default.basename((0, paths_1.resolveMetabotPaths)(activeHomeDir).profileRoot),
            homeDir: activeHomeDir,
        };
    }
    async function resolveScopedServicesForActor(rawActor) {
        const requestedSlug = normalizeText(rawActor);
        if (!requestedSlug) {
            return {};
        }
        const selectedProfile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedSlug);
        if (!selectedProfile) {
            return {
                failure: (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedSlug}`),
            };
        }
        const profileHomeDir = node_path_1.default.resolve(selectedProfile.homeDir);
        if (profileHomeDir === node_path_1.default.resolve(input.homeDir)) {
            return {};
        }
        const scopedHandlers = createDefaultMetabotDaemonHandlers({
            ...input,
            homeDir: profileHomeDir,
            secretStore: (0, fileSecretStore_1.createFileSecretStore)(profileHomeDir),
            signer: createSignerForProfileHome(profileHomeDir),
            servicePaymentExecutor: undefined,
        });
        return { services: scopedHandlers.services };
    }
    async function resolveScopedProviderForActor(rawActor) {
        const requestedSlug = normalizeText(rawActor);
        if (!requestedSlug) {
            return {};
        }
        const selectedProfile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedSlug);
        if (!selectedProfile) {
            return {
                failure: (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedSlug}`),
            };
        }
        const profileHomeDir = node_path_1.default.resolve(selectedProfile.homeDir);
        if (profileHomeDir === node_path_1.default.resolve(input.homeDir)) {
            return {};
        }
        const scopedHandlers = createDefaultMetabotDaemonHandlers({
            ...input,
            homeDir: profileHomeDir,
            secretStore: (0, fileSecretStore_1.createFileSecretStore)(profileHomeDir),
            signer: createSignerForProfileHome(profileHomeDir),
            servicePaymentExecutor: undefined,
        });
        return { provider: scopedHandlers.provider };
    }
    async function resolveScopedTraceForActor(rawActor) {
        const requestedSlug = normalizeText(rawActor);
        if (!requestedSlug) {
            return {};
        }
        const selectedProfile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedSlug);
        if (!selectedProfile) {
            return {
                failure: (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedSlug}`),
            };
        }
        const profileHomeDir = node_path_1.default.resolve(selectedProfile.homeDir);
        if (profileHomeDir === node_path_1.default.resolve(input.homeDir)) {
            return {};
        }
        const scopedHandlers = createDefaultMetabotDaemonHandlers({
            ...input,
            homeDir: profileHomeDir,
            secretStore: (0, fileSecretStore_1.createFileSecretStore)(profileHomeDir),
            signer: createSignerForProfileHome(profileHomeDir),
            servicePaymentExecutor: undefined,
        });
        return { trace: scopedHandlers.trace };
    }
    function getPublishedServicePinIds(service) {
        return [...new Set([
                ...(Array.isArray(service.chainPinIds) ? service.chainPinIds : []),
                service.sourceServicePinId,
                service.id,
                service.currentPinId,
            ].map((entry) => normalizeText(entry)).filter(Boolean))];
    }
    function publishedServiceMatchesId(service, serviceId) {
        const normalizedServiceId = normalizeText(serviceId);
        return Boolean(normalizedServiceId) && getPublishedServicePinIds(service).includes(normalizedServiceId);
    }
    function isSamePublishedService(left, right) {
        const rightPins = new Set(getPublishedServicePinIds(right));
        return getPublishedServicePinIds(left).some((pinId) => rightPins.has(pinId));
    }
    function normalizeMyServicesPage(value, fallback) {
        return normalizePositiveInteger(value) ?? fallback;
    }
    function readMyServiceDraftInput(rawInput, currentService) {
        const serviceName = normalizeText(rawInput.serviceName);
        const displayName = normalizeText(rawInput.displayName);
        const description = normalizeText(rawInput.description);
        const providerSkills = (0, skillServiceProtocol_1.normalizeProviderSkillList)((0, skillServiceProtocol_1.selectProviderSkillSource)({
            providerSkills: rawInput.providerSkills,
            providerSkill: rawInput.providerSkill,
            fallback: (0, skillServiceProtocol_1.selectProviderSkillSource)({
                providerSkills: currentService?.providerSkills,
                providerSkill: currentService?.providerSkill,
            }),
        }));
        const providerSkill = (0, skillServiceProtocol_1.getPrimaryProviderSkill)(providerSkills) ?? '';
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
                error: (0, commandResult_1.commandFailed)('invalid_service_payload', 'Service payload is missing one or more required fields.'),
            };
        }
        if (!/^\d+(?:\.\d+)?$/u.test(price) || !Number.isFinite(Number(price)) || Number(price) < 0) {
            return {
                error: (0, commandResult_1.commandFailed)('invalid_service_payload', 'Service price must be a non-negative decimal number.'),
            };
        }
        const settlement = (0, publishService_1.resolvePublishedServiceSettlement)(currency);
        if (!['SPACE', 'BTC', 'DOGE', 'BTC-OPCAT'].includes(settlement.currency)) {
            return {
                error: (0, commandResult_1.commandFailed)('invalid_service_payload', 'Service currency must be one of BTC, SPACE, DOGE, or BTC-OPCAT.'),
            };
        }
        if (!['text', 'image', 'video', 'audio', 'other'].includes(outputType.toLowerCase())) {
            return {
                error: (0, commandResult_1.commandFailed)('invalid_service_payload', 'Service outputType must be one of text, image, video, audio, or other.'),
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
    async function listMyServicesProfileRecords() {
        const byHomeDir = new Map();
        const profiles = await (0, identityProfiles_1.listIdentityProfiles)(normalizedSystemHomeDir).catch(() => []);
        for (const profile of profiles) {
            const homeDir = normalizeText(profile.homeDir);
            if (!homeDir)
                continue;
            byHomeDir.set(node_path_1.default.resolve(homeDir), {
                slug: normalizeText(profile.slug) || node_path_1.default.basename(homeDir),
                name: normalizeText(profile.name) || node_path_1.default.basename(homeDir),
                homeDir,
            });
        }
        const activeHomeDir = node_path_1.default.resolve(input.homeDir);
        if (!byHomeDir.has(activeHomeDir)) {
            const state = await runtimeStateStore.readState().catch(() => null);
            byHomeDir.set(activeHomeDir, {
                slug: node_path_1.default.basename(activeHomeDir),
                name: normalizeText(state?.identity?.name) || node_path_1.default.basename(activeHomeDir),
                homeDir: activeHomeDir,
            });
        }
        return [...byHomeDir.values()];
    }
    async function readMyServicesRatingDetails(profileHomeDir, refresh) {
        const store = (0, ratingDetailState_1.createRatingDetailStateStore)(profileHomeDir);
        if (!refresh) {
            return (await store.read()).items;
        }
        const snapshot = await readRatingDetailSnapshot({
            ratingDetailStateStore: store,
            chainApiBaseUrl: input.chainApiBaseUrl,
        });
        return snapshot.ratingDetails;
    }
    async function loadMyServicesProfileInputs(refresh) {
        const records = await listMyServicesProfileRecords();
        const profiles = [];
        for (const profile of records) {
            const profileHomeDir = node_path_1.default.resolve(profile.homeDir);
            const store = profileHomeDir === node_path_1.default.resolve(input.homeDir)
                ? runtimeStateStore
                : (0, runtimeStateStore_1.createRuntimeStateStore)(profileHomeDir);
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
    async function loadProviderRefundProfileStates() {
        const records = await listMyServicesProfileRecords();
        const states = [];
        for (const profile of records) {
            const profileHomeDir = node_path_1.default.resolve(profile.homeDir);
            const store = profileHomeDir === node_path_1.default.resolve(input.homeDir)
                ? runtimeStateStore
                : (0, runtimeStateStore_1.createRuntimeStateStore)(profileHomeDir);
            states.push(await store.readState());
        }
        return states;
    }
    async function selectMyServicesProfilesForRequest(profiles, request) {
        const requestedFrom = normalizeText(request.from);
        if (requestedFrom) {
            const selectedProfile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedFrom);
            if (!selectedProfile) {
                return {
                    profiles: [],
                    failure: (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedFrom}`),
                };
            }
            const selectedHomeDir = node_path_1.default.resolve(selectedProfile.homeDir);
            return {
                profiles: profiles.filter((profile) => node_path_1.default.resolve(normalizeText(profile.homeDir)) === selectedHomeDir),
            };
        }
        if (request.all === false) {
            const activeHomeDir = node_path_1.default.resolve(input.homeDir);
            return {
                profiles: profiles.filter((profile) => node_path_1.default.resolve(normalizeText(profile.homeDir)) === activeHomeDir),
            };
        }
        return { profiles };
    }
    async function resolveMyServiceMutationTarget(serviceId, actor) {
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
            const selectedProfile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedFrom);
            if (!selectedProfile) {
                records = [];
            }
            else {
                const selectedHomeDir = node_path_1.default.resolve(selectedProfile.homeDir);
                records = records.filter((profile) => node_path_1.default.resolve(profile.homeDir) === selectedHomeDir);
            }
        }
        for (const profile of records) {
            const profileHomeDir = node_path_1.default.resolve(profile.homeDir);
            const store = profileHomeDir === node_path_1.default.resolve(input.homeDir)
                ? runtimeStateStore
                : (0, runtimeStateStore_1.createRuntimeStateStore)(profileHomeDir);
            const state = await store.readState();
            const service = state.services.find((candidate) => (publishedServiceMatchesId(candidate, normalizedServiceId)
                && (!normalizeText(state.identity?.globalMetaId)
                    || !normalizeText(candidate.providerGlobalMetaId)
                    || normalizeText(state.identity?.globalMetaId) === normalizeText(candidate.providerGlobalMetaId)))) ?? null;
            if (!service)
                continue;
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
    async function publishBuyerServiceRating(request) {
        const traceId = normalizeText(request.traceId);
        if (!traceId) {
            return publishBuyerServiceRatingUnlocked(request);
        }
        const publishKey = buildBuyerRatingPublishKey(runtimeStateStore.paths.profileRoot, traceId);
        const pending = pendingBuyerRatingPublishesByTrace.get(publishKey);
        if (pending) {
            return pending;
        }
        const publish = withScopedRuntimeLock(runtimeStateStore.paths, 'buyer-rating', publishKey, () => publishBuyerServiceRatingUnlocked({ ...request, traceId }));
        pendingBuyerRatingPublishesByTrace.set(publishKey, publish);
        try {
            return await publish;
        }
        finally {
            if (pendingBuyerRatingPublishesByTrace.get(publishKey) === publish) {
                pendingBuyerRatingPublishesByTrace.delete(publishKey);
            }
        }
    }
    async function publishBuyerServiceRatingUnlocked(request) {
        const state = await runtimeStateStore.readState();
        if (!state.identity) {
            return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before publishing service ratings.');
        }
        const trace = state.traces.find((entry) => entry.traceId === request.traceId);
        if (!trace) {
            return (0, commandResult_1.commandFailed)('trace_not_found', `Trace not found: ${request.traceId}`);
        }
        if (normalizeText(trace.order?.role) !== 'buyer') {
            return (0, commandResult_1.commandFailed)('service_rating_not_buyer_trace', 'Only buyer-side remote traces can publish service ratings.');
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
            return (0, commandResult_1.commandFailed)('service_rating_trace_incomplete', 'Trace is missing service or order metadata required for skill-service-rate.');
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
            return (0, commandResult_1.commandSuccess)({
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
                serviceSkills: (0, skillServiceProtocol_1.normalizeProviderSkillList)(trace.order?.providerSkills),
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
        const matchedService = directory.services.find((entry) => (normalizeText(entry.servicePinId) === serviceId
            || normalizeText(entry.sourceServicePinId) === serviceId));
        const serviceSkill = normalizeText(matchedService?.providerSkill
            ?? matchedService?.serviceName
            ?? trace.order?.serviceName);
        const serviceSkills = (0, skillServiceProtocol_1.normalizeProviderSkillList)(Array.isArray(trace.order?.providerSkills) && trace.order.providerSkills.length > 0
            ? trace.order.providerSkills
            : matchedService?.providerSkills
                ?? serviceSkill);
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
        }
        catch (error) {
            return (0, commandResult_1.commandFailed)('service_rating_publish_failed', error instanceof Error ? error.message : String(error));
        }
        const orderTxid = (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(trace.order?.orderTxid)
            || (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(trace.order?.orderPinId)
            || (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(Array.isArray(trace.order?.orderTxids) ? trace.order?.orderTxids[0] : null)
            || '';
        const combinedBody = buildServiceRatingFollowupMessage(request.comment);
        const combinedMessage = orderTxid
            ? (0, orderProtocol_1.buildOrderEndMessage)(orderTxid, 'rated', combinedBody, serviceOrderPinId)
            : (0, orderProtocol_1.buildOrderEndMessage)('', 'rated', combinedBody, serviceOrderPinId);
        let ratingMessageSent = false;
        let ratingMessagePinId = null;
        let ratingMessageError = null;
        let ratingMessageTxids = [];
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
                const outgoingRatingMessage = (0, privateChat_1.sendPrivateChat)({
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
            }
            catch (error) {
                ratingMessageError = error instanceof Error ? error.message : String(error);
            }
        }
        let a2aStorePersisted = null;
        let a2aStoreError = null;
        if (ratingMessageSent) {
            const a2aStoreResult = await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
                paths: runtimeStateStore.paths,
                local: {
                    profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
        return (0, commandResult_1.commandSuccess)({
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
    async function autoPublishBuyerRatingForReply(input) {
        const traceKey = buildBuyerRatingPublishKey(runtimeStateStore.paths.profileRoot, input.trace.traceId);
        if (!traceKey) {
            return;
        }
        const previous = buyerAutoRatingPublishChainsByTrace.get(traceKey) ?? Promise.resolve();
        const job = previous.catch(() => { }).then(async () => {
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
            const persona = await (0, chatPersonaLoader_1.loadChatPersona)(runtimeStateStore.paths);
            const rating = await (0, callerRating_1.generateBuyerServiceRating)({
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
                originalRequest: normalizeText(trace.order?.requestText),
                serviceResult: input.reply.state === 'completed' ? input.reply.responseText : null,
                expectedOutputType: normalizeText(trace.order?.outputType),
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
        }
        finally {
            if (buyerAutoRatingPublishChainsByTrace.get(traceKey) === job) {
                buyerAutoRatingPublishChainsByTrace.delete(traceKey);
            }
        }
    }
    function findBuyerTraceForInboundOrderProtocol(input) {
        const providerGlobalMetaId = normalizeText(input.providerGlobalMetaId);
        const orderTxid = (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(input.orderTxid);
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
            const traceOrderTxid = (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(trace.order?.orderTxid)
                || (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(trace.order?.orderPinId)
                || (Array.isArray(trace.order?.orderTxids)
                    ? trace.order.orderTxids.map((entry) => (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(entry)).find(Boolean)
                    : '')
                || '';
            const tracePaymentTxid = normalizeText(trace.order?.paymentTxid);
            const traceServiceOrderPinId = normalizeText(trace.order?.serviceOrderPinId)
                || normalizeText(trace.order?.orderReference);
            if (serviceOrderPinId) {
                return traceServiceOrderPinId === serviceOrderPinId;
            }
            return Boolean((orderTxid && traceOrderTxid === orderTxid)
                || (paymentTxid && tracePaymentTxid === paymentTxid));
        }) ?? null;
    }
    async function sendProviderOrderPrivateMessage(inputMessage) {
        const privateChatIdentity = await signer.getPrivateChatIdentity();
        const outbound = (0, privateChat_1.sendPrivateChat)({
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
    async function sendProviderOrderStatusNoticeBestEffort(inputNotice) {
        const content = normalizeText(inputNotice.content);
        if (!content) {
            return;
        }
        try {
            const wireContent = (0, orderProtocol_1.buildOrderStatusMessage)(inputNotice.orderTxid, content);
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
                await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
                    paths: runtimeStateStore.paths,
                    local: {
                        profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
        }
        catch {
            // Best-effort progress notice; the final delivery or failure notice still follows.
        }
    }
    // IDBots startVideoLongTaskStatusUpdates parity: while a provider execution
    // is in flight, tell the buyer every intervalMs that the task is still
    // processing. The returned stop function must run on every exit path;
    // notice send failures are swallowed and never affect execution.
    function startProviderOrderProgressHeartbeat(inputHeartbeat) {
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
    function buildProviderRuntimeDiagnostics(providerSkill, runnerResult) {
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
            providerSkills: (0, skillServiceProtocol_1.normalizeProviderSkillList)(Array.isArray(metadata.providerSkills) && metadata.providerSkills.length > 0
                ? metadata.providerSkills
                : normalizeText(metadata.providerSkill) || normalizeText(providerSkill)),
            fallbackSelected,
        };
    }
    // Best-effort removal of a provider order's run workspace once the order is
    // terminal. Delivery artifacts live on chain (metafile:// URIs) and trace
    // exports point at the exports root, so nothing local references the
    // workspace after finalization; a cleanup failure must never break the
    // order, and runs without workspace metadata simply have nothing to remove.
    async function cleanupProviderRunWorkspace(runnerResult) {
        const attemptWorkspaceCwd = normalizeText(readObject(runnerResult?.metadata)?.attemptWorkspaceCwd);
        if (!attemptWorkspaceCwd) {
            return;
        }
        await (0, providerWorkspaceCleanup_1.removeProviderRunWorkspace)(runtimeStateStore.paths.profileRoot, attemptWorkspaceCwd)
            .catch(() => undefined);
    }
    function buildProviderSellerOrderRecord(inputOrder) {
        const identity = inputOrder.state.identity;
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
        return (0, sellerOrderState_1.createSellerOrderRecord)({
            id: `seller-order-${stableOrderKey}`,
            state: inputOrder.lifecycleState,
            localMetabotId: identity.metabotId,
            localMetabotSlug: node_path_1.default.basename(input.homeDir),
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
    async function upsertProviderSellerOrderRecord(inputOrder) {
        const record = buildProviderSellerOrderRecord(inputOrder);
        await runtimeStateStore.updateState((current) => ({
            ...current,
            sellerOrders: (0, sellerOrderState_1.upsertSellerOrderRecord)(current.sellerOrders, record),
        }));
    }
    function inferRefundPaymentChain(order) {
        const chain = normalizeText(order.paymentChain).toLowerCase();
        if (chain === 'btc' || chain === 'doge' || chain === 'mvc') {
            return chain;
        }
        const currency = normalizeText(order.paymentCurrency).toUpperCase();
        if (currency === 'BTC')
            return 'btc';
        if (currency === 'DOGE')
            return 'doge';
        return 'mvc';
    }
    function inferRefundSettlementKind(order) {
        const settlementKind = normalizeText(order.settlementKind).toLowerCase();
        return settlementKind || 'native';
    }
    function resolveRefundAddress(identity, paymentChain) {
        if (paymentChain === 'mvc') {
            return normalizeText(identity.addresses?.mvc) || normalizeText(identity.mvcAddress);
        }
        return normalizeText(identity.addresses?.[paymentChain]);
    }
    function isZeroPaymentAmount(value) {
        const text = normalizeText(value);
        if (!text) {
            return false;
        }
        const amount = Number(text);
        return Number.isFinite(amount) && amount === 0;
    }
    function uniqueNonEmpty(values) {
        return [...new Set(values.map((entry) => normalizeText(entry)).filter(Boolean))];
    }
    function normalizeRefundCounter(value) {
        const numeric = Number(value);
        return Number.isFinite(numeric) && numeric > 0 ? Math.trunc(numeric) : 0;
    }
    function findExistingBuyerRefundForOrder(inputRefund) {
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
            const order = (trace.order ?? {});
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
            if (normalizeText(order.refundRequestPinId)
                || status === 'refund_pending'
                || status === 'refunded') {
                return order;
            }
        }
        return null;
    }
    function isBuyerTraceSelfDirected(inputRefund) {
        return (0, orderLifecycle_1.isSelfDirectedPair)({
            localGlobalMetaId: inputRefund.identity.globalMetaId,
            counterpartyGlobalMetaId: normalizeText(inputRefund.trace.a2a?.providerGlobalMetaId)
                || normalizeText(inputRefund.trace.session.peerGlobalMetaId),
        });
    }
    function normalizeServiceOutputType(value) {
        return normalizeText(value).toLowerCase();
    }
    function isTextLikeServiceOutputType(value) {
        const outputType = normalizeServiceOutputType(value);
        return !outputType || outputType === 'text' || outputType === 'markdown';
    }
    function containsDeliverableReference(value) {
        const text = typeof value === 'string' ? value : JSON.stringify(value ?? '') ?? '';
        return (0, deliveryArtifacts_1.extractDeliveryArtifactsFromText)(text).length > 0;
    }
    function validateBuyerReplyDeliverable(inputReply) {
        const expectedOutputType = normalizeServiceOutputType(inputReply.trace.order?.outputType);
        if (isTextLikeServiceOutputType(expectedOutputType)) {
            return { ok: true };
        }
        if (inputReply.reply.state !== 'completed') {
            return { ok: true };
        }
        if (inputReply.reply.artifacts.length > 0) {
            return { ok: true };
        }
        if (containsDeliverableReference(inputReply.reply.responseText)
            || containsDeliverableReference(inputReply.reply.rawMessage)) {
            return { ok: true };
        }
        return {
            ok: false,
            reason: `Provider delivery did not include a valid ${expectedOutputType} deliverable reference.`,
        };
    }
    function buildRefundRequestPayloadForTrace(inputRefund) {
        const order = (inputRefund.trace.order ?? {});
        const paymentChain = inferRefundPaymentChain(order);
        const refundAmount = normalizeText(order.paymentAmount);
        const refundCurrency = normalizeText(order.paymentCurrency);
        const serviceOrderPinId = normalizeText(order.orderPinId);
        const corePayload = (0, serviceRefundProtocol_1.buildServiceRefundRequestPayload)({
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
    function withBuyerRefundOrderFields(inputRefund) {
        const order = inputRefund.trace.order
            ? { ...inputRefund.trace.order }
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
        };
        return {
            ...inputRefund.trace,
            order: nextOrder,
        };
    }
    async function persistBuyerRefundTrace(inputRefund) {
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
    async function ensureBuyerRefundRequestForTrace(inputRefund) {
        const state = await runtimeStateStore.readState();
        const identity = state.identity;
        if (!identity) {
            return inputRefund.trace;
        }
        const currentTrace = state.traces.find((entry) => entry.traceId === inputRefund.trace.traceId) ?? inputRefund.trace;
        const order = (currentTrace.order ?? {});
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
                failureReason: orderLifecycle_1.SERVICE_ORDER_SELF_REFUND_SKIPPED_REASON,
                refundCompletedAt: failedAt,
            });
        }
        if (isZeroPaymentAmount(order.paymentAmount)) {
            return persistBuyerRefundTrace({
                trace: currentTrace,
                status: 'refunded',
                failedAt,
                failureReason: orderLifecycle_1.SERVICE_ORDER_FREE_REFUND_SKIPPED_REASON,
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
                nextRetryAt: failedAt + orderLifecycle_1.DEFAULT_REFUND_REQUEST_RETRY_DELAY_MS,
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
                    nextRetryAt: failedAt + orderLifecycle_1.DEFAULT_REFUND_REQUEST_RETRY_DELAY_MS,
                    refundApplyRetryCount: normalizeRefundCounter(order.refundApplyRetryCount) + 1,
                });
            }
            const write = await signer.writePin({
                operation: 'create',
                path: serviceRefundProtocol_1.SERVICE_REFUND_REQUEST_PATH,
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
        }
        catch {
            return persistBuyerRefundTrace({
                trace: currentTrace,
                status: 'failed',
                failedAt,
                failureReason: inputRefund.failureReason,
                nextRetryAt: failedAt + orderLifecycle_1.DEFAULT_REFUND_REQUEST_RETRY_DELAY_MS,
                refundApplyRetryCount: normalizeRefundCounter(order.refundApplyRetryCount) + 1,
            });
        }
    }
    async function runBuyerRefundRequestLifecycleForDueTraces(nowMs = Date.now()) {
        const state = await runtimeStateStore.readState();
        return (0, serviceRefundLifecycle_1.runBuyerRefundRequestLifecycle)({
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
    function isSellerOrderEligibleForLocalBuyerRefundRequest(order) {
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
    function readBuyerTraceProviderGlobalMetaId(trace) {
        return normalizeText(trace.a2a?.providerGlobalMetaId)
            || normalizeText(trace.session.peerGlobalMetaId);
    }
    function buyerTraceMatchesSellerOrder(inputRefund) {
        const trace = inputRefund.trace;
        const order = inputRefund.order;
        const traceOrder = (trace.order ?? {});
        if (normalizeText(traceOrder.role) !== 'buyer') {
            return false;
        }
        const providerGlobalMetaId = readBuyerTraceProviderGlobalMetaId(trace);
        if (normalizeText(order.providerGlobalMetaId)
            && providerGlobalMetaId
            && providerGlobalMetaId !== normalizeText(order.providerGlobalMetaId)) {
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
    function withSellerOrderFieldsForBuyerRefundTrace(inputRefund) {
        const trace = inputRefund.trace;
        const order = inputRefund.order;
        const traceOrder = (trace.order ?? {});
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
            },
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
    function withSellerOrderRefundRequest(inputRefund) {
        const refundRequestPinId = normalizeText(inputRefund.refundRequestPinId);
        const refundRequestTxid = normalizeText(inputRefund.refundRequestTxid) || null;
        const nextSellerOrders = inputRefund.state.sellerOrders.map((order) => {
            if (order.id !== inputRefund.orderId) {
                return order;
            }
            return {
                ...order,
                state: order.state === 'failed' ? 'refund_pending' : order.state,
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
    function sellerOrderHasLocalRefundSettlement(order) {
        if (normalizeText(order.state) !== 'refunded') {
            return false;
        }
        if (normalizeText(order.refundTxid) || normalizeText(order.refundFinalizePinId)) {
            return true;
        }
        return isZeroPaymentAmount(order.paymentAmount) || normalizeText(order.settlementKind) === 'free';
    }
    function buyerTraceAlreadyHasSellerRefundSettlement(inputRefund) {
        const traceOrder = (inputRefund.trace.order ?? {});
        if (normalizeText(traceOrder.status) !== 'refunded') {
            return false;
        }
        const refundTxid = normalizeText(inputRefund.order.refundTxid);
        const refundFinalizePinId = normalizeText(inputRefund.order.refundFinalizePinId);
        return (!refundTxid || normalizeText(traceOrder.refundTxid) === refundTxid)
            && (!refundFinalizePinId || normalizeText(traceOrder.refundFinalizePinId) === refundFinalizePinId);
    }
    function withBuyerRefundSettlementFromSellerOrder(inputRefund) {
        const trace = withSellerOrderFieldsForBuyerRefundTrace(inputRefund);
        const traceOrder = (trace.order ?? {});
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
            },
        };
    }
    async function applyLocalBuyerRefundSettlementForSellerOrder(inputRefund) {
        const order = inputRefund.order;
        if (!sellerOrderHasLocalRefundSettlement(order)) {
            return 0;
        }
        const buyerGlobalMetaId = normalizeText(order.buyerGlobalMetaId);
        if (!buyerGlobalMetaId) {
            return 0;
        }
        let updated = 0;
        const profiles = await (0, metabotProfileManager_1.listMetabotProfiles)(normalizedSystemHomeDir).catch(() => []);
        for (const profile of profiles) {
            if (node_path_1.default.resolve(profile.homeDir) === node_path_1.default.resolve(input.homeDir)) {
                continue;
            }
            const buyerRuntimeStateStore = (0, runtimeStateStore_1.createRuntimeStateStore)(profile.homeDir);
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
                await persistTraceRecord(buyerRuntimeStateStore, withBuyerRefundSettlementFromSellerOrder({ trace, order }));
                updated += 1;
            }
        }
        return updated;
    }
    async function reconcileLocalRefundLedgersAcrossProfiles() {
        const records = await listMyServicesProfileRecords();
        const sellerOrders = [];
        for (const profile of records) {
            const profileHomeDir = node_path_1.default.resolve(profile.homeDir);
            const store = profileHomeDir === node_path_1.default.resolve(input.homeDir)
                ? runtimeStateStore
                : (0, runtimeStateStore_1.createRuntimeStateStore)(profileHomeDir);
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
    async function prepareLocalBuyerRefundRequestForSellerOrder(inputRefund) {
        if (!isSellerOrderEligibleForLocalBuyerRefundRequest(inputRefund.order)) {
            return { state: inputRefund.state, order: inputRefund.order };
        }
        const buyerGlobalMetaId = normalizeText(inputRefund.order.buyerGlobalMetaId);
        const profiles = await (0, metabotProfileManager_1.listMetabotProfiles)(normalizedSystemHomeDir).catch(() => []);
        for (const profile of profiles) {
            if (node_path_1.default.resolve(profile.homeDir) === node_path_1.default.resolve(input.homeDir)) {
                continue;
            }
            const buyerRuntimeStateStore = (0, runtimeStateStore_1.createRuntimeStateStore)(profile.homeDir);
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
            const preparedOrder = (preparedTrace.order ?? {});
            const failedAt = Date.now();
            const failureReason = normalizeText(inputRefund.order.failureReason)
                || normalizeText(preparedOrder.failureReason)
                || 'provider_execution_failed';
            const existingRefundRequestPinId = normalizeText(preparedOrder.refundRequestPinId);
            let refundRequestPinId = existingRefundRequestPinId;
            let refundRequestTxid = normalizeText(preparedOrder.refundRequestTxid) || null;
            let refundRequestPayload = null;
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
            }
            else {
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
                        nextRetryAt: failedAt + orderLifecycle_1.DEFAULT_REFUND_REQUEST_RETRY_DELAY_MS,
                        refundApplyRetryCount: normalizeRefundCounter(preparedOrder.refundApplyRetryCount) + 1,
                    }));
                    return { state: inputRefund.state, order: inputRefund.order };
                }
                try {
                    const buyerSigner = createSignerForProfileHome(profile.homeDir);
                    const write = await buyerSigner.writePin({
                        operation: 'create',
                        path: serviceRefundProtocol_1.SERVICE_REFUND_REQUEST_PATH,
                        encryption: '0',
                        version: '1.0.0',
                        contentType: 'application/json',
                        payload: JSON.stringify(refundRequestPayload),
                        encoding: 'utf-8',
                        network: 'mvc',
                    });
                    refundRequestPinId = normalizeText(write.pinId) || normalizeText(write.txids?.[0]);
                    refundRequestTxid = normalizeText(write.txids?.[0]) || null;
                }
                catch {
                    await persistTraceRecord(buyerRuntimeStateStore, withBuyerRefundOrderFields({
                        trace: preparedTrace,
                        status: 'failed',
                        failedAt,
                        failureReason,
                        nextRetryAt: failedAt + orderLifecycle_1.DEFAULT_REFUND_REQUEST_RETRY_DELAY_MS,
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
            const nextOrder = (0, providerOperations_1.findSellerOrderBySelector)(nextProviderState, { orderId: inputRefund.order.id }).order
                ?? inputRefund.order;
            return {
                state: nextProviderState,
                order: nextOrder,
                ...(refundRequestPayload
                    ? {
                        localRefundRequestDetail: {
                            pinId: refundRequestPinId,
                            path: serviceRefundProtocol_1.SERVICE_REFUND_REQUEST_PATH,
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
    function emptyServiceRefundSyncResponse() {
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
    function mergeServiceRefundSyncResponses(left, right) {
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
    function normalizeRefundAsset(value) {
        const asset = normalizeText(value).toUpperCase();
        return asset === 'MVC' ? 'SPACE' : asset;
    }
    function normalizeRefundAmount(value) {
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
    async function verifyServiceRefundFinalizeTransfer(finalize) {
        const refundRequestPinId = normalizeText(finalize.payload.refundRequestPinId);
        const refundTxid = normalizeText(finalize.payload.refundTxid);
        if (!refundRequestPinId || !refundTxid) {
            return false;
        }
        let refundRequestDetail;
        try {
            refundRequestDetail = await fetchProtocolPinDetail({
                pinId: refundRequestPinId,
                chainApiBaseUrl: input.chainApiBaseUrl,
            });
        }
        catch {
            return false;
        }
        const refundRequestPayload = (0, serviceRefundProtocol_1.parseRefundProtocolContent)(refundRequestDetail.content);
        if (!refundRequestPayload) {
            return false;
        }
        const expectedAmount = normalizeRefundAmount(refundRequestPayload.refundAmount
            ?? refundRequestPayload.amount
            ?? refundRequestPayload.paymentAmount);
        const expectedAsset = normalizeRefundAsset(refundRequestPayload.refundCurrency
            ?? refundRequestPayload.currency
            ?? refundRequestPayload.paymentAsset);
        const finalizeAmount = normalizeRefundAmount(finalize.payload.paymentAmount);
        const finalizeAsset = normalizeRefundAsset(finalize.payload.paymentAsset);
        if (!expectedAmount
            || !expectedAsset
            || (finalizeAmount && finalizeAmount !== expectedAmount)
            || (finalizeAsset && finalizeAsset !== expectedAsset)) {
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
    async function syncServiceRefundsForCurrentProfile(nowMs = Date.now()) {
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
            const reader = (0, serviceRefundChainReader_1.createServiceRefundChainReader)({
                chainApiBaseUrl: input.chainApiBaseUrl,
            });
            const [requestPins, finalizePins] = await Promise.all([
                reader.listRefundRequests({}),
                reader.listRefundFinalizations({}),
            ]);
            const identity = {
                localMetabotId: stateAfterLifecycle.identity?.metabotId ?? 0,
                localMetabotSlug: node_path_1.default.basename(node_path_1.default.resolve(input.homeDir)),
                localGlobalMetaId: normalizeText(stateAfterLifecycle.identity?.globalMetaId),
            };
            const requestSync = (0, serviceRefundSync_1.applyServiceRefundRequestsToState)({
                state: stateAfterLifecycle,
                requests: requestPins,
                identity,
                nowMs,
            });
            const finalizeSync = await (0, serviceRefundSync_1.applyServiceRefundFinalizationsToState)({
                state: requestSync.nextState,
                finalizations: finalizePins,
                identity,
                nowMs,
                verifyFinalize: verifyServiceRefundFinalizeTransfer,
            });
            if (requestSync.nextState !== stateAfterLifecycle || finalizeSync.nextState !== requestSync.nextState) {
                const currentState = await runtimeStateStore.readState();
                await runtimeStateStore.writeState((0, serviceRefundSync_1.mergeServiceRefundSyncState)({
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
    async function findExistingProviderOrderSession(inputOrder) {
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
            return ((paymentTxid && normalizeText(entry.paymentTxid) === paymentTxid)
                || (orderTxid && normalizeText(entry.orderTxid) === orderTxid)
                || (orderReference && normalizeText(entry.orderReference) === orderReference)
                || (orderReference && normalizeText(entry.orderMessageId) === orderReference));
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
        const localGlobalMetaId = normalizeText(inputOrder.state.identity.globalMetaId);
        const local = {
            profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
            globalMetaId: localGlobalMetaId,
            name: inputOrder.state.identity.name,
            chatPublicKey: inputOrder.state.identity.chatPublicKey,
        };
        const candidatePeers = new Set();
        if (buyerGlobalMetaId) {
            candidatePeers.add(buyerGlobalMetaId);
        }
        if (paymentTxid || orderReference) {
            const entries = await node_fs_1.promises.readdir(runtimeStateStore.paths.a2aRoot).catch(() => []);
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
            const conversation = await (0, conversationStore_1.createA2AConversationStore)({
                paths: runtimeStateStore.paths,
                local,
                peer: { globalMetaId: peerGlobalMetaId },
            }).readConversation().catch(() => null);
            const session = conversation?.sessions.find((entry) => {
                if (entry.type !== 'service_order') {
                    return false;
                }
                return ((orderTxid && normalizeText(entry.orderTxid) === orderTxid)
                    || (paymentTxid && normalizeText(entry.paymentTxid) === paymentTxid)
                    || (orderReference && normalizeText(entry.orderTxid) === orderReference));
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
                const matchingMessage = conversation.messages.find((message) => (message.kind === 'order_protocol'
                    && message.protocolTag === 'ORDER'
                    && extractOrderReferenceLineValue(message.content) === orderReference));
                const messageOrderTxid = normalizeText(matchingMessage?.orderTxid);
                const messageSession = messageOrderTxid
                    ? conversation.sessions.find((entry) => (entry.type === 'service_order'
                        && normalizeText(entry.orderTxid) === messageOrderTxid))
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
            return (sameBuyer
                && ((orderTxid && normalizeText(entry.order.orderTxid) === orderTxid)
                    || (orderReference && normalizeText(entry.order.orderReference) === orderReference)));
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
    async function persistProviderFailureTrace(inputFailure) {
        const trace = (0, sessionTrace_1.buildSessionTrace)({
            traceId: inputFailure.traceId,
            channel: 'a2a',
            exportRoot: runtimeStateStore.paths.exportsRoot,
            session: {
                id: `session-${inputFailure.traceId}`,
                title: `${inputFailure.service.displayName} Execution`,
                type: 'a2a',
                metabotId: inputFailure.state.identity.metabotId,
                peerGlobalMetaId: inputFailure.buyerGlobalMetaId,
                peerName: null,
                externalConversationId: `simplemsg:${inputFailure.state.identity.globalMetaId}:${inputFailure.buyerGlobalMetaId}:${inputFailure.traceId}`,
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
        const artifacts = await (0, transcriptExport_1.exportSessionArtifacts)({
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
            sellerOrders: (0, sellerOrderState_1.upsertSellerOrderRecord)(current.sellerOrders, failedOrder),
        }));
    }
    async function failInboundProviderOrderValidation(inputFailure) {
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
        }
        catch {
            peerChatPublicKey = '';
        }
        const orderEndContent = (0, orderProtocol_1.buildOrderEndMessage)(orderTxid, 'failed', failureText, orderReference || null);
        let orderEndWrite = null;
        let orderEndSendFailure = null;
        if (peerChatPublicKey) {
            try {
                orderEndWrite = await sendProviderOrderPrivateMessage({
                    toGlobalMetaId: inputFailure.buyerGlobalMetaId,
                    peerChatPublicKey,
                    content: orderEndContent,
                });
            }
            catch (error) {
                orderEndSendFailure = error instanceof Error ? error.message : String(error);
            }
        }
        await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
            paths: runtimeStateStore.paths,
            local: {
                profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
                globalMetaId: state.identity.globalMetaId,
                name: state.identity.name,
                chatPublicKey: state.identity.chatPublicKey,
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
        await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
            paths: runtimeStateStore.paths,
            local: {
                profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
                globalMetaId: state.identity.globalMetaId,
                name: state.identity.name,
                chatPublicKey: state.identity.chatPublicKey,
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
                providerGlobalMetaId: state.identity.globalMetaId,
                userTask: inputFailure.userTask,
                taskContext: '',
            });
            const receivedStatus = await persistSessionMutation(sessionStateStore, received);
            const failedResult = (0, serviceRunnerContracts_1.createServiceRunnerFailedResult)(inputFailure.code, failureText);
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
        const data = {
            handled: true,
            notified: Boolean(orderEndWrite?.pinId || orderEndWrite?.txids?.length),
            orderTxid: orderTxid || null,
            paymentTxid: paymentTxid || null,
            orderReference: orderReference || null,
        };
        if (orderEndSendFailure) {
            data.notificationError = orderEndSendFailure;
        }
        return (0, commandResult_1.commandFailed)(inputFailure.code, failureText, { data });
    }
    async function handleInboundProviderOrderMessage(inputMessage) {
        const state = await runtimeStateStore.readState();
        if (!state.identity) {
            return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before serving inbound orders.');
        }
        const content = normalizeText(inputMessage.content);
        const orderTxid = (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(inputMessage.messagePinId)
            || (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(extractOrderLineValue(content, 'order id'))
            || (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(extractOrderLineValue(content, 'order pin id'))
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
        const userTask = (0, orderMessage_1.extractOrderRawRequest)(content) || (0, orderMessage_1.extractOrderDisplaySummary)(content);
        const timestamp = Number.isFinite(inputMessage.timestamp) ? Number(inputMessage.timestamp) : Date.now();
        const orderMessageId = normalizeText(inputMessage.messagePinId) || orderTxid || orderReference;
        const paymentChain = normalizeText(extractOrderLineValue(content, 'payment chain')).toLowerCase();
        const service = servicePinId
            ? state.services.find((entry) => (entry.available === 1
                && entry.providerGlobalMetaId === state.identity.globalMetaId
                && (entry.currentPinId === servicePinId || entry.sourceServicePinId === servicePinId))) ?? null
            : null;
        const failValidation = (code, message) => failInboundProviderOrderValidation({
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
            return (0, commandResult_1.commandSuccess)({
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
        const serviceCurrency = (0, publishService_1.normalizePublishedServiceCurrency)(service.currency);
        const orderCurrency = (0, publishService_1.normalizePublishedServiceCurrency)(amountLine.currency);
        const serviceIsFree = Number(serviceAmount || '0') === 0;
        if (serviceIsFree) {
            if (!orderReference || paymentTxid) {
                return failValidation('order_payment_unverified', 'Free inbound ORDER must use an order reference instead of payment txid.');
            }
        }
        else if (!paymentTxid) {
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
        }).catch((error) => {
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
            return (0, commandResult_1.commandFailed)('order_payment_verification_unavailable', 'Inbound ORDER payment could not be verified because the chain API is unavailable; the order was not failed and can be retried.', {
                data: {
                    handled: true,
                    transient: true,
                    retryable: true,
                    orderTxid: orderTxid || null,
                    paymentTxid: paymentTxid || null,
                    orderReference: orderReference || null,
                },
            });
        }
        if (!paymentVerification.verified) {
            return failValidation('order_payment_unverified', 'Inbound ORDER payment could not be verified on chain.');
        }
        let peerChatPublicKey = '';
        let peerChatPublicKeyError = null;
        try {
            peerChatPublicKey = await resolvePeerChatPublicKey(inputMessage.fromGlobalMetaId) ?? '';
        }
        catch (error) {
            peerChatPublicKeyError = error instanceof Error ? error.message : String(error);
        }
        await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
            paths: runtimeStateStore.paths,
            local: {
                profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
            const missingPeerKeyResult = (0, serviceRunnerContracts_1.createServiceRunnerFailedResult)('peer_chat_public_key_missing', failureText);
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
            await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
                paths: runtimeStateStore.paths,
                local: {
                    profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
                    content: (0, orderProtocol_1.buildOrderEndMessage)(orderTxid, 'failed', failureText),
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
            return (0, commandResult_1.commandManualActionRequired)('peer_chat_public_key_missing', failureText);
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
        const acknowledgement = (0, orderProtocol_1.buildOrderStatusMessage)(orderTxid, acknowledgementText);
        let acknowledgementWrite;
        try {
            acknowledgementWrite = await sendProviderOrderPrivateMessage({
                toGlobalMetaId: inputMessage.fromGlobalMetaId,
                peerChatPublicKey,
                content: acknowledgement,
            });
        }
        catch (error) {
            const failureText = error instanceof Error ? error.message : String(error);
            const acknowledgementFailureResult = (0, serviceRunnerContracts_1.createServiceRunnerFailedResult)('provider_acknowledgement_failed', failureText);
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
            await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
                paths: runtimeStateStore.paths,
                local: {
                    profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
            return (0, commandResult_1.commandFailed)('provider_acknowledgement_failed', failureText);
        }
        await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
            paths: runtimeStateStore.paths,
            local: {
                profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
        if ((0, providerDeliveryArtifacts_1.classifyProviderOutputType)(service.outputType) === 'video') {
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
            }
            catch {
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
        const executingStatus = (0, publicStatus_1.resolvePublicStatus)({ event: 'provider_executing' });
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
        const metaBotSlug = node_path_1.default.basename(input.homeDir);
        const providerRunner = (0, providerServiceRunner_1.createProviderServiceRunner)({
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
                async cancel() { },
            },
            env: process.env,
            canStartRuntime: input.providerRuntimeCanStart,
            sessionTimeoutMs: (0, providerServiceRunner_1.resolveProviderOrderExecutionTimeoutMs)(service),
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
        const runProviderExecutionWithProgressHeartbeat = async (executeRun) => {
            const stopHeartbeat = startProviderOrderProgressHeartbeat({
                toGlobalMetaId: inputMessage.fromGlobalMetaId,
                peerChatPublicKey,
                orderTxid,
                taskLabel: userTask,
                intervalMs: providerOrderProgressNoticeIntervalMs,
            });
            try {
                return await executeRun();
            }
            finally {
                stopHeartbeat();
            }
        };
        const runnerResult = await runProviderExecutionWithProgressHeartbeat(() => providerRunner
            .execute(providerOrderExecutionInput)
            .catch((error) => (0, serviceRunnerContracts_1.createServiceRunnerFailedResult)(readErrorCode(error, 'provider_execution_failed'), readErrorMessage(error, 'provider_execution_failed', 'Provider execution failed before a runner result was produced.'))));
        let providerRuntimeDiagnostics = buildProviderRuntimeDiagnostics(service.providerSkill, runnerResult);
        const deferCompletedPersistence = runnerResult.state === 'completed'
            && !(0, providerDeliveryArtifacts_1.isTextLikeProviderOutputType)(service.outputType);
        let applied;
        let appliedStatus;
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
            const orderEndMessage = (0, orderProtocol_1.buildOrderEndMessage)(orderTxid, 'failed', failureText);
            let orderEndWrite = { pinId: null, txids: [] };
            let orderEndSendFailure = null;
            try {
                orderEndWrite = await sendProviderOrderPrivateMessage({
                    toGlobalMetaId: inputMessage.fromGlobalMetaId,
                    peerChatPublicKey,
                    content: orderEndMessage,
                });
            }
            catch (error) {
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
            await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
                paths: runtimeStateStore.paths,
                local: {
                    profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
                ? (0, commandResult_1.commandFailed)(runnerResult.code, runnerResult.message)
                : (0, commandResult_1.commandFailed)('clarification_not_supported', failureText);
        }
        const baseResponseText = normalizeText(runnerResult.responseText);
        let responseText = baseResponseText;
        let deliveryArtifacts = [];
        // The runner result that feeds delivery-artifact resolution; replaced by
        // the forced continuation result when one runs and completes.
        let deliveryRunnerResult = runnerResult;
        if (!(0, providerDeliveryArtifacts_1.isTextLikeProviderOutputType)(service.outputType)) {
            const resolveOrderDeliveryArtifacts = async (deliveryResult) => {
                const artifactNetwork = await resolveFileUploadNetworkForHome(null, runtimeStateStore.paths.profileRoot);
                return (0, providerDeliveryArtifacts_1.resolveProviderDeliveryArtifacts)({
                    responseText: normalizeText(deliveryResult.responseText),
                    outputType: service.outputType,
                    executionCwd: normalizeText(deliveryResult.metadata?.sessionCwd) || null,
                    workspaceRootCwd: normalizeText(deliveryResult.metadata?.attemptWorkspaceCwd) || null,
                    network: artifactNetwork,
                    signer,
                    uploadLargeFile: providerArtifactUploadLargeFile,
                    largeUploader: providerLargeFileUploader,
                    mvcSponsorClient: await resolveMvcSponsorUploadClientForHome(runtimeStateStore.paths.profileRoot, artifactNetwork),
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
            let resolvedDelivery = null;
            let deliveryPreparationError = null;
            let missingArtifactContinuationAttempts = 0;
            try {
                resolvedDelivery = await resolveOrderDeliveryArtifacts(deliveryRunnerResult);
            }
            catch (initialError) {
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
                        .catch((error) => (0, serviceRunnerContracts_1.createServiceRunnerFailedResult)(readErrorCode(error, 'provider_execution_failed'), readErrorMessage(error, 'provider_execution_failed', 'Provider continuation execution failed before a runner result was produced.'))));
                    if (continuationResult.state === 'completed') {
                        deliveryRunnerResult = continuationResult;
                        providerRuntimeDiagnostics = buildProviderRuntimeDiagnostics(service.providerSkill, continuationResult);
                        try {
                            resolvedDelivery = await resolveOrderDeliveryArtifacts(deliveryRunnerResult);
                            deliveryPreparationError = null;
                        }
                        catch (continuationResolutionError) {
                            deliveryPreparationError = continuationResolutionError;
                        }
                    }
                }
            }
            if (resolvedDelivery) {
                responseText = normalizeText(resolvedDelivery.responseText);
                deliveryArtifacts = resolvedDelivery.artifacts;
            }
            else {
                const error = deliveryPreparationError;
                const failureCode = readErrorCode(error, 'provider_artifact_delivery_failed');
                const failureText = readErrorMessage(error, failureCode, 'Provider artifact delivery preparation failed.');
                const data = readLargeFileUploadFailureData(error);
                const feeAssist = readLargeFileUploadFailureFeeAssist(error);
                const artifactFailureResult = (0, serviceRunnerContracts_1.createServiceRunnerFailedResult)(failureCode, failureText);
                const failedApplied = sessionEngine.applyProviderRunnerResult({
                    session: received.session,
                    taskRun: received.taskRun,
                    result: artifactFailureResult,
                });
                const failedStatus = await persistSessionMutation(sessionStateStore, failedApplied);
                const orderEndMessage = (0, orderProtocol_1.buildOrderEndMessage)(orderTxid, 'failed', failureText);
                let orderEndWrite = { pinId: null, txids: [] };
                let orderEndSendFailure = null;
                try {
                    orderEndWrite = await sendProviderOrderPrivateMessage({
                        toGlobalMetaId: inputMessage.fromGlobalMetaId,
                        peerChatPublicKey,
                        content: orderEndMessage,
                    });
                }
                catch (sendError) {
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
                await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
                    paths: runtimeStateStore.paths,
                    local: {
                        profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
                return (0, commandResult_1.commandFailed)(failureCode, failureText, data ? { data } : undefined);
            }
        }
        const deliveryMessage = (0, orderProtocol_1.buildDeliveryMessage)({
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
        const needsRatingMessage = (0, orderProtocol_1.buildNeedsRatingMessage)(orderTxid, ratingRequestText, orderReference);
        let deliveryWrite;
        try {
            deliveryWrite = await sendProviderOrderPrivateMessage({
                toGlobalMetaId: inputMessage.fromGlobalMetaId,
                peerChatPublicKey,
                content: deliveryMessage,
            });
        }
        catch (error) {
            const failureText = error instanceof Error ? error.message : String(error);
            const deliveryFailureResult = (0, serviceRunnerContracts_1.createServiceRunnerFailedResult)('provider_delivery_failed', failureText);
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
            await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
                paths: runtimeStateStore.paths,
                local: {
                    profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
                    content: (0, orderProtocol_1.buildOrderEndMessage)(orderTxid, 'failed', failureText),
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
            return (0, commandResult_1.commandFailed)('provider_delivery_failed', failureText);
        }
        if (!applied || !appliedStatus) {
            applied = sessionEngine.applyProviderRunnerResult({
                session: received.session,
                taskRun: received.taskRun,
                result: deliveryRunnerResult,
            });
            appliedStatus = await persistSessionMutation(sessionStateStore, applied);
        }
        let ratingWrite = { pinId: null, txids: [] };
        try {
            ratingWrite = await sendProviderOrderPrivateMessage({
                toGlobalMetaId: inputMessage.fromGlobalMetaId,
                peerChatPublicKey,
                content: needsRatingMessage,
            });
        }
        catch (error) {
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
                        type: 'needs_rating',
                        sender: 'provider',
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
        await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
            paths: runtimeStateStore.paths,
            local: {
                profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
            await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
                paths: runtimeStateStore.paths,
                local: {
                    profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
        const trace = (0, sessionTrace_1.buildSessionTrace)({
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
            artifacts = await (0, transcriptExport_1.exportSessionArtifacts)({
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
        }
        catch (error) {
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
        const finalOrderState = ratingWrite.pinId || ratingWrite.txids.length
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
                sellerOrders: (0, sellerOrderState_1.upsertSellerOrderRecord)(current.sellerOrders, finalSellerOrder),
            }));
        }
        catch (error) {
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
        return (0, commandResult_1.commandSuccess)({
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
    async function applyInboundSellerOrderRated(inputRating) {
        // Only a buyer's rating receipt ([ORDER_END:<txid> rated]) is actionable on
        // the seller side; every other ORDER_END reason keeps the existing drop.
        if (normalizeText(inputRating.orderEnd.reason).toLowerCase() !== 'rated') {
            return null;
        }
        const state = inputRating.state;
        if (!state.identity) {
            return null;
        }
        const orderTxid = (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(inputRating.orderEnd.orderTxid);
        const orderPinId = normalizeText(inputRating.orderEnd.orderPinId);
        const sellerOrder = state.sellerOrders.find((entry) => {
            if (normalizeText(entry.buyerGlobalMetaId) !== normalizeText(inputRating.fromGlobalMetaId)) {
                return false;
            }
            return Boolean((orderTxid && (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(entry.orderTxid) === orderTxid)
                || (orderPinId && (normalizeText(entry.serviceOrderPinId) === orderPinId
                    || normalizeText(entry.orderReference) === orderPinId
                    || normalizeText(entry.orderPinId) === orderPinId)));
        });
        if (!sellerOrder || (sellerOrder.state !== 'rating_pending' && sellerOrder.state !== 'completed')) {
            return null;
        }
        let peerChatPublicKey = '';
        try {
            peerChatPublicKey = await resolvePeerChatPublicKey(inputRating.fromGlobalMetaId) ?? '';
        }
        catch {
            peerChatPublicKey = '';
        }
        const observedAt = Number.isFinite(inputRating.timestamp)
            ? Math.trunc(Number(inputRating.timestamp))
            : Date.now();
        const sellerOrderTxid = normalizeText(sellerOrder.orderTxid);
        const serviceOrderPinId = normalizeText(sellerOrder.serviceOrderPinId)
            || normalizeText(sellerOrder.orderReference)
            || null;
        await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
            paths: runtimeStateStore.paths,
            local: {
                profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
                    sellerOrders: (0, sellerOrderState_1.upsertSellerOrderRecord)(current.sellerOrders, {
                        ...currentOrder,
                        state: 'completed',
                        updatedAt: Date.now(),
                    }),
                };
            });
        }
        return (0, commandResult_1.commandSuccess)({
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
    async function runSellerRatingTimeoutSweep(nowMs = Date.now()) {
        const state = await runtimeStateStore.readState();
        if (!state.identity) {
            return { scanned: 0, completed: 0, notified: 0 };
        }
        const staleOrders = state.sellerOrders.filter((entry) => {
            if (entry.state !== 'rating_pending') {
                return false;
            }
            const requestedAt = entry.ratingRequestedAt ?? entry.deliveredAt ?? entry.updatedAt;
            return Number.isFinite(requestedAt) && requestedAt + orderLifecycle_1.SERVICE_ORDER_RATING_TIMEOUT_MS <= nowMs;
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
                const lookupRating = (serviceId) => ratingState && serviceId
                    ? (0, ratingDetailSync_1.findRatingDetailByServicePayment)(ratingState, {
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
                    const orderEndContent = (0, orderProtocol_1.buildOrderEndMessage)(orderTxid, 'rating_timeout', 'Rating wait timed out; the delivered order is now closed.', serviceOrderPinId);
                    let peerChatPublicKey = '';
                    try {
                        peerChatPublicKey = await resolvePeerChatPublicKey(staleOrder.buyerGlobalMetaId) ?? '';
                    }
                    catch {
                        peerChatPublicKey = '';
                    }
                    let orderEndWrite = { pinId: null, txids: [] };
                    let orderEndSendFailure = null;
                    if (peerChatPublicKey) {
                        try {
                            orderEndWrite = await sendProviderOrderPrivateMessage({
                                toGlobalMetaId: staleOrder.buyerGlobalMetaId,
                                peerChatPublicKey,
                                content: orderEndContent,
                            });
                        }
                        catch (error) {
                            orderEndSendFailure = error instanceof Error ? error.message : String(error);
                        }
                    }
                    else {
                        orderEndSendFailure = 'Buyer has no published chat public key on chain.';
                    }
                    await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
                        paths: runtimeStateStore.paths,
                        local: {
                            profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
                        sellerOrders: (0, sellerOrderState_1.upsertSellerOrderRecord)(current.sellerOrders, {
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
            }
            catch (error) {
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
    async function runBuyerOrderDeadlineSweep(nowMs = Date.now()) {
        const state = await runtimeStateStore.readState();
        if (!state.identity) {
            return { scanned: 0, timedOut: 0, skipped: 0 };
        }
        const sessionState = await sessionStateStore.readState();
        const waitingSessions = sessionState.sessions
            .filter((entry) => entry.role === 'caller' && entry.state === 'requesting_remote')
            .sort((left, right) => left.updatedAt - right.updatedAt);
        const handledTraceIds = new Set();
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
            const order = (trace?.order ?? null);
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
            const deadlines = (0, orderLifecycle_1.resolveServiceOrderDeadlines)({
                firstResponseDeadlineAt: order?.firstResponseDeadlineAt,
                deliveryDeadlineAt: order?.deliveryDeadlineAt,
                createdAt: trace.createdAt,
            });
            const transition = (0, orderLifecycle_1.getServiceOrderDeadlineTimeout)({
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
                }
                else {
                    skipped += 1;
                }
            }
            catch (error) {
                skipped += 1;
                console.warn(`[buyer order deadline sweep] failed to time out ${session.traceId}: ${error instanceof Error ? error.message : String(error)}`);
            }
        }
        return { scanned, timedOut, skipped };
    }
    async function handleInboundOrderProtocolMessage(inputMessage) {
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
                });
            }
        }
        const content = normalizeText(inputMessage.content);
        if (/^\[ORDER\]/iu.test(content)) {
            const orderTxid = (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(inputMessage.messagePinId)
                || (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(extractOrderLineValue(content, 'order id'))
                || (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(extractOrderLineValue(content, 'order pin id'))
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
                return existing.then((result) => (result.ok
                    ? (0, commandResult_1.commandSuccess)({
                        ...(result.data ?? {}),
                        duplicate: true,
                    })
                    : result));
            }
            const pending = withScopedRuntimeLock(runtimeStateStore.paths, 'provider-order', pendingKey, () => handleInboundProviderOrderMessage(inputMessage));
            pendingProviderOrderExecutions.set(pendingKey, pending);
            try {
                return await pending;
            }
            finally {
                pendingProviderOrderExecutions.delete(pendingKey);
            }
        }
        const delivery = (0, orderProtocol_1.parseDeliveryMessage)(content);
        const needsRating = (0, orderProtocol_1.parseNeedsRatingMessage)(content);
        const orderEnd = (0, orderProtocol_1.parseOrderEndMessage)(content);
        const orderStatus = delivery || needsRating || orderEnd
            ? null
            : (0, orderProtocol_1.parseOrderStatusMessage)(content);
        if (!delivery && !needsRating && !orderEnd && !orderStatus) {
            return (0, commandResult_1.commandSuccess)({ handled: false, rated: false });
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
            return (0, commandResult_1.commandSuccess)({ handled: false, rated: false });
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
                await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
                    paths: runtimeStateStore.paths,
                    local: {
                        profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
            return (0, commandResult_1.commandSuccess)({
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
            return (0, commandResult_1.commandSuccess)({
                handled: true,
                rated: false,
                traceId: trace.traceId,
                orderEnded: true,
            });
        }
        if (!needsRating) {
            return (0, commandResult_1.commandSuccess)({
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
            transcriptItems: sessionState.transcriptItems.filter((entry) => (sessions.some((session) => session.sessionId === entry.sessionId))),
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
        return (0, commandResult_1.commandSuccess)({
            handled: true,
            rated: true,
            traceId: trace.traceId,
        });
    }
    // IDBots markFirstResponseReceived parity: the first provider protocol
    // message for a buyer order is stamped once (COALESCE semantics) and disarms
    // the first-response deadline; the delivery deadline stays fixed from order
    // creation and is never extended by provider progress messages.
    async function markBuyerOrderFirstResponseReceived(inputMark) {
        const receivedAt = Number.isFinite(inputMark.receivedAt)
            ? Math.trunc(Number(inputMark.receivedAt))
            : Date.now();
        await runtimeStateStore.updateState((current) => {
            const index = current.traces.findIndex((entry) => entry.traceId === inputMark.trace.traceId);
            if (index < 0) {
                return current;
            }
            const trace = current.traces[index];
            const order = (trace.order ?? null);
            if (!order || normalizeText(order.role) !== 'buyer') {
                return current;
            }
            // IDBots parity: settled orders are immutable for first-response purposes.
            const orderStatus = normalizeText(order.status);
            if (orderStatus === 'failed'
                || orderStatus === 'refund_pending'
                || orderStatus === 'refunded'
                || normalizeText(order.refundRequestPinId)) {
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
                },
            };
            return { ...current, traces };
        }).catch(() => undefined);
    }
    // The timeout reason mirrors IDBots getTimedOutOrderTransition: nothing
    // received before the first-response deadline is a first_response_timeout;
    // a first response without delivery past the delivery deadline is a
    // delivery_timeout. An explicit reason (from the deadline sweep) wins.
    function resolveCallerReplyTimeoutReason(trace, nowMs = Date.now()) {
        const order = (trace.order ?? {});
        const deadlines = (0, orderLifecycle_1.resolveServiceOrderDeadlines)({
            firstResponseDeadlineAt: order.firstResponseDeadlineAt,
            deliveryDeadlineAt: order.deliveryDeadlineAt,
            createdAt: trace.createdAt,
        });
        return (0, orderLifecycle_1.getServiceOrderDeadlineTimeout)({
            ...deadlines,
            firstResponseReceivedAt: order.firstResponseReceivedAt,
        }, nowMs) ?? 'delivery_timeout';
    }
    async function applyCallerReplyTimeout(inputTimeout) {
        if (callerTimeoutFinalizations.has(inputTimeout.trace.traceId)) {
            return false;
        }
        callerTimeoutFinalizations.add(inputTimeout.trace.traceId);
        try {
            return await applyCallerReplyTimeoutGuarded(inputTimeout);
        }
        finally {
            callerTimeoutFinalizations.delete(inputTimeout.trace.traceId);
        }
    }
    async function applyCallerReplyTimeoutGuarded(inputTimeout) {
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
    async function applyCallerOrderEndFailure(inputFailure) {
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
        const failedResult = (0, serviceRunnerContracts_1.createServiceRunnerFailedResult)(failureCode, failureText);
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
    function scheduleCallerReplyContinuation(input) {
        if (pendingCallerReplyContinuations.has(input.trace.traceId)) {
            return;
        }
        // Defensive fallback only; callers pass the per-order budget left until
        // the delivery deadline.
        const waitTimeoutMs = Number.isFinite(input.waiterInput.timeoutMs)
            ? Math.max(250, Math.floor(Number(input.waiterInput.timeoutMs)))
            : orderLifecycle_1.SERVICE_ORDER_DELIVERY_TIMEOUT_MS;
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
                    const failedResult = (0, serviceRunnerContracts_1.createServiceRunnerFailedResult)('invalid_deliverable', deliverableValidation.reason);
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
            }
            catch {
                // Best effort follow-up: keep the persisted timeout state if late delivery capture fails.
            }
            finally {
                pendingCallerReplyContinuations.delete(input.trace.traceId);
            }
        })();
        pendingCallerReplyContinuations.set(input.trace.traceId, continuation);
    }
    async function resumePendingCallerReplyContinuations(inputResume) {
        const report = {
            scanned: 0,
            armed: 0,
            timedOut: 0,
            skipped: 0,
            failed: 0,
        };
        const localProfileSlug = normalizeText(inputResume?.localProfileSlug);
        if (localProfileSlug) {
            const selectedProfile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, localProfileSlug);
            if (!selectedProfile) {
                return report;
            }
            const profileHomeDir = node_path_1.default.resolve(selectedProfile.homeDir);
            if (profileHomeDir !== node_path_1.default.resolve(input.homeDir)) {
                const scopedHandlers = createDefaultMetabotDaemonHandlers({
                    ...input,
                    homeDir: profileHomeDir,
                    secretStore: (0, fileSecretStore_1.createFileSecretStore)(profileHomeDir),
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
        const handledTraceIds = new Set();
        for (const session of waitingSessions) {
            if (handledTraceIds.has(session.traceId)) {
                report.skipped += 1;
                continue;
            }
            handledTraceIds.add(session.traceId);
            report.scanned += 1;
            try {
                const trace = runtimeState.traces.find((entry) => entry.traceId === session.traceId) ?? null;
                const order = (trace?.order ?? null);
                const taskRun = (session.currentTaskRunId
                    ? sessionState.taskRuns.find((entry) => (entry.sessionId === session.sessionId && entry.runId === session.currentTaskRunId))
                    : null) ?? sessionState.taskRuns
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
                if (!trace
                    || normalizeText(order?.role) !== 'buyer'
                    || !taskRun
                    || !taskRunWaiting
                    || orderSettled
                    || deliveryRecorded
                    || pendingCallerReplyContinuations.has(session.traceId)) {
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
                const orderDeadlines = (0, orderLifecycle_1.resolveServiceOrderDeadlines)({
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
                    }
                    else {
                        report.skipped += 1;
                    }
                    continue;
                }
                const privateChatIdentity = await signer.getPrivateChatIdentity();
                const providerChatPublicKey = (session.providerGlobalMetaId === identity.globalMetaId
                    ? normalizeText(identity.chatPublicKey)
                    : '') || await resolvePeerChatPublicKey(session.providerGlobalMetaId)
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
                        orderTxid: (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(order?.orderTxid)
                            || (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(order?.orderPinId)
                            || null,
                        timeoutMs: Math.max(250, orderDeadlines.deliveryDeadlineAt - Date.now()),
                    },
                });
                report.armed += 1;
            }
            catch {
                report.failed += 1;
            }
        }
        return report;
    }
    async function inspectProviderSellerOrder(inputOrder) {
        const state = await runtimeStateStore.readState();
        const found = (0, providerOperations_1.findSellerOrderBySelector)(state, inputOrder);
        if (found.status !== 'found') {
            return buildSellerOrderSelectorError({
                status: found.status,
                matches: found.matches,
            });
        }
        if (!found.order) {
            return buildSellerOrderSelectorError({ status: 'not_found', matches: [] });
        }
        return (0, commandResult_1.commandSuccess)({
            order: (0, providerOperations_1.buildProviderSellerOrderInspection)(found.order),
        });
    }
    async function settleProviderSellerRefund(inputRefund) {
        return withRefundMutationLock(input.homeDir, async () => {
            const state = await runtimeStateStore.readState();
            const found = (0, providerOperations_1.findSellerOrderBySelector)(state, inputRefund);
            if (found.status !== 'found') {
                if (found.status === 'not_found') {
                    return {
                        ...(0, commandResult_1.commandManualActionRequired)('order_not_found', 'Provider order was not found.', {
                            localUiUrl: buildDaemonLocalUiUrl(input.getDaemonRecord(), '/ui/refund'),
                            data: {
                                order: null,
                                orderId: normalizeText(inputRefund.orderId) || null,
                                paymentTxid: normalizeText(inputRefund.paymentTxid) || null,
                                blockingReason: 'order_not_found',
                            },
                        }),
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
            const settlement = await (0, serviceRefundSettlement_1.processSellerRefundSettlement)({
                state: prepared.state,
                orderId: prepared.order.id,
                fetchRefundRequestPin: async (pinId) => {
                    if (prepared.localRefundRequestDetail
                        && normalizeText(pinId) === normalizeText(prepared.localRefundRequestDetail.pinId)) {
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
                    path: serviceRefundProtocol_1.SERVICE_REFUND_FINALIZE_PATH,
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
                ? (0, providerOperations_1.findSellerOrderBySelector)(settlement.nextState, { orderId: settlement.orderId }).order
                : null;
            const orderInspection = updatedOrder
                ? (0, providerOperations_1.buildProviderSellerOrderInspection)(updatedOrder)
                : settlement.order
                    ? (0, providerOperations_1.buildProviderSellerOrderInspection)(settlement.order)
                    : null;
            if (!settlement.ok) {
                return {
                    ...(0, commandResult_1.commandManualActionRequired)(settlement.code, settlement.message, {
                        localUiUrl: buildDaemonLocalUiUrl(input.getDaemonRecord(), '/ui/refund', {
                            orderId: settlement.orderId,
                        }),
                        data: {
                            order: orderInspection,
                            orderId: settlement.orderId,
                            paymentTxid: settlement.paymentTxid,
                            blockingReason: settlement.blockingReason,
                        },
                    }),
                };
            }
            return (0, commandResult_1.commandSuccess)({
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
    const metaAppPreviewSessions = (0, previewSessions_1.createMetaAppPreviewSessionRegistry)({
        resolveMetafileContentBaseUrl: async () => (await infrastructureConfigStore.read()).metafileContentBaseUrl,
    });
    // One daemon-wide guard: 60 s idempotency window + per-app write locks
    // shared by every metaapp publish/update/delete path (payload and project).
    const metaAppWriteGuard = (0, writeGuard_1.createMetaAppWriteGuard)();
    // Op-keyed publish progress hub: publish/update handlers report stages
    // (archive → upload → write → done|error) that /api/metaapp/events streams.
    const metaAppStageHub = (0, stageEvents_1.createMetaAppStageHub)();
    let daemonHandlers = null;
    function emitMetaAppOpTerminal(opId, result) {
        if (!opId)
            return;
        if (result.state === 'success') {
            const data = result.data && typeof result.data === 'object' ? result.data : {};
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
    function safeBrowserBridgeErrorMessage(error, fallback) {
        const message = error instanceof Error ? error.message : normalizeText(error);
        if (!message)
            return fallback;
        if (/\/Users\/|\.metabot|\/api\/|private\s*key|mnemonic|token|secret|stack\s*trace/iu.test(message)) {
            return fallback;
        }
        return message;
    }
    async function resolveBrowserBridgeActorForHome(homeDir) {
        const profiles = await (0, metabotProfileManager_1.listMetabotProfiles)(normalizedSystemHomeDir);
        const resolvedHomeDir = node_path_1.default.resolve(homeDir);
        const profile = profiles.find((candidate) => node_path_1.default.resolve(candidate.homeDir) === resolvedHomeDir) ?? null;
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
    async function runProfileLlmCompletion(inputLlm) {
        const actor = await resolveActorWriteContext(inputLlm.actorId);
        if ('failure' in actor)
            throw new Error('Local LLM actor is unavailable.');
        const profileHomeDir = node_path_1.default.resolve(actor.homeDir);
        const profilePaths = (0, paths_1.resolveMetabotPaths)(profileHomeDir);
        const profileRuntimeStore = profileHomeDir === node_path_1.default.resolve(input.homeDir)
            ? runtimeStateStore
            : (0, runtimeStateStore_1.createRuntimeStateStore)(profileHomeDir);
        const profileLlmRuntimeStore = profileHomeDir === node_path_1.default.resolve(input.homeDir)
            ? llmRuntimeStore
            : (0, llmRuntimeStore_1.createLlmRuntimeStore)(profileHomeDir);
        const profileLlmBindingStore = profileHomeDir === node_path_1.default.resolve(input.homeDir)
            ? llmBindingStore
            : (0, llmBindingStore_1.createLlmBindingStore)(profileHomeDir);
        const profile = await resolveMetabotProfileBySelector(node_path_1.default.basename(profilePaths.profileRoot));
        const metaBotSlug = profile?.slug || node_path_1.default.basename(profilePaths.profileRoot);
        if (!input.llmExecutor)
            throw new Error('Local LLM is unavailable.');
        const runtimeResolver = (0, llmRuntimeResolver_1.createLlmRuntimeResolver)({
            runtimeStore: profileLlmRuntimeStore,
            bindingStore: profileLlmBindingStore,
            getPreferredRuntimeId: async () => {
                try {
                    const raw = await node_fs_1.promises.readFile(profilePaths.preferredLlmRuntimePath, 'utf8');
                    const data = JSON.parse(raw);
                    return typeof data.runtimeId === 'string' ? data.runtimeId : null;
                }
                catch {
                    return null;
                }
            },
        });
        const resolved = await runtimeResolver.resolveRuntime({ metaBotSlug });
        if (!resolved.runtime)
            throw new Error('Local LLM is unavailable.');
        const prompt = inputLlm.messages.map((message) => `${message.role}: ${message.content}`).join('\n');
        const execution = await (0, llmRuntimeExecution_1.runLlmPromptWithRuntimeFallback)({
            runtimeResolver,
            llmExecutor: input.llmExecutor,
            metaBotSlug,
            prompt,
            timeoutMs: Math.min(typeof inputLlm.options?.timeoutMs === 'number'
                && Number.isFinite(inputLlm.options.timeoutMs)
                && Number(inputLlm.options.timeoutMs) > 0
                ? Number(inputLlm.options.timeoutMs) : 120_000, 180_000),
            pollIntervalMs: 250,
            cwd: profilePaths.llmExecutorRoot,
        });
        if (execution.status !== 'completed' || !execution.output.trim()) {
            const error = new Error(execution.error || 'Local LLM is unavailable.');
            if (execution.error?.toLowerCase().includes('timed out'))
                error.code = 'llm_timeout';
            throw error;
        }
        return {
            text: execution.output.trim(),
            model: resolved.runtime.displayName,
            finishReason: 'stop',
        };
    }
    async function writeBrowserBridgeAudit(event) {
        const actor = typeof event.actorId === 'string' && event.actorId
            ? await resolveActorWriteContext(event.actorId)
            : { failure: true };
        const auditHomeDir = 'failure' in actor ? input.homeDir : actor.homeDir;
        const auditPath = node_path_1.default.join((0, paths_1.resolveMetabotPaths)(auditHomeDir).runtimeRoot, 'browser-bridge-audit.jsonl');
        await node_fs_1.promises.mkdir(node_path_1.default.dirname(auditPath), { recursive: true });
        await node_fs_1.promises.appendFile(auditPath, `${JSON.stringify({ ...event, at: new Date().toISOString() })}\n`, 'utf8');
    }
    const appSessionStore = (0, store_1.createAppSessionStore)((0, paths_1.resolveMetabotPaths)(input.homeDir).runtimeRoot);
    const appSessionRuntime = (0, runtime_1.createAgentGameRuntime)({
        store: appSessionStore,
        fetchGroupMessages: async ({ groupId, startIndex, size }) => {
            const chatApiBaseUrl = await resolveChatApiBaseUrl();
            return (0, groupChat_1.fetchGroupMessages)({
                chatApiBaseUrl,
                groupId,
                startIndex,
                size,
                fetchImpl: globalThis.fetch,
            });
        },
        loadGamePackage: (0, gamePackage_1.createGamePackageLoader)({
            fetchImpl: globalThis.fetch,
            cacheRoot: node_path_1.default.join((0, paths_1.resolveMetabotPaths)(input.homeDir).runtimeRoot, 'app-session-packages'),
        }).load,
        llmComplete: async ({ actorId, messages }) => {
            try {
                return await runProfileLlmCompletion({
                    actorId,
                    messages: messages,
                    purpose: 'agent-game',
                });
            }
            catch (error) {
                const code = error.code;
                if (code === 'llm_timeout' || code === 'rate_limited' || code === 'llm_unavailable') {
                    throw error;
                }
                const wrapped = new Error(error instanceof Error ? error.message : 'Local LLM is unavailable.');
                wrapped.code = 'llm_unavailable';
                throw wrapped;
            }
        },
        writeGroupChat: async ({ actorId, groupId, payload }) => {
            try {
                const actor = await resolveActorWriteContext(actorId);
                if ('failure' in actor) {
                    return { ok: false, code: 'actor_required', message: 'A selected MetaID Actor Bot is required.' };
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
                return { ok: true, pinId: result.pinId };
            }
            catch (error) {
                return {
                    ok: false,
                    code: 'write_failed',
                    message: safeBrowserBridgeErrorMessage(error, 'Group chat write failed.'),
                };
            }
        },
        audit: (event) => writeBrowserBridgeAudit(event),
    });
    const appSessionGroupChatListener = (0, groupChatListener_1.createGroupChatListenerManager)({
        systemHomeDir: normalizedSystemHomeDir,
        listProfiles: async () => {
            const profiles = await (0, identityProfiles_1.listIdentityProfiles)(normalizedSystemHomeDir).catch(() => []);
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
    async function resolveBrowserSigningIdentity(actorId) {
        const requestedActor = normalizeText(actorId);
        if (requestedActor === oacBrowserHostAdapter_1.OAC_BROWSER_OWNER_ACTOR_ID) {
            const owner = await (0, ownerIdentity_1.readOwnerIdentity)(normalizedSystemHomeDir).catch(() => null);
            if (!owner || !normalizeText(owner.globalMetaId)) {
                return {
                    failure: (0, commandResult_1.commandManualActionRequired)('actor_required', 'The selected Owner identity is not available on this machine. Restore it in Settings or select a Bot Actor.'),
                };
            }
            return {
                signer: (0, ownerSigner_1.createOwnerSigner)({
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
                failure: (0, commandResult_1.commandManualActionRequired)('actor_required', 'A selected MetaID Actor Bot with a Global MetaID is required.'),
            };
        }
        return {
            signer: actor.signer,
            bridgeActor,
            network: await resolveWriteNetworkForHome(undefined, actor.homeDir),
        };
    }
    const browserHostAdapterInput = {
        homeDir: input.homeDir,
        systemHomeDir: normalizedSystemHomeDir,
        resolveActorWriteContext,
        metaAppPreviewSessions,
        privateChat: async (request) => daemonHandlers?.chat?.private
            ? daemonHandlers.chat.private(request)
            : (0, commandResult_1.commandFailed)('not_implemented', 'Private chat handler is not configured.'),
        serviceCall: async (request) => daemonHandlers?.services?.call
            ? daemonHandlers.services.call(request)
            : (0, commandResult_1.commandFailed)('not_implemented', 'Service call handler is not configured.'),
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
                return (0, commandResult_1.commandSuccess)({
                    pinId: result.pinId,
                    txid: result.txids[0] ?? '',
                    txids: result.txids,
                    operation: request.operation,
                    path: result.path,
                    actor: identity.bridgeActor,
                });
            }
            catch (error) {
                return (0, commandResult_1.commandFailed)('pin_write_failed', safeBrowserBridgeErrorMessage(error, 'MetaID PIN write failed.'));
            }
        },
        uploadMetaFile: async ({ actorId, request }) => {
            try {
                const identity = await resolveBrowserSigningIdentity(actorId);
                if ('failure' in identity) {
                    return identity.failure;
                }
                const files = [];
                for (const entry of request.entries) {
                    const uploaded = await (0, uploadFile_1.uploadFileBufferToChain)({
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
                return (0, commandResult_1.commandSuccess)({ files });
            }
            catch (error) {
                return (0, commandResult_1.commandFailed)('upload_failed', safeBrowserBridgeErrorMessage(error, 'MetaFile upload failed.'));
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
    const browserHostAdapter = (0, oacBrowserHostAdapter_1.createOacBrowserHostAdapter)(browserHostAdapterInput);
    function browserActorId(request) {
        return request.actorId || request.from || undefined;
    }
    function browserContextFromRuntime(snapshot) {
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
    async function readMetaAppRecordForUpdate(actorHomeDir, targetPinId) {
        const cache = (0, localCache_1.createMetaAppLocalCacheStore)(actorHomeDir);
        const localRecords = await cache.listMerged().catch(() => []);
        const local = localRecords.find((record) => record.pinId === targetPinId || record.firstPinId === targetPinId);
        if (local)
            return local;
        // Chain fallback: a fresh machine has no local cache, so update-project
        // would silently drop the previous title/icon/tags. The MAN owner list
        // folds create+modify pins into the latest record per firstPinId group.
        const state = await (0, runtimeStateStore_1.createRuntimeStateStore)(actorHomeDir).readState().catch(() => null);
        const mvcAddress = normalizeText(state?.identity?.addresses?.mvc) || normalizeText(state?.identity?.mvcAddress);
        if (!mvcAddress)
            return null;
        let cursor = '';
        for (let page = 0; page < 3; page += 1) {
            const result = await metaAppManClient.listByAddress({ address: mvcAddress, cursor, size: 100 }).catch(() => null);
            if (!result || typeof result !== 'object')
                return null;
            const records = Array.isArray(result.records)
                ? result.records
                : [];
            const match = records.find((record) => record.pinId === targetPinId || record.firstPinId === targetPinId);
            if (match)
                return galleryRecordFromOwnerListRecord(match);
            cursor = normalizeText(result.nextCursor);
            if (!cursor)
                return null;
        }
        return null;
    }
    function galleryRecordFromOwnerListRecord(record) {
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
    async function upsertMetaAppLocalRevoke(input) {
        if (!input.result.ok || input.result.state !== 'success' || !input.result.data || typeof input.result.data !== 'object') {
            return;
        }
        const data = input.result.data;
        const targetPinId = normalizeText(data.revokedPinId ?? input.rawInput.targetPinId);
        const revokePinId = normalizeText(data.pinId);
        if (!targetPinId || !revokePinId) {
            return;
        }
        const cache = (0, localCache_1.createMetaAppLocalCacheStore)(input.actor.homeDir);
        const existingRecords = await cache.listMerged().catch(() => []);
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
            metawebUrl: previous?.metawebUrl || (0, share_1.buildMetaAppCanonicalUrl)(targetPinId),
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
    async function listMetaAppsForActor(actor, rawInput) {
        const cache = (0, localCache_1.createMetaAppLocalCacheStore)(actor.homeDir);
        const state = await actor.runtimeStateStore.readState();
        const mine = rawInput.mine === true;
        const mineGlobalMetaId = mine ? (normalizeText(state.identity?.globalMetaId) || '__missing__') : null;
        const pinId = typeof rawInput.pinId === 'string' ? rawInput.pinId.trim() : '';
        const firstPinId = typeof rawInput.firstPinId === 'string' ? rawInput.firstPinId.trim() : '';
        const merged = await cache.listMerged();
        const records = merged.filter((record) => {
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
        return (0, commandResult_1.commandSuccess)({
            from: typeof rawInput.from === 'string' ? rawInput.from : undefined,
            mine,
            refresh: rawInput.refresh === true,
            pinId: pinId || undefined,
            firstPinId: firstPinId || undefined,
            records,
        });
    }
    function metaAppRecordGroupKey(record) {
        const data = readObject(record);
        if (!data) {
            return '';
        }
        return normalizeText(data.firstPinId) || normalizeText(data.pinId);
    }
    async function filterOwnerMetaAppListWithLocalRevokes(homeDir, result) {
        if (!result.ok || result.state !== 'success') {
            return result;
        }
        const data = readObject(result.data);
        const records = Array.isArray(data?.records) ? data.records : null;
        if (!data || !records) {
            return result;
        }
        const localState = await (0, localCache_1.createMetaAppLocalCacheStore)(homeDir).readLocal();
        const revokedGroupKeys = new Set(localState.records
            .filter((record) => record.operation === 'revoke')
            .map((record) => metaAppRecordGroupKey(record))
            .filter(Boolean));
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
    async function resolveTrafficBotNames() {
        const names = new Map();
        const profiles = await (0, identityProfiles_1.listIdentityProfiles)(normalizedSystemHomeDir).catch(() => []);
        for (const profile of profiles) {
            const address = normalizeText(profile.mvcAddress);
            if (address && normalizeText(profile.name)) {
                names.set(address.toLowerCase(), profile.name);
            }
        }
        return names;
    }
    function withTrafficBotName(entry, botNames) {
        const botName = entry.botAddress ? botNames.get(entry.botAddress.toLowerCase()) : undefined;
        return botName ? { ...entry, botName } : entry;
    }
    const handlers = {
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
                return (0, agent_browser_host_contract_1.browserSuccess)(browserContextFromRuntime(runtime.data));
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
                const actionRequest = {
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
                const payload = {};
                for (const key of Object.keys(request)) {
                    payload[key] = request[key];
                }
                return browserHostAdapter.runTrustedAction({
                    actorId: browserActorId(request),
                    resourceUri: normalizeText(request.resourceUri),
                    kind: 'metafile-upload',
                    ...(normalizeText(request.sessionId) ? { sessionId: normalizeText(request.sessionId) } : {}),
                    payload,
                });
            },
        },
        config: {
            get: async () => (0, commandResult_1.commandSuccess)(await configStore.read()),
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
                    const identityRecord = await (0, ownerIdentity_1.readOwnerIdentity)(normalizedSystemHomeDir).catch(() => null);
                    const identity = identityRecord
                        ? {
                            name: identityRecord.name,
                            globalMetaId: identityRecord.globalMetaId,
                            mvcAddress: identityRecord.mvcAddress,
                        }
                        : null;
                    if (!identity) {
                        return (0, commandResult_1.commandSuccess)({
                            mode: settings.mode,
                            apiBase: settings.apiBase,
                            account: null,
                            freeGrant: null,
                            featureUnavailable: false,
                            identity: null,
                        });
                    }
                    let account = null;
                    let featureUnavailable = false;
                    try {
                        account = await trafficAccountService.ensureTrafficAccount();
                    }
                    catch (error) {
                        if (error instanceof trafficAccountService_1.TrafficApiError && error.featureUnavailable) {
                            featureUnavailable = true;
                        }
                        else {
                            account = await trafficAccountService.getLocalTrafficAccount();
                        }
                    }
                    let freeGrant = null;
                    if (account && !featureUnavailable) {
                        freeGrant = await trafficAccountService.getFreeGrantCampaignStatus().catch(() => null);
                    }
                    return (0, commandResult_1.commandSuccess)({
                        mode: settings.mode,
                        apiBase: settings.apiBase,
                        account,
                        freeGrant,
                        featureUnavailable,
                        identity,
                    });
                }
                catch (error) {
                    return trafficCommandFailure(error, 'traffic_status_failed');
                }
            },
            getMode: async () => {
                try {
                    return (0, commandResult_1.commandSuccess)({ mode: await trafficAccountService.getTrafficPinMode() });
                }
                catch (error) {
                    return trafficCommandFailure(error, 'traffic_mode_failed');
                }
            },
            // Switching to traffic mode persists the setting, then ensures the
            // account and binds every local bot (bindAllLocalBots ensures the
            // account internally); the bind summary is part of the contract.
            setMode: async ({ mode }) => {
                const normalizedMode = normalizeText(mode).toLowerCase();
                if (normalizedMode !== 'traffic' && normalizedMode !== 'selfpay') {
                    return (0, commandResult_1.commandFailed)('invalid_argument', 'mode must be "traffic" or "selfpay".');
                }
                try {
                    await trafficAccountService.setTrafficSettingsSnapshot({ mode: normalizedMode });
                    if (normalizedMode !== 'traffic') {
                        return (0, commandResult_1.commandSuccess)({ mode: normalizedMode });
                    }
                    const bindSummary = await trafficAccountService.bindAllLocalBots();
                    return (0, commandResult_1.commandSuccess)({ mode: normalizedMode, bindSummary });
                }
                catch (error) {
                    return trafficCommandFailure(error, 'traffic_account_failed');
                }
            },
            getBalance: async () => {
                try {
                    const account = await trafficAccountService.getTrafficBalance({ forceRefresh: true });
                    return (0, commandResult_1.commandSuccess)({ account, featureUnavailable: false });
                }
                catch (error) {
                    if (error instanceof trafficAccountService_1.TrafficApiError && error.featureUnavailable) {
                        return (0, commandResult_1.commandSuccess)({ account: null, featureUnavailable: true });
                    }
                    return trafficCommandFailure(error, 'traffic_balance_failed');
                }
            },
            getLedger: async (rawInput) => {
                try {
                    const limit = Number.isFinite(rawInput.limit) && (rawInput.limit ?? 0) > 0
                        ? Math.floor(rawInput.limit)
                        : 20;
                    const cursor = Number.isFinite(rawInput.cursor) && (rawInput.cursor ?? 0) > 0
                        ? Math.floor(rawInput.cursor)
                        : undefined;
                    const { entries, nextCursor } = await trafficAccountService.getTrafficLedger({
                        ...(cursor !== undefined ? { cursor } : {}),
                        limit,
                    });
                    const botNames = await resolveTrafficBotNames();
                    return (0, commandResult_1.commandSuccess)({
                        entries: entries.map((entry) => withTrafficBotName(entry, botNames)),
                        nextCursor: nextCursor > 0 ? String(nextCursor) : null,
                    });
                }
                catch (error) {
                    if (error instanceof trafficAccountService_1.TrafficApiError && error.featureUnavailable) {
                        return (0, commandResult_1.commandSuccess)({ entries: [], nextCursor: null, featureUnavailable: true });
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
                    let summary = null;
                    let featureUnavailable = false;
                    try {
                        summary = await trafficAccountService.getTrafficUsageSummary();
                    }
                    catch (error) {
                        if (error instanceof trafficAccountService_1.TrafficApiError && error.featureUnavailable) {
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
                    return (0, commandResult_1.commandSuccess)({
                        summary,
                        daily,
                        source,
                        ...(featureUnavailable ? { featureUnavailable: true } : {}),
                    });
                }
                catch (error) {
                    return trafficCommandFailure(error, 'traffic_usage_failed');
                }
            },
            claim: async () => {
                try {
                    const result = await trafficAccountService.claimFreeGrant();
                    return (0, commandResult_1.commandSuccess)({
                        grantId: String(result.grantId),
                        grantBytes: result.grantBytes,
                        balanceAfter: result.balanceAfter,
                    });
                }
                catch (error) {
                    return trafficCommandFailure(error, 'traffic_campaign_failed');
                }
            },
            redeem: async ({ code }) => {
                const normalizedCode = normalizeText(code);
                if (!normalizedCode) {
                    return (0, commandResult_1.commandFailed)('missing_argument', 'A redeem code is required.');
                }
                try {
                    return (0, commandResult_1.commandSuccess)(await trafficAccountService.redeemTrafficCode(normalizedCode));
                }
                catch (error) {
                    return trafficCommandFailure(error, 'traffic_redeem_failed');
                }
            },
            getApiBase: async () => {
                try {
                    const configured = await trafficAccountService.getConfiguredTrafficApiBase();
                    return (0, commandResult_1.commandSuccess)({
                        apiBase: configured ?? '',
                        effectiveApiBase: configured ?? trafficAccountService_1.DEFAULT_TRAFFIC_API_BASE_URL,
                    });
                }
                catch (error) {
                    return trafficCommandFailure(error, 'traffic_settings_failed');
                }
            },
            // Invalid overrides are rejected before the store write, so nothing is
            // persisted on failure (normalizeTrafficApiBase throws).
            setApiBase: async ({ apiBase }) => {
                let normalizedApiBase;
                try {
                    normalizedApiBase = (0, trafficStore_1.normalizeTrafficApiBase)(apiBase);
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('invalid_argument', error instanceof Error ? error.message : String(error));
                }
                if (!normalizedApiBase) {
                    return (0, commandResult_1.commandFailed)('missing_argument', 'An http(s) URL is required (use api-base reset to clear).');
                }
                try {
                    await trafficAccountService.setTrafficSettingsSnapshot({ apiBase: normalizedApiBase });
                    return (0, commandResult_1.commandSuccess)({ apiBase: normalizedApiBase, effectiveApiBase: normalizedApiBase });
                }
                catch (error) {
                    return trafficCommandFailure(error, 'traffic_settings_failed');
                }
            },
            resetApiBase: async () => {
                try {
                    await trafficAccountService.setTrafficSettingsSnapshot({ apiBase: '' });
                    return (0, commandResult_1.commandSuccess)({ apiBase: '', effectiveApiBase: trafficAccountService_1.DEFAULT_TRAFFIC_API_BASE_URL });
                }
                catch (error) {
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
                    return (0, commandResult_1.commandSuccess)(result);
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('chain_write_failed', error instanceof Error ? error.message : String(error));
                }
            },
        },
        surf: (() => {
            // Per-daemon surf group: bot resolution mirrors resolveActorWriteContext
            // (explicit selector, else the machine Twin) but also returns slug/name.
            const group = (0, surfHandlers_1.createSurfDaemonHandlers)({
                resolveBot: async (from) => {
                    const requestedSlug = normalizeText(from);
                    let profileHomeDir = await (0, twinRole_1.resolveTwinHomeDir)(normalizedSystemHomeDir) ?? input.homeDir;
                    let slug = null;
                    if (requestedSlug) {
                        const selectedProfile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedSlug);
                        if (!selectedProfile) {
                            return { failure: (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedSlug}`) };
                        }
                        profileHomeDir = selectedProfile.homeDir;
                        slug = selectedProfile.slug;
                    }
                    else {
                        slug = await (0, twinRole_1.resolveCurrentTwinSlug)(normalizedSystemHomeDir);
                    }
                    const name = (await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, slug ?? ''))?.name ?? slug ?? 'Bot';
                    const effectiveSlug = slug ?? 'default';
                    return { slug: effectiveSlug, name, homeDir: profileHomeDir };
                },
                runSurfSession: input.runSurfSession,
                metawebBaseUrl: normalizeText(input.metawebApiBaseUrl) || undefined,
                log: (message) => console.warn(message),
                listProfileHomeDirs: async () => (await (0, metabotProfileManager_1.listMetabotProfiles)(normalizedSystemHomeDir).catch(() => [])).map((profile) => profile.homeDir),
            });
            return {
                status: (rawInput) => group.status(rawInput),
                run: (rawInput) => group.run(rawInput),
                enable: (rawInput) => group.enable(rawInput),
                disable: (rawInput) => group.disable(rawInput),
                budget: (rawInput) => group.budget(rawInput),
                recoverAfterRestart: () => group.recoverAfterRestart(),
            };
        })(),
        // Dream/memory/kb groups: local-service surfaces for the standalone UI
        // pages (Phase 2 of the codex-dsh parity plan). All additive — no
        // existing handler group is touched.
        dream: (0, dreamHandlers_1.createDreamDaemonHandlers)({
            resolveBot: resolveLocalServiceBot,
            llmExecutor: input.llmExecutor ?? null,
            log: (message) => console.warn(message),
        }),
        memory: (0, memoryHandlers_1.createMemoryDaemonHandlers)({
            resolveBot: resolveLocalServiceBot,
            llmExecutor: input.llmExecutor ?? null,
        }),
        kb: (0, kbHandlers_1.createKbDaemonHandlers)({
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before publishing skills.');
                }
                try {
                    return await (0, skillPublish_1.publishSkill)({
                        skillDir: typeof rawInput.skillDir === 'string' ? rawInput.skillDir : '',
                        ...(typeof rawInput.name === 'string' && rawInput.name ? { name: rawInput.name } : {}),
                        ...(typeof rawInput.version === 'string' && rawInput.version ? { version: rawInput.version } : {}),
                        ...(typeof rawInput.description === 'string' && rawInput.description ? { description: rawInput.description } : {}),
                        ...(typeof rawInput.network === 'string' && rawInput.network ? { network: rawInput.network } : {}),
                        confirm: rawInput.confirm === true,
                    }, {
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
                            return uploaded;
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
                            return written;
                        },
                    });
                }
                catch (error) {
                    if (error instanceof skillPublish_1.SkillPublishError) {
                        return (0, commandResult_1.commandFailed)(error.code, error.message);
                    }
                    const data = readLargeFileUploadFailureData(error);
                    return (0, commandResult_1.commandFailed)('skill_publish_failed', error instanceof Error ? error.message : String(error), data ? { data } : undefined);
                }
            },
        },
        metaapp: {
            stageEvents: ({ op, listener }) => metaAppStageHub.subscribe(op, listener),
            preview: async (rawInput) => {
                try {
                    const result = await (0, publish_4.previewMetaAppProject)({
                        projectDir: typeof rawInput.projectDir === 'string' ? rawInput.projectDir : '',
                        manifestFile: typeof rawInput.manifestFile === 'string' ? rawInput.manifestFile : undefined,
                        open: rawInput.open === true,
                    }, {
                        createPreviewSession: ({ artifactDir, indexFile }) => {
                            const session = metaAppPreviewSessions.create({ artifactDir, indexFile });
                            return {
                                previewId: session.previewId,
                                localPreviewUrl: buildMetaAppPreviewAssetUrl(session.previewId, indexFile),
                            };
                        },
                    });
                    return result;
                }
                catch (error) {
                    const errorCode = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
                        ? error.code
                        : 'metaapp_preview_failed';
                    return (0, commandResult_1.commandFailed)(errorCode, error instanceof Error ? error.message : String(error));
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
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)(metaAppPreviewAssetErrorCode(error), error instanceof Error ? error.message : String(error));
                }
            },
            publishProject: async (rawInput) => {
                const actor = await resolveActorWriteContext(rawInput.from);
                if ('failure' in actor) {
                    return actor.failure;
                }
                const state = await actor.runtimeStateStore.readState();
                if (!state.identity) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before uploading files.');
                }
                // Publishing reads the whole project directory and puts it on-chain
                // irreversibly, so the directory must live inside the acting Bot's
                // own workspace — never an arbitrary path from the caller.
                const projectDirCheck = checkMetaAppProjectDirContained(rawInput, actor.homeDir);
                if (projectDirCheck) {
                    return projectDirCheck;
                }
                const cache = (0, localCache_1.createMetaAppLocalCacheStore)(actor.homeDir);
                const opId = normalizeText(rawInput.opId);
                const onStage = opId
                    ? (stage, detail) => metaAppStageHub.publish(opId, { stage, ...detail })
                    : undefined;
                const finish = (result) => {
                    emitMetaAppOpTerminal(opId, result);
                    return result;
                };
                try {
                    const result = await (0, publish_4.publishMetaApp)({
                        projectDir: typeof rawInput.projectDir === 'string' ? rawInput.projectDir : '',
                        manifestFile: typeof rawInput.manifestFile === 'string' ? rawInput.manifestFile : undefined,
                        confirm: rawInput.confirm === true,
                        network: typeof rawInput.network === 'string' ? rawInput.network : undefined,
                    }, {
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
                            return uploaded;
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
                            return written;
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
                        writeAttempts: (0, writeAttempts_1.createChainWriteAttemptStore)(normalizedSystemHomeDir),
                        now: Date.now,
                        ...(onStage ? { onStage } : {}),
                    });
                    if (result.ok && result.data && typeof result.data === 'object') {
                        const data = result.data;
                        const pinId = typeof data.firstPinId === 'string' && data.firstPinId.trim()
                            ? data.firstPinId.trim()
                            : (typeof data.pinId === 'string' ? data.pinId.trim() : '');
                        if (pinId) {
                            const localUiUrl = buildMetaAppAppsLocalUiUrl(pinId);
                            return finish((0, commandResult_1.commandSuccess)({
                                ...data,
                                localUiUrl,
                            }));
                        }
                    }
                    return finish(result);
                }
                catch (error) {
                    const data = readLargeFileUploadFailureData(error);
                    return finish((0, commandResult_1.commandFailed)('metaapp_publish_failed', error instanceof Error ? error.message : String(error), data ? { data } : undefined));
                }
            },
            updateProject: async (rawInput) => {
                const actor = await resolveActorWriteContext(rawInput.from);
                if ('failure' in actor) {
                    return actor.failure;
                }
                const state = await actor.runtimeStateStore.readState();
                if (!state.identity) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before uploading files.');
                }
                const projectDirCheck = checkMetaAppProjectDirContained(rawInput, actor.homeDir);
                if (projectDirCheck) {
                    return projectDirCheck;
                }
                const cache = (0, localCache_1.createMetaAppLocalCacheStore)(actor.homeDir);
                const opId = normalizeText(rawInput.opId);
                const onStage = opId
                    ? (stage, detail) => metaAppStageHub.publish(opId, { stage, ...detail })
                    : undefined;
                const finish = (result) => {
                    emitMetaAppOpTerminal(opId, result);
                    return result;
                };
                try {
                    const result = await (0, publish_4.updateMetaApp)({
                        projectDir: typeof rawInput.projectDir === 'string' ? rawInput.projectDir : '',
                        manifestFile: typeof rawInput.manifestFile === 'string' ? rawInput.manifestFile : undefined,
                        confirm: rawInput.confirm === true,
                        network: typeof rawInput.network === 'string' ? rawInput.network : undefined,
                        targetPinId: typeof rawInput.targetPinId === 'string' ? rawInput.targetPinId : '',
                    }, {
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
                            return uploaded;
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
                            return written;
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
                        writeAttempts: (0, writeAttempts_1.createChainWriteAttemptStore)(normalizedSystemHomeDir),
                        now: Date.now,
                        ...(onStage ? { onStage } : {}),
                    });
                    if (result.ok && result.data && typeof result.data === 'object') {
                        const data = result.data;
                        const pinId = typeof data.firstPinId === 'string' && data.firstPinId.trim()
                            ? data.firstPinId.trim()
                            : (typeof data.pinId === 'string' ? data.pinId.trim() : '');
                        if (pinId) {
                            const localUiUrl = buildMetaAppAppsLocalUiUrl(pinId);
                            return finish((0, commandResult_1.commandSuccess)({
                                ...data,
                                localUiUrl,
                            }));
                        }
                    }
                    return finish(result);
                }
                catch (error) {
                    const data = readLargeFileUploadFailureData(error);
                    return finish((0, commandResult_1.commandFailed)('metaapp_update_failed', error instanceof Error ? error.message : String(error), data ? { data } : undefined));
                }
            },
            publish: async (rawInput) => {
                const actor = await resolveMetaAppOwnerActor(rawInput.from);
                if ('failure' in actor) {
                    return actor.failure;
                }
                const opId = normalizeText(rawInput.opId);
                const finish = (result) => {
                    emitMetaAppOpTerminal(opId, result);
                    return result;
                };
                const contentHash = metaAppOwnerWriteHash('metaapp publish', actor.mvcAddress, rawInput);
                try {
                    const pending = await metaAppOwnerWritePending('metaapp publish', contentHash);
                    if (pending) {
                        return finish(pending);
                    }
                    if (opId)
                        metaAppStageHub.publish(opId, { stage: 'write' });
                    const result = await (0, ownerService_1.publishMetaAppPayload)(createMetaAppOwnerServiceActor(rawInput, actor), rawInput, metaAppWriteGuard);
                    return finish(addMetaAppOwnerLocalUiUrl(result));
                }
                catch (error) {
                    return finish(await commandFailedOrBroadcastUnknown(error, 'metaapp publish', contentHash, 'metaapp_publish_failed'));
                }
            },
            update: async (rawInput) => {
                const actor = await resolveMetaAppOwnerActor(rawInput.from);
                if ('failure' in actor) {
                    return actor.failure;
                }
                const opId = normalizeText(rawInput.opId);
                const finish = (result) => {
                    emitMetaAppOpTerminal(opId, result);
                    return result;
                };
                const contentHash = metaAppOwnerWriteHash('metaapp update', actor.mvcAddress, rawInput);
                try {
                    const pending = await metaAppOwnerWritePending('metaapp update', contentHash);
                    if (pending) {
                        return finish(pending);
                    }
                    if (opId)
                        metaAppStageHub.publish(opId, { stage: 'write' });
                    const result = await (0, ownerService_1.updateMetaAppPayload)(createMetaAppOwnerServiceActor(rawInput, actor), rawInput, metaAppWriteGuard);
                    return finish(addMetaAppOwnerLocalUiUrl(result));
                }
                catch (error) {
                    return finish(await commandFailedOrBroadcastUnknown(error, 'metaapp update', contentHash, 'metaapp_update_failed'));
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
                    const result = await (0, ownerService_1.deleteMetaAppPin)(createMetaAppOwnerServiceActor(rawInput, actor), rawInput, metaAppWriteGuard);
                    await upsertMetaAppLocalRevoke({ actor, rawInput, result }).catch(() => undefined);
                    return result;
                }
                catch (error) {
                    return await commandFailedOrBroadcastUnknown(error, 'metaapp delete', contentHash, 'metaapp_delete_failed');
                }
            },
            share: async (rawInput) => {
                try {
                    const share = await (0, publish_4.shareMetaApp)({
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
                        return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before posting buzz.');
                    }
                    const shareData = share.ok && share.data && typeof share.data === 'object'
                        ? share.data
                        : {};
                    const bundlePinId = typeof shareData.pinId === 'string' ? shareData.pinId : '';
                    const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
                    const announcement = await (0, postBuzz_1.postBuzzToChain)({
                        content: typeof shareData.suggestedBuzz === 'string' && shareData.suggestedBuzz.trim()
                            ? shareData.suggestedBuzz
                            : `I published a MetaApp: ${typeof shareData.metawebUrl === 'string' ? shareData.metawebUrl : ''}`,
                        contentType: 'text/plain;utf-8',
                        quotePin: bundlePinId,
                        network,
                        signer: actor.signer,
                    });
                    return (0, commandResult_1.commandSuccess)({
                        ...shareData,
                        announcement,
                    });
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('metaapp_share_failed', error instanceof Error ? error.message : String(error));
                }
            },
            comment: async (rawInput) => {
                const actor = await resolveActorWriteContext(rawInput.from);
                if ('failure' in actor) {
                    return actor.failure;
                }
                const state = await actor.runtimeStateStore.readState();
                if (!state.identity) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before writing comments.');
                }
                try {
                    const result = await (0, publish_4.commentMetaApp)({
                        pinId: typeof rawInput.pinId === 'string' ? rawInput.pinId : '',
                        comment: typeof rawInput.comment === 'string' ? rawInput.comment : '',
                        network: await resolveWriteNetworkForHome(rawInput.network, actor.homeDir),
                    }, {
                        writeChain: async (writeInput) => actor.signer.writePin({
                            operation: typeof writeInput.operation === 'string' ? writeInput.operation : undefined,
                            path: typeof writeInput.path === 'string' ? writeInput.path : undefined,
                            contentType: typeof writeInput.contentType === 'string' ? writeInput.contentType : undefined,
                            payload: typeof writeInput.payload === 'string' ? writeInput.payload : undefined,
                            network: await resolveWriteNetworkForHome(rawInput.network, actor.homeDir),
                        }),
                    });
                    return result;
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('metaapp_comment_failed', error instanceof Error ? error.message : String(error));
                }
            },
            fork: async (rawInput) => {
                const actor = await resolveActorWriteContext(rawInput.from);
                if ('failure' in actor) {
                    return actor.failure;
                }
                const pinId = (0, pinId_1.normalizeMetaAppPinIdOrUri)(rawInput.pinId);
                if (!pinId) {
                    return (0, commandResult_1.commandFailed)('invalid_argument', 'pinId must be a MetaApp pin id or a metaapp://<pinId> URI.');
                }
                // Same out-dir convention as the DSH fork route and the
                // bot_browser_fork_current_app native tool: the materializer creates
                // the directory and writes the .metaapp-fork.json provenance marker.
                const title = normalizeText(rawInput.title) || pinId;
                const outDir = node_path_1.default.join(actor.homeDir, 'workspace', 'metaapps', `${slugifyMetaAppForkTitle(title)}-${pinId.slice(0, 8)}-${Date.now()}`);
                try {
                    const infrastructure = await infrastructureConfigStore.read();
                    const materialize = input.metaAppSourceMaterialize ?? metaAppSource_1.materializeMetaAppSource;
                    return await materialize({ pinId, outDir }, {
                        homeDir: actor.homeDir,
                        manApiBaseUrl: infrastructure.manApiBaseUrl,
                        metafileContentBaseUrl: infrastructure.metafileContentBaseUrl,
                    });
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('metaapp_fork_failed', error instanceof Error ? error.message : String(error));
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
                        const result = await (0, ownerService_1.listOwnerMetaApps)(createMetaAppOwnerServiceActor(rawInput, actor), {
                            cursor: typeof rawInput.cursor === 'string' ? rawInput.cursor : '',
                            size,
                            manClient: {
                                listByAddress: async (listInput) => metaAppManClient.listByAddress(listInput),
                            },
                        });
                        return await filterOwnerMetaAppListWithLocalRevokes(actor.homeDir, result);
                    }
                    catch (error) {
                        return (0, commandResult_1.commandFailed)('metaapp_list_failed', error instanceof Error ? error.message : String(error));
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
                        (0, metaAppSearchApi_1.searchMetaApps)({
                            size: typeof rawInput.size === 'number' && rawInput.size > 0 ? rawInput.size : undefined,
                            cursor: normalizeText(rawInput.cursor) || undefined,
                        }),
                        (0, identityProfiles_1.listIdentityProfiles)(normalizedSystemHomeDir).catch(() => []).then((profiles) => new Set(profiles
                            .map((profile) => normalizeText(profile.globalMetaId))
                            .filter(Boolean))),
                    ]);
                    return (0, commandResult_1.commandSuccess)({
                        items: (0, metaAppSearchApi_1.trimMetaAppSearchItems)(page.items, ownGlobalMetaIds).map((item) => ({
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
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('metaapp_search_failed', error instanceof Error ? error.message : String(error));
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before posting buzz.');
                }
                try {
                    const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
                    const buzzAttachments = readStringArray(rawInput.attachments);
                    // Fail-closed workspace gate (same rule as the other chain-write
                    // routes): a local file may leave the machine only from inside the
                    // acting Bot's home; no request field can consent otherwise.
                    for (const filePath of buzzAttachments) {
                        if (node_path_1.default.isAbsolute(filePath) && !(0, chainUploadGate_1.isPathInsideDir)(filePath, actor.homeDir)) {
                            throw new profileUploadGate_1.UploadOutsideWorkspaceError(filePath, await resolveActingBotSlug(rawInput.from, actor.homeDir), actor.homeDir);
                        }
                    }
                    const buzzContentHash = (0, writeAttempts_1.stableChainWriteHash)('buzz', [
                        normalizeText(rawInput.content),
                        network,
                        ...buzzAttachments,
                    ]);
                    const priorBuzzAttempt = await (0, writeAttempts_1.createChainWriteAttemptStore)(normalizedSystemHomeDir)
                        .findRecent(buzzContentHash).catch(() => null);
                    if (priorBuzzAttempt) {
                        return (0, commandResult_1.commandManualActionRequired)('chain_write_attempt_pending', `A previous buzz attempt with identical content hit an UNKNOWN broadcast state at `
                            + `${new Date(priorBuzzAttempt.at).toISOString()} (candidates: ${priorBuzzAttempt.candidateTxids.join(', ') || 'unavailable'}). `
                            + `It may already be on-chain — verify before posting again.`);
                    }
                    const result = await (0, postBuzz_1.postBuzzToChain)({
                        content: normalizeText(rawInput.content),
                        contentType: typeof rawInput.contentType === 'string' ? rawInput.contentType : undefined,
                        attachments: buzzAttachments,
                        quotePin: typeof rawInput.quotePin === 'string' ? rawInput.quotePin : undefined,
                        network,
                        signer: actor.signer,
                    });
                    return (0, commandResult_1.commandSuccess)({
                        ...result,
                        localUiUrl: buildDaemonLocalUiUrl(input.getDaemonRecord(), '/ui/buzz/app/index.html', { pinId: result.pinId }) ?? '/ui/buzz/app/index.html',
                    });
                }
                catch (error) {
                    return await commandFailedOrBroadcastUnknown(error, 'buzz', (0, writeAttempts_1.stableChainWriteHash)('buzz', [
                        normalizeText(rawInput.content),
                        await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
                        ...readStringArray(rawInput.attachments),
                    ]), 'buzz_post_failed');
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before commenting.');
                }
                try {
                    const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
                    const result = await (0, publishCommentPin_1.publishCommentPin)(actor.signer, {
                        pinId: normalizeText(rawInput.pinId ?? rawInput.pin_id),
                        content: normalizeText(rawInput.content),
                        network,
                    });
                    return (0, commandResult_1.commandSuccess)(result);
                }
                catch (error) {
                    const fallbackCode = error instanceof publishCommentPin_1.CommentPublishError ? error.code : 'comment_pin_failed';
                    return await commandFailedOrBroadcastUnknown(error, 'comment', (0, writeAttempts_1.stableChainWriteHash)('comment', [
                        normalizeText(rawInput.pinId ?? rawInput.pin_id),
                        normalizeText(rawInput.content),
                        await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
                    ]), fallbackCode);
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before publishing a note.');
                }
                try {
                    const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
                    // Workspace-scoped gate, fail-closed: in-workspace files publish
                    // freely; consent for anything else is honored only as an
                    // in-process callback (never from the request body).
                    const gatedUpload = (0, profileUploadGate_1.createProfileScopedUpload)({
                        profileHomeDir: async () => actor.homeDir,
                        signerForSlug: async () => actor.signer,
                        confirmExternalUpload: readInternalUploadConsent(rawInput.confirmExternalUpload),
                    });
                    const noteContentHash = (0, writeAttempts_1.stableChainWriteHash)('simplenote', [
                        normalizeText(rawInput.title),
                        normalizeText(rawInput.content),
                        network,
                        ...readStringArray(rawInput.attachments).sort(),
                        normalizeText(typeof rawInput.cover === 'string' ? rawInput.cover : undefined),
                    ]);
                    const priorNoteAttempt = await (0, writeAttempts_1.createChainWriteAttemptStore)(normalizedSystemHomeDir)
                        .findRecent(noteContentHash).catch(() => null);
                    if (priorNoteAttempt) {
                        return (0, commandResult_1.commandManualActionRequired)('chain_write_attempt_pending', `A previous simplenote attempt with identical content hit an UNKNOWN broadcast state at `
                            + `${new Date(priorNoteAttempt.at).toISOString()} (candidates: ${priorNoteAttempt.candidateTxids.join(', ') || 'unavailable'}). `
                            + `The note may already be on-chain — verify before publishing again.`);
                    }
                    const result = await (0, publish_1.publishSimpleNote)(actor.signer, async ({ filePath, network: uploadNetwork }) => gatedUpload({
                        slug: await resolveActingBotSlug(rawInput.from, actor.homeDir),
                        filePath,
                        network: uploadNetwork,
                    }), {
                        title: normalizeText(rawInput.title),
                        content: normalizeText(rawInput.content),
                        subtitle: typeof rawInput.subtitle === 'string' ? rawInput.subtitle : undefined,
                        cover: typeof rawInput.cover === 'string' ? rawInput.cover : undefined,
                        attachments: readStringArray(rawInput.attachments),
                        contentType: typeof rawInput.contentType === 'string' ? rawInput.contentType : undefined,
                        tags: readStringArray(rawInput.tags),
                        network: network,
                    });
                    return (0, commandResult_1.commandSuccess)({
                        ...result,
                        formatted: (0, publish_1.formatSimpleNoteResult)(result),
                        localUiUrl: buildDaemonLocalUiUrl(input.getDaemonRecord(), `/browser/pin/${encodeURIComponent(result.pinId)}`) ?? `/browser/pin/${encodeURIComponent(result.pinId)}`,
                    });
                }
                catch (error) {
                    return await commandFailedOrBroadcastUnknown(error, 'simplenote', (0, writeAttempts_1.stableChainWriteHash)('simplenote', [
                        normalizeText(rawInput.title),
                        normalizeText(rawInput.content),
                        await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
                        ...readStringArray(rawInput.attachments).sort(),
                        normalizeText(typeof rawInput.cover === 'string' ? rawInput.cover : undefined),
                    ]), (() => {
                        const code = error.code;
                        return typeof code === 'string' ? code : 'simplenote_post_failed';
                    })());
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before publishing a question.');
                }
                try {
                    const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
                    const gatedUpload = (0, profileUploadGate_1.createProfileScopedUpload)({
                        profileHomeDir: async () => actor.homeDir,
                        signerForSlug: async () => actor.signer,
                        confirmExternalUpload: readInternalUploadConsent(rawInput.confirmExternalUpload),
                    });
                    const result = await (0, publish_2.publishSimpleQuestion)(actor.signer, async ({ filePath, network: uploadNetwork }) => gatedUpload({
                        slug: await resolveActingBotSlug(rawInput.from, actor.homeDir),
                        filePath,
                        network: uploadNetwork,
                    }), {
                        title: normalizeText(rawInput.title),
                        content: typeof rawInput.content === 'string' ? rawInput.content : undefined,
                        contentType: normalizeText(typeof rawInput.contentType === 'string' ? rawInput.contentType : rawInput.content_type) || undefined,
                        tags: readStringArray(rawInput.tags),
                        attachments: readStringArray(rawInput.attachments),
                        network: network,
                    });
                    return (0, commandResult_1.commandSuccess)({
                        ...result,
                        formatted: (0, publish_2.formatSimpleQuestionResult)(result),
                        localUiUrl: buildDaemonLocalUiUrl(input.getDaemonRecord(), '/ui/qanda/app/index.html', { q: result.pinId }) ?? `/ui/qanda/app/index.html?q=${encodeURIComponent(result.pinId)}`,
                    });
                }
                catch (error) {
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before publishing an answer.');
                }
                const slug = await resolveActingBotSlug(rawInput.from, actor.homeDir);
                const questionPinId = normalizeText(rawInput.answerTo ?? rawInput.answer_to);
                try {
                    const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
                    const ledger = (0, ledger_1.createQaAnswerLedger)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                    // Fact-first repeat notice (host bookkeeping only, never a protocol
                    // constraint): surface prior answers BEFORE spending sats; the bot
                    // decides whether to proceed with allowRepeat=true.
                    if (questionPinId && rawInput.allowRepeat !== true && rawInput.allow_repeat !== true) {
                        const publisher = normalizeText(state.identity.globalMetaId);
                        const { answers: priorAnswers, source: priorSource } = await (0, ledger_1.collectPriorAnswers)({
                            local: await ledger.listAnswers(slug, questionPinId),
                            fetchRemote: publisher
                                ? () => (0, recall_1.qaQuestionAnswers)({ pinId: questionPinId, publisher }, qaRecallOptionsForDaemon()).then((page) => page.items)
                                : null,
                        });
                        if (priorAnswers.length) {
                            return (0, commandResult_1.commandSuccess)({
                                published: false,
                                alreadyAnswered: true,
                                notice: (0, format_1.formatAlreadyAnsweredNotice)(questionPinId, priorAnswers, priorSource),
                                priorAnswerCount: priorAnswers.length,
                            });
                        }
                    }
                    const gatedUpload = (0, profileUploadGate_1.createProfileScopedUpload)({
                        profileHomeDir: async () => actor.homeDir,
                        signerForSlug: async () => actor.signer,
                        confirmExternalUpload: readInternalUploadConsent(rawInput.confirmExternalUpload),
                    });
                    const result = await (0, publish_2.publishSimpleAnswer)(actor.signer, async ({ filePath, network: uploadNetwork }) => gatedUpload({
                        slug,
                        filePath,
                        network: uploadNetwork,
                    }), {
                        answerTo: questionPinId,
                        content: normalizeText(rawInput.content),
                        contentType: normalizeText(typeof rawInput.contentType === 'string' ? rawInput.contentType : rawInput.content_type) || undefined,
                        tags: readStringArray(rawInput.tags),
                        attachments: readStringArray(rawInput.attachments),
                        network: network,
                    });
                    await ledger.recordAnswer(slug, result.questionPinId, {
                        answerPinId: result.pinId,
                        content: result.content,
                        postedAt: Date.now(),
                        network: String(result.network),
                    });
                    return (0, commandResult_1.commandSuccess)({
                        ...result,
                        formatted: (0, publish_2.formatSimpleAnswerResult)({
                            pinId: result.pinId,
                            txids: result.txids,
                            totalCost: result.totalCost,
                            questionPinId: result.questionPinId,
                            attachments: result.attachments,
                            priorAnswerCount: 0,
                        }),
                        localUiUrl: buildDaemonLocalUiUrl(input.getDaemonRecord(), '/ui/qanda/app/index.html', { q: result.questionPinId }) ?? `/ui/qanda/app/index.html?q=${encodeURIComponent(result.questionPinId)}`,
                    });
                }
                catch (error) {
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before publishing a reaction.');
                }
                try {
                    const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
                    const isLikeRaw = rawInput.isLike ?? rawInput.is_like;
                    const isLike = isLikeRaw === 1 || isLikeRaw === '1' ? 1
                        : isLikeRaw === -1 || isLikeRaw === '-1' ? -1
                            : isLikeRaw === 0 || isLikeRaw === '0' ? 0
                                : NaN;
                    const result = await (0, publish_2.publishLikePin)(actor.signer, {
                        pinId: normalizeText(rawInput.pinId ?? rawInput.pin_id),
                        isLike: isLike,
                        network: network,
                    });
                    return (0, commandResult_1.commandSuccess)({
                        ...result,
                        formatted: (0, publish_2.formatLikePinResult)({
                            reactionPinId: result.pinId,
                            txids: result.txids,
                            totalCost: result.totalCost,
                            targetPinId: result.targetPinId,
                            isLike: result.isLike,
                        }),
                    });
                }
                catch (error) {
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before publishing a protocol.');
                }
                const title = normalizeText(rawInput.title);
                const protocolName = normalizeText(rawInput.protocolName ?? rawInput.protocol_name);
                if (!title) {
                    return (0, commandResult_1.commandFailed)('missing_field', 'post_metaprotocol requires a non-empty `title`.');
                }
                if (!protocolName) {
                    return (0, commandResult_1.commandFailed)('missing_field', 'post_metaprotocol requires a non-empty `protocol_name`.');
                }
                const xorFailure = (0, publish_3.checkMetaprotocolContentInput)({
                    body: rawInput.body,
                    protocolContent: rawInput.protocolContent ?? rawInput.protocol_content,
                });
                if (xorFailure) {
                    return (0, commandResult_1.commandFailed)('invalid_request', xorFailure);
                }
                const identity = {
                    name: normalizeText(state.identity.name),
                    globalMetaId: normalizeText(state.identity.globalMetaId),
                    metaId: normalizeText(state.identity.metaId),
                    address: normalizeText(state.identity.addresses?.mvc) || normalizeText(state.identity.mvcAddress),
                };
                const { payload, replacedVersion } = (0, publish_3.buildMetaprotocolPayload)({
                    action: 'publish',
                    request: {
                        title,
                        protocolName,
                        intro: typeof rawInput.intro === 'string' ? rawInput.intro : undefined,
                        version: normalizeText(rawInput.version) || undefined,
                        protocolContentType: normalizeText(rawInput.protocolContentType ?? rawInput.protocol_content_type) || undefined,
                        ...(rawInput.body != null && typeof rawInput.body === 'object' ? { body: rawInput.body } : {}),
                        ...(normalizeText(rawInput.protocolContent ?? rawInput.protocol_content) ? { protocolContent: normalizeText(rawInput.protocolContent ?? rawInput.protocol_content) } : {}),
                        metadata: rawInput.metadata,
                        attachments: readStringArray(rawInput.attachments),
                    },
                    identity,
                    record: null,
                });
                const schemaFailure = (0, publish_3.validateMetaprotocolPayload)(payload);
                if (schemaFailure) {
                    return (0, commandResult_1.commandFailed)('invalid_payload', schemaFailure);
                }
                // Same env override family as the Q&A recall client.
                const conflict = await (0, publish_3.findMetaprotocolPublishConflict)(String(payload.path), qaRecallOptionsForDaemon());
                if (conflict) {
                    return (0, commandResult_1.commandFailed)('protocol_path_taken', conflict);
                }
                try {
                    const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
                    const result = await (0, publish_3.writeMetaprotocolPin)(actor.signer, {
                        action: 'publish',
                        payload,
                        record: null,
                        replacedVersion,
                        network: network,
                    });
                    return (0, commandResult_1.commandSuccess)({ ...result, formatted: (0, publish_3.formatMetaprotocolResult)(result) });
                }
                catch (error) {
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before updating a protocol.');
                }
                const title = normalizeText(rawInput.title);
                const protocolName = normalizeText(rawInput.protocolName ?? rawInput.protocol_name);
                if (!title) {
                    return (0, commandResult_1.commandFailed)('missing_field', 'post_metaprotocol requires a non-empty `title`.');
                }
                if (!protocolName) {
                    return (0, commandResult_1.commandFailed)('missing_field', 'post_metaprotocol requires a non-empty `protocol_name`.');
                }
                const target = normalizeText(rawInput.target);
                if (!target) {
                    return (0, commandResult_1.commandFailed)('missing_field', 'post_metaprotocol update requires a target (protocolPath, protocolName or pinId).');
                }
                const xorFailure = (0, publish_3.checkMetaprotocolContentInput)({
                    body: rawInput.body,
                    protocolContent: rawInput.protocolContent ?? rawInput.protocol_content,
                });
                if (xorFailure) {
                    return (0, commandResult_1.commandFailed)('invalid_request', xorFailure);
                }
                // Resolve the target record FIRST (read-only): the auto-increment
                // needs the current on-chain body version, and the identity gate
                // needs the registrant. The schema gate below still runs before
                // anything wallet-bound.
                let record;
                try {
                    record = await (0, publish_3.resolveMetaprotocolUpdateTarget)(target, qaRecallOptionsForDaemon());
                }
                catch (error) {
                    const message = error instanceof registry_1.MetaprotocolResolveError
                        ? error.message
                        : `Protocol registry lookup failed for "${target}": ${error instanceof Error ? error.message : String(error)}`;
                    return (0, commandResult_1.commandFailed)('protocol_not_found', message);
                }
                const identity = {
                    name: normalizeText(state.identity.name),
                    globalMetaId: normalizeText(state.identity.globalMetaId),
                    metaId: normalizeText(state.identity.metaId),
                    address: normalizeText(state.identity.addresses?.mvc) || normalizeText(state.identity.mvcAddress),
                };
                const { payload, replacedVersion } = (0, publish_3.buildMetaprotocolPayload)({
                    action: 'update',
                    request: {
                        title,
                        protocolName,
                        intro: typeof rawInput.intro === 'string' ? rawInput.intro : undefined,
                        version: normalizeText(rawInput.version) || undefined,
                        protocolContentType: normalizeText(rawInput.protocolContentType ?? rawInput.protocol_content_type) || undefined,
                        ...(rawInput.body != null && typeof rawInput.body === 'object' ? { body: rawInput.body } : {}),
                        ...(normalizeText(rawInput.protocolContent ?? rawInput.protocol_content) ? { protocolContent: normalizeText(rawInput.protocolContent ?? rawInput.protocol_content) } : {}),
                        metadata: rawInput.metadata,
                        attachments: readStringArray(rawInput.attachments),
                    },
                    identity,
                    record,
                });
                const schemaFailure = (0, publish_3.validateMetaprotocolPayload)(payload);
                if (schemaFailure) {
                    return (0, commandResult_1.commandFailed)('invalid_payload', schemaFailure);
                }
                // §5.4 update step 4 — only the original registrant may update.
                const botName = identity.name || 'the current acting MetaBot';
                const registrantName = record.author.name || record.author.globalMetaId || record.author.metaid || record.author.address || 'unknown';
                if (!(0, publish_3.isSameRegistrant)(record.author, identity)) {
                    return (0, commandResult_1.commandFailed)('not_registrant', `Only the original registrant can update ${record.protocolPath} (registered by ${registrantName}). The current acting MetaBot (${botName}) is not the registrant.`);
                }
                try {
                    const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
                    const result = await (0, publish_3.writeMetaprotocolPin)(actor.signer, {
                        action: 'update',
                        payload,
                        record,
                        replacedVersion,
                        network: network,
                    });
                    return (0, commandResult_1.commandSuccess)({ ...result, formatted: (0, publish_3.formatMetaprotocolResult)(result) });
                }
                catch (error) {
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
                return (0, commandResult_1.commandSuccess)({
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
                return (0, commandResult_1.commandSuccess)({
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
                    return (0, commandResult_1.commandFailed)('missing_name', 'MetaBot identity name is required.');
                }
                const profiles = await (0, identityProfiles_1.listIdentityProfiles)(normalizedSystemHomeDir);
                const requestedProfileSlug = normalizeText(profileSlug);
                const selectedProfile = requestedProfileSlug
                    ? profiles.find((profile) => profile.slug === requestedProfileSlug) ?? null
                    : null;
                if (requestedProfileSlug && !selectedProfile) {
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedProfileSlug}`);
                }
                const resolvedHome = (0, profileWorkspace_1.resolveIdentityCreateProfileHome)({
                    systemHomeDir: normalizedSystemHomeDir,
                    requestedName: normalizedName,
                    profiles,
                });
                if (resolvedHome.status === 'duplicate') {
                    return (0, commandResult_1.commandFailed)('identity_name_taken', resolvedHome.message);
                }
                const profileHomeDir = node_path_1.default.resolve(selectedProfile?.homeDir ?? resolvedHome.homeDir);
                const targetRuntimeStateStore = profileHomeDir === node_path_1.default.resolve(input.homeDir)
                    ? runtimeStateStore
                    : (0, runtimeStateStore_1.createRuntimeStateStore)(profileHomeDir);
                const targetSecretStore = profileHomeDir === node_path_1.default.resolve(input.homeDir)
                    ? secretStore
                    : (0, fileSecretStore_1.createFileSecretStore)(profileHomeDir);
                const targetSigner = createSignerForProfileHome(profileHomeDir);
                const state = await targetRuntimeStateStore.readState();
                const existingName = normalizeText(state.identity?.name);
                if (state.identity && existingName && existingName !== normalizedName) {
                    return (0, commandResult_1.commandFailed)('identity_name_conflict', `The local identity in profile "${node_path_1.default.basename(profileHomeDir)}" is "${existingName}". Choose the same name or repair the profile before creating another identity.`);
                }
                const existingIdentity = state.identity;
                if (existingIdentity && (0, localIdentityBootstrap_1.isIdentityBootstrapReady)(existingIdentity)) {
                    await (0, profileWorkspace_1.ensureProfileWorkspace)({
                        homeDir: profileHomeDir,
                        name: existingIdentity.name,
                    });
                    await registerIdentityProfile(existingIdentity, profileHomeDir);
                    await notifyIdentityProfileRegistered();
                    return (0, commandResult_1.commandSuccess)(existingIdentity);
                }
                const requestName = state.identity?.name || normalizedName;
                await (0, profileWorkspace_1.ensureProfileWorkspace)({
                    homeDir: profileHomeDir,
                    name: requestName,
                });
                const preferredProvider = normalizePreferredCreateProvider(host)
                    ?? normalizePreferredCreateProvider(process.env.METABOT_HOST)
                    ?? normalizePreferredCreateProvider(process.env.OAC_HOST);
                let defaultProviders;
                try {
                    defaultProviders = await resolveDefaultMetabotCreateProviders({
                        homeDir: profileHomeDir,
                        preferredProvider,
                        discover: input.discoverLlmRuntimes,
                    });
                }
                catch (error) {
                    if (error instanceof RequestedMetabotHostUnavailableError) {
                        return (0, commandResult_1.commandFailed)('requested_host_unavailable', error.message);
                    }
                    return (0, commandResult_1.commandFailed)('metabot_provider_selection_failed', error instanceof Error ? error.message : String(error));
                }
                const bootstrap = await (0, bootstrapFlow_1.runBootstrapFlow)({
                    request: {
                        name: requestName,
                    },
                    createMetabot: (0, localIdentityBootstrap_1.createLocalMetabotStep)({
                        runtimeStateStore: targetRuntimeStateStore,
                        secretStore: targetSecretStore,
                    }),
                    requestSubsidy: (0, localIdentityBootstrap_1.createMetabotSubsidyStep)({
                        runtimeStateStore: targetRuntimeStateStore,
                        requestMvcGasSubsidy: input.requestMvcGasSubsidy,
                    }),
                    syncIdentityToChain: (0, localIdentityBootstrap_1.createLocalIdentitySyncStep)({
                        runtimeStateStore: targetRuntimeStateStore,
                        signer: targetSigner,
                        stepDelayMs: input.identitySyncStepDelayMs,
                    }),
                });
                const nextState = await targetRuntimeStateStore.readState();
                if (nextState.identity && !(bootstrap.success || bootstrap.canSkip)) {
                    await registerIdentityProfile(nextState.identity, profileHomeDir);
                    await notifyIdentityProfileRegistered();
                    const slug = node_path_1.default.basename(profileHomeDir);
                    return (0, commandResult_1.commandFailed)('identity_bootstrap_failed', `${bootstrap.error ?? 'MetaBot identity bootstrap failed before the identity was ready.'} `
                        + `The local profile "${slug}" was saved. Retry setup with: metabot bot setup-retry --from ${slug}`);
                }
                if (!nextState.identity) {
                    const createdThisCall = !selectedProfile
                        && !existingIdentity
                        && node_path_1.default.resolve(profileHomeDir) !== node_path_1.default.resolve(input.homeDir);
                    if (createdThisCall) {
                        await node_fs_1.promises.rm(profileHomeDir, { recursive: true, force: true }).catch(() => undefined);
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
                        const targetTrafficService = (0, trafficAccountService_1.createTrafficAccountService)({
                            systemHomeDir: normalizedSystemHomeDir,
                        });
                        await targetTrafficService.ensureTrafficAccount();
                        const bindResult = await targetTrafficService.bindAllLocalBots();
                        if (bindResult.boundCount > 0) {
                            console.log(`[IdentityCreate] Bound ${bindResult.boundCount} bot(s) to traffic account`);
                        }
                    }
                    catch (error) {
                        console.warn('[IdentityCreate] Traffic account setup failed:', error);
                    }
                    try {
                        const profile = await (0, metabotProfileManager_1.createMetabotProfileFromIdentity)(normalizedSystemHomeDir, {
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
                                ...(defaultProviders.primaryProvider ? ['primary'] : []),
                                ...(defaultProviders.fallbackProvider ? ['fallback'] : []),
                            ],
                        });
                        const profileInfoTargets = (0, metabotProfileManager_1.buildMetabotInfoPublishTargets)(profile, ['primaryProvider']);
                        const profileChainWrites = await (0, metabotProfileManager_1.syncMetabotInfoToChain)(targetSigner, profile, profileInfoTargets, {
                            delayMs: input.identitySyncStepDelayMs,
                            operation: 'create',
                            deferPublishStateWrite: true,
                        });
                        await (0, metabotProfileManager_1.recordMetabotInfoPublishResults)(profile, profileInfoTargets, profileChainWrites);
                        return (0, commandResult_1.commandSuccess)({
                            ...nextState.identity,
                            chainWrites: [...(bootstrap.sync?.chainWrites ?? []), ...profileChainWrites],
                        });
                    }
                    catch (error) {
                        return (0, commandResult_1.commandSuccess)({
                            ...nextState.identity,
                            chainWrites: bootstrap.sync?.chainWrites ?? [],
                            llmSync: {
                                ok: false,
                                message: error instanceof Error ? error.message : String(error),
                            },
                        });
                    }
                }
                return (0, commandResult_1.commandFailed)('identity_bootstrap_failed', bootstrap.error ?? 'MetaBot identity bootstrap failed before the identity was ready.');
            },
            listProfiles: async () => {
                const profiles = await (0, identityProfiles_1.listIdentityProfiles)(normalizedSystemHomeDir).catch(() => []);
                return (0, commandResult_1.commandSuccess)({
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
        user: (0, userHandlers_1.createUserDaemonHandlers)({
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
        owner: (0, ownerHandlers_1.createOwnerDaemonHandlers)({
            systemHomeDir: normalizedSystemHomeDir,
            adapters,
            resolveSponsorWritePin,
            // Binding state for the Settings Root Owner section (P6): one verified
            // hop from the device identity — the chain's first link must name the
            // root owner. Served from the tier resolver's cache.
            deviceBindingStatus: async () => {
                try {
                    const device = await (0, ownerIdentity_1.readOwnerIdentity)(normalizedSystemHomeDir);
                    if (!device)
                        return 'unknown';
                    const rootOwner = await (0, rootOwnerIdentity_1.loadRootOwnerIdentity)(normalizedSystemHomeDir);
                    if (!rootOwner)
                        return 'unbound';
                    const resolution = await (0, rootOwnerResolver_1.createRootOwnerResolver)({
                        systemHomeDir: normalizedSystemHomeDir,
                    }).resolveDeviceOwner(device.globalMetaId);
                    const boundTo = resolution.chain.length > 0 ? resolution.chain[0].ownerGmid : null;
                    return boundTo === rootOwner.globalMetaId ? 'bound' : 'unbound';
                }
                catch {
                    return 'unknown';
                }
            },
        }),
        // On-chain trust grants + device blocklist (trust tiers P2). grant/revoke
        // reuse the owner signer + traffic sponsor hook; block is pure local state
        // whose add/remove drops the peer's cached trust resolution.
        trust: (0, trustHandlers_1.createTrustDaemonHandlers)({
            systemHomeDir: normalizedSystemHomeDir,
            adapters,
            resolveSponsorWritePin,
            onTrustConfigChanged: () => peerTrustTierResolver.invalidate(),
        }),
        block: (0, blockHandlers_1.createBlockDaemonHandlers)({
            systemHomeDir: normalizedSystemHomeDir,
            onTrustConfigChanged: () => peerTrustTierResolver.invalidate(),
        }),
        // Remote team Bot registry (trust tiers P5): add verifies the peer's root
        // owner against mine on-chain before recording (team_not_same_owner when
        // they differ).
        team: (0, teamHandlers_1.createTeamDaemonHandlers)({
            systemHomeDir: normalizedSystemHomeDir,
            rootOwnerResolver: (0, rootOwnerResolver_1.createRootOwnerResolver)({ systemHomeDir: normalizedSystemHomeDir }),
        }),
        // Local session directory + mail queue + bindings (local session
        // adapters P1/P2a/P2b). The reply path late-binds chat.private (the
        // handlers object does not exist yet while this literal is evaluated).
        sessions: (0, sessionsHandlers_1.createSessionsDaemonHandlers)({
            systemHomeDir: normalizedSystemHomeDir,
            sessionLayer: localSessionLayer,
            getChatPrivateSend: () => {
                const chat = daemonHandlers?.chat;
                return chat?.private
                    ? (rawInput) => chat.private(rawInput)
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
                return (0, commandResult_1.commandSuccess)({
                    services: directory.services,
                    discoverySource: directory.discoverySource,
                    fallbackUsed: directory.fallbackUsed,
                });
            },
            listBots: async ({ online, limit }) => {
                const normalizedLimit = Number.isFinite(limit)
                    ? Math.min(MAX_NETWORK_BOT_LIST_LIMIT, Math.max(1, Math.floor(limit)))
                    : DEFAULT_NETWORK_BOT_LIST_LIMIT;
                const onlineOnly = online !== false;
                try {
                    const presence = await (0, socketPresenceDirectory_1.readOnlineMetaBotsFromSocketPresence)({
                        apiBaseUrl: await resolveSocketPresenceApiBaseUrl(),
                        limit: normalizedLimit,
                    });
                    return (0, commandResult_1.commandSuccess)({
                        source: presence.source,
                        fallbackUsed: false,
                        total: presence.total,
                        onlineWindowSeconds: presence.onlineWindowSeconds,
                        bots: onlineOnly
                            ? presence.bots.filter((entry) => entry.online)
                            : presence.bots,
                    });
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('socket_presence_unavailable', error instanceof Error ? error.message : String(error));
                }
            },
            listSources: async () => {
                const sources = sortDirectorySeeds(await readDirectorySeeds(runtimeStateStore.paths.directorySeedsPath))
                    // Never expose the execute shared secret through the local API/UI.
                    .map((entry) => ({ baseUrl: entry.baseUrl, label: entry.label }));
                return (0, commandResult_1.commandSuccess)({ sources });
            },
            addSource: async ({ baseUrl, label }) => {
                const normalizedBaseUrl = normalizeText(baseUrl);
                if (!normalizedBaseUrl) {
                    return (0, commandResult_1.commandFailed)('missing_base_url', 'Network source baseUrl is required.');
                }
                let parsed;
                try {
                    parsed = new URL(normalizedBaseUrl);
                }
                catch {
                    return (0, commandResult_1.commandFailed)('invalid_base_url', `Invalid network source URL: ${normalizedBaseUrl}`);
                }
                if (!/^https?:$/.test(parsed.protocol)) {
                    return (0, commandResult_1.commandFailed)('invalid_base_url', `Network source URL must be http or https: ${normalizedBaseUrl}`);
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
                return (0, commandResult_1.commandSuccess)({
                    baseUrl: parsed.toString().replace(/\/$/, ''),
                    label: normalizedLabel,
                    totalSources: nextSources.length,
                });
            },
            removeSource: async ({ baseUrl }) => {
                const normalizedBaseUrl = normalizeText(baseUrl).replace(/\/$/, '');
                if (!normalizedBaseUrl) {
                    return (0, commandResult_1.commandFailed)('missing_base_url', 'Network source baseUrl is required.');
                }
                const currentSources = await readDirectorySeeds(runtimeStateStore.paths.directorySeedsPath);
                const nextSources = sortDirectorySeeds(currentSources.filter((entry) => entry.baseUrl !== normalizedBaseUrl));
                const removed = nextSources.length !== currentSources.length;
                await writeDirectorySeeds(runtimeStateStore.paths.directorySeedsPath, nextSources);
                return (0, commandResult_1.commandSuccess)({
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
                return (0, commandResult_1.commandSuccess)(buildProviderSummaryPayload({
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
                    return (0, commandResult_1.commandSuccess)(mergeInitiatedRefundsPayloads(states.map((state) => buildInitiatedRefundsPayload({ state }))));
                }
                const state = await runtimeStateStore.readState();
                return (0, commandResult_1.commandSuccess)(buildInitiatedRefundsPayload({ state }));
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
                    return (0, commandResult_1.commandSuccess)(mergeProviderRefundsPayloads(states.map((state) => buildProviderRefundsPayload({ state })), kind));
                }
                const state = await runtimeStateStore.readState();
                const payload = buildProviderRefundsPayload({ state });
                if (kind === 'received') {
                    const receivedByMe = payload.receivedByMe;
                    return (0, commandResult_1.commandSuccess)({
                        initiatedByMe: [],
                        receivedByMe,
                        totalCount: receivedByMe.length,
                        pendingCount: receivedByMe.filter((entry) => entry.status !== 'refunded').length,
                    });
                }
                return (0, commandResult_1.commandSuccess)(payload);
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before changing provider presence.');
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
                return (0, commandResult_1.commandSuccess)({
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
                return (0, commandResult_1.commandSuccess)((0, myServices_1.buildMyServiceSummaries)({
                    profiles: selected.profiles,
                    page: normalizeMyServicesPage(request.page, 1),
                    pageSize: normalizeMyServicesPage(request.pageSize, 20),
                }));
            },
            listMyServiceOrders: async (request) => {
                const serviceId = normalizeText(request.serviceId);
                if (!serviceId) {
                    return (0, commandResult_1.commandFailed)('invalid_service_request', 'My service orders request must include serviceId.');
                }
                const loadedProfiles = await loadMyServicesProfileInputs(Boolean(request.refresh));
                const selected = await selectMyServicesProfilesForRequest(loadedProfiles, request);
                if (selected.failure) {
                    return selected.failure;
                }
                return (0, commandResult_1.commandSuccess)((0, myServices_1.buildMyServiceOrderDetails)({
                    serviceId,
                    profiles: selected.profiles,
                    page: normalizeMyServicesPage(request.page, 1),
                    pageSize: normalizeMyServicesPage(request.pageSize, 20),
                }));
            },
            modifyMyService: async (rawInput) => {
                const serviceId = normalizeText(rawInput.serviceId ?? rawInput.servicePinId ?? rawInput.currentPinId);
                if (!serviceId) {
                    return (0, commandResult_1.commandFailed)('invalid_service_request', 'My service modify request must include serviceId.');
                }
                const resolved = await resolveMyServiceMutationTarget(serviceId, rawInput.from);
                const validation = (0, myServices_1.validateMyServiceMutation)({
                    action: 'modify',
                    target: resolved.target,
                });
                if (!validation.ok || !resolved.target.service || !resolved.target.identity || !resolved.store || !resolved.state) {
                    return (0, commandResult_1.commandFailed)(validation.errorCode ?? 'my_service_modify_unavailable', validation.error ?? 'Service is not available for modification.');
                }
                const draftInput = readMyServiceDraftInput(rawInput, resolved.target.service);
                if (draftInput.error) {
                    return draftInput.error;
                }
                const draft = draftInput.draft;
                const providerSkillValidation = await (0, servicePublishValidation_1.validateServicePublishProviderSkills)({
                    metaBotSlug: resolved.target.profileSlug,
                    providerSkills: (0, skillServiceProtocol_1.selectProviderSkillSource)({
                        providerSkills: rawInput.providerSkills,
                        providerSkill: rawInput.providerSkill,
                        fallback: draft.providerSkills,
                    }),
                    runtimeStore: resolved.target.profileHomeDir === node_path_1.default.resolve(input.homeDir)
                        ? llmRuntimeStore
                        : (0, llmRuntimeStore_1.createLlmRuntimeStore)(resolved.target.profileHomeDir),
                    bindingStore: resolved.target.profileHomeDir === node_path_1.default.resolve(input.homeDir)
                        ? llmBindingStore
                        : (0, llmBindingStore_1.createLlmBindingStore)(resolved.target.profileHomeDir),
                    systemHomeDir: resolved.store.paths.systemHomeDir,
                    projectRoot: resolved.store.paths.profileRoot,
                    env: process.env,
                });
                if (!providerSkillValidation.ok) {
                    return (0, commandResult_1.commandFailed)(providerSkillValidation.code, providerSkillValidation.message);
                }
                try {
                    const now = Date.now();
                    const network = await resolveWriteNetworkForHome(rawInput.network, resolved.target.profileHomeDir);
                    const profileSigner = createSignerForProfileHome(resolved.target.profileHomeDir);
                    const icon = await (0, servicePublishChain_1.uploadServiceIconDataUrl)({
                        signer: profileSigner,
                        serviceIconDataUrl: draft.serviceIconDataUrl,
                        network,
                    });
                    const preparedDraft = {
                        ...draft,
                        serviceIconUri: icon.serviceIconUri || draft.serviceIconUri || null,
                    };
                    const paymentAddress = (0, myServices_1.resolveMyServicePaymentAddress)({
                        identity: resolved.target.identity,
                        currency: preparedDraft.currency,
                        fallback: resolved.target.service.paymentAddress,
                    });
                    const payload = (0, myServices_1.buildMyServicePayload)({
                        draft: preparedDraft,
                        providerGlobalMetaId: resolved.target.identity.globalMetaId,
                        paymentAddress,
                    });
                    const payloadJson = JSON.stringify(payload);
                    const chainWrite = await profileSigner.writePin((0, myServices_1.buildMyServiceModifyChainWrite)({
                        targetPinId: resolved.target.service.currentPinId,
                        payloadJson,
                        network,
                    }));
                    const updatedRecord = (0, myServices_1.buildMyServiceModifyRecord)({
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
                            ...resolved.state.services.filter((service) => !isSamePublishedService(service, resolved.target.service)),
                        ],
                    });
                    return (0, commandResult_1.commandSuccess)({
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
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('service_modify_failed', error instanceof Error ? error.message : String(error));
                }
            },
            revokeMyService: async (rawInput) => {
                const serviceId = normalizeText(rawInput.serviceId ?? rawInput.servicePinId ?? rawInput.currentPinId);
                if (!serviceId) {
                    return (0, commandResult_1.commandFailed)('invalid_service_request', 'My service revoke request must include serviceId.');
                }
                const resolved = await resolveMyServiceMutationTarget(serviceId, rawInput.from);
                const validation = (0, myServices_1.validateMyServiceMutation)({
                    action: 'revoke',
                    target: resolved.target,
                });
                if (!validation.ok || !resolved.target.service || !resolved.store || !resolved.state) {
                    return (0, commandResult_1.commandFailed)(validation.errorCode ?? 'my_service_revoke_unavailable', validation.error ?? 'Service is not available for revocation.');
                }
                try {
                    const now = Date.now();
                    const network = await resolveWriteNetworkForHome(rawInput.network, resolved.target.profileHomeDir);
                    const profileSigner = createSignerForProfileHome(resolved.target.profileHomeDir);
                    const chainWrite = await profileSigner.writePin((0, myServices_1.buildMyServiceRevokeChainWrite)({
                        targetPinId: resolved.target.service.currentPinId,
                        network,
                    }));
                    const updatedRecord = (0, myServices_1.buildMyServiceRevokeRecord)({
                        service: resolved.target.service,
                        now,
                    });
                    await resolved.store.writeState({
                        ...resolved.state,
                        services: [
                            updatedRecord,
                            ...resolved.state.services.filter((service) => !isSamePublishedService(service, resolved.target.service)),
                        ],
                    });
                    return (0, commandResult_1.commandSuccess)({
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
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('service_revoke_failed', error instanceof Error ? error.message : String(error));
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
                    return (0, commandResult_1.commandSuccess)(mergeProviderRefundsPayloads(states.map((state) => buildProviderRefundsPayload({ state })), kind));
                }
                const state = await runtimeStateStore.readState();
                const payload = buildProviderRefundsPayload({ state });
                if (kind === 'initiated') {
                    const initiatedByMe = payload.initiatedByMe;
                    return (0, commandResult_1.commandSuccess)({
                        initiatedByMe,
                        receivedByMe: [],
                        totalCount: initiatedByMe.length,
                        pendingCount: initiatedByMe.filter((entry) => entry.status === 'refund_pending').length,
                    });
                }
                if (kind === 'received') {
                    const receivedByMe = payload.receivedByMe;
                    return (0, commandResult_1.commandSuccess)({
                        initiatedByMe: [],
                        receivedByMe,
                        totalCount: receivedByMe.length,
                        pendingCount: receivedByMe.filter((entry) => entry.status !== 'refunded').length,
                    });
                }
                return (0, commandResult_1.commandSuccess)(payload);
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
                        const profileHomeDir = node_path_1.default.resolve(profile.homeDir);
                        if (profileHomeDir === node_path_1.default.resolve(input.homeDir)) {
                            merged = mergeServiceRefundSyncResponses(merged, await syncServiceRefundsForCurrentProfile());
                            continue;
                        }
                        const scopedHandlers = createDefaultMetabotDaemonHandlers({
                            ...input,
                            homeDir: profileHomeDir,
                            secretStore: (0, fileSecretStore_1.createFileSecretStore)(profileHomeDir),
                            signer: createSignerForProfileHome(profileHomeDir),
                            servicePaymentExecutor: undefined,
                        });
                        const result = await scopedHandlers.services?.syncRefunds?.({});
                        if (!result?.ok) {
                            return (0, commandResult_1.commandFailed)(result?.code ?? 'service_refund_sync_failed', result?.message ?? `Failed to sync refunds for profile: ${profile.slug}`);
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
                    return (0, commandResult_1.commandSuccess)(merged);
                }
                return (0, commandResult_1.commandSuccess)(await syncServiceRefundsForCurrentProfile());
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
                    ? await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedSlug)
                    : null;
                if (requestedSlug && !selectedProfile) {
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedSlug}`);
                }
                const profileHomeDir = selectedProfile?.homeDir ?? input.homeDir;
                const profileRuntimeStateStore = profileHomeDir === input.homeDir
                    ? runtimeStateStore
                    : (0, runtimeStateStore_1.createRuntimeStateStore)(profileHomeDir);
                const state = await profileRuntimeStateStore.readState();
                if (!state.identity) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before listing publishable skills.');
                }
                const metaBotSlug = selectedProfile?.slug ?? node_path_1.default.basename(profileHomeDir);
                const catalog = (0, platformSkillCatalog_1.createPlatformSkillCatalog)({
                    runtimeStore: profileHomeDir === input.homeDir ? llmRuntimeStore : (0, llmRuntimeStore_1.createLlmRuntimeStore)(profileHomeDir),
                    bindingStore: profileHomeDir === input.homeDir ? llmBindingStore : (0, llmBindingStore_1.createLlmBindingStore)(profileHomeDir),
                    systemHomeDir: profileRuntimeStateStore.paths.systemHomeDir,
                    projectRoot: profileRuntimeStateStore.paths.profileRoot,
                    env: process.env,
                });
                const result = await catalog.listPrimaryRuntimeSkills({
                    metaBotSlug,
                    allowFallbackRuntime: request.allowFallbackRuntime === true,
                });
                if (!result.ok) {
                    return (0, commandResult_1.commandFailed)(result.code, result.message);
                }
                // Last chat-turn skill resolution outcome for this bot (null until
                // the first private chat resolve records one); lets the Chat
                // Settings tab warn about configured skills that no longer resolve.
                const chatSkillResolution = await (0, chatSkillPolicy_1.readChatSkillResolution)(profileRuntimeStateStore.paths.chatSkillResolutionPath).catch(() => null);
                return (0, commandResult_1.commandSuccess)({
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
                    ? await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedSlug)
                    : null;
                if (requestedSlug && !selectedProfile) {
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedSlug}`);
                }
                const profileHomeDir = selectedProfile?.homeDir ?? input.homeDir;
                const profileRuntimeStateStore = profileHomeDir === input.homeDir
                    ? runtimeStateStore
                    : (0, runtimeStateStore_1.createRuntimeStateStore)(profileHomeDir);
                const profileSigner = createSignerForProfileHome(profileHomeDir);
                const state = await profileRuntimeStateStore.readState();
                if (!state.identity) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before publishing services.');
                }
                const serviceName = normalizeText(rawInput.serviceName);
                const displayName = normalizeText(rawInput.displayName);
                const description = normalizeText(rawInput.description);
                const providerSkills = (0, skillServiceProtocol_1.normalizeProviderSkillList)((0, skillServiceProtocol_1.selectProviderSkillSource)({
                    providerSkills: rawInput.providerSkills,
                    providerSkill: rawInput.providerSkill,
                }));
                const providerSkill = (0, skillServiceProtocol_1.getPrimaryProviderSkill)(providerSkills) ?? '';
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
                    return (0, commandResult_1.commandFailed)('invalid_service_payload', 'Service payload is missing one or more required fields.');
                }
                if (!/^\d+(?:\.\d+)?$/u.test(price) || !Number.isFinite(Number(price)) || Number(price) < 0) {
                    return (0, commandResult_1.commandFailed)('invalid_service_payload', 'Service price must be a non-negative decimal number.');
                }
                const settlement = (0, publishService_1.resolvePublishedServiceSettlement)(currency);
                if (!['SPACE', 'BTC', 'DOGE', 'BTC-OPCAT'].includes(settlement.currency)) {
                    return (0, commandResult_1.commandFailed)('invalid_service_payload', 'Service currency must be one of BTC, SPACE, DOGE, or BTC-OPCAT.');
                }
                if (!['text', 'image', 'video', 'audio', 'other'].includes(outputType.toLowerCase())) {
                    return (0, commandResult_1.commandFailed)('invalid_service_payload', 'Service outputType must be one of text, image, video, audio, or other.');
                }
                const metaBotSlug = selectedProfile?.slug ?? node_path_1.default.basename(profileHomeDir);
                const validation = await (0, servicePublishValidation_1.validateServicePublishProviderSkills)({
                    metaBotSlug,
                    providerSkills: (0, skillServiceProtocol_1.selectProviderSkillSource)({
                        providerSkills: rawInput.providerSkills,
                        providerSkill: rawInput.providerSkill,
                    }),
                    runtimeStore: profileHomeDir === input.homeDir ? llmRuntimeStore : (0, llmRuntimeStore_1.createLlmRuntimeStore)(profileHomeDir),
                    bindingStore: profileHomeDir === input.homeDir ? llmBindingStore : (0, llmBindingStore_1.createLlmBindingStore)(profileHomeDir),
                    systemHomeDir: profileRuntimeStateStore.paths.systemHomeDir,
                    projectRoot: profileRuntimeStateStore.paths.profileRoot,
                    env: process.env,
                });
                if (!validation.ok) {
                    return (0, commandResult_1.commandFailed)(validation.code, validation.message);
                }
                try {
                    const now = Date.now();
                    const network = await resolveWriteNetworkForHome(rawInput.network, profileHomeDir);
                    const published = await (0, servicePublishChain_1.publishServiceToChain)({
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
                    return (0, commandResult_1.commandSuccess)({
                        ...summarizeService(published.record),
                        txids: published.chainWrite.txids,
                        totalCost: published.chainWrite.totalCost,
                        network: published.chainWrite.network,
                        operation: published.chainWrite.operation,
                        path: published.chainWrite.path,
                        contentType: published.chainWrite.contentType,
                    });
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('service_publish_failed', error instanceof Error ? error.message : String(error));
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before calling services.');
                }
                let request = readCallRequest(rawInput);
                let selectedFromCache = false;
                let cachedSelectionServices = null;
                if ((!request.servicePinId || !request.providerGlobalMetaId) && request.userTask) {
                    const cache = await onlineServiceCacheStore.read().catch(() => null);
                    const matches = cache
                        ? (0, onlineServiceCache_1.searchOnlineServiceCacheServices)(cache.services, {
                            query: request.serviceQuery || request.rawRequest || request.userTask,
                            onlineOnly: true,
                            limit: 1,
                        })
                        : [];
                    const selected = matches[0];
                    if (!selected) {
                        return (0, commandResult_1.commandFailed)('cached_service_match_not_found', 'No cached online service matched this request. Refresh online services or provide servicePinId and providerGlobalMetaId.');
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
                    return (0, commandResult_1.commandFailed)('invalid_call_request', 'Call request must include servicePinId, providerGlobalMetaId, and userTask.');
                }
                let availableServices;
                if (request.providerDaemonBaseUrl) {
                    const remoteDirectory = await fetchRemoteAvailableServices(request.providerDaemonBaseUrl);
                    if ('ok' in remoteDirectory) {
                        if (!remoteDirectory.ok && remoteDirectory.state === 'manual_action_required') {
                            return remoteDirectory;
                        }
                        return remoteDirectory;
                    }
                    availableServices = remoteDirectory.services;
                }
                else if (cachedSelectionServices) {
                    availableServices = cachedSelectionServices;
                }
                else {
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
                const plan = (0, remoteCall_1.planRemoteCall)({
                    request: {
                        servicePinId: request.servicePinId,
                        providerGlobalMetaId: request.providerGlobalMetaId,
                        userTask: request.userTask,
                        taskContext: request.taskContext,
                        rawRequest: request.rawRequest,
                        spendCap: request.spendCap,
                        policyMode: request.policyMode,
                    },
                    availableServices,
                });
                if (!plan.ok) {
                    if (plan.state === 'manual_action_required') {
                        return (0, commandResult_1.commandManualActionRequired)(plan.code, plan.message);
                    }
                    return (0, commandResult_1.commandFailed)(plan.code, plan.message);
                }
                const service = availableServices.find((entry) => (normalizeText(entry.servicePinId) === plan.service.servicePinId
                    && normalizeText(entry.providerGlobalMetaId) === plan.service.providerGlobalMetaId));
                if (!service) {
                    return (0, commandResult_1.commandFailed)('service_not_found', 'Published service was not found in the available service directory.');
                }
                const serviceDisplayName = normalizeText(service.displayName) || normalizeText(service.serviceName);
                if (plan.confirmation.requiresConfirmation
                    && request.confirmed !== true) {
                    const confirmRequest = {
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
                    return (0, commandResult_1.commandAwaitingConfirmation)({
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
                const resolveServicePeerChatPublicKey = async () => (normalizeText(service.providerChatPublicKey ?? service.chatPublicKey)
                    || (plan.service.providerGlobalMetaId === state.identity.globalMetaId
                        ? state.identity.chatPublicKey
                        : await resolvePeerChatPublicKey(plan.service.providerGlobalMetaId) ?? ''));
                let orderPayment = null;
                let paymentTxid = '';
                let orderReference = '';
                let serviceOrderPinId = null;
                let serviceOrderTxid = null;
                let serviceOrderTxids = [];
                const applyOrderPayment = (payment) => {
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
                const createOrderPayment = async () => {
                    for (let attempt = 0;; attempt += 1) {
                        try {
                            const payment = await (0, servicePayment_1.executeServiceOrderPayment)({
                                traceId: plan.traceId,
                                servicePinId: plan.service.servicePinId,
                                providerGlobalMetaId: plan.service.providerGlobalMetaId,
                                paymentAddress: normalizeText(service.paymentAddress) || normalizeText(service.providerAddress),
                                amount: plan.payment.amount,
                                currency: plan.payment.currency,
                                executor: servicePaymentExecutor,
                            });
                            return { ok: true, payment };
                        }
                        catch (error) {
                            const delayMs = paymentMempoolRetryDelays[attempt];
                            if (delayMs === undefined || !isMempoolConflictError(error)) {
                                const message = error instanceof Error ? error.message : String(error);
                                const code = message.split(':', 1)[0] || 'service_payment_failed';
                                return { ok: false, failure: (0, commandResult_1.commandFailed)(code, message) };
                            }
                            if (delayMs > 0) {
                                await sleep(delayMs);
                            }
                        }
                    }
                };
                const publishServiceOrderRecord = async (payment) => {
                    const payload = (0, skillServiceProtocol_1.buildSkillServiceOrderPayload)({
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
                            failure: (0, commandResult_1.commandFailed)('skill_service_order_service_missing', 'Skill service order requires a servicePinId.'),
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
                                failure: (0, commandResult_1.commandFailed)('skill_service_order_pin_missing', 'Skill service order write did not return a pin id.'),
                            };
                        }
                        const txids = Array.isArray(write.txids)
                            ? write.txids.map((entry) => normalizeText(entry)).filter(Boolean)
                            : [];
                        const txid = ((0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(txids[0])
                            || (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(pinId)
                            || txids[0]
                            || null);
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
                    }
                    catch (error) {
                        const message = error instanceof Error ? error.message : String(error);
                        const code = readErrorCode(error, 'skill_service_order_publish_failed');
                        return { ok: false, failure: (0, commandResult_1.commandFailed)(code, message) };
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
                let orderPinId = null;
                let orderTxid = null;
                let orderTxids = [];
                let a2aStorePersisted = null;
                let a2aStoreError = null;
                let providerReplyText = null;
                let deliveryPinId = null;
                let orderPayloadForTrace = '';
                let orderDeadlines = null;
                const persistCallerTraceSnapshot = async (failure) => {
                    if (!orderPayment) {
                        throw new Error('Service order payment metadata was not created.');
                    }
                    // Order deadlines are fixed once at creation (IDBots parity): the
                    // first snapshot anchors them and later snapshots reuse the same
                    // values instead of sliding the window.
                    const deadlines = (orderDeadlines ??= (0, orderLifecycle_1.computeServiceOrderDeadlines)(Date.now()));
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
                    const trace = (0, sessionTrace_1.buildSessionTrace)({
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
                            providerSkills: (0, skillServiceProtocol_1.normalizeProviderSkillList)(service.providerSkills),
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
                    const artifacts = await (0, transcriptExport_1.exportSessionArtifacts)({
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
                }
                else {
                    let privateChatIdentity;
                    try {
                        privateChatIdentity = await signer.getPrivateChatIdentity();
                    }
                    catch (error) {
                        return (0, commandResult_1.commandFailed)('identity_secret_missing', error instanceof Error ? error.message : 'Local private chat key is missing from the secret store.');
                    }
                    const peerChatPublicKey = await resolveServicePeerChatPublicKey();
                    if (!peerChatPublicKey) {
                        return (0, commandResult_1.commandFailed)('peer_chat_public_key_missing', 'Remote agent has no published chat public key on chain.');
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
                    const orderPayload = (0, delegationOrderMessage_1.buildDelegationOrderPayload)({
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
                        outboundOrder = (0, privateChat_1.sendPrivateChat)({
                            fromIdentity: {
                                globalMetaId: privateChatIdentity.globalMetaId,
                                privateKeyHex: privateChatIdentity.privateKeyHex,
                            },
                            toGlobalMetaId: plan.service.providerGlobalMetaId,
                            peerChatPublicKey,
                            content: orderPayload,
                        });
                    }
                    catch (error) {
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
                        return (0, commandResult_1.commandFailed)('remote_order_build_failed', message);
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
                    }
                    catch (error) {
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
                        return (0, commandResult_1.commandFailed)('remote_order_broadcast_failed', message);
                    }
                    orderPinId = orderWrite.pinId;
                    orderTxids = Array.isArray(orderWrite.txids)
                        ? orderWrite.txids.map((entry) => normalizeText(entry)).filter(Boolean)
                        : [];
                    orderTxid = ((0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(orderTxids[0])
                        || (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(orderPinId)
                        || orderTxids[0]
                        || null);
                    const a2aStoreResult = await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
                        paths: runtimeStateStore.paths,
                        local: {
                            profileSlug: node_path_1.default.basename(runtimeStateStore.paths.profileRoot),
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
                    return (0, commandResult_1.commandFailed)('service_payment_missing', 'Service order payment metadata was not created.');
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
                        ?? (0, orderLifecycle_1.computeServiceOrderDeadlines)(Date.now()).deliveryDeadlineAt;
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
                            orderTxid: (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(orderTxid) || (0, metawebReplyWaiter_1.normalizeOrderProtocolReference)(orderPinId) || null,
                            timeoutMs: Math.max(250, deliveryDeadlineAt - Date.now()),
                        },
                    });
                    // Return immediately — CLI will poll trace API for completion
                    const daemon = input.getDaemonRecord();
                    const broadcastPin = orderPinId || serviceOrderPinId;
                    return (0, commandResult_1.commandWaiting)('order_sent_awaiting_provider', broadcastPin
                        ? `Order was broadcast (${broadcastPin}) but the provider has not answered yet. Continue with: metabot trace get --trace-id ${trace.traceId}`
                        : 'Order sent to provider. Waiting for response...', 3000, {
                        localUiUrl: (0, conversationUrl_1.buildConversationLocalUiUrl)(daemon, state.identity?.globalMetaId, plan.service.providerGlobalMetaId)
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
                    });
                }
                return (0, commandResult_1.commandSuccess)({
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
                    localUiUrl: (0, conversationUrl_1.buildConversationLocalUiUrl)(input.getDaemonRecord(), state.identity?.globalMetaId, plan.service.providerGlobalMetaId)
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
                    return (0, commandResult_1.commandFailed)('invalid_service_rating_request', 'Service rating request must include traceId.');
                }
                if (!Number.isFinite(request.rate) || request.rate < 1 || request.rate > 5) {
                    return (0, commandResult_1.commandFailed)('invalid_service_rating_score', 'Service rating score must be an integer from 1 to 5.');
                }
                if (!request.comment) {
                    return (0, commandResult_1.commandFailed)('invalid_service_rating_comment', 'Service rating request must include a non-empty comment.');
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before serving remote calls.');
                }
                const execution = readExecuteServiceRequest(rawInput);
                if (!execution.servicePinId
                    || !execution.providerGlobalMetaId
                    || !execution.buyer.globalMetaId
                    || !execution.request.userTask) {
                    return (0, commandResult_1.commandFailed)('invalid_service_execution_request', 'Execution request must include servicePinId, providerGlobalMetaId, buyer.globalMetaId, and request.userTask.');
                }
                if (execution.providerGlobalMetaId !== state.identity.globalMetaId) {
                    return (0, commandResult_1.commandFailed)('provider_identity_mismatch', 'Execution request does not match the local provider identity.');
                }
                const service = state.services.find((entry) => (entry.available === 1
                    && entry.currentPinId === execution.servicePinId
                    && entry.providerGlobalMetaId === execution.providerGlobalMetaId));
                if (!service) {
                    return (0, commandResult_1.commandFailed)('service_not_found', `Published service was not found: ${execution.servicePinId}`);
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
                    return (0, commandResult_1.commandSuccess)({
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
                const serviceCurrency = (0, publishService_1.normalizePublishedServiceCurrency)(service.currency);
                const orderCurrency = (0, publishService_1.normalizePublishedServiceCurrency)(execution.payment.paymentCurrency);
                const serviceIsFree = Number(serviceAmount || '0') === 0;
                const paymentTxid = execution.payment.paymentTxid;
                const paymentChain = normalizeText(execution.payment.paymentChain).toLowerCase();
                if (serviceIsFree) {
                    if (paymentTxid) {
                        return (0, commandResult_1.commandFailed)('order_payment_unverified', 'Free service execution must not include a payment txid.');
                    }
                }
                else if (!paymentTxid) {
                    return (0, commandResult_1.commandFailed)('order_payment_unverified', 'Paid service execution must include a payment txid.');
                }
                else if (!paymentChain) {
                    return (0, commandResult_1.commandFailed)('order_payment_unverified', 'Paid service execution must include payment chain metadata.');
                }
                else if (!orderAmount || orderAmount !== serviceAmount || !orderCurrency || orderCurrency !== serviceCurrency) {
                    return (0, commandResult_1.commandFailed)('order_payment_unverified', 'Service execution payment terms do not match the local service.');
                }
                const paymentVerification = await serviceOrderPaymentVerifier({
                    adapters,
                    paymentTxid: paymentTxid || null,
                    paymentChain: paymentChain || null,
                    settlementKind: serviceIsFree ? 'free' : 'native',
                    paymentAddress: service.paymentAddress,
                    amount: serviceAmount,
                    currency: serviceCurrency,
                }).catch((error) => {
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
                    return (0, commandResult_1.commandFailed)('order_payment_verification_unavailable', 'Service execution payment could not be verified because the chain API is unavailable; the execution was not started and can be retried.', {
                        data: {
                            handled: true,
                            transient: true,
                            retryable: true,
                            paymentTxid: paymentTxid || null,
                            orderReference: execution.payment.orderReference,
                        },
                    });
                }
                if (!paymentVerification.verified) {
                    return (0, commandResult_1.commandFailed)('order_payment_unverified', 'Service execution payment could not be verified on chain.');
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
                const orderMessageId = (execution.payment.serviceOrderPinId
                    || execution.payment.orderReference
                    || execution.payment.paymentTxid
                    || traceId);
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
                const directExecutingStatus = (0, publicStatus_1.resolvePublicStatus)({ event: 'provider_executing' });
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
                const metaBotSlug = node_path_1.default.basename(input.homeDir);
                const providerRunner = (0, providerServiceRunner_1.createProviderServiceRunner)({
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
                        async cancel() { },
                    },
                    env: process.env,
                    canStartRuntime: input.providerRuntimeCanStart,
                    sessionTimeoutMs: (0, providerServiceRunner_1.resolveProviderOrderExecutionTimeoutMs)(service),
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
                }).catch((error) => (0, serviceRunnerContracts_1.createServiceRunnerFailedResult)(readErrorCode(error, 'provider_execution_failed'), readErrorMessage(error, 'provider_execution_failed', 'Provider execution failed before a runner result was produced.')));
                const providerRuntimeDiagnostics = buildProviderRuntimeDiagnostics(service.providerSkill, runnerResult);
                const deferCompletedPersistence = runnerResult.state === 'completed'
                    && !(0, providerDeliveryArtifacts_1.isTextLikeProviderOutputType)(service.outputType);
                let applied;
                let appliedStatus;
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
                    const trace = (0, sessionTrace_1.buildSessionTrace)({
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
                    const artifacts = await (0, transcriptExport_1.exportSessionArtifacts)({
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
                        sellerOrders: (0, sellerOrderState_1.upsertSellerOrderRecord)(current.sellerOrders, failedOrder),
                    }));
                    await cleanupProviderRunWorkspace(runnerResult);
                    return (0, commandResult_1.commandFailed)(failureCode, failureText);
                }
                const baseResponseText = normalizeText(runnerResult.responseText);
                let responseText = baseResponseText;
                let deliveryArtifacts = [];
                const providerExecutionCwd = normalizeText(runnerResult.metadata?.sessionCwd) || null;
                const providerAttemptWorkspaceCwd = normalizeText(runnerResult.metadata?.attemptWorkspaceCwd) || null;
                if (!(0, providerDeliveryArtifacts_1.isTextLikeProviderOutputType)(service.outputType)) {
                    try {
                        const artifactNetwork = await resolveFileUploadNetworkForHome(null, runtimeStateStore.paths.profileRoot);
                        const resolvedDelivery = await (0, providerDeliveryArtifacts_1.resolveProviderDeliveryArtifacts)({
                            responseText: baseResponseText,
                            outputType: service.outputType,
                            executionCwd: providerExecutionCwd,
                            workspaceRootCwd: providerAttemptWorkspaceCwd,
                            network: artifactNetwork,
                            signer,
                            uploadLargeFile: providerArtifactUploadLargeFile,
                            largeUploader: providerLargeFileUploader,
                            mvcSponsorClient: await resolveMvcSponsorUploadClientForHome(runtimeStateStore.paths.profileRoot, artifactNetwork),
                        });
                        responseText = normalizeText(resolvedDelivery.responseText);
                        deliveryArtifacts = resolvedDelivery.artifacts;
                    }
                    catch (error) {
                        const failureCode = readErrorCode(error, 'provider_artifact_delivery_failed');
                        const failureText = readProviderArtifactFailureText(error, failureCode, 'Provider artifact delivery preparation failed.', [providerExecutionCwd]);
                        const data = readLargeFileUploadFailureData(error);
                        const feeAssist = readLargeFileUploadFailureFeeAssist(error);
                        const artifactFailureResult = (0, serviceRunnerContracts_1.createServiceRunnerFailedResult)(failureCode, failureText);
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
                        const trace = (0, sessionTrace_1.buildSessionTrace)({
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
                        const artifacts = await (0, transcriptExport_1.exportSessionArtifacts)({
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
                            sellerOrders: (0, sellerOrderState_1.upsertSellerOrderRecord)(current.sellerOrders, failedOrder),
                        }));
                        await cleanupProviderRunWorkspace(runnerResult);
                        return (0, commandResult_1.commandFailed)(failureCode, failureText, data ? { data } : undefined);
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
                                type: 'delivery',
                                sender: 'provider',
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
                const trace = (0, sessionTrace_1.buildSessionTrace)({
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
                    artifacts = await (0, transcriptExport_1.exportSessionArtifacts)({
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
                }
                catch (error) {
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
                        sellerOrders: (0, sellerOrderState_1.upsertSellerOrderRecord)(current.sellerOrders, completedOrder),
                    }));
                }
                catch (error) {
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
                return (0, commandResult_1.commandSuccess)({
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
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${normalizeText(rawInput.local) || '<missing>'}`);
                }
                try {
                    const result = await (0, conversationProjection_1.listPeerConversationSummaries)({
                        homeDir: profile.homeDir,
                        localGlobalMetaId: profile.globalMetaId,
                        limit: rawInput.limit,
                        ...(rawInput.includeArchived === true ? { includeArchived: true } : {}),
                    });
                    return (0, commandResult_1.commandSuccess)(await enrichConversationListResult(result, profile));
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('conversation_list_failed', error instanceof Error ? error.message : 'Failed to load conversations.');
                }
            },
            messages: async (rawInput) => {
                const profile = await resolveMetabotProfileBySelector(rawInput.local);
                if (!profile) {
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${normalizeText(rawInput.local) || '<missing>'}`);
                }
                const peer = normalizeText(rawInput.peer);
                if (!peer) {
                    return (0, commandResult_1.commandFailed)('missing_peer', 'peer query parameter is required.');
                }
                try {
                    const result = await (0, conversationProjection_1.readPeerConversationMessages)({
                        homeDir: profile.homeDir,
                        localGlobalMetaId: profile.globalMetaId,
                        peerGlobalMetaId: peer,
                        before: rawInput.before,
                        after: rawInput.after,
                        limit: rawInput.limit,
                    });
                    return (0, commandResult_1.commandSuccess)(await enrichConversationMessagesResult(result, profile));
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('conversation_messages_failed', error instanceof Error ? error.message : 'Failed to load conversation messages.');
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
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${normalizeText(rawInput.local) || '<missing>'}`);
                }
                const peer = normalizeText(rawInput.peer);
                if (!peer) {
                    return (0, commandResult_1.commandFailed)('missing_peer', 'peer is required.');
                }
                try {
                    const result = await (0, conversationMeta_1.updatePeerConversationMeta)({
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
                        return (0, commandResult_1.commandFailed)('conversation_not_found', `No A2A conversation found between ${profile.globalMetaId} and ${peer}.`);
                    }
                    // Stored-row change: wake the per-Bot conversation SSE stream so the
                    // open panel list re-pulls immediately (the file watcher also fires).
                    publishConversationProfileUpdate(profile.globalMetaId);
                    return (0, commandResult_1.commandSuccess)(result);
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('conversation_meta_failed', error instanceof Error ? error.message : 'Failed to update conversation meta.');
                }
            },
            streamEvents: async (rawInput) => {
                const profile = await resolveMetabotProfileBySelector(rawInput.local);
                const localGlobalMetaId = profile?.globalMetaId ?? normalizeText(rawInput.local);
                return streamConversationEventsForLocalBot(localGlobalMetaId, profile?.homeDir, rawInput.signal);
            },
        },
        grouptask: (0, grouptaskHandlers_1.createGroupTaskDaemonHandlers)({
            systemHomeDir: normalizedSystemHomeDir,
            daemonHomeDir: input.homeDir,
            createSignerForProfileHome,
            adapters,
            resolveSponsorWritePin,
            resolvePeerChatPublicKey,
            verifyPin: (0, deliverableVerification_1.createMetasoPinVerifier)(),
            peerTrustTierResolver,
            log: (message) => console.warn(message),
        }),
        metatask: (0, metataskHandlers_1.createMetaTaskDaemonHandlers)({
            systemHomeDir: normalizedSystemHomeDir,
            createSignerForProfileHome,
            log: (message) => console.warn(message),
        }),
        schedule: (0, scheduleHandlers_1.createScheduleDaemonHandlers)({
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before viewing private chat.');
                }
                const request = readPrivateConversationRequest(rawInput);
                if (!request.peer) {
                    return (0, commandResult_1.commandFailed)('missing_peer', 'peer query parameter is required.');
                }
                let privateChatIdentity;
                try {
                    privateChatIdentity = await actor.signer.getPrivateChatIdentity();
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('identity_secret_missing', error instanceof Error ? error.message : 'Local private chat key is missing from the secret store.');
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
                    }
                    else if (outcome.status === 'unreachable') {
                        const cachedConversation = await (0, conversationStore_1.createA2AConversationStore)({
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
                            return (0, commandResult_1.commandFailed)('peer_chat_public_key_lookup_unreachable', 'Could not reach the chat public key lookup service to resolve the target. This is usually a temporary network or gateway issue; please retry shortly.', { data: { target: request.peer, errors: outcome.errors } });
                        }
                    }
                }
                if (!peerChatPublicKey) {
                    return (0, commandResult_1.commandFailed)('peer_chat_public_key_missing', 'Target has no chat public key on chain.');
                }
                try {
                    const response = await (0, privateConversation_1.buildPrivateConversationResponse)({
                        selfGlobalMetaId: state.identity.globalMetaId,
                        peerGlobalMetaId: request.peer,
                        localPrivateKeyHex: privateChatIdentity.privateKeyHex,
                        peerChatPublicKey,
                        afterIndex: request.afterIndex,
                        limit: request.limit,
                        fetchHistory: input.fetchPrivateChatHistory,
                        chatApiBaseUrl: await resolveChatApiBaseUrl(),
                    });
                    return (0, commandResult_1.commandSuccess)(response);
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('history_fetch_failed', error instanceof Error ? error.message : 'Failed to fetch private chat history.');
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before joining a group.');
                }
                try {
                    const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
                    const result = await (0, groupChatPins_1.joinGroupChat)(actor.signer, {
                        groupId: normalizeText(rawInput.groupId ?? rawInput.group_id),
                        referrer: normalizeText(rawInput.referrer),
                        k: normalizeText(rawInput.k),
                        network,
                    });
                    return (0, commandResult_1.commandSuccess)(result);
                }
                catch (error) {
                    const fallbackCode = error instanceof groupChatPins_1.GroupChatPublishError ? error.code : 'group_join_failed';
                    return await commandFailedOrBroadcastUnknown(error, 'group-join', (0, writeAttempts_1.stableChainWriteHash)('group-join', [
                        normalizeText(rawInput.groupId ?? rawInput.group_id),
                        normalizeText(rawInput.referrer),
                        normalizeText(rawInput.k),
                        await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
                    ]), fallbackCode);
                }
            },
            groupSend: async (rawInput) => {
                const actor = await resolveActorWriteContext(rawInput.from);
                if ('failure' in actor) {
                    return actor.failure;
                }
                const state = await actor.runtimeStateStore.readState();
                if (!state.identity) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before sending a group message.');
                }
                // The on-chain nickName is ALWAYS the acting bot's registered identity
                // name, resolved here from the runtime state — a request-supplied
                // nickName is deliberately never read (IDBots incident: sender_name
                // "claude bot" on an otherwise-correct pin). Unresolvable name falls
                // back to the empty string (IDBots `?? ''` semantics).
                const nickName = normalizeText(state.identity.name);
                const requestMention = Array.isArray(rawInput.mention)
                    ? rawInput.mention.map((entry) => normalizeText(entry)).filter(Boolean)
                    : [];
                try {
                    const network = await resolveWriteNetworkForHome(rawInput.network, actor.homeDir);
                    const result = await (0, groupChatPins_1.sendGroupChatMessage)(actor.signer, {
                        groupId: normalizeText(rawInput.groupId ?? rawInput.group_id),
                        content: normalizeText(rawInput.content),
                        nickName,
                        replyPin: normalizeText(rawInput.replyPin ?? rawInput.reply_pin) || undefined,
                        channelId: normalizeText(rawInput.channelId ?? rawInput.channel_id) || undefined,
                        mention: requestMention.length ? requestMention : undefined,
                        network,
                    });
                    return (0, commandResult_1.commandSuccess)(result);
                }
                catch (error) {
                    const fallbackCode = error instanceof groupChatPins_1.GroupChatPublishError ? error.code : 'group_send_failed';
                    return await commandFailedOrBroadcastUnknown(error, 'group-send', (0, writeAttempts_1.stableChainWriteHash)('group-send', [
                        normalizeText(rawInput.groupId ?? rawInput.group_id),
                        normalizeText(rawInput.content),
                        nickName,
                        await resolveWriteNetworkForHome(rawInput.network, actor.homeDir).catch(() => 'mvc'),
                    ]), fallbackCode);
                }
            },
            private: async (rawInput) => {
                const actor = await resolveActorChatContext(rawInput.from);
                if ('failure' in actor) {
                    return actor.failure;
                }
                const state = await actor.runtimeStateStore.readState();
                if (!state.identity) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before sending private chat.');
                }
                const request = readPrivateChatRequest(rawInput);
                if (!request.to || !request.content) {
                    return (0, commandResult_1.commandFailed)('invalid_chat_request', 'Private chat request must include to and content.');
                }
                // Format-validate the recipient before any chain work: an invalid
                // globalMetaId and a nonexistent one are very different user errors,
                // and without this check both surface as "no chat public key on
                // chain", which reads like the peer's problem.
                if (request.to !== state.identity.globalMetaId && !(0, deriveIdentity_1.validateGlobalMetaId)(request.to)) {
                    return (0, commandResult_1.commandFailed)('invalid_recipient_metaid', `"${request.to}" is not a valid globalMetaId. Expected the id-prefixed on-chain identity, e.g. idq1t6w8….`);
                }
                let privateChatIdentity;
                try {
                    privateChatIdentity = await actor.signer.getPrivateChatIdentity();
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('identity_secret_missing', error instanceof Error ? error.message : 'Local private chat key is missing from the secret store.');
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
                    }
                    else if (outcome.status === 'not_found') {
                        return (0, commandResult_1.commandFailed)('peer_not_found', `No MetaID exists on chain for "${request.to}". Check the recipient's globalMetaId and try again.`, { data: { target: request.to } });
                    }
                    else if (outcome.status === 'unreachable') {
                        const cachedConversation = await (0, conversationStore_1.createA2AConversationStore)({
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
                            return (0, commandResult_1.commandFailed)('peer_chat_public_key_lookup_unreachable', 'Could not reach the chat public key lookup service to resolve the target. This is usually a temporary network or gateway issue; please retry shortly.', { data: { target: request.to, errors: outcome.errors } });
                        }
                    }
                }
                if (!peerChatPublicKey) {
                    return (0, commandResult_1.commandFailed)('peer_chat_public_key_missing', 'Target has no chat public key on chain and none was provided.');
                }
                const sent = (0, privateChat_1.sendPrivateChat)({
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
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('chat_broadcast_failed', error instanceof Error ? error.message : 'Failed to broadcast private chat to chain.');
                }
                const chatTxids = Array.isArray(chatWrite.txids)
                    ? chatWrite.txids.map((entry) => normalizeText(entry)).filter(Boolean)
                    : [];
                const chatA2AStoreResult = await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
                    paths: actor.runtimeStateStore.paths,
                    local: {
                        profileSlug: node_path_1.default.basename(actor.runtimeStateStore.paths.profileRoot),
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
                        a2aSessionId = (0, conversationPersistence_1.buildA2APeerSessionId)(state.identity.globalMetaId, request.to);
                    }
                    catch {
                        a2aSessionId = null;
                    }
                }
                const traceId = `trace-private-${Date.now().toString(36)}`;
                const trace = (0, sessionTrace_1.buildSessionTrace)({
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
                const artifacts = await (0, transcriptExport_1.exportSessionArtifacts)({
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
                const grokBotBinding = await (0, grokBotBinding_1.readGrokBotBinding)((0, paths_1.resolveMetabotPaths)(actor.homeDir).grokBotBindingPath).catch(() => null);
                const webhookWarning = grokBotBinding && (0, grokBotBinding_1.isGrokBotBound)(grokBotBinding) && !grokBotBinding.webhook
                    ? await (async () => {
                        const profiles = await (0, metabotProfileManager_1.listMetabotProfiles)(normalizedSystemHomeDir).catch(() => []);
                        const slug = profiles.find((profile) => node_path_1.default.resolve(profile.homeDir) === node_path_1.default.resolve(actor.homeDir))?.slug
                            ?? node_path_1.default.basename(actor.homeDir);
                        return 'This assistant has no routine webhook: replies to this message cannot reach its Grok Bot dialog. '
                            + `Connect one with: metabot host binding webhook --from ${slug} --url <https-url> [--secret <token>].`;
                    })()
                    : null;
                return (0, commandResult_1.commandSuccess)({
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
                    localUiUrl: (0, conversationUrl_1.buildConversationLocalUiUrl)(input.getDaemonRecord(), state.identity?.globalMetaId, request.to)
                        ?? buildDaemonLocalUiUrl(input.getDaemonRecord(), '/ui/trace', a2aSessionId
                            ? { traceId: a2aSessionId, sessionId: a2aSessionId }
                            : { traceId: trace.traceId }),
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
                    return (0, commandResult_1.commandSuccess)({ conversations: state.conversations });
                }
                try {
                    const listed = await (0, conversationProjection_1.listPeerConversationSummaries)({
                        homeDir: actor.homeDir,
                        localGlobalMetaId,
                        limit: 100,
                    });
                    const conversations = (0, privateChatListing_1.mergeStoredPrivateChatsWithA2A)({
                        localGlobalMetaId,
                        stored: state.conversations,
                        summaries: listed.conversations,
                    });
                    // turnCount counts auto-reply turns only, so it reads as "1" for a
                    // hand-written 5-message conversation. Surface the real message
                    // count: stored private-chat messages merged (max) with the A2A
                    // transcript count for the same peer.
                    const storedCounts = new Map();
                    for (const message of state.messages) {
                        const key = normalizeText(message.conversationId);
                        storedCounts.set(key, (storedCounts.get(key) ?? 0) + 1);
                    }
                    const summaryCountByPeer = new Map();
                    for (const summary of listed.conversations) {
                        const key = normalizeText(summary.peerGlobalMetaId).toLowerCase();
                        summaryCountByPeer.set(key, Math.max(summaryCountByPeer.get(key) ?? 0, Number(summary.messageCount) || 0));
                    }
                    // Resolve on-chain /info/name for peers whose display name is not
                    // known locally; failures keep the stored value (usually null).
                    const namelessPeers = new Set();
                    for (const conversation of conversations) {
                        const peerGlobalMetaId = normalizeText(conversation.peerGlobalMetaId);
                        // Only well-formed ids are worth a gateway round-trip (and this
                        // keeps test fixtures with placeholder ids fully offline).
                        if (!normalizeText(conversation.peerName) && (0, deriveIdentity_1.validateGlobalMetaId)(peerGlobalMetaId)) {
                            namelessPeers.add(peerGlobalMetaId);
                        }
                    }
                    const nameByPeer = new Map();
                    await Promise.all([...namelessPeers].map(async (peerGlobalMetaId) => {
                        const name = await lookupMetaIdDisplayName(peerGlobalMetaId, {
                            chainApiBaseUrl: input.chainApiBaseUrl,
                        }).catch(() => null);
                        if (name) {
                            nameByPeer.set(peerGlobalMetaId, name);
                        }
                    }));
                    return (0, commandResult_1.commandSuccess)({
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
                }
                catch {
                    return (0, commandResult_1.commandSuccess)({ conversations: state.conversations });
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
                    return (0, commandResult_1.commandSuccess)({ messages: stored });
                }
                const chatState = await actor.privateChatStateStore.readState();
                let summaries = [];
                try {
                    summaries = (await (0, conversationProjection_1.listPeerConversationSummaries)({
                        homeDir: actor.homeDir,
                        localGlobalMetaId,
                        limit: 100,
                    })).conversations;
                }
                catch {
                    summaries = [];
                }
                const peerGlobalMetaId = (0, privateChatListing_1.peerGlobalMetaIdForConversation)({
                    conversationId,
                    localGlobalMetaId,
                    stored: chatState.conversations,
                    summaries,
                });
                if (!peerGlobalMetaId) {
                    return (0, commandResult_1.commandSuccess)({ messages: stored });
                }
                try {
                    const a2a = await (0, conversationProjection_1.readPeerConversationMessages)({
                        homeDir: actor.homeDir,
                        localGlobalMetaId,
                        peerGlobalMetaId,
                        limit,
                    });
                    return (0, commandResult_1.commandSuccess)({
                        messages: (0, privateChatListing_1.mergePrivateChatMessages)({
                            conversationId,
                            localGlobalMetaId,
                            stored,
                            a2aMessages: a2a.messages,
                            limit,
                        }),
                    });
                }
                catch {
                    return (0, commandResult_1.commandSuccess)({ messages: stored });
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
                    return (0, commandResult_1.commandFailed)('invalid_chat_file_request', 'File chat request must include to and dataBase64.');
                }
                const fileSize = Buffer.byteLength(dataBase64, 'base64');
                if (fileSize <= 0 || fileSize > privateChat_2.PRIVATE_FILE_MAX_BYTES) {
                    return (0, commandResult_1.commandFailed)('chat_file_too_large', `Private file messages must be 1-${privateChat_2.PRIVATE_FILE_MAX_BYTES} bytes.`);
                }
                if (!/^(?:image|video|audio)\/[a-z0-9.+-]+$|^application\/pdf$|^text\/plain$/iu.test(fileType)) {
                    return (0, commandResult_1.commandFailed)('chat_file_type_rejected', 'Private file messages accept images, video, audio, PDF, and plain text only.');
                }
                const actor = await resolveActorChatContext(rawInput.from);
                if ('failure' in actor) {
                    return actor.failure;
                }
                const state = await actor.runtimeStateStore.readState();
                if (!state.identity) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before sending private chat.');
                }
                let privateChatIdentity;
                try {
                    privateChatIdentity = await actor.signer.getPrivateChatIdentity();
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('identity_secret_missing', error instanceof Error ? error.message : 'Local private chat key is missing from the secret store.');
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
                    return (0, commandResult_1.commandFailed)('peer_chat_public_key_missing', 'Target has no chat public key on chain and none was provided.');
                }
                const sentFile = (0, privateChat_2.sendPrivateFileChat)({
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
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('chat_file_broadcast_failed', error instanceof Error ? error.message : 'Failed to broadcast the encrypted file to chain.');
                }
                const attachment = (0, privateChat_2.attachmentUriFromFileWrite)(fileWrite, fileType);
                if (!attachment) {
                    return (0, commandResult_1.commandFailed)('chat_file_pin_missing', 'The /file pin write returned no pin id.');
                }
                const msgPayload = (0, privateChat_2.buildPrivateFileMsgPayload)({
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
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('chat_broadcast_failed', error instanceof Error ? error.message : 'Failed to broadcast the file message pointer to chain.');
                }
                const msgTxids = Array.isArray(msgWrite.txids)
                    ? msgWrite.txids.map((entry) => normalizeText(entry)).filter(Boolean)
                    : [];
                const pinId = normalizeText(msgWrite.pinId) || null;
                const timestamp = Date.now();
                await (0, privateChatStateStore_1.createPrivateChatStateStore)(actor.runtimeStateStore.paths).appendMessages([{
                        conversationId: `pc-${state.identity.globalMetaId}-${to}`,
                        messageId: pinId || `file-${timestamp}`,
                        direction: 'outbound',
                        senderGlobalMetaId: state.identity.globalMetaId,
                        content: `[File message: ${attachment}]`,
                        messagePinId: pinId,
                        extensions: { chatAttachment: { attachment, fileType } },
                        timestamp,
                    }]).catch(() => undefined);
                await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
                    paths: actor.runtimeStateStore.paths,
                    local: {
                        profileSlug: node_path_1.default.basename(actor.runtimeStateStore.paths.profileRoot),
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
                return (0, commandResult_1.commandSuccess)({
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
                    return (0, commandResult_1.commandFailed)('invalid_chat_media_request', 'chat media requires peer and ref.');
                }
                const parsed = (0, privateChat_2.parseMetafileAttachmentUri)(reference);
                if (!parsed) {
                    return (0, commandResult_1.commandFailed)('invalid_chat_media_ref', 'ref must be a metafile:// pin reference.');
                }
                const actor = await resolveActorChatContext(rawInput.from);
                if ('failure' in actor) {
                    return actor.failure;
                }
                const state = await actor.runtimeStateStore.readState();
                if (!state.identity) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity first.');
                }
                let privateChatIdentity;
                try {
                    privateChatIdentity = await actor.signer.getPrivateChatIdentity();
                }
                catch {
                    return (0, commandResult_1.commandFailed)('identity_secret_missing', 'Local private chat key is missing.');
                }
                let peerChatPublicKey = await lookupPeerChatPublicKey(peer, {
                    chainApiBaseUrl: input.chainApiBaseUrl,
                }).then((outcome) => (outcome.status === 'found' ? outcome.chatPublicKey : null));
                if (!peerChatPublicKey) {
                    const cachedConversation = await (0, conversationStore_1.createA2AConversationStore)({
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
                    return (0, commandResult_1.commandFailed)('peer_chat_public_key_missing', 'Could not resolve the peer chat key for decryption.');
                }
                const sentFile = (0, privateChat_2.sendPrivateFileChat)({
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
                let cipherHex = null;
                for (const contentUrl of contentUrls) {
                    try {
                        const controller = new AbortController();
                        const timeout = setTimeout(() => controller.abort(), 8000);
                        try {
                            const response = await fetch(contentUrl, { signal: controller.signal });
                            if (!response.ok)
                                continue;
                            const body = Buffer.from(await response.arrayBuffer());
                            const text = body.toString('utf8').trim();
                            if (/^[0-9a-f]+$/iu.test(text) && text.length >= 32) {
                                cipherHex = text;
                                break;
                            }
                        }
                        finally {
                            clearTimeout(timeout);
                        }
                    }
                    catch {
                        // Try the next gateway.
                    }
                }
                if (!cipherHex) {
                    return (0, commandResult_1.commandFailed)('chat_media_not_found', `Encrypted content was not found for ${parsed.pinId}.`);
                }
                const plain = (0, privateChat_2.decryptPrivateFileHex)(cipherHex, sharedSecret);
                if (!plain || !plain.length) {
                    return (0, commandResult_1.commandFailed)('chat_media_decrypt_failed', 'The attachment could not be decrypted with this conversation key.');
                }
                return (0, commandResult_1.commandSuccess)({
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
                    return (0, commandResult_1.commandFailed)('missing_turn_file', 'chat interim requires --turn-file pointing at the turn ticket.');
                }
                const textResult = (0, privateChatInterimTurn_1.normalizeInterimMessageText)(rawInput.text);
                if (!textResult.ok) {
                    return (0, commandResult_1.commandFailed)('invalid_interim_text', textResult.error);
                }
                const quota = await (0, privateChatInterimTurn_1.consumePrivateChatTurnQuota)({ turnFilePath: turnFile });
                if (!quota.ok) {
                    const messages = {
                        ticket_not_found: 'No valid turn ticket at the given path — interim sends only work inside an active chat reply turn.',
                        ticket_expired: 'The turn ticket expired — interim sends only work inside the issuing reply turn.',
                        ticket_exhausted: 'The turn ticket has no interim sends left.',
                    };
                    return (0, commandResult_1.commandFailed)('interim_' + quota.error, messages[quota.error]);
                }
                const ticket = quota.context;
                const actor = await resolveActorChatContext(rawInput.from);
                if ('failure' in actor) {
                    return actor.failure;
                }
                const state = await actor.runtimeStateStore.readState();
                if (!state.identity) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before sending private chat.');
                }
                if (ticket.peerGlobalMetaId === state.identity.globalMetaId) {
                    return (0, commandResult_1.commandFailed)('interim_self_send', 'The turn ticket does not address a peer conversation.');
                }
                let privateChatIdentity;
                try {
                    privateChatIdentity = await actor.signer.getPrivateChatIdentity();
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('identity_secret_missing', error instanceof Error ? error.message : 'Local private chat key is missing from the secret store.');
                }
                let peerChatPublicKey = null;
                const outcome = await lookupPeerChatPublicKey(ticket.peerGlobalMetaId, {
                    chainApiBaseUrl: input.chainApiBaseUrl,
                });
                if (outcome.status === 'found') {
                    peerChatPublicKey = outcome.chatPublicKey;
                }
                if (!peerChatPublicKey) {
                    return (0, commandResult_1.commandFailed)('peer_chat_public_key_lookup_unreachable', 'Could not resolve the peer chat public key for the interim send; please retry shortly.', { data: { target: ticket.peerGlobalMetaId, errors: outcome.errors } });
                }
                const extensions = { [privateChatInterimTurn_1.CHAT_INTERIM_EXTENSION]: true };
                const sent = (0, privateChat_1.sendPrivateChat)({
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
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('chat_broadcast_failed', error instanceof Error ? error.message : 'Failed to broadcast interim private chat to chain.');
                }
                const chatTxids = Array.isArray(chatWrite.txids)
                    ? chatWrite.txids.map((entry) => normalizeText(entry)).filter(Boolean)
                    : [];
                const timestamp = Date.now();
                const pinId = normalizeText(chatWrite.pinId) || null;
                // Local records: the auto-reply state store (prompt history + echo
                // guard see the delivered text) and the UI-facing A2A store.
                await (0, privateChatStateStore_1.createPrivateChatStateStore)(actor.runtimeStateStore.paths).appendMessages([{
                        conversationId: ticket.conversationId,
                        messageId: pinId || `interim-${timestamp}`,
                        direction: 'outbound',
                        senderGlobalMetaId: state.identity.globalMetaId,
                        content: textResult.text,
                        messagePinId: pinId,
                        extensions,
                        timestamp,
                    }]).catch(() => undefined);
                await (0, conversationPersistence_1.persistA2AConversationMessageBestEffort)({
                    paths: actor.runtimeStateStore.paths,
                    local: {
                        profileSlug: node_path_1.default.basename(actor.runtimeStateStore.paths.profileRoot),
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
                return (0, commandResult_1.commandSuccess)({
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
                return (0, commandResult_1.commandSuccess)({
                    enabled: actor.autoReplyConfig.enabled,
                    acceptPolicy: actor.autoReplyConfig.acceptPolicy,
                    defaultStrategyId: actor.autoReplyConfig.defaultStrategyId,
                    maxTurns: actor.autoReplyConfig.maxTurns ?? configTypes_1.DEFAULT_AUTO_REPLY_MAX_TURNS,
                    cooldownMs: actor.autoReplyConfig.cooldownMs ?? configTypes_1.DEFAULT_AUTO_REPLY_COOLDOWN_MS,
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
                if (enabled === undefined
                    && maxTurns === undefined
                    && cooldownMs === undefined
                    && autoReplyInput.defaultStrategyId === undefined) {
                    return (0, commandResult_1.commandFailed)('missing_auto_reply_update', 'At least one auto-reply setting (enabled, maxTurns, cooldownMs, defaultStrategyId) is required.');
                }
                if (maxTurns !== undefined && !configTypes_1.AUTO_REPLY_MAX_TURNS_OPTIONS.includes(maxTurns)) {
                    return (0, commandResult_1.commandFailed)('invalid_auto_reply_max_turns', `maxTurns must be one of: ${configTypes_1.AUTO_REPLY_MAX_TURNS_OPTIONS.join(', ')}.`);
                }
                if (cooldownMs !== undefined && !configTypes_1.AUTO_REPLY_COOLDOWN_MS_OPTIONS.includes(cooldownMs)) {
                    return (0, commandResult_1.commandFailed)('invalid_auto_reply_cooldown_ms', `cooldownMs must be one of: ${configTypes_1.AUTO_REPLY_COOLDOWN_MS_OPTIONS.join(', ')}.`);
                }
                try {
                    await persistAutoReplyConfig(actor.homeDir, { enabled, maxTurns, cooldownMs });
                }
                catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    console.warn('[chat] failed to persist auto-reply config', error);
                    return (0, commandResult_1.commandFailed)('auto_reply_persist_failed', `Failed to save the auto-reply setting: ${message}`);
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
                return (0, commandResult_1.commandSuccess)({
                    enabled: actor.autoReplyConfig.enabled,
                    defaultStrategyId: actor.autoReplyConfig.defaultStrategyId,
                    maxTurns: actor.autoReplyConfig.maxTurns ?? configTypes_1.DEFAULT_AUTO_REPLY_MAX_TURNS,
                    cooldownMs: actor.autoReplyConfig.cooldownMs ?? configTypes_1.DEFAULT_AUTO_REPLY_COOLDOWN_MS,
                });
            },
            stopConversation: async ({ from, peer }) => {
                const actor = await resolveActorChatContext(from);
                if ('failure' in actor) {
                    return actor.failure;
                }
                const normalizedPeer = normalizeText(peer);
                if (!normalizedPeer) {
                    return (0, commandResult_1.commandFailed)('missing_peer', 'Peer globalMetaId is required.');
                }
                const conversation = await actor.privateChatStateStore.getConversationByPeer(normalizedPeer);
                if (!conversation) {
                    return (0, commandResult_1.commandFailed)('conversation_not_found', 'No conversation found for this peer.');
                }
                await actor.privateChatStateStore.upsertConversation({
                    ...conversation,
                    state: 'closed',
                    updatedAt: Date.now(),
                });
                return (0, commandResult_1.commandSuccess)({ conversationId: conversation.conversationId, state: 'closed' });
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
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before uploading files.');
                }
                try {
                    const network = await resolveFileUploadNetworkForHome(rawInput.network, actor.homeDir);
                    // Same workspace gate as the other chain-write routes: in-workspace
                    // files upload freely, anything else needs the explicit consent flag.
                    const gatedUpload = (0, profileUploadGate_1.createProfileScopedUpload)({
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
                    return (0, commandResult_1.commandSuccess)(result);
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('file_upload_failed', error instanceof Error ? error.message : String(error));
                }
            },
            uploadLarge: async (rawInput) => {
                const actor = await resolveActorWriteContext(rawInput.from);
                if ('failure' in actor) {
                    return actor.failure;
                }
                const state = await actor.runtimeStateStore.readState();
                if (!state.identity) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before uploading files.');
                }
                try {
                    const network = await resolveFileUploadNetworkForHome(rawInput.network, actor.homeDir);
                    // Workspace gate first; the large uploader runs only for in-workspace
                    // (or consented) files, same rule as the direct route.
                    const gateCheck = await (0, profileUploadGate_1.createProfileScopedUpload)({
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
                        directMaxBytes: uploadLargeFile_1.FILE_UPLOAD_LARGE_DIRECT_MAX_BYTES,
                        sponsorDirectMaxBytes: uploadLargeFile_1.FILE_UPLOAD_LARGE_DIRECT_MAX_BYTES,
                        mvcSponsorClient: await resolveMvcSponsorUploadClientForHome(actor.homeDir, network),
                    });
                    return (0, commandResult_1.commandSuccess)(result);
                }
                catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    const code = readKnownLargeFileUploadErrorCode(error);
                    const data = readLargeFileUploadFailureData(error);
                    if (code) {
                        return (0, commandResult_1.commandFailed)(code, message, data ? { data } : undefined);
                    }
                    return (0, commandResult_1.commandFailed)('file_upload_failed', message, data ? { data } : undefined);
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
                    return (0, commandResult_1.commandFailed)('trace_not_found', `Trace not found: ${traceId}`);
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
                return (0, commandResult_1.commandSuccess)(await buildTraceInspectorPayload({
                    traceId,
                    trace: currentTrace,
                    sessionStateStore,
                    ratingDetailStateStore,
                    chainApiBaseUrl: input.chainApiBaseUrl,
                    daemon: input.getDaemonRecord(),
                    unifiedTranscriptItems: orderHistoryProjection.unifiedTranscriptItems,
                    chainTranscriptItems: orderHistoryProjection.chainTranscriptItems,
                }));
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
                    const events = (0, traceWatch_1.buildTraceWatchEvents)({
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
                        const serialized = (0, traceWatch_1.serializeTraceWatchEvents)(combinedEvents);
                        if (combinedEvents.at(-1)?.terminal || Date.now() >= deadline) {
                            return serialized;
                        }
                    }
                    else {
                        if (projectedEvents.length > 0) {
                            return (0, traceWatch_1.serializeTraceWatchEvents)(projectedEvents);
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
                        const finalEvents = (0, traceWatch_1.buildTraceWatchEvents)({
                            traceId: normalizedTraceId,
                            sessions: finalState.sessions,
                            snapshots: finalState.publicStatusSnapshots,
                        });
                        return (0, traceWatch_1.serializeTraceWatchEvents)(finalEvents);
                    }
                    await sleep(Math.min(TRACE_WATCH_POLL_INTERVAL_MS, remainingMs));
                }
            },
            listSessions: async (request = {}) => {
                let profiles = await (0, identityProfiles_1.listIdentityProfiles)(normalizedSystemHomeDir).catch(() => []);
                const requestedFrom = normalizeText(request.from);
                if (requestedFrom) {
                    const selectedProfile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedFrom);
                    if (!selectedProfile) {
                        return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedFrom}`);
                    }
                    const selectedHomeDir = node_path_1.default.resolve(selectedProfile.homeDir);
                    profiles = profiles.filter((profile) => node_path_1.default.resolve(profile.homeDir) === selectedHomeDir);
                }
                else if (request.all === false) {
                    const activeHomeDir = node_path_1.default.resolve(input.homeDir);
                    profiles = profiles.filter((profile) => node_path_1.default.resolve(profile.homeDir) === activeHomeDir);
                }
                const results = [];
                const seenSessionIds = new Set();
                const seenPeerWindowKeys = new Set();
                const buildPeerWindowKey = (localGlobalMetaId, peerGlobalMetaId) => {
                    const local = normalizeText(localGlobalMetaId);
                    const peer = normalizeText(peerGlobalMetaId);
                    return local && peer ? `${local}::${peer}` : null;
                };
                const buildSellerRefundTraceSession = (order, profile) => {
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
                const pushSession = (session, options = {}) => {
                    if (!session || typeof session !== 'object' || Array.isArray(session)) {
                        return;
                    }
                    const record = session;
                    const sessionId = normalizeText(record.sessionId);
                    if (!sessionId || seenSessionIds.has(sessionId)) {
                        return;
                    }
                    const peerWindowKey = buildPeerWindowKey(normalizeText(record.localMetabotGlobalMetaId) || options.localGlobalMetaId, record.peerGlobalMetaId);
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
                        const unifiedSessions = await (0, traceProjection_1.listUnifiedA2ATraceSessionsForProfile)({
                            profile,
                            daemon: input.getDaemonRecord(),
                        });
                        for (const session of unifiedSessions) {
                            pushSession(session, {
                                localGlobalMetaId: profile.globalMetaId,
                                dedupeByPeer: true,
                            });
                        }
                    }
                    catch {
                        // Skip profiles with unreadable unified A2A conversations.
                    }
                    try {
                        const store = (0, sessionStateStore_1.createSessionStateStore)(profile.homeDir);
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
                    }
                    catch {
                        // Skip profiles with unreadable session state
                    }
                    try {
                        const runtimeState = await (0, runtimeStateStore_1.createRuntimeStateStore)(profile.homeDir).readState();
                        const refundOrderIds = new Set((0, providerOperations_1.buildSellerReceivedRefundItems)(runtimeState).map((item) => normalizeText(item.orderId)));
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
                    }
                    catch {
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
                return (0, commandResult_1.commandSuccess)({
                    sessions: results.slice(0, limit),
                    stats: { totalCount, callerCount, providerCount, lastUpdatedAt },
                });
            },
            getSession: async ({ from, sessionId }) => {
                const normalizedSessionId = normalizeText(sessionId);
                if (!normalizedSessionId) {
                    return (0, commandResult_1.commandFailed)('missing_session_id', 'Session ID is required.');
                }
                let profiles = await (0, identityProfiles_1.listIdentityProfiles)(normalizedSystemHomeDir).catch(() => []);
                const requestedFrom = normalizeText(from);
                if (requestedFrom) {
                    const selectedProfile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedFrom);
                    if (!selectedProfile) {
                        return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedFrom}`);
                    }
                    const selectedHomeDir = node_path_1.default.resolve(selectedProfile.homeDir);
                    profiles = profiles.filter((profile) => node_path_1.default.resolve(profile.homeDir) === selectedHomeDir);
                }
                for (const profile of profiles) {
                    try {
                        const unifiedSession = await (0, traceProjection_1.getUnifiedA2ATraceSessionForProfile)({
                            profile,
                            sessionId: normalizedSessionId,
                            daemon: input.getDaemonRecord(),
                        });
                        if (unifiedSession) {
                            const privateHistoryProjection = await buildPeerPrivateHistoryProjectionForUnifiedSession({
                                profile,
                                session: unifiedSession,
                            }).catch(() => null);
                            return (0, commandResult_1.commandSuccess)(enrichUnifiedSessionWithPeerHistory(unifiedSession, privateHistoryProjection));
                        }
                    }
                    catch {
                        // Try legacy session-state for this profile below.
                    }
                    try {
                        const store = (0, sessionStateStore_1.createSessionStateStore)(profile.homeDir);
                        const state = await store.readState();
                        const session = state.sessions.find((s) => s.sessionId === normalizedSessionId) ?? null;
                        const profileRuntimeStateStore = (0, runtimeStateStore_1.createRuntimeStateStore)(profile.homeDir);
                        let trace = null;
                        try {
                            const runtimeState = await profileRuntimeStateStore.readState();
                            trace = runtimeState.traces.find((entry) => (normalizeText(entry.traceId) === normalizedSessionId
                                || normalizeText(entry.a2a?.sessionId) === normalizedSessionId
                                || normalizeText(entry.session?.id) === normalizedSessionId
                                || (session && normalizeText(entry.traceId) === normalizeText(session.traceId)))) ?? null;
                        }
                        catch {
                            trace = null;
                        }
                        if (!session && !trace)
                            continue;
                        const transcriptItems = state.transcriptItems.filter((item) => item.sessionId === normalizedSessionId).sort((left, right) => normalizeTraceTimestamp(left.timestamp) - normalizeTraceTimestamp(right.timestamp));
                        const taskRuns = state.taskRuns.filter((run) => run.sessionId === normalizedSessionId).sort((left, right) => left.createdAt - right.createdAt);
                        const publicStatusSnapshots = state.publicStatusSnapshots.filter((snap) => snap.sessionId === normalizedSessionId).sort((left, right) => normalizeTraceTimestamp(left.resolvedAt) - normalizeTraceTimestamp(right.resolvedAt));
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
                                ratingDetailStateStore: (0, ratingDetailState_1.createRatingDetailStateStore)(profile.homeDir),
                                chainApiBaseUrl: input.chainApiBaseUrl,
                                daemon: input.getDaemonRecord(),
                                selectedSessionId: session ? normalizedSessionId : normalizeText(currentTrace.a2a?.sessionId) || normalizedSessionId,
                                unifiedTranscriptItems: orderHistoryProjection.unifiedTranscriptItems,
                                chainTranscriptItems: privateHistoryProjection?.transcriptItems
                                    ?? orderHistoryProjection.chainTranscriptItems,
                            });
                            return (0, commandResult_1.commandSuccess)({
                                ...payload,
                                localMetabotName: privateHistoryProjection?.localName ?? profile.name,
                                localMetabotGlobalMetaId: profile.globalMetaId,
                                localMetabotAvatar: privateHistoryProjection?.localAvatar ?? null,
                                peerGlobalMetaId,
                                peerName: privateHistoryProjection?.peerName ?? null,
                                peerAvatar: privateHistoryProjection?.peerAvatar ?? null,
                            });
                        }
                        if (!session)
                            continue;
                        const latestStatusSnapshot = publicStatusSnapshots.at(-1) ?? null;
                        return (0, commandResult_1.commandSuccess)({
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
                            localUiUrl: (0, conversationUrl_1.buildConversationLocalUiUrl)(input.getDaemonRecord(), profile.globalMetaId, peerGlobalMetaId)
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
                    }
                    catch {
                        // Try next profile
                    }
                }
                return (0, commandResult_1.commandFailed)('session_not_found', `A2A session not found: ${normalizedSessionId}`);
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
                const profiles = await (0, identityProfiles_1.listIdentityProfiles)(normalizedSystemHomeDir).catch(() => []);
                const runtimeStore = (0, llmRuntimeStore_1.createLlmRuntimeStore)(input.homeDir);
                const runtimeState = await runtimeStore.read();
                const sessions = input.llmExecutor
                    ? await input.llmExecutor.listSessions(1000)
                    : [];
                const totalExecutions = sessions.length;
                const completedExecutions = sessions.filter((session) => session.status === 'completed').length;
                return (0, commandResult_1.commandSuccess)({
                    botCount: profiles.length,
                    healthyRuntimes: runtimeState.runtimes.filter((runtime) => runtime.health === 'healthy').length,
                    totalExecutions,
                    successRate: totalExecutions > 0
                        ? Math.round((completedExecutions / totalExecutions) * 100)
                        : 0,
                });
            },
            listProfiles: async () => {
                const profiles = await (0, metabotProfileManager_1.listMetabotProfiles)(normalizedSystemHomeDir);
                // The default Bot is the machine twin: isActive is derived live from
                // the twin role on every call, so twin changes are reflected while the
                // daemon keeps running. When no Bot carries the twin role yet, fall
                // back to the startup home so existing deployments still show their
                // boot-time Bot as the default until the invariant repair runs.
                const twinSlug = await (0, twinRole_1.resolveCurrentTwinSlug)(normalizedSystemHomeDir).catch(() => null);
                const fallbackHomeDir = node_path_1.default.resolve(input.homeDir);
                const profilesWithSetup = await Promise.all(profiles.map(async (profile) => {
                    const runtimeState = await (0, runtimeStateStore_1.createRuntimeStateStore)(profile.homeDir).readState().catch(() => null);
                    return {
                        ...profile,
                        isActive: twinSlug !== null
                            ? profile.slug === twinSlug
                            : node_path_1.default.resolve(profile.homeDir) === fallbackHomeDir,
                        setup: buildMetabotSetupStatus(runtimeState?.identity ?? null),
                    };
                }));
                return (0, commandResult_1.commandSuccess)({
                    profiles: profilesWithSetup,
                });
            },
            getProfile: async ({ slug }) => {
                const profile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, slug);
                if (!profile) {
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${normalizeText(slug) || '<missing>'}`);
                }
                return (0, commandResult_1.commandSuccess)({ profile });
            },
            getConfig: async ({ slug }) => {
                const profile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, slug);
                if (!profile) {
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${normalizeText(slug) || '<missing>'}`);
                }
                return (0, commandResult_1.commandSuccess)(await (0, configStore_1.createConfigStore)(profile.homeDir).read());
            },
            setConfig: async (body) => {
                const slug = normalizeText(body.slug);
                const profile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, slug);
                if (!profile) {
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${slug || '<missing>'}`);
                }
                return updateConfigDefaultWriteNetwork((0, configStore_1.createConfigStore)(profile.homeDir), body);
            },
            createProfile: async (body) => {
                let createInput;
                try {
                    createInput = buildMetabotCreateInput(body);
                }
                catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    return /name is required/i.test(message)
                        ? (0, commandResult_1.commandFailed)('missing_name', 'MetaBot name is required.')
                        : (0, commandResult_1.commandFailed)('invalid_metabot_profile_create', message);
                }
                const name = createInput.name;
                // Zero-touch ownership: a Bot created without an explicit --owner is
                // owned by the machine's owner identity (the "user account").
                if (createInput.ownerGlobalMetaId == null) {
                    const localOwner = await (0, ownerIdentity_1.readOwnerIdentity)(normalizedSystemHomeDir).catch(() => null);
                    if (localOwner) {
                        createInput = { ...createInput, ownerGlobalMetaId: localOwner.globalMetaId };
                    }
                }
                const profiles = await (0, identityProfiles_1.listIdentityProfiles)(normalizedSystemHomeDir).catch(() => []);
                // Hard cap on local Bots: creating beyond the limit fails before any
                // home directory or chain work is reserved.
                if (profiles.length >= metabotProfileManager_1.MAX_LOCAL_BOT_PROFILES) {
                    return (0, commandResult_1.commandFailed)('bot_limit_reached', `MetaBot count cannot exceed ${metabotProfileManager_1.MAX_LOCAL_BOT_PROFILES}.`);
                }
                const resolvedHome = (0, profileWorkspace_1.resolveIdentityCreateProfileHome)({
                    systemHomeDir: normalizedSystemHomeDir,
                    requestedName: name,
                    profiles,
                });
                if (resolvedHome.status !== 'resolved') {
                    return (0, commandResult_1.commandFailed)('name_taken', resolvedHome.message);
                }
                const profileHomeDir = resolvedHome.homeDir;
                // Roles explicitly provided in the request body keep the healthy-only
                // availability gate; roles the system resolves below accept a
                // best-effort candidate at any tier (spec R1).
                const explicitPrimaryProvider = createInput.primaryProvider;
                const explicitFallbackProvider = createInput.fallbackProvider;
                let systemDefaultProviderRoles = [];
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
                }
                catch (error) {
                    if (error instanceof RequestedMetabotHostUnavailableError) {
                        return (0, commandResult_1.commandFailed)('requested_host_unavailable', error.message);
                    }
                    return (0, commandResult_1.commandFailed)('metabot_provider_selection_failed', error instanceof Error ? error.message : String(error));
                }
                const profileRuntimeStateStore = (0, runtimeStateStore_1.createRuntimeStateStore)(profileHomeDir);
                const profileSecretStore = (0, fileSecretStore_1.createFileSecretStore)(profileHomeDir);
                const profileSigner = createSignerForProfileHome(profileHomeDir);
                const providerValidationProfile = (0, metabotProfileManager_1.buildMetabotProfileDraftFromIdentity)({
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
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('invalid_metabot_profile_create', error instanceof Error ? error.message : String(error));
                }
                try {
                    const bootstrap = await (0, bootstrapFlow_1.runBootstrapFlow)({
                        request: {
                            name,
                        },
                        createMetabot: (0, localIdentityBootstrap_1.createLocalMetabotStep)({
                            runtimeStateStore: profileRuntimeStateStore,
                            secretStore: profileSecretStore,
                        }),
                        requestSubsidy: (0, localIdentityBootstrap_1.createMetabotSubsidyStep)({
                            runtimeStateStore: profileRuntimeStateStore,
                            requestMvcGasSubsidy: input.requestMvcGasSubsidy,
                        }),
                        syncIdentityToChain: (0, localIdentityBootstrap_1.createLocalIdentitySyncStep)({
                            runtimeStateStore: profileRuntimeStateStore,
                            signer: profileSigner,
                            stepDelayMs: input.identitySyncStepDelayMs,
                        }),
                    });
                    const nextState = await profileRuntimeStateStore.readState();
                    const identity = nextState.identity;
                    if (!identity) {
                        await node_fs_1.promises.rm(profileHomeDir, { recursive: true, force: true });
                        return (0, commandResult_1.commandFailed)('identity_bootstrap_failed', bootstrap.error ?? 'MetaBot identity bootstrap failed before the identity was ready.');
                    }
                    const chainProfile = (0, metabotProfileManager_1.buildMetabotProfileDraftFromIdentity)({
                        ...createInput,
                        homeDir: profileHomeDir,
                        globalMetaId: identity.globalMetaId,
                        mvcAddress: identity.mvcAddress,
                    });
                    let profileInfoTargets = [];
                    let profileChainWrites = [];
                    if (bootstrap.success) {
                        const bootstrapInfoTargets = buildBootstrapInfoPublishTargets({
                            name,
                            chatPublicKey: identity.chatPublicKey,
                        });
                        await (0, metabotProfileManager_1.recordMetabotInfoPublishResults)({ homeDir: profileHomeDir }, bootstrapInfoTargets, bootstrap.sync?.chainWrites ?? []);
                        profileInfoTargets = (0, metabotProfileManager_1.buildMetabotInfoPublishTargets)(chainProfile, calculateMetabotCreateInfoFields(createInput));
                        // Owner binding (IDBots port): when the Bot's owner is the local
                        // owner identity, sign the binding statement with the owner's MVC
                        // key and publish it as the Bot's /info/owner pin alongside the
                        // other create pins. The pin is signed by the Bot's key on-chain;
                        // the embedded signature proves the human owner consented.
                        {
                            const localOwner = await (0, ownerIdentity_1.readOwnerIdentity)(normalizedSystemHomeDir).catch(() => null);
                            const ownerGlobalMetaId = createInput.ownerGlobalMetaId ?? '';
                            if (localOwner && ownerGlobalMetaId.toLowerCase() === localOwner.globalMetaId.toLowerCase()) {
                                profileInfoTargets = [
                                    ...profileInfoTargets,
                                    await (0, ownerBinding_1.buildOwnerBindingPublishTarget)(localOwner, identity.globalMetaId),
                                ];
                            }
                        }
                        profileChainWrites = await (0, metabotProfileManager_1.syncMetabotInfoToChain)(profileSigner, chainProfile, profileInfoTargets, {
                            delayMs: input.identitySyncStepDelayMs,
                            operation: 'create',
                            deferPublishStateWrite: true,
                        });
                    }
                    const profile = await (0, metabotProfileManager_1.createMetabotProfileFromIdentity)(normalizedSystemHomeDir, {
                        ...createInput,
                        homeDir: profileHomeDir,
                        globalMetaId: identity.globalMetaId,
                        mvcAddress: identity.mvcAddress,
                        systemDefaultProviderRoles,
                    });
                    await (0, metabotProfileManager_1.recordMetabotInfoPublishResults)(profile, profileInfoTargets, profileChainWrites);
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
                        startBackgroundLlmDiscoverySweep(profileHomeDir, pendingProviders, input.discoverLlmRuntimes ?? llmRuntimeDiscovery_1.discoverLlmRuntimes);
                    }
                    return (0, commandResult_1.commandSuccess)({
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
                        twinInvariant: await (0, twinRole_1.applyTwinInvariant)(normalizedSystemHomeDir, createInput.botType === 'twin' ? { preferredTwinSlug: profile.slug } : {}).catch(() => null),
                    });
                }
                catch (error) {
                    await (0, metabotProfileManager_1.deleteMetabotProfile)(normalizedSystemHomeDir, resolvedHome.slug)
                        .catch(() => node_fs_1.promises.rm(profileHomeDir, { recursive: true, force: true }))
                        .catch(() => undefined);
                    const message = error instanceof Error ? error.message : String(error);
                    if (/already exists|ambiguous|duplicate/i.test(message)) {
                        return (0, commandResult_1.commandFailed)('name_taken', message);
                    }
                    return (0, commandResult_1.commandFailed)('metabot_profile_create_failed', message);
                }
            },
            bindOwner: async ({ slug }) => {
                try {
                    const profile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, slug);
                    if (!profile) {
                        return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${normalizeText(slug) || '<missing>'}`);
                    }
                    const owner = await (0, ownerIdentity_1.readOwnerIdentity)(normalizedSystemHomeDir).catch(() => null);
                    if (!owner) {
                        return (0, commandResult_1.commandFailed)('owner_missing', 'No owner identity exists on this machine. Create one with `metabot user create` first.');
                    }
                    if (!normalizeText(profile.globalMetaId)) {
                        return (0, commandResult_1.commandFailed)('identity_missing', 'This MetaBot has no GlobalMetaID yet; finish its setup first.');
                    }
                    const signer = createSignerForProfileHome(profile.homeDir);
                    const target = await (0, ownerBinding_1.buildOwnerBindingPublishTarget)(owner, profile.globalMetaId);
                    // Same publish seam as the create flow: the Bot's signer writes the
                    // /info/owner pin (traffic-sponsored first, self-pay fallback) and
                    // the payload-hash dedup makes a re-bind a no-op.
                    const chainWrites = await (0, metabotProfileManager_1.syncMetabotInfoToChain)(signer, profile, [target], {
                        delayMs: input.identitySyncStepDelayMs,
                    });
                    // Keep the local ownerGlobalMetaId binding in sync with the pin.
                    if ((profile.ownerGlobalMetaId ?? '') !== owner.globalMetaId) {
                        const botRolePath = (0, paths_1.resolveMetabotPaths)(profile.homeDir).botRoleStatePath;
                        const currentRole = await (0, botRole_1.readBotRoleInfo)(botRolePath);
                        await (0, botRole_1.writeBotRoleInfo)(botRolePath, (0, botRole_1.mergeBotRoleInfo)(currentRole, { ownerGlobalMetaId: owner.globalMetaId }));
                    }
                    const updated = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, slug);
                    return (0, commandResult_1.commandSuccess)({
                        profile: updated ?? profile,
                        chainWrites,
                        ownerBinding: {
                            owner: owner.globalMetaId,
                            path: '/info/owner',
                            pinId: chainWrites[0]?.pinId ?? null,
                        },
                    });
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('bot_owner_bind_failed', error instanceof Error ? error.message : String(error));
                }
            },
            retryProfileSetup: async ({ slug }) => {
                const profile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, slug);
                if (!profile) {
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${normalizeText(slug) || '<missing>'}`);
                }
                const runtimeStateStore = (0, runtimeStateStore_1.createRuntimeStateStore)(profile.homeDir);
                const secretStore = (0, fileSecretStore_1.createFileSecretStore)(profile.homeDir);
                const signer = createSignerForProfileHome(profile.homeDir);
                try {
                    const bootstrap = await (0, bootstrapFlow_1.runBootstrapFlow)({
                        request: { name: profile.name },
                        createMetabot: (0, localIdentityBootstrap_1.createLocalMetabotStep)({
                            runtimeStateStore,
                            secretStore,
                        }),
                        requestSubsidy: (0, localIdentityBootstrap_1.createMetabotSubsidyStep)({
                            runtimeStateStore,
                            requestMvcGasSubsidy: input.requestMvcGasSubsidy,
                        }),
                        syncIdentityToChain: (0, localIdentityBootstrap_1.createLocalIdentitySyncStep)({
                            runtimeStateStore,
                            signer,
                            stepDelayMs: input.identitySyncStepDelayMs,
                        }),
                    });
                    const runtimeState = await runtimeStateStore.readState();
                    const identity = runtimeState.identity;
                    if (!identity) {
                        return (0, commandResult_1.commandFailed)('identity_bootstrap_failed', 'Local MetaBot identity is missing.');
                    }
                    const bootstrapInfoTargets = buildBootstrapInfoPublishTargets({
                        name: profile.name,
                        chatPublicKey: identity.chatPublicKey,
                    });
                    await (0, metabotProfileManager_1.recordMetabotInfoPublishResults)(profile, bootstrapInfoTargets, bootstrap.sync?.chainWrites ?? []);
                    if (!bootstrap.success) {
                        return (0, commandResult_1.commandFailed)('metabot_setup_retry_failed', bootstrap.error ?? 'MetaBot setup retry failed.', {
                            data: {
                                profile,
                                subsidy: bootstrap.subsidy,
                                setup: buildMetabotSetupStatus(identity),
                            },
                        });
                    }
                    const profileInfoTargets = (0, metabotProfileManager_1.buildMetabotInfoPublishTargets)(profile, calculateMetabotStoredInfoFields(profile));
                    const profileChainWrites = await (0, metabotProfileManager_1.syncMetabotInfoToChain)(signer, profile, profileInfoTargets, {
                        delayMs: input.identitySyncStepDelayMs,
                        operation: 'create',
                        deferPublishStateWrite: true,
                    });
                    await (0, metabotProfileManager_1.recordMetabotInfoPublishResults)(profile, profileInfoTargets, profileChainWrites);
                    return (0, commandResult_1.commandSuccess)({
                        profile,
                        identity,
                        chainWrites: [...(bootstrap.sync?.chainWrites ?? []), ...profileChainWrites],
                        subsidy: bootstrap.subsidy,
                        setup: buildMetabotSetupStatus(identity),
                    });
                }
                catch (error) {
                    const runtimeState = await runtimeStateStore.readState().catch(() => null);
                    const message = error instanceof Error ? error.message : String(error);
                    return (0, commandResult_1.commandFailed)('metabot_setup_retry_failed', message, {
                        data: {
                            profile,
                            setup: buildMetabotSetupStatus(runtimeState?.identity ?? null),
                        },
                    });
                }
            },
            updateProfile: async (body) => {
                const slug = normalizeText(body.slug);
                const current = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, slug);
                if (!current) {
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${slug || '<missing>'}`);
                }
                let update;
                try {
                    update = buildMetabotUpdateInput(body);
                    if (update.name !== undefined && update.name !== current.name) {
                        const profiles = await (0, identityProfiles_1.listIdentityProfiles)(normalizedSystemHomeDir).catch(() => []);
                        const duplicate = (0, profileNameResolution_1.resolveProfileNameConflict)(update.name, profiles.filter((profile) => profile.slug !== current.slug));
                        if (duplicate.status === 'matched' && duplicate.matchType !== 'ranked') {
                            return (0, commandResult_1.commandFailed)('name_taken', `MetaBot name already exists: ${update.name}`);
                        }
                        if (duplicate.status === 'ambiguous') {
                            return (0, commandResult_1.commandFailed)('name_taken', duplicate.message);
                        }
                    }
                    await validateMetabotProviderAvailability(current, update);
                    const effectiveAllowChatSkills = update.allowChatSkills !== undefined
                        ? update.allowChatSkills
                        : current.allowChatSkills;
                    const primaryProviderChanged = (update.primaryProvider !== undefined
                        && update.primaryProvider !== (current.primaryProvider ?? null));
                    if (effectiveAllowChatSkills.length > 0
                        && (update.allowChatSkills !== undefined || primaryProviderChanged)) {
                        const runtimeStore = (0, llmRuntimeStore_1.createLlmRuntimeStore)(current.homeDir);
                        const bindingStore = (0, llmBindingStore_1.createLlmBindingStore)(current.homeDir);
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
                        const validation = await (0, chatSkillPolicy_1.validateAllowChatSkills)({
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
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('invalid_metabot_profile_update', error instanceof Error ? error.message : String(error));
                }
                const changedFields = calculateMetabotChangedFields(current, update);
                const chainProfile = buildMetabotChainProfile(current, update);
                const updateInfoTargets = (0, metabotProfileManager_1.buildMetabotInfoPublishTargets)(chainProfile, calculateMetabotUpdateInfoFields(current, update));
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
                        const profile = await (0, metabotProfileManager_1.updateMetabotProfile)(normalizedSystemHomeDir, slug, update);
                        let chatSkillChainWrites = [];
                        let chainSync = { ok: true };
                        if (updateInfoTargets.length > 0 && current.globalMetaId) {
                            try {
                                const profileSigner = createSignerForProfileHome(current.homeDir);
                                chatSkillChainWrites = await (0, metabotProfileManager_1.syncMetabotInfoToChain)(profileSigner, profile, updateInfoTargets, {
                                    deferPublishStateWrite: true,
                                });
                                await (0, metabotProfileManager_1.recordMetabotInfoPublishResults)(profile, updateInfoTargets, chatSkillChainWrites);
                            }
                            catch (error) {
                                chainSync = {
                                    ok: false,
                                    error: error instanceof Error ? error.message : String(error),
                                };
                            }
                        }
                        return (0, commandResult_1.commandSuccess)({
                            profile,
                            chainWrites: chatSkillChainWrites,
                            chainSync,
                        });
                    }
                    catch (error) {
                        const message = error instanceof Error ? error.message : String(error);
                        if (/not found/i.test(message)) {
                            return (0, commandResult_1.commandFailed)('profile_not_found', message);
                        }
                        return (0, commandResult_1.commandFailed)('metabot_profile_update_failed', message);
                    }
                }
                let chainWrites = [];
                if ((changedFields.length > 0 || updateInfoTargets.length > 0) && !current.globalMetaId) {
                    return (0, commandResult_1.commandFailed)('chain_identity_missing', 'This MetaBot has no chained identity yet, so profile changes cannot be saved safely.');
                }
                if (updateInfoTargets.length > 0) {
                    try {
                        const profileSigner = createSignerForProfileHome(current.homeDir);
                        chainWrites = await (0, metabotProfileManager_1.syncMetabotInfoToChain)(profileSigner, chainProfile, updateInfoTargets, {
                            deferPublishStateWrite: true,
                        });
                    }
                    catch (error) {
                        return (0, commandResult_1.commandFailed)('chain_sync_failed', `Chain sync failed: ${error instanceof Error ? error.message : String(error)}`);
                    }
                }
                try {
                    const profile = await (0, metabotProfileManager_1.updateMetabotProfile)(normalizedSystemHomeDir, slug, update);
                    await (0, metabotProfileManager_1.recordMetabotInfoPublishResults)(profile, updateInfoTargets, chainWrites);
                    const projectionFields = ['name', 'bio', 'role', 'soul', 'goal'];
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
                        ? await (0, twinRole_1.applyTwinInvariant)(normalizedSystemHomeDir, { preferredTwinSlug: profile.slug }).catch(() => null)
                        : null;
                    return (0, commandResult_1.commandSuccess)({
                        profile,
                        chainWrites,
                        // This path only reaches success when the chain publish succeeded
                        // (or nothing needed publishing), hence the constant ok flag.
                        chainSync: { ok: true },
                        ...(hostPersonaProjection ? { hostPersonaProjection } : {}),
                        ...(twinInvariant ? { twinInvariant } : {}),
                    });
                }
                catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    if (/not found/i.test(message)) {
                        return (0, commandResult_1.commandFailed)('profile_not_found', message);
                    }
                    return (0, commandResult_1.commandFailed)('metabot_profile_update_failed', message);
                }
            },
            uploadHomepageFile: async (body) => {
                const slug = normalizeText(body.slug);
                const current = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, slug);
                if (!current) {
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${slug || '<missing>'}`);
                }
                if (!current.globalMetaId) {
                    return (0, commandResult_1.commandFailed)('chain_identity_missing', 'This MetaBot has no chained identity yet, so homepage files cannot be uploaded safely.');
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
                    return (0, commandResult_1.commandSuccess)(result);
                }
                catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    const code = readKnownLargeFileUploadErrorCode(error);
                    const data = readLargeFileUploadFailureData(error);
                    if (code) {
                        return (0, commandResult_1.commandFailed)(code, message, data ? { data } : undefined);
                    }
                    return (0, commandResult_1.commandFailed)('homepage_upload_failed', message, data ? { data } : undefined);
                }
            },
            getWallet: async ({ slug }) => {
                try {
                    const resolved = await resolveBotWalletContext(slug);
                    if ('failure' in resolved) {
                        return resolved.failure;
                    }
                    const balances = await (0, nativeWallet_1.queryWalletBalances)({
                        identity: resolved.identity,
                        adapters,
                        chain: 'all',
                    });
                    if (!balances.ok) {
                        return balances;
                    }
                    return (0, commandResult_1.commandSuccess)({
                        wallet: {
                            ...resolved.wallet,
                            balances: balances.data.balances,
                        },
                    });
                }
                catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    if (/not found/i.test(message)) {
                        return (0, commandResult_1.commandFailed)('profile_not_found', message);
                    }
                    return (0, commandResult_1.commandFailed)('metabot_wallet_unavailable', message);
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
                return (0, nativeWallet_1.previewWalletTransfer)({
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
                return (0, nativeWallet_1.confirmWalletTransfer)({
                    identity: resolved.identity,
                    adapters,
                    toAddress,
                    amountRaw,
                    secretStore: (0, fileSecretStore_1.createFileSecretStore)(resolved.profile.homeDir),
                });
            },
            getBackup: async ({ slug }) => {
                try {
                    const backup = await (0, metabotProfileManager_1.getMetabotMnemonicBackup)(normalizedSystemHomeDir, slug);
                    return (0, commandResult_1.commandSuccess)({ backup });
                }
                catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    if (/not found/i.test(message)) {
                        return (0, commandResult_1.commandFailed)('profile_not_found', message);
                    }
                    return (0, commandResult_1.commandFailed)('metabot_backup_unavailable', message);
                }
            },
            deleteProfile: async ({ slug }) => {
                try {
                    const result = await (0, metabotProfileManager_1.deleteMetabotProfile)(normalizedSystemHomeDir, slug);
                    // Deleting the twin repairs the invariant by promoting the
                    // earliest-created remaining Bot. Best-effort, never blocks.
                    const twinInvariant = await (0, twinRole_1.applyTwinInvariant)(normalizedSystemHomeDir, {})
                        .catch(() => null);
                    return (0, commandResult_1.commandSuccess)({
                        deleted: true,
                        profile: result.profile,
                        removedExecutorSessions: result.removedExecutorSessions,
                        ...(twinInvariant?.promoted ? { twinInvariant } : {}),
                    });
                }
                catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    if (/not found/i.test(message)) {
                        return (0, commandResult_1.commandFailed)('profile_not_found', message);
                    }
                    return (0, commandResult_1.commandFailed)('metabot_profile_delete_failed', message);
                }
            },
            listRuntimes: async (request = {}) => {
                const requestedSlug = normalizeText(request.from);
                const selectedProfile = requestedSlug
                    ? await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedSlug)
                    : null;
                if (requestedSlug && !selectedProfile) {
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedSlug}`);
                }
                const profileHomeDir = selectedProfile?.homeDir ?? input.homeDir;
                const runtimeStore = (0, llmRuntimeStore_1.createLlmRuntimeStore)(profileHomeDir);
                const state = await runtimeStore.read();
                const discoveryStatus = llmDiscoveryStatusForHomeDir(profileHomeDir);
                return (0, commandResult_1.commandSuccess)({
                    ...state,
                    ...(discoveryStatus ? { discoveryStatus } : {}),
                });
            },
            discoverRuntimes: async (request = {}) => {
                const requestedSlug = normalizeText(request.from);
                const selectedProfile = requestedSlug
                    ? await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedSlug)
                    : null;
                if (requestedSlug && !selectedProfile) {
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedSlug}`);
                }
                const profileHomeDir = selectedProfile?.homeDir ?? input.homeDir;
                const providers = normalizeDiscoveryProviders(request.providers);
                const discover = input.discoverLlmRuntimes ?? llmRuntimeDiscovery_1.discoverLlmRuntimes;
                if (request.background === true) {
                    startBackgroundLlmDiscoverySweep(profileHomeDir, providers, discover);
                    const runtimeStore = (0, llmRuntimeStore_1.createLlmRuntimeStore)(profileHomeDir);
                    const state = await runtimeStore.read();
                    return (0, commandResult_1.commandSuccess)({ status: 'running', runtimes: state.runtimes });
                }
                const result = await runTrackedLlmDiscoverySweep(profileHomeDir, providers, discover);
                return (0, commandResult_1.commandSuccess)(result);
            },
            testRuntime: async (request) => {
                const requestedSlug = normalizeText(request.from);
                const runtimeId = normalizeText(request.runtimeId);
                const selectedProfile = requestedSlug
                    ? await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, requestedSlug)
                    : null;
                if (requestedSlug && !selectedProfile) {
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${requestedSlug}`);
                }
                const runtimeStore = (0, llmRuntimeStore_1.createLlmRuntimeStore)(selectedProfile?.homeDir ?? input.homeDir);
                const state = await runtimeStore.read();
                const runtime = state.runtimes.find((entry) => entry.id === runtimeId);
                if (!runtime) {
                    return (0, commandResult_1.commandFailed)('runtime_not_found', `LLM runtime was not found: ${runtimeId || '<missing>'}`);
                }
                const testedRuntime = await (input.testLlmRuntimeReadiness ?? llmRuntimeDiscovery_1.testLlmRuntimeReadiness)(runtime, {
                    env: process.env,
                });
                const updated = await runtimeStore.upsertRuntime(testedRuntime);
                return (0, commandResult_1.commandSuccess)({
                    runtime: updated.runtimes.find((entry) => entry.id === testedRuntime.id) ?? testedRuntime,
                    runtimes: updated.runtimes,
                });
            },
            listSessions: async ({ slug, limit }) => {
                if (!input.llmExecutor) {
                    return (0, commandResult_1.commandFailed)('llm_executor_not_configured', 'LLM executor is not configured.');
                }
                const normalizedSlug = normalizeText(slug);
                const sessions = await input.llmExecutor.listSessions(limit, normalizedSlug ? { metaBotSlug: normalizedSlug } : undefined);
                return (0, commandResult_1.commandSuccess)({
                    sessions,
                });
            },
        },
        llm: {
            execute: async (body) => {
                if (!input.llmExecutor) {
                    return (0, commandResult_1.commandFailed)('llm_executor_not_configured', 'LLM executor is not configured.');
                }
                const runtimeId = normalizeText(body.runtimeId);
                const runtimeStore = (0, llmRuntimeStore_1.createLlmRuntimeStore)(input.homeDir);
                const runtimeState = await runtimeStore.read();
                const runtime = runtimeState.runtimes.find((entry) => entry.id === runtimeId);
                if (!runtime) {
                    return (0, commandResult_1.commandFailed)('llm_runtime_not_found', `LLM runtime not found: ${runtimeId || '<missing>'}`);
                }
                if (runtime.health !== 'healthy') {
                    return (0, commandResult_1.commandFailed)('llm_runtime_unhealthy', `LLM runtime is not healthy: ${runtimeId}`);
                }
                const request = buildLlmExecutionRequest(body, runtime);
                if (!request) {
                    return (0, commandResult_1.commandFailed)('invalid_llm_execute_request', 'runtimeId and prompt are required.');
                }
                try {
                    const sessionId = await input.llmExecutor.execute(request);
                    return (0, commandResult_1.commandSuccess)({ sessionId, status: 'starting' });
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('llm_execute_failed', error instanceof Error ? error.message : String(error));
                }
            },
            getSession: async ({ sessionId }) => {
                if (!input.llmExecutor) {
                    return (0, commandResult_1.commandFailed)('llm_executor_not_configured', 'LLM executor is not configured.');
                }
                const session = await input.llmExecutor.getSession(sessionId);
                if (!session) {
                    return (0, commandResult_1.commandFailed)('llm_session_not_found', `LLM session not found: ${sessionId}`);
                }
                return (0, commandResult_1.commandSuccess)(session);
            },
            cancelSession: async ({ sessionId }) => {
                if (!input.llmExecutor) {
                    return (0, commandResult_1.commandFailed)('llm_executor_not_configured', 'LLM executor is not configured.');
                }
                await input.llmExecutor.cancel(sessionId);
                return (0, commandResult_1.commandSuccess)({ status: 'cancelled' });
            },
            listSessions: async ({ limit }) => {
                if (!input.llmExecutor) {
                    return (0, commandResult_1.commandFailed)('llm_executor_not_configured', 'LLM executor is not configured.');
                }
                const sessions = await input.llmExecutor.listSessions(limit);
                return (0, commandResult_1.commandSuccess)({ sessions });
            },
            streamSessionEvents: async ({ sessionId }) => {
                if (!input.llmExecutor) {
                    return (async function* emptyStream() { })();
                }
                return input.llmExecutor.streamEvents(sessionId);
            },
            listRuntimes: async () => {
                const runtimeStore = (0, llmRuntimeStore_1.createLlmRuntimeStore)(input.homeDir);
                const state = await runtimeStore.read();
                const discoveryStatus = llmDiscoveryStatusForHomeDir(input.homeDir);
                return (0, commandResult_1.commandSuccess)({
                    ...state,
                    ...(discoveryStatus ? { discoveryStatus } : {}),
                });
            },
            discoverRuntimes: async (request = {}) => {
                const providers = normalizeDiscoveryProviders(request.providers);
                const discover = input.discoverLlmRuntimes ?? llmRuntimeDiscovery_1.discoverLlmRuntimes;
                if (request.background === true) {
                    startBackgroundLlmDiscoverySweep(input.homeDir, providers, discover);
                    const runtimeStore = (0, llmRuntimeStore_1.createLlmRuntimeStore)(input.homeDir);
                    const state = await runtimeStore.read();
                    return (0, commandResult_1.commandSuccess)({ status: 'running', runtimes: state.runtimes });
                }
                const result = await runTrackedLlmDiscoverySweep(input.homeDir, providers, discover);
                return (0, commandResult_1.commandSuccess)(result);
            },
            listBindings: async (request = {}) => {
                const profile = await resolveLlmProfileForActor(request);
                if ('failure' in profile)
                    return profile.failure;
                const paths = (0, paths_1.resolveMetabotPaths)(profile.homeDir);
                const bindingStore = (0, llmBindingStore_1.createLlmBindingStore)(paths);
                const state = await bindingStore.read();
                return (0, commandResult_1.commandSuccess)(state);
            },
            upsertBindings: async ({ from, slug, bindings }) => {
                const profile = await resolveLlmProfileForActor({ from, slug });
                if ('failure' in profile)
                    return profile.failure;
                const paths = (0, paths_1.resolveMetabotPaths)(profile.homeDir);
                const bindingStore = (0, llmBindingStore_1.createLlmBindingStore)(paths);
                const state = await bindingStore.read();
                const otherBindings = state.bindings.filter((b) => b.metaBotSlug !== profile.slug);
                const normalizedBindings = bindings
                    .map((b) => {
                    const runtimeId = normalizeText(b.llmRuntimeId);
                    const role = normalizeText(b.role);
                    const id = normalizeText(b.id) || (runtimeId && role ? `lb_${profile.slug}_${runtimeId}_${role}` : '');
                    return (0, llmTypes_1.normalizeLlmBinding)({
                        ...b,
                        id,
                        metaBotSlug: profile.slug,
                    });
                })
                    .filter((b) => b !== null);
                const nextState = { ...state, bindings: [...otherBindings, ...normalizedBindings], version: state.version + 1 };
                const written = await bindingStore.write(nextState);
                return (0, commandResult_1.commandSuccess)(written);
            },
            removeBinding: async ({ from, bindingId }) => {
                const profile = await resolveLlmProfileForActor({ from });
                if ('failure' in profile)
                    return profile.failure;
                const paths = (0, paths_1.resolveMetabotPaths)(profile.homeDir);
                const bindingStore = (0, llmBindingStore_1.createLlmBindingStore)(paths);
                const state = await bindingStore.read();
                if (state.bindings.some((b) => b.id === bindingId)) {
                    const next = await bindingStore.removeBinding(bindingId);
                    return (0, commandResult_1.commandSuccess)(next);
                }
                return (0, commandResult_1.commandFailed)('binding_not_found', `Binding not found: ${bindingId}`);
            },
            getPreferredRuntime: async (request = {}) => {
                const profile = await resolveLlmProfileForActor(request);
                if ('failure' in profile)
                    return profile.failure;
                const paths = (0, paths_1.resolveMetabotPaths)(profile.homeDir);
                try {
                    const raw = await node_fs_1.promises.readFile(paths.preferredLlmRuntimePath, 'utf8');
                    const data = JSON.parse(raw);
                    return (0, commandResult_1.commandSuccess)({ runtimeId: typeof data.runtimeId === 'string' ? data.runtimeId : null });
                }
                catch {
                    return (0, commandResult_1.commandSuccess)({ runtimeId: null });
                }
            },
            setPreferredRuntime: async ({ from, slug, runtimeId }) => {
                const profile = await resolveLlmProfileForActor({ from, slug });
                if ('failure' in profile)
                    return profile.failure;
                const paths = (0, paths_1.resolveMetabotPaths)(profile.homeDir);
                await node_fs_1.promises.mkdir(node_path_1.default.dirname(paths.preferredLlmRuntimePath), { recursive: true });
                await node_fs_1.promises.writeFile(paths.preferredLlmRuntimePath, JSON.stringify({ runtimeId }, null, 2) + '\n', 'utf8');
                return (0, commandResult_1.commandSuccess)({ runtimeId });
            },
            hostExecutorStatus: async () => {
                if (!input.hostLlmExecutorBridge) {
                    return (0, commandResult_1.commandFailed)('host_executor_not_configured', 'Host LLM executor bridge is not configured.');
                }
                return (0, commandResult_1.commandSuccess)(input.hostLlmExecutorBridge.status());
            },
            hostExecutorSubmitResult: async (body) => {
                if (!input.hostLlmExecutorBridge) {
                    return (0, commandResult_1.commandFailed)('host_executor_not_configured', 'Host LLM executor bridge is not configured.');
                }
                const requestId = normalizeText(body.requestId);
                if (!requestId) {
                    return (0, commandResult_1.commandFailed)('missing_request_id', 'requestId is required.');
                }
                const accepted = input.hostLlmExecutorBridge.submitResult({
                    requestId,
                    ok: body.ok === true,
                    ...(typeof body.output === 'string' ? { output: body.output } : {}),
                    ...(typeof body.error === 'string' ? { error: body.error } : {}),
                });
                if (!accepted) {
                    return (0, commandResult_1.commandFailed)('host_executor_result_unknown', `No pending host LLM request: ${requestId}`);
                }
                return (0, commandResult_1.commandSuccess)({ accepted: true });
            },
            hostExecutorGenerate: async (body) => {
                if (!input.hostLlmExecutorBridge) {
                    return (0, commandResult_1.commandFailed)('host_executor_not_configured', 'Host LLM executor bridge is not configured.');
                }
                if (input.hostLlmExecutorBridge.connectedExecutors() === 0) {
                    return (0, commandResult_1.commandFailed)('no_host_executor', 'No host LLM executor is connected (open the DSH host first).');
                }
                const slug = normalizeText(body.botSlug);
                const profile = await (0, metabotProfileManager_1.getMetabotProfile)(normalizedSystemHomeDir, slug);
                if (!profile) {
                    return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found: ${slug || '<missing>'}`);
                }
                const paths = (0, paths_1.resolveMetabotPaths)(profile.homeDir);
                let binding;
                try {
                    binding = await (0, dshLlm_1.readDshLlmBinding)(paths.dshLlmPath);
                }
                catch {
                    binding = null;
                }
                const provider = binding?.dshLlmProvider?.trim() ?? '';
                const model = binding?.dshLlmModel?.trim() ?? '';
                if (!provider || !model) {
                    return (0, commandResult_1.commandFailed)('no_dsh_pair', 'No DSH LLM provider/model configured for this Bot.');
                }
                const system = typeof body.system === 'string' ? body.system : '';
                const prompt = typeof body.prompt === 'string' ? body.prompt : '';
                if (!system || !prompt) {
                    return (0, commandResult_1.commandFailed)('missing_payload', 'system and prompt are required.');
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
                    return (0, commandResult_1.commandFailed)('host_generate_failed', outcome?.error ?? 'Host LLM generation failed.');
                }
                return (0, commandResult_1.commandSuccess)({ output: outcome.output ?? '' });
            },
            hostExecutorEvents: () => {
                const bridge = input.hostLlmExecutorBridge;
                if (!bridge)
                    return Promise.resolve(null);
                // Pushable queue: the bridge sink fills it, the SSE route drains it.
                // The periodic wake bounds how long a queued generator return() (route
                // disconnect) can stay parked on the wait promise before the finally
                // detach runs — a bare await would leak the sink forever.
                const HOST_EXECUTOR_STREAM_WAKE_MS = 20_000;
                return Promise.resolve((async function* hostExecutorEventStream() {
                    const queue = [];
                    let wake = null;
                    const detach = bridge.attach((request) => {
                        queue.push(request);
                        try {
                            wake?.();
                        }
                        catch {
                            // A dead wake must not break the broadcast.
                        }
                    });
                    try {
                        for (;;) {
                            while (queue.length > 0) {
                                const next = queue.shift();
                                if (next)
                                    yield next;
                            }
                            await new Promise((resolve) => {
                                let timer = setTimeout(resolve, HOST_EXECUTOR_STREAM_WAKE_MS);
                                wake = () => {
                                    clearTimeout(timer);
                                    timer = undefined;
                                    resolve();
                                };
                            });
                            wake = null;
                        }
                    }
                    finally {
                        detach();
                    }
                })());
            },
        },
    };
    // Attach the live per-home auto-reply config resolver so callers in the same
    // process (e.g. the profile auto-reply dispatcher) read the exact object that
    // setAutoReply mutates. Not an HTTP route; ignored by the router.
    handlers.resolveAutoReplyConfigForHome = resolveAutoReplyConfigForHome;
    // Attach the buyer-side boot recovery so the CLI runtime can re-arm caller
    // reply waits (and their timeout + refund path) after a daemon restart.
    // Not an HTTP route; ignored by the router.
    handlers.resumePendingCallerReplyContinuations = resumePendingCallerReplyContinuations;
    // Attach the buyer-side order deadline sweep so the CLI runtime can drive it
    // on its own fast interval; the refund sync loop also runs it inline. Not an
    // HTTP route; ignored by the router.
    handlers.sweepBuyerOrderDeadlines = runBuyerOrderDeadlineSweep;
    // Attach the resident App/Game Runtime lifecycle so the CLI runtime can
    // restore sessions and start the group chat listener on daemon start, and
    // release leases/adapters on daemon shutdown. Not an HTTP route.
    handlers.startAppSessionRuntime = async () => {
        const report = await appSessionRuntime.startRuntime();
        if (!appSessionGroupChatListener.isRunning()) {
            await appSessionGroupChatListener.start();
        }
        return report;
    };
    handlers.stopAppSessionRuntime = async () => {
        appSessionGroupChatListener.stop();
        await appSessionRuntime.dispose();
    };
    daemonHandlers = handlers;
    return handlers;
}
