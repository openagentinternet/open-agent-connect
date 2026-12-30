"use strict";
/**
 * Daemon-side root-owner handler group: the /api/owner/* verbs backing the
 * `metabot owner *` CLI surface (trust tiers P1). Thin ports over
 * core/owner/rootOwnerIdentity and device binding. Both signing modes use
 * the same device signer, traffic sponsor and trust cache invalidation.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.createOwnerDaemonHandlers = createOwnerDaemonHandlers;
const node_crypto_1 = require("node:crypto");
const deriveIdentity_1 = require("../core/identity/deriveIdentity");
const commandResult_1 = require("../core/contracts/commandResult");
const deviceOwnerBinding_1 = require("../core/owner/deviceOwnerBinding");
const externalSignerProtocol_1 = require("../core/owner/externalSignerProtocol");
const ownerBinding_1 = require("../core/owner/ownerBinding");
const ownerIdentity_1 = require("../core/owner/ownerIdentity");
const ownerSigner_1 = require("../core/owner/ownerSigner");
const rootOwnerIdentity_1 = require("../core/owner/rootOwnerIdentity");
const trustCacheStore_1 = require("../core/trust/trustCacheStore");
function rootOwnerFailure(error) {
    if (error instanceof rootOwnerIdentity_1.RootOwnerIdentityError) {
        return (0, commandResult_1.commandFailed)(error.code, error.message);
    }
    return (0, commandResult_1.commandFailed)('root_owner_failed', error instanceof Error ? error.message : String(error));
}
function normalizeText(value) {
    return typeof value === 'string' ? value.trim() : '';
}
function missingDevice() {
    return (0, commandResult_1.commandFailed)('device_identity_missing', 'No device identity exists on this machine. It is auto-created during onboarding; finish onboarding first.');
}
function readExternalBinding(raw, deviceGlobalMetaId) {
    const options = typeof raw === 'string' ? { response: raw } : raw;
    if (options.saveWatchOnlyOwner !== undefined && typeof options.saveWatchOnlyOwner !== 'boolean') {
        return (0, commandResult_1.commandFailed)('invalid_request', 'saveWatchOnlyOwner must be a boolean.');
    }
    const source = options.response === undefined ? options : options.response;
    if (typeof source !== 'string' && (!source || typeof source !== 'object' || Array.isArray(source))) {
        return (0, commandResult_1.commandFailed)('invalid_response', 'Expected a signed message response.');
    }
    const fields = source;
    const enveloped = typeof fields === 'string' || (0, externalSignerProtocol_1.hasExternalSignMessageResponseFields)(fields);
    const response = enveloped ? (0, externalSignerProtocol_1.parseExternalSignMessageResponse)(fields) : null;
    if (enveloped && !response) {
        return (0, commandResult_1.commandFailed)('invalid_response', 'Expected a v1 signMessage response.');
    }
    if (response && (response.signedMessage !== (0, ownerBinding_1.buildOwnerBindingMessage)(deviceGlobalMetaId)
        || (response.algorithm && response.algorithm !== ownerBinding_1.OWNER_BINDING_ALGORITHM))) {
        return (0, commandResult_1.commandFailed)('invalid_signature', 'The signed message or algorithm does not match this device binding.');
    }
    const binding = response ?? fields;
    const signature = normalizeText(binding.signature);
    const mvcAddress = normalizeText(binding.mvcAddress);
    let globalMetaId = normalizeText(binding.ownerGlobalMetaId);
    // Some extensions expose the MVC address instead of a GlobalMetaID.
    // Always cross-check the supplied address against the signing key below.
    if (binding.ownerGlobalMetaId === undefined && mvcAddress && mvcAddress.length <= 35) {
        try {
            globalMetaId = (0, deriveIdentity_1.convertToGlobalMetaId)(mvcAddress);
        }
        catch {
            return (0, commandResult_1.commandFailed)('invalid_public_key', 'Invalid MVC address.');
        }
    }
    if (!signature)
        return (0, commandResult_1.commandFailed)('invalid_signature', 'An external signature is required.');
    if (binding.mvcAddress !== undefined && !mvcAddress) {
        return (0, commandResult_1.commandFailed)('invalid_public_key', 'Invalid MVC address.');
    }
    const identity = (0, rootOwnerIdentity_1.validateWatchOnlyRootOwnerIdentity)({
        globalMetaId, publicKey: normalizeText(binding.ownerPublicKey), mvcAddress,
    });
    return {
        identity,
        signature,
        name: normalizeText(options.name),
        saveWatchOnlyOwner: options.saveWatchOnlyOwner !== false,
    };
}
function createOwnerDaemonHandlers(input) {
    const systemHomeDir = input.systemHomeDir;
    // Only one operation can choose a root owner while the first pin is in flight.
    let changingOwner = false;
    async function changeOwner(operation) {
        if (changingOwner)
            return (0, commandResult_1.commandFailed)('root_owner_busy', 'Another root owner operation is in progress.');
        changingOwner = true;
        try {
            return await operation();
        }
        catch (error) {
            return rootOwnerFailure(error);
        }
        finally {
            changingOwner = false;
        }
    }
    async function bindDevice(externalInput) {
        try {
            const device = await (0, ownerIdentity_1.readOwnerIdentity)(systemHomeDir).catch(() => null);
            if (!device)
                return missingDevice();
            const rootOwner = await (0, rootOwnerIdentity_1.loadRootOwnerIdentity)(systemHomeDir);
            const external = externalInput === undefined ? null : readExternalBinding(externalInput, device.globalMetaId);
            if (external && 'ok' in external)
                return external;
            if (!external && !rootOwner) {
                return (0, commandResult_1.commandFailed)('root_owner_missing', 'No root owner identity exists on this machine. Create one with `metabot owner create` or import it with `metabot owner import --mnemonic-stdin` first.');
            }
            if (!external && !rootOwner?.mnemonic) {
                return (0, commandResult_1.commandFailed)('root_owner_watch_only', 'Use `metabot owner bind-challenge` and `metabot owner bind-external` for a watch-only owner.');
            }
            if (external && rootOwner && external.identity.globalMetaId !== rootOwner.globalMetaId) {
                return (0, commandResult_1.commandFailed)('root_owner_mismatch', 'The external signer does not match the configured root owner.');
            }
            const signer = input.createSigner
                ? input.createSigner(device)
                : input.adapters
                    ? (0, ownerSigner_1.createOwnerSigner)({
                        systemHomeDir,
                        owner: device,
                        adapters: input.adapters,
                        resolveSponsorWritePin: input.resolveSponsorWritePin,
                    })
                    : null;
            if (!signer) {
                return (0, commandResult_1.commandFailed)('chain_unavailable', 'Chain publish is not configured in this daemon.');
            }
            const publish = { device, signer, requestSubsidy: input.requestSubsidy };
            const result = external
                ? await (0, deviceOwnerBinding_1.publishDeviceOwnerBindingWithExternalSignature)({
                    ...publish,
                    ownerGlobalMetaId: external.identity.globalMetaId,
                    ownerPublicKey: external.identity.publicKey,
                    signature: external.signature,
                })
                : await (0, deviceOwnerBinding_1.publishDeviceOwnerBinding)({ ...publish, rootOwner: rootOwner });
            // Drop the pre-bind self-root resolution even if local persistence fails.
            await (0, trustCacheStore_1.createTrustCacheStore)(systemHomeDir).invalidate(device.globalMetaId).catch(() => { });
            input.onTrustConfigChanged?.();
            const data = {
                ownerBinding: {
                    device: device.globalMetaId,
                    owner: external?.identity.globalMetaId ?? rootOwner.globalMetaId,
                    path: ownerBinding_1.OWNER_BINDING_PATH,
                    pinId: result.chainWrite.pinId,
                },
                subsidy: result.subsidy,
                chainWrites: [result.chainWrite],
            };
            if (external?.saveWatchOnlyOwner && !rootOwner) {
                try {
                    const saved = await (0, rootOwnerIdentity_1.importWatchOnlyRootOwnerIdentity)(systemHomeDir, {
                        ...external.identity, name: external.name, bindingSignature: external.signature,
                    });
                    return (0, commandResult_1.commandSuccess)({ ...data, identity: (0, rootOwnerIdentity_1.toRootOwnerIdentityPublic)(saved) });
                }
                catch {
                    return (0, commandResult_1.commandFailed)('watch_only_save_failed', 'The binding was published, but the watch-only owner could not be saved. Check the local root owner before retrying.', { data });
                }
            }
            return (0, commandResult_1.commandSuccess)(data);
        }
        catch (error) {
            if (error instanceof rootOwnerIdentity_1.RootOwnerIdentityError)
                return rootOwnerFailure(error);
            if (error instanceof deviceOwnerBinding_1.DeviceOwnerBindingError && error.code === 'invalid_signature') {
                return (0, commandResult_1.commandFailed)(error.code, error.message);
            }
            return (0, commandResult_1.commandFailed)('device_owner_bind_failed', error instanceof Error ? error.message : String(error));
        }
    }
    return {
        who: async () => {
            const record = await (0, rootOwnerIdentity_1.loadRootOwnerIdentity)(systemHomeDir);
            let deviceBinding = null;
            if (record && input.deviceBindingStatus) {
                deviceBinding = await input.deviceBindingStatus().catch(() => 'unknown');
            }
            return (0, commandResult_1.commandSuccess)({
                identity: record ? (0, rootOwnerIdentity_1.toRootOwnerIdentityPublic)(record) : null,
                ...(deviceBinding ? { deviceBinding } : {}),
            });
        },
        create: (rawInput) => changeOwner(async () => {
            const record = await (0, rootOwnerIdentity_1.createRootOwnerIdentity)(systemHomeDir, { name: normalizeText(rawInput?.name) });
            // The mnemonic is shown exactly once, same as the device identity create.
            return (0, commandResult_1.commandSuccess)({ identity: (0, rootOwnerIdentity_1.toRootOwnerIdentityPublic)(record), mnemonic: record.mnemonic });
        }),
        import: (rawInput) => changeOwner(async () => {
            const mnemonic = normalizeText(rawInput?.mnemonic);
            if (!mnemonic) {
                return (0, commandResult_1.commandFailed)('missing_mnemonic', 'mnemonic is required.');
            }
            const derivationPath = normalizeText(rawInput?.path) || undefined;
            const record = await (0, rootOwnerIdentity_1.importRootOwnerIdentity)(systemHomeDir, {
                name: normalizeText(rawInput?.name),
                mnemonic,
                ...(derivationPath ? { path: derivationPath } : {}),
            });
            return (0, commandResult_1.commandSuccess)({ identity: (0, rootOwnerIdentity_1.toRootOwnerIdentityPublic)(record), mnemonic: record.mnemonic });
        }),
        importWatchOnly: (rawInput) => changeOwner(async () => {
            const record = await (0, rootOwnerIdentity_1.importWatchOnlyRootOwnerIdentity)(systemHomeDir, {
                name: normalizeText(rawInput.name),
                globalMetaId: normalizeText(rawInput.globalMetaId ?? rawInput.ownerGlobalMetaId),
                publicKey: normalizeText(rawInput.publicKey ?? rawInput.ownerPublicKey),
                mvcAddress: normalizeText(rawInput.mvcAddress),
                bindingSignature: normalizeText(rawInput.bindingSignature),
            });
            return (0, commandResult_1.commandSuccess)({ identity: (0, rootOwnerIdentity_1.toRootOwnerIdentityPublic)(record) });
        }),
        rename: async (rawInput) => {
            const name = normalizeText(rawInput?.name);
            if (!name) {
                return (0, commandResult_1.commandFailed)('missing_name', 'name is required.');
            }
            try {
                const record = await (0, rootOwnerIdentity_1.renameRootOwnerIdentity)(systemHomeDir, name);
                return (0, commandResult_1.commandSuccess)({ identity: (0, rootOwnerIdentity_1.toRootOwnerIdentityPublic)(record) });
            }
            catch (error) {
                return rootOwnerFailure(error);
            }
        },
        reveal: async () => {
            try {
                const mnemonic = await (0, rootOwnerIdentity_1.revealRootOwnerMnemonic)(systemHomeDir);
                return (0, commandResult_1.commandSuccess)({ mnemonic });
            }
            catch (error) {
                return rootOwnerFailure(error);
            }
        },
        bindDevice: () => changeOwner(() => bindDevice()),
        bindDeviceChallenge: async () => {
            const device = await (0, ownerIdentity_1.readOwnerIdentity)(systemHomeDir).catch(() => null);
            if (!device)
                return missingDevice();
            const signedMessage = (0, ownerBinding_1.buildOwnerBindingMessage)(device.globalMetaId);
            const signUri = (0, externalSignerProtocol_1.buildExternalSignUri)({
                action: 'signMessage',
                requestId: (0, node_crypto_1.randomUUID)(),
                app: 'oac',
                chain: 'mvc',
                message: signedMessage,
                summary: `Bind device ${device.globalMetaId} to your root owner identity.`,
            });
            return (0, commandResult_1.commandSuccess)({ deviceGlobalMetaId: device.globalMetaId, signedMessage, signUri, algorithm: ownerBinding_1.OWNER_BINDING_ALGORITHM });
        },
        bindDeviceExternal: (rawInput) => changeOwner(() => bindDevice(rawInput ?? {})),
    };
}
