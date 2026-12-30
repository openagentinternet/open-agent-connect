"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DeviceOwnerBindingError = void 0;
exports.publishDeviceOwnerBinding = publishDeviceOwnerBinding;
exports.publishDeviceOwnerBindingWithExternalSignature = publishDeviceOwnerBindingWithExternalSignature;
const identityChainPublisher_1 = require("./identityChainPublisher");
const ownerBinding_1 = require("./ownerBinding");
class DeviceOwnerBindingError extends Error {
    code;
    details;
    constructor(code, message, details) {
        super(message);
        this.code = code;
        this.details = details;
        this.name = 'DeviceOwnerBindingError';
    }
}
exports.DeviceOwnerBindingError = DeviceOwnerBindingError;
function requireDeviceGlobalMetaId(device) {
    const globalMetaId = (device.globalMetaId ?? '').trim();
    if (!globalMetaId) {
        throw new DeviceOwnerBindingError('invalid_subject', 'The device identity has no globalMetaId.');
    }
    return globalMetaId;
}
/**
 * Sign the device->owner binding with the ROOT OWNER key and publish the
 * /info/owner pin FROM the device identity via `signer` (the device signer,
 * see ownerSigner.ts). The subsidy step funds a zero-balance device wallet;
 * inject `requestSubsidy` to enable it (the daemon passes the real service,
 * tests pass a stub).
 */
async function publishDeviceOwnerBinding(input) {
    const deviceGlobalMetaId = requireDeviceGlobalMetaId(input.device);
    if (input.rootOwner.signerMode === 'watch-only' || !input.rootOwner.mnemonic?.trim()) {
        throw new DeviceOwnerBindingError('watch_only_no_mnemonic', 'Root owner is watch-only. Run `metabot owner bind-challenge`, sign the message externally, then use `metabot owner bind-external`.');
    }
    const { payload } = await (0, ownerBinding_1.signOwnerBinding)(input.rootOwner, deviceGlobalMetaId);
    return publishBindingPayload(input, payload);
}
/** Verify consent for this device offline before requesting a subsidy or writing a pin. */
async function publishDeviceOwnerBindingWithExternalSignature(input) {
    const deviceGlobalMetaId = requireDeviceGlobalMetaId(input.device);
    const payload = (0, ownerBinding_1.buildOwnerBindingPayload)({
        ownerGlobalMetaId: input.ownerGlobalMetaId,
        ownerPublicKey: input.ownerPublicKey,
        botGlobalMetaId: deviceGlobalMetaId,
        signature: input.signature,
    });
    if (!(0, ownerBinding_1.verifyOwnerBinding)(payload, deviceGlobalMetaId)) {
        throw new DeviceOwnerBindingError('invalid_signature', 'The external root owner signature does not verify for this device and owner public key.');
    }
    return publishBindingPayload(input, payload);
}
async function publishBindingPayload(input, payload) {
    try {
        const { chainWrite, subsidy } = await (0, identityChainPublisher_1.publishIdentityPin)({
            identity: input.device,
            signer: input.signer,
            requestSubsidy: input.requestSubsidy,
            request: {
                operation: 'create',
                path: ownerBinding_1.OWNER_BINDING_PATH,
                contentType: 'application/json',
                payload,
                encoding: 'utf-8',
                encryption: '0',
                version: '1.0',
                network: 'mvc',
            },
        });
        return { payload, chainWrite, subsidy };
    }
    catch (error) {
        if (error instanceof identityChainPublisher_1.IdentityPinPublishError) {
            throw new DeviceOwnerBindingError(error.code, error.message, error.details);
        }
        throw error;
    }
}
