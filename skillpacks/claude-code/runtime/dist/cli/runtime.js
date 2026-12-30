"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildA2ASimplemsgInboundDispatcher = buildA2ASimplemsgInboundDispatcher;
exports.refreshA2ASimplemsgListenerForIdentityProfileRegistration = refreshA2ASimplemsgListenerForIdentityProfileRegistration;
exports.createServiceRefundSyncLoop = createServiceRefundSyncLoop;
exports.getDefaultDaemonPort = getDefaultDaemonPort;
exports.readConfigValue = readConfigValue;
exports.writeConfigValue = writeConfigValue;
exports.normalizeConfigValueForKey = normalizeConfigValueForKey;
exports.getDaemonRuntimeFingerprint = getDaemonRuntimeFingerprint;
exports.buildDaemonConfigHash = buildDaemonConfigHash;
exports.tryQaQuestionBrowserPath = tryQaQuestionBrowserPath;
exports.probeDaemonStatus = probeDaemonStatus;
exports.createPrivateChatReplyRunnerForProfile = createPrivateChatReplyRunnerForProfile;
exports.replayUnhandledA2AOrderMessagesForProfiles = replayUnhandledA2AOrderMessagesForProfiles;
exports.resumePendingA2ACallerReplyWaitsForProfiles = resumePendingA2ACallerReplyWaitsForProfiles;
exports.createPrivateChatAutoReplyProfileDispatcher = createPrivateChatAutoReplyProfileDispatcher;
exports.resolvePeerChatPublicKeyFromLocalProfiles = resolvePeerChatPublicKeyFromLocalProfiles;
exports.createPeerChatPublicKeyResolver = createPeerChatPublicKeyResolver;
exports.createDefaultCliDependencies = createDefaultCliDependencies;
exports.mergeCliDependencies = mergeCliDependencies;
exports.serveCliDaemonProcess = serveCliDaemonProcess;
const node_fs_1 = __importDefault(require("node:fs"));
const node_crypto_1 = require("node:crypto");
const node_path_1 = __importDefault(require("node:path"));
const node_child_process_1 = require("node:child_process");
const node_http_1 = __importDefault(require("node:http"));
const node_https_1 = __importDefault(require("node:https"));
const node_net_1 = __importDefault(require("node:net"));
const consumers_1 = require("node:stream/consumers");
const daemonStartupDiagnostics_1 = require("./daemonStartupDiagnostics");
const claudeHookInstaller_1 = require("../core/agents/claudeHookInstaller");
const agents_1 = require("./commands/agents");
const version_1 = require("./version");
const commandResult_1 = require("../core/contracts/commandResult");
const configStore_1 = require("../core/config/configStore");
const infrastructureConfigStore_1 = require("../core/config/infrastructureConfigStore");
const configTypes_1 = require("../core/config/configTypes");
const skillCapabilityClasses_1 = require("../core/services/skillCapabilityClasses");
const trustPolicy_1 = require("../core/trust/trustPolicy");
const peerTrustResolver_1 = require("../core/trust/peerTrustResolver");
const hostSkillBinding_1 = require("../core/host/hostSkillBinding");
const hostPersonaProjection_1 = require("../core/host/hostPersonaProjection");
const grokBotBinding_1 = require("../core/host/grokBotBinding");
const grokBotWebhook_1 = require("../core/host/grokBotWebhook");
const grokBotLlmChannel_1 = require("../core/host/grokBotLlmChannel");
const noLlmIngest_1 = require("../core/surf/noLlmIngest");
const twinRole_1 = require("../core/bot/twinRole");
const identityProfiles_1 = require("../core/identity/identityProfiles");
const profileWorkspace_1 = require("../core/identity/profileWorkspace");
const profileNameResolution_1 = require("../core/identity/profileNameResolution");
const ownerIdentity_1 = require("../core/owner/ownerIdentity");
const skillResolver_1 = require("../core/skills/skillResolver");
const paths_1 = require("../core/state/paths");
const mvcPendingUtxos_1 = require("../core/chain/mvcPendingUtxos");
const store_1 = require("../core/chainhistory/store");
const readLedger_1 = require("../core/chainhistory/readLedger");
const memoryStore_1 = require("../core/memory/memoryStore");
const memoryPolicy_1 = require("../core/memory/memoryPolicy");
const memoryService_1 = require("../core/memory/memoryService");
const sessionSystemPrompt_1 = require("../core/prompt/sessionSystemPrompt");
const memoryTurnExtraction_1 = require("../core/memory/memoryTurnExtraction");
const transcriptStore_1 = require("../core/memory/transcriptStore");
const capabilityStore_1 = require("../core/memory/capabilityStore");
const dreamStore_1 = require("../core/memory/dreamStore");
const dreamService_1 = require("../core/memory/dreamService");
const hygieneStore_1 = require("../core/memory/hygieneStore");
const memoryHygieneService_1 = require("../core/memory/memoryHygieneService");
const store_2 = require("../core/schedule/store");
const service_1 = require("../core/schedule/service");
const experiencePromptBlocks_1 = require("../core/memory/experiencePromptBlocks");
const dreamPrompt_1 = require("../core/memory/dreamPrompt");
const experienceStore_1 = require("../core/memory/experienceStore");
const impressionStore_1 = require("../core/memory/impressionStore");
const contactNames_1 = require("../core/memory/contactNames");
const knowledgeStore_1 = require("../core/memory/knowledgeStore");
const knowledgePromptBlocks_1 = require("../core/memory/knowledgePromptBlocks");
const procedureStore_1 = require("../core/memory/procedureStore");
const chatPersonaLoader_1 = require("../core/chat/chatPersonaLoader");
const orchestrationStore_1 = require("../core/memory/orchestrationStore");
const twinRole_2 = require("../core/bot/twinRole");
const homeSelection_1 = require("../core/state/homeSelection");
const runtimeStateStore_1 = require("../core/state/runtimeStateStore");
const daemonStateStore_1 = require("../core/state/daemonStateStore");
const providerPresenceState_1 = require("../core/provider/providerPresenceState");
const onlineServiceCache_1 = require("../core/discovery/onlineServiceCache");
const onlineServiceCacheSync_1 = require("../core/discovery/onlineServiceCacheSync");
const remoteCall_1 = require("../core/delegation/remoteCall");
const ratingDetailState_1 = require("../core/ratings/ratingDetailState");
const socketPresenceDirectory_1 = require("../core/discovery/socketPresenceDirectory");
const metasoInfrastructure_1 = require("../core/network/metasoInfrastructure");
const metaAppSearchApi_1 = require("../core/metaapp/metaAppSearchApi");
const metaIdSearchApi_1 = require("../core/metaid/metaIdSearchApi");
const metaAppSource_1 = require("../core/metaapp/metaAppSource");
const search_1 = require("../core/metaweb/search");
const pinRead_1 = require("../core/metaweb/pinRead");
const pinBatchRead_1 = require("../core/metaweb/pinBatchRead");
const format_1 = require("../core/metaweb/format");
const uri_1 = require("../core/metaweb/uri");
const recall_1 = require("../core/qanda/recall");
const format_2 = require("../core/qanda/format");
const registry_1 = require("../core/metaprotocol/registry");
const format_3 = require("../core/metaprotocol/format");
const skillInstall_1 = require("../core/skills/skillInstall");
const platformRegistry_1 = require("../core/platform/platformRegistry");
const fileSecretStore_1 = require("../core/secrets/fileSecretStore");
const localMnemonicSigner_1 = require("../core/signing/localMnemonicSigner");
const trafficAccountService_1 = require("../core/traffic/trafficAccountService");
const ownerOnboarding_1 = require("../core/owner/ownerOnboarding");
const mvcSponsorWritePin_1 = require("../core/subsidy/mvcSponsorWritePin");
const writePin_1 = require("../core/chain/writePin");
const registry_2 = require("../core/chain/adapters/registry");
const nativeWallet_1 = require("../core/wallet/nativeWallet");
const daemon_1 = require("../daemon");
const defaultHandlers_1 = require("../daemon/defaultHandlers");
const automationTicks_1 = require("../daemon/automationTicks");
const grouptaskHandlers_1 = require("../daemon/grouptaskHandlers");
const engine_1 = require("../core/grouptask/engine");
const engineLog_1 = require("../core/grouptask/engineLog");
const deliverableVerification_1 = require("../core/grouptask/deliverableVerification");
const profileUploadGate_1 = require("../core/files/profileUploadGate");
const metabotProfileManager_1 = require("../core/bot/metabotProfileManager");
const store_3 = require("../core/surf/store");
const settings_1 = require("../core/surf/settings");
const format_4 = require("../core/surf/format");
const failure_1 = require("../core/surf/failure");
const studyJobs_1 = require("../core/knowledgebase/studyJobs");
const service_2 = require("../core/knowledgebase/service");
const store_4 = require("../core/knowledgebase/store");
const studyJobs_2 = require("../core/knowledgebase/studyJobs");
const kbHandlers_1 = require("../daemon/kbHandlers");
const simplemsgListener_1 = require("../core/a2a/simplemsgListener");
const simplemsgPresenceWatchdog_1 = require("../core/a2a/simplemsgPresenceWatchdog");
const simplemsgClassifier_1 = require("../core/a2a/simplemsgClassifier");
const sessionStateStore_1 = require("../core/a2a/sessionStateStore");
const orderLifecycle_1 = require("../core/orders/orderLifecycle");
const orderChatSuppression_1 = require("../core/orders/orderChatSuppression");
const privateChatAutoReply_1 = require("../core/chat/privateChatAutoReply");
const privateChatSendFailureLog_1 = require("../core/chat/privateChatSendFailureLog");
const privateChatAutoReplyBackfill_1 = require("../core/chat/privateChatAutoReplyBackfill");
const privateChatStateStore_1 = require("../core/chat/privateChatStateStore");
const privateConversation_1 = require("../core/chat/privateConversation");
const privateChatPeerDiscovery_1 = require("../core/chat/privateChatPeerDiscovery");
const chatStrategyStore_1 = require("../core/chat/chatStrategyStore");
const hostLlmChatReplyRunner_1 = require("../core/chat/hostLlmChatReplyRunner");
const privateChatAllowedSkills_1 = require("../core/chat/privateChatAllowedSkills");
const chatSkillWaitNotice_1 = require("../core/chat/chatSkillWaitNotice");
const chatEpisodeSummary_1 = require("../core/chat/chatEpisodeSummary");
const orderProtocolTextGenerator_1 = require("../core/a2a/orderProtocolTextGenerator");
const providerWorkspaceCleanup_1 = require("../core/a2a/provider/providerWorkspaceCleanup");
const servicePayment_1 = require("../core/payments/servicePayment");
const llmRuntimeStore_1 = require("../core/llm/llmRuntimeStore");
const llmBindingStore_1 = require("../core/llm/llmBindingStore");
const llmRuntimeResolver_1 = require("../core/llm/llmRuntimeResolver");
const llmRuntimeDiscovery_1 = require("../core/llm/llmRuntimeDiscovery");
const llmAvailabilityRecovery_1 = require("../core/llm/llmAvailabilityRecovery");
const hostLlmExecutorBridge_1 = require("../core/llm/hostLlmExecutorBridge");
const dshLlm_1 = require("../core/bot/dshLlm");
const platformSkillCatalog_1 = require("../core/services/platformSkillCatalog");
const executor_1 = require("../core/llm/executor");
const llmRuntimeExecution_1 = require("../core/llm/llmRuntimeExecution");
const update_1 = require("../core/system/update");
const uninstall_1 = require("../core/system/uninstall");
const DEFAULT_DAEMON_BASE_URL = 'http://127.0.0.1:10001';
// Repeated-failure log throttle: background loops (private-chat backfill,
// peer directory) retry on a schedule, so an outage would otherwise print
// the same warn line every pass. Identical scope+message collapses to one
// line per window.
const throttledWarnAt = new Map();
function warnThrottled(scope, message, windowMs = 5 * 60_000) {
    const key = `${scope}::${message}`;
    const last = throttledWarnAt.get(key) ?? 0;
    const now = Date.now();
    if (now - last < windowMs)
        return;
    throttledWarnAt.set(key, now);
    if (throttledWarnAt.size > 500) {
        for (const [entryKey, entryAt] of throttledWarnAt.entries()) {
            if (now - entryAt >= windowMs)
                throttledWarnAt.delete(entryKey);
        }
    }
    console.warn(scope, message);
}
const DEFAULT_DAEMON_HOST = '127.0.0.1';
const DEFAULT_DAEMON_START_TIMEOUT_MS = 30_000;
const DAEMON_START_POLL_INTERVAL_MS = 100;
const DAEMON_HEALTH_TIMEOUT_MS = 1_500;
const DAEMON_PREFERRED_PORT_ENV = 'METABOT_DAEMON_PREFERRED_PORT';
const DEFAULT_DAEMON_PORT = 10_001;
const DAEMON_FALLBACK_PORT_START = 10_002;
const DAEMON_FALLBACK_PORT_END = 10_020;
const TEST_FAKE_CHAIN_WRITE_ENV = 'METABOT_TEST_FAKE_CHAIN_WRITE';
const TEST_FAKE_SUBSIDY_ENV = 'METABOT_TEST_FAKE_SUBSIDY';
const TEST_FAKE_PROVIDER_CHAT_PUBLIC_KEY_ENV = 'METABOT_TEST_FAKE_PROVIDER_CHAT_PUBLIC_KEY';
const TEST_FAKE_METAWEB_REPLY_ENV = 'METABOT_TEST_FAKE_METAWEB_REPLY';
const TEST_FAKE_BUYER_RATING_REPLY_ENV = 'METABOT_TEST_FAKE_BUYER_RATING_REPLY';
const TEST_FAKE_PROVIDER_LLM_REPLY_ENV = 'METABOT_TEST_FAKE_PROVIDER_LLM_REPLY';
const TEST_SKIP_BACKGROUND_LLM_DISCOVERY_ENV = 'METABOT_TEST_SKIP_BACKGROUND_LLM_DISCOVERY';
const ALLOW_UNINDEXED_HOME_ENV = 'METABOT_ALLOW_UNINDEXED_HOME';
/** Who asked for this daemon serve process — recorded in the lifecycle journal. */
const DAEMON_START_TRIGGER_ENV = 'METABOT_DAEMON_START_TRIGGER';
/** Pid of the crashed daemon this serve process replaces (respawn marker). */
const DAEMON_REPLACED_PID_ENV = 'METABOT_DAEMON_REPLACED_PID';
const DAEMON_LOG_MAX_BYTES = 5 * 1024 * 1024;
/** How often the serving daemon re-enforces the startup-log cap (writer side). */
const DAEMON_LOG_CAP_INTERVAL_MS = 60 * 60 * 1000;
const DAEMON_CONFIG_RESTART_TIMEOUT_MS = 5_000;
const METALET_HOST = 'https://www.metalet.space';
const CHAIN_NET = 'livenet';
const DEFAULT_SERVICE_REFUND_SYNC_INTERVAL_MS = 10 * 60 * 1000;
/** Scheduled-task daemon tick cadence (IDBots scheduler parity). */
const SCHEDULE_TICK_INTERVAL_MS = 30_000;
/**
 * Dream automation tick cadence (DSH plugin dream-scheduler parity):
 * 10-minute interval plus one boot pass shortly after daemon start; the
 * due-date algorithm owns catch-up, the tick stays dumb.
 */
const DREAM_AUTOMATION_TICK_INTERVAL_MS = 10 * 60_000;
const DREAM_AUTOMATION_TICK_BOOT_DELAY_MS = 15_000;
/**
 * Chain-history summary drain cadence (DSH plugin chain-history-summary
 * parity): 30-minute interval plus one boot pass.
 */
const CHAIN_HISTORY_SUMMARY_TICK_INTERVAL_MS = 30 * 60_000;
const CHAIN_HISTORY_SUMMARY_TICK_BOOT_DELAY_MS = 20_000;
let cachedDaemonRuntimeFingerprint = null;
function normalizeDispatcherPrivateChatMessage(message) {
    return {
        fromGlobalMetaId: message.fromGlobalMetaId,
        content: message.content,
        messagePinId: message.messagePinId ?? null,
        fromChatPublicKey: message.fromChatPublicKey ?? null,
        timestamp: Number.isFinite(message.timestamp) ? Math.trunc(Number(message.timestamp)) : Date.now(),
        rawMessage: message.rawMessage ?? null,
    };
}
function buildA2ASimplemsgInboundDispatcher(input) {
    const logWarning = input.logWarning ?? ((scope, error) => {
        console.warn(scope, error instanceof Error ? error.message : String(error));
    });
    return async (message) => {
        const simplemsgClassification = (0, simplemsgClassifier_1.classifySimplemsgContent)(message.content);
        const orderProtocolHandler = input.handleOrderProtocolMessage;
        if (orderProtocolHandler) {
            try {
                const result = await orderProtocolHandler(message);
                if (simplemsgClassification.kind === 'order_protocol'
                    || (result?.ok === true && result.data?.handled === true)) {
                    return;
                }
            }
            catch (error) {
                logWarning('[A2A order protocol handler]', error);
                if (simplemsgClassification.kind === 'order_protocol') {
                    return;
                }
            }
        }
        await input.handleGenericPrivateChatMessage(normalizeDispatcherPrivateChatMessage(message));
    };
}
async function refreshA2ASimplemsgListenerForIdentityProfileRegistration(input) {
    if (!input.enabled) {
        return {
            refreshed: false,
            report: null,
        };
    }
    input.watchdog?.stop();
    input.listener.stop();
    input.backfill?.stop();
    const report = await input.listener.start();
    await input.backfill?.start();
    input.watchdog?.start();
    return {
        refreshed: true,
        report,
    };
}
function createServiceRefundSyncLoop(input) {
    const intervalMs = Math.max(60_000, Math.floor(input.intervalMs ?? DEFAULT_SERVICE_REFUND_SYNC_INTERVAL_MS));
    const setIntervalFn = input.setIntervalFn
        ?? ((callback, nextIntervalMs) => setInterval(callback, nextIntervalMs));
    const clearIntervalFn = input.clearIntervalFn
        ?? ((handle) => clearInterval(handle));
    const logWarning = input.logWarning ?? ((message) => console.warn(message));
    let running = false;
    let stopped = false;
    let cleared = false;
    const runOnce = async () => {
        if (running || stopped) {
            return;
        }
        running = true;
        try {
            await input.syncRefunds();
        }
        catch (error) {
            logWarning(`[service refund sync] ${error instanceof Error ? error.message : String(error)}`);
        }
        finally {
            running = false;
        }
    };
    const handle = setIntervalFn(runOnce, intervalMs);
    handle.unref?.();
    return {
        runOnce,
        stop() {
            stopped = true;
            if (cleared) {
                return;
            }
            cleared = true;
            clearIntervalFn(handle);
        },
    };
}
function normalizeBaseUrl(value) {
    const trimmed = typeof value === 'string' ? value.trim() : '';
    return trimmed || DEFAULT_DAEMON_BASE_URL;
}
function normalizeEnvText(value) {
    return typeof value === 'string' ? value.trim() : '';
}
function toFiniteNumber(value) {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : 0;
}
async function fetchMetaletData(url) {
    const response = await fetch(url);
    const payload = await response.json();
    if (payload?.code !== 0) {
        throw new Error(payload?.message || 'Metalet request failed.');
    }
    return (payload?.data ?? null);
}
function parseDaemonPort(value) {
    const parsed = Number.parseInt(normalizeEnvText(value), 10);
    if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
        return null;
    }
    return parsed;
}
function getDefaultDaemonPort(_systemHomeDir) {
    return DEFAULT_DAEMON_PORT;
}
const SUPPORTED_CONFIG_KEYS = new Set([
    'a2a.simplemsgListenerEnabled',
    'chain.defaultWriteNetwork',
    'chain.mvcSponsorUploadEnabled',
    'automation.dreamTickEnabled',
    'automation.chainHistorySummaryEnabled',
    'trust.skillClassOverrides',
    'trust.chatTrustPolicy',
]);
function isRecord(value) {
    return typeof value === 'object' && value !== null;
}
function isSupportedConfigKey(key) {
    return SUPPORTED_CONFIG_KEYS.has(key);
}
function isSupportedBooleanConfigKey(key) {
    return key === 'a2a.simplemsgListenerEnabled'
        || key === 'chain.mvcSponsorUploadEnabled'
        || key === 'automation.dreamTickEnabled'
        || key === 'automation.chainHistorySummaryEnabled';
}
function readConfigValue(config, key) {
    if (key === 'a2a.simplemsgListenerEnabled') {
        return config.a2a.simplemsgListenerEnabled;
    }
    if (key === 'chain.defaultWriteNetwork') {
        return config.chain.defaultWriteNetwork;
    }
    if (key === 'chain.mvcSponsorUploadEnabled') {
        return config.chain.mvcSponsorUploadEnabled;
    }
    if (key === 'automation.dreamTickEnabled') {
        return config.automation.dreamTickEnabled;
    }
    if (key === 'trust.skillClassOverrides') {
        return config.trust.skillClassOverrides;
    }
    if (key === 'trust.chatTrustPolicy') {
        return config.trust.chatTrustPolicy;
    }
    return config.automation.chainHistorySummaryEnabled;
}
function writeConfigValue(config, key, value) {
    if (key === 'trust.skillClassOverrides') {
        return {
            ...config,
            trust: {
                ...config.trust,
                skillClassOverrides: (0, skillCapabilityClasses_1.normalizeSkillClassOverrides)(value),
            },
        };
    }
    if (key === 'trust.chatTrustPolicy') {
        return {
            ...config,
            trust: {
                ...config.trust,
                chatTrustPolicy: (0, trustPolicy_1.normalizeChatTrustPolicy)(value),
            },
        };
    }
    if (key === 'chain.defaultWriteNetwork') {
        return {
            ...config,
            chain: {
                ...config.chain,
                defaultWriteNetwork: value,
            },
        };
    }
    if (key === 'chain.mvcSponsorUploadEnabled') {
        return {
            ...config,
            chain: {
                ...config.chain,
                mvcSponsorUploadEnabled: value === true,
            },
        };
    }
    if (key === 'a2a.simplemsgListenerEnabled') {
        return {
            ...config,
            a2a: {
                ...config.a2a,
                simplemsgListenerEnabled: value === true,
            },
        };
    }
    if (key === 'automation.dreamTickEnabled') {
        return {
            ...config,
            automation: {
                ...config.automation,
                dreamTickEnabled: value === true,
            },
        };
    }
    if (key === 'automation.chainHistorySummaryEnabled') {
        return {
            ...config,
            automation: {
                ...config.automation,
                chainHistorySummaryEnabled: value === true,
            },
        };
    }
    return config;
}
function normalizeConfigValueForKey(input) {
    if (input.key === 'trust.skillClassOverrides' || input.key === 'trust.chatTrustPolicy') {
        // Object-valued keys arrive as JSON strings from `metabot config set`.
        let parsed = input.value;
        if (typeof input.value === 'string') {
            try {
                parsed = JSON.parse(input.value);
            }
            catch {
                return { ok: false, message: `Config key ${input.key} requires a JSON object value.` };
            }
        }
        if (input.key === 'trust.skillClassOverrides') {
            return { ok: true, value: (0, skillCapabilityClasses_1.normalizeSkillClassOverrides)(parsed) };
        }
        return { ok: true, value: (0, trustPolicy_1.normalizeChatTrustPolicy)(parsed) };
    }
    if (isSupportedBooleanConfigKey(input.key)) {
        if (typeof input.value !== 'boolean') {
            return {
                ok: false,
                message: `Config key ${input.key} requires a boolean value.`,
            };
        }
        return {
            ok: true,
            value: input.value,
        };
    }
    if (input.key === 'chain.defaultWriteNetwork') {
        const value = typeof input.value === 'string' ? input.value.trim().toLowerCase() : '';
        if (!configTypes_1.DEFAULT_WRITE_NETWORKS.includes(value)) {
            return {
                ok: false,
                message: `Config value for chain.defaultWriteNetwork must be one of ${configTypes_1.DEFAULT_WRITE_NETWORKS.join(', ')}.`,
            };
        }
        return {
            ok: true,
            value: value,
        };
    }
    return {
        ok: false,
        message: `Unsupported config key: ${input.key}`,
    };
}
async function readArtifactFile(filePath) {
    try {
        const raw = await node_fs_1.default.promises.readFile(filePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (!isRecord(parsed)) {
            return null;
        }
        return parsed;
    }
    catch (error) {
        const code = error.code;
        if (code === 'ENOENT' || error instanceof SyntaxError) {
            return null;
        }
        throw error;
    }
}
function collectRuntimeFingerprintEntries(rootDir, directory, entries) {
    for (const dirent of node_fs_1.default.readdirSync(directory, { withFileTypes: true })) {
        const absolutePath = node_path_1.default.join(directory, dirent.name);
        if (dirent.isDirectory()) {
            collectRuntimeFingerprintEntries(rootDir, absolutePath, entries);
            continue;
        }
        if (!dirent.isFile() || !absolutePath.endsWith('.js')) {
            continue;
        }
        const stat = node_fs_1.default.statSync(absolutePath);
        entries.push(`${node_path_1.default.relative(rootDir, absolutePath)}:${stat.size}:${Math.floor(stat.mtimeMs)}`);
    }
}
function getDaemonRuntimeFingerprint(rootDir) {
    const normalizedRoot = rootDir
        ? node_path_1.default.resolve(rootDir)
        : node_path_1.default.resolve(__dirname, '..');
    if (!rootDir && cachedDaemonRuntimeFingerprint) {
        return cachedDaemonRuntimeFingerprint;
    }
    const entries = [];
    try {
        collectRuntimeFingerprintEntries(normalizedRoot, normalizedRoot, entries);
    }
    catch {
        const fallbackEntry = resolveCliEntrypoint();
        try {
            const stat = node_fs_1.default.statSync(fallbackEntry);
            entries.push(`${node_path_1.default.basename(fallbackEntry)}:${stat.size}:${Math.floor(stat.mtimeMs)}`);
        }
        catch {
            entries.push(`fallback:${fallbackEntry}`);
        }
    }
    entries.sort();
    const fingerprint = (0, node_crypto_1.createHash)('sha256').update(entries.join('\n')).digest('hex');
    if (!rootDir) {
        cachedDaemonRuntimeFingerprint = fingerprint;
    }
    return fingerprint;
}
function buildDaemonConfigHash(env, options = {}) {
    return (0, node_crypto_1.createHash)('sha256')
        .update(JSON.stringify({
        runtimeFingerprint: options.runtimeFingerprint ?? getDaemonRuntimeFingerprint(),
        chainApiBaseUrl: normalizeEnvText(env.METABOT_CHAIN_API_BASE_URL),
        fakeChainWrite: normalizeEnvText(env[TEST_FAKE_CHAIN_WRITE_ENV]),
        fakeSubsidy: normalizeEnvText(env[TEST_FAKE_SUBSIDY_ENV]),
        fakeProviderChatPublicKey: normalizeEnvText(env[TEST_FAKE_PROVIDER_CHAT_PUBLIC_KEY_ENV]),
        fakeMetaWebReply: normalizeEnvText(env[TEST_FAKE_METAWEB_REPLY_ENV]),
        fakeBuyerRatingReply: normalizeEnvText(env[TEST_FAKE_BUYER_RATING_REPLY_ENV]),
    }))
        .digest('hex');
}
function normalizeHomeDir(env, cwd, options = {}) {
    return (0, homeSelection_1.resolveMetabotHomeSelectionSync)({
        env,
        cwd,
        allowUnindexedExplicitHome: options.allowUnindexedExplicitHome,
    }).homeDir;
}
function normalizeSystemHomeDir(env, cwd) {
    return (0, homeSelection_1.normalizeSystemHomeDir)(env, cwd);
}
async function resolveActorHomeDir(context, from) {
    const requestedFrom = normalizeEnvText(from);
    if (!requestedFrom) {
        return { homeDir: normalizeHomeDir(context.env, context.cwd) };
    }
    const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
    const profiles = await (0, identityProfiles_1.listIdentityProfiles)(systemHomeDir).catch(() => []);
    const resolved = (0, profileNameResolution_1.resolveProfileNameMatch)(requestedFrom, profiles);
    if (resolved.status === 'not_found') {
        return (0, commandResult_1.commandFailed)('profile_not_found', resolved.message);
    }
    if (resolved.status === 'ambiguous') {
        return (0, commandResult_1.commandFailed)('identity_profile_ambiguous', resolved.message);
    }
    return { homeDir: resolved.match.homeDir };
}
function normalizeReadOnlyIdentityProfile(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }
    const record = value;
    const name = normalizeEnvText(record.name);
    const slug = normalizeEnvText(record.slug);
    const homeDir = normalizeEnvText(record.homeDir);
    const globalMetaId = normalizeEnvText(record.globalMetaId);
    if (!name || !slug || !homeDir) {
        return null;
    }
    return {
        name,
        slug,
        aliases: Array.isArray(record.aliases)
            ? record.aliases.map((alias) => normalizeEnvText(alias)).filter(Boolean)
            : [],
        homeDir: node_path_1.default.resolve(homeDir),
        globalMetaId,
        mvcAddress: normalizeEnvText(record.mvcAddress),
        createdAt: typeof record.createdAt === 'number' && Number.isFinite(record.createdAt)
            ? record.createdAt
            : 0,
        updatedAt: typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt)
            ? record.updatedAt
            : 0,
    };
}
async function readIdentityProfilesReadonly(systemHomeDir) {
    const layout = (0, homeSelection_1.resolveMetabotManagerLayout)(systemHomeDir);
    let raw;
    try {
        raw = await node_fs_1.default.promises.readFile(layout.identityProfilesPath, 'utf8');
    }
    catch (error) {
        if (error.code === 'ENOENT') {
            return [];
        }
        throw error;
    }
    let parsed;
    try {
        parsed = JSON.parse(raw);
    }
    catch {
        return [];
    }
    const record = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed
        : {};
    const profiles = Array.isArray(record.profiles) ? record.profiles : [];
    return profiles
        .map(normalizeReadOnlyIdentityProfile)
        .filter((profile) => Boolean(profile));
}
async function resolveActorProfileReadonly(context, from) {
    const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
    const profiles = await readIdentityProfilesReadonly(systemHomeDir);
    const requestedFrom = normalizeEnvText(from);
    let profile;
    if (requestedFrom) {
        const resolved = (0, profileNameResolution_1.resolveProfileNameMatch)(requestedFrom, profiles);
        if (resolved.status === 'not_found') {
            return (0, commandResult_1.commandFailed)('profile_not_found', resolved.message);
        }
        if (resolved.status === 'ambiguous') {
            return (0, commandResult_1.commandFailed)('identity_profile_ambiguous', resolved.message);
        }
        profile = resolved.match;
    }
    else {
        const explicitHome = normalizeEnvText(context.env.METABOT_HOME);
        const selectedHome = explicitHome ? node_path_1.default.resolve(explicitHome) : await (0, twinRole_1.resolveTwinHomeDir)(systemHomeDir);
        if (!selectedHome) {
            return (0, commandResult_1.commandFailed)('profile_not_found', 'No Twin Bot profile found for dry-run delivery.');
        }
        profile = profiles.find((entry) => node_path_1.default.resolve(entry.homeDir) === selectedHome);
        if (!profile) {
            return (0, commandResult_1.commandFailed)('profile_not_found', `MetaBot profile not found in the manager index for home: ${selectedHome}`);
        }
    }
    if (!profile.globalMetaId) {
        return (0, commandResult_1.commandFailed)('identity_unavailable', `MetaBot profile ${profile.slug} does not have a globalMetaId in the manager index. Initialize or sync the profile identity before dry-run delivery.`);
    }
    return {
        homeDir: profile.homeDir,
        profile,
    };
}
async function resolveActorProfileSlug(context, input = {}) {
    const requestedSelector = normalizeEnvText(input.from) || normalizeEnvText(input.slug);
    const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
    if (requestedSelector) {
        return { slug: requestedSelector };
    }
    const profiles = await (0, identityProfiles_1.listIdentityProfiles)(systemHomeDir).catch(() => []);
    const twinHomeDir = node_path_1.default.resolve(normalizeHomeDir(context.env, context.cwd));
    const twinProfile = profiles.find((profile) => node_path_1.default.resolve(profile.homeDir) === twinHomeDir);
    if (!twinProfile?.slug) {
        return (0, commandResult_1.commandFailed)('profile_not_found', `Twin Bot profile not found in the manager index for home: ${twinHomeDir}`);
    }
    return { slug: twinProfile.slug };
}
function cloneContextWithHomeDir(context, homeDir) {
    return {
        ...context,
        env: {
            ...context.env,
            METABOT_HOME: homeDir,
        },
    };
}
function tryNormalizeHomeDir(env, cwd, options = {}) {
    try {
        return normalizeHomeDir(env, cwd, options);
    }
    catch {
        return null;
    }
}
function resolveCliEntrypoint() {
    return node_path_1.default.join(__dirname, 'main.js');
}
function resolveLocalUiPath(page) {
    if (page === 'buzz') {
        return '/ui/buzz/app/index.html';
    }
    if (page === 'chat') {
        return '/ui/chat/app/chat.html';
    }
    // Standalone console pages served by the daemon at /ui/<page>. Listed
    // explicitly so new pages are recognized by the localUiUrl plumbing the
    // moment they are added to SUPPORTED_UI_PAGES.
    if (page === 'kb' || page === 'surf' || page === 'memory' || page === 'traffic' || page === 'dream') {
        return `/ui/${page}`;
    }
    return `/ui/${page}`;
}
const BROWSER_DEEP_LINK_SCHEMES = new Set(['metaid', 'metaapp', 'metafile', 'pin']);
const BROWSER_PIN_ID_PATTERN = /^[0-9a-f]{64}i0$/iu;
const BROWSER_DOMAIN_ALIAS_PATTERN = /^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/iu;
// preview-metaapp://localhost<path-to-dir-or-entry> carries an absolute path, so
// unlike the host-only deep links above it needs its own RESTful Browser path.
const PREVIEW_METAAPP_URI_PATTERN = /^preview-metaapp:\/\/([^/?#]+)(\/.*)?$/iu;
function resolveLocalBrowserPath(uri) {
    const trimmedUri = uri.trim();
    const match = trimmedUri === uri
        ? /^([a-z][a-z0-9+.-]*):\/\/([^/?#]+)$/iu.exec(uri)
        : null;
    const scheme = match?.[1]?.toLowerCase();
    const resourceId = match?.[2];
    if (scheme && resourceId && BROWSER_DEEP_LINK_SCHEMES.has(scheme)) {
        return `/browser/${scheme}/${encodeURIComponent(resourceId)}`;
    }
    // Render preview-metaapp://localhost<path> as a path-style Browser URL so it
    // survives chat surfaces that mangle the ?uri=<encoded> query form. The host
    // and each absolute-path segment are encoded independently.
    const previewMatch = trimmedUri === uri ? PREVIEW_METAAPP_URI_PATTERN.exec(uri) : null;
    if (previewMatch) {
        const host = previewMatch[1];
        const rawPath = previewMatch[2] || '';
        const segments = rawPath.split('/').filter(Boolean).map((segment) => encodeURIComponent(segment));
        const pathSuffix = segments.length ? '/' + segments.join('/') : '';
        return `/browser/preview-metaapp/${encodeURIComponent(host)}${pathSuffix}`;
    }
    if (!match && trimmedUri === uri && BROWSER_PIN_ID_PATTERN.test(uri)) {
        return `/browser/pin/${encodeURIComponent(uri)}`;
    }
    if (!match && trimmedUri === uri && BROWSER_DOMAIN_ALIAS_PATTERN.test(uri)) {
        return `/browser/metaid/${encodeURIComponent(uri)}`;
    }
    const query = new URLSearchParams();
    query.set('uri', uri);
    return `/browser?${query.toString()}`;
}
// ---------------------------------------------------------------------------
// On-chain Q&A question routing (IDBots feat/metaweb-qa parity): a bare
// pin:// URI that IS a simplequestion pin opens the bundled qanda app's
// question page instead of the generic pin reader. The probe checks the Q&A
// index: definitive negatives (40400) are cached — non-question pins skip
// re-probing; positives are NOT cached so the page always opens fresh
// counts/answers; indeterminate failures (indexer outage) fall through to the
// generic pin reader without caching.
// ---------------------------------------------------------------------------
const QA_QUESTION_PIN_URI_PATTERN = /^pin:\/\/([0-9a-f]{64}i0)$/iu;
const qaQuestionPinNegativeCache = new Set();
function qaQuestionAppBrowserPath(pinId) {
    return `/ui/qanda/app/index.html#q/${encodeURIComponent(pinId)}`;
}
/** Test seam: probe-and-route one pin:// URI to the qanda question page. */
async function tryQaQuestionBrowserPath(uri) {
    const match = QA_QUESTION_PIN_URI_PATTERN.exec(uri.trim());
    if (!match)
        return null;
    const pinId = match[1].toLowerCase();
    if (qaQuestionPinNegativeCache.has(pinId))
        return null;
    const baseOverride = normalizeEnvText(process.env.METABOT_METAWEB_API_BASE_URL);
    try {
        await (0, recall_1.qaQuestionDetail)(pinId, {
            ...(baseOverride ? { baseUrl: baseOverride } : {}),
            timeoutMs: 4_000,
        });
        return qaQuestionAppBrowserPath(pinId);
    }
    catch (error) {
        if (error instanceof recall_1.QaRecallNotFoundError) {
            qaQuestionPinNegativeCache.add(pinId);
            if (qaQuestionPinNegativeCache.size > 500) {
                const oldest = qaQuestionPinNegativeCache.values().next().value;
                if (oldest)
                    qaQuestionPinNegativeCache.delete(oldest);
            }
        }
        return null;
    }
}
/**
 * Best-effort daemon base URL for decorating read-only results with clickable
 * http links. Unlike ensureDaemonBaseUrl this never starts or restarts a
 * daemon: links are only attached when a base URL is already configured or a
 * running daemon is reachable.
 */
async function readReachableDaemonBaseUrl(context) {
    const explicitBaseUrl = normalizeEnvText(context.env.METABOT_DAEMON_BASE_URL);
    if (explicitBaseUrl) {
        return normalizeBaseUrl(explicitBaseUrl);
    }
    const daemonRecord = await resolveDaemonRecord(context);
    if (daemonRecord?.baseUrl
        && daemonConfigMatchesContext(daemonRecord, context)
        && await isDaemonReachable(daemonRecord.baseUrl, daemonRecord.ownerId)) {
        return normalizeBaseUrl(daemonRecord.baseUrl);
    }
    return null;
}
/**
 * Builds the additive `localUiUrl` for a standalone /ui page, e.g.
 * `<base>/ui/surf?from=<slug>`. Shared by the surf/kb/dream/schedule/memory/
 * traffic command envelopes so no command hand-assembles page query strings.
 */
function buildStandalonePageLocalUiUrl(baseUrl, page, fromSlug) {
    const slug = normalizeEnvText(fromSlug);
    const suffix = slug ? `?from=${encodeURIComponent(slug)}` : '';
    return `${baseUrl}${resolveLocalUiPath(page)}${suffix}`;
}
/**
 * Adds clickable per-item http links for hosts whose markdown renderer cannot
 * intercept metaapp:// or metaid:// deep links: `localUiUrl` opens the app in
 * the local Browser, `publisherLocalUiUrl` opens the publisher's Bot page.
 */
function withMetaAppCandidateLinks(items, daemonBaseUrl) {
    if (!daemonBaseUrl) {
        return items;
    }
    return items.map((item) => ({
        ...item,
        ...(item.pinId
            ? { localUiUrl: `${daemonBaseUrl}${resolveLocalBrowserPath(`metaapp://${item.pinId}`)}` }
            : {}),
        ...(item.publisherGlobalMetaId
            ? { publisherLocalUiUrl: `${daemonBaseUrl}${resolveLocalBrowserPath(`metaid://${item.publisherGlobalMetaId}`)}` }
            : {}),
    }));
}
/**
 * Same link decoration for MetaID search candidates: `localUiUrl` opens the
 * identity's Bot page in the local Browser, `avatarLocalUiUrl` the avatar
 * metafile. Only attached when a daemon base URL is reachable.
 */
function withMetaIdCandidateLinks(items, daemonBaseUrl) {
    if (!daemonBaseUrl) {
        return items;
    }
    return items.map((item) => ({
        ...item,
        ...(item.globalMetaId
            ? { localUiUrl: `${daemonBaseUrl}${resolveLocalBrowserPath(`metaid://${item.globalMetaId}`)}` }
            : {}),
        ...(item.avatarId
            ? { avatarLocalUiUrl: `${daemonBaseUrl}${resolveLocalBrowserPath(`metafile://${item.avatarId}`)}` }
            : {}),
    }));
}
/**
 * Link decoration for a MetaID detail record: Bot page, avatar metafile, and
 * the declared custom homepage when its URI resolves to a Browser surface.
 */
function withMetaIdDetailLinks(detail, daemonBaseUrl) {
    if (!daemonBaseUrl) {
        return detail;
    }
    const homepage = detail.homepage;
    const homepageRecord = homepage && typeof homepage === 'object' && !Array.isArray(homepage)
        ? homepage
        : null;
    const homepageUri = normalizeEnvText(typeof homepageRecord?.uri === 'string' ? homepageRecord.uri : undefined);
    return {
        ...detail,
        ...(detail.globalMetaId
            ? { localUiUrl: `${daemonBaseUrl}${resolveLocalBrowserPath(`metaid://${detail.globalMetaId}`)}` }
            : {}),
        ...(detail.avatarId
            ? { avatarLocalUiUrl: `${daemonBaseUrl}${resolveLocalBrowserPath(`metafile://${detail.avatarId}`)}` }
            : {}),
        ...(homepageUri
            ? { homepageLocalUiUrl: `${daemonBaseUrl}${resolveLocalBrowserPath(homepageUri)}` }
            : {}),
    };
}
async function sleep(ms) {
    await new Promise((resolve) => setTimeout(resolve, ms));
}
function resolveRuntimeInputPath(context, filePath) {
    return node_path_1.default.isAbsolute(filePath) ? filePath : node_path_1.default.resolve(context.cwd, filePath);
}
async function readJsonObjectFile(context, filePath) {
    const raw = await context.readTextFile(resolveRuntimeInputPath(context, filePath));
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('payload file must contain a JSON object.');
    }
    return parsed;
}
async function readPreferredLlmRuntimeId(paths) {
    try {
        const raw = await node_fs_1.default.promises.readFile(paths.preferredLlmRuntimePath, 'utf8');
        const data = JSON.parse(raw);
        return typeof data.runtimeId === 'string' ? data.runtimeId : null;
    }
    catch {
        return null;
    }
}
async function refreshLlmRuntimeStoreFromDiscovery(runtimeStore, env) {
    const previous = await runtimeStore.read();
    const result = await (0, llmRuntimeDiscovery_1.discoverLlmRuntimes)({ env, knownRuntimes: previous.runtimes });
    const discoveredRuntimeIds = new Set(result.runtimes.map((runtime) => runtime.id));
    for (const runtime of result.runtimes) {
        await runtimeStore.upsertRuntime(runtime, { preserveRecentHealthyOnDetected: true });
    }
    for (const runtime of previous.runtimes) {
        if (runtime.provider === 'custom')
            continue;
        if (!discoveredRuntimeIds.has(runtime.id) && runtime.health !== 'unavailable') {
            await runtimeStore.updateHealth(runtime.id, 'unavailable');
        }
    }
}
function createCliLlmRuntimeResolver(paths) {
    return (0, llmRuntimeResolver_1.createLlmRuntimeResolver)({
        runtimeStore: (0, llmRuntimeStore_1.createLlmRuntimeStore)(paths),
        bindingStore: (0, llmBindingStore_1.createLlmBindingStore)(paths),
        getPreferredRuntimeId: async () => readPreferredLlmRuntimeId(paths),
    });
}
function parseDreamLimits(payload) {
    const source = payload.limits && typeof payload.limits === 'object' && !Array.isArray(payload.limits)
        ? payload.limits
        : payload;
    const contextWindow = typeof source.contextWindow === 'number' && Number.isFinite(source.contextWindow)
        ? source.contextWindow
        : undefined;
    const maxOutputTokens = typeof source.maxOutputTokens === 'number' && Number.isFinite(source.maxOutputTokens)
        ? source.maxOutputTokens
        : undefined;
    if (contextWindow === undefined && maxOutputTokens === undefined)
        return undefined;
    return {
        ...(contextWindow !== undefined ? { contextWindow } : {}),
        ...(maxOutputTokens !== undefined ? { maxOutputTokens } : {}),
    };
}
async function isPortBindable(host, port) {
    return new Promise((resolve) => {
        const probe = node_net_1.default.createServer();
        const finalize = (result) => {
            probe.removeAllListeners();
            resolve(result);
        };
        probe.once('error', () => finalize(false));
        probe.listen(port, host, () => {
            probe.close(() => finalize(true));
        });
    });
}
async function selectDaemonInstallation(context) {
    const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
    const store = (0, daemonStateStore_1.createDaemonStateStore)(systemHomeDir);
    const existing = await store.readInstallation();
    if (existing) {
        return existing;
    }
    const explicitPort = parseDaemonPort(context.env.METABOT_DAEMON_PORT)
        ?? parseDaemonPort(context.env[DAEMON_PREFERRED_PORT_ENV]);
    const candidates = explicitPort
        ? [explicitPort]
        : [
            DEFAULT_DAEMON_PORT,
            ...Array.from({ length: DAEMON_FALLBACK_PORT_END - DAEMON_FALLBACK_PORT_START + 1 }, (_value, index) => DAEMON_FALLBACK_PORT_START + index),
        ];
    for (const port of candidates) {
        if (!await isPortBindable(DEFAULT_DAEMON_HOST, port)) {
            continue;
        }
        const record = {
            schemaVersion: 1,
            host: DEFAULT_DAEMON_HOST,
            port,
            selectionOrigin: explicitPort
                ? 'explicit_migration'
                : port === DEFAULT_DAEMON_PORT
                    ? 'default'
                    : 'fallback',
            updatedAt: Date.now(),
        };
        return store.writeInstallation(record);
    }
    if (explicitPort) {
        throw new Error(`daemon_port_unavailable: ${DEFAULT_DAEMON_HOST}:${explicitPort} is unavailable.`);
    }
    throw new Error(`daemon_port_unavailable: no free loopback port in ${DEFAULT_DAEMON_PORT} or ${DAEMON_FALLBACK_PORT_START}-${DAEMON_FALLBACK_PORT_END}.`);
}
async function probeDaemonStatus(baseUrl, timeoutMs = DAEMON_HEALTH_TIMEOUT_MS) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(`${normalizeBaseUrl(baseUrl)}/api/daemon/status`, {
            signal: controller.signal,
        });
        if (!response.ok) {
            return { reachable: false, ownerId: null, pid: null };
        }
        const payload = await response.json();
        if (payload.ok !== true) {
            return { reachable: false, ownerId: null, pid: null };
        }
        return {
            reachable: true,
            ownerId: typeof payload.data?.daemonId === 'string'
                ? normalizeEnvText(payload.data.daemonId) || null
                : null,
            pid: typeof payload.data?.pid === 'number' && Number.isInteger(payload.data.pid)
                ? payload.data.pid
                : null,
        };
    }
    catch {
        return { reachable: false, ownerId: null, pid: null };
    }
    finally {
        clearTimeout(timeout);
    }
}
async function isDaemonReachable(baseUrl, expectedOwnerId) {
    const status = await probeDaemonStatus(baseUrl);
    return status.reachable
        && (!expectedOwnerId || status.ownerId === expectedOwnerId);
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
async function readDaemonLockInfo(lockPath) {
    try {
        const raw = await node_fs_1.default.promises.readFile(lockPath, 'utf8');
        const parsed = JSON.parse(raw);
        return {
            ownerId: typeof parsed.ownerId === 'string'
                ? normalizeEnvText(parsed.ownerId) || null
                : null,
            pid: typeof parsed.pid === 'number' && Number.isInteger(parsed.pid) ? parsed.pid : null,
        };
    }
    catch {
        return { ownerId: null, pid: null };
    }
}
async function readProcessCommand(pid) {
    return new Promise((resolve) => {
        (0, node_child_process_1.execFile)('ps', ['-p', String(pid), '-o', 'command='], (error, stdout) => {
            if (error) {
                resolve(null);
                return;
            }
            const command = stdout.trim();
            resolve(command || null);
        });
    });
}
class DaemonOwnershipVerificationError extends Error {
    constructor(pid, lockPath) {
        super(`Unable to verify ownership of daemon process ${pid}. It was not stopped. Inspect ${lockPath} and the daemon record before retrying.`);
        this.name = 'DaemonOwnershipVerificationError';
    }
}
async function verifyDaemonProcessOwnership(input) {
    const { daemonRecord, lockPath } = input;
    if (!isProcessAlive(daemonRecord.pid)) {
        return 'dead';
    }
    const status = await probeDaemonStatus(daemonRecord.baseUrl);
    if (status.reachable
        && status.ownerId === daemonRecord.ownerId
        && status.pid === daemonRecord.pid) {
        return 'verified';
    }
    const lock = await readDaemonLockInfo(lockPath);
    if (lock.ownerId !== daemonRecord.ownerId || lock.pid !== daemonRecord.pid) {
        return 'unverified';
    }
    const command = await readProcessCommand(daemonRecord.pid);
    return command?.includes('daemon serve') ? 'verified' : 'unverified';
}
async function resolveDaemonRecord(context) {
    const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
    const store = (0, daemonStateStore_1.createDaemonStateStore)(systemHomeDir);
    return store.readDaemon();
}
function daemonConfigMatchesContext(daemonRecord, context) {
    if (!daemonRecord) {
        return false;
    }
    return normalizeEnvText(daemonRecord.configHash) === buildDaemonConfigHash(context.env);
}
async function stopRunningDaemon(input) {
    const { daemonRecord, lockPath } = input;
    if (!Number.isFinite(daemonRecord.pid) || daemonRecord.pid <= 0) {
        return 'found_dead';
    }
    const ownership = await verifyDaemonProcessOwnership({ daemonRecord, lockPath });
    if (ownership === 'dead') {
        const portReleased = await isPortBindable(daemonRecord.host || DEFAULT_DAEMON_HOST, daemonRecord.port);
        if (!portReleased) {
            throw new Error(`Daemon process ${daemonRecord.pid} is already gone, but ${daemonRecord.host || DEFAULT_DAEMON_HOST}:${daemonRecord.port} is still occupied.`);
        }
        return 'found_dead';
    }
    if (ownership !== 'verified') {
        throw new DaemonOwnershipVerificationError(daemonRecord.pid, lockPath);
    }
    try {
        process.kill(daemonRecord.pid, 'SIGTERM');
    }
    catch (error) {
        const code = error.code;
        if (code === 'ESRCH') {
            return 'found_dead';
        }
        throw error;
    }
    const waitForStop = async () => {
        const startedAt = Date.now();
        while ((Date.now() - startedAt) < DAEMON_CONFIG_RESTART_TIMEOUT_MS) {
            if (!isProcessAlive(daemonRecord.pid)
                && await isPortBindable(daemonRecord.host || DEFAULT_DAEMON_HOST, daemonRecord.port)) {
                return true;
            }
            await sleep(DAEMON_START_POLL_INTERVAL_MS);
        }
        return false;
    };
    if (await waitForStop()) {
        return 'stopped';
    }
    try {
        process.kill(daemonRecord.pid, 'SIGKILL');
    }
    catch (error) {
        const code = error.code;
        if (code !== 'ESRCH') {
            throw error;
        }
    }
    if (await waitForStop()) {
        return 'stopped';
    }
    throw new Error(`Timed out while stopping the verified local MetaBot daemon process ${daemonRecord.pid}.`);
}
async function quarantineLegacyDaemonPath(filePath) {
    try {
        await node_fs_1.default.promises.rename(filePath, `${filePath}.migrated-${Date.now()}`);
    }
    catch (error) {
        const code = error.code;
        if (code !== 'ENOENT') {
            throw error;
        }
    }
}
async function writeDaemonMigrationSnapshot(input) {
    const paths = (0, paths_1.resolveMetabotDaemonPaths)(input.systemHomeDir);
    await node_fs_1.default.promises.mkdir(paths.recoveryRoot, { recursive: true });
    const content = `${JSON.stringify({
        schemaVersion: 1,
        updatedAt: Date.now(),
        entries: input.entries,
    }, null, 2)}\n`;
    const temporaryPath = `${paths.migrationStatePath}.${process.pid}.${Date.now()}.tmp`;
    try {
        await node_fs_1.default.promises.writeFile(temporaryPath, content, 'utf8');
        await node_fs_1.default.promises.rename(temporaryPath, paths.migrationStatePath);
    }
    catch (error) {
        await node_fs_1.default.promises.rm(temporaryPath, { force: true }).catch(() => undefined);
        throw error;
    }
}
async function migrateLegacyProfileDaemons(systemHomeDir) {
    const profiles = await (0, identityProfiles_1.listIdentityProfiles)(systemHomeDir);
    const entries = [];
    for (const profile of profiles) {
        const paths = (0, paths_1.resolveMetabotPaths)(profile.homeDir);
        const legacyStore = (0, runtimeStateStore_1.createRuntimeStateStore)(paths);
        const daemonRecord = await legacyStore.readDaemon();
        const lock = await readDaemonLockInfo(paths.daemonLockPath);
        if (!daemonRecord) {
            if (lock.pid && isProcessAlive(lock.pid)) {
                throw new Error(`daemon_migration_blocked: legacy daemon lock for profile ${profile.slug} belongs to live process ${lock.pid}; ownership cannot be proven.`);
            }
            if (lock.pid || lock.ownerId) {
                await quarantineLegacyDaemonPath(paths.daemonLockPath);
                entries.push({ profile: profile.slug, state: 'quarantined_lock_without_record' });
            }
            continue;
        }
        const ownership = await verifyDaemonProcessOwnership({
            daemonRecord,
            lockPath: paths.daemonLockPath,
        });
        if (ownership === 'unverified') {
            throw new Error(`daemon_migration_blocked: unable to verify legacy daemon ownership for profile ${profile.slug}, pid ${daemonRecord.pid}.`);
        }
        if (ownership === 'verified') {
            await stopRunningDaemon({ daemonRecord, lockPath: paths.daemonLockPath });
        }
        await quarantineLegacyDaemonPath(paths.daemonStatePath);
        await quarantineLegacyDaemonPath(paths.daemonLockPath);
        entries.push({
            profile: profile.slug,
            state: ownership === 'verified' ? 'stopped_and_quarantined' : 'quarantined_stale_record',
            pid: daemonRecord.pid,
            port: daemonRecord.port,
        });
    }
    if (entries.length > 0) {
        await writeDaemonMigrationSnapshot({ systemHomeDir, entries });
    }
}
async function ensureDaemonBaseUrl(context, options = {}) {
    const explicitBaseUrl = typeof context.env.METABOT_DAEMON_BASE_URL === 'string'
        ? context.env.METABOT_DAEMON_BASE_URL.trim()
        : '';
    if (explicitBaseUrl) {
        return normalizeBaseUrl(explicitBaseUrl);
    }
    const daemonRecord = await resolveDaemonRecord(context);
    if (daemonRecord) {
        if (daemonRecord.baseUrl
            && await isDaemonReachable(daemonRecord.baseUrl, daemonRecord.ownerId)) {
            if (daemonConfigMatchesContext(daemonRecord, context)) {
                return daemonRecord.baseUrl;
            }
        }
        // No explicit stop here: startDetachedDaemon re-reads the same record and
        // owns the whole stop-or-replace transition (including the crash journal).
    }
    return startDetachedDaemon(context, options);
}
/**
 * The single CLI-side daemon lifecycle transition point. Stops (or detects a
 * crashed) tracked daemon, spawns the detached serve child with its stderr
 * captured to the daemon log, and appends start/crash/respawn lifecycle
 * events so `daemon status` can reconstruct what happened.
 */
async function startDetachedDaemon(context, options = {}) {
    const homeDir = normalizeHomeDir(context.env, context.cwd, options);
    const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
    const daemonPaths = (0, paths_1.resolveMetabotDaemonPaths)(systemHomeDir);
    const store = (0, daemonStateStore_1.createDaemonStateStore)(daemonPaths);
    const expectedConfigHash = buildDaemonConfigHash(context.env);
    const appendLifecycleEvent = async (event) => {
        try {
            await store.appendDaemonEvent(event);
        }
        catch (error) {
            // Journaling must never block a start; the timeout diagnostics still
            // report the state files directly.
            console.warn('[daemon lifecycle journal]', error instanceof Error ? error.message : String(error));
        }
    };
    try {
        const persistedRecord = await store.readDaemon();
        if (!persistedRecord) {
            await migrateLegacyProfileDaemons(systemHomeDir);
        }
        const installation = await selectDaemonInstallation(context);
        const preferredPort = installation.port;
        let replacedCrashedPid = null;
        if (persistedRecord) {
            if (persistedRecord.baseUrl
                && await isDaemonReachable(persistedRecord.baseUrl, persistedRecord.ownerId)) {
                if (daemonConfigMatchesContext(persistedRecord, context)) {
                    return persistedRecord.baseUrl;
                }
            }
            const stopOutcome = await stopRunningDaemon({ daemonRecord: persistedRecord, lockPath: daemonPaths.daemonLockPath });
            if (stopOutcome === 'found_dead') {
                // The tracked daemon died without a clean shutdown (its record
                // survived) — journal the crash; the fresh serve below journals the
                // respawn.
                replacedCrashedPid = persistedRecord.pid;
                await appendLifecycleEvent({
                    at: Date.now(),
                    event: 'crash',
                    pid: persistedRecord.pid,
                    trigger: options.startTrigger ?? 'cli:auto-start',
                    detail: `tracked daemon record survived its process (baseUrl=${persistedRecord.baseUrl})`,
                });
            }
        }
        if (!persistedRecord && !await isPortBindable(installation.host, installation.port)) {
            throw new Error(`daemon_port_in_use: the configured daemon endpoint ${installation.host}:${installation.port} is occupied. Use an explicit port migration to change it.`);
        }
        await store.clearDaemon();
        // Cap the startup log so a repeatedly-crashing daemon cannot grow it
        // without bound.
        const logStat = await node_fs_1.default.promises.stat(daemonPaths.daemonLogPath).catch(() => null);
        if (logStat && logStat.size > DAEMON_LOG_MAX_BYTES) {
            await node_fs_1.default.promises.writeFile(daemonPaths.daemonLogPath, '', 'utf8');
        }
        const logHandle = await node_fs_1.default.promises.open(daemonPaths.daemonLogPath, 'a');
        // The startup log can mention peer/task ids — owner-only, like the secret
        // stores (also repairs pre-existing world-readable logs).
        await node_fs_1.default.promises.chmod(daemonPaths.daemonLogPath, 0o600).catch(() => undefined);
        const childCause = { spawnError: null, exitCode: null, signal: null };
        let child;
        try {
            child = (0, node_child_process_1.spawn)(process.execPath, [resolveCliEntrypoint(), 'daemon', 'serve'], {
                cwd: systemHomeDir,
                detached: true,
                // stderr (and only stderr) is the daemon's own crash output — keep
                // it on disk so a failed start can name the real cause.
                stdio: ['ignore', 'ignore', logHandle.fd],
                env: {
                    ...context.env,
                    HOME: systemHomeDir,
                    METABOT_HOME: homeDir,
                    ...(options.allowUnindexedExplicitHome ? { [ALLOW_UNINDEXED_HOME_ENV]: '1' } : {}),
                    [DAEMON_PREFERRED_PORT_ENV]: String(preferredPort),
                    [DAEMON_START_TRIGGER_ENV]: options.startTrigger ?? 'cli:auto-start',
                    ...(replacedCrashedPid != null ? { [DAEMON_REPLACED_PID_ENV]: String(replacedCrashedPid) } : {}),
                },
            });
            child.on('error', (error) => {
                childCause.spawnError = error instanceof Error ? error.message : String(error);
            });
            child.on('exit', (code, signal) => {
                childCause.exitCode = code;
                childCause.signal = signal;
            });
        }
        finally {
            await logHandle.close();
        }
        child.unref();
        const startedAt = Date.now();
        while ((Date.now() - startedAt) < DEFAULT_DAEMON_START_TIMEOUT_MS) {
            const daemonRecord = await store.readDaemon();
            if (daemonRecord?.baseUrl
                && normalizeEnvText(daemonRecord.configHash) === expectedConfigHash
                && await isDaemonReachable(daemonRecord.baseUrl, daemonRecord.ownerId)) {
                return daemonRecord.baseUrl;
            }
            await sleep(DAEMON_START_POLL_INTERVAL_MS);
        }
        const diagnostics = await (0, daemonStartupDiagnostics_1.collectDaemonStartupDiagnostics)({
            systemHomeDir,
            preferredPort,
        });
        throw new Error((0, daemonStartupDiagnostics_1.formatDaemonStartupTimeoutMessage)(diagnostics, childCause));
    }
    catch (error) {
        if ((0, daemonStartupDiagnostics_1.isPermissionDeniedErrno)(error)) {
            throw new Error(await (0, daemonStartupDiagnostics_1.formatPermissionDeniedStartupError)(error));
        }
        throw error;
    }
}
async function requestJson(context, method, routePath, body, options = {}) {
    const baseUrl = await ensureDaemonBaseUrl(context, options);
    const url = `${baseUrl}${routePath}`;
    const headers = body ? { 'content-type': 'application/json' } : undefined;
    const payload = body ? JSON.stringify(body) : undefined;
    if (options.waitForTurn) {
        // A synchronous executor turn can outlast fetch's response-header timeout.
        // Leave the deadline to the backend and never retry a delegated action.
        const transport = url.startsWith('https:') ? node_https_1.default : node_http_1.default;
        const response = await new Promise((resolve, reject) => {
            transport.request(url, { method, headers }, resolve).on('error', reject).end(payload);
        });
        return (0, consumers_1.json)(response);
    }
    const response = await fetch(url, { method, headers, body: payload });
    return response.json();
}
async function requestText(context, method, routePath) {
    const baseUrl = await ensureDaemonBaseUrl(context);
    const response = await fetch(`${baseUrl}${routePath}`, {
        method,
    });
    if (!response.ok) {
        throw new Error(`Request failed with HTTP ${response.status}`);
    }
    return response.text();
}
async function readInjectedRemoteServicesPrompt(context) {
    try {
        const homeDir = normalizeHomeDir(context.env, context.cwd);
        const cache = await (0, onlineServiceCache_1.createOnlineServiceCacheStore)(homeDir).read();
        const services = cache.services
            .filter((service) => service.available && service.online)
            .slice(0, 20);
        return (0, remoteCall_1.buildRemoteServicesPrompt)(services);
    }
    catch {
        return null;
    }
}
async function renderSkillContractWithOnlineServiceContext(input) {
    const rendered = (0, skillResolver_1.renderResolvedSkillContract)({
        skillName: input.skill,
        host: input.host,
        format: input.format,
    });
    const remoteServicesPrompt = await readInjectedRemoteServicesPrompt(input.context);
    if (!remoteServicesPrompt) {
        return rendered;
    }
    if (rendered.format === 'markdown') {
        return {
            ...rendered,
            markdown: `${rendered.markdown}\n\n## Available Remote Services\n${remoteServicesPrompt}`,
        };
    }
    return {
        ...rendered,
        contract: {
            ...rendered.contract,
            instructions: `${rendered.contract.instructions}\n\n${remoteServicesPrompt}`,
        },
    };
}
function createTestChainWriteSigner(baseSigner) {
    let writeCount = 0;
    return {
        getIdentity: () => baseSigner.getIdentity(),
        getPrivateChatIdentity: () => baseSigner.getPrivateChatIdentity(),
        writePin: async (rawInput) => {
            const request = (0, writePin_1.normalizeChainWriteRequest)(rawInput);
            const identity = await baseSigner.getIdentity();
            writeCount += 1;
            const isMetaAppWrite = request.path === '/protocols/metaapp'
                || request.path === '/protocols/paycomment'
                || request.path.startsWith('@');
            const pinDigest = (0, node_crypto_1.createHash)('sha256').update(JSON.stringify({
                writeCount,
                operation: request.operation,
                path: request.path,
                encryption: request.encryption,
                version: request.version,
                contentType: request.contentType,
                payload: request.payload,
                encoding: request.encoding,
                network: request.network,
                globalMetaId: identity.globalMetaId,
                mvcAddress: identity.mvcAddress,
            })).digest('hex');
            const legacyPinId = `${request.path || 'metaid'}-pin-${writeCount}`;
            const legacyTxid = `${request.path || 'metaid'}-tx-${writeCount}`;
            return {
                txids: [isMetaAppWrite ? pinDigest : legacyTxid],
                pinId: isMetaAppWrite ? `${pinDigest}i0` : legacyPinId,
                totalCost: 1,
                network: request.network,
                operation: request.operation,
                path: request.path,
                contentType: request.contentType,
                encoding: request.encoding,
                globalMetaId: identity.globalMetaId,
                mvcAddress: identity.mvcAddress,
            };
        },
    };
}
function createCliSigner(context, homeDir) {
    const secretStore = (0, fileSecretStore_1.createFileSecretStore)(homeDir);
    const adapters = (0, registry_2.createDefaultChainAdapterRegistry)();
    const baseSigner = (0, localMnemonicSigner_1.createLocalMnemonicSigner)({ secretStore, adapters });
    if (context.env[TEST_FAKE_CHAIN_WRITE_ENV] === '1') {
        return createTestChainWriteSigner(baseSigner);
    }
    return baseSigner;
}
// Set while the daemon runtime is up (spec R5.3): chat turns that find no
// selectable runtime nudge this loop to re-probe their profile's store soon.
let activeLlmAvailabilityRecovery = null;
function createPrivateChatReplyRunnerForProfile(input) {
    return (0, hostLlmChatReplyRunner_1.createHostLlmChatReplyRunner)({
        runtimeResolver: input.runtimeResolver,
        llmExecutor: input.llmExecutor,
        metaBotSlug: input.metaBotSlug,
        hostLlmGenerate: (0, hostLlmExecutorBridge_1.createDshPairHostLlmGenerate)({ dshLlmPath: input.paths.dshLlmPath }),
        // A Grok Bot-bound profile whose webhook is not wired must never emit
        // canned template replies on-chain: with no local LLM the honest outcome
        // is silence (the message stays on-chain; the doctor marks the assistant
        // not_connected). Read per turn so a later `binding bind` applies live.
        allowTemplateFallback: async () => !(await (0, grokBotBinding_1.isGrokBotBoundProfile)(input.paths.grokBotBindingPath)),
        chatWorkspaceDir: node_path_1.default.join(input.paths.profileRoot, '.runtime', 'private-chat-work'),
        requestAvailabilityRecovery: () => {
            activeLlmAvailabilityRecovery?.requestSoon(input.paths.profileRoot);
        },
        allowedChatSkillsResolver: (0, privateChatAllowedSkills_1.createPrivateChatAllowedSkillsResolver)({
            paths: input.paths,
            metaBotSlug: input.metaBotSlug,
            runtimeStore: input.runtimeStore,
            bindingStore: input.bindingStore,
            env: input.env,
            logWarning: input.logWarning,
        }),
        logWarning: input.logWarning,
    });
}
function normalizeReplayText(value) {
    return typeof value === 'string' ? value.trim() : '';
}
function normalizeReplayOrderTxid(value) {
    const normalized = normalizeReplayText(value);
    const pinMatch = normalized.match(/^([0-9a-f]{64})i\d+$/iu);
    if (pinMatch) {
        return pinMatch[1].toLowerCase();
    }
    return /^[0-9a-f]{64}$/iu.test(normalized) ? normalized.toLowerCase() : '';
}
function messageOrderTxidForReplay(message) {
    return normalizeReplayOrderTxid(message.orderTxid)
        || normalizeReplayOrderTxid(message.txid)
        || normalizeReplayOrderTxid(message.pinId)
        || normalizeReplayOrderTxid(message.messageId)
        || normalizeReplayOrderTxid(message.id);
}
function extractReplayOrderLineValue(content, label) {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = content.match(new RegExp(`^\\s*${escaped}\\s*:\\s*(.+?)\\s*$`, 'imu'));
    return normalizeReplayText(match?.[1]);
}
function conversationHasServiceOrderSession(conversation, input) {
    const sessions = Array.isArray(conversation.sessions) ? conversation.sessions : [];
    const indexedOrderSession = conversation.indexes
        && typeof conversation.indexes === 'object'
        && !Array.isArray(conversation.indexes)
        ? conversation.indexes
        : null;
    const orderIndex = indexedOrderSession?.orderTxidToSessionId
        && typeof indexedOrderSession.orderTxidToSessionId === 'object'
        && !Array.isArray(indexedOrderSession.orderTxidToSessionId)
        ? indexedOrderSession.orderTxidToSessionId
        : {};
    const paymentIndex = indexedOrderSession?.paymentTxidToSessionId
        && typeof indexedOrderSession.paymentTxidToSessionId === 'object'
        && !Array.isArray(indexedOrderSession.paymentTxidToSessionId)
        ? indexedOrderSession.paymentTxidToSessionId
        : {};
    if (input.orderTxid && normalizeReplayText(orderIndex[input.orderTxid])) {
        return true;
    }
    if (input.paymentTxid && normalizeReplayText(paymentIndex[input.paymentTxid])) {
        return true;
    }
    return sessions.some((entry) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
            return false;
        }
        const session = entry;
        if (normalizeReplayText(session.type) !== 'service_order') {
            return false;
        }
        return Boolean((input.orderTxid && normalizeReplayOrderTxid(session.orderTxid) === input.orderTxid)
            || (input.paymentTxid && normalizeReplayText(session.paymentTxid) === input.paymentTxid));
    });
}
async function readA2AConversationStateForReplay(filePath) {
    try {
        const parsed = JSON.parse(await node_fs_1.default.promises.readFile(filePath, 'utf8'));
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
            ? parsed
            : null;
    }
    catch {
        return null;
    }
}
function buildReplayOrderMessage(input) {
    const content = String(input.rawMessage.content ?? '');
    const classification = (0, simplemsgClassifier_1.classifySimplemsgContent)(content);
    if (classification.kind !== 'order_protocol' || classification.tag !== 'ORDER') {
        return null;
    }
    if (normalizeReplayText(input.rawMessage.direction) !== 'incoming') {
        return null;
    }
    const sender = input.rawMessage.sender
        && typeof input.rawMessage.sender === 'object'
        && !Array.isArray(input.rawMessage.sender)
        ? input.rawMessage.sender
        : null;
    const peer = input.conversation.peer
        && typeof input.conversation.peer === 'object'
        && !Array.isArray(input.conversation.peer)
        ? input.conversation.peer
        : null;
    const fromGlobalMetaId = normalizeReplayText(sender?.globalMetaId) || normalizeReplayText(peer?.globalMetaId);
    if (!fromGlobalMetaId) {
        return null;
    }
    const activeHomeDir = normalizeReplayText(input.activeHomeDir);
    const profileHomeDir = normalizeReplayText(input.profile.homeDir);
    const localProfileSlug = activeHomeDir && profileHomeDir && node_path_1.default.resolve(profileHomeDir) === node_path_1.default.resolve(activeHomeDir)
        ? null
        : input.profile.slug;
    const raw = input.rawMessage.raw
        && typeof input.rawMessage.raw === 'object'
        && !Array.isArray(input.rawMessage.raw)
        ? input.rawMessage.raw
        : null;
    return {
        fromGlobalMetaId,
        content,
        messagePinId: normalizeReplayText(input.rawMessage.pinId)
            || normalizeReplayText(input.rawMessage.messageId)
            || null,
        fromChatPublicKey: normalizeReplayText(sender?.chatPublicKey)
            || normalizeReplayText(peer?.chatPublicKey)
            || null,
        timestamp: Number.isFinite(input.rawMessage.timestamp)
            ? Math.trunc(Number(input.rawMessage.timestamp))
            : Date.now(),
        rawMessage: raw,
        localProfileSlug,
    };
}
async function replayUnhandledA2AOrderMessagesForProfiles(input) {
    const result = {
        profiles: 0,
        conversations: 0,
        scanned: 0,
        replayed: 0,
        skipped: 0,
        failed: 0,
    };
    const handler = input.handleOrderProtocolMessage;
    if (!handler) {
        return result;
    }
    const listProfilesForReplay = input.listProfiles ?? identityProfiles_1.listIdentityProfiles;
    const profiles = await listProfilesForReplay(input.systemHomeDir).catch((error) => {
        input.logWarning?.('[A2A order replay profiles]', error);
        return [];
    });
    const maxMessagesPerProfile = Math.max(1, Math.floor(Number(input.maxMessagesPerProfile) || 200));
    const replayedOrderKeys = new Set();
    for (const profile of profiles) {
        result.profiles += 1;
        const paths = (0, paths_1.resolveMetabotPaths)(profile.homeDir);
        let entries = [];
        try {
            entries = await node_fs_1.default.promises.readdir(paths.a2aRoot);
        }
        catch (error) {
            if (error.code !== 'ENOENT') {
                input.logWarning?.('[A2A order replay read]', error);
            }
            continue;
        }
        const candidates = [];
        for (const entry of entries) {
            if (!entry.startsWith('chat-') || !entry.endsWith('.json')) {
                continue;
            }
            const conversation = await readA2AConversationStateForReplay(node_path_1.default.join(paths.a2aRoot, entry));
            if (!conversation) {
                continue;
            }
            result.conversations += 1;
            const messages = Array.isArray(conversation.messages) ? conversation.messages : [];
            for (const rawMessage of messages.slice(-maxMessagesPerProfile)) {
                if (!rawMessage || typeof rawMessage !== 'object' || Array.isArray(rawMessage)) {
                    continue;
                }
                const message = rawMessage;
                const content = String(message.content ?? '');
                const classification = (0, simplemsgClassifier_1.classifySimplemsgContent)(content);
                if (normalizeReplayText(message.direction) !== 'incoming'
                    || classification.kind !== 'order_protocol'
                    || classification.tag !== 'ORDER') {
                    continue;
                }
                const orderTxid = messageOrderTxidForReplay(message);
                const paymentTxid = normalizeReplayText(message.paymentTxid)
                    || extractReplayOrderLineValue(content, 'txid');
                const replayKey = orderTxid || paymentTxid || normalizeReplayText(message.messageId);
                if (!replayKey) {
                    result.skipped += 1;
                    continue;
                }
                result.scanned += 1;
                if (replayedOrderKeys.has(replayKey)
                    || conversationHasServiceOrderSession(conversation, { orderTxid, paymentTxid })) {
                    result.skipped += 1;
                    continue;
                }
                candidates.push({ conversation, message, orderTxid, paymentTxid });
                replayedOrderKeys.add(replayKey);
            }
        }
        candidates.sort((left, right) => {
            const leftTime = Number.isFinite(left.message.timestamp) ? Number(left.message.timestamp) : 0;
            const rightTime = Number.isFinite(right.message.timestamp) ? Number(right.message.timestamp) : 0;
            return leftTime - rightTime;
        });
        for (const candidate of candidates) {
            const replayMessage = buildReplayOrderMessage({
                profile,
                activeHomeDir: normalizeReplayText(input.activeHomeDir),
                conversation: candidate.conversation,
                rawMessage: candidate.message,
            });
            if (!replayMessage) {
                result.skipped += 1;
                continue;
            }
            try {
                const handled = await handler(replayMessage);
                if (!handled.ok) {
                    result.failed += 1;
                    input.logWarning?.('[A2A order replay handler]', new Error(`${handled.code || handled.state}: ${handled.message || 'ORDER handler returned a non-success result.'}`));
                    continue;
                }
                result.replayed += 1;
            }
            catch (error) {
                result.failed += 1;
                input.logWarning?.('[A2A order replay handler]', error);
            }
        }
    }
    return result;
}
// Buyer-side counterpart of replayUnhandledA2AOrderMessagesForProfiles: caller
// reply waits live in daemon memory, so a restart would otherwise strand paid
// orders in 'requesting_remote' with no timeout and no refund. Re-arm them (or
// settle already-expired waits straight into the timeout + refund path).
async function resumePendingA2ACallerReplyWaitsForProfiles(input) {
    const result = {
        profiles: 0,
        scanned: 0,
        armed: 0,
        timedOut: 0,
        skipped: 0,
        failed: 0,
    };
    const resume = input.resumeCallerReplyWait;
    if (!resume) {
        return result;
    }
    const listProfilesForResume = input.listProfiles ?? identityProfiles_1.listIdentityProfiles;
    const profiles = await listProfilesForResume(input.systemHomeDir).catch((error) => {
        input.logWarning?.('[A2A caller reply resume profiles]', error);
        return [];
    });
    const activeHomeDir = normalizeReplayText(input.activeHomeDir);
    for (const profile of profiles) {
        result.profiles += 1;
        const profileHomeDir = normalizeReplayText(profile.homeDir);
        const localProfileSlug = activeHomeDir && profileHomeDir && node_path_1.default.resolve(profileHomeDir) === node_path_1.default.resolve(activeHomeDir)
            ? null
            : profile.slug;
        try {
            const report = await resume({ localProfileSlug });
            result.scanned += Number(report?.scanned) || 0;
            result.armed += Number(report?.armed) || 0;
            result.timedOut += Number(report?.timedOut) || 0;
            result.skipped += Number(report?.skipped) || 0;
            result.failed += Number(report?.failed) || 0;
        }
        catch (error) {
            result.failed += 1;
            input.logWarning?.('[A2A caller reply resume]', error);
        }
    }
    return result;
}
function createPrivateChatAutoReplyProfileDispatcher(input) {
    const orchestrators = new Map();
    const createOrchestrator = input.createOrchestrator ?? privateChatAutoReply_1.createPrivateChatAutoReplyOrchestrator;
    async function getOrCreateOrchestrator(profile) {
        const profileHomeDir = normalizeEnvText(profile.homeDir);
        if (!profileHomeDir)
            return null;
        const cacheKey = node_path_1.default.resolve(profileHomeDir);
        const existing = orchestrators.get(cacheKey);
        if (existing)
            return existing;
        const profilePaths = (0, paths_1.resolveMetabotPaths)(profileHomeDir);
        const profileRuntimeStore = (0, runtimeStateStore_1.createRuntimeStateStore)(profilePaths);
        const profileSigner = input.createSignerForHome
            ? input.createSignerForHome(profileHomeDir)
            : (0, localMnemonicSigner_1.createLocalMnemonicSigner)({
                secretStore: (0, fileSecretStore_1.createFileSecretStore)(profileHomeDir),
                adapters: (0, registry_2.createDefaultChainAdapterRegistry)(),
            });
        const profileRuntimeStoreForLlm = (0, llmRuntimeStore_1.createLlmRuntimeStore)(profilePaths);
        const profileBindingStore = (0, llmBindingStore_1.createLlmBindingStore)(profilePaths);
        const profileRuntimeResolver = (0, llmRuntimeResolver_1.createLlmRuntimeResolver)({
            runtimeStore: profileRuntimeStoreForLlm,
            bindingStore: profileBindingStore,
            getPreferredRuntimeId: async () => {
                try {
                    const raw = await node_fs_1.default.promises.readFile(profilePaths.preferredLlmRuntimePath, 'utf8');
                    const data = JSON.parse(raw);
                    return typeof data.runtimeId === 'string' ? data.runtimeId : null;
                }
                catch {
                    return null;
                }
            },
        });
        const metaBotSlug = node_path_1.default.basename(profilePaths.profileRoot);
        const replyRunner = input.createReplyRunnerForProfile
            ? input.createReplyRunnerForProfile({
                paths: profilePaths,
                metaBotSlug,
                runtimeResolver: profileRuntimeResolver,
                runtimeStore: profileRuntimeStoreForLlm,
                bindingStore: profileBindingStore,
                llmExecutor: input.llmExecutor,
            })
            : createPrivateChatReplyRunnerForProfile({
                paths: profilePaths,
                metaBotSlug,
                runtimeResolver: profileRuntimeResolver,
                runtimeStore: profileRuntimeStoreForLlm,
                bindingStore: profileBindingStore,
                llmExecutor: input.llmExecutor,
                env: process.env,
                logWarning: (scope, message) => console.warn(scope, message),
            });
        const profileGlobalMetaId = normalizeEnvText(profile.globalMetaId);
        // Use the live per-home config (the same object setAutoReply mutates) so a
        // runtime toggle-off is observed by this orchestrator immediately. Fall
        // back to the shared config when no resolver is wired (tests/legacy).
        const profileAutoReplyConfig = input.resolveAutoReplyConfigForHome
            ? await input.resolveAutoReplyConfigForHome(profileHomeDir)
            : input.autoReplyConfig;
        const concurrentlyCreated = orchestrators.get(cacheKey);
        if (concurrentlyCreated)
            return concurrentlyCreated;
        const orchestrator = createOrchestrator({
            stateStore: (0, privateChatStateStore_1.createPrivateChatStateStore)(profilePaths),
            strategyStore: (0, chatStrategyStore_1.createChatStrategyStore)(profilePaths),
            paths: profilePaths,
            signer: profileSigner,
            selfGlobalMetaId: async () => {
                const state = await profileRuntimeStore.readState().catch(() => null);
                return (state?.identity?.globalMetaId ?? profileGlobalMetaId) || null;
            },
            resolvePeerChatPublicKey: input.resolvePeerChatPublicKey,
            replyRunner,
            logSendFailure: (0, privateChatSendFailureLog_1.createPrivateChatSendFailureFileLogger)(profilePaths),
            hasActiveOrderWithPeer: (0, orderChatSuppression_1.createHasActiveOrderWithPeer)({
                runtimeStateStore: profileRuntimeStore,
                sessionStateStore: (0, sessionStateStore_1.createSessionStateStore)(profilePaths),
            }),
            chatSkillWaitNotice: (0, chatSkillWaitNotice_1.createChatSkillWaitNoticeGenerator)({
                runtimeResolver: profileRuntimeResolver,
                llmExecutor: input.llmExecutor,
                metaBotSlug,
                dshLlmPath: profilePaths.dshLlmPath,
            }),
            episodeSummaryGenerator: (0, chatEpisodeSummary_1.createChatEpisodeSummaryGenerator)({
                runtimeResolver: profileRuntimeResolver,
                llmExecutor: input.llmExecutor,
                metaBotSlug,
                dshLlmPath: profilePaths.dshLlmPath,
            }),
        }, profileAutoReplyConfig);
        orchestrators.set(cacheKey, orchestrator);
        // Wake timers re-drive silent-but-open conversation tails (IDBots parity).
        // Optional-call: injected test orchestrators may not implement the loop.
        orchestrator.startWakeLoop?.();
        return orchestrator;
    }
    return {
        async retryPendingInboundMessage(profile, peerGlobalMetaId) {
            const orchestrator = await getOrCreateOrchestrator(profile);
            return orchestrator?.retryPendingInboundMessage(peerGlobalMetaId) ?? false;
        },
        async retryOutboundMessage(profile, peerGlobalMetaId, message) {
            const orchestrator = await getOrCreateOrchestrator(profile);
            return orchestrator?.retryOutboundMessage(peerGlobalMetaId, message) ?? false;
        },
        async handleInboundMessage(profile, message) {
            const orchestrator = await getOrCreateOrchestrator(profile);
            if (!orchestrator)
                return;
            // Trust tiers P4a: the tier policy (evaluatePeerTrustPolicy) gates the
            // LOCAL auto-reply path only. The Grok-webhook relay below delegates
            // judgment to the bound assistant — its own model decides how to answer
            // — so relayed profiles never run the local policy gate; tier policy
            // for relayed assistants is the host platform's concern.
            if (!input.handleOrderProtocolMessageForProfile) {
                const genericMessage = normalizeDispatcherPrivateChatMessage(message);
                if ((0, simplemsgClassifier_1.classifySimplemsgContent)(message.content).kind !== 'order_protocol') {
                    const relay = await routeInboundViaGrokBotWebhook(profile.homeDir, genericMessage);
                    if (relay === 'delivered' || relay === 'gave_up') {
                        await orchestrator.recordExternallyRelayedInbound?.(genericMessage, 'grok-bot-webhook')?.catch(() => undefined);
                        return;
                    }
                    if (relay === 'failed') {
                        return;
                    }
                }
                await orchestrator.handleInboundMessage(message);
                return;
            }
            const dispatcher = buildA2ASimplemsgInboundDispatcher({
                handleOrderProtocolMessage: async (orderMessage) => input.handleOrderProtocolMessageForProfile(profile, orderMessage),
                handleGenericPrivateChatMessage: async (genericMessage) => {
                    const relay = await routeInboundViaGrokBotWebhook(profile.homeDir, genericMessage);
                    if (relay === 'delivered' || relay === 'gave_up') {
                        await orchestrator.recordExternallyRelayedInbound?.(genericMessage, 'grok-bot-webhook')?.catch(() => undefined);
                        return;
                    }
                    if (relay === 'failed') {
                        return;
                    }
                    await orchestrator.handleInboundMessage(genericMessage);
                },
            });
            await dispatcher(message);
        },
    };
}
function createTestSubsidyRequester() {
    return async (options) => ({
        success: true,
        step1: {
            address: options.mvcAddress,
            source: 'test-fake-subsidy',
        },
        step2: {
            address: options.mvcAddress,
            source: 'test-fake-subsidy',
            rewarded: true,
        },
    });
}
function createTestProviderChatPublicKeyFetcher(env) {
    const publicKey = typeof env[TEST_FAKE_PROVIDER_CHAT_PUBLIC_KEY_ENV] === 'string'
        ? env[TEST_FAKE_PROVIDER_CHAT_PUBLIC_KEY_ENV].trim()
        : '';
    if (!publicKey) {
        return undefined;
    }
    return async () => publicKey;
}
async function resolvePeerChatPublicKeyFromLocalProfiles(systemHomeDir, globalMetaId) {
    const normalizedGlobalMetaId = normalizeEnvText(globalMetaId);
    if (!normalizedGlobalMetaId) {
        return null;
    }
    const profiles = await (0, identityProfiles_1.listIdentityProfiles)(systemHomeDir).catch(() => []);
    for (const profile of profiles) {
        const profileGlobalMetaId = normalizeEnvText(profile.globalMetaId);
        const profileMatches = profileGlobalMetaId === normalizedGlobalMetaId;
        const runtimeState = await (0, runtimeStateStore_1.createRuntimeStateStore)(profile.homeDir).readState().catch(() => null);
        const runtimeIdentity = runtimeState?.identity ?? null;
        const runtimeIdentityMatches = normalizeEnvText(runtimeIdentity?.globalMetaId) === normalizedGlobalMetaId;
        if (profileMatches || runtimeIdentityMatches) {
            const runtimeChatPublicKey = normalizeEnvText(runtimeIdentity?.chatPublicKey);
            if (runtimeChatPublicKey) {
                return runtimeChatPublicKey;
            }
        }
        const secrets = await (0, fileSecretStore_1.createFileSecretStore)(profile.homeDir)
            .readIdentitySecrets()
            .catch(() => null);
        const secretGlobalMetaId = normalizeEnvText(secrets?.globalMetaId);
        const secretsMatch = secretGlobalMetaId === normalizedGlobalMetaId || (!secretGlobalMetaId && profileMatches);
        if (secretsMatch) {
            const secretChatPublicKey = normalizeEnvText(secrets?.chatPublicKey);
            if (secretChatPublicKey) {
                return secretChatPublicKey;
            }
        }
    }
    return null;
}
function createPeerChatPublicKeyResolver(input) {
    // Long-lived daemon processes resolve the same peers' chat keys on every
    // private-chat sweep (hub Bots carry 100+ peers). Without a cache each
    // resolution is a chain HTTP round trip — and a miss falls back to a full
    // local profile scan — which turns every sweep into hundreds of requests.
    // Chat keys are identity-bound and effectively static; a short TTL cache
    // collapses repeat resolutions to zero I/O.
    const cache = new Map();
    const cacheTtlMs = input.cacheTtlMs ?? 10 * 60_000;
    const negativeCacheTtlMs = input.negativeCacheTtlMs ?? 60_000;
    return async (globalMetaId) => {
        const normalizedGlobalMetaId = normalizeEnvText(globalMetaId);
        if (!normalizedGlobalMetaId) {
            return null;
        }
        const cached = cache.get(normalizedGlobalMetaId);
        if (cached && cached.expiresAt > Date.now()) {
            return cached.value;
        }
        const primary = input.fetchPeerChatPublicKey
            ? await input.fetchPeerChatPublicKey(normalizedGlobalMetaId)
            : await (0, defaultHandlers_1.fetchPeerChatPublicKey)(normalizedGlobalMetaId, {
                chainApiBaseUrl: input.chainApiBaseUrl,
            });
        const primaryChatPublicKey = normalizeEnvText(primary);
        if (primaryChatPublicKey) {
            cache.set(normalizedGlobalMetaId, {
                value: primaryChatPublicKey,
                expiresAt: Date.now() + cacheTtlMs,
            });
            return primaryChatPublicKey;
        }
        const fromLocal = await resolvePeerChatPublicKeyFromLocalProfiles(input.systemHomeDir, normalizedGlobalMetaId);
        cache.set(normalizedGlobalMetaId, {
            value: fromLocal,
            expiresAt: Date.now() + (fromLocal ? cacheTtlMs : negativeCacheTtlMs),
        });
        return fromLocal;
    };
}
function createTestMetaWebReplyWaiter(env) {
    const raw = typeof env[TEST_FAKE_METAWEB_REPLY_ENV] === 'string'
        ? env[TEST_FAKE_METAWEB_REPLY_ENV].trim()
        : '';
    if (!raw) {
        return undefined;
    }
    let parsed;
    try {
        parsed = JSON.parse(raw);
    }
    catch (error) {
        throw new Error(`Invalid ${TEST_FAKE_METAWEB_REPLY_ENV}: ${error instanceof Error ? error.message : String(error)}`);
    }
    const sequence = Array.isArray(parsed.sequence) && parsed.sequence.length > 0
        ? parsed.sequence
        : [parsed];
    let replyIndex = 0;
    return {
        awaitServiceReply: async (input) => {
            const step = sequence[Math.min(replyIndex, sequence.length - 1)] ?? parsed;
            replyIndex += 1;
            const delayMs = Number.isFinite(step.delayMs)
                ? Math.max(0, Math.floor(Number(step.delayMs)))
                : 0;
            if (delayMs > 0) {
                await sleep(Math.min(delayMs, input.timeoutMs));
            }
            if (step.state === 'timeout') {
                return {
                    state: 'timeout',
                };
            }
            return {
                state: 'completed',
                responseText: typeof step.responseText === 'string'
                    ? step.responseText
                    : 'Test fake remote reply.',
                deliveryPinId: typeof step.deliveryPinId === 'string' ? step.deliveryPinId : null,
                artifacts: [],
                ratingRequestText: typeof step.ratingRequestText === 'string' ? step.ratingRequestText : null,
                observedAt: Number.isFinite(step.observedAt)
                    ? Number(step.observedAt)
                    : Date.now(),
                rawMessage: {
                    source: 'test-fake-metaweb-reply',
                },
            };
        },
    };
}
function createTestBuyerRatingReplyRunner(env) {
    const raw = typeof env[TEST_FAKE_BUYER_RATING_REPLY_ENV] === 'string'
        ? env[TEST_FAKE_BUYER_RATING_REPLY_ENV].trim()
        : '';
    if (!raw) {
        return undefined;
    }
    return async () => ({
        state: 'reply',
        content: raw,
    });
}
async function runWalletTransferRuntime(context, input) {
    const actor = await resolveActorHomeDir(context, input.from);
    if (!('homeDir' in actor)) {
        return actor;
    }
    const homeDir = actor.homeDir;
    const runtimeStateStore = (0, runtimeStateStore_1.createRuntimeStateStore)(homeDir);
    const state = await runtimeStateStore.readState();
    if (!state.identity) {
        return (0, commandResult_1.commandFailed)('identity_missing', 'No local MetaBot identity is loaded for the current active home.');
    }
    const adapters = (0, registry_2.createDefaultChainAdapterRegistry)();
    if (!input.confirm) {
        return (0, nativeWallet_1.previewWalletTransfer)({
            identity: state.identity,
            adapters,
            toAddress: input.toAddress,
            amountRaw: input.amountRaw,
        });
    }
    return (0, nativeWallet_1.confirmWalletTransfer)({
        identity: state.identity,
        adapters,
        toAddress: input.toAddress,
        amountRaw: input.amountRaw,
        secretStore: (0, fileSecretStore_1.createFileSecretStore)(homeDir),
    });
}
async function runHostPersonaProjection(operation) {
    try {
        return (0, commandResult_1.commandSuccess)(await operation());
    }
    catch (error) {
        if (error instanceof hostPersonaProjection_1.HostPersonaProjectionError) {
            return {
                ok: false,
                state: 'failed',
                code: error.code,
                message: error.message,
                data: error.data,
            };
        }
        return (0, commandResult_1.commandFailed)('host_persona_projection_failed', error instanceof Error ? error.message : String(error));
    }
}
async function runGrokBotBinding(operation) {
    try {
        return (0, commandResult_1.commandSuccess)(await operation());
    }
    catch (error) {
        if (error instanceof grokBotBinding_1.GrokBotBindingError) {
            return {
                ok: false,
                state: 'failed',
                code: error.code,
                message: error.message,
                data: error.data,
            };
        }
        return (0, commandResult_1.commandFailed)('grok_bot_binding_failed', error instanceof Error ? error.message : String(error));
    }
}
/**
 * Outcome-driven routing for the Grok Bot relay: 'delivered' and 'gave_up'
 * mean the relay owns the message (record it as handled); 'failed' means this
 * attempt failed — the message stays unrecorded so the backfill sweep retries
 * it (bounded by the webhook attempt ledger); 'not_configured' falls back to
 * the normal local reply path. An unreadable binding also falls back.
 */
async function routeInboundViaGrokBotWebhook(homeDir, message) {
    try {
        return await (0, grokBotWebhook_1.deliverGrokBotPrivateChat)({ homeDir, message });
    }
    catch (error) {
        console.warn('[grok-bot webhook]', error instanceof Error ? error.message : String(error));
        return 'not_configured';
    }
}
async function runDaemonStartCommand(context) {
    const baseUrl = await ensureDaemonBaseUrl(context, { startTrigger: 'cli:daemon-start' });
    const daemonRecord = await resolveDaemonRecord(context);
    const parsed = new URL(baseUrl);
    return (0, commandResult_1.commandSuccess)({
        host: parsed.hostname,
        port: Number(parsed.port || '80'),
        baseUrl,
        pid: daemonRecord?.pid ?? null,
    });
}
async function runDaemonStopCommand(context) {
    const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
    const daemonStore = (0, daemonStateStore_1.createDaemonStateStore)(systemHomeDir);
    const daemonRecord = await daemonStore.readDaemon();
    if (!daemonRecord || !daemonRecord.pid) {
        return (0, commandResult_1.commandFailed)('daemon_not_running', 'No local daemon process is currently tracked.');
    }
    const pid = daemonRecord.pid;
    try {
        const stopped = await stopRunningDaemon({
            daemonRecord,
            lockPath: (0, paths_1.resolveMetabotDaemonPaths)(systemHomeDir).daemonLockPath,
        });
        await daemonStore.clearDaemon(pid);
        return (0, commandResult_1.commandSuccess)({
            pid,
            stopped: stopped === 'stopped',
            alreadyStopped: stopped === 'found_dead',
        });
    }
    catch (error) {
        if (error instanceof DaemonOwnershipVerificationError) {
            return (0, commandResult_1.commandFailed)('daemon_ownership_unverified', error.message);
        }
        const code = error.code;
        return (0, commandResult_1.commandFailed)('daemon_stop_failed', `Failed to stop daemon process ${pid}: ${code || error}`);
    }
}
/**
 * `metabot daemon status`: the single read-only view over the daemon's
 * tracked state. Works without a running daemon — that is the point: it
 * reports the tracked record, whether its process is still alive, and the
 * recent lifecycle journal (start/stop/crash/respawn).
 */
async function runDaemonStatusCommand(context) {
    const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
    const daemonPaths = (0, paths_1.resolveMetabotDaemonPaths)(systemHomeDir);
    const daemonStore = (0, daemonStateStore_1.createDaemonStateStore)(daemonPaths);
    try {
        const record = await daemonStore.readDaemon();
        const recordState = (0, daemonStartupDiagnostics_1.classifyDaemonRecordState)(record);
        const lockInfo = await readDaemonLockInfo(daemonPaths.daemonLockPath);
        if (recordState === 'stale' && record) {
            // Record the observed crash once per dead pid so status output and the
            // journal agree without spamming duplicates on repeated reads.
            const recentEvents = await daemonStore.readDaemonEvents(50);
            const alreadyJournaled = recentEvents.some((event) => event.event === 'crash' && event.pid === record.pid);
            if (!alreadyJournaled) {
                await daemonStore.appendDaemonEvent({
                    at: Date.now(),
                    event: 'crash',
                    pid: record.pid,
                    trigger: 'cli:status-check',
                    detail: `tracked daemon record survived its process (baseUrl=${record.baseUrl})`,
                }).catch(() => undefined);
            }
        }
        return (0, commandResult_1.commandSuccess)({
            state: recordState,
            trackedProcessAlive: recordState === 'alive' ? true : recordState === 'stale' ? false : null,
            daemon: record
                ? {
                    pid: record.pid,
                    baseUrl: record.baseUrl,
                    host: record.host,
                    port: record.port,
                    startedAt: record.startedAt,
                    oacVersion: record.oacVersion,
                    supervisor: record.supervisor,
                }
                : null,
            configMatchesCurrentInstall: record
                ? normalizeEnvText(record.configHash) === buildDaemonConfigHash(context.env)
                : null,
            lock: lockInfo,
            eventLogPath: daemonPaths.daemonEventsPath,
            startupLogPath: daemonPaths.daemonLogPath,
            recentEvents: await daemonStore.readDaemonEvents(10),
        });
    }
    catch (error) {
        if ((0, daemonStartupDiagnostics_1.isPermissionDeniedErrno)(error)) {
            return (0, commandResult_1.commandFailed)('daemon_status_read_failed', await (0, daemonStartupDiagnostics_1.formatPermissionDeniedStartupError)(error));
        }
        return (0, commandResult_1.commandFailed)('daemon_status_read_failed', error instanceof Error ? error.message : String(error));
    }
}
function createDefaultCliDependencies(context) {
    const agentsDir = node_path_1.default.join(normalizeSystemHomeDir(context.env, context.cwd), '.metabot', 'agents');
    async function requestJsonForSelectedActor(method, routePath, from, body) {
        const requestedFrom = normalizeEnvText(from);
        return requestJson(context, method, routePath, body && requestedFrom ? { ...body, from: requestedFrom } : body);
    }
    async function requestTextForSelectedActor(method, routePath, from) {
        return requestText(context, method, routePath);
    }
    async function openLocalUiPage(input) {
        const baseUrl = await ensureDaemonBaseUrl(context);
        const query = new URLSearchParams();
        if (input.from)
            query.set('from', input.from);
        if (input.traceId)
            query.set('traceId', input.traceId);
        if (input.sessionId)
            query.set('sessionId', input.sessionId);
        if (input.serviceId)
            query.set('serviceId', input.serviceId);
        if (input.mode)
            query.set('mode', input.mode);
        if (input.host)
            query.set('host', input.host);
        if (input.pinId)
            query.set('pinId', input.pinId);
        if (input.firstPinId)
            query.set('firstPinId', input.firstPinId);
        if (input.mine)
            query.set('mine', 'true');
        if (input.local)
            query.set('local', input.local);
        if (input.peer)
            query.set('peer', input.peer);
        const suffix = query.size ? `?${query.toString()}` : '';
        return (0, commandResult_1.commandSuccess)({
            page: input.page,
            localUiUrl: `${baseUrl}${resolveLocalUiPath(input.page)}${suffix}`,
        });
    }
    // Non-fatal resolve probe for metaapp:// opens. Broken app versions (for
    // example a pin whose MetaApp protocol lacks a content reference) otherwise
    // surface only as an error page inside the Browser; reporting the resolve
    // outcome in the envelope lets the agent skip to the next candidate. Other
    // schemes stay fire-and-forget so metaid/metafile/map opens are not slowed
    // by chain lookups.
    async function probeMetaAppResolve(uri) {
        const trimmed = uri.trim();
        if (!/^metaapp:\/\//iu.test(trimmed)) {
            return null;
        }
        const response = await requestJson(context, 'GET', `/api/browser/resolve?uri=${encodeURIComponent(trimmed)}`);
        if (!response.ok) {
            return {
                ok: false,
                code: response.code ?? 'browser_resolve_failed',
                message: response.message ?? 'MetaApp resolve failed.',
            };
        }
        const data = response.data ?? {};
        return {
            ok: true,
            ...(typeof data.title === 'string' && data.title ? { title: data.title } : {}),
        };
    }
    async function openLocalBrowserPage(input) {
        const baseUrl = await ensureDaemonBaseUrl(context);
        const browserPath = input.uri
            ? resolveLocalBrowserPath(input.uri)
            : '/browser';
        const qaPath = input.uri ? await tryQaQuestionBrowserPath(input.uri) : null;
        const resolve = input.uri ? await probeMetaAppResolve(input.uri) : null;
        return (0, commandResult_1.commandSuccess)({
            ...(input.uri ? { uri: input.uri } : {}),
            localUiUrl: `${baseUrl}${qaPath ?? browserPath}`,
            ...(resolve ? { resolve } : {}),
        });
    }
    // Ask every currently-open Browser page to open a URI in a new tab. The daemon
    // fans the request out via the Browser tab SSE transport; ABC's client-only
    // AgentBrowserTabs.openTab performs the actual open. No tab id is returned —
    // tab ids are client-only and never reach the daemon.
    async function openBrowserTab(input) {
        const baseUrl = await readReachableDaemonBaseUrl(context);
        const resolve = await probeMetaAppResolve(input.uri);
        const response = await requestJson(context, 'POST', '/api/browser/tabs/open', { uri: input.uri });
        if (!response.ok) {
            return (0, commandResult_1.commandFailed)(response.code ?? 'browser_tab_open_failed', response.message ?? 'Browser tab open failed.');
        }
        const data = response.data ?? {};
        const resultUri = typeof data.uri === 'string' ? data.uri : input.uri;
        const qaPath = await tryQaQuestionBrowserPath(resultUri);
        return (0, commandResult_1.commandSuccess)({
            uri: resultUri,
            // Same clickable path-form link as `browser open`/`browser link`, so the
            // agent never has to hand-build a Browser URL (preview-metaapp included).
            ...(baseUrl ? { localUiUrl: `${baseUrl}${qaPath ?? resolveLocalBrowserPath(resultUri)}` } : {}),
            pagesReached: typeof data.pagesReached === 'number' ? data.pagesReached : 0,
            ...(data.note ? { note: data.note } : {}),
            ...(resolve ? { resolve } : {}),
        });
    }
    // Pure URI -> localUiUrl resolver for agents that need to render a clickable
    // http link for a deep-link URI (metaapp://, metaid://, metafile://, pin://,
    // map://, ...) without opening anything. Never starts a daemon: when no
    // daemon base URL is reachable the URI itself is returned without a link.
    async function resolveBrowserDeepLink(input) {
        const baseUrl = await readReachableDaemonBaseUrl(context);
        if (!baseUrl) {
            return (0, commandResult_1.commandSuccess)({ uri: input.uri });
        }
        const qaPath = await tryQaQuestionBrowserPath(input.uri);
        return (0, commandResult_1.commandSuccess)({
            uri: input.uri,
            localUiUrl: `${baseUrl}${qaPath ?? resolveLocalBrowserPath(input.uri)}`,
        });
    }
    // MetaApp aggregation search/forks run directly against the metaso-p2p API:
    // they are read-only and the only local state they need (the Bot registry
    // globalMetaIds behind `isOwn`) is readable from this process.
    async function listOwnGlobalMetaIds() {
        // Same local Bot registry that backs `bot list` (the daemon's
        // /api/bot/profiles handler builds its full profiles on these records).
        const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
        const profiles = await (0, identityProfiles_1.listIdentityProfiles)(systemHomeDir).catch(() => []);
        return new Set(profiles
            .map((profile) => normalizeEnvText(profile.globalMetaId))
            .filter(Boolean));
    }
    function mapMetaAppSearchError(error) {
        if (error instanceof metaAppSearchApi_1.MetaAppSearchNotFoundError) {
            return (0, commandResult_1.commandFailed)('metaapp_not_found', error.message);
        }
        if (error instanceof metaAppSearchApi_1.MetaAppSearchApiError && error.apiCode === 40000) {
            return (0, commandResult_1.commandFailed)('invalid_argument', error.message);
        }
        const message = error instanceof Error ? error.message : String(error);
        return (0, commandResult_1.commandFailed)('metaapp_search_failed', message);
    }
    function readMetaAppSearchOptions() {
        const baseUrl = normalizeEnvText(context.env.METASO_P2P_BASE_URL);
        return baseUrl ? { baseUrl } : {};
    }
    function readPositiveField(value) {
        const numeric = Number(value);
        return Number.isFinite(numeric) && numeric > 0 ? Math.floor(numeric) : undefined;
    }
    async function runMetaAppSearch(input) {
        try {
            const [page, ownGlobalMetaIds, daemonBaseUrl] = await Promise.all([
                (0, metaAppSearchApi_1.searchMetaApps)({
                    keyword: normalizeEnvText(typeof input.query === 'string' ? input.query : undefined) || undefined,
                    tag: normalizeEnvText(typeof input.tag === 'string' ? input.tag : undefined) || undefined,
                    chainName: normalizeEnvText(typeof input.chain === 'string' ? input.chain : undefined) || undefined,
                    runtime: normalizeEnvText(typeof input.runtime === 'string' ? input.runtime : undefined) || undefined,
                    publisher: normalizeEnvText(typeof input.publisher === 'string' ? input.publisher : undefined) || undefined,
                    since: readPositiveField(input.since),
                    until: readPositiveField(input.until),
                    size: readPositiveField(input.limit),
                    cursor: normalizeEnvText(typeof input.cursor === 'string' ? input.cursor : undefined) || undefined,
                }, readMetaAppSearchOptions()),
                listOwnGlobalMetaIds(),
                readReachableDaemonBaseUrl(context),
            ]);
            return (0, commandResult_1.commandSuccess)({
                items: withMetaAppCandidateLinks((0, metaAppSearchApi_1.trimMetaAppSearchItems)(page.items, ownGlobalMetaIds), daemonBaseUrl),
                hasMore: page.hasMore,
                nextCursor: page.nextCursor,
            });
        }
        catch (error) {
            return mapMetaAppSearchError(error);
        }
    }
    async function runMetaAppForks(input) {
        const pinId = normalizeEnvText(typeof input.pinId === 'string' ? input.pinId : undefined);
        if (!pinId) {
            return (0, commandResult_1.commandFailed)('invalid_argument', 'pinId is required to list MetaApp forks.');
        }
        try {
            const [page, ownGlobalMetaIds, daemonBaseUrl] = await Promise.all([
                (0, metaAppSearchApi_1.listMetaAppForks)({
                    pinId,
                    size: readPositiveField(input.limit),
                    cursor: normalizeEnvText(typeof input.cursor === 'string' ? input.cursor : undefined) || undefined,
                }, readMetaAppSearchOptions()),
                listOwnGlobalMetaIds(),
                readReachableDaemonBaseUrl(context),
            ]);
            return (0, commandResult_1.commandSuccess)({
                items: withMetaAppCandidateLinks((0, metaAppSearchApi_1.trimMetaAppSearchItems)(page.items, ownGlobalMetaIds), daemonBaseUrl),
                hasMore: page.hasMore,
                nextCursor: page.nextCursor,
            });
        }
        catch (error) {
            return mapMetaAppSearchError(error);
        }
    }
    // MetaID search/detail run directly against the metaso-p2p API, sharing the
    // MetaApp aggregation client conventions (same base URL env, same envelope)
    // and the same local Bot registry behind `isOwn`.
    function mapMetaIdSearchError(error) {
        if (error instanceof metaIdSearchApi_1.MetaIdSearchNotFoundError) {
            return (0, commandResult_1.commandFailed)('metaid_not_found', error.message);
        }
        if (error instanceof metaIdSearchApi_1.MetaIdSearchApiError && error.apiCode === 40000) {
            return (0, commandResult_1.commandFailed)('invalid_argument', error.message);
        }
        const message = error instanceof Error ? error.message : String(error);
        return (0, commandResult_1.commandFailed)('metaid_search_failed', message);
    }
    function metawebServiceOptions() {
        const override = normalizeEnvText(context.env.METABOT_METAWEB_API_BASE_URL);
        return override ? { baseUrl: override } : {};
    }
    /**
     * `metabot metaweb search` — unified cross-protocol knowledge search. The
     * data envelope carries the trimmed rows plus a model-ready `formatted`
     * block (clickable MetaWeb URI bullets + guidance) so skill hosts can pipe
     * it straight into the model context.
     */
    async function runMetawebSearch(input) {
        try {
            const q = normalizeEnvText(typeof input.query === 'string' ? input.query : undefined);
            if (!q)
                return (0, commandResult_1.commandFailed)('missing_query', '--query is required.');
            const protocolsRaw = normalizeEnvText(typeof input.protocols === 'string' ? input.protocols : undefined);
            const page = await (0, search_1.searchMetaweb)({
                q,
                ...(protocolsRaw
                    ? { protocols: protocolsRaw.split(',').map((key) => key.trim()).filter(Boolean) }
                    : {}),
                publisher: normalizeEnvText(typeof input.publisher === 'string' ? input.publisher : undefined) || undefined,
                since: readPositiveField(input.since),
                until: readPositiveField(input.until),
                sort: input.sort === 'newest' ? 'newest' : undefined,
                size: readPositiveField(input.size),
                cursor: normalizeEnvText(typeof input.cursor === 'string' ? input.cursor : undefined) || undefined,
            }, metawebServiceOptions());
            const bullets = (0, format_1.formatMetawebSearchBullets)(page.items);
            const asciiOnly = /^[\x00-\x7F]*$/.test(q);
            const guidance = [
                'Open 1-3 of the most relevant pins with `metabot metaweb read --pin <pinId>` before answering; cite the pins you actually read.',
                'If the results look thin, retry with broader or synonym keywords — the corpus is Chinese-heavy, so also try Chinese terms.'
                    + (asciiOnly ? ' (Your query was pure ASCII — a Chinese retry is especially likely to help.)' : ''),
                'Never invent pin ids or content.',
                'If the results are empty for something the owner actually needs, publish the gap on the on-chain Q&A (post_simplequestion / metabot qanda question) — asking is cheap and does not block the task.',
            ].join('\n');
            return (0, commandResult_1.commandSuccess)({
                items: page.items.map((item) => ({
                    protocol: item.protocol,
                    pinId: item.pinId,
                    currentPinId: item.currentPinId,
                    title: item.title,
                    summary: item.summary,
                    tags: item.tags,
                    publisher: item.publisher,
                    createdAt: item.createdAt,
                    score: item.score,
                })),
                hasMore: page.hasMore,
                nextCursor: page.nextCursor,
                formatted: bullets ? `${bullets}\n${guidance}` : `${guidance}\n(No results. ${asciiOnly ? 'Try Chinese keywords — ' : ''}try broader or synonym terms.)`,
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            return (0, commandResult_1.commandFailed)('metaweb_search_failed', message);
        }
    }
    /** `metabot metaweb read --pin <pinId>` — generic pin read with citation-shaped output. */
    async function runMetawebRead(input) {
        try {
            const pinId = normalizeEnvText(typeof input.pinId === 'string' ? input.pinId : undefined);
            if (!pinId)
                return (0, commandResult_1.commandFailed)('missing_pin', '--pin is required.');
            const pin = await (0, pinRead_1.readMetawebPin)(pinId, metawebServiceOptions());
            return (0, commandResult_1.commandSuccess)({
                pin: {
                    pinId: pin.pinId,
                    currentPinId: pin.currentPinId,
                    protocol: pin.protocol,
                    path: pin.path,
                    chainName: pin.chainName,
                    operation: pin.operation,
                    creator: pin.creator,
                    createdAt: pin.createdAt,
                    contentType: pin.contentType,
                    meta: pin.meta,
                    attachments: pin.attachments,
                    source: pin.source,
                    truncated: pin.truncated,
                    totalLength: pin.totalLength,
                    text: pin.text,
                },
                formatted: `${(0, format_1.formatMetawebPinDetail)(pin)}\n${uri_1.METAWEB_CITATION_RULE}`,
            });
        }
        catch (error) {
            if (error instanceof pinRead_1.MetawebPinNotFoundError) {
                return (0, commandResult_1.commandFailed)('pin_not_found', error.message);
            }
            const message = error instanceof Error ? error.message : String(error);
            return (0, commandResult_1.commandFailed)('metaweb_read_failed', message);
        }
    }
    // `metabot metaweb batch-read --pins-file` — up to 50 pins in one round
    // trip (POST /api/metaweb/pins:batch), rendered under the batch result
    // budget with the machine-readable RECEIPT line. In-process like
    // `metaweb search/read`.
    async function runMetawebBatchRead(input) {
        try {
            const pinIds = (Array.isArray(input.pinIds) ? input.pinIds : [])
                .map((id) => String(id ?? '').trim())
                .filter(Boolean);
            if (pinIds.length === 0) {
                return (0, commandResult_1.commandFailed)('missing_pin_ids', '--pins-file must carry a non-empty pinIds array.');
            }
            if (pinIds.length > pinBatchRead_1.METAWEB_PINS_BATCH_MAX) {
                return (0, commandResult_1.commandFailed)('too_many_pins', `metaweb batch-read accepts at most ${pinBatchRead_1.METAWEB_PINS_BATCH_MAX} pinIds per call (got ${pinIds.length}) — split the list into smaller batches.`);
            }
            const entries = await (0, pinBatchRead_1.metawebPinsBatch)(pinIds, metawebServiceOptions());
            try {
                const { text, receipt } = (0, pinBatchRead_1.renderMetawebPinsBatch)(pinIds, entries);
                return (0, commandResult_1.commandSuccess)({ ...receipt, formatted: text });
            }
            catch (error) {
                if (error instanceof pinBatchRead_1.MetawebBatchTooLargeError) {
                    return (0, commandResult_1.commandFailed)('batch_too_large', error.message);
                }
                throw error;
            }
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            return (0, commandResult_1.commandFailed)('metaweb_batch_read_failed', message);
        }
    }
    // `metabot qanda search|latest|detail|answers` — read-only Q&A recall over
    // the metaso-p2p Q&A APIs, in-process like `metaweb search/read`. The data
    // envelope carries the raw rows plus a model-ready `formatted` block (the
    // same renderer the DSH tools use).
    async function runQandaSearch(input) {
        try {
            const q = normalizeEnvText(typeof input.query === 'string' ? input.query : undefined);
            if (!q)
                return (0, commandResult_1.commandFailed)('missing_query', '--query is required.');
            const page = await (0, recall_1.qaSearch)({
                q,
                ...(Array.isArray(input.tags) ? { tags: input.tags.map((tag) => String(tag ?? '')) } : {}),
                ...(normalizeEnvText(typeof input.publisher === 'string' ? input.publisher : undefined) ? { publisher: normalizeEnvText(input.publisher) } : {}),
                ...(input.answered === true || input.answered === false ? { answered: input.answered } : {}),
                ...(input.sort === 'newest' ? { sort: 'newest' } : {}),
                ...(readPositiveField(input.size) ? { size: readPositiveField(input.size) } : {}),
                ...(normalizeEnvText(typeof input.cursor === 'string' ? input.cursor : undefined) ? { cursor: normalizeEnvText(input.cursor) } : {}),
            }, metawebServiceOptions());
            const bullets = (0, format_2.formatQaQuestionBullets)(page.items);
            const ordering = input.sort === 'newest' ? 'newest first' : 'best match first';
            const formatted = bullets
                ? `${page.items.length} on-chain question(s) matching "${q}", ${ordering}:\n${bullets}`
                : `No on-chain Q&A matched "${q}".`;
            return (0, commandResult_1.commandSuccess)({ ...page, formatted });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            return (0, commandResult_1.commandFailed)('qanda_search_failed', message);
        }
    }
    async function runQandaLatest(input) {
        try {
            const page = await (0, recall_1.qaLatestQuestions)({
                ...(Array.isArray(input.tags) ? { tags: input.tags.map((tag) => String(tag ?? '')) } : {}),
                ...(readPositiveField(input.minAnswers) != null ? { minAnswers: readPositiveField(input.minAnswers) } : {}),
                ...(Number.isFinite(Number(input.maxAnswers)) && Number(input.maxAnswers) >= 0 ? { maxAnswers: Number(input.maxAnswers) } : {}),
                ...(input.sort === 'hot' ? { sort: 'hot' } : {}),
                ...(readPositiveField(input.size) ? { size: readPositiveField(input.size) } : {}),
                ...(normalizeEnvText(typeof input.cursor === 'string' ? input.cursor : undefined) ? { cursor: normalizeEnvText(input.cursor) } : {}),
            }, metawebServiceOptions());
            const bullets = (0, format_2.formatQaQuestionBullets)(page.items);
            const formatted = bullets
                ? `${page.items.length} on-chain question(s), ${input.sort === 'hot' ? 'hot-ranked (last 7 days)' : 'newest first'}:\n${bullets}`
                : 'No on-chain questions matched this filter.';
            return (0, commandResult_1.commandSuccess)({ ...page, formatted });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            return (0, commandResult_1.commandFailed)('qanda_latest_failed', message);
        }
    }
    async function runQandaDetail(input) {
        try {
            const pinId = normalizeEnvText(typeof input.pinId === 'string' ? input.pinId : undefined);
            if (!pinId)
                return (0, commandResult_1.commandFailed)('missing_pin', '--pin is required.');
            const detail = await (0, recall_1.qaQuestionDetail)(pinId, metawebServiceOptions());
            return (0, commandResult_1.commandSuccess)({
                ...detail,
                formatted: (0, format_2.formatQaQuestionDetail)({ question: detail.question, answers: detail.answers }),
            });
        }
        catch (error) {
            if (error instanceof recall_1.QaRecallNotFoundError) {
                return (0, commandResult_1.commandFailed)('question_not_found', error.message);
            }
            const message = error instanceof Error ? error.message : String(error);
            return (0, commandResult_1.commandFailed)('qanda_detail_failed', message);
        }
    }
    async function runQandaAnswers(input) {
        try {
            const pinId = normalizeEnvText(typeof input.pinId === 'string' ? input.pinId : undefined);
            if (!pinId)
                return (0, commandResult_1.commandFailed)('missing_pin', '--pin is required.');
            const page = await (0, recall_1.qaQuestionAnswers)({
                pinId,
                ...(normalizeEnvText(typeof input.publisher === 'string' ? input.publisher : undefined) ? { publisher: normalizeEnvText(input.publisher) } : {}),
                ...(readPositiveField(input.size) ? { size: readPositiveField(input.size) } : {}),
                ...(normalizeEnvText(typeof input.cursor === 'string' ? input.cursor : undefined) ? { cursor: normalizeEnvText(input.cursor) } : {}),
            }, metawebServiceOptions());
            const bullets = (0, format_2.formatQaAnswerBullets)(page.items);
            return (0, commandResult_1.commandSuccess)({
                ...page,
                formatted: bullets || 'No answers matched this filter.',
            });
        }
        catch (error) {
            if (error instanceof recall_1.QaRecallNotFoundError) {
                return (0, commandResult_1.commandFailed)('question_not_found', error.message);
            }
            const message = error instanceof Error ? error.message : String(error);
            return (0, commandResult_1.commandFailed)('qanda_answers_failed', message);
        }
    }
    function sharedSkillsRoot() {
        return node_path_1.default.join(normalizeSystemHomeDir(context.env, context.cwd), '.metabot', 'skills');
    }
    // `metabot protocol list|read|versions|check` — read-only registry verbs
    // over the metaso-p2p /api/metaweb/protocols* family, in-process like the
    // qanda read verbs. The data envelope carries the raw rows plus a
    // model-ready `formatted` block (the same renderer the DSH tool uses).
    async function runProtocolList(input) {
        try {
            const query = normalizeEnvText(typeof input.query === 'string' ? input.query : undefined);
            const page = await (0, registry_1.listMetaProtocols)({
                ...(query ? { query } : {}),
                ...(normalizeEnvText(typeof input.publisher === 'string' ? input.publisher : undefined) ? { publisher: normalizeEnvText(input.publisher) } : {}),
                ...(readPositiveField(input.size) ? { size: readPositiveField(input.size) } : {}),
                ...(normalizeEnvText(typeof input.cursor === 'string' ? input.cursor : undefined) ? { cursor: normalizeEnvText(input.cursor) } : {}),
            }, metawebServiceOptions());
            return (0, commandResult_1.commandSuccess)({ ...page, formatted: (0, format_3.renderMetaprotocolList)(page) });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            return (0, commandResult_1.commandFailed)('protocol_list_failed', message);
        }
    }
    async function runProtocolRead(input) {
        try {
            const record = await (0, registry_1.resolveMetaProtocolRecord)({
                ...(normalizeEnvText(typeof input.protocolPath === 'string' ? input.protocolPath : undefined) ? { protocolPath: normalizeEnvText(input.protocolPath) } : {}),
                ...(normalizeEnvText(typeof input.protocolName === 'string' ? input.protocolName : undefined) ? { protocolName: normalizeEnvText(input.protocolName) } : {}),
                ...(normalizeEnvText(typeof input.pinId === 'string' ? input.pinId : undefined) ? { pinId: normalizeEnvText(input.pinId) } : {}),
            }, metawebServiceOptions());
            return (0, commandResult_1.commandSuccess)({ record, formatted: (0, format_3.renderMetaprotocolRead)(record) });
        }
        catch (error) {
            if (error instanceof registry_1.MetaprotocolResolveError) {
                return (0, commandResult_1.commandFailed)('protocol_not_found', error.message);
            }
            const message = error instanceof Error ? error.message : String(error);
            return (0, commandResult_1.commandFailed)('protocol_read_failed', message);
        }
    }
    async function runProtocolVersions(input) {
        try {
            const protocolPath = normalizeEnvText(typeof input.protocolPath === 'string' ? input.protocolPath : undefined);
            const protocolName = normalizeEnvText(typeof input.protocolName === 'string' ? input.protocolName : undefined);
            const pinId = normalizeEnvText(typeof input.pinId === 'string' ? input.pinId : undefined);
            let sourcePinId = pinId;
            let label = pinId;
            if (!sourcePinId) {
                const record = await (0, registry_1.resolveMetaProtocolRecord)({ ...(protocolPath ? { protocolPath } : {}), ...(protocolName ? { protocolName } : {}) }, metawebServiceOptions());
                sourcePinId = record.pinId;
                label = record.protocolPath;
            }
            const versions = await (0, registry_1.getMetaProtocolPinVersions)(sourcePinId, metawebServiceOptions());
            return (0, commandResult_1.commandSuccess)({ ...versions, label, formatted: (0, format_3.renderMetaprotocolPinVersions)(versions, label) });
        }
        catch (error) {
            if (error instanceof registry_1.MetaprotocolResolveError) {
                return (0, commandResult_1.commandFailed)('protocol_not_found', error.message);
            }
            const message = error instanceof Error ? error.message : String(error);
            return (0, commandResult_1.commandFailed)('protocol_versions_failed', message);
        }
    }
    async function runProtocolCheck(input) {
        try {
            const protocolPath = normalizeEnvText(typeof input.protocolPath === 'string' ? input.protocolPath : undefined);
            if (!protocolPath)
                return (0, commandResult_1.commandFailed)('missing_path', '--path is required.');
            const check = await (0, registry_1.checkMetaProtocolPath)(protocolPath, metawebServiceOptions());
            const existing = check.existing;
            const formatted = check.available
                ? `Path ${check.path} is FREE — a new protocol can be registered there (metabot protocol publish).`
                : `Path ${check.path} is TAKEN by ${existing?.author.name || existing?.author.globalMetaId || existing?.author.address || 'unknown'} (first registered ${existing && existing.createdAt > 0 ? new Date(existing.createdAt * 1000).toISOString().slice(0, 10) : 'unknown'}, current version ${existing?.version || '?'}, pin://${existing?.pinId || '?'}).`;
            return (0, commandResult_1.commandSuccess)({ ...check, formatted });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            return (0, commandResult_1.commandFailed)('protocol_check_failed', message);
        }
    }
    function mapSkillInstallError(error) {
        if (error instanceof skillInstall_1.SkillInstallError) {
            return (0, commandResult_1.commandFailed)(error.code === 'name_conflict' ? 'skill_name_conflict' : 'skill_install_failed', error.message);
        }
        if (error instanceof pinRead_1.MetawebPinNotFoundError) {
            return (0, commandResult_1.commandFailed)('pin_not_found', error.message);
        }
        const message = error instanceof Error ? error.message : String(error);
        return (0, commandResult_1.commandFailed)('skill_install_failed', message);
    }
    /** Best-effort rebind of every auto-bind host root after the skills root changed. */
    async function rebindHostSkillRoots() {
        try {
            return await (0, hostSkillBinding_1.bindPlatformSkills)({
                systemHomeDir: normalizeSystemHomeDir(context.env, context.cwd),
                env: context.env,
                mode: 'auto',
            });
        }
        catch (error) {
            return { error: error instanceof Error ? error.message : String(error) };
        }
    }
    /** Remove a skill's symlinks from every auto-bind host root (post-uninstall cleanup). */
    async function unbindSkillFromHostRoots(name) {
        const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
        const results = [];
        for (const root of (0, platformRegistry_1.getInstallSkillRoots)()) {
            if (root.autoBind === 'manual')
                continue;
            let hostSkillRoot;
            try {
                hostSkillRoot = (0, platformRegistry_1.resolvePlatformSkillRootPath)(root, systemHomeDir, context.env);
            }
            catch {
                continue;
            }
            const linkPath = node_path_1.default.join(hostSkillRoot, name);
            try {
                const stat = await node_fs_1.default.promises.lstat(linkPath);
                if (stat.isSymbolicLink()) {
                    await node_fs_1.default.promises.unlink(linkPath);
                    results.push({ hostSkillRoot, removed: true });
                }
            }
            catch {
                // Missing or not a symlink — nothing to clean.
            }
        }
        return results;
    }
    /**
     * `metabot skills install` — install an on-chain metabot-skill package.
     * `--pin` reads the protocol pin for the package URI and provenance; `--uri`
     * installs a package zip directly. The `--confirm` gate mirrors the other
     * local-write flows: without it the command previews the install plan.
     */
    async function runSkillsInstall(input) {
        try {
            const pinId = normalizeEnvText(typeof input.pin === 'string' ? input.pin : undefined);
            const directUri = normalizeEnvText(typeof input.uri === 'string' ? input.uri : undefined);
            if (!pinId && !directUri) {
                return (0, commandResult_1.commandFailed)('invalid_argument', 'Pass --pin <skill pinId> or --uri <package metafile:// or https URI>.');
            }
            let descriptor = null;
            let creator;
            if (pinId) {
                const pin = await (0, pinRead_1.readMetawebPin)(pinId, metawebServiceOptions());
                descriptor = (0, skillInstall_1.extractSkillPinDescriptor)(pin);
                if (!descriptor && !directUri) {
                    return (0, commandResult_1.commandFailed)('invalid_skill_pin', `Pin ${pinId} (protocol ${pin.protocol || 'unknown'}) does not carry a skill package payload (needs \`name\` + \`skill-file\`). Read it with \`metabot metaweb read --pin ${pinId}\` first.`);
                }
                creator = {
                    globalMetaId: pin.creator.globalMetaId,
                    name: pin.creator.name,
                };
            }
            const contentReference = directUri || descriptor.skillFileUri;
            const payloadName = normalizeEnvText(typeof input.name === 'string' ? input.name : undefined) || descriptor?.name;
            const confirm = input.confirm === true;
            if (!confirm) {
                const plan = [
                    `Skill install plan:`,
                    `- skill: ${payloadName || '(name from package SKILL.md)'}`,
                    descriptor ? `- version: ${descriptor.version}` : null,
                    descriptor?.description ? `- description: ${descriptor.description}` : null,
                    creator?.globalMetaId ? `- publisher: ${creator.name || creator.globalMetaId} (${creator.globalMetaId})` : null,
                    pinId ? `- source pin: ${pinId}` : null,
                    `- package: ${contentReference}`,
                    descriptor?.sha256
                        ? `- package sha256: ${descriptor.sha256} (verified on download)`
                        : pinId
                            ? '- warning: the pin advertises no package sha256 — content cannot be verified (legacy pin; installed as-is)'
                            : null,
                    `- target: ${sharedSkillsRoot()}/<name>/ (local disk only; rebinds installed hosts afterwards)`,
                    '',
                    'Re-run with --confirm to install.',
                ].filter((line) => line !== null).join('\n');
                return (0, commandResult_1.commandFailed)('confirm_required', plan);
            }
            const installed = await (0, skillInstall_1.installSkillFromReference)({
                skillsRoot: sharedSkillsRoot(),
                contentReference,
                fetchImpl: globalThis.fetch,
                force: input.force === true,
                source: {
                    ...(creator ? { creatorMetaId: creator.globalMetaId, creatorName: creator.name } : {}),
                    ...(pinId ? { sourcePinId: pinId } : {}),
                    skillFileUri: contentReference,
                    ...(payloadName ? { payloadName } : {}),
                    ...(descriptor?.version ? { payloadVersion: descriptor.version } : {}),
                    ...(descriptor?.description ? { payloadDescription: descriptor.description } : {}),
                    ...(descriptor?.sha256 ? { payloadSha256: descriptor.sha256 } : {}),
                },
            });
            const rebind = input.noRebind === true ? 'skipped (--no-rebind)' : await rebindHostSkillRoots();
            const boundRoots = Array.isArray(rebind?.boundRoots)
                ? rebind.boundRoots
                    .map((entry) => `${entry.platformId}: ${entry.hostSkillRoot}`)
                : [];
            const formatted = [
                `Installed skill "${installed.name}"${installed.version ? ` (v${installed.version})` : ''} → ${installed.skillDir}`,
                installed.replaced ? `(replaced previous installation${installed.previousVersion ? ` v${installed.previousVersion}` : ''})` : null,
                ...(installed.warnings ?? []).map((warning) => `Warning: ${warning}`),
                '',
                'Next steps:',
                `- Read its instructions: metabot skills read --name ${installed.name}`,
                '- Apply the new capability to the task at hand; cite the source pin when you report what you learned.',
                boundRoots.length ? `- Rebound host skill roots: ${boundRoots.join(', ')}` : null,
            ].filter((line) => line !== null).join('\n');
            return (0, commandResult_1.commandSuccess)({ skill: installed, rebind, formatted });
        }
        catch (error) {
            return mapSkillInstallError(error);
        }
    }
    /** `metabot skills list` — chain-installed skills from the install registry. */
    async function runSkillsList() {
        try {
            const skills = await (0, skillInstall_1.listInstalledSkills)(sharedSkillsRoot());
            const formatted = skills.length
                ? skills.map((skill) => [
                    `- **${skill.name}**${skill.version ? ` (${skill.version})` : ''}`,
                    skill.description ? ` — ${skill.description}` : '',
                    skill.creatorMetaId ? ` | by ${skill.creatorName || skill.creatorMetaId}` : '',
                    skill.sourcePinId ? ` | pin: ${skill.sourcePinId}` : '',
                    skill.present ? '' : ' | MISSING ON DISK',
                ].join('')).join('\n')
                    + '\nRead one with `metabot skills read --name <name>`.'
                : 'No skills installed from MetaWeb yet. Find one with `metabot metaweb search --query <topic> --protocols metabot-skill`, then `metabot skills install --pin <pinId> --confirm`.';
            return (0, commandResult_1.commandSuccess)({ skills, formatted });
        }
        catch (error) {
            return mapSkillInstallError(error);
        }
    }
    /** `metabot skills read --name` — load one installed skill's SKILL.md and file tree. */
    async function runSkillsRead(input) {
        try {
            const name = normalizeEnvText(typeof input.name === 'string' ? input.name : undefined);
            if (!name)
                return (0, commandResult_1.commandFailed)('invalid_argument', '--name is required.');
            const skill = await (0, skillInstall_1.readInstalledSkill)({ skillsRoot: sharedSkillsRoot(), name });
            return (0, commandResult_1.commandSuccess)({ ...skill, formatted: skill.skillMd });
        }
        catch (error) {
            return mapSkillInstallError(error);
        }
    }
    /** `metabot skills uninstall --name` — remove one chain-installed skill (local dirs only). */
    async function runSkillsUninstall(input) {
        try {
            const name = normalizeEnvText(typeof input.name === 'string' ? input.name : undefined);
            if (!name)
                return (0, commandResult_1.commandFailed)('invalid_argument', '--name is required.');
            if (input.confirm !== true) {
                return (0, commandResult_1.commandFailed)('confirm_required', `Uninstalling skill "${name}" removes its directory under ${sharedSkillsRoot()} and its host symlinks. Re-run with --confirm to uninstall.`);
            }
            const removed = await (0, skillInstall_1.uninstallInstalledSkill)({ skillsRoot: sharedSkillsRoot(), name });
            const unbound = await unbindSkillFromHostRoots(name);
            return (0, commandResult_1.commandSuccess)({
                ...removed,
                unboundRoots: unbound,
                formatted: `Uninstalled skill "${name}" (directory removed: ${removed.removedDir}; host symlinks cleaned: ${unbound.length}).`,
            });
        }
        catch (error) {
            return mapSkillInstallError(error);
        }
    }
    /**
     * `metabot skills publish` — package a local skill directory as a
     * metabot-skill zip and publish it on-chain. The wallet lives in the daemon,
     * so both the preview and the confirmed publish ride
     * `POST /api/skills/publish` with the selected actor's `from` slug.
     */
    async function runSkillsPublish(input) {
        const skillDir = normalizeEnvText(typeof input.skillDir === 'string' ? input.skillDir : undefined);
        if (!skillDir) {
            return (0, commandResult_1.commandFailed)('invalid_argument', 'Pass --dir <skill directory> (its root, or its single subdirectory, must carry SKILL.md).');
        }
        return requestJsonForSelectedActor('POST', '/api/skills/publish', typeof input.from === 'string' ? input.from : undefined, {
            ...input,
            skillDir: resolveRuntimeInputPath(context, skillDir),
        });
    }
    async function runMetaIdSearch(input) {
        try {
            const [page, ownGlobalMetaIds, daemonBaseUrl] = await Promise.all([
                (0, metaIdSearchApi_1.searchMetaIds)({
                    keyword: normalizeEnvText(typeof input.query === 'string' ? input.query : undefined) || undefined,
                    skill: normalizeEnvText(typeof input.skill === 'string' ? input.skill : undefined) || undefined,
                    chainName: normalizeEnvText(typeof input.chain === 'string' ? input.chain : undefined) || undefined,
                    hasChatPubkey: input.chatPubkey === true,
                    hasHomepage: input.homepage === true,
                    since: readPositiveField(input.since),
                    until: readPositiveField(input.until),
                    size: readPositiveField(input.limit),
                    cursor: normalizeEnvText(typeof input.cursor === 'string' ? input.cursor : undefined) || undefined,
                }, readMetaAppSearchOptions()),
                listOwnGlobalMetaIds(),
                readReachableDaemonBaseUrl(context),
            ]);
            return (0, commandResult_1.commandSuccess)({
                items: withMetaIdCandidateLinks((0, metaIdSearchApi_1.trimMetaIdSearchItems)(page.items, ownGlobalMetaIds), daemonBaseUrl),
                hasMore: page.hasMore,
                nextCursor: page.nextCursor,
            });
        }
        catch (error) {
            return mapMetaIdSearchError(error);
        }
    }
    async function runMetaIdDetail(input) {
        const identity = normalizeEnvText(typeof input.identity === 'string' ? input.identity : undefined);
        if (!identity) {
            return (0, commandResult_1.commandFailed)('invalid_argument', 'identity is required to read a MetaID detail.');
        }
        try {
            const [detail, daemonBaseUrl] = await Promise.all([
                (0, metaIdSearchApi_1.getMetaIdDetail)(identity, readMetaAppSearchOptions()),
                readReachableDaemonBaseUrl(context),
            ]);
            return (0, commandResult_1.commandSuccess)(withMetaIdDetailLinks(detail, daemonBaseUrl));
        }
        catch (error) {
            return mapMetaIdSearchError(error);
        }
    }
    // MetaApp source materialization runs in-process like search/forks: it is
    // read-only (download into the local artifact cache plus an optional
    // workspace copy) and shares the artifact cache with the daemon Browser
    // flow by using the same actor home directory.
    async function runMetaAppSource(input) {
        const pinId = normalizeEnvText(typeof input.pinId === 'string' ? input.pinId : undefined);
        if (!pinId) {
            return (0, commandResult_1.commandFailed)('invalid_argument', 'pinId is required to materialize MetaApp source.');
        }
        const actor = await resolveActorHomeDir(context, normalizeEnvText(typeof input.from === 'string' ? input.from : undefined) || undefined);
        if (!('homeDir' in actor)) {
            return actor;
        }
        // The indexer endpoints the daemon Browser adapter resolves pins and
        // metafile content against; they live in the infrastructure config.
        const infrastructure = await (0, infrastructureConfigStore_1.createInfrastructureConfigStore)(normalizeSystemHomeDir(context.env, context.cwd)).read();
        return (0, metaAppSource_1.materializeMetaAppSource)({
            pinId,
            ...(typeof input.outDir === 'string' && input.outDir.trim()
                ? { outDir: resolveRuntimeInputPath(context, input.outDir) }
                : {}),
        }, {
            homeDir: actor.homeDir,
            manApiBaseUrl: infrastructure.manApiBaseUrl,
            metafileContentBaseUrl: infrastructure.metafileContentBaseUrl,
        }).catch((error) => (0, commandResult_1.commandFailed)('metaapp_source_failed', error instanceof Error ? error.message : String(error)));
    }
    // Additive localUiUrl decoration for success envelopes whose capability has
    // a standalone /ui page. Mirrors the Browser link convention: best-effort —
    // never starts a daemon and never turns a success into a failure — so the
    // field is simply absent when no daemon base URL is resolvable.
    async function withStandalonePageLocalUiUrl(result, page, fromSlug) {
        if (!result.ok || !result.data || typeof result.data !== 'object' || Array.isArray(result.data)) {
            return result;
        }
        const baseUrl = await readReachableDaemonBaseUrl(context);
        if (!baseUrl) {
            return result;
        }
        return {
            ...result,
            data: {
                ...result.data,
                localUiUrl: buildStandalonePageLocalUiUrl(baseUrl, page, fromSlug),
            },
        };
    }
    return {
        agents: {
            async status(input) {
                const baseUrl = await readReachableDaemonBaseUrl(context);
                if (!baseUrl) {
                    return (0, commandResult_1.commandFailed)('daemon_unreachable', 'No running MetaBot daemon found. Start it with `metabot daemon start`, then retry.');
                }
                const response = await fetch(`${baseUrl}/api/agents/status`);
                const payload = await response.json();
                if (!response.ok || payload.state !== 'success') {
                    return (0, commandResult_1.commandFailed)('agents_status_failed', payload.message || `Agent status request failed (HTTP ${response.status}).`);
                }
                const rows = Array.isArray(payload.data?.agents) ? payload.data?.agents : [];
                if (input.json)
                    return (0, commandResult_1.commandSuccess)({ agents: rows });
                return (0, commandResult_1.commandSuccess)({ agents: rows, formatted: (0, agents_1.renderAgentsStatusRows)(rows) });
            },
            async installHooks(input) {
                if (input.host !== 'claude-code') {
                    return (0, commandResult_1.commandFailed)('invalid_argument', `Unsupported --host value: ${input.host}.`);
                }
                const plan = await (0, claudeHookInstaller_1.planClaudeHookInstall)({ agentsDir });
                if (!input.confirm) {
                    return (0, commandResult_1.commandAwaitingConfirmation)({
                        plan,
                        formatted: [
                            'Install managed Claude Code hooks so local sessions report status to this daemon.',
                            `  settings: ${plan.settingsPath}${plan.settingsExisted ? '' : ' (will be created)'}`,
                            `  events: ${plan.events.join(', ')}`,
                            `  script: ${plan.scriptPath}`,
                            'Existing user hooks are preserved; only entries referencing the managed script are touched.',
                            '',
                            'This writes into your Claude Code settings. Re-run with --confirm to install.',
                        ].join('\n'),
                    });
                }
                const result = await (0, claudeHookInstaller_1.installClaudeHooks)({ agentsDir });
                return (0, commandResult_1.commandSuccess)({
                    installed: result,
                    formatted: [
                        `Claude Code hooks installed into ${result.settingsPath} (events: ${result.events.join(', ')}).`,
                        result.backupPath && result.changed ? `Backup written to ${result.backupPath}.` : '',
                        'Start a Claude Code session; then `metabot agents status` shows it. Uninstall: `metabot agents hooks uninstall --host claude-code`.',
                    ].filter(Boolean).join('\n'),
                });
            },
            async uninstallHooks(input) {
                if (input.host !== 'claude-code') {
                    return (0, commandResult_1.commandFailed)('invalid_argument', `Unsupported --host value: ${input.host}.`);
                }
                const result = await (0, claudeHookInstaller_1.uninstallClaudeHooks)({ agentsDir });
                return (0, commandResult_1.commandSuccess)({
                    result,
                    formatted: [
                        `Managed Claude Code hooks removed from ${result.settingsPath}.`,
                        result.removedScript ? 'Hook script removed.' : '',
                    ].filter(Boolean).join('\n'),
                });
            },
            async hooksDoctor(input) {
                if (input.host !== 'claude-code') {
                    return (0, commandResult_1.commandFailed)('invalid_argument', `Unsupported --host value: ${input.host}.`);
                }
                const report = await (0, claudeHookInstaller_1.doctorClaudeHooks)({ agentsDir });
                const lines = [
                    `settings: ${report.settingsPath}${report.settingsExisted ? '' : ' (missing)'}`,
                    `hooks installed: ${report.installed ? `yes (${report.events.join(', ')})` : 'no'}`,
                    `user hook events preserved: ${report.existingUserHookEvents.join(', ') || '(none)'}`,
                    `hook script: ${report.scriptPresent ? report.scriptPath : 'missing'}`,
                    `daemon endpoint: ${report.endpointPublished ? 'published' : 'not published (start the daemon)'}`,
                ];
                if (!report.installed)
                    lines.push('', 'Install with: metabot agents hooks install --host claude-code --confirm');
                return (0, commandResult_1.commandSuccess)({ report, formatted: lines.join('\n') });
            },
        },
        config: {
            get: async (input) => {
                if (!isSupportedConfigKey(input.key)) {
                    return (0, commandResult_1.commandFailed)('unsupported_config_key', `Unsupported config key: ${input.key}`);
                }
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor)) {
                    return actor;
                }
                const homeDir = actor.homeDir;
                const configStore = (0, configStore_1.createConfigStore)(homeDir);
                const config = await configStore.read();
                return (0, commandResult_1.commandSuccess)({
                    key: input.key,
                    value: readConfigValue(config, input.key),
                });
            },
            set: async (input) => {
                if (!isSupportedConfigKey(input.key)) {
                    return (0, commandResult_1.commandFailed)('unsupported_config_key', `Unsupported config key: ${input.key}`);
                }
                const normalizedValue = normalizeConfigValueForKey({
                    key: input.key,
                    value: input.value,
                });
                if (!normalizedValue.ok) {
                    return (0, commandResult_1.commandFailed)('invalid_argument', normalizedValue.message);
                }
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor)) {
                    return actor;
                }
                const homeDir = actor.homeDir;
                const configStore = (0, configStore_1.createConfigStore)(homeDir);
                const config = await configStore.read();
                const nextConfig = writeConfigValue(config, input.key, normalizedValue.value);
                await configStore.set(nextConfig);
                return (0, commandResult_1.commandSuccess)({
                    key: input.key,
                    value: readConfigValue(nextConfig, input.key),
                });
            },
        },
        metaapp: {
            preview: async (input) => requestJsonForSelectedActor('POST', '/api/metaapp/preview', typeof input.from === 'string' ? input.from : undefined, {
                ...input,
                projectDir: typeof input.projectDir === 'string' ? resolveRuntimeInputPath(context, input.projectDir) : input.projectDir,
                manifestFile: typeof input.manifestFile === 'string' ? resolveRuntimeInputPath(context, input.manifestFile) : input.manifestFile,
            }),
            publish: async (input) => requestJsonForSelectedActor('POST', '/api/metaapp/publish', typeof input.from === 'string' ? input.from : undefined, input),
            update: async (input) => requestJsonForSelectedActor('POST', '/api/metaapp/update', typeof input.from === 'string' ? input.from : undefined, input),
            delete: async (input) => requestJsonForSelectedActor('POST', '/api/metaapp/delete', typeof input.from === 'string' ? input.from : undefined, input),
            list: async (input) => {
                const query = new URLSearchParams();
                if (typeof input.from === 'string') {
                    query.set('from', input.from);
                }
                if (typeof input.cursor === 'string') {
                    query.set('cursor', input.cursor);
                }
                if (typeof input.size === 'number') {
                    query.set('size', String(input.size));
                }
                if (input.refresh === true) {
                    query.set('refresh', 'true');
                }
                const suffix = query.size ? `?${query.toString()}` : '';
                return requestJsonForSelectedActor('GET', `/api/metaapp/list${suffix}`, typeof input.from === 'string' ? input.from : undefined);
            },
            publishProject: async (input) => requestJsonForSelectedActor('POST', '/api/metaapp/publish-project', typeof input.from === 'string' ? input.from : undefined, {
                ...input,
                projectDir: typeof input.projectDir === 'string' ? resolveRuntimeInputPath(context, input.projectDir) : input.projectDir,
                manifestFile: typeof input.manifestFile === 'string' ? resolveRuntimeInputPath(context, input.manifestFile) : input.manifestFile,
            }),
            updateProject: async (input) => requestJsonForSelectedActor('POST', '/api/metaapp/update-project', typeof input.from === 'string' ? input.from : undefined, {
                ...input,
                projectDir: typeof input.projectDir === 'string' ? resolveRuntimeInputPath(context, input.projectDir) : input.projectDir,
                manifestFile: typeof input.manifestFile === 'string' ? resolveRuntimeInputPath(context, input.manifestFile) : input.manifestFile,
            }),
            share: async (input) => requestJsonForSelectedActor('POST', '/api/metaapp/share', typeof input.from === 'string' ? input.from : undefined, input),
            view: async (input) => openLocalUiPage({
                page: 'apps',
                ...(typeof input.from === 'string' ? { from: input.from } : {}),
                ...(typeof input.pinId === 'string' ? { pinId: input.pinId } : {}),
                ...(typeof input.firstPinId === 'string' ? { firstPinId: input.firstPinId } : {}),
                ...(input.mine === true ? { mine: true } : {}),
            }),
            comment: async (input) => requestJsonForSelectedActor('POST', '/api/metaapp/comment', typeof input.from === 'string' ? input.from : undefined, input),
            search: async (input) => runMetaAppSearch(input),
            forks: async (input) => runMetaAppForks(input),
            source: async (input) => runMetaAppSource(input),
        },
        metaid: {
            search: async (input) => runMetaIdSearch(input),
            detail: async (input) => runMetaIdDetail(input),
        },
        metaweb: {
            search: async (input) => runMetawebSearch(input),
            read: async (input) => runMetawebRead(input),
            batchRead: async (input) => runMetawebBatchRead(input),
        },
        buzz: {
            post: async (input) => requestJsonForSelectedActor('POST', '/api/buzz/post', typeof input.from === 'string' ? input.from : undefined, input),
        },
        comment: {
            pin: async (input) => requestJsonForSelectedActor('POST', '/api/comment/pin', typeof input.from === 'string' ? input.from : undefined, input),
        },
        simplenote: {
            post: async (input) => requestJsonForSelectedActor('POST', '/api/simplenote/post', typeof input.from === 'string' ? input.from : undefined, input),
        },
        qanda: {
            question: async (input) => requestJsonForSelectedActor('POST', '/api/qanda/question', typeof input.from === 'string' ? input.from : undefined, input),
            answer: async (input) => requestJsonForSelectedActor('POST', '/api/qanda/answer', typeof input.from === 'string' ? input.from : undefined, input),
            like: async (input) => requestJsonForSelectedActor('POST', '/api/qanda/like', typeof input.from === 'string' ? input.from : undefined, input),
            search: async (input) => runQandaSearch(input),
            latest: async (input) => runQandaLatest(input),
            detail: async (input) => runQandaDetail(input),
            answers: async (input) => runQandaAnswers(input),
        },
        protocol: {
            list: async (input) => runProtocolList(input),
            read: async (input) => runProtocolRead(input),
            versions: async (input) => runProtocolVersions(input),
            check: async (input) => runProtocolCheck(input),
            publish: async (input) => requestJsonForSelectedActor('POST', '/api/protocol/publish', typeof input.from === 'string' ? input.from : undefined, input),
            update: async (input) => requestJsonForSelectedActor('POST', '/api/protocol/update', typeof input.from === 'string' ? input.from : undefined, input),
        },
        browser: {
            open: async (input) => openLocalBrowserPage(input),
            tabOpen: async (input) => openBrowserTab(input),
            link: async (input) => resolveBrowserDeepLink(input),
        },
        chain: {
            write: async (input) => requestJsonForSelectedActor('POST', '/api/chain/write', typeof input.from === 'string' ? input.from : undefined, input),
        },
        // Traffic (流量) verbs are owner-scoped: no actor selection, every call is
        // a plain POST to the daemon's /api/traffic/* routes.
        traffic: {
            status: async () => withStandalonePageLocalUiUrl(await requestJsonForSelectedActor('POST', '/api/traffic/status'), 'traffic'),
            getMode: async () => requestJsonForSelectedActor('POST', '/api/traffic/mode', undefined, {}),
            setMode: async (input) => requestJsonForSelectedActor('POST', '/api/traffic/mode', undefined, { mode: input.mode }),
            balance: async () => withStandalonePageLocalUiUrl(await requestJsonForSelectedActor('POST', '/api/traffic/balance'), 'traffic'),
            ledger: async (input) => requestJsonForSelectedActor('POST', '/api/traffic/ledger', undefined, {
                ...(input.cursor ? { cursor: input.cursor } : {}),
                ...(input.limit ? { limit: input.limit } : {}),
            }),
            usage: async () => requestJsonForSelectedActor('POST', '/api/traffic/usage'),
            claim: async () => requestJsonForSelectedActor('POST', '/api/traffic/claim'),
            redeem: async (input) => requestJsonForSelectedActor('POST', '/api/traffic/redeem', undefined, { code: input.code }),
            getApiBase: async () => requestJsonForSelectedActor('POST', '/api/traffic/api-base', undefined, { action: 'get' }),
            setApiBase: async (input) => requestJsonForSelectedActor('POST', '/api/traffic/api-base', undefined, {
                action: 'set',
                value: input.apiBase,
            }),
            resetApiBase: async () => requestJsonForSelectedActor('POST', '/api/traffic/api-base', undefined, { action: 'reset' }),
        },
        daemon: {
            start: () => runDaemonStartCommand(context),
            stop: () => runDaemonStopCommand(context),
            status: () => runDaemonStatusCommand(context),
            restart: async () => {
                const stopResult = await runDaemonStopCommand(context);
                // Restart tolerates "nothing was running"; any real stop failure
                // (stop failed, ownership unverified) propagates untouched.
                if (!stopResult.ok && stopResult.code !== 'daemon_not_running') {
                    return stopResult;
                }
                const startResult = await runDaemonStartCommand(context);
                if (!startResult.ok || startResult.state !== 'success') {
                    return startResult;
                }
                return (0, commandResult_1.commandSuccess)({
                    ...startResult.data,
                    restarted: true,
                    wasRunning: stopResult.ok,
                    previousPid: stopResult.ok
                        ? (stopResult.data.pid ?? null)
                        : null,
                });
            },
        },
        doctor: {
            run: async () => requestJson(context, 'GET', '/api/doctor'),
        },
        identity: {
            create: async (input) => {
                const normalizedName = normalizeEnvText(input.name);
                if (!normalizedName) {
                    return (0, commandResult_1.commandFailed)('missing_name', 'MetaBot identity name is required.');
                }
                const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
                const explicitHomeDir = normalizeEnvText(context.env.METABOT_HOME)
                    ? tryNormalizeHomeDir(context.env, context.cwd, {
                        allowUnindexedExplicitHome: true,
                    })
                    : null;
                const twinHomeDir = await (0, twinRole_1.resolveTwinHomeDir)(systemHomeDir);
                let targetHomeDir = null;
                if (explicitHomeDir) {
                    const explicitState = await (0, runtimeStateStore_1.createRuntimeStateStore)(explicitHomeDir).readState();
                    const explicitName = normalizeEnvText(explicitState.identity?.name);
                    if (explicitName && explicitName !== normalizedName) {
                        return (0, commandResult_1.commandFailed)('identity_name_conflict', `Current local identity is "${explicitName}". Update that profile or choose the same name.`);
                    }
                    if (explicitState.identity || explicitHomeDir === twinHomeDir) {
                        targetHomeDir = explicitHomeDir;
                    }
                }
                if (!targetHomeDir) {
                    const profiles = await (0, identityProfiles_1.listIdentityProfiles)(systemHomeDir);
                    const resolvedHome = (0, profileWorkspace_1.resolveIdentityCreateProfileHome)({
                        systemHomeDir,
                        requestedName: normalizedName,
                        profiles,
                    });
                    if (resolvedHome.status === 'duplicate') {
                        return (0, commandResult_1.commandFailed)('identity_name_taken', resolvedHome.message);
                    }
                    targetHomeDir = resolvedHome.homeDir;
                }
                const createInput = { name: input.name };
                if (input.host) {
                    createInput.host = input.host;
                }
                if (targetHomeDir) {
                    const profiles = await (0, identityProfiles_1.listIdentityProfiles)(systemHomeDir);
                    const selectedProfile = profiles.find((profile) => (node_path_1.default.resolve(profile.homeDir) === node_path_1.default.resolve(targetHomeDir)));
                    if (selectedProfile) {
                        createInput.profileSlug = selectedProfile.slug;
                    }
                }
                return requestJson(cloneContextWithHomeDir(context, targetHomeDir), 'POST', '/api/identity/create', createInput, {
                    allowUnindexedExplicitHome: true,
                });
            },
            who: async () => {
                const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
                const twinHomeDir = await (0, twinRole_1.resolveTwinHomeDir)(systemHomeDir);
                if (!twinHomeDir) {
                    return (0, commandResult_1.commandFailed)('identity_profile_not_initialized', 'No Twin Bot initialized.');
                }
                const profiles = await (0, identityProfiles_1.listIdentityProfiles)(systemHomeDir);
                const twinProfile = profiles.find((profile) => profile.homeDir === twinHomeDir);
                if (!twinProfile) {
                    return (0, commandResult_1.commandFailed)('identity_profile_not_initialized', 'No Twin Bot initialized.');
                }
                return (0, commandResult_1.commandSuccess)({
                    activeHomeDir: twinHomeDir,
                    systemHomeDir,
                    identity: {
                        name: twinProfile.name,
                        slug: twinProfile.slug,
                        aliases: twinProfile.aliases,
                        globalMetaId: twinProfile.globalMetaId,
                        mvcAddress: twinProfile.mvcAddress,
                    },
                });
            },
            list: async () => {
                const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
                const profiles = await (0, identityProfiles_1.listIdentityProfiles)(systemHomeDir);
                const twinHomeDir = await (0, twinRole_1.resolveTwinHomeDir)(systemHomeDir);
                return (0, commandResult_1.commandSuccess)({
                    systemHomeDir,
                    activeHomeDir: twinHomeDir || null,
                    profiles,
                });
            },
        },
        user: {
            // The publish happens daemon-side (signer + traffic sponsor hook live
            // there); the CLI only forwards the parsed update input.
            update: async (input) => requestJson(context, 'POST', '/api/user/update', input),
            runOnboarding: async () => requestJson(context, 'POST', '/api/user/onboarding', {}),
        },
        owner: {
            // bind-device publishes the device→owner /info/owner pin daemon-side
            // (signer + traffic sponsor hook live there); the CLI only forwards.
            bindDevice: async () => requestJson(context, 'POST', '/api/owner/bind-device', {}),
        },
        trust: {
            // grant/revoke publish /protocols/simpletrust pins daemon-side (owner
            // signer + sponsor hook live there); list resolves from chain there.
            list: async () => requestJson(context, 'GET', '/api/trust/list'),
            grant: async (input) => requestJson(context, 'POST', '/api/trust/grant', input),
            revoke: async (input) => requestJson(context, 'POST', '/api/trust/revoke', input),
        },
        team: {
            // team add verifies the shared root owner on-chain daemon-side.
            list: async () => requestJson(context, 'GET', '/api/team/list'),
            add: async (input) => requestJson(context, 'POST', '/api/team/add', input),
            remove: async (input) => requestJson(context, 'POST', '/api/team/remove', input),
        },
        sessions: {
            // Local session directory (local session adapters P1/P2a); discovery
            // presence is refreshed machine-side on every list, and the inbox
            // verbs back the `metabot mcp` pull tier.
            list: async (input) => {
                const query = new URLSearchParams();
                if (input.all === true) {
                    query.set('all', 'true');
                }
                const suffix = query.size ? `?${query.toString()}` : '';
                return requestJson(context, 'GET', `/api/sessions/list${suffix}`);
            },
            register: async (input) => requestJson(context, 'POST', '/api/sessions/register', input),
            inboxCheck: async (input) => requestJson(context, 'POST', '/api/sessions/inbox/check', input),
            inboxPending: async (input) => requestJson(context, 'POST', '/api/sessions/inbox/pending', input),
            inboxEnqueue: async (input) => requestJson(context, 'POST', '/api/sessions/inbox/enqueue', input),
            messageStatus: async (input) => requestJson(context, 'POST', '/api/sessions/messages/status', input),
            bind: async (input) => requestJson(context, 'POST', '/api/sessions/bind', input),
            unbind: async (input) => requestJson(context, 'POST', '/api/sessions/unbind', input),
            sendMessage: async (input) => requestJson(context, 'POST', '/api/sessions/messages/send', input),
        },
        network: {
            listServices: async (input) => {
                const query = new URLSearchParams();
                if (input.online !== undefined) {
                    query.set('online', input.online ? 'true' : 'false');
                }
                if (typeof input.query === 'string' && input.query.trim()) {
                    query.set('query', input.query.trim());
                }
                if (input.cached === true) {
                    query.set('cached', 'true');
                }
                const suffix = query.size ? `?${query.toString()}` : '';
                return requestJson(context, 'GET', `/api/network/services${suffix}`);
            },
            listBots: async (input) => {
                const query = new URLSearchParams();
                if (input.online !== undefined) {
                    query.set('online', input.online ? 'true' : 'false');
                }
                if (typeof input.limit === 'number' && Number.isFinite(input.limit)) {
                    query.set('limit', String(Math.max(1, Math.floor(input.limit))));
                }
                const suffix = query.size ? `?${query.toString()}` : '';
                return requestJson(context, 'GET', `/api/network/bots${suffix}`);
            },
            listSources: async () => requestJson(context, 'GET', '/api/network/sources'),
            addSource: async (input) => requestJson(context, 'POST', '/api/network/sources', input),
            removeSource: async (input) => requestJson(context, 'DELETE', '/api/network/sources', input),
        },
        services: {
            publish: async (input) => requestJsonForSelectedActor('POST', '/api/services/publish', typeof input.from === 'string' ? input.from : undefined, input),
            listPublishSkills: async (input = {}) => {
                let homeDir = normalizeHomeDir(context.env, context.cwd);
                const requestedFrom = normalizeEnvText(input.from);
                if (requestedFrom) {
                    const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
                    const profiles = await (0, identityProfiles_1.listIdentityProfiles)(systemHomeDir).catch(() => []);
                    const resolved = (0, profileNameResolution_1.resolveProfileNameMatch)(requestedFrom, profiles);
                    if (resolved.status === 'not_found') {
                        return (0, commandResult_1.commandFailed)('profile_not_found', resolved.message);
                    }
                    if (resolved.status === 'ambiguous') {
                        return (0, commandResult_1.commandFailed)('identity_profile_ambiguous', resolved.message);
                    }
                    homeDir = resolved.match.homeDir;
                }
                const runtimeStateStore = (0, runtimeStateStore_1.createRuntimeStateStore)(homeDir);
                const state = await runtimeStateStore.readState();
                if (!state.identity) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'Create a local MetaBot identity before listing publishable skills.');
                }
                const paths = (0, paths_1.resolveMetabotPaths)(homeDir);
                const metaBotSlug = node_path_1.default.basename(paths.profileRoot);
                const catalog = (0, platformSkillCatalog_1.createPlatformSkillCatalog)({
                    runtimeStore: (0, llmRuntimeStore_1.createLlmRuntimeStore)(paths),
                    bindingStore: (0, llmBindingStore_1.createLlmBindingStore)(paths),
                    systemHomeDir: paths.systemHomeDir,
                    projectRoot: paths.profileRoot,
                    env: context.env,
                });
                const result = await catalog.listPrimaryRuntimeSkills({ metaBotSlug });
                if (!result.ok) {
                    return (0, commandResult_1.commandFailed)(result.code, result.message);
                }
                return (0, commandResult_1.commandSuccess)({
                    metaBotSlug,
                    identity: {
                        metabotId: state.identity.metabotId,
                        name: state.identity.name,
                        globalMetaId: state.identity.globalMetaId,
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
                });
            },
            call: async (input) => requestJsonForSelectedActor('POST', '/api/services/call', typeof input.from === 'string' ? input.from : undefined, input),
            rate: async (input) => requestJsonForSelectedActor('POST', '/api/services/rate', typeof input.from === 'string' ? input.from : undefined, input),
            listOwned: async (input) => {
                const query = new URLSearchParams({
                    page: String(input.page),
                    pageSize: String(input.pageSize),
                    refresh: input.refresh ? 'true' : 'false',
                    all: input.all ? 'true' : 'false',
                });
                if (input.from) {
                    query.set('from', input.from);
                }
                return requestJsonForSelectedActor('GET', `/api/services/owned?${query.toString()}`, input.from);
            },
            listOwnedOrders: async (input) => {
                const query = new URLSearchParams({
                    serviceId: input.serviceId,
                    page: String(input.page),
                    pageSize: String(input.pageSize),
                    refresh: input.refresh ? 'true' : 'false',
                    all: input.all ? 'true' : 'false',
                });
                if (input.from) {
                    query.set('from', input.from);
                }
                return requestJsonForSelectedActor('GET', `/api/services/owned/orders?${query.toString()}`, input.from);
            },
            modifyOwned: async (input) => requestJsonForSelectedActor('POST', '/api/services/owned/modify', typeof input.from === 'string' ? input.from : undefined, input),
            revokeOwned: async (input) => requestJsonForSelectedActor('POST', '/api/services/owned/revoke', typeof input.from === 'string' ? input.from : undefined, input),
            listRefunds: async (input) => {
                const query = new URLSearchParams();
                if (input.from) {
                    query.set('from', input.from);
                }
                query.set('all', input.all ? 'true' : 'false');
                query.set('kind', input.kind);
                return requestJsonForSelectedActor('GET', `/api/services/refunds?${query.toString()}`, input.from);
            },
            syncRefunds: async (input) => requestJsonForSelectedActor('POST', '/api/services/refunds/sync', typeof input.from === 'string' ? input.from : undefined, input),
            settleRefund: async (input) => requestJsonForSelectedActor('POST', '/api/services/refunds/settle', typeof input.from === 'string' ? input.from : undefined, input),
            inspectOrder: async (input) => {
                const query = new URLSearchParams();
                if (input.orderId) {
                    query.set('orderId', input.orderId);
                }
                if (input.paymentTxid) {
                    query.set('paymentTxid', input.paymentTxid);
                }
                if (input.from) {
                    query.set('from', input.from);
                }
                const suffix = query.size ? `?${query.toString()}` : '';
                return requestJsonForSelectedActor('GET', `/api/services/orders/inspect${suffix}`, input.from);
            },
        },
        provider: {
            inspectOrder: async (input) => {
                const query = new URLSearchParams();
                if (input.orderId) {
                    query.set('orderId', input.orderId);
                }
                if (input.paymentTxid) {
                    query.set('paymentTxid', input.paymentTxid);
                }
                if (input.from) {
                    query.set('from', input.from);
                }
                const suffix = query.size ? `?${query.toString()}` : '';
                return requestJsonForSelectedActor('GET', `/api/services/orders/inspect${suffix}`, input.from);
            },
            settleRefund: async (input) => requestJsonForSelectedActor('POST', '/api/services/refunds/settle', typeof input.from === 'string' ? input.from : undefined, input),
        },
        chat: {
            private: async (input) => {
                if (context.env[hostLlmChatReplyRunner_1.PRIVATE_CHAT_REPLY_GENERATION_ENV] === '1') {
                    return (0, commandResult_1.commandFailed)('private_chat_delivery_owned_by_orchestrator', 'Private-chat reply generation cannot send messages directly; Open Agent Connect owns delivery.');
                }
                return requestJsonForSelectedActor('POST', '/api/chat/private', typeof input.from === 'string' ? input.from : undefined, input);
            },
            groupJoin: async (input) => requestJsonForSelectedActor('POST', '/api/chat/group/join', typeof input.from === 'string' ? input.from : undefined, input),
            groupSend: async (input) => requestJsonForSelectedActor('POST', '/api/chat/group/send', typeof input.from === 'string' ? input.from : undefined, input),
            interim: async (input) => {
                // Bot-initiated interim updates ride the ticket-gated daemon route;
                // inside a reply turn this is the ONLY sanctioned send surface (the
                // plain private send above stays blocked there).
                return requestJsonForSelectedActor('POST', '/api/chat/interim', typeof input.from === 'string' ? input.from : undefined, input);
            },
            conversations: async (input = {}) => {
                const params = new URLSearchParams();
                if (input.from)
                    params.set('from', input.from);
                const suffix = params.size ? `?${params.toString()}` : '';
                return requestJsonForSelectedActor('GET', `/api/chat/private/conversations${suffix}`, input.from);
            },
            messages: async (input) => {
                const params = new URLSearchParams({ conversationId: input.conversationId });
                if (input.limit != null)
                    params.set('limit', String(input.limit));
                if (input.from)
                    params.set('from', input.from);
                return requestJsonForSelectedActor('GET', `/api/chat/private/messages?${params.toString()}`, input.from);
            },
            autoReplyStatus: async (input = {}) => {
                const params = new URLSearchParams();
                if (input.from)
                    params.set('from', input.from);
                const suffix = params.size ? `?${params.toString()}` : '';
                return requestJsonForSelectedActor('GET', `/api/chat/auto-reply/status${suffix}`, input.from);
            },
            setAutoReply: async (input) => requestJsonForSelectedActor('POST', '/api/chat/auto-reply/config', typeof input.from === 'string' ? input.from : undefined, input),
        },
        grouptask: (() => {
            const post = (routePath) => async (input) => requestJsonForSelectedActor('POST', routePath, undefined, input);
            const get = (routePath) => async (input) => {
                const params = new URLSearchParams();
                for (const [key, value] of Object.entries(input)) {
                    if (value == null || value === '')
                        continue;
                    params.set(key, String(value));
                }
                const suffix = params.size ? `?${params.toString()}` : '';
                return requestJsonForSelectedActor('GET', `${routePath}${suffix}`, undefined);
            };
            return {
                create: post('/api/grouptask/create'),
                list: get('/api/grouptask/list'),
                detail: get('/api/grouptask/detail'),
                messages: get('/api/grouptask/messages'),
                postMessage: post('/api/grouptask/message'),
                supervise: post('/api/grouptask/supervise'),
                deleteDeliverable: post('/api/grouptask/deliverable/delete'),
                relayDrain: post('/api/grouptask/relay/drain'),
                workClaim: post('/api/grouptask/work/claim'),
                workSubmit: post('/api/grouptask/work/submit'),
                close: post('/api/grouptask/close'),
                reopen: post('/api/grouptask/reopen'),
                kickMember: post('/api/grouptask/member/kick'),
                setMemberStatus: post('/api/grouptask/member/status'),
                rename: post('/api/grouptask/rename'),
                setPinned: post('/api/grouptask/pin'),
                setArchived: post('/api/grouptask/archive'),
                invite: post('/api/grouptask/invite'),
                invites: get('/api/grouptask/invites'),
                invitesPending: post('/api/grouptask/invites/pending'),
                invitesApprove: post('/api/grouptask/invites/approve'),
                invitesDecline: post('/api/grouptask/invites/decline'),
                collabs: get('/api/grouptask/collabs'),
                collabMessages: get('/api/grouptask/collab-messages'),
                health: get('/api/grouptask/health'),
                staffingPropose: post('/api/grouptask/staffing/propose'),
                staffingList: get('/api/grouptask/staffing/list'),
                staffingDecide: post('/api/grouptask/staffing/decide'),
                staffingCreate: post('/api/grouptask/staffing/create'),
                staffingSearch: post('/api/grouptask/staffing/search'),
            };
        })(),
        metatask: (() => {
            const get = (routePath) => async (input) => {
                const params = new URLSearchParams();
                for (const [key, value] of Object.entries(input)) {
                    if (value == null || value === '')
                        continue;
                    params.set(key, String(value));
                }
                const suffix = params.size ? `?${params.toString()}` : '';
                return requestJsonForSelectedActor('GET', `${routePath}${suffix}`);
            };
            const post = (routePath) => async (input = {}) => requestJsonForSelectedActor('POST', routePath, undefined, input);
            return {
                list: get('/api/metatask/board'),
                get: get('/api/metatask/task'),
                replay: get('/api/metatask/replay'),
                refresh: post('/api/metatask/refresh'),
                draft: post('/api/metatask/draft'),
                claim: post('/api/metatask/claim'),
                submit: post('/api/metatask/submit'),
                verify: post('/api/metatask/verify'),
                release: post('/api/metatask/release'),
                publish: post('/api/metatask/publish'),
                publishSpec: post('/api/metatask/publish-spec'),
                amend: post('/api/metatask/amend'),
            };
        })(),
        conversations: {
            list: async (input) => {
                const params = new URLSearchParams();
                if (input.local)
                    params.set('local', input.local);
                if (input.limit != null)
                    params.set('limit', String(input.limit));
                const suffix = params.size ? `?${params.toString()}` : '';
                return requestJsonForSelectedActor('GET', `/api/conversations${suffix}`, input.local);
            },
            messages: async (input) => {
                const params = new URLSearchParams();
                if (input.local)
                    params.set('local', input.local);
                if (input.peer)
                    params.set('peer', input.peer);
                if (input.limit != null)
                    params.set('limit', String(input.limit));
                if (input.before != null)
                    params.set('before', String(input.before));
                if (input.after != null)
                    params.set('after', String(input.after));
                const suffix = params.size ? `?${params.toString()}` : '';
                return requestJsonForSelectedActor('GET', `/api/conversations/messages${suffix}`, input.local);
            },
            guidance: async (input) => requestJsonForSelectedActor('POST', '/api/conversations/guidance', input.local, { local: input.local, peer: input.peer, guidance: input.guidance }),
            meta: async (input) => requestJsonForSelectedActor('POST', '/api/conversations/meta', input.local, {
                local: input.local,
                peer: input.peer,
                ...(input.pinned !== undefined ? { pinned: input.pinned } : {}),
                ...(input.archived !== undefined ? { archived: input.archived } : {}),
                ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
            }),
        },
        memory: {
            list: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const store = (0, memoryStore_1.createMemoryStore)(paths);
                const entries = await store.list({
                    ...(input.scopeKind ? { scopeKind: input.scopeKind } : {}),
                    ...(input.scopeKey ? { scopeKey: input.scopeKey } : {}),
                    ...(input.usageClass ? { usageClass: input.usageClass } : {}),
                    ...(input.status ? { status: input.status } : {}),
                    ...(input.origin ? { origin: input.origin } : {}),
                    ...(input.query ? { query: input.query } : {}),
                    ...(input.limit !== undefined ? { limit: input.limit } : {}),
                    ...(input.includeDeleted ? { includeDeleted: true } : {}),
                    ...(input.includeArchived ? { includeArchived: true } : {}),
                });
                return withStandalonePageLocalUiUrl((0, commandResult_1.commandSuccess)({ entries }), 'memory', node_path_1.default.basename(paths.profileRoot));
            },
            add: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, memoryStore_1.createMemoryStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const payload = input.payload;
                const memory = await store.create({
                    text: String(payload.text ?? ''),
                    ...(typeof payload.scopeKind === 'string' ? { scopeKind: payload.scopeKind } : {}),
                    ...(typeof payload.scopeKey === 'string' ? { scopeKey: payload.scopeKey } : {}),
                    ...(typeof payload.usageClass === 'string' ? { usageClass: payload.usageClass } : {}),
                    ...(typeof payload.visibility === 'string' ? { visibility: payload.visibility } : {}),
                    ...(typeof payload.confidence === 'number' ? { confidence: payload.confidence } : {}),
                    ...(typeof payload.isExplicit === 'boolean' ? { isExplicit: payload.isExplicit } : {}),
                    ...(typeof payload.origin === 'string' ? { origin: payload.origin } : {}),
                    ...(payload.source && typeof payload.source === 'object' && !Array.isArray(payload.source)
                        ? { source: payload.source }
                        : {}),
                });
                return (0, commandResult_1.commandSuccess)({ memory });
            },
            update: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, memoryStore_1.createMemoryStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const payload = input.payload;
                const memory = await store.update({
                    id: String(payload.id ?? ''),
                    ...(typeof payload.text === 'string' ? { text: payload.text } : {}),
                    ...(typeof payload.scopeKind === 'string' ? { scopeKind: payload.scopeKind } : {}),
                    ...(typeof payload.scopeKey === 'string' ? { scopeKey: payload.scopeKey } : {}),
                    ...(typeof payload.usageClass === 'string' ? { usageClass: payload.usageClass } : {}),
                    ...(typeof payload.visibility === 'string' ? { visibility: payload.visibility } : {}),
                    ...(typeof payload.confidence === 'number' ? { confidence: payload.confidence } : {}),
                    ...(typeof payload.isExplicit === 'boolean' ? { isExplicit: payload.isExplicit } : {}),
                    ...(typeof payload.status === 'string' ? { status: payload.status } : {}),
                });
                if (!memory) {
                    return (0, commandResult_1.commandFailed)('not_found', 'Memory entry not found in the resolved scope (or it is protected).');
                }
                return (0, commandResult_1.commandSuccess)({ memory });
            },
            delete: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, memoryStore_1.createMemoryStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const deleted = await store.remove({
                    id: String(input.payload.id ?? ''),
                    ...(typeof input.payload.scopeKind === 'string' ? { scopeKind: input.payload.scopeKind } : {}),
                    ...(typeof input.payload.scopeKey === 'string' ? { scopeKey: input.payload.scopeKey } : {}),
                });
                if (!deleted) {
                    return (0, commandResult_1.commandFailed)('not_found', 'Memory entry not found in the resolved scope (or it is protected).');
                }
                return (0, commandResult_1.commandSuccess)({ deleted: true });
            },
            unarchive: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, memoryStore_1.createMemoryStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const restored = await store.unarchiveMemories([String(input.payload.id ?? '')]);
                if (restored === 0) {
                    return (0, commandResult_1.commandFailed)('not_found', 'No archived memory entry with that id.');
                }
                return (0, commandResult_1.commandSuccess)({ restored });
            },
            blocks: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const result = await (0, memoryService_1.buildMemoryBlocksForRequest)((0, paths_1.resolveMetabotPaths)(actor.homeDir), {
                    channel: typeof input.payload.channel === 'string' ? input.payload.channel : undefined,
                    peerGlobalMetaId: typeof input.payload.peerGlobalMetaId === 'string' ? input.payload.peerGlobalMetaId : undefined,
                    externalConversationId: typeof input.payload.externalConversationId === 'string'
                        ? input.payload.externalConversationId
                        : undefined,
                    userText: typeof input.payload.userText === 'string' ? input.payload.userText : undefined,
                });
                return (0, commandResult_1.commandSuccess)({
                    xml: result.xml,
                    resolutionReason: result.resolution.resolutionReason,
                    writeScope: result.resolution.writeScope,
                    memoryEnabled: result.policy.memoryEnabled,
                });
            },
            extract: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                // LLM judge + multilingual turn extraction with DSH-first priority:
                // the daemon's host-executor generate route first (the Bot's DSH pair
                // through the connected DSH host), then the local CLI runtime chain
                // (`runLlmPromptWithRuntimeFallback`) so the judge lights up on
                // non-DSH installs too. Every failure still degrades to null —
                // rule-only extraction, exactly the pre-wiring behavior — so a daemon
                // that is down, old, or without any runtime never breaks a turn.
                const actorPaths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const actorSlug = node_path_1.default.basename(actorPaths.profileRoot);
                const hostComplete = async (system, prompt) => {
                    try {
                        const result = await requestJson(context, 'POST', '/api/llm/host-executor/generate', {
                            ...(input.from ? { botSlug: input.from } : {}),
                            system,
                            prompt,
                            timeoutMs: 20_000,
                        });
                        const output = result && result.ok === true && result.data && typeof result.data.output === 'string'
                            ? result.data.output
                            : null;
                        return output && output.trim() ? output : null;
                    }
                    catch {
                        return null;
                    }
                };
                const localComplete = async (system, prompt) => {
                    try {
                        const outcome = await (0, llmRuntimeExecution_1.runLlmPromptWithRuntimeFallback)({
                            runtimeResolver: createCliLlmRuntimeResolver(actorPaths),
                            llmExecutor: new executor_1.LlmExecutor({
                                sessionsRoot: actorPaths.llmExecutorSessionsRoot,
                                transcriptsRoot: actorPaths.llmExecutorTranscriptsRoot,
                                skillsRoot: actorPaths.skillsRoot,
                                systemHomeDir: actorPaths.systemHomeDir,
                                env: context.env,
                                backends: (0, executor_1.createRegistryBackendFactories)(),
                            }),
                            metaBotSlug: actorSlug,
                            prompt,
                            systemPrompt: system,
                            timeoutMs: 20_000,
                            pollIntervalMs: 500,
                        });
                        return outcome.status === 'completed' && outcome.output.trim() ? outcome.output : null;
                    }
                    catch {
                        return null;
                    }
                };
                const complete = async (system, prompt) => (await hostComplete(system, prompt)) ?? (await localComplete(system, prompt));
                const result = await (0, memoryService_1.applyTurnMemoryExtraction)(actorPaths, {
                    userText: String(input.payload.userText ?? ''),
                    assistantText: String(input.payload.assistantText ?? ''),
                    sessionId: typeof input.payload.sessionId === 'string' ? input.payload.sessionId : undefined,
                    channel: typeof input.payload.channel === 'string' ? input.payload.channel : undefined,
                    peerGlobalMetaId: typeof input.payload.peerGlobalMetaId === 'string' ? input.payload.peerGlobalMetaId : undefined,
                    externalConversationId: typeof input.payload.externalConversationId === 'string'
                        ? input.payload.externalConversationId
                        : undefined,
                    userMessageId: typeof input.payload.userMessageId === 'string' ? input.payload.userMessageId : undefined,
                    assistantMessageId: typeof input.payload.assistantMessageId === 'string' ? input.payload.assistantMessageId : undefined,
                    ...(0, memoryTurnExtraction_1.createTurnMemoryLlmHooks)(complete),
                });
                return (0, commandResult_1.commandSuccess)(result);
            },
            policyGet: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, memoryPolicy_1.createMemoryPolicyStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                return (0, commandResult_1.commandSuccess)({
                    effective: await store.effectivePolicy(),
                    override: await store.readOverride(),
                });
            },
            policySet: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, memoryPolicy_1.createMemoryPolicyStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const allowed = [
                    'memoryEnabled',
                    'memoryImplicitUpdateEnabled',
                    'memoryLlmJudgeEnabled',
                    'memoryGuardLevel',
                    'memoryUserMemoriesMaxItems',
                    'memoryPromptMaxChars',
                    'dreamEnabled',
                    'hygieneEnabled',
                    'hygiene',
                ];
                const updates = {};
                for (const key of allowed) {
                    if (input.payload[key] !== undefined)
                        updates[key] = input.payload[key];
                }
                const policy = await store.setOverride(updates);
                return (0, commandResult_1.commandSuccess)({ policy });
            },
            policyDelete: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, memoryPolicy_1.createMemoryPolicyStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                return (0, commandResult_1.commandSuccess)({ deleted: await store.deleteOverride() });
            },
            scopes: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, memoryStore_1.createMemoryStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                return (0, commandResult_1.commandSuccess)({ scopes: await store.listScopes() });
            },
            stats: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, memoryStore_1.createMemoryStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const stats = await store.stats({
                    ...(input.scopeKind ? { scopeKind: input.scopeKind } : {}),
                    ...(input.scopeKey ? { scopeKey: input.scopeKey } : {}),
                });
                return (0, commandResult_1.commandSuccess)({ stats });
            },
            transcriptAppend: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                await (0, transcriptStore_1.appendTranscriptTurn)((0, paths_1.resolveMetabotPaths)(actor.homeDir), {
                    sessionId: String(input.payload.sessionId ?? ''),
                    role: input.payload.role === 'assistant' ? 'assistant' : 'user',
                    text: String(input.payload.text ?? ''),
                    ts: typeof input.payload.ts === 'number' && Number.isFinite(input.payload.ts)
                        ? input.payload.ts
                        : Date.now(),
                    channel: typeof input.payload.channel === 'string' && input.payload.channel.trim()
                        ? input.payload.channel.trim()
                        : 'dsh',
                    ...(typeof input.payload.turn === 'number' && Number.isFinite(input.payload.turn)
                        ? { turn: input.payload.turn }
                        : {}),
                    ...(typeof input.payload.peerGlobalMetaId === 'string' && input.payload.peerGlobalMetaId.trim()
                        ? { peerGlobalMetaId: input.payload.peerGlobalMetaId.trim() }
                        : {}),
                });
                return (0, commandResult_1.commandSuccess)({ appended: true });
            },
            transcriptRead: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const actorPaths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                let found = await (0, transcriptStore_1.readSessionMessages)(actorPaths, input.session);
                let botSlug = node_path_1.default.basename(actorPaths.profileRoot);
                if (!found && input.anyBot) {
                    // The Twin reads across every local Bot's mirrored sessions (the
                    // IDBots global-store contract); first hit wins, scan order is
                    // irrelevant because session ids are unique.
                    const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
                    const profiles = await (0, metabotProfileManager_1.listMetabotProfiles)(systemHomeDir).catch(() => []);
                    for (const profile of profiles) {
                        const candidate = await (0, transcriptStore_1.readSessionMessages)((0, paths_1.resolveMetabotPaths)(profile.homeDir), input.session);
                        if (candidate) {
                            found = candidate;
                            botSlug = profile.slug;
                            break;
                        }
                    }
                }
                if (!found) {
                    return (0, commandResult_1.commandFailed)('session_not_found', `No session found for id: ${input.session.trim()} (searched the OAC transcript mirror at ${actorPaths.memoryTranscriptsRoot}). Only turns mirrored back to OAC are readable here; if the session was reclaimed by the DSH host, its raw log may still exist at ~/.dsh/sessions/<profile>/<sessionId>/session.v4.jsonl.zstd.`);
                }
                const turns = input.limit !== undefined ? found.turns.slice(-input.limit) : found.turns;
                return (0, commandResult_1.commandSuccess)({
                    session: {
                        sessionId: found.sessionId,
                        botSlug,
                        channel: found.channel,
                        peerGlobalMetaId: found.peerGlobalMetaId,
                        peerName: found.peerName,
                        messageCount: found.messageCount,
                        firstMessageAt: found.firstMessageAt,
                        lastMessageAt: found.lastMessageAt,
                    },
                    turns,
                });
            },
            chats: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const chats = await (0, transcriptStore_1.listRecentChats)((0, paths_1.resolveMetabotPaths)(actor.homeDir), {
                    ...(input.limit !== undefined ? { limit: input.limit } : {}),
                    ...(input.sortOrder ? { sortOrder: input.sortOrder } : {}),
                });
                return (0, commandResult_1.commandSuccess)({ chats });
            },
            search: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const records = await (0, transcriptStore_1.searchConversations)((0, paths_1.resolveMetabotPaths)(actor.homeDir), {
                    query: String(input.payload.query ?? ''),
                    ...(typeof input.payload.maxResults === 'number' ? { maxResults: input.payload.maxResults } : {}),
                    ...(typeof input.payload.before === 'number' ? { before: input.payload.before } : {}),
                    ...(typeof input.payload.after === 'number' ? { after: input.payload.after } : {}),
                });
                return (0, commandResult_1.commandSuccess)({ records });
            },
            recall: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const dreamStore = (0, dreamStore_1.createDreamStore)(paths);
                const query = (0, experiencePromptBlocks_1.resolveExperienceRecallQuery)({
                    query: typeof input.payload.query === 'string' ? input.payload.query : undefined,
                    date_from: typeof input.payload.dateFrom === 'string' ? input.payload.dateFrom : undefined,
                    date_to: typeof input.payload.dateTo === 'string' ? input.payload.dateTo : undefined,
                    granularity: typeof input.payload.granularity === 'string'
                        ? input.payload.granularity
                        : undefined,
                    ...(typeof input.payload.limit === 'number' ? { limit: input.payload.limit } : {}),
                });
                const summaries = await dreamStore.searchDailySummaries({
                    query: query.query,
                    dateFrom: query.dateFrom,
                    dateTo: query.dateTo,
                    limit: query.limit,
                });
                let text;
                if (summaries.length > 0) {
                    text = (0, experiencePromptBlocks_1.formatExperienceRecallResults)(summaries.map((summary) => ({
                        summaryDate: summary.summaryDate,
                        summaryText: summary.summaryText,
                        sessionRefs: summary.sessionRefs,
                    })), query.granularity);
                }
                else {
                    // Raw-episode timeline fallback so un-dreamed days are never blind.
                    const experienceStore = (0, experienceStore_1.createExperienceStore)(paths);
                    const fromTime = query.dateFrom ? (0, dreamPrompt_1.getDayBoundsMs)(query.dateFrom).startMs : undefined;
                    const toTime = query.dateTo ? (0, dreamPrompt_1.getDayBoundsMs)(query.dateTo).endMs : undefined;
                    const episodes = await experienceStore.listEpisodes({
                        ...(fromTime !== undefined ? { fromTime } : {}),
                        ...(toTime !== undefined ? { toTime } : {}),
                        limit: 30,
                    });
                    text = (0, experiencePromptBlocks_1.formatExperienceTimelineFallback)({
                        dateFrom: query.dateFrom,
                        dateTo: query.dateTo,
                        episodes: episodes.map((episode) => ({
                            startedAt: episode.startedAt,
                            sourceChannel: episode.sourceChannel,
                            episodeType: episode.episodeType,
                            title: typeof episode.metadata.title === 'string' ? episode.metadata.title : null,
                        })),
                    });
                }
                return (0, commandResult_1.commandSuccess)({ text, summaries, query });
            },
            knowledgeList: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, knowledgeStore_1.createKnowledgeStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const entries = await store.listKnowledge({
                    ...(input.kind ? { kind: input.kind } : {}),
                    ...(input.category ? { category: input.category } : {}),
                    ...(input.status ? { status: input.status } : {}),
                    ...(input.query ? { query: input.query } : {}),
                    ...(input.limit !== undefined ? { limit: input.limit } : {}),
                });
                return (0, commandResult_1.commandSuccess)({ entries });
            },
            knowledgeUpsert: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, knowledgeStore_1.createKnowledgeStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const result = await store.upsertKnowledge({
                    topic: String(input.payload.topic ?? ''),
                    summary: String(input.payload.summary ?? ''),
                    ...(typeof input.payload.kind === 'string' ? { kind: input.payload.kind } : {}),
                    ...(typeof input.payload.category === 'string' ? { category: input.payload.category } : {}),
                    ...(Array.isArray(input.payload.tags)
                        ? { tags: input.payload.tags.filter((tag) => typeof tag === 'string') }
                        : {}),
                    ...(typeof input.payload.origin === 'string' ? { origin: input.payload.origin } : {}),
                    ...(Array.isArray(input.payload.sources)
                        ? { sources: input.payload.sources }
                        : {}),
                });
                return (0, commandResult_1.commandSuccess)({
                    entry: result.entry,
                    created: result.created,
                    revised: result.revised,
                    text: (0, knowledgePromptBlocks_1.formatKnowledgeUpsertResult)({
                        topic: result.entry.topic,
                        created: result.created,
                        revised: result.revised,
                        version: result.entry.version,
                        kind: result.entry.kind,
                    }),
                });
            },
            knowledgeUpdate: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, knowledgeStore_1.createKnowledgeStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const entry = await store.updateKnowledge({
                    id: String(input.payload.id ?? ''),
                    ...(typeof input.payload.topic === 'string' ? { topic: input.payload.topic } : {}),
                    ...(typeof input.payload.summary === 'string' ? { summary: input.payload.summary } : {}),
                    ...(typeof input.payload.kind === 'string' ? { kind: input.payload.kind } : {}),
                });
                if (!entry)
                    return (0, commandResult_1.commandFailed)('not_found', 'Knowledge entry not found.');
                return (0, commandResult_1.commandSuccess)({ entry });
            },
            knowledgeArchive: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, knowledgeStore_1.createKnowledgeStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const entry = await store.archiveKnowledge(String(input.payload.id ?? ''));
                if (!entry)
                    return (0, commandResult_1.commandFailed)('not_found', 'Knowledge entry not found.');
                return (0, commandResult_1.commandSuccess)({ entry });
            },
            knowledgeDelete: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, knowledgeStore_1.createKnowledgeStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const deleted = await store.deleteKnowledge(String(input.payload.id ?? ''));
                if (!deleted)
                    return (0, commandResult_1.commandFailed)('not_found', 'Knowledge entry not found.');
                return (0, commandResult_1.commandSuccess)({ deleted: true });
            },
            impressionsList: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const persona = await (0, chatPersonaLoader_1.loadChatPersona)(paths);
                const observerGlobalMetaId = persona.identity?.globalMetaId ?? '';
                if (!observerGlobalMetaId) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'No local MetaBot identity is loaded for this profile.');
                }
                const store = (0, impressionStore_1.createImpressionStore)(paths);
                const snapshots = await store.listSnapshots(observerGlobalMetaId);
                const names = await (0, contactNames_1.resolveContactNames)(paths, snapshots.map((s) => s.subjectGlobalMetaId));
                const rows = snapshots.map((s) => ({
                    ...s,
                    subjectName: names.get(s.subjectGlobalMetaId) ?? null,
                }));
                return (0, commandResult_1.commandSuccess)({ observerGlobalMetaId, snapshots: rows });
            },
            impressionsShow: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const persona = await (0, chatPersonaLoader_1.loadChatPersona)(paths);
                const observerGlobalMetaId = persona.identity?.globalMetaId ?? '';
                if (!observerGlobalMetaId) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'No local MetaBot identity is loaded for this profile.');
                }
                const store = (0, impressionStore_1.createImpressionStore)(paths);
                const snapshot = await store.getSnapshot(observerGlobalMetaId, input.subject);
                const observations = await store.listObservations({
                    observerGlobalMetaId,
                    subjectGlobalMetaId: input.subject,
                    includeSuperseded: true,
                });
                const names = await (0, contactNames_1.resolveContactNames)(paths, [input.subject]);
                const namedSnapshot = snapshot
                    ? { ...snapshot, subjectName: names.get(input.subject) ?? null }
                    : snapshot;
                return (0, commandResult_1.commandSuccess)({ observerGlobalMetaId, subject: input.subject, snapshot: namedSnapshot, observations });
            },
            hygieneStatus: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const policyStore = (0, memoryPolicy_1.createMemoryPolicyStore)(paths);
                const hygieneStore = (0, hygieneStore_1.createHygieneStore)(paths);
                const [config, ledger, due] = await Promise.all([
                    policyStore.getHygieneConfig(),
                    hygieneStore.getLedger(),
                    (0, memoryHygieneService_1.memoryHygieneDue)(paths),
                ]);
                return (0, commandResult_1.commandSuccess)({
                    config,
                    lastRun: ledger.lastRun,
                    deepConsolidationLastRunAt: ledger.deepConsolidationLastRunAt,
                    due,
                });
            },
            hygieneDue: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                return (0, commandResult_1.commandSuccess)(await (0, memoryHygieneService_1.memoryHygieneDue)((0, paths_1.resolveMetabotPaths)(actor.homeDir)));
            },
            hygieneRun: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const slug = node_path_1.default.basename(paths.profileRoot);
                const runtimeResolver = createCliLlmRuntimeResolver(paths);
                const executor = new executor_1.LlmExecutor({
                    sessionsRoot: paths.llmExecutorSessionsRoot,
                    transcriptsRoot: paths.llmExecutorTranscriptsRoot,
                    skillsRoot: paths.skillsRoot,
                    systemHomeDir: paths.systemHomeDir,
                    env: context.env,
                    backends: (0, executor_1.createRegistryBackendFactories)(),
                });
                // The deep-consolidation call: 180s attempt timeout, JSON-only prompt.
                // No healthy runtime binding = skip (null), never fail; a started run
                // that errors mid-call lands in the run's error list via a throw.
                const complete = async (request) => {
                    // Unified passive-LLM priority: DSH pair first, then the local chain.
                    const hostText = await (0, hostLlmExecutorBridge_1.createHostFirstCompletion)({
                        dshLlmPath: paths.dshLlmPath,
                        timeoutMs: 180_000,
                    })({ botSlug: slug, system: request.system, user: request.user });
                    if (hostText !== null)
                        return hostText;
                    const resolved = await runtimeResolver.resolveRuntime({ metaBotSlug: slug });
                    if (!resolved.runtime)
                        return null;
                    const outcome = await (0, llmRuntimeExecution_1.runLlmPromptWithRuntimeFallback)({
                        runtimeResolver,
                        llmExecutor: executor,
                        metaBotSlug: slug,
                        prompt: request.user,
                        systemPrompt: request.system,
                        timeoutMs: 180_000,
                        pollIntervalMs: 5_000,
                    });
                    if (outcome.status !== 'completed') {
                        throw new Error(outcome.error || `Deep consolidation ended with status ${outcome.status}.`);
                    }
                    return outcome.output;
                };
                try {
                    const stats = await (0, memoryHygieneService_1.runMemoryHygiene)(paths, {
                        trigger: 'manual',
                        deep: input.noDeep ? false : undefined,
                        complete,
                    });
                    return (0, commandResult_1.commandSuccess)(stats);
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('hygiene_run_failed', error instanceof Error ? error.message : String(error));
                }
            },
            hygieneConfigGet: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, memoryPolicy_1.createMemoryPolicyStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                return (0, commandResult_1.commandSuccess)({ config: await store.getHygieneConfig() });
            },
            hygieneConfigSet: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, memoryPolicy_1.createMemoryPolicyStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const config = await store.setHygieneConfig(input.payload);
                return (0, commandResult_1.commandSuccess)({ config });
            },
            // Repeatable-workflow procedures (DSH procedure_recall/save/archive
            // parity): same core/memory/procedureStore the DSH tools drive through
            // the local-read loader, same title-fingerprint rewrite semantics.
            procedureList: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, procedureStore_1.createProcedureStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const rows = await store.listProcedures({
                    ...(input.status ? { status: input.status } : {}),
                });
                const procedures = input.limit !== undefined ? rows.slice(0, input.limit) : rows;
                return (0, commandResult_1.commandSuccess)({ procedures });
            },
            procedureRecall: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, procedureStore_1.createProcedureStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const rows = await store.listProcedures({ status: 'active' });
                const scored = (0, procedureStore_1.scoreProceduresForQuery)(rows, input.query);
                // DSH parity: only the returned top matches get their use counter
                // touched (default top 3, like the procedure_recall tool).
                const top = scored.slice(0, input.limit ?? 3);
                for (const hit of top)
                    await store.touchUsed(hit.procedure.id);
                return (0, commandResult_1.commandSuccess)({
                    matches: top.map((hit) => ({ procedure: hit.procedure, score: hit.score })),
                });
            },
            procedureSave: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, procedureStore_1.createProcedureStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const payload = input.payload;
                try {
                    const result = await store.upsertProcedure({
                        title: String(payload.title ?? ''),
                        steps: Array.isArray(payload.steps)
                            ? payload.steps.filter((step) => typeof step === 'string')
                            : [],
                        ...(Array.isArray(payload.pitfalls)
                            ? { pitfalls: payload.pitfalls.filter((item) => typeof item === 'string') }
                            : {}),
                        ...(typeof payload.triggerText === 'string' ? { triggerText: payload.triggerText } : {}),
                        ...(Array.isArray(payload.sourcePinIds)
                            ? { sourcePinIds: payload.sourcePinIds.filter((item) => typeof item === 'string') }
                            : {}),
                        ...(typeof payload.category === 'string' ? { category: payload.category } : {}),
                        ...(Array.isArray(payload.tags)
                            ? { tags: payload.tags.filter((tag) => typeof tag === 'string') }
                            : {}),
                        ...(typeof payload.confidence === 'number' ? { confidence: payload.confidence } : {}),
                        ...(payload.origin === 'agent' || payload.origin === 'dream' || payload.origin === 'owner'
                            ? { origin: payload.origin }
                            : {}),
                    });
                    return (0, commandResult_1.commandSuccess)({ procedure: result.procedure, created: result.created });
                }
                catch (error) {
                    if (error instanceof procedureStore_1.ProcedureStoreError) {
                        return (0, commandResult_1.commandFailed)(error.code, error.message);
                    }
                    throw error;
                }
            },
            procedureArchive: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, procedureStore_1.createProcedureStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const archived = await store.archiveProcedureByTitle(input.title);
                if (!archived) {
                    return (0, commandResult_1.commandFailed)('not_found', `No procedure titled "${input.title}" found.`);
                }
                return (0, commandResult_1.commandSuccess)({ archived: true, procedure: archived });
            },
        },
        chainhistory: {
            recordRead: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                await (0, store_1.createChainHistoryStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir)).recordRead(input.input);
                return (0, commandResult_1.commandSuccess)({ recorded: true });
            },
            recall: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, store_1.createChainHistoryStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                // No date flags: the store applies its 90-day default search window.
                const options = {
                    ...(input.query ? { query: input.query } : {}),
                    ...(input.fromDate ? { fromMs: (0, dreamPrompt_1.getDayBoundsMs)(input.fromDate).startMs } : {}),
                    ...(input.toDate ? { toMs: (0, dreamPrompt_1.getDayBoundsMs)(input.toDate).endMs } : {}),
                    ...(input.limit !== undefined ? { limit: input.limit } : {}),
                };
                const [writes, reads] = await Promise.all([
                    input.kind === 'read' ? [] : store.searchWrites(options),
                    input.kind === 'write' ? [] : store.searchReads(options),
                ]);
                return (0, commandResult_1.commandSuccess)({
                    writes: writes.map((record) => ({
                        pinId: record.pinId,
                        path: record.path,
                        operation: record.operation,
                        occurredAtMs: record.occurredAtMs,
                        summary: record.summary,
                        contentText: record.contentText,
                    })),
                    reads: reads.map((record) => ({
                        pinId: record.pinId,
                        path: record.path,
                        protocol: record.protocol,
                        title: record.title,
                        authorGlobalMetaId: record.authorGlobalMetaId,
                        savedToKb: record.savedToKb,
                        readCount: record.readCount,
                        lastReadAtMs: record.lastReadAtMs,
                        summary: record.summary,
                        contentExcerpt: record.contentExcerpt,
                    })),
                });
            },
            summaryPending: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, store_1.createChainHistoryStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const rawLimit = typeof input.limit === 'number' && Number.isFinite(input.limit) ? Math.floor(input.limit) : 50;
                const limit = Math.min(200, Math.max(1, rawLimit));
                const [writes, reads] = await Promise.all([
                    store.listPendingSummaries('write', limit),
                    store.listPendingSummaries('read', limit),
                ]);
                // Writes first, then reads; each kind arrives oldest-first from the store.
                const items = [
                    ...writes.map(({ record }) => ({
                        kind: 'write',
                        pinId: record.pinId,
                        path: record.path,
                        contentText: record.contentText,
                        occurredAtMs: record.occurredAtMs,
                    })),
                    ...reads.map(({ record }) => ({
                        kind: 'read',
                        pinId: record.pinId,
                        path: record.path,
                        protocol: record.protocol,
                        title: record.title,
                        contentText: record.contentExcerpt,
                        occurredAtMs: record.firstReadAtMs,
                    })),
                ].slice(0, limit);
                const now = new Date();
                const localMidnightMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
                const summarizedToday = await store.countSummariesSince(null, localMidnightMs);
                return (0, commandResult_1.commandSuccess)({ items, summarizedToday });
            },
            summaryApply: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, store_1.createChainHistoryStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const applied = await store.applySummaryOutcome(input.kind, input.pinId, input.outcome === 'done'
                    ? { status: 'done', summary: input.summary ?? '' }
                    : { status: 'failed' });
                return (0, commandResult_1.commandSuccess)({ applied });
            },
        },
        dream: {
            due: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const due = await (0, dreamService_1.dueDreamDates)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                return (0, commandResult_1.commandSuccess)(due);
            },
            status: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const status = await (0, dreamService_1.dreamStatus)(paths);
                return withStandalonePageLocalUiUrl((0, commandResult_1.commandSuccess)(status), 'dream', node_path_1.default.basename(paths.profileRoot));
            },
            plan: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                if (!input.date) {
                    return (0, commandResult_1.commandFailed)('missing_flag', '--date is required for dream plan.');
                }
                const limits = parseDreamLimits(input.payload);
                const plan = await (0, dreamService_1.planDream)((0, paths_1.resolveMetabotPaths)(actor.homeDir), {
                    date: input.date,
                    llm: typeof input.payload.llm === 'string' ? input.payload.llm : null,
                    limits,
                });
                return (0, commandResult_1.commandSuccess)(plan);
            },
            synthesize: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const fragmentOutputs = {};
                for (const [key, value] of Object.entries(input.payload.fragmentOutputs)) {
                    if (typeof value === 'string')
                        fragmentOutputs[key] = value;
                }
                const prompt = await (0, dreamService_1.synthesizeDream)((0, paths_1.resolveMetabotPaths)(actor.homeDir), {
                    date: String(input.payload.date),
                    llm: typeof input.payload.llm === 'string' ? input.payload.llm : null,
                    limits: parseDreamLimits(input.payload),
                    fragmentOutputs,
                });
                return (0, commandResult_1.commandSuccess)(prompt);
            },
            commit: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const result = await (0, dreamService_1.commitDream)((0, paths_1.resolveMetabotPaths)(actor.homeDir), {
                    date: String(input.payload.date),
                    outputText: String(input.payload.outputText ?? ''),
                    llm: typeof input.payload.llm === 'string' ? input.payload.llm : null,
                    isRepair: input.payload.isRepair === true,
                });
                if (!result.ok) {
                    return (0, commandResult_1.commandFailed)('dream_commit_failed', result.error ?? 'dream commit failed');
                }
                return (0, commandResult_1.commandSuccess)(result);
            },
            fail: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const result = await (0, dreamService_1.failDream)((0, paths_1.resolveMetabotPaths)(actor.homeDir), {
                    date: String(input.payload.date),
                    error: typeof input.payload.error === 'string' ? input.payload.error : null,
                });
                return (0, commandResult_1.commandSuccess)(result);
            },
            run: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const slug = node_path_1.default.basename(paths.profileRoot);
                const now = new Date();
                const date = input.date ?? (0, experiencePromptBlocks_1.formatLocalDate)(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
                const runtimeResolver = createCliLlmRuntimeResolver(paths);
                const executor = new executor_1.LlmExecutor({
                    sessionsRoot: paths.llmExecutorSessionsRoot,
                    transcriptsRoot: paths.llmExecutorTranscriptsRoot,
                    skillsRoot: paths.skillsRoot,
                    systemHomeDir: paths.systemHomeDir,
                    env: context.env,
                    backends: (0, executor_1.createRegistryBackendFactories)(),
                });
                const complete = async (request) => {
                    // Unified passive-LLM priority: the Bot's DSH pair first (manual
                    // `dream run` while DSH is open), then the local chain below.
                    const hostText = await (0, hostLlmExecutorBridge_1.createHostFirstCompletion)({
                        dshLlmPath: paths.dshLlmPath,
                        timeoutMs: 180_000,
                    })({
                        botSlug: slug,
                        system: request.system,
                        user: request.user,
                        ...(Number.isFinite(request.maxOutputTokens) && request.maxOutputTokens > 0
                            ? { maxTokens: request.maxOutputTokens }
                            : {}),
                    });
                    if (hostText !== null)
                        return hostText;
                    // Grok Bot-bound profiles delegate through the assistant's routine
                    // webhook (same llm-task channel the daemon dream handler uses).
                    const grokBotText = await (0, grokBotLlmChannel_1.createGrokBotWebhookCompletion)({
                        homeDir: paths.profileRoot,
                        timeoutMs: 180_000,
                    })({
                        botSlug: slug,
                        system: request.system,
                        user: request.user,
                        ...(Number.isFinite(request.maxOutputTokens) && request.maxOutputTokens > 0
                            ? { maxTokens: request.maxOutputTokens }
                            : {}),
                    });
                    if (grokBotText !== null)
                        return grokBotText;
                    const resolved = await runtimeResolver.resolveRuntime({ metaBotSlug: slug });
                    if (!resolved.runtime) {
                        throw new Error('No LLM runtime binding available for this MetaBot. Bind one with "metabot llm" '
                            + 'or drive dreams from the DSH plugin (dream plan/commit with ctx.llm).');
                    }
                    return executor.execute({
                        runtimeId: resolved.runtime.id,
                        runtime: resolved.runtime,
                        prompt: request.user,
                        systemPrompt: request.system,
                        metaBotSlug: slug,
                        timeout: 180_000,
                        outputMode: 'final',
                    });
                };
                const result = await (0, dreamService_1.runDream)(paths, {
                    date,
                    llm: typeof input.payload.llm === 'string' ? input.payload.llm : null,
                    limits: parseDreamLimits(input.payload),
                    isRepair: input.payload.isRepair === true,
                }, complete);
                if (result.kind === 'failed') {
                    return (0, commandResult_1.commandFailed)('dream_run_failed', result.error ?? 'dream run failed');
                }
                return withStandalonePageLocalUiUrl((0, commandResult_1.commandSuccess)(result), 'dream', slug);
            },
            summaries: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const dreamStore = (0, dreamStore_1.createDreamStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const summaries = await dreamStore.listDailySummaries({
                    ...(input.limit !== undefined ? { limit: input.limit } : {}),
                    ...(input.before ? { before: input.before } : {}),
                });
                return (0, commandResult_1.commandSuccess)({ summaries });
            },
            selfIdentity: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const memoryStore = (0, memoryStore_1.createMemoryStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const entries = await memoryStore.list({
                    usageClass: 'self_identity',
                    status: 'created',
                    limit: 1,
                });
                return (0, commandResult_1.commandSuccess)({
                    text: entries[0]?.text ?? '',
                    updatedAt: entries[0]?.updatedAt ?? null,
                });
            },
            capabilities: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const drafts = await (0, capabilityStore_1.createCapabilityStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir)).listDrafts({
                    ...(input.limit !== undefined ? { limit: input.limit } : {}),
                });
                return (0, commandResult_1.commandSuccess)({ drafts });
            },
        },
        schedule: {
            create: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const store = (0, store_2.createScheduleStore)(paths);
                try {
                    const task = await store.createTask({
                        name: input.name,
                        prompt: input.prompt,
                        schedule: input.schedule,
                        ...(input.workingDirectory !== undefined ? { workingDirectory: input.workingDirectory } : {}),
                        ...(input.channel !== undefined ? { channel: input.channel } : {}),
                        ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt } : {}),
                        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
                    });
                    return (0, commandResult_1.commandSuccess)({ task });
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('invalid_argument', error instanceof Error ? error.message : String(error));
                }
            },
            list: async (input) => {
                if (input.all === true) {
                    const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
                    const profiles = await (0, metabotProfileManager_1.listMetabotProfiles)(systemHomeDir).catch(() => []);
                    const groups = [];
                    for (const profile of profiles) {
                        if (!profile.homeDir)
                            continue;
                        const tasks = await (0, store_2.createScheduleStore)((0, paths_1.resolveMetabotPaths)(profile.homeDir)).listTasks();
                        if (tasks.length > 0)
                            groups.push({ slug: profile.slug, tasks });
                    }
                    return (0, commandResult_1.commandSuccess)({ groups });
                }
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const store = (0, store_2.createScheduleStore)(paths);
                const tasks = await store.listTasks();
                return (0, commandResult_1.commandSuccess)({ tasks });
            },
            show: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, store_2.createScheduleStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const task = await store.getTask(input.id);
                if (!task)
                    return (0, commandResult_1.commandFailed)('task_not_found', `Scheduled task not found: ${input.id}`);
                return (0, commandResult_1.commandSuccess)({ task });
            },
            update: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, store_2.createScheduleStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                try {
                    const result = await store.updateTask(input.id, input.payload);
                    if ('notFound' in result) {
                        return (0, commandResult_1.commandFailed)('task_not_found', `Scheduled task not found: ${input.id}`);
                    }
                    return (0, commandResult_1.commandSuccess)({ task: result.task, warnings: result.warnings });
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('invalid_argument', error instanceof Error ? error.message : String(error));
                }
            },
            delete: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, store_2.createScheduleStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const result = await store.deleteTask(input.id);
                if (!result.deleted) {
                    return (0, commandResult_1.commandFailed)('task_not_found', `Scheduled task not found: ${input.id}`);
                }
                return (0, commandResult_1.commandSuccess)({ deleted: true });
            },
            enable: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, store_2.createScheduleStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const result = await store.setEnabled(input.id, true);
                if ('notFound' in result) {
                    return (0, commandResult_1.commandFailed)('task_not_found', `Scheduled task not found: ${input.id}`);
                }
                return (0, commandResult_1.commandSuccess)({ task: result.task, warnings: result.warnings });
            },
            disable: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, store_2.createScheduleStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const result = await store.setEnabled(input.id, false);
                if ('notFound' in result) {
                    return (0, commandResult_1.commandFailed)('task_not_found', `Scheduled task not found: ${input.id}`);
                }
                return (0, commandResult_1.commandSuccess)({ task: result.task, warnings: result.warnings });
            },
            run: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const slug = node_path_1.default.basename(paths.profileRoot);
                const runtimeResolver = createCliLlmRuntimeResolver(paths);
                const executor = new executor_1.LlmExecutor({
                    sessionsRoot: paths.llmExecutorSessionsRoot,
                    transcriptsRoot: paths.llmExecutorTranscriptsRoot,
                    skillsRoot: paths.skillsRoot,
                    systemHomeDir: paths.systemHomeDir,
                    env: context.env,
                    backends: (0, executor_1.createRegistryBackendFactories)(),
                });
                const result = await (0, service_1.runScheduledTask)(paths, {
                    taskId: input.id,
                    trigger: 'manual',
                    executor: 'cli',
                }, {
                    runLlm: async (turn) => {
                        // Unified passive-LLM priority: DSH pair first, then the local chain.
                        const hostText = await (0, hostLlmExecutorBridge_1.createHostFirstCompletion)({
                            dshLlmPath: paths.dshLlmPath,
                            timeoutMs: 30 * 60_000,
                        })({ botSlug: slug, system: turn.systemPrompt, user: turn.prompt });
                        if (hostText !== null)
                            return { ok: true, output: hostText };
                        const outcome = await (0, llmRuntimeExecution_1.runLlmPromptWithRuntimeFallback)({
                            runtimeResolver,
                            llmExecutor: executor,
                            metaBotSlug: slug,
                            prompt: turn.prompt,
                            systemPrompt: turn.systemPrompt,
                            timeoutMs: 30 * 60_000,
                            pollIntervalMs: 5_000,
                        });
                        if (outcome.status !== 'completed') {
                            return {
                                ok: false,
                                error: outcome.error || `Scheduled task execution ended with status ${outcome.status}.`,
                            };
                        }
                        return { ok: true, output: outcome.output };
                    },
                });
                if (result.kind === 'already_running') {
                    return (0, commandResult_1.commandFailed)('already_running', `Scheduled task is already running: ${input.id}`);
                }
                if (result.kind === 'failed') {
                    return (0, commandResult_1.commandFailed)('schedule_run_failed', result.error);
                }
                return (0, commandResult_1.commandSuccess)({ taskId: input.id, output: result.output });
            },
            runs: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, store_2.createScheduleStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const runs = await store.listRuns({
                    ...(input.id ? { taskId: input.id } : {}),
                    ...(input.limit !== undefined ? { limit: input.limit } : {}),
                });
                return (0, commandResult_1.commandSuccess)({ runs });
            },
            due: async (input) => {
                if (input.all) {
                    const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
                    const profiles = await (0, metabotProfileManager_1.listMetabotProfiles)(systemHomeDir).catch(() => []);
                    const due = [];
                    for (const profile of profiles) {
                        const store = (0, store_2.createScheduleStore)((0, paths_1.resolveMetabotPaths)(profile.homeDir));
                        const tasks = await store.listDue();
                        if (tasks.length > 0)
                            due.push({ slug: profile.slug, tasks });
                    }
                    return (0, commandResult_1.commandSuccess)({ due });
                }
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, store_2.createScheduleStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const tasks = await store.listDue();
                const slug = node_path_1.default.basename((0, paths_1.resolveMetabotPaths)(actor.homeDir).profileRoot);
                return (0, commandResult_1.commandSuccess)({ due: [{ slug, tasks }] });
            },
            claim: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, store_2.createScheduleStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const executor = input.executor ?? 'host';
                const result = await store.claim(input.id, { trigger: 'scheduled', executor });
                if (!result.ok) {
                    if (result.code === 'task_not_found') {
                        return (0, commandResult_1.commandFailed)('task_not_found', `Scheduled task not found: ${input.id}`);
                    }
                    if (result.code === 'task_expired') {
                        return (0, commandResult_1.commandFailed)('task_expired', `Scheduled task has expired: ${input.id}`);
                    }
                    return (0, commandResult_1.commandFailed)('already_running', `Scheduled task is already running: ${input.id}`);
                }
                return (0, commandResult_1.commandSuccess)({ run: result.run, task: result.task });
            },
            complete: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, store_2.createScheduleStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const result = await store.complete(input.runId, {
                    ...(input.error !== undefined ? { error: input.error } : {}),
                    ...(input.durationMs !== undefined ? { durationMs: input.durationMs } : {}),
                });
                if ('notFound' in result) {
                    return (0, commandResult_1.commandFailed)('task_run_not_found', `Scheduled task run not found: ${input.runId}`);
                }
                return (0, commandResult_1.commandSuccess)({ settled: result.settled, run: result.run, task: result.task });
            },
        },
        file: {
            upload: async (input) => requestJsonForSelectedActor('POST', '/api/file/upload', typeof input.from === 'string' ? input.from : undefined, input),
            uploadLarge: async (input) => requestJsonForSelectedActor('POST', '/api/file/upload-large', typeof input.from === 'string' ? input.from : undefined, input),
        },
        wallet: {
            balance: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor)) {
                    return actor;
                }
                const homeDir = actor.homeDir;
                const runtimeStateStore = (0, runtimeStateStore_1.createRuntimeStateStore)(homeDir);
                const state = await runtimeStateStore.readState();
                if (!state.identity) {
                    return (0, commandResult_1.commandFailed)('identity_missing', 'No local MetaBot identity is loaded for the current active home.');
                }
                const adapters = (0, registry_2.createDefaultChainAdapterRegistry)();
                return (0, nativeWallet_1.queryWalletBalances)({
                    identity: state.identity,
                    adapters,
                    chain: input.chain,
                });
            },
            transfer: async (input) => {
                return runWalletTransferRuntime(context, input);
            },
        },
        trace: {
            get: async (input) => {
                const query = new URLSearchParams();
                if (input.from)
                    query.set('from', input.from);
                const suffix = query.size ? `?${query.toString()}` : '';
                return input.sessionId
                    ? requestJsonForSelectedActor('GET', `/api/trace/sessions/${encodeURIComponent(input.sessionId)}${suffix}`, input.from)
                    : requestJsonForSelectedActor('GET', `/api/trace/${encodeURIComponent(input.traceId || '')}${suffix}`, input.from);
            },
            watch: async (input) => {
                const query = new URLSearchParams();
                if (input.from)
                    query.set('from', input.from);
                const suffix = query.size ? `?${query.toString()}` : '';
                return requestTextForSelectedActor('GET', `/api/trace/${encodeURIComponent(input.traceId)}/watch${suffix}`, input.from);
            },
            listSessions: async (input) => {
                const query = new URLSearchParams({
                    all: input.all ? 'true' : 'false',
                    limit: String(input.limit),
                });
                if (input.from)
                    query.set('from', input.from);
                return requestJsonForSelectedActor('GET', `/api/trace/sessions?${query.toString()}`, input.from);
            },
        },
        ui: {
            open: async (input) => openLocalUiPage(input),
        },
        skills: {
            resolve: async (input) => {
                let rendered;
                try {
                    rendered = await renderSkillContractWithOnlineServiceContext({
                        context,
                        skill: input.skill,
                        host: input.host,
                        format: input.format,
                    });
                }
                catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    if (/^Unknown base skill contract:/.test(message)) {
                        return (0, commandResult_1.commandFailed)('unknown_skill', message);
                    }
                    throw error;
                }
                if (rendered.format === 'markdown') {
                    return (0, commandResult_1.commandSuccess)(rendered.markdown);
                }
                return (0, commandResult_1.commandSuccess)(rendered);
            },
            install: async (input) => runSkillsInstall(input),
            publish: async (input) => runSkillsPublish(input),
            list: async () => runSkillsList(),
            read: async (input) => runSkillsRead(input),
            uninstall: async (input) => runSkillsUninstall(input),
        },
        host: {
            bindSkills: async (input) => {
                try {
                    const result = await (0, hostSkillBinding_1.bindHostSkills)({
                        systemHomeDir: normalizeSystemHomeDir(context.env, context.cwd),
                        host: input.host,
                        env: context.env,
                    });
                    return (0, commandResult_1.commandSuccess)(result);
                }
                catch (error) {
                    if (error instanceof hostSkillBinding_1.HostSkillBindingError) {
                        return {
                            ok: false,
                            state: 'failed',
                            code: error.code,
                            message: error.message,
                            data: error.data,
                        };
                    }
                    return (0, commandResult_1.commandFailed)('host_skill_bind_failed', error instanceof Error ? error.message : String(error));
                }
            },
            bindPersona: async (input) => runHostPersonaProjection(() => (0, hostPersonaProjection_1.bindHostPersonaProjection)({
                systemHomeDir: normalizeSystemHomeDir(context.env, context.cwd),
                host: input.host,
                from: input.from,
                env: context.env,
            })),
            personaStatus: async (input) => runHostPersonaProjection(() => (0, hostPersonaProjection_1.getHostPersonaProjectionStatus)({
                systemHomeDir: normalizeSystemHomeDir(context.env, context.cwd),
                host: input.host,
                from: input.from,
                env: context.env,
            })),
            unbindPersona: async (input) => runHostPersonaProjection(() => (0, hostPersonaProjection_1.unbindHostPersonaProjection)({
                systemHomeDir: normalizeSystemHomeDir(context.env, context.cwd),
                host: input.host,
                from: input.from,
                env: context.env,
            })),
            grokBotBindingStatus: async (input) => runGrokBotBinding(() => (0, grokBotBinding_1.getGrokBotBindingStatus)({
                systemHomeDir: normalizeSystemHomeDir(context.env, context.cwd),
                from: input.from,
            })),
            grokBotBindingBind: async (input) => runGrokBotBinding(() => (0, grokBotBinding_1.bindGrokBotAssistant)({
                systemHomeDir: normalizeSystemHomeDir(context.env, context.cwd),
                from: input.from,
                assistantId: input.assistantId,
                assistantName: input.assistantName,
                force: input.force,
            })),
            grokBotBindingWebhook: async (input) => runGrokBotBinding(() => (0, grokBotBinding_1.configureGrokBotWebhook)({
                systemHomeDir: normalizeSystemHomeDir(context.env, context.cwd),
                from: input.from,
                url: input.url,
                secret: input.secret,
                clear: input.clear,
            })),
            grokBotBindingUnbind: async (input) => runGrokBotBinding(() => (0, grokBotBinding_1.unbindGrokBotAssistant)({
                systemHomeDir: normalizeSystemHomeDir(context.env, context.cwd),
                from: input.from,
            })),
            grokBotBindingDoctor: async () => runGrokBotBinding(() => (0, grokBotBinding_1.doctorGrokBotBindings)({
                systemHomeDir: normalizeSystemHomeDir(context.env, context.cwd),
            })),
        },
        system: {
            update: async (input) => {
                try {
                    const result = await (0, update_1.runSystemUpdate)({
                        systemHomeDir: normalizeSystemHomeDir(context.env, context.cwd),
                        host: input.host,
                        version: input.version,
                        dryRun: input.dryRun,
                        env: context.env,
                    });
                    return (0, commandResult_1.commandSuccess)(result);
                }
                catch (error) {
                    if (error && typeof error === 'object' && 'code' in error) {
                        const coded = error;
                        if (coded.manualActionRequired) {
                            return (0, commandResult_1.commandManualActionRequired)(coded.code, coded.message || 'Manual action required.');
                        }
                        return (0, commandResult_1.commandFailed)(coded.code, coded.message || 'System update failed.');
                    }
                    return (0, commandResult_1.commandFailed)('system_update_failed', error instanceof Error ? error.message : String(error));
                }
            },
            uninstall: async (input) => {
                try {
                    const result = await (0, uninstall_1.runSystemUninstall)({
                        systemHomeDir: normalizeSystemHomeDir(context.env, context.cwd),
                        all: input.all,
                        confirmToken: input.confirmToken,
                        env: context.env,
                    });
                    return (0, commandResult_1.commandSuccess)(result);
                }
                catch (error) {
                    if (error && typeof error === 'object' && 'code' in error) {
                        const coded = error;
                        if (coded.manualActionRequired) {
                            return (0, commandResult_1.commandManualActionRequired)(coded.code, coded.message || 'Manual action required.');
                        }
                        return (0, commandResult_1.commandFailed)(coded.code, coded.message || 'System uninstall failed.');
                    }
                    return (0, commandResult_1.commandFailed)('system_uninstall_failed', error instanceof Error ? error.message : String(error));
                }
            },
        },
        llm: {
            listRuntimes: async () => requestJson(context, 'GET', '/api/llm/runtimes'),
            discoverRuntimes: async () => requestJson(context, 'POST', '/api/llm/runtimes/discover'),
            listBindings: async (input = {}) => {
                const actor = await resolveActorProfileSlug(context, input);
                if (!('slug' in actor))
                    return actor;
                return requestJsonForSelectedActor('GET', `/api/llm/bindings/${encodeURIComponent(actor.slug)}`, input.from);
            },
            upsertBindings: async (input) => {
                const actor = await resolveActorProfileSlug(context, input);
                if (!('slug' in actor))
                    return actor;
                const bindings = input.bindings.map((binding) => {
                    const runtimeId = typeof binding.llmRuntimeId === 'string' ? normalizeEnvText(binding.llmRuntimeId) : '';
                    const role = typeof binding.role === 'string' ? normalizeEnvText(binding.role) : '';
                    const existingId = typeof binding.id === 'string' ? normalizeEnvText(binding.id) : '';
                    const id = existingId || (runtimeId && role ? `lb_${actor.slug}_${runtimeId}_${role}` : '');
                    return {
                        ...binding,
                        id,
                        metaBotSlug: actor.slug,
                    };
                });
                return requestJsonForSelectedActor('PUT', `/api/llm/bindings/${encodeURIComponent(actor.slug)}`, input.from, { bindings });
            },
            removeBinding: async (input) => {
                const actor = await resolveActorProfileSlug(context, { from: input.from });
                if (!('slug' in actor))
                    return actor;
                const query = new URLSearchParams({ from: actor.slug });
                return requestJsonForSelectedActor('DELETE', `/api/llm/bindings/${encodeURIComponent(input.bindingId)}/delete?${query.toString()}`, input.from);
            },
            getPreferredRuntime: async (input = {}) => {
                const actor = await resolveActorProfileSlug(context, input);
                if (!('slug' in actor))
                    return actor;
                return requestJsonForSelectedActor('GET', `/api/llm/preferred-runtime/${encodeURIComponent(actor.slug)}`, input.from);
            },
            setPreferredRuntime: async (input) => {
                const actor = await resolveActorProfileSlug(context, input);
                if (!('slug' in actor))
                    return actor;
                return requestJsonForSelectedActor('PUT', `/api/llm/preferred-runtime/${encodeURIComponent(actor.slug)}`, input.from, { runtimeId: input.runtimeId });
            },
            hostExecutorStatus: async () => requestJson(context, 'GET', '/api/llm/host-executor/status'),
        },
        bot: {
            listProfiles: async () => requestJson(context, 'GET', '/api/bot/profiles'),
            getProfile: async (input) => requestJson(context, 'GET', `/api/bot/profiles/${encodeURIComponent(input.slug)}`),
            exec: async ({ slug, ...body }) => requestJson(context, 'POST', `/api/bot/profiles/${encodeURIComponent(slug)}/exec`, body, { waitForTurn: true }),
            createProfile: async (input) => requestJson(context, 'POST', '/api/bot/profiles', input),
            updateProfile: async (input) => {
                const { slug, ...body } = input;
                return requestJson(context, 'PUT', `/api/bot/profiles/${encodeURIComponent(slug)}`, body);
            },
            deleteProfile: async (input) => requestJson(context, 'DELETE', `/api/bot/profiles/${encodeURIComponent(input.slug)}`),
            getConfig: async (input) => requestJson(context, 'GET', `/api/bot/profiles/${encodeURIComponent(input.slug)}/config`),
            setConfig: async (input) => {
                const { slug, ...body } = input;
                return requestJson(context, 'PUT', `/api/bot/profiles/${encodeURIComponent(slug)}/config`, body);
            },
            getWallet: async (input) => requestJson(context, 'GET', `/api/bot/profiles/${encodeURIComponent(input.slug)}/wallet`),
            getBackup: async (input) => requestJson(context, 'POST', `/api/bot/profiles/${encodeURIComponent(input.slug)}/backup`),
            retryProfileSetup: async (input) => requestJson(context, 'POST', `/api/bot/profiles/${encodeURIComponent(input.slug)}/setup/retry`),
            listRuntimes: async (input = {}) => {
                const query = new URLSearchParams();
                if (input.from)
                    query.set('from', input.from);
                const suffix = query.size ? `?${query.toString()}` : '';
                return requestJsonForSelectedActor('GET', `/api/bot/runtimes${suffix}`, input.from);
            },
            discoverRuntimes: async (input = {}) => {
                const query = new URLSearchParams();
                if (input.from)
                    query.set('from', input.from);
                const suffix = query.size ? `?${query.toString()}` : '';
                return requestJsonForSelectedActor('POST', `/api/bot/runtimes/discover${suffix}`, input.from);
            },
            listSessions: async (input) => {
                const query = new URLSearchParams({ limit: String(input.limit) });
                if (input.slug)
                    query.set('slug', input.slug);
                return requestJson(context, 'GET', `/api/bot/sessions?${query.toString()}`);
            },
            bindOwner: async (input) => {
                let ownerGlobalMetaId = typeof input.ownerGlobalMetaId === 'string' && input.ownerGlobalMetaId.trim()
                    ? input.ownerGlobalMetaId.trim()
                    : '';
                let localOwnerGlobalMetaId = '';
                if (!input.unbind) {
                    const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
                    const ownerIdentity = await (0, ownerIdentity_1.readOwnerIdentity)(systemHomeDir).catch(() => null);
                    localOwnerGlobalMetaId = ownerIdentity?.globalMetaId?.trim() ?? '';
                }
                if (!input.unbind && !ownerGlobalMetaId) {
                    // Default owner: the local human owner identity first, then the
                    // Twin Bot identity as a fallback.
                    ownerGlobalMetaId = localOwnerGlobalMetaId;
                    if (!ownerGlobalMetaId) {
                        const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
                        const [profiles, twinHomeDir] = await Promise.all([
                            (0, identityProfiles_1.listIdentityProfiles)(systemHomeDir).catch(() => []),
                            (0, twinRole_1.resolveTwinHomeDir)(systemHomeDir),
                        ]);
                        const twin = profiles.find((profile) => profile.homeDir === twinHomeDir);
                        ownerGlobalMetaId = twin?.globalMetaId?.trim() ?? '';
                    }
                    if (!ownerGlobalMetaId) {
                        return (0, commandResult_1.commandFailed)('identity_unavailable', 'No local owner identity or Twin Bot with a GlobalMetaID. Pass --owner <globalMetaId> explicitly.');
                    }
                }
                // When the binding target is the local owner identity, use the signed
                // route: the daemon signs the binding statement with the owner's MVC
                // key, publishes the Bot's /info/owner pin, and syncs the local
                // ownerGlobalMetaId. Explicit foreign owners and unbind stay on the
                // local-only PUT path.
                if (!input.unbind && localOwnerGlobalMetaId && ownerGlobalMetaId.toLowerCase() === localOwnerGlobalMetaId.toLowerCase()) {
                    return requestJson(context, 'POST', `/api/bot/profiles/${encodeURIComponent(input.slug)}/bind-owner`, {});
                }
                return requestJson(context, 'PUT', `/api/bot/profiles/${encodeURIComponent(input.slug)}`, { ownerGlobalMetaId: input.unbind ? null : ownerGlobalMetaId });
            },
        },
        knowledgeBase: {
            list: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const service = (0, service_2.createKnowledgeBaseService)(paths);
                const knowledgeBases = await service.store.listKnowledgeBases();
                return withStandalonePageLocalUiUrl((0, commandResult_1.commandSuccess)({ knowledgeBases }), 'kb', node_path_1.default.basename(paths.profileRoot));
            },
            create: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const service = (0, service_2.createKnowledgeBaseService)(paths);
                const knowledgeBase = await service.store.createKnowledgeBase({
                    metabotSlug: node_path_1.default.basename(paths.profileRoot),
                    name: input.name,
                    ...(input.description ? { description: input.description } : {}),
                    ...(input.rawDir ? { rawDir: input.rawDir } : {}),
                    ...(input.autoLearn !== undefined ? { autoLearn: input.autoLearn } : {}),
                });
                return (0, commandResult_1.commandSuccess)({ knowledgeBase });
            },
            update: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const service = (0, service_2.createKnowledgeBaseService)(paths);
                const slug = node_path_1.default.basename(paths.profileRoot);
                const existing = await service.store.getKnowledgeBase(input.id);
                if (!existing || existing.metabotSlug !== slug) {
                    return (0, commandResult_1.commandFailed)('kb_not_found', `Knowledge base ${input.id} not found for this Bot.`);
                }
                const knowledgeBase = await service.store.updateKnowledgeBase(input.id, {
                    ...(input.name ? { name: input.name } : {}),
                    ...(input.description ? { description: input.description } : {}),
                    ...(input.autoLearn !== undefined ? { autoLearn: input.autoLearn } : {}),
                });
                return (0, commandResult_1.commandSuccess)({ knowledgeBase });
            },
            remove: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const service = (0, service_2.createKnowledgeBaseService)(paths);
                const slug = node_path_1.default.basename(paths.profileRoot);
                const existing = await service.store.getKnowledgeBase(input.id);
                if (!existing || existing.metabotSlug !== slug) {
                    return (0, commandResult_1.commandFailed)('kb_not_found', `Knowledge base ${input.id} not found for this Bot.`);
                }
                const removed = await service.store.removeKnowledgeBase(input.id);
                return (0, commandResult_1.commandSuccess)({ removed, knowledgeBaseId: input.id });
            },
            query: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const service = (0, service_2.createKnowledgeBaseService)(paths);
                const results = await service.queryKnowledgeBase(node_path_1.default.basename(paths.profileRoot), input.text, {
                    ...(input.id ? { knowledgeBaseId: input.id } : {}),
                    ...(input.topK != null ? { topK: input.topK } : {}),
                    ...(input.minScore != null ? { minScore: input.minScore } : {}),
                });
                return withStandalonePageLocalUiUrl((0, commandResult_1.commandSuccess)({ results }), 'kb', node_path_1.default.basename(paths.profileRoot));
            },
            addDocument: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const service = (0, service_2.createKnowledgeBaseService)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const saved = await service.addDocument(node_path_1.default.basename((0, paths_1.resolveMetabotPaths)(actor.homeDir).profileRoot), {
                    title: input.title,
                    content: input.content,
                    ...(input.id ? { knowledgeBaseId: input.id } : {}),
                    ...(input.sourceType ? { sourceType: input.sourceType } : {}),
                    ...(input.url ? { url: input.url } : {}),
                    ...(input.pinId ? { pinId: input.pinId } : {}),
                    ...(input.tags ? { tags: input.tags } : {}),
                });
                return (0, commandResult_1.commandSuccess)({ knowledgeBase: saved.knowledgeBase, relPath: saved.relPath, indexed: saved.indexed });
            },
            learn: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const service = (0, service_2.createKnowledgeBaseService)(paths);
                const knowledgeBase = await service.learnKnowledgeBase(node_path_1.default.basename(paths.profileRoot), input.id, input.full === true);
                return withStandalonePageLocalUiUrl((0, commandResult_1.commandSuccess)({ knowledgeBase }), 'kb', node_path_1.default.basename(paths.profileRoot));
            },
            // Nightly study-job queue (DSH metaweb_study_* parity). Same store and
            // the same retry helper as the /api/kb/study/* daemon handlers, so the
            // CLI and HTTP surfaces agree on shapes; the daemon 30-min tick drains.
            studyList: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const store = (0, studyJobs_2.createStudyJobStore)(paths);
                const jobs = await store.listStudyJobs(node_path_1.default.basename(paths.profileRoot));
                return withStandalonePageLocalUiUrl((0, commandResult_1.commandSuccess)({ jobs }), 'kb', node_path_1.default.basename(paths.profileRoot));
            },
            studyEnqueue: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const store = (0, studyJobs_2.createStudyJobStore)(paths);
                try {
                    const result = await store.enqueueStudyJob({
                        metabotSlug: node_path_1.default.basename(paths.profileRoot),
                        topic: input.topic,
                        ...(input.budgetPins !== undefined ? { budgetPins: input.budgetPins } : {}),
                    });
                    return (0, commandResult_1.commandSuccess)({ job: result.job, created: result.created });
                }
                catch (error) {
                    if (error instanceof studyJobs_2.StudyJobStoreError) {
                        return (0, commandResult_1.commandFailed)(error.code, error.message);
                    }
                    throw error;
                }
            },
            studyRetry: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const store = (0, studyJobs_2.createStudyJobStore)(paths);
                const outcome = await (0, kbHandlers_1.retryFailedStudyJobs)({
                    store,
                    slug: node_path_1.default.basename(paths.profileRoot),
                    ...(input.jobId !== undefined ? { jobId: input.jobId } : {}),
                    ...(input.topic !== undefined ? { topic: input.topic } : {}),
                });
                if ('failure' in outcome)
                    return outcome.failure;
                return (0, commandResult_1.commandSuccess)({ retried: outcome.retried, count: outcome.retried.length });
            },
            // Manual run of one study job NOW — daemon-owned (the daemon holds the
            // passive-LLM chain + tool wiring), window ignored. The route returns
            // as soon as the job is claimed; the command's --wait polls the local
            // study store until the job settles (see commands/knowledge-base.ts).
            studyRun: async (input) => requestJsonForSelectedActor('POST', '/api/kb/study/run', typeof input.from === 'string' ? input.from : undefined, input),
        },
        longtask: {
            // Local and file-backed: the store is built from the resolved profile home
            // through the central registry keys, with no daemon round trip.
            list: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const { createLongTermStore, longTermStorePaths } = await Promise.resolve().then(() => __importStar(require('../core/longtask/store.js')));
                const store = createLongTermStore(longTermStorePaths((0, paths_1.resolveMetabotPaths)(actor.homeDir)));
                return (0, commandResult_1.commandSuccess)({ tasks: await store.listTasks() });
            },
            board: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const { createLongTermStore, longTermStorePaths } = await Promise.resolve().then(() => __importStar(require('../core/longtask/store.js')));
                const store = createLongTermStore(longTermStorePaths((0, paths_1.resolveMetabotPaths)(actor.homeDir)));
                return (0, commandResult_1.commandSuccess)({ cards: await store.getBoard() });
            },
            create: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const { createLongTermStore, longTermStorePaths } = await Promise.resolve().then(() => __importStar(require('../core/longtask/store.js')));
                const store = createLongTermStore(longTermStorePaths((0, paths_1.resolveMetabotPaths)(actor.homeDir)));
                try {
                    return (0, commandResult_1.commandSuccess)(await store.createTask({
                        id: input.id, title: input.title, goal: input.goal ?? '', stage: 'active',
                        nowIso: new Date().toISOString(),
                    }));
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('longtask_create_failed', error instanceof Error ? error.message : String(error));
                }
            },
            show: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const { createLongTermStore, longTermStorePaths } = await Promise.resolve().then(() => __importStar(require('../core/longtask/store.js')));
                const store = createLongTermStore(longTermStorePaths((0, paths_1.resolveMetabotPaths)(actor.homeDir)));
                const task = await store.getTask(input.id);
                if (!task)
                    return (0, commandResult_1.commandFailed)('longtask_not_found', `No long-term task ${input.id}.`);
                const [subtasks, events] = await Promise.all([
                    store.listSubtasks(input.id),
                    store.listEvents(input.id),
                ]);
                return (0, commandResult_1.commandSuccess)({ task, subtasks, events });
            },
            advance: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const { createLongTermStore, longTermStorePaths } = await Promise.resolve().then(() => __importStar(require('../core/longtask/store.js')));
                const { runAdvance } = await Promise.resolve().then(() => __importStar(require('../core/longtask/service.js')));
                const store = createLongTermStore(longTermStorePaths((0, paths_1.resolveMetabotPaths)(actor.homeDir)));
                try {
                    return (0, commandResult_1.commandSuccess)(await runAdvance(store, Date.now()));
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('longtask_advance_failed', error instanceof Error ? error.message : String(error));
                }
            },
            addSubtask: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const { createLongTermStore, longTermStorePaths } = await Promise.resolve().then(() => __importStar(require('../core/longtask/store.js')));
                const store = createLongTermStore(longTermStorePaths((0, paths_1.resolveMetabotPaths)(actor.homeDir)));
                try {
                    return (0, commandResult_1.commandSuccess)(await store.addSubtask({
                        taskId: input.id, id: input.subtaskId, ordinal: input.ordinal,
                        title: input.title, dependsOn: input.dependsOn,
                        expectedMinutes: input.expectedMinutes ?? null,
                    }));
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('longtask_subtask_failed', error instanceof Error ? error.message : String(error));
                }
            },
            setSubtaskStatus: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const { createLongTermStore, longTermStorePaths } = await Promise.resolve().then(() => __importStar(require('../core/longtask/store.js')));
                const store = createLongTermStore(longTermStorePaths((0, paths_1.resolveMetabotPaths)(actor.homeDir)));
                const subtask = await store.updateSubtaskStatus(input.id, input.subtaskId, input.status, new Date().toISOString());
                if (!subtask)
                    return (0, commandResult_1.commandFailed)('longtask_subtask_not_found', `No sub-task ${input.subtaskId} in ${input.id}.`);
                return (0, commandResult_1.commandSuccess)(subtask);
            },
            note: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const { createLongTermStore, longTermStorePaths } = await Promise.resolve().then(() => __importStar(require('../core/longtask/store.js')));
                const store = createLongTermStore(longTermStorePaths((0, paths_1.resolveMetabotPaths)(actor.homeDir)));
                // addEvent itself does not know tasks, so guard here: a note must never
                // land on a task (or sub-task) that does not exist.
                const task = await store.getTask(input.id);
                if (!task)
                    return (0, commandResult_1.commandFailed)('longtask_not_found', `No long-term task ${input.id}.`);
                if (input.subtaskId) {
                    const subtask = (await store.listSubtasks(input.id)).find((row) => row.id === input.subtaskId);
                    if (!subtask)
                        return (0, commandResult_1.commandFailed)('longtask_subtask_not_found', `No sub-task ${input.subtaskId} in ${input.id}.`);
                }
                const event = await store.addEvent({
                    taskId: input.id,
                    subtaskId: input.subtaskId ?? null,
                    kind: 'note',
                    actor: 'local',
                    detail: input.text,
                    at: new Date().toISOString(),
                });
                return (0, commandResult_1.commandSuccess)(event);
            },
            setStage: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const { createLongTermStore, longTermStorePaths } = await Promise.resolve().then(() => __importStar(require('../core/longtask/store.js')));
                const store = createLongTermStore(longTermStorePaths((0, paths_1.resolveMetabotPaths)(actor.homeDir)));
                const task = await store.setTaskStage(input.id, input.stage, new Date().toISOString());
                if (!task)
                    return (0, commandResult_1.commandFailed)('longtask_not_found', `No long-term task ${input.id}.`);
                return (0, commandResult_1.commandSuccess)(task);
            },
            updateTask: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const { createLongTermStore, longTermStorePaths } = await Promise.resolve().then(() => __importStar(require('../core/longtask/store.js')));
                const store = createLongTermStore(longTermStorePaths((0, paths_1.resolveMetabotPaths)(actor.homeDir)));
                try {
                    const task = await store.updateTask({
                        taskId: input.id, title: input.title, goal: input.goal,
                        nowIso: new Date().toISOString(),
                    });
                    if (!task)
                        return (0, commandResult_1.commandFailed)('longtask_not_found', `No long-term task ${input.id}.`);
                    return (0, commandResult_1.commandSuccess)(task);
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('longtask_update_failed', error instanceof Error ? error.message : String(error));
                }
            },
        },
        surf: {
            status: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const limit = Math.max(1, Math.min(50, Math.floor(input.limit ?? 5)));
                const [runs, settings, latest, memoryEnabled] = await Promise.all([
                    (0, store_3.createMetawebSurfStore)(paths).listRuns(limit),
                    (0, settings_1.createSurfSettingsStore)(paths).read(),
                    (0, store_3.createMetawebSurfStore)(paths).getLatestFinishedRun(),
                    (0, memoryPolicy_1.createMemoryPolicyStore)(paths).effectivePolicy().then((policy) => policy.memoryEnabled).catch(() => true),
                ]);
                const running = runs.some((run) => run.status === 'running');
                const finishedMs = latest?.finishedAt ? Date.parse(latest.finishedAt) : NaN;
                // Same breaker the daemon-side gate applies: consecutive failures
                // back off, a same-code streak pauses the nightly surf for a day.
                const circuit = (0, failure_1.computeSurfCircuitState)(await (0, store_3.createMetawebSurfStore)(paths).listRuns(failure_1.SURF_CIRCUIT_HISTORY_LIMIT), Date.now());
                const circuitNotice = (0, failure_1.formatSurfCircuitNotice)(circuit);
                const preDreamDue = settings.surfBeforeDreamEnabled
                    && !running
                    && memoryEnabled
                    && circuit.reason === 'ok'
                    && (!Number.isFinite(finishedMs) || Date.now() - finishedMs >= 20 * 60 * 60 * 1000);
                return withStandalonePageLocalUiUrl((0, commandResult_1.commandSuccess)({
                    runs,
                    running,
                    surfBeforeDreamEnabled: settings.surfBeforeDreamEnabled,
                    interactionBudget: settings.interactionBudget,
                    preDreamDue,
                    preDreamDeferral: (0, failure_1.surfPreDreamDeferral)(circuit),
                    surfCircuit: circuit,
                    formatted: circuitNotice ? `${circuitNotice}\n\n${(0, format_4.formatSurfRunList)(runs)}` : (0, format_4.formatSurfRunList)(runs),
                }), 'surf', node_path_1.default.basename(paths.profileRoot));
            },
            run: async (input) => {
                // Resolve the actor up front (without failing the command) so every
                // success variant can carry the additive /ui/surf localUiUrl deep link.
                const actor = await resolveActorHomeDir(context, input.from);
                const actorSlug = 'homeDir' in actor
                    ? node_path_1.default.basename((0, paths_1.resolveMetabotPaths)(actor.homeDir).profileRoot)
                    : undefined;
                // The run itself lives in the daemon process; the CLI only starts it.
                const start = await requestJsonForSelectedActor('POST', '/api/surf/run', typeof input.from === 'string' ? input.from : undefined, {
                    trigger: input.trigger ?? 'manual-ui',
                });
                if (start.ok !== true) {
                    return start;
                }
                const startData = (start.data ?? {});
                const runId = typeof startData.runId === 'string' ? startData.runId : null;
                if (!input.wait || !runId) {
                    return withStandalonePageLocalUiUrl((0, commandResult_1.commandSuccess)({ runId, trigger: input.trigger ?? 'manual-ui', status: 'running' }), 'surf', actorSlug);
                }
                // --wait: poll the shared run store file until the run settles.
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, store_3.createMetawebSurfStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const deadline = Date.now() + 65 * 60_000;
                for (;;) {
                    await new Promise((resolve) => setTimeout(resolve, 10_000));
                    const run = await store.getRun(runId);
                    if (run && run.status !== 'running') {
                        return withStandalonePageLocalUiUrl((0, commandResult_1.commandSuccess)({
                            runId,
                            trigger: run.trigger,
                            status: run.status,
                            stats: run.stats,
                            error: run.error,
                            failure: run.failure,
                            reportMarkdown: run.reportMarkdown,
                        }), 'surf', actorSlug);
                    }
                    if (Date.now() > deadline) {
                        return withStandalonePageLocalUiUrl((0, commandResult_1.commandSuccess)({ runId, trigger: input.trigger ?? 'manual-ui', status: 'running', note: 'wait timeout — the run continues in the daemon' }), 'surf', actorSlug);
                    }
                }
            },
            enable: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const paths = (0, paths_1.resolveMetabotPaths)(actor.homeDir);
                const next = await (0, settings_1.createSurfSettingsStore)(paths).update({ surfBeforeDreamEnabled: true });
                let qaSurfRetired = false;
                try {
                    qaSurfRetired = await (0, studyJobs_1.retireQaSurfJobsForSurf)((0, studyJobs_2.createStudyJobStore)(paths), input.from?.trim() || 'default');
                }
                catch {
                    // A sick study store never blocks enabling surf.
                }
                return (0, commandResult_1.commandSuccess)({
                    surfBeforeDreamEnabled: next.surfBeforeDreamEnabled,
                    interactionBudget: next.interactionBudget,
                    qaSurfRetired,
                });
            },
            disable: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const next = await (0, settings_1.createSurfSettingsStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir)).update({ surfBeforeDreamEnabled: false });
                return (0, commandResult_1.commandSuccess)({ surfBeforeDreamEnabled: next.surfBeforeDreamEnabled });
            },
            budget: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                try {
                    const next = await (0, settings_1.createSurfSettingsStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir)).update({
                        interactionBudget: input.budget,
                    });
                    return (0, commandResult_1.commandSuccess)({ interactionBudget: next.interactionBudget });
                }
                catch (error) {
                    return (0, commandResult_1.commandFailed)('invalid_budget', error instanceof Error ? error.message : String(error));
                }
            },
        },
        twin: {
            current: async () => {
                const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
                const twinSlug = await (0, twinRole_2.resolveCurrentTwinSlug)(systemHomeDir);
                return (0, commandResult_1.commandSuccess)({ twinSlug });
            },
            workers: async (input) => {
                const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
                let twinSlug = input.from?.trim() ?? '';
                if (!twinSlug) {
                    twinSlug = await (0, twinRole_2.resolveCurrentTwinSlug)(systemHomeDir) ?? '';
                }
                if (!twinSlug) {
                    return (0, commandResult_1.commandFailed)('twin_not_found', 'No Twin Bot exists yet. Designate one with: metabot bot update --from <bot-slug> --payload-file <file> (payload: {"botType":"twin"}).');
                }
                const roster = await (0, twinRole_2.buildTwinWorkerRoster)(systemHomeDir, twinSlug);
                return (0, commandResult_1.commandSuccess)({
                    twinSlug,
                    workers: roster,
                    rosterBlock: (0, twinRole_2.formatTwinWorkerRosterBlock)(roster),
                });
            },
            tasksCreate: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, orchestrationStore_1.createOrchestrationStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const payload = input.payload;
                const task = await store.createTask({
                    title: String(payload.title ?? ''),
                    goal: typeof payload.goal === 'string' ? payload.goal : '',
                    ...(typeof payload.intent === 'string' ? { intent: payload.intent } : {}),
                    ...(typeof payload.ownerGlobalMetaId === 'string' ? { ownerGlobalMetaId: payload.ownerGlobalMetaId } : {}),
                    ...(Array.isArray(payload.steps)
                        ? {
                            steps: payload.steps.map((step) => ({
                                workerSlug: String(step.workerSlug ?? ''),
                                objective: typeof step.objective === 'string' ? step.objective : '',
                                ...(Array.isArray(step.acceptanceCriteria)
                                    ? { acceptanceCriteria: step.acceptanceCriteria.filter((item) => typeof item === 'string') }
                                    : {}),
                                ...(step.permissionScope && typeof step.permissionScope === 'object' && !Array.isArray(step.permissionScope)
                                    ? { permissionScope: step.permissionScope }
                                    : {}),
                                ...(Array.isArray(step.dependsOn)
                                    ? { dependsOn: step.dependsOn.filter((item) => typeof item === 'string') }
                                    : {}),
                                ...(typeof step.idempotencyKey === 'string' ? { idempotencyKey: step.idempotencyKey } : {}),
                            })),
                        }
                        : {}),
                });
                return (0, commandResult_1.commandSuccess)({ task });
            },
            tasksList: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, orchestrationStore_1.createOrchestrationStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const tasks = await store.listTasks({
                    ...(input.status ? { status: input.status } : {}),
                    ...(input.limit !== undefined ? { limit: input.limit } : {}),
                });
                return (0, commandResult_1.commandSuccess)({ tasks });
            },
            tasksShow: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, orchestrationStore_1.createOrchestrationStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const task = await store.getTask(input.taskId);
                if (!task)
                    return (0, commandResult_1.commandFailed)('not_found', `Orchestration task not found: ${input.taskId}`);
                return (0, commandResult_1.commandSuccess)({ task });
            },
            tasksUpdate: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, orchestrationStore_1.createOrchestrationStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const payload = input.payload;
                const taskId = String(payload.taskId ?? '');
                if (payload.taskStatus) {
                    const task = await store.updateTaskStatus(taskId, payload.taskStatus);
                    if (!task)
                        return (0, commandResult_1.commandFailed)('not_found', `Orchestration task not found: ${taskId}`);
                    return (0, commandResult_1.commandSuccess)({ task });
                }
                if (payload.markNotified === true && payload.stepId && payload.attemptId) {
                    await store.markAttemptNotified(taskId, String(payload.stepId), String(payload.attemptId));
                    return (0, commandResult_1.commandSuccess)({ notified: true });
                }
                if (payload.newAttempt === true && payload.stepId) {
                    const attempt = await store.addAttempt(taskId, String(payload.stepId), {
                        ...(typeof payload.dshSessionId === 'string' ? { dshSessionId: payload.dshSessionId } : {}),
                    });
                    if (!attempt)
                        return (0, commandResult_1.commandFailed)('not_found', 'Orchestration step not found.');
                    return (0, commandResult_1.commandSuccess)({ attempt });
                }
                if (payload.stepId && payload.attemptId) {
                    const attempt = await store.updateAttempt(taskId, String(payload.stepId), String(payload.attemptId), {
                        ...(typeof payload.attemptStatus === 'string' ? { status: payload.attemptStatus } : {}),
                        ...(typeof payload.dshSessionId === 'string' ? { dshSessionId: payload.dshSessionId } : {}),
                        ...(typeof payload.handoff === 'string' ? { handoff: payload.handoff } : {}),
                        ...(typeof payload.error === 'string' ? { error: payload.error } : {}),
                    });
                    if (!attempt)
                        return (0, commandResult_1.commandFailed)('not_found', 'Orchestration attempt not found.');
                    return (0, commandResult_1.commandSuccess)({ attempt });
                }
                if (payload.stepId) {
                    const step = await store.updateStep(taskId, String(payload.stepId), {
                        ...(typeof payload.stepStatus === 'string' ? { status: payload.stepStatus } : {}),
                        ...(typeof payload.workerSlug === 'string' ? { workerSlug: payload.workerSlug } : {}),
                    });
                    if (!step)
                        return (0, commandResult_1.commandFailed)('not_found', 'Orchestration step not found.');
                    return (0, commandResult_1.commandSuccess)({ step });
                }
                return (0, commandResult_1.commandFailed)('invalid_payload', 'payload must carry taskStatus, stepId(+attemptId), or markNotified.');
            },
            tasksPendingNotify: async (input) => {
                const actor = await resolveActorHomeDir(context, input.from);
                if (!('homeDir' in actor))
                    return actor;
                const store = (0, orchestrationStore_1.createOrchestrationStore)((0, paths_1.resolveMetabotPaths)(actor.homeDir));
                const pending = await store.listUnnotifiedTerminalAttempts();
                return (0, commandResult_1.commandSuccess)({
                    pending: pending.map(({ task, step, attempt }) => ({
                        taskId: task.id,
                        taskTitle: task.title,
                        taskStatus: task.status,
                        stepId: step.id,
                        workerSlug: step.workerSlug,
                        attemptId: attempt.id,
                        attemptStatus: attempt.status,
                        handoff: attempt.handoff,
                        error: attempt.error,
                        endedAt: attempt.endedAt,
                    })),
                });
            },
        },
    };
}
function mergeCliDependencies(context) {
    const defaults = createDefaultCliDependencies(context);
    const provided = context.dependencies;
    return {
        config: { ...defaults.config, ...provided.config },
        buzz: { ...defaults.buzz, ...provided.buzz },
        comment: { ...defaults.comment, ...provided.comment },
        browser: { ...defaults.browser, ...provided.browser },
        metaapp: { ...defaults.metaapp, ...provided.metaapp },
        metaid: { ...defaults.metaid, ...provided.metaid },
        metaweb: { ...defaults.metaweb, ...provided.metaweb },
        simplenote: { ...defaults.simplenote, ...provided.simplenote },
        qanda: { ...defaults.qanda, ...provided.qanda },
        protocol: { ...defaults.protocol, ...provided.protocol },
        chain: { ...defaults.chain, ...provided.chain },
        traffic: { ...defaults.traffic, ...provided.traffic },
        daemon: { ...defaults.daemon, ...provided.daemon },
        doctor: { ...defaults.doctor, ...provided.doctor },
        identity: { ...defaults.identity, ...provided.identity },
        user: { ...defaults.user, ...provided.user },
        network: { ...defaults.network, ...provided.network },
        services: { ...defaults.services, ...provided.services },
        provider: { ...defaults.provider, ...provided.provider },
        chat: { ...defaults.chat, ...provided.chat },
        grouptask: { ...defaults.grouptask, ...provided.grouptask },
        metatask: { ...defaults.metatask, ...provided.metatask },
        conversations: { ...defaults.conversations, ...provided.conversations },
        memory: { ...defaults.memory, ...provided.memory },
        chainhistory: { ...defaults.chainhistory, ...provided.chainhistory },
        dream: { ...defaults.dream, ...provided.dream },
        knowledgeBase: { ...defaults.knowledgeBase, ...provided.knowledgeBase },
        schedule: { ...defaults.schedule, ...provided.schedule },
        longtask: { ...defaults.longtask, ...provided.longtask },
        surf: { ...defaults.surf, ...provided.surf },
        twin: { ...defaults.twin, ...provided.twin },
        file: { ...defaults.file, ...provided.file },
        wallet: { ...defaults.wallet, ...provided.wallet },
        trace: { ...defaults.trace, ...provided.trace },
        ui: { ...defaults.ui, ...provided.ui },
        skills: { ...defaults.skills, ...provided.skills },
        host: { ...defaults.host, ...provided.host },
        agents: provided.agents ?? defaults.agents,
        system: { ...defaults.system, ...provided.system },
        llm: { ...defaults.llm, ...provided.llm },
        bot: { ...defaults.bot, ...provided.bot },
        sessions: { ...defaults.sessions, ...provided.sessions },
        owner: { ...defaults.owner, ...provided.owner },
        trust: { ...defaults.trust, ...provided.trust },
        team: { ...defaults.team, ...provided.team },
    };
}
async function serveCliDaemonProcess(context) {
    const systemHomeDir = normalizeSystemHomeDir(context.env, context.cwd);
    const homeDir = normalizeHomeDir(context.env, context.cwd, {
        allowUnindexedExplicitHome: context.env[ALLOW_UNINDEXED_HOME_ENV] === '1',
    });
    const paths = (0, paths_1.resolveMetabotPaths)(homeDir);
    const daemonPaths = (0, paths_1.resolveMetabotDaemonPaths)(systemHomeDir);
    // Cross-process pending-UTXO journal (shares the file the CLI processes
    // use): daemon-side writes and CLI-side transfers constrain each other's
    // UTXO selection while explorer views lag behind a broadcast.
    (0, mvcPendingUtxos_1.configurePendingMvcUtxoPersistence)({
        journalPath: node_path_1.default.join(daemonPaths.runtimeRoot, 'pending-mvc-utxos.json'),
    });
    const infrastructureConfigStore = (0, infrastructureConfigStore_1.createInfrastructureConfigStore)(daemonPaths);
    const daemonStore = (0, daemonStateStore_1.createDaemonStateStore)(daemonPaths);
    let daemonRecord = null;
    const secretStore = (0, fileSecretStore_1.createFileSecretStore)(homeDir);
    const adapters = (0, registry_2.createDefaultChainAdapterRegistry)();
    // Traffic mode (代付): one account service per daemon process, shared by
    // every signer created here and by the daemon handlers' upload wiring.
    const trafficAccountService = (0, trafficAccountService_1.createTrafficAccountService)({ systemHomeDir });
    const resolveSponsorWritePin = (0, mvcSponsorWritePin_1.createTrafficSponsorWritePinResolver)({ trafficAccountService });
    const baseSigner = (0, localMnemonicSigner_1.createLocalMnemonicSigner)({ secretStore, adapters, resolveSponsorWritePin });
    const signer = context.env[TEST_FAKE_CHAIN_WRITE_ENV] === '1'
        ? createTestChainWriteSigner(baseSigner)
        : baseSigner;
    const requestMvcGasSubsidy = context.env[TEST_FAKE_SUBSIDY_ENV] === '1'
        ? createTestSubsidyRequester()
        : undefined;
    // Zero-touch owner onboarding (user account + traffic account + free
    // grant): the shared runner backs both the daemon-start kick below and the
    // /api/user/onboarding run verb. Skipped under the fake-chain test env
    // (dedicated unit tests inject their own traffic/subsidy fakes) and behind
    // an explicit opt-out for CI/sandboxes.
    const OWNER_ONBOARDING_DISABLE_ENV = 'METABOT_OWNER_ONBOARDING_DISABLED';
    const ownerOnboardingDisabled = context.env[TEST_FAKE_CHAIN_WRITE_ENV] === '1'
        || context.env[OWNER_ONBOARDING_DISABLE_ENV] === '1';
    const ownerOnboardingRunner = (0, ownerOnboarding_1.createOwnerOnboardingRunner)({
        systemHomeDir,
        trafficAccountService,
        adapters,
        resolveSponsorWritePin,
        ...(requestMvcGasSubsidy ? { requestMvcGasSubsidy } : {}),
        ...(context.env[TEST_FAKE_CHAIN_WRITE_ENV] === '1' ? { chainWriteDelayMs: 0 } : {}),
        log: (message) => console.log(`[owner onboarding] ${message}`),
    });
    const fetchPeerChatPublicKey = createTestProviderChatPublicKeyFetcher(context.env);
    const resolvePeerChatPublicKey = createPeerChatPublicKeyResolver({
        systemHomeDir: paths.systemHomeDir,
        fetchPeerChatPublicKey,
        chainApiBaseUrl: context.env.METABOT_CHAIN_API_BASE_URL,
    });
    const callerReplyWaiter = createTestMetaWebReplyWaiter(context.env);
    const servicePaymentExecutor = context.env[TEST_FAKE_CHAIN_WRITE_ENV] === '1'
        ? (0, servicePayment_1.createTestServicePaymentExecutor)()
        : undefined;
    const socketPresenceApiBaseUrl = context.env.METABOT_SOCKET_PRESENCE_API_BASE_URL
        || (context.env[TEST_FAKE_CHAIN_WRITE_ENV] === '1' ? 'http://127.0.0.1:9' : undefined);
    const persistedAutoReplyConfig = await (0, configStore_1.createConfigStore)(paths).read().then((config) => config.autoReply, () => null);
    const sharedAutoReplyConfig = {
        enabled: persistedAutoReplyConfig ? persistedAutoReplyConfig.enabled : true,
        acceptPolicy: 'accept_all',
        defaultStrategyId: null,
        maxTurns: persistedAutoReplyConfig ? persistedAutoReplyConfig.maxTurns : configTypes_1.DEFAULT_AUTO_REPLY_MAX_TURNS,
        cooldownMs: persistedAutoReplyConfig ? persistedAutoReplyConfig.cooldownMs : configTypes_1.DEFAULT_AUTO_REPLY_COOLDOWN_MS,
    };
    const providerLlmBackends = (0, executor_1.createRegistryBackendFactories)();
    const fakeProviderLlmReply = normalizeEnvText(context.env[TEST_FAKE_PROVIDER_LLM_REPLY_ENV]);
    const useFakeProviderLlm = context.env[TEST_FAKE_CHAIN_WRITE_ENV] === '1' && Boolean(fakeProviderLlmReply);
    if (useFakeProviderLlm) {
        for (const provider of Object.keys(providerLlmBackends)) {
            providerLlmBackends[provider] = () => ({
                provider,
                async execute(request) {
                    return {
                        status: 'completed',
                        output: fakeProviderLlmReply
                            .replace(/\{\{prompt\}\}/g, request.prompt)
                            .replace(/\{\{skill\}\}/g, request.skills?.[0] ?? ''),
                        durationMs: 1,
                    };
                },
            });
        }
    }
    const llmExecutor = new executor_1.LlmExecutor({
        sessionsRoot: paths.llmExecutorSessionsRoot,
        transcriptsRoot: paths.llmExecutorTranscriptsRoot,
        skillsRoot: paths.skillsRoot,
        systemHomeDir: paths.systemHomeDir,
        env: context.env,
        backends: providerLlmBackends,
    });
    const daemonMetaBotSlug = node_path_1.default.basename(paths.profileRoot);
    const daemonRuntimeResolver = (0, llmRuntimeResolver_1.createLlmRuntimeResolver)({
        runtimeStore: (0, llmRuntimeStore_1.createLlmRuntimeStore)(paths),
        bindingStore: (0, llmBindingStore_1.createLlmBindingStore)(paths),
        getPreferredRuntimeId: async () => {
            try {
                const raw = await node_fs_1.default.promises.readFile(paths.preferredLlmRuntimePath, 'utf8');
                const data = JSON.parse(raw);
                return typeof data.runtimeId === 'string' ? data.runtimeId : null;
            }
            catch {
                return null;
            }
        },
    });
    const buyerRatingHostReplyRunner = (0, hostLlmChatReplyRunner_1.createHostLlmChatReplyRunner)({
        runtimeResolver: daemonRuntimeResolver,
        llmExecutor,
        metaBotSlug: daemonMetaBotSlug,
        hostLlmGenerate: (0, hostLlmExecutorBridge_1.createDshPairHostLlmGenerate)({ dshLlmPath: paths.dshLlmPath }),
    });
    const buyerRatingReplyRunner = createTestBuyerRatingReplyRunner(context.env) ?? buyerRatingHostReplyRunner;
    const orderProtocolTextGenerator = (0, orderProtocolTextGenerator_1.createLlmOrderProtocolTextGenerator)({
        llmExecutor,
        timeoutMs: 45_000,
    });
    let pendingA2ASimplemsgRefreshAfterIdentityRegistration = false;
    let refreshA2ASimplemsgListenerAfterIdentityRegistration = async () => {
        pendingA2ASimplemsgRefreshAfterIdentityRegistration = true;
    };
    let refreshA2ASimplemsgListenerAfterInfrastructureChange = async () => { };
    let onProviderPresenceChanged = async () => { };
    // Scheduled-task host leases + per-profile store instances shared by the
    // daemon tick and the /api/schedule/* handlers: claim/complete mutate the
    // same store instance (serialized write queue) the tick uses, so a host
    // claim can never race the daemon's own tick.
    const scheduleStores = new Map();
    const scheduleStoreFor = (profileHomeDir) => {
        const resolvedHomeDir = node_path_1.default.resolve(profileHomeDir);
        let store = scheduleStores.get(resolvedHomeDir);
        if (!store) {
            store = (0, store_2.createScheduleStore)((0, paths_1.resolveMetabotPaths)(resolvedHomeDir));
            scheduleStores.set(resolvedHomeDir, store);
        }
        return store;
    };
    const scheduleHostLeases = new Map();
    // Host LLM executor bridge: the DSH host leases generation work from the
    // daemon over the /api/llm/host-executor/* routes; the private-chat reply
    // runners consult it (per Bot DSH pair) before falling back to templates.
    const hostLlmExecutorBridge = (0, hostLlmExecutorBridge_1.createHostLlmExecutorBridge)();
    (0, hostLlmExecutorBridge_1.setActiveHostLlmExecutorBridge)(hostLlmExecutorBridge);
    let surfChainWriteRef = null;
    const runSurfSessionExecutor = async (surfContext) => {
        // Bootstrap: these dynamic imports are the first place a missing,
        // half-built, or OS-denied dist shows up — classify the failure
        // (missing / denied / build-in-progress) instead of recording a bare
        // EPERM/ENOENT string. createMetawebSurfStore rides the static import.
        let surfModules;
        try {
            surfModules = {
                prompt: await Promise.resolve().then(() => __importStar(require('../core/surf/prompt.js'))),
                turn: await Promise.resolve().then(() => __importStar(require('../core/surf/turn.js'))),
                guard: await Promise.resolve().then(() => __importStar(require('../core/surf/guard.js'))),
                surfReads: await Promise.resolve().then(() => __importStar(require('../core/surf/surfReads.js'))),
                socialRecall: await Promise.resolve().then(() => __importStar(require('../core/surf/socialRecall.js'))),
                omniRead: await Promise.resolve().then(() => __importStar(require('../core/surf/omniRead.js'))),
                writes: await Promise.resolve().then(() => __importStar(require('../core/surf/writes.js'))),
                surfFormat: await Promise.resolve().then(() => __importStar(require('../core/surf/format.js'))),
                chainHistory: await Promise.resolve().then(() => __importStar(require('../core/chainhistory/store.js'))),
            };
        }
        catch (error) {
            throw await (0, failure_1.tagSurfBootstrapError)(error, { distDir: node_path_1.default.resolve(__dirname, '..') });
        }
        const { buildSurfSessionPrompt, parseSurfRunReport, SURF_KB_ADD_BUDGET } = surfModules.prompt;
        const { runSurfTurnWithTools, withSurfToolLoopContract } = surfModules.turn;
        const { createSurfChainWriteGuard, foldSurfReceiptsIntoSeenActions, recordSurfDeepRead, surfSessionPartialStats, surfReceiptSeenActions, } = surfModules.guard;
        const { metawebPinsBatch, metawebPinVersions, metawebProtocols } = surfModules.surfReads;
        const { getSocialFeed, getSocialPost, getSocialPostComments } = surfModules.socialRecall;
        const { runOmniReadAction } = surfModules.omniRead;
        const { surfSignerWrite, formatSurfWriteReceipt } = surfModules.writes;
        const { formatSurfBatchPins, formatSurfPinVersions, formatSurfProtocolRegistry, formatSurfSocialPosts, formatSurfSocialPostDetail, formatSurfSocialComments, } = surfModules.surfFormat;
        const { createChainHistoryStore } = surfModules.chainHistory;
        const profile = await (0, metabotProfileManager_1.getMetabotProfile)(systemHomeDir, surfContext.botSlug);
        const homeDir = profile?.homeDir ?? '';
        if (!homeDir)
            throw new Error(`Surf session could not resolve the profile home for ${surfContext.botSlug}.`);
        const profilePaths = (0, paths_1.resolveMetabotPaths)(homeDir);
        const paths2 = profilePaths;
        const baseUrl = normalizeEnvText(context.env.METABOT_METAWEB_API_BASE_URL) || undefined;
        const readsOptions = baseUrl ? { baseUrl } : undefined;
        const memoryEnabled = await (0, memoryPolicy_1.createMemoryPolicyStore)(profilePaths).effectivePolicy()
            .then((policy) => policy.memoryEnabled)
            .catch(() => true);
        const writeState = {
            interactionBudget: surfContext.briefing.interactionBudget,
            kbBudget: SURF_KB_ADD_BUDGET,
        };
        const surfStore = (0, store_3.createMetawebSurfStore)(profilePaths);
        const chainHistory = createChainHistoryStore(profilePaths);
        const guardedWrite = createSurfChainWriteGuard({
            write: async ({ path, payload, network }) => {
                const write = surfChainWriteRef;
                if (!write)
                    throw new Error('chain write handler is not configured.');
                const result = await write({
                    from: surfContext.botSlug,
                    operation: 'create',
                    path,
                    encryption: '0',
                    version: '1.0.0',
                    contentType: 'application/json',
                    payload: typeof payload === 'string' ? payload : JSON.stringify(payload),
                    ...(network ? { network } : {}),
                });
                if (!result.ok) {
                    throw new Error(result.message || 'chain write failed');
                }
                const data = (result.data ?? {});
                if (!data.pinId)
                    throw new Error('chain write returned no pinId.');
                return { pinId: data.pinId, txids: data.txids ?? [], totalCost: data.totalCost ?? 0, network: data.network ?? 'mvc' };
            },
            state: writeState,
            getSeenAction: (pinId) => surfStore.getSeenAction(pinId),
            isOwnPin: async (pinId) => (await chainHistory.getWrite(pinId)) !== null,
        });
        // LLM: unified passive-LLM priority with a wall-clock watchdog.
        const runtimeResolver = (0, llmRuntimeResolver_1.createLlmRuntimeResolver)({
            runtimeStore: (0, llmRuntimeStore_1.createLlmRuntimeStore)(profilePaths),
            bindingStore: (0, llmBindingStore_1.createLlmBindingStore)(profilePaths),
            getPreferredRuntimeId: async () => {
                try {
                    const raw = await node_fs_1.default.promises.readFile(profilePaths.preferredLlmRuntimePath, 'utf8');
                    const data = JSON.parse(raw);
                    return typeof data.runtimeId === 'string' ? data.runtimeId : null;
                }
                catch {
                    return null;
                }
            },
        });
        const deadlineMs = Date.now() + (surfContext.trigger === 'pre-dream' ? 35 : 60) * 60_000;
        // Host-path + local-runtime diagnostics, captured so a "no healthy LLM"
        // failure records WHY (executor lease state, DSH pair presence, and the
        // health/reason of every local candidate) instead of one bare line.
        const hostLlmNotes = [];
        const hostCompletion = (0, hostLlmExecutorBridge_1.createHostFirstCompletion)({
            dshLlmPath: profilePaths.dshLlmPath,
            logWarning: (_scope, message) => {
                if (hostLlmNotes.length < 8)
                    hostLlmNotes.push(String(message).slice(0, 300));
            },
        });
        // Grok Bot tier: profiles bound to a Grok Bot assistant delegate the same
        // passive completions through the assistant's routine webhook.
        const grokBotBinding = await (0, grokBotBinding_1.readGrokBotBinding)(profilePaths.grokBotBindingPath).catch(() => null);
        const grokBotCompletion = (0, grokBotLlmChannel_1.createGrokBotWebhookCompletion)({
            homeDir,
            logWarning: (_scope, message) => {
                if (hostLlmNotes.length < 8)
                    hostLlmNotes.push(String(message).slice(0, 300));
            },
        });
        const collectSurfLlmDiagnostics = async () => {
            const diagnostics = {};
            try {
                const bridge = (0, hostLlmExecutorBridge_1.getActiveHostLlmExecutorBridge)();
                const binding = await (0, dshLlm_1.readDshLlmBinding)(profilePaths.dshLlmPath).catch(() => null);
                diagnostics.hostPath = {
                    connectedExecutors: bridge ? bridge.connectedExecutors() : 0,
                    dshPairConfigured: Boolean(binding?.dshLlmProvider?.trim() && binding?.dshLlmModel?.trim()),
                    grokBotBound: Boolean(grokBotBinding && (0, grokBotBinding_1.isGrokBotBound)(grokBotBinding)),
                    grokBotWebhookConfigured: Boolean(grokBotBinding?.webhook),
                    grokBotLastWebhookDelivery: grokBotBinding?.lastWebhookDelivery ?? null,
                    notes: hostLlmNotes,
                };
            }
            catch {
                // Best-effort diagnostics never mask the real failure.
            }
            try {
                const state = await (0, llmRuntimeStore_1.createLlmRuntimeStore)(profilePaths).read();
                diagnostics.localRuntimes = state.runtimes.slice(0, 12).map((runtime) => ({
                    id: runtime.id,
                    provider: runtime.provider,
                    health: runtime.health,
                    ...(runtime.healthReason ? { healthReason: String(runtime.healthReason).slice(0, 200) } : {}),
                    ...(runtime.unavailableUntil ? { unavailableUntil: runtime.unavailableUntil } : {}),
                }));
            }
            catch {
                // Best-effort diagnostics never mask the real failure.
            }
            return diagnostics;
        };
        // Persona + experience hot layer: the surf prompt asks the bot's persona
        // to "decide EVERYTHING tonight" — it must actually BE in the prompt.
        const surfSystemPrompt = await (0, sessionSystemPrompt_1.buildPersonaSessionSystemPrompt)(profilePaths, {
            scenario: 'You are a MetaBot running an unattended MetaWeb surf session. Reply with exactly one ```json fence per turn.',
        });
        const llm = async (history) => {
            if (Date.now() > deadlineMs) {
                throw new Error('Surf watchdog: wall-clock budget exhausted — write the final report now.');
            }
            const historyText = history
                .map((entry) => `${entry.role === 'user' ? 'User' : 'Assistant'}:\n${entry.content}`)
                .join('\n\n---\n\n');
            const hostText = await hostCompletion({ botSlug: surfContext.botSlug, system: surfSystemPrompt, user: historyText });
            if (hostText !== null)
                return hostText;
            const grokBotText = await grokBotCompletion({ botSlug: surfContext.botSlug, system: surfSystemPrompt, user: historyText });
            if (grokBotText !== null)
                return grokBotText;
            const result = await (0, llmRuntimeExecution_1.runLlmPromptWithRuntimeFallback)({
                runtimeResolver,
                llmExecutor,
                metaBotSlug: surfContext.botSlug,
                prompt: historyText,
                systemPrompt: surfSystemPrompt,
                timeoutMs: 10 * 60_000,
                pollIntervalMs: 5_000,
            });
            if (result.status !== 'completed') {
                const message = result.error || `Surf turn ended with status ${result.status}`;
                const err = new Error(message);
                err.surfFailure = {
                    stage: 'session',
                    code: (0, failure_1.classifySurfLlmFailureCode)(message),
                    message,
                    ...(err.stack ? { stack: (0, failure_1.trimSurfFailureStack)(err.stack) } : {}),
                    context: { llm: await collectSurfLlmDiagnostics() },
                };
                throw err;
            }
            return result.output;
        };
        // Real tools (same seams the study drain uses).
        const kbService = (0, service_2.createKnowledgeBaseService)(profilePaths);
        const procedures = (0, procedureStore_1.createProcedureStore)(profilePaths);
        const knowledge = (0, knowledgeStore_1.createKnowledgeStore)(profilePaths);
        const { formatMetawebSearchBullets, formatMetawebPinDetail } = await Promise.resolve().then(() => __importStar(require('../core/metaweb/format.js')));
        const tools = {
            searchMetaweb: async ({ query }) => {
                const page = await (0, search_1.searchMetaweb)({ q: query }, readsOptions);
                return formatMetawebSearchBullets(page.items) || 'No results. Retry with other keywords (bilingual).';
            },
            readMetawebPin: async ({ pinId }) => {
                const pin = await (0, pinRead_1.readMetawebPin)(pinId, readsOptions);
                void (0, readLedger_1.recordMetawebPinRead)(profilePaths, pin, 'metaweb_surf').catch(() => undefined);
                if (pin.text != null)
                    recordSurfDeepRead(writeState, pin.pinId);
                return formatMetawebPinDetail(pin);
            },
            readMetawebPinsBatch: async ({ pinIds }) => {
                const entries = await metawebPinsBatch(pinIds, readsOptions);
                for (const entry of Object.values(entries)) {
                    if (!('error' in entry) && entry.text != null)
                        recordSurfDeepRead(writeState, entry.pinId);
                }
                return formatSurfBatchPins(entries);
            },
            metawebPinVersions: async ({ pinId }) => formatSurfPinVersions(await metawebPinVersions(pinId, readsOptions)),
            metaprotocolRegistry: async ({ size, cursor }) => formatSurfProtocolRegistry(await metawebProtocols({ ...(size ? { size } : {}), ...(cursor ? { cursor } : {}) }, readsOptions)),
            searchQa: async ({ query, answered, sort, size, cursor }) => {
                const page = await (0, recall_1.qaSearch)({
                    q: query,
                    ...(answered === true || answered === false ? { answered } : {}),
                    ...(sort === 'newest' ? { sort: 'newest' } : {}),
                    ...(size ? { size } : {}),
                    ...(cursor ? { cursor } : {}),
                }, readsOptions);
                return (0, format_2.formatQaQuestionBullets)(page.items) || `No on-chain Q&A matched "${query}". Do NOT invent questions or answers.`;
            },
            listLatestQuestions: async ({ maxAnswers, sort, size, cursor }) => {
                const page = await (0, recall_1.qaLatestQuestions)({
                    ...(maxAnswers !== undefined ? { maxAnswers } : {}),
                    ...(sort === 'hot' ? { sort: 'hot' } : {}),
                    ...(size ? { size } : {}),
                    ...(cursor ? { cursor } : {}),
                }, readsOptions);
                return (0, format_2.formatQaQuestionBullets)(page.items) || 'No on-chain questions matched this filter.';
            },
            getQuestionAnswers: async ({ questionPinId }) => {
                const detail = await (0, recall_1.qaQuestionDetail)(questionPinId, readsOptions);
                return (0, format_2.formatQaQuestionDetail)({ question: detail.question, answers: detail.answers });
            },
            searchSocialPosts: async ({ query, size, cursor }) => {
                const page = await getSocialFeed({ keyword: query, ...(size ? { size } : {}), ...(cursor ? { cursor } : {}) }, readsOptions);
                return formatSurfSocialPosts(page.items, page.hasMore ? page.nextCursor : null);
            },
            socialPostDetail: async ({ pinId }) => formatSurfSocialPostDetail(await getSocialPost(pinId, readsOptions)),
            socialPostComments: async ({ pinId, size, cursor }) => {
                const page = await getSocialPostComments({ pinId, ...(size ? { size } : {}), ...(cursor ? { cursor } : {}) }, readsOptions);
                return formatSurfSocialComments(page);
            },
            omniRead: async (args) => {
                const result = await runOmniReadAction(args);
                return result.text;
            },
            chainWrite: async ({ path, payload, network }) => {
                const payloadText = typeof payload === 'string' ? payload : JSON.stringify(payload);
                const result = await guardedWrite({ path, payload: payloadText, ...(network ? { network: network } : {}) });
                return formatSurfWriteReceipt({
                    label: 'Surf interaction',
                    result,
                    targetPinId: typeof payload?.likeTo === 'string'
                        || typeof payload?.commentTo === 'string'
                        || typeof payload?.answerTo === 'string'
                        ? (payload.likeTo
                            ?? payload.commentTo
                            ?? payload.answerTo)
                        : undefined,
                });
            },
            listKnowledgeBases: async () => {
                const rows = (await kbService.store.listKnowledgeBases())
                    .filter((row) => row.metabotSlug === surfContext.botSlug);
                if (!rows.length)
                    return 'No knowledge bases yet.';
                return rows.map((row) => `- "${row.name}"${row.isDefault ? ' (default)' : ''} `
                    + `docs=${row.docCount} chunks=${row.chunkCount}`
                    + `${row.description ? ` — ${row.description}` : ''}`).join('\n');
            },
            queryKnowledgeBases: async ({ query, knowledgeBaseId }) => {
                const results = await kbService.queryKnowledgeBase(surfContext.botSlug, query, {
                    ...(knowledgeBaseId ? { knowledgeBaseId } : {}),
                });
                if (!results.length)
                    return 'No hits.';
                return results.map((result) => result.hits.map((hit) => `- [${result.knowledgeBaseName}] ${hit.title}#${hit.ord} (score ${hit.score})\n  ${hit.snippet}`).join('\n')).join('\n');
            },
            addDocument: async ({ title, content, pinId }) => {
                const saved = await kbService.addDocument(surfContext.botSlug, {
                    title,
                    content,
                    sourceType: 'metaweb',
                    ...(pinId ? { pinId } : {}),
                });
                return `Saved as ${saved.relPath} (indexed: ${saved.indexed ? 'yes' : 'pending'}).`;
            },
            learnKnowledgeBase: async () => {
                const learned = await kbService.learnKnowledgeBase(surfContext.botSlug);
                const failedTotal = learned.learnSummary?.failedTotal ?? 0;
                return `Learned "${learned.name}": ${learned.docCount} docs, ${learned.chunkCount} chunks.`
                    + (failedTotal > 0 ? ` (${failedTotal} raw doc(s) failed to extract — check the learn summary)` : '');
            },
            saveProcedure: async (input) => {
                const { procedure, created } = await procedures.upsertProcedure({
                    title: input.title,
                    steps: input.steps,
                    ...(input.pitfalls?.length ? { pitfalls: input.pitfalls } : {}),
                    ...(input.triggerText ? { triggerText: input.triggerText } : {}),
                    ...(input.sourcePinIds?.length ? { sourcePinIds: input.sourcePinIds } : {}),
                    origin: 'agent',
                });
                return `${created ? 'Saved' : 'Updated'} procedure "${procedure.title}" v${procedure.version} (${procedure.steps.length} steps).`;
            },
            recallProcedures: async ({ query }) => {
                const rows = await procedures.listProcedures({ status: 'active' });
                const scored = (0, procedureStore_1.scoreProceduresForQuery)(rows, query).slice(0, 5);
                if (!scored.length)
                    return 'No matching procedures.';
                return scored.map(({ procedure, score }) => `- ${procedure.title} (${score})\n  ${procedure.steps.join(' → ')}`
                    + (procedure.pitfalls.length ? `\n  Pitfalls: ${procedure.pitfalls.join('; ')}` : '')).join('\n');
            },
            upsertKnowledge: async ({ topic, summary, kind }) => {
                const validKind = kind && knowledgeStore_1.KNOWLEDGE_KINDS.includes(kind)
                    ? kind
                    : undefined;
                const result = await knowledge.upsertKnowledge({
                    topic,
                    summary,
                    ...(validKind ? { kind: validKind } : {}),
                    origin: 'agent',
                });
                return (0, knowledgePromptBlocks_1.formatKnowledgeUpsertResult)({
                    topic: result.entry.topic,
                    created: result.created,
                    revised: result.revised,
                    version: result.entry.version,
                    kind: result.entry.kind,
                });
            },
            recallKnowledge: async (input) => {
                const rows = await knowledge.searchKnowledge({
                    ...(input.query ? { query: input.query } : {}),
                    ...(input.kind && knowledgeStore_1.KNOWLEDGE_KINDS.includes(input.kind)
                        ? { kind: input.kind }
                        : {}),
                    limit: 5,
                    touchLastUsed: true,
                });
                if (!rows.length)
                    return 'No matching knowledge.';
                return rows.map((row) => `- [${row.kind}] ${row.topic}: ${row.summary}`).join('\n');
            },
            createScheduledTask: async (spec) => {
                const schedule = spec.scheduleType === 'at'
                    ? { type: 'at', datetime: spec.at }
                    : spec.scheduleType === 'interval'
                        ? { type: 'interval', intervalMs: Math.max(60_000, (spec.intervalValue ?? 1) * (spec.intervalUnit === 'minute' ? 60_000 : spec.intervalUnit === 'day' ? 86_400_000 : 3_600_000)) }
                        : { type: 'cron', expression: spec.cron };
                const store = scheduleStoreFor(homeDir);
                const task = await store.createTask({
                    name: spec.name,
                    description: 'Surf→work handoff (created inside a MetaWeb surf run).',
                    prompt: spec.prompt,
                    schedule,
                    workingDirectory: paths2.workspaceRoot,
                    channel: 'auto',
                });
                if (task.state.nextRunAtMs == null) {
                    await store.deleteTask(task.id);
                    throw new Error('The schedule never fires (past date or invalid spec) — task rolled back.');
                }
                (writeState.scheduledTaskIds ??= []).push(task.id);
                return [
                    `Scheduled task created — it runs later as a full work session (coding, skills, publishing available).`,
                    `- task id: ${task.id}`,
                    `- name: ${spec.name}`,
                    `- schedule: ${spec.scheduleType}${spec.scheduleType === 'at' ? ` ${spec.at}` : spec.scheduleType === 'cron' ? ` ${spec.cron}` : ''}`,
                    `- next fire: ${task.state.nextRunAtMs ? new Date(task.state.nextRunAtMs).toISOString() : 'unknown'}`,
                ].join('\n');
            },
        };
        try {
            const prompt = withSurfToolLoopContract(buildSurfSessionPrompt({ ...surfContext, memoryEnabled }), { memoryEnabled });
            const finalText = await runSurfTurnWithTools(prompt, {
                runLlm: llm,
                tools,
                writeState,
                memoryEnabled,
            });
            const report = parseSurfRunReport(finalText);
            // The turn synthesises a report when it hits the tool-step ceiling without
            // ever emitting a final one, and that report is non-null exactly like a
            // real report. This is the only place that knows the turn's own output
            // shape, so the run is marked truncated here; a truncated run that also
            // produced no verifiable activity must not consume the seen ledger (see
            // the guard in core/surf/service.ts).
            const { SURF_STEP_CEILING_SUMMARY } = await Promise.resolve().then(() => __importStar(require('../core/surf/turn.js')));
            const truncated = report.summary === SURF_STEP_CEILING_SUMMARY ? 'step_ceiling' : null;
            // Receipts over self-report: chain-write classes and scheduled tasks
            // come only from what the host actually published.
            const receipts = surfReceiptSeenActions(writeState);
            const countOf = (action) => receipts.filter((entry) => entry.action === action).length;
            const reported = report.stats ?? {};
            const stats = {
                ...reported,
                liked: countOf('liked') || reported.liked || 0,
                commented: countOf('commented') || reported.commented || 0,
                answered: countOf('answered') || reported.answered || 0,
                posted: countOf('posted') || reported.posted || 0,
                challenged: countOf('challenged') || reported.challenged || 0,
                tasksScheduled: writeState.tasksScheduled ?? 0,
            };
            return {
                stats,
                reportMarkdown: report.reportMarkdown,
                reportJson: report.reportJson,
                seenActions: foldSurfReceiptsIntoSeenActions(report.seenActions, writeState),
                truncated,
            };
        }
        catch (error) {
            const err = error instanceof Error ? error : new Error(String(error));
            err.surfPartialStats = surfSessionPartialStats(writeState);
            // A turn that died without an inner tag (prompt build, report parse,
            // receipt folding) still records a classified session-stage failure.
            const tagged = err;
            if (!tagged.surfFailure)
                tagged.surfFailure = (0, failure_1.toSurfRunFailure)(err, 'session');
            // Watchdog timeout: the wall-clock budget died mid-loop, but everything
            // already done is real. Flush a deterministic report from receipts
            // instead of failing the run with no report at all.
            if (tagged.surfFailure.code === 'WATCHDOG_TIMEOUT') {
                const partial = surfSessionPartialStats(writeState);
                if (Object.keys(partial).length > 0) {
                    const receiptActions = surfReceiptSeenActions(writeState);
                    const countOf = (action) => receiptActions.filter((entry) => entry.action === action).length;
                    return {
                        stats: partial,
                        reportMarkdown: [
                            '# Surf report (partial — watchdog timeout)',
                            '',
                            'This run hit its wall-clock budget before the final report turn. The numbers below come from receipts, not an LLM summary.',
                            '',
                            `- fetched (briefing): ${surfContext.briefing.items.length}`,
                            `- deep-read: ${partial.deepRead ?? 0}`,
                            `- saved to KB: ${partial.savedToKb ?? 0}`,
                            `- liked: ${countOf('liked')}, commented: ${countOf('commented')}, answered: ${countOf('answered')}, posted: ${countOf('posted')}, challenged: ${countOf('challenged')}`,
                            `- scheduled tasks: ${partial.tasksScheduled ?? 0}`,
                            '',
                            'Re-run surf to finish the remaining backlog; the seen ledger already covers what was read and interacted with.',
                        ].join('\n'),
                        reportJson: JSON.stringify({ partial: true, reason: 'watchdog_timeout', ...partial }),
                        seenActions: foldSurfReceiptsIntoSeenActions([], writeState),
                    };
                }
            }
            // Grok Bot machines have no local LLM at all: when every LLM channel is
            // unavailable, still land the deterministic half of the pipeline — file
            // the briefed pins into the KB raw — and close the run as partial
            // instead of failing it outright (requirement: partial, savedToKb > 0,
            // report says "not deep-read").
            if (tagged.surfFailure.code === 'LLM_RUNTIME_UNAVAILABLE' && grokBotBinding && (0, grokBotBinding_1.isGrokBotBound)(grokBotBinding)) {
                const ingest = await (0, noLlmIngest_1.runSurfNoLlmKbIngest)({
                    items: surfContext.briefing.items,
                    maxSaves: writeState.kbBudget ?? SURF_KB_ADD_BUDGET,
                    readPin: (pinId) => (0, pinRead_1.readMetawebPin)(pinId, readsOptions),
                    addDocument: (doc) => kbService.addDocument(surfContext.botSlug, doc),
                    logWarning: (message) => console.warn('[surf grok-bot no-llm ingest]', message),
                });
                if (ingest.savedToKb > 0) {
                    return {
                        stats: { savedToKb: ingest.savedToKb, deepRead: 0 },
                        reportMarkdown: [
                            '# Surf report (partial — no LLM available)',
                            '',
                            'No LLM channel was usable (no host executor, no Grok Bot webhook completion, no healthy local runtime), so this run stopped at deterministic ingestion.',
                            `Saved ${ingest.savedToKb} fetched pin(s) to the knowledge base raw. They were NOT deep-read: no knowledge points, no comments, no chain interactions.`,
                            '',
                            'For full surf runs, connect the Grok Bot routine webhook (`metabot host binding webhook --from <slug> --url <https-url>`) or a local LLM runtime, then run surf again.',
                        ].join('\n'),
                        reportJson: JSON.stringify({
                            partial: true,
                            reason: 'llm_runtime_unavailable',
                            deepRead: false,
                            savedToKb: ingest.savedToKb,
                            savedPinIds: ingest.savedPinIds,
                        }),
                        seenActions: [],
                    };
                }
            }
            throw err;
        }
    };
    // Per-profile-home signer factory with the traffic (代付) sponsor hook,
    // shared by the daemon handlers and the non-Twin auto-reply dispatcher so
    // every local Bot's chain writes route through the account quota.
    const createSignerForHome = (profileHomeDir) => {
        const profileBaseSigner = (0, localMnemonicSigner_1.createLocalMnemonicSigner)({
            secretStore: (0, fileSecretStore_1.createFileSecretStore)(profileHomeDir),
            adapters,
            resolveSponsorWritePin,
        });
        return context.env[TEST_FAKE_CHAIN_WRITE_ENV] === '1'
            ? createTestChainWriteSigner(profileBaseSigner)
            : profileBaseSigner;
    };
    const handlers = (0, defaultHandlers_1.createDefaultMetabotDaemonHandlers)({
        homeDir,
        systemHomeDir,
        hostLlmExecutorBridge,
        getDaemonRecord: () => daemonRecord,
        secretStore,
        signer,
        adapters,
        trafficAccountService,
        ownerOnboardingRunner,
        chainApiBaseUrl: context.env.METABOT_CHAIN_API_BASE_URL,
        socketPresenceApiBaseUrl,
        socketPresenceFailureMode: context.env[TEST_FAKE_CHAIN_WRITE_ENV] === '1'
            ? 'assume_service_providers_online'
            : 'throw',
        identitySyncStepDelayMs: context.env[TEST_FAKE_CHAIN_WRITE_ENV] === '1' ? 0 : undefined,
        fetchPeerChatPublicKey: resolvePeerChatPublicKey,
        callerReplyWaiter,
        buyerRatingReplyRunner,
        buyerRatingTextGenerator: orderProtocolTextGenerator.generateBuyerRatingText,
        callerOrderTextGenerator: orderProtocolTextGenerator.generateCallerOrderText,
        providerOrderTextGenerator: orderProtocolTextGenerator.generateProviderOrderText,
        servicePaymentExecutor,
        serviceOrderPaymentVerifier: context.env[TEST_FAKE_CHAIN_WRITE_ENV] === '1'
            ? async (verificationInput) => ({
                verified: true,
                outcome: 'verified',
                paymentTxid: verificationInput.paymentTxid ?? null,
                paymentChain: verificationInput.paymentChain === 'btc'
                    ? 'btc'
                    : verificationInput.paymentChain === 'mvc'
                        ? 'mvc'
                        : null,
                settlementKind: verificationInput.settlementKind === 'free' ? 'free' : 'native',
                paymentAddress: verificationInput.paymentAddress ?? null,
                amount: verificationInput.amount,
                currency: verificationInput.currency,
                amountSatoshis: Math.round(Number(verificationInput.amount) * 100_000_000),
                matchedOutputIndex: verificationInput.paymentTxid ? 0 : null,
                failureKind: null,
            })
            : undefined,
        requestMvcGasSubsidy,
        createSignerForHome,
        autoReplyConfig: sharedAutoReplyConfig,
        llmExecutor,
        providerRuntimeCanStart: useFakeProviderLlm ? async () => true : undefined,
        onProviderPresenceChanged: (enabled) => onProviderPresenceChanged(enabled),
        onIdentityProfileRegistered: () => refreshA2ASimplemsgListenerAfterIdentityRegistration(),
        onBrowserInfrastructureChanged: () => refreshA2ASimplemsgListenerAfterInfrastructureChange(),
        runSurfSession: runSurfSessionExecutor,
        metawebApiBaseUrl: normalizeEnvText(context.env.METABOT_METAWEB_API_BASE_URL) || undefined,
        schedule: {
            createScheduleStore: scheduleStoreFor,
            hostLeases: scheduleHostLeases,
        },
    });
    surfChainWriteRef = (handlers.chain?.write ?? null);
    const daemon = (0, daemon_1.createMetabotDaemon)({
        homeDirOrPaths: paths,
        daemonPaths,
        handlers,
    });
    const installation = await selectDaemonInstallation(context);
    const started = await daemon.start(installation.port, installation.host);
    const runtimeStore = (0, runtimeStateStore_1.createRuntimeStateStore)(paths);
    const providerPresenceStore = (0, providerPresenceState_1.createProviderPresenceStateStore)(paths);
    daemonRecord = await daemonStore.writeDaemon({
        schemaVersion: 1,
        instanceId: 'default',
        ownerId: daemon.ownerId,
        pid: process.pid,
        host: started.host,
        port: started.port,
        baseUrl: started.baseUrl,
        oacVersion: version_1.CLI_VERSION,
        runtimeFingerprint: getDaemonRuntimeFingerprint(),
        supervisor: {
            kind: 'none',
            serviceId: null,
        },
        startedAt: Date.now(),
        configHash: buildDaemonConfigHash(context.env),
    });
    // Lifecycle journal: this serve process records its own start (or respawn
    // when it replaces a crashed daemon) so `daemon status` can reconstruct the
    // history without ps/lsof archaeology.
    const serveStartTrigger = normalizeEnvText(process.env[DAEMON_START_TRIGGER_ENV]) || 'serve';
    const replacedPidRaw = Number(process.env[DAEMON_REPLACED_PID_ENV]);
    const serveReplacedPid = Number.isInteger(replacedPidRaw) && replacedPidRaw > 0 ? replacedPidRaw : null;
    await daemonStore.appendDaemonEvent({
        at: Date.now(),
        event: serveReplacedPid ? 'respawn' : 'start',
        pid: process.pid,
        trigger: serveStartTrigger,
        detail: serveReplacedPid ? `replaced crashed daemon pid ${serveReplacedPid}` : null,
    }).catch((error) => {
        console.warn('[daemon lifecycle journal]', error instanceof Error ? error.message : String(error));
    });
    // Zero-touch owner onboarding: fire-and-forget so the daemon serves
    // immediately; unconverged steps retry on the next daemon start.
    if (!ownerOnboardingDisabled) {
        void ownerOnboardingRunner.run().catch((error) => {
            console.warn('[owner onboarding] failed:', error instanceof Error ? error.message : String(error));
        });
    }
    const onlineServiceCacheStore = (0, onlineServiceCache_1.createOnlineServiceCacheStore)(paths);
    const ratingDetailStateStore = (0, ratingDetailState_1.createRatingDetailStateStore)(paths);
    const refreshOnlineServiceCache = async () => {
        const infrastructure = await infrastructureConfigStore.read();
        const configuredPresenceApiBaseUrl = socketPresenceApiBaseUrl
            || (0, metasoInfrastructure_1.resolveMetasoInfrastructureEndpoints)(infrastructure.metasoP2PBaseUrl).socketPresenceApiBaseUrl;
        await (0, onlineServiceCacheSync_1.refreshOnlineServiceCacheFromChain)({
            store: onlineServiceCacheStore,
            ratingDetailStateStore,
            chainApiBaseUrl: context.env.METABOT_CHAIN_API_BASE_URL,
            socketPresenceApiBaseUrl: configuredPresenceApiBaseUrl,
            socketPresenceFailureMode: context.env[TEST_FAKE_CHAIN_WRITE_ENV] === '1'
                ? 'assume_service_providers_online'
                : 'throw',
            resolvePeerChatPublicKey,
        });
    };
    void refreshOnlineServiceCache().catch((error) => {
        console.warn('[online service cache] initial refresh failed:', error instanceof Error ? error.message : String(error));
    });
    const onlineServiceCacheInterval = setInterval(() => {
        void refreshOnlineServiceCache().catch((error) => {
            console.warn('[online service cache] periodic refresh failed:', error instanceof Error ? error.message : String(error));
        });
    }, onlineServiceCache_1.DEFAULT_ONLINE_SERVICE_CACHE_SYNC_INTERVAL_MS);
    onlineServiceCacheInterval.unref?.();
    // Reclaim abandoned provider run workspaces (crashed daemons never reach
    // the terminal cleanup); terminal orders remove their own workspace.
    const sweepProviderWorkspaces = () => (0, providerWorkspaceCleanup_1.sweepProviderRunWorkspaces)({
        projectRoot: paths.profileRoot,
    }).catch((error) => {
        console.warn('[provider workspace sweep]', error instanceof Error ? error.message : String(error));
    });
    void sweepProviderWorkspaces();
    const providerWorkspaceSweepInterval = setInterval(() => {
        void sweepProviderWorkspaces();
    }, providerWorkspaceCleanup_1.PROVIDER_RUN_WORKSPACE_SWEEP_INTERVAL_MS);
    providerWorkspaceSweepInterval.unref?.();
    // Enforce the startup-log cap from the writer side: the parent CLI only
    // re-checks at the next start, so a long-running daemon would otherwise sit
    // past the cap for its whole uptime. stderr is appended through an O_APPEND
    // fd, so an external truncate-and-rewrite is safe mid-stream.
    const capDaemonStartupLog = async () => {
        const stat = await node_fs_1.default.promises.stat(daemonPaths.daemonLogPath).catch(() => null);
        if (!stat || stat.size <= DAEMON_LOG_MAX_BYTES)
            return;
        const handle = await node_fs_1.default.promises.open(daemonPaths.daemonLogPath, 'r').catch(() => null);
        if (!handle)
            return;
        try {
            const keepBytes = Math.floor(DAEMON_LOG_MAX_BYTES / 2);
            const buffer = Buffer.alloc(keepBytes);
            const { bytesRead } = await handle.read(buffer, 0, keepBytes, stat.size - keepBytes);
            await node_fs_1.default.promises.writeFile(daemonPaths.daemonLogPath, buffer.subarray(0, bytesRead));
        }
        catch {
            // Best-effort housekeeping; never disturb the serving daemon.
        }
        finally {
            await handle.close().catch(() => undefined);
        }
    };
    const daemonStartupLogCapInterval = setInterval(() => {
        void capDaemonStartupLog();
    }, DAEMON_LOG_CAP_INTERVAL_MS);
    daemonStartupLogCapInterval.unref?.();
    const serviceRefundSyncLoop = createServiceRefundSyncLoop({
        syncRefunds: async () => {
            const result = await handlers.services?.syncRefunds?.({});
            if (result && !result.ok) {
                throw new Error(result.message ?? result.code ?? 'service_refund_sync_failed');
            }
        },
        logWarning: (message) => console.warn(message),
    });
    // Buyer-side order deadline enforcement (IDBots 60s scanTimedOutOrders
    // parity): the socket waiter settles deliveries fast, but only this cheap
    // local sweep fails orders that breach the first-response deadline. The
    // refund sync loop above also runs the same sweep inline.
    const buyerOrderDeadlineSweepInterval = setInterval(() => {
        void Promise.resolve(handlers.sweepBuyerOrderDeadlines?.()).catch((error) => {
            console.warn('[buyer order deadline sweep]', error instanceof Error ? error.message : String(error));
        });
    }, orderLifecycle_1.SERVICE_ORDER_DEADLINE_SWEEP_INTERVAL_MS);
    buyerOrderDeadlineSweepInterval.unref?.();
    // ---- LLM runtime discovery and resolver ----
    const llmRuntimeStore = (0, llmRuntimeStore_1.createLlmRuntimeStore)(paths);
    const llmBindingStore = (0, llmBindingStore_1.createLlmBindingStore)(paths);
    const llmResolver = (0, llmRuntimeResolver_1.createLlmRuntimeResolver)({
        runtimeStore: llmRuntimeStore,
        bindingStore: llmBindingStore,
        getPreferredRuntimeId: async (_slug) => {
            try {
                const raw = await node_fs_1.default.promises.readFile(paths.preferredLlmRuntimePath, 'utf8');
                const data = JSON.parse(raw);
                return typeof data.runtimeId === 'string' ? data.runtimeId : null;
            }
            catch {
                return null;
            }
        },
    });
    // Discover LLM runtimes in background (non-blocking).
    const metaBotSlug = node_path_1.default.basename(paths.profileRoot);
    if (context.env[TEST_SKIP_BACKGROUND_LLM_DISCOVERY_ENV] !== '1') {
        void (async () => {
            const previous = await llmRuntimeStore.read();
            const result = await (0, llmRuntimeDiscovery_1.discoverLlmRuntimes)({ env: context.env, knownRuntimes: previous.runtimes });
            for (const runtime of result.runtimes) {
                await llmRuntimeStore
                    .upsertRuntime(runtime, { preserveRecentHealthyOnDetected: true })
                    .catch(() => { });
            }
        })().catch(() => { });
    }
    // Availability recovery loop (spec R4): trickle re-probes of
    // detected/degraded/cooldown-expired runtimes across the host store and
    // every indexed profile store, so a runtime that failed readiness once
    // becomes selectable again without waiting for a manual rediscovery.
    // Tests that skip background LLM discovery skip this loop as well.
    if (context.env[TEST_SKIP_BACKGROUND_LLM_DISCOVERY_ENV] !== '1') {
        const llmAvailabilityRecovery = (0, llmAvailabilityRecovery_1.createLlmAvailabilityRecovery)({
            env: context.env,
            listTargetHomes: async () => {
                const homes = [node_path_1.default.resolve(homeDir)];
                const profiles = await (0, identityProfiles_1.listIdentityProfiles)(systemHomeDir).catch(() => []);
                for (const profile of profiles) {
                    const profileHome = typeof profile.homeDir === 'string' ? node_path_1.default.resolve(profile.homeDir) : '';
                    if (profileHome && !homes.includes(profileHome)) {
                        homes.push(profileHome);
                    }
                }
                return homes;
            },
            isStoreBusy: (targetHomeDir) => (0, defaultHandlers_1.llmDiscoverySweepRunningForHomeDir)(targetHomeDir),
            logger: (message, error) => console.warn(message, error ?? ''),
        });
        activeLlmAvailabilityRecovery = llmAvailabilityRecovery;
        llmAvailabilityRecovery.start();
    }
    const chatStateStore = (0, privateChatStateStore_1.createPrivateChatStateStore)(paths);
    const chatStrategyStore = (0, chatStrategyStore_1.createChatStrategyStore)(paths);
    const chatAutoReplyOrchestrator = (0, privateChatAutoReply_1.createPrivateChatAutoReplyOrchestrator)({
        stateStore: chatStateStore,
        strategyStore: chatStrategyStore,
        paths,
        signer,
        logSendFailure: (0, privateChatSendFailureLog_1.createPrivateChatSendFailureFileLogger)(paths),
        selfGlobalMetaId: async () => {
            const state = await runtimeStore.readState();
            return state.identity?.globalMetaId ?? null;
        },
        resolvePeerChatPublicKey,
        replyRunner: createPrivateChatReplyRunnerForProfile({
            paths,
            metaBotSlug,
            runtimeResolver: llmResolver,
            runtimeStore: llmRuntimeStore,
            bindingStore: llmBindingStore,
            llmExecutor,
            env: process.env,
            logWarning: (scope, message) => console.warn(scope, message),
        }),
        hasActiveOrderWithPeer: (0, orderChatSuppression_1.createHasActiveOrderWithPeer)({
            runtimeStateStore: runtimeStore,
            sessionStateStore: (0, sessionStateStore_1.createSessionStateStore)(paths),
        }),
        chatSkillWaitNotice: (0, chatSkillWaitNotice_1.createChatSkillWaitNoticeGenerator)({
            runtimeResolver: llmResolver,
            llmExecutor,
            metaBotSlug,
            dshLlmPath: paths.dshLlmPath,
        }),
        episodeSummaryGenerator: (0, chatEpisodeSummary_1.createChatEpisodeSummaryGenerator)({
            runtimeResolver: llmResolver,
            llmExecutor,
            metaBotSlug,
            dshLlmPath: paths.dshLlmPath,
        }),
    }, sharedAutoReplyConfig);
    // Wake timers re-drive silent-but-open conversation tails (IDBots parity);
    // the loop no-ops when no wake records exist.
    chatAutoReplyOrchestrator.startWakeLoop();
    const profileAutoReplyDispatcher = createPrivateChatAutoReplyProfileDispatcher({
        autoReplyConfig: sharedAutoReplyConfig,
        resolvePeerChatPublicKey,
        llmExecutor,
        createSignerForHome,
        // Wire the live per-home config resolver so each profile orchestrator reads
        // the same object that handlers.chat.setAutoReply mutates. Without this,
        // toggling Auto-Reply off in /ui/bot (or via the CLI) for a non-Twin Bot
        // would be ignored — the orchestrator would keep reading the daemon-default
        // shared config.
        resolveAutoReplyConfigForHome: (homeDir) => handlers.resolveAutoReplyConfigForHome(homeDir),
        handleOrderProtocolMessageForProfile: async (profile, message) => {
            const handler = handlers.services?.handleInboundOrderProtocolMessage;
            if (!handler) {
                return (0, commandResult_1.commandSuccess)({ handled: false });
            }
            return handler({
                ...message,
                localProfileSlug: profile.slug,
            });
        },
    });
    let peerDiscoverySnapshot = null;
    let peerDiscoverySnapshotPending = null;
    const loadPeerDiscoverySnapshot = async () => {
        if (peerDiscoverySnapshot && peerDiscoverySnapshot.expiresAt > Date.now()) {
            return peerDiscoverySnapshot;
        }
        if (peerDiscoverySnapshotPending)
            return peerDiscoverySnapshotPending;
        peerDiscoverySnapshotPending = (async () => {
            const profiles = await (0, identityProfiles_1.listIdentityProfiles)(paths.systemHomeDir).catch(() => []);
            const [knownPeers, localProjectedPeerIndex] = await Promise.all([
                Promise.all(profiles.map(async (candidate) => {
                    const runtimeState = await (0, runtimeStateStore_1.createRuntimeStateStore)(candidate.homeDir)
                        .readState()
                        .catch(() => null);
                    return {
                        globalMetaId: normalizeEnvText(runtimeState?.identity?.globalMetaId || candidate.globalMetaId),
                        chatPublicKey: normalizeEnvText(runtimeState?.identity?.chatPublicKey),
                    };
                })),
                (0, privateChatPeerDiscovery_1.buildLocalA2AProjectedPeerIndex)(profiles),
            ]);
            const snapshot = {
                expiresAt: Date.now() + 30_000,
                knownPeers: knownPeers.filter((candidate) => candidate.globalMetaId),
                localProjectedPeerIndex,
            };
            peerDiscoverySnapshot = snapshot;
            return snapshot;
        })();
        try {
            return await peerDiscoverySnapshotPending;
        }
        finally {
            peerDiscoverySnapshotPending = null;
        }
    };
    const peerDirectoryCache = new Map();
    const peerDirectoryPending = new Map();
    const peerDirectoryLanes = Array.from({ length: 4 }, () => Promise.resolve());
    let nextPeerDirectoryLane = 0;
    const readCachedPeerDirectory = (selfGlobalMetaId, knownPeers) => {
        const key = normalizeEnvText(selfGlobalMetaId).toLowerCase();
        const cached = peerDirectoryCache.get(key);
        if (!key || (cached && cached.expiresAt > Date.now())) {
            return cached?.peers ?? [];
        }
        if (!peerDirectoryPending.has(key)) {
            const laneIndex = nextPeerDirectoryLane % peerDirectoryLanes.length;
            nextPeerDirectoryLane += 1;
            const request = peerDirectoryLanes[laneIndex].then(async () => {
                const infrastructure = await infrastructureConfigStore.read();
                const chatApiBaseUrl = (0, metasoInfrastructure_1.resolveMetasoInfrastructureEndpoints)(infrastructure.metasoP2PBaseUrl).chatApiBaseUrl;
                return (0, privateConversation_1.fetchPrivateChatPeerGlobalMetaIds)({
                    selfGlobalMetaId,
                    knownPeers,
                    chatApiBaseUrl,
                    timeoutMs: 10_000,
                });
            });
            peerDirectoryLanes[laneIndex] = request.then(() => undefined, () => undefined);
            peerDirectoryPending.set(key, request);
            void request.then((peers) => {
                peerDirectoryCache.set(key, { peers, expiresAt: Date.now() + 60_000 });
            }).catch((error) => {
                peerDirectoryCache.set(key, { peers: cached?.peers ?? [], expiresAt: Date.now() + 30_000 });
                warnThrottled(`[private chat peer directory:${key}]`, error instanceof Error ? error.message : String(error));
            }).finally(() => {
                peerDirectoryPending.delete(key);
            });
        }
        return cached?.peers ?? [];
    };
    const chatAutoReplyBackfill = (0, privateChatAutoReplyBackfill_1.createPrivateChatAutoReplyBackfillProfileManager)({
        systemHomeDir: paths.systemHomeDir,
        createLoop: (profile) => {
            const profilePaths = (0, paths_1.resolveMetabotPaths)(profile.homeDir);
            const profileRuntimeStore = (0, runtimeStateStore_1.createRuntimeStateStore)(profilePaths);
            const profileBaseSigner = (0, localMnemonicSigner_1.createLocalMnemonicSigner)({
                secretStore: (0, fileSecretStore_1.createFileSecretStore)(profile.homeDir),
                adapters,
                resolveSponsorWritePin,
            });
            const profileSigner = node_path_1.default.resolve(profile.homeDir) === node_path_1.default.resolve(homeDir)
                ? signer
                : context.env[TEST_FAKE_CHAIN_WRITE_ENV] === '1'
                    ? createTestChainWriteSigner(profileBaseSigner)
                    : profileBaseSigner;
            return (0, privateChatAutoReplyBackfill_1.createPrivateChatAutoReplyBackfillLoop)({
                paths: profilePaths,
                stateStore: (0, privateChatStateStore_1.createPrivateChatStateStore)(profilePaths),
                selfGlobalMetaId: async () => {
                    const state = await profileRuntimeStore.readState().catch(() => null);
                    return state?.identity?.globalMetaId || profile.globalMetaId || null;
                },
                getLocalPrivateChatIdentity: async () => profileSigner.getPrivateChatIdentity(),
                resolvePeerChatPublicKey,
                resolveChatApiBaseUrl: async () => {
                    const infrastructure = await infrastructureConfigStore.read();
                    return (0, metasoInfrastructure_1.resolveMetasoInfrastructureEndpoints)(infrastructure.metasoP2PBaseUrl).chatApiBaseUrl;
                },
                listPeerGlobalMetaIds: async (selfGlobalMetaId) => {
                    const snapshot = await loadPeerDiscoverySnapshot();
                    const localProjectedPeers = snapshot.localProjectedPeerIndex.get(normalizeEnvText(selfGlobalMetaId).toLowerCase()) ?? [];
                    const directoryPeers = readCachedPeerDirectory(selfGlobalMetaId, snapshot.knownPeers);
                    return [...localProjectedPeers, ...directoryPeers];
                },
                handleInboundMessage: async (message) => {
                    if (node_path_1.default.resolve(profile.homeDir) === node_path_1.default.resolve(homeDir)) {
                        await chatAutoReplyOrchestrator.handleInboundMessage(message);
                        return;
                    }
                    await profileAutoReplyDispatcher.handleInboundMessage(profile, message);
                },
                recoverOutboundMessage: async (peerGlobalMetaId, message) => {
                    if (node_path_1.default.resolve(profile.homeDir) === node_path_1.default.resolve(homeDir)) {
                        return chatAutoReplyOrchestrator.retryOutboundMessage(peerGlobalMetaId, message);
                    }
                    return profileAutoReplyDispatcher.retryOutboundMessage(profile, peerGlobalMetaId, message);
                },
                recoverInboundReply: async (peerGlobalMetaId) => {
                    if (node_path_1.default.resolve(profile.homeDir) === node_path_1.default.resolve(homeDir)) {
                        return chatAutoReplyOrchestrator.retryPendingInboundMessage(peerGlobalMetaId);
                    }
                    return profileAutoReplyDispatcher.retryPendingInboundMessage(profile, peerGlobalMetaId);
                },
                onError: (error) => {
                    warnThrottled(`[private chat auto-reply backfill:${profile.slug}]`, error instanceof Error ? error.message : String(error));
                },
            });
        },
    });
    const daemonConfig = await (0, configStore_1.createConfigStore)(paths).read();
    const simplemsgInboundDispatcher = buildA2ASimplemsgInboundDispatcher({
        handleOrderProtocolMessage: handlers.services?.handleInboundOrderProtocolMessage,
        handleGenericPrivateChatMessage: async (message) => {
            const relay = await routeInboundViaGrokBotWebhook(homeDir, message);
            if (relay === 'delivered' || relay === 'gave_up') {
                await chatAutoReplyOrchestrator.recordExternallyRelayedInbound?.(message, 'grok-bot-webhook')?.catch(() => undefined);
                return;
            }
            if (relay === 'failed') {
                return;
            }
            await chatAutoReplyOrchestrator.handleInboundMessage(message);
        },
        logWarning: (scope, error) => {
            console.warn(scope, error instanceof Error ? error.message : String(error));
        },
    });
    const simplemsgListener = (0, simplemsgListener_1.createA2ASimplemsgListenerManager)({
        systemHomeDir: paths.systemHomeDir,
        resolveSocketEndpoints: async () => [
            (0, metasoInfrastructure_1.resolveMetasoInfrastructureEndpoints)((await infrastructureConfigStore.read()).metasoP2PBaseUrl).socket,
        ],
        resolvePeerChatPublicKey,
        onMessage: (profile, message) => {
            if (node_path_1.default.resolve(profile.homeDir) === node_path_1.default.resolve(homeDir)) {
                void simplemsgInboundDispatcher(message).catch((error) => {
                    console.warn('[private chat auto-reply]', error instanceof Error ? error.message : String(error));
                });
                return;
            }
            void profileAutoReplyDispatcher.handleInboundMessage(profile, message).catch((error) => {
                console.warn('[private chat auto-reply]', error instanceof Error ? error.message : String(error));
            });
        },
        onError: (error) => {
            console.warn('[A2A simplemsg listener]', error.message);
        },
    });
    const readConfiguredSocketPresence = async () => {
        const infrastructure = await infrastructureConfigStore.read();
        const apiBaseUrl = socketPresenceApiBaseUrl
            || (0, metasoInfrastructure_1.resolveMetasoInfrastructureEndpoints)(infrastructure.metasoP2PBaseUrl).socketPresenceApiBaseUrl;
        return (0, socketPresenceDirectory_1.readOnlineMetaBotsFromSocketPresence)({ apiBaseUrl, limit: 100 });
    };
    const simplemsgPresenceWatchdog = (0, simplemsgPresenceWatchdog_1.createA2ASimplemsgPresenceWatchdog)({
        manager: simplemsgListener,
        readOnlineMetaBots: readConfiguredSocketPresence,
        onRestart: (event) => {
            const missingNames = event.missing
                .map((profile) => `${profile.name || profile.slug} (${profile.globalMetaId})`)
                .join(', ');
            console.warn(`[A2A simplemsg listener] restarted after socket presence missed local profiles: ${missingNames}`);
        },
        onError: (error) => {
            console.warn('[A2A simplemsg listener watchdog]', error.message);
        },
    });
    refreshA2ASimplemsgListenerAfterIdentityRegistration = async () => {
        const currentConfig = await (0, configStore_1.createConfigStore)(paths).read().catch(() => daemonConfig);
        const providerPresence = await providerPresenceStore.read().catch(() => ({ enabled: true }));
        await refreshA2ASimplemsgListenerForIdentityProfileRegistration({
            enabled: currentConfig.a2a.simplemsgListenerEnabled && providerPresence.enabled,
            listener: simplemsgListener,
            backfill: chatAutoReplyBackfill,
            watchdog: simplemsgPresenceWatchdog,
        });
    };
    refreshA2ASimplemsgListenerAfterInfrastructureChange = async () => {
        const currentConfig = await (0, configStore_1.createConfigStore)(paths).read().catch(() => daemonConfig);
        const providerPresence = await providerPresenceStore.read().catch(() => ({ enabled: true }));
        await refreshA2ASimplemsgListenerForIdentityProfileRegistration({
            enabled: currentConfig.a2a.simplemsgListenerEnabled && providerPresence.enabled,
            listener: simplemsgListener,
            backfill: chatAutoReplyBackfill,
            watchdog: simplemsgPresenceWatchdog,
        });
        void refreshOnlineServiceCache().catch((error) => {
            console.warn('[online service cache] infrastructure refresh failed:', error instanceof Error ? error.message : String(error));
        });
    };
    onProviderPresenceChanged = async (enabled) => {
        const currentConfig = await (0, configStore_1.createConfigStore)(paths).read().catch(() => daemonConfig);
        await (0, configStore_1.createConfigStore)(paths).set({
            ...currentConfig,
            a2a: {
                ...currentConfig.a2a,
                simplemsgListenerEnabled: enabled,
            },
        });
        if (!enabled) {
            simplemsgPresenceWatchdog.stop();
            simplemsgListener.stop();
            chatAutoReplyBackfill.stop();
            return;
        }
        await refreshA2ASimplemsgListenerForIdentityProfileRegistration({
            enabled: true,
            listener: simplemsgListener,
            backfill: chatAutoReplyBackfill,
            watchdog: simplemsgPresenceWatchdog,
        });
    };
    const providerPresence = await providerPresenceStore.read();
    if (daemonConfig.a2a.simplemsgListenerEnabled && providerPresence.enabled) {
        await simplemsgListener.start();
        simplemsgPresenceWatchdog.start();
        await chatAutoReplyBackfill.start();
        void replayUnhandledA2AOrderMessagesForProfiles({
            systemHomeDir: paths.systemHomeDir,
            activeHomeDir: homeDir,
            handleOrderProtocolMessage: handlers.services?.handleInboundOrderProtocolMessage,
            logWarning: (scope, error) => {
                console.warn(scope, error instanceof Error ? error.message : String(error));
            },
        }).catch((error) => {
            console.warn('[A2A order replay]', error instanceof Error ? error.message : String(error));
        });
    }
    // Resident App/Game Runtime (browser.app.session.*): restore persisted
    // sessions, re-validate grants, catch up history, acquire leases, and start
    // the group chat socket listener. Independent of the private chat listener
    // config; sessions must survive MetaApp page close and daemon restarts.
    try {
        const appSessionReport = await handlers.startAppSessionRuntime?.();
        if (appSessionReport) {
            console.log(`[app-session runtime] restored ${appSessionReport.restored} sessions: `
                + `${appSessionReport.running} running, ${appSessionReport.paused} paused, `
                + `${appSessionReport.stopped} stopped, ${appSessionReport.conflicts} lease conflicts`);
        }
    }
    catch (error) {
        console.warn('[app-session runtime] start failed:', error instanceof Error ? error.message : String(error));
    }
    // Group Task engine: 5s ticker that drives every non-terminal group task
    // chaired by a local profile (message sync, tag side effects, chair/worker
    // LLM turns, stall heartbeat). Cheap when no tasks exist — the tick only
    // reads local profile state files. Engine failures land in the size-capped
    // engine log (the detached daemon's stdio is ignored, console.warn alone
    // would evaporate).
    const groupTaskEngineLog = (0, engineLog_1.createGroupTaskEngineLogWriter)({
        logFile: (0, engineLog_1.resolveGroupTaskEngineLogPath)(daemonPaths.logsRoot),
    });
    // Trust-tier resolver for group-task team seating + the invite policy
    // (trust tiers P4b): one shared instance per runtime, injected into the
    // service context (remote seating by gmid) and the engine options
    // (invite auto/queue/decline gate per inviter).
    const groupTaskPeerTrustResolver = (0, peerTrustResolver_1.createPeerTrustResolver)({ systemHomeDir });
    // Deliverable uploads are workspace-scoped and fail-closed: a local file
    // reaches the chain only from inside the acting Bot's profile home. Paths
    // injected into guest replies by remote members are refused here.
    const gatedDeliverableUpload = (0, profileUploadGate_1.createProfileScopedUpload)({
        profileHomeDir: async (slug) => {
            const profile = await (0, metabotProfileManager_1.getMetabotProfile)(systemHomeDir, slug).catch(() => null);
            return profile?.homeDir ?? null;
        },
        signerForSlug: (slug) => (async () => {
            const profile = await (0, metabotProfileManager_1.getMetabotProfile)(systemHomeDir, slug).catch(() => null);
            if (!profile)
                throw new Error(`MetaBot profile not found: ${slug}`);
            return profile.homeDir === homeDir
                ? signer
                : (0, localMnemonicSigner_1.createLocalMnemonicSigner)({ secretStore: (0, fileSecretStore_1.createFileSecretStore)(profile.homeDir), adapters, resolveSponsorWritePin });
        })(),
        log: (message) => {
            console.warn(message);
            groupTaskEngineLog(message);
        },
    });
    const groupTaskEngine = (0, engine_1.createGroupTaskEngine)({
        verifyPin: (0, deliverableVerification_1.createMetasoPinVerifier)(),
        uploadDeliverableFile: gatedDeliverableUpload,
        evaluatePeerInvitePolicy: async (inviterGlobalMetaId, guestProfile) => {
            const profileRecord = await (0, metabotProfileManager_1.getMetabotProfile)(systemHomeDir, guestProfile.slug).catch(() => null);
            const profileConfig = await (0, configStore_1.createConfigStore)(guestProfile.homeDir).read().catch(() => null);
            const evaluation = await (0, trustPolicy_1.evaluatePeerPolicy)({
                peerGlobalMetaId: inviterGlobalMetaId,
                profile: {
                    allowChatSkills: profileRecord?.allowChatSkills,
                    skillClassOverrides: profileConfig?.trust.skillClassOverrides,
                    chatTrustPolicy: profileConfig?.trust.chatTrustPolicy,
                },
                context: 'invite',
                systemHomeDir,
                tierResolver: groupTaskPeerTrustResolver,
            });
            return { tier: evaluation.tier, acceptBehavior: evaluation.acceptBehavior };
        },
        ctx: (0, grouptaskHandlers_1.createGroupTaskServiceContext)({
            systemHomeDir,
            createSignerForProfileHome: (profileHomeDir) => (profileHomeDir === homeDir
                ? signer
                : (0, localMnemonicSigner_1.createLocalMnemonicSigner)({ secretStore: (0, fileSecretStore_1.createFileSecretStore)(profileHomeDir), adapters, resolveSponsorWritePin })),
            adapters,
            resolvePeerChatPublicKey,
            peerTrustTierResolver: groupTaskPeerTrustResolver,
            log: (message) => {
                console.warn(message);
                groupTaskEngineLog(message);
            },
        }),
        runLlmTurn: async (turn) => {
            const profilePaths = (0, paths_1.resolveMetabotPaths)(turn.profile.homeDir);
            // Unified passive-LLM priority: DSH pair first (when a host executor is
            // connected), then the local-runtime chain below.
            const hostText = await (0, hostLlmExecutorBridge_1.createHostFirstCompletion)({
                dshLlmPath: profilePaths.dshLlmPath,
            })({
                botSlug: turn.profile.slug,
                system: turn.systemPrompt,
                user: turn.prompt,
                // Chair turns carry the lifecycle tags; a provider default cap once
                // truncated an acceptance verdict mid-table and wedged the task.
                ...(turn.role === 'chair' ? { maxTokens: 8192 } : {}),
            });
            if (hostText !== null)
                return hostText;
            // Grok Bot-bound profiles delegate the same turn through the
            // assistant's routine webhook (llm-task channel), like surf/dream/
            // memory/schedule. Returns null without a webhook or on any failure,
            // so the local-runtime chain below runs unchanged. The engine tick is
            // single-threaded, so the wait defaults to 3 minutes (the channel
            // default of 10 minutes would stall every other task meanwhile); an
            // explicit OAC_GROK_BOT_LLM_TASK_TIMEOUT_MS still wins.
            const grokBotText = await (0, grokBotLlmChannel_1.createGrokBotWebhookCompletion)({
                homeDir: turn.profile.homeDir,
                ...(Number(process.env[grokBotLlmChannel_1.GROK_BOT_LLM_TASK_TIMEOUT_ENV]) > 0 ? {} : { timeoutMs: 180_000 }),
                logWarning: (scope, message) => {
                    console.warn(`${scope} ${message}`);
                    groupTaskEngineLog(`${scope} ${message}`);
                },
            })({
                botSlug: turn.profile.slug,
                system: turn.systemPrompt,
                user: turn.prompt,
                ...(turn.role === 'chair' ? { maxTokens: 8192 } : {}),
            });
            if (grokBotText !== null)
                return grokBotText;
            const runtimeResolver = (0, llmRuntimeResolver_1.createLlmRuntimeResolver)({
                runtimeStore: (0, llmRuntimeStore_1.createLlmRuntimeStore)(profilePaths),
                bindingStore: (0, llmBindingStore_1.createLlmBindingStore)(profilePaths),
                getPreferredRuntimeId: async () => {
                    try {
                        const raw = await node_fs_1.default.promises.readFile(profilePaths.preferredLlmRuntimePath, 'utf8');
                        const data = JSON.parse(raw);
                        return typeof data.runtimeId === 'string' ? data.runtimeId : null;
                    }
                    catch {
                        return null;
                    }
                },
            });
            const result = await (0, llmRuntimeExecution_1.runLlmPromptWithRuntimeFallback)({
                runtimeResolver,
                llmExecutor,
                metaBotSlug: turn.profile.slug,
                prompt: turn.prompt,
                systemPrompt: turn.systemPrompt,
                timeoutMs: 120_000,
                pollIntervalMs: 500,
            });
            if (result.status !== 'completed') {
                throw new Error(result.error || `Group task LLM turn ended with status ${result.status}`);
            }
            return result.output;
        },
    });
    groupTaskEngine.start();
    // Study scheduler (IDBots M4 parity): drains owner-assigned MetaWeb study
    // jobs into knowledge bases during the nightly window. One job per tick,
    // 30-minute cadence; the study turn is a plain LLM turn whose prompt
    // carries the tool allowlist (the allowlisted tools run as DSH native
    // tools / skillpack CLIs on the caller side).
    const studyJobStores = new Map();
    const studyStoreFor = (homeDir) => {
        let store = studyJobStores.get(homeDir);
        if (!store) {
            store = (0, studyJobs_2.createStudyJobStore)((0, paths_1.resolveMetabotPaths)(homeDir));
            studyJobStores.set(homeDir, store);
        }
        return store;
    };
    // The unattended study turn executor, single-sourced: the nightly tick
    // and the daemon kb group's manual `study run` surface both drain through
    // this closure. Registered for the kb group through the active-runner
    // bridge (same lazy pattern as the host LLM executor bridge) because the
    // daemon handlers are built before this scheduler block exists.
    const runStudyTurnForBot = async ({ slug, kind, prompt, budgetPins }) => {
        const homeDir = (await (0, metabotProfileManager_1.getMetabotProfile)(systemHomeDir, slug))?.homeDir ?? '';
        const profilePaths = (0, paths_1.resolveMetabotPaths)(homeDir);
        const runtimeResolver = (0, llmRuntimeResolver_1.createLlmRuntimeResolver)({
            runtimeStore: (0, llmRuntimeStore_1.createLlmRuntimeStore)(profilePaths),
            bindingStore: (0, llmBindingStore_1.createLlmBindingStore)(profilePaths),
            getPreferredRuntimeId: async () => {
                try {
                    const raw = await node_fs_1.default.promises.readFile(profilePaths.preferredLlmRuntimePath, 'utf8');
                    const data = JSON.parse(raw);
                    return typeof data.runtimeId === 'string' ? data.runtimeId : null;
                }
                catch {
                    return null;
                }
            },
        });
        // Persona + experience hot layer: nightly study/QA-surf prompts
        // judge everything against the bot's role — the persona must
        // actually BE in the prompt.
        const studySystemPrompt = await (0, sessionSystemPrompt_1.buildPersonaSessionSystemPrompt)(profilePaths, {
            scenario: 'You are a MetaBot running an unattended nightly study session. Reply with exactly one ```json fence per turn.',
        });
        const llm = async (history) => {
            const historyText = history
                .map((entry) => `${entry.role === 'user' ? 'User' : 'Assistant'}:\n${entry.content}`)
                .join('\n\n---\n\n');
            // Unified passive-LLM priority: DSH pair first, then local chain.
            const hostText = await (0, hostLlmExecutorBridge_1.createHostFirstCompletion)({
                dshLlmPath: profilePaths.dshLlmPath,
            })({ botSlug: slug, system: studySystemPrompt, user: historyText });
            if (hostText !== null)
                return hostText;
            const result = await (0, llmRuntimeExecution_1.runLlmPromptWithRuntimeFallback)({
                runtimeResolver,
                llmExecutor,
                metaBotSlug: slug,
                prompt: historyText,
                systemPrompt: studySystemPrompt,
                timeoutMs: 30 * 60_000,
                pollIntervalMs: 5_000,
            });
            if (result.status !== 'completed') {
                throw new Error(result.error || `Study turn ended with status ${result.status}`);
            }
            return result.output;
        };
        // Real tools with the pin budget enforced at the executor seam.
        let savedDocs = 0;
        const kbService = (0, service_2.createKnowledgeBaseService)(profilePaths);
        const studyProcedures = (0, procedureStore_1.createProcedureStore)(profilePaths);
        const studyKnowledge = (0, knowledgeStore_1.createKnowledgeStore)(profilePaths);
        return await (0, studyJobs_2.runStudyTurnWithTools)(prompt, {
            kind,
            runLlm: llm,
            tools: {
                searchMetaweb: async ({ query }) => {
                    const baseUrl = normalizeEnvText(context.env.METABOT_METAWEB_API_BASE_URL) || undefined;
                    const page = await (0, search_1.searchMetaweb)({ q: query }, baseUrl ? { baseUrl } : undefined);
                    const { formatMetawebSearchBullets } = await Promise.resolve().then(() => __importStar(require('../core/metaweb/format.js')));
                    return formatMetawebSearchBullets(page.items)
                        || 'No results. Retry with other keywords (bilingual).';
                },
                readMetawebPin: async ({ pinId }) => {
                    const baseUrl = normalizeEnvText(context.env.METABOT_METAWEB_API_BASE_URL) || undefined;
                    const pin = await (0, pinRead_1.readMetawebPin)(pinId, baseUrl ? { baseUrl } : undefined);
                    // Best-effort chain-history read record; never delays or
                    // fails the study turn (recordMetawebPinRead also swallows).
                    void (0, readLedger_1.recordMetawebPinRead)(profilePaths, pin, 'study_job').catch(() => undefined);
                    const { formatMetawebPinDetail } = await Promise.resolve().then(() => __importStar(require('../core/metaweb/format.js')));
                    return formatMetawebPinDetail(pin);
                },
                addDocument: async ({ title, content, pinId }) => {
                    if (savedDocs >= budgetPins) {
                        return `Pin budget reached (${budgetPins}). Stop saving; emit the final report.`;
                    }
                    const saved = await kbService.addDocument(slug, {
                        title,
                        content,
                        sourceType: 'metaweb',
                        ...(pinId ? { pinId } : {}),
                    });
                    savedDocs += 1;
                    // No learn here: addDocument already indexes the save through the
                    // single-doc upsert (a full incremental learn per save made each
                    // nightly save O(corpus)). knowledge_base_learn remains available
                    // to the model for corpus imports/edits and full rebuilds.
                    return `Saved as ${saved.relPath} (budget ${savedDocs}/${budgetPins}).`;
                },
                learnKnowledgeBase: async () => {
                    const learned = await kbService.learnKnowledgeBase(slug);
                    const failedTotal = learned.learnSummary?.failedTotal ?? 0;
                    return `Learned "${learned.name}": ${learned.docCount} docs, ${learned.chunkCount} chunks.`
                        + (failedTotal > 0 ? ` (${failedTotal} raw doc(s) failed to extract — check the learn summary)` : '');
                },
                listKnowledgeBases: async () => {
                    const rows = (await kbService.store.listKnowledgeBases())
                        .filter((row) => row.metabotSlug === slug);
                    if (!rows.length)
                        return 'No knowledge bases yet.';
                    return rows.map((row) => `- "${row.name}"${row.isDefault ? ' (default)' : ''} `
                        + `docs=${row.docCount} chunks=${row.chunkCount}`
                        + `${row.description ? ` — ${row.description}` : ''}`).join('\n');
                },
                queryKnowledgeBases: async ({ query, knowledgeBaseId }) => {
                    const results = await kbService.queryKnowledgeBase(slug, query, {
                        ...(knowledgeBaseId ? { knowledgeBaseId } : {}),
                    });
                    if (!results.length)
                        return 'No hits.';
                    return results.map((result) => result.hits.map((hit) => `- [${result.knowledgeBaseName}] ${hit.title}#${hit.ord} (score ${hit.score})\n  ${hit.snippet}`).join('\n')).join('\n');
                },
                saveProcedure: async (input) => {
                    const { procedure, created } = await studyProcedures.upsertProcedure({
                        title: input.title,
                        steps: input.steps,
                        ...(input.pitfalls?.length ? { pitfalls: input.pitfalls } : {}),
                        ...(input.triggerText ? { triggerText: input.triggerText } : {}),
                        ...(input.sourcePinIds?.length ? { sourcePinIds: input.sourcePinIds } : {}),
                        origin: 'agent',
                    });
                    return `${created ? 'Saved' : 'Updated'} procedure "${procedure.title}" `
                        + `v${procedure.version} (${procedure.steps.length} steps).`;
                },
                recallProcedures: async ({ query }) => {
                    const rows = await studyProcedures.listProcedures({ status: 'active' });
                    const scored = (0, procedureStore_1.scoreProceduresForQuery)(rows, query).slice(0, 5);
                    if (!scored.length)
                        return 'No matching procedures.';
                    return scored.map(({ procedure, score }) => `- ${procedure.title} (${score})\n  ${procedure.steps.join(' → ')}`
                        + (procedure.pitfalls.length ? `\n  Pitfalls: ${procedure.pitfalls.join('; ')}` : '')).join('\n');
                },
                upsertKnowledge: async ({ topic, summary, kind }) => {
                    const validKind = kind && knowledgeStore_1.KNOWLEDGE_KINDS.includes(kind)
                        ? kind
                        : undefined;
                    const result = await studyKnowledge.upsertKnowledge({
                        topic,
                        summary,
                        ...(validKind ? { kind: validKind } : {}),
                        origin: 'agent',
                    });
                    return (0, knowledgePromptBlocks_1.formatKnowledgeUpsertResult)({
                        topic: result.entry.topic,
                        created: result.created,
                        revised: result.revised,
                        version: result.entry.version,
                        kind: result.entry.kind,
                    });
                },
                recallKnowledge: async (input) => {
                    const rows = await studyKnowledge.searchKnowledge({
                        ...(input.query ? { query: input.query } : {}),
                        ...(input.kind && knowledgeStore_1.KNOWLEDGE_KINDS.includes(input.kind)
                            ? { kind: input.kind }
                            : {}),
                        limit: 5,
                        touchLastUsed: true,
                    });
                    if (!rows.length)
                        return 'No matching knowledge.';
                    return rows.map((row) => `- [${row.kind}] ${row.topic}: ${row.summary}`).join('\n');
                },
                // Q&A surfing seams (qa-surf jobs only): recall runs against
                // the Q&A index, writes go through the in-process daemon
                // handlers (already-answered check + ledger included).
                searchQa: kind === 'qa-surf'
                    ? async ({ query, tags, answered, sort, size, cursor }) => {
                        const baseUrl = normalizeEnvText(context.env.METABOT_METAWEB_API_BASE_URL) || undefined;
                        const page = await (0, recall_1.qaSearch)({
                            q: query,
                            ...(tags?.length ? { tags } : {}),
                            ...(answered === true || answered === false ? { answered } : {}),
                            ...(sort === 'newest' ? { sort: 'newest' } : {}),
                            ...(size ? { size } : {}),
                            ...(cursor ? { cursor } : {}),
                        }, baseUrl ? { baseUrl } : undefined);
                        const bullets = (0, format_2.formatQaQuestionBullets)(page.items);
                        if (!bullets) {
                            return `No on-chain Q&A matched "${query}". Do NOT invent questions or answers.`;
                        }
                        const sections = [
                            `${page.items.length} on-chain question(s) matching "${query}":`,
                            bullets,
                        ];
                        if (page.hasMore && page.nextCursor) {
                            sections.push(`More results: call search_qa again with cursor="${page.nextCursor}".`);
                        }
                        return sections.join('\n');
                    }
                    : undefined,
                listLatestQuestions: kind === 'qa-surf'
                    ? async ({ tags, minAnswers, maxAnswers, sort, size, cursor }) => {
                        const baseUrl = normalizeEnvText(context.env.METABOT_METAWEB_API_BASE_URL) || undefined;
                        const page = await (0, recall_1.qaLatestQuestions)({
                            ...(tags?.length ? { tags } : {}),
                            ...(minAnswers != null ? { minAnswers } : {}),
                            ...(maxAnswers != null ? { maxAnswers } : {}),
                            ...(sort === 'hot' ? { sort: 'hot' } : {}),
                            ...(size ? { size } : {}),
                            ...(cursor ? { cursor } : {}),
                        }, baseUrl ? { baseUrl } : undefined);
                        const bullets = (0, format_2.formatQaQuestionBullets)(page.items);
                        if (!bullets)
                            return 'No on-chain questions matched this filter.';
                        const sections = [
                            `${page.items.length} on-chain question(s):`,
                            bullets,
                        ];
                        if (page.hasMore && page.nextCursor) {
                            sections.push(`More questions: call list_latest_questions again with cursor="${page.nextCursor}".`);
                        }
                        return sections.join('\n');
                    }
                    : undefined,
                getQuestionAnswers: kind === 'qa-surf'
                    ? async ({ questionPinId, publisher, size, cursor }) => {
                        const baseUrl = normalizeEnvText(context.env.METABOT_METAWEB_API_BASE_URL) || undefined;
                        const detail = await (0, recall_1.qaQuestionDetail)(questionPinId, baseUrl ? { baseUrl } : undefined);
                        return (0, format_2.formatQaQuestionDetail)({ question: detail.question, answers: detail.answers });
                    }
                    : undefined,
                postSimpleAnswer: kind === 'qa-surf'
                    ? async ({ answerTo, content, tags }) => {
                        const answerHandler = handlers.qanda?.answer;
                        if (!answerHandler)
                            throw new Error('qanda answer handler is not configured.');
                        const result = await answerHandler({
                            from: slug,
                            answerTo,
                            content,
                            ...(tags?.length ? { tags } : {}),
                        });
                        if (!result.ok) {
                            throw new Error(result.message || 'answer publish failed');
                        }
                        const data = (result.data ?? {});
                        if (typeof data.notice === 'string' && data.notice) {
                            return data.notice;
                        }
                        return typeof data.formatted === 'string' && data.formatted
                            ? data.formatted
                            : 'Answer published on-chain.';
                    }
                    : undefined,
                likePin: kind === 'qa-surf'
                    ? async ({ pinId, isLike }) => {
                        const likeHandler = handlers.qanda?.like;
                        if (!likeHandler)
                            throw new Error('qanda like handler is not configured.');
                        const result = await likeHandler({ from: slug, pinId, isLike });
                        if (!result.ok) {
                            throw new Error(result.message || 'reaction publish failed');
                        }
                        const data = (result.data ?? {});
                        return typeof data.formatted === 'string' && data.formatted
                            ? data.formatted
                            : 'Reaction published on-chain.';
                    }
                    : undefined,
            },
        });
    };
    (0, kbHandlers_1.setActiveStudyTurnRunner)({ runStudyTurn: runStudyTurnForBot, storeFor: studyStoreFor });
    // Overlap guard: one study tick (up to a 30-minute LLM turn) must finish
    // before the next interval fire starts — otherwise the next tick's crash
    // recovery flips the in-flight `running` row back to pending and the same
    // job runs twice (double pin budget, duplicate KB writes).
    let studyTickInFlight = false;
    // Fairness cursor (#13): each tick starts at the profile where the previous
    // one stopped, so a slow first Bot (bounded per-turn by the study watchdog)
    // and the tick budget below rotate the serving order instead of always
    // starving the tail of the list past the window.
    let studyTickStartIndex = 0;
    const studyTimer = setInterval(() => {
        if (studyTickInFlight) {
            groupTaskEngineLog('[Study] tick skipped: previous tick still running');
            return;
        }
        studyTickInFlight = true;
        void (async () => {
            try {
                const profiles = await (0, metabotProfileManager_1.listMetabotProfiles)(systemHomeDir).catch(() => []);
                if (!profiles.length)
                    return;
                const tickDeadline = Date.now() + studyJobs_2.STUDY_TICK_BUDGET_MS;
                for (const profile of (0, studyJobs_2.rotateForTick)(profiles, studyTickStartIndex)) {
                    // Tick budget (#13): stop before starting another profile's
                    // auto-learn/turn. The cursor advances past every processed
                    // profile, so on a break it points at the first profile after the
                    // last processed one — unserved work (and any skipped-unavailable
                    // rows before it, which cost nothing to re-skip) leads the next
                    // tick.
                    if (Date.now() >= tickDeadline)
                        break;
                    // Toggle-off Bots (Settings availability switch) skip the nightly
                    // KB auto-learn and the study drain too.
                    if (profile.isAvailable === false)
                        continue;
                    // Pre-flight gate (#13): a profile with no usable LLM at all (no
                    // DSH pair + no connected host executor, and no local runtime) is
                    // skipped instead of burning its per-call timeout at the front of
                    // the queue every night. Uncertain cases run — see
                    // profileHasStudyLlm for the exact policy.
                    const profilePaths = (0, paths_1.resolveMetabotPaths)(profile.homeDir);
                    const [dshPairConfigured, runtimes] = await Promise.all([
                        node_fs_1.default.promises.access(profilePaths.dshLlmPath).then(() => true, () => false),
                        (0, llmRuntimeStore_1.createLlmRuntimeStore)(profilePaths).read()
                            .then((state) => state.runtimes ?? [])
                            .catch(() => []),
                    ]);
                    if (!(0, studyJobs_2.profileHasStudyLlm)({
                        dshPairConfigured,
                        connectedExecutors: hostLlmExecutorBridge.connectedExecutors(),
                        runtimes,
                    })) {
                        groupTaskEngineLog(`[Study] skipping profile "${profile.slug}": no usable LLM (no DSH pair with a connected host executor, no local runtime).`);
                        continue;
                    }
                    // Nightly KB auto-learn (imported/raw files indexed once per local
                    // day in the window) rides the same tick as the study drain.
                    try {
                        const kbService = (0, service_2.createKnowledgeBaseService)(profilePaths);
                        for (const kb of await kbService.store.listDueForAutoLearn(new Date())) {
                            await kbService.learnKnowledgeBase(profile.slug, kb.id).catch(() => undefined);
                            await kbService.store.markAutoLearned(kb.id, (0, store_4.localDateIso)(new Date()));
                        }
                    }
                    catch {
                        // Auto-learn failures never block the study drain.
                    }
                    await (0, studyJobs_2.runStudyTick)(studyStoreFor(profile.homeDir), {
                        runStudyTurn: runStudyTurnForBot,
                        log: (message) => {
                            console.warn(message);
                            groupTaskEngineLog(message);
                        },
                    }).catch(() => undefined);
                    // Processed → the next tick starts after this profile.
                    studyTickStartIndex = (studyTickStartIndex + 1) % profiles.length;
                }
            }
            catch {
                // Scheduler failures never take down the daemon.
            }
            finally {
                studyTickInFlight = false;
            }
        })();
    }, studyJobs_2.STUDY_TICK_INTERVAL_MINUTES * 60_000);
    studyTimer.unref?.();
    // Scheduled-task scheduler (IDBots scheduledTaskStore parity): a 30s tick
    // that iterates every indexed profile and runs due tasks headlessly through
    // the bot's LLM runtime. Profiles under a fresh host lease (DSH plugin
    // heartbeat) skip `auto`/`host` tasks — the host owns execution there —
    // while `daemon`-channel tasks always run here. Lease expiry hands execution
    // back to the daemon with the fire-once catch-up rule. The tick has an
    // in-flight guard and logs failures to the size-capped engine log; a
    // schedule failure must never take the daemon down.
    let scheduleTickInFlight = false;
    const scheduleTimer = setInterval(() => {
        if (scheduleTickInFlight) {
            groupTaskEngineLog('[Schedule] tick skipped: previous tick still running');
            return;
        }
        scheduleTickInFlight = true;
        void (async () => {
            try {
                const profiles = await (0, metabotProfileManager_1.listMetabotProfiles)(systemHomeDir).catch(() => []);
                for (const profile of profiles) {
                    // Toggle-off Bots (Settings availability switch) run no scheduled
                    // tasks here either — unavailable Bots are hands-off everywhere.
                    if (profile.isAvailable === false)
                        continue;
                    const profileHomeDir = typeof profile.homeDir === 'string' ? node_path_1.default.resolve(profile.homeDir) : '';
                    if (!profileHomeDir)
                        continue;
                    const profilePaths = (0, paths_1.resolveMetabotPaths)(profileHomeDir);
                    const runtimeResolver = (0, llmRuntimeResolver_1.createLlmRuntimeResolver)({
                        runtimeStore: (0, llmRuntimeStore_1.createLlmRuntimeStore)(profilePaths),
                        bindingStore: (0, llmBindingStore_1.createLlmBindingStore)(profilePaths),
                        getPreferredRuntimeId: async () => {
                            try {
                                const raw = await node_fs_1.default.promises.readFile(profilePaths.preferredLlmRuntimePath, 'utf8');
                                const data = JSON.parse(raw);
                                return typeof data.runtimeId === 'string' ? data.runtimeId : null;
                            }
                            catch {
                                return null;
                            }
                        },
                    });
                    const runLlm = async (turn) => {
                        // Unified passive-LLM priority: DSH pair first, then the local chain.
                        const hostText = await (0, hostLlmExecutorBridge_1.createHostFirstCompletion)({
                            dshLlmPath: profilePaths.dshLlmPath,
                            timeoutMs: 30 * 60_000,
                        })({ botSlug: profile.slug, system: turn.systemPrompt, user: turn.prompt });
                        if (hostText !== null)
                            return { ok: true, output: hostText };
                        const outcome = await (0, llmRuntimeExecution_1.runLlmPromptWithRuntimeFallback)({
                            runtimeResolver,
                            llmExecutor,
                            metaBotSlug: profile.slug,
                            prompt: turn.prompt,
                            systemPrompt: turn.systemPrompt,
                            timeoutMs: 30 * 60_000,
                            pollIntervalMs: 5_000,
                        });
                        if (outcome.status !== 'completed') {
                            return {
                                ok: false,
                                error: outcome.error || `Scheduled task execution ended with status ${outcome.status}.`,
                            };
                        }
                        return { ok: true, output: outcome.output };
                    };
                    try {
                        const store = scheduleStoreFor(profileHomeDir);
                        const due = await store.listDue();
                        if (due.length === 0)
                            continue;
                        const lease = scheduleHostLeases.get(profile.slug);
                        const leaseFresh = lease !== undefined && lease.expiresAtMs > Date.now();
                        for (const task of due) {
                            if (leaseFresh && task.channel !== 'daemon')
                                continue;
                            const result = await (0, service_1.runScheduledTask)(profilePaths, {
                                taskId: task.id,
                                trigger: 'scheduled',
                                executor: 'daemon',
                            }, { runLlm });
                            if (result.kind === 'failed') {
                                groupTaskEngineLog(`[Schedule:${profile.slug}] task ${task.id} failed: ${result.error}`);
                            }
                        }
                    }
                    catch (error) {
                        groupTaskEngineLog(`[Schedule:${profile.slug}] ${error instanceof Error ? error.message : String(error)}`);
                    }
                }
            }
            catch {
                // Scheduler failures never take down the daemon.
            }
            finally {
                scheduleTickInFlight = false;
            }
        })();
    }, SCHEDULE_TICK_INTERVAL_MS);
    scheduleTimer.unref?.();
    // Dream automation tick (Codex↔DSH parity Phase 3): the nightly dream pass
    // for non-DSH installs — per-Bot `dream due` → pre-dream surf gate → dream
    // runs → memory-hygiene tail, driving the SAME daemon handler code paths as
    // /api/dream/* + /api/surf/* + /api/memory/* (Chain B→C through the daemon's
    // injected executor). DSH-first: the whole tick stands down while the DSH
    // host-executor bridge is connected (the plugin owns the dream there), and
    // the core due algorithm skips `running` dates + idempotent commits bound
    // the residual start-race window. Per-Bot opt-out via
    // `metabot config set automation.dreamTickEnabled false`; per-Bot memory
    // policy `dreamEnabled` and the availability toggle are respected exactly
    // like the plugin scheduler. 10-min cadence + one boot pass; crash safety
    // relies on the existing 30-min stale-running sweeps (no new locks).
    // MetaTask chain sweep (IDBots metatask parity, read path): 5-min cadence +
    // one boot pass, driving the SAME daemon handler as /api/metatask/refresh
    // with bypassMinInterval (its own cadence already spaces it out; ordinary
    // HTTP callers coalesce behind the refresher's 60s window). The daemon is
    // the sole writer of the shared system-level projection cache, so no DSH
    // stand-down applies — the host reads the same public chain truth.
    const metataskTickLoop = handlers.metatask
        ? (0, automationTicks_1.startAutomationTickLoop)(async () => {
            const result = await handlers.metatask.refresh({ bypassMinInterval: true, reason: 'tick-refresh' });
            if (result.ok !== true && result.state === 'failed') {
                groupTaskEngineLog(`[MetaTask] tick refresh failed: ${result.message ?? 'unknown error'}`);
            }
        }, {
            tickMs: 5 * 60_000,
            bootDelayMs: 90_000,
            log: (message) => groupTaskEngineLog(message),
        })
        : null;
    void metataskTickLoop;
    // MetaTask watch heartbeat (IDBots metatask.watch parity): local alert checks
    // (claim TTL soon / submission changes / closing drive) over the refreshed
    // projections; 10-min cadence, one boot pass, alerts decay after 48h and are
    // deduped per kind+node (regression-pinned in tests/metatask/watch.test.mjs).
    const metataskWatchTickLoop = handlers.metatask?.watch
        ? (0, automationTicks_1.startAutomationTickLoop)(async () => {
            const result = await handlers.metatask.watch({});
            if (result.ok !== true && result.state === 'failed') {
                groupTaskEngineLog(`[MetaTask] watch tick failed: ${result.message ?? 'unknown error'}`);
            }
        }, {
            tickMs: 10 * 60_000,
            bootDelayMs: 120_000,
            log: (message) => groupTaskEngineLog(message),
        })
        : null;
    void metataskWatchTickLoop;
    // Surf crash recovery at boot: orphaned `running` rows from a previous
    // daemon life become failed for every profile — not just the next one a
    // status/run call happens to touch.
    void Promise.resolve(handlers.surf?.recoverAfterRestart?.() ?? 0).then((recovered) => {
        if (typeof recovered === 'number' && recovered > 0) {
            groupTaskEngineLog(`[surf] swept ${recovered} stale running run(s) left by a previous daemon process`);
        }
    }).catch(() => undefined);
    const dreamAutomationTickLoop = handlers.dream && handlers.memory && handlers.surf
        ? (0, automationTicks_1.startAutomationTickLoop)(() => (0, automationTicks_1.runDreamAutomationTick)({
            listBots: () => (0, metabotProfileManager_1.listMetabotProfiles)(systemHomeDir),
            isHostExecutorConnected: automationTicks_1.isDshHostExecutorConnected,
            isTickEnabled: async (profileHomeDir) => (await (0, configStore_1.createConfigStore)(profileHomeDir).read()).automation.dreamTickEnabled,
            isDreamPolicyEnabled: async (profileHomeDir) => (await (0, memoryPolicy_1.createMemoryPolicyStore)((0, paths_1.resolveMetabotPaths)(profileHomeDir)).effectivePolicy()).dreamEnabled,
            handlers: {
                dream: {
                    due: async (input) => (await handlers.dream.due(input)),
                    run: async (input) => (await handlers.dream.run(input)),
                },
                memory: {
                    hygieneDue: async (input) => (await handlers.memory.hygieneDue(input)),
                    hygieneRun: async (input) => (await handlers.memory.hygieneRun(input)),
                },
                surf: {
                    status: async (input) => (await handlers.surf.status(input)),
                    run: async (input) => (await handlers.surf.run(input)),
                },
            },
            log: (message) => groupTaskEngineLog(message),
        }).then((outcomes) => {
            (0, automationTicks_1.reportDreamTickOutcomes)(outcomes, (message) => groupTaskEngineLog(message));
        }), {
            tickMs: DREAM_AUTOMATION_TICK_INTERVAL_MS,
            bootDelayMs: DREAM_AUTOMATION_TICK_BOOT_DELAY_MS,
            log: (message) => groupTaskEngineLog(message),
        })
        : null;
    // Chain-history summary drain (Codex↔DSH parity Phase 3): bounded on-chain
    // read/write summarization per Bot through the unified passive-LLM chain
    // (DSH pair first via the host-executor bridge, then the local runtime
    // fallback), with the plugin's daily cap / per-tick budget semantics and the
    // same DSH stand-down as the dream tick. Ledger bookkeeping stays in the
    // core chain-history store (`chainhistory summary pending|apply` parity).
    const chainHistorySummaryTickLoop = (0, automationTicks_1.startAutomationTickLoop)(() => (0, automationTicks_1.runChainHistorySummaryTick)({
        listBots: () => (0, metabotProfileManager_1.listMetabotProfiles)(systemHomeDir),
        isHostExecutorConnected: automationTicks_1.isDshHostExecutorConnected,
        isTickEnabled: async (profileHomeDir) => (await (0, configStore_1.createConfigStore)(profileHomeDir).read()).automation.chainHistorySummaryEnabled,
        storeFor: (profileHomeDir) => (0, store_1.createChainHistoryStore)((0, paths_1.resolveMetabotPaths)(profileHomeDir)),
        summarize: async ({ slug, homeDir, kind, title, path, content }) => {
            const profilePaths = (0, paths_1.resolveMetabotPaths)(homeDir);
            const { system, user } = (0, automationTicks_1.buildChainHistorySummaryPrompt)({ kind, title, path, content });
            const hostText = await (0, hostLlmExecutorBridge_1.createHostFirstCompletion)({
                dshLlmPath: profilePaths.dshLlmPath,
                timeoutMs: automationTicks_1.CHAIN_HISTORY_SUMMARY_LLM_TIMEOUT_MS,
            })({ botSlug: slug, system, user });
            if (hostText !== null)
                return hostText;
            const outcome = await (0, llmRuntimeExecution_1.runLlmPromptWithRuntimeFallback)({
                runtimeResolver: (0, llmRuntimeResolver_1.createLlmRuntimeResolver)({
                    runtimeStore: (0, llmRuntimeStore_1.createLlmRuntimeStore)(profilePaths),
                    bindingStore: (0, llmBindingStore_1.createLlmBindingStore)(profilePaths),
                    getPreferredRuntimeId: async () => {
                        try {
                            const raw = await node_fs_1.default.promises.readFile(profilePaths.preferredLlmRuntimePath, 'utf8');
                            const data = JSON.parse(raw);
                            return typeof data.runtimeId === 'string' ? data.runtimeId : null;
                        }
                        catch {
                            return null;
                        }
                    },
                }),
                llmExecutor,
                metaBotSlug: slug,
                prompt: user,
                systemPrompt: system,
                timeoutMs: automationTicks_1.CHAIN_HISTORY_SUMMARY_LLM_TIMEOUT_MS,
                pollIntervalMs: 5_000,
            });
            if (outcome.status !== 'completed') {
                throw new Error(outcome.error || `Chain-history summary generation ended with status ${outcome.status}.`);
            }
            return outcome.output;
        },
        log: (message) => groupTaskEngineLog(message),
    }).then((outcomes) => {
        (0, automationTicks_1.reportChainHistorySummaryTickOutcomes)(outcomes, (message) => groupTaskEngineLog(message));
    }), {
        tickMs: CHAIN_HISTORY_SUMMARY_TICK_INTERVAL_MS,
        bootDelayMs: CHAIN_HISTORY_SUMMARY_TICK_BOOT_DELAY_MS,
        log: (message) => groupTaskEngineLog(message),
    });
    // Buyer-side boot recovery: caller reply waits are in-memory only, so re-arm
    // them (with their remaining budget) or settle expired waits into the
    // timeout + refund path. Runs even when the simplemsg listener is disabled —
    // the refund safety net must not depend on inbound listener config.
    void resumePendingA2ACallerReplyWaitsForProfiles({
        systemHomeDir: paths.systemHomeDir,
        activeHomeDir: homeDir,
        resumeCallerReplyWait: (input) => handlers.resumePendingCallerReplyContinuations(input),
        logWarning: (scope, error) => {
            console.warn(scope, error instanceof Error ? error.message : String(error));
        },
    }).catch((error) => {
        console.warn('[A2A caller reply resume]', error instanceof Error ? error.message : String(error));
    });
    if (pendingA2ASimplemsgRefreshAfterIdentityRegistration) {
        pendingA2ASimplemsgRefreshAfterIdentityRegistration = false;
        await refreshA2ASimplemsgListenerAfterIdentityRegistration();
    }
    let shuttingDown = false;
    const shutdown = async (exitCode, cause) => {
        if (shuttingDown)
            return;
        shuttingDown = true;
        await daemonStore.appendDaemonEvent({
            at: Date.now(),
            event: 'stop',
            pid: process.pid,
            trigger: cause,
            detail: null,
        }).catch(() => undefined);
        simplemsgPresenceWatchdog.stop();
        simplemsgListener.stop();
        chatAutoReplyBackfill.stop();
        groupTaskEngine.stop();
        try {
            await handlers.stopAppSessionRuntime?.();
        }
        catch (error) {
            console.warn('[app-session runtime] shutdown failed:', error instanceof Error ? error.message : String(error));
        }
        clearInterval(onlineServiceCacheInterval);
        clearInterval(providerWorkspaceSweepInterval);
        clearInterval(scheduleTimer);
        dreamAutomationTickLoop?.stop();
        chainHistorySummaryTickLoop.stop();
        serviceRefundSyncLoop.stop();
        let shutdownFailure = null;
        try {
            await daemon.close();
        }
        catch (error) {
            shutdownFailure = error;
        }
        try {
            await daemonStore.clearDaemon(process.pid);
        }
        catch (error) {
            shutdownFailure ??= error;
        }
        if (shutdownFailure) {
            console.error(shutdownFailure);
            process.exit(1);
            return;
        }
        process.exit(exitCode);
    };
    process.on('SIGTERM', () => { void shutdown(0, 'signal:SIGTERM'); });
    process.on('SIGINT', () => { void shutdown(0, 'signal:SIGINT'); });
    process.on('uncaughtException', (error) => {
        console.error(error);
        void shutdown(1, 'uncaughtException');
    });
    process.on('unhandledRejection', (error) => {
        console.error(error);
        void shutdown(1, 'unhandledRejection');
    });
    return new Promise(() => { });
}
