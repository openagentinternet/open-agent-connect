"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EXTERNAL_SIGNER_SCHEME = exports.EXTERNAL_SIGNER_PROTOCOL_VERSION = void 0;
exports.buildExternalSignUri = buildExternalSignUri;
exports.parseExternalSignUri = parseExternalSignUri;
exports.hasExternalSignMessageResponseFields = hasExternalSignMessageResponseFields;
exports.parseExternalSignMessageResponse = parseExternalSignMessageResponse;
/** metalet-sign-v1 transport. Verification of the signed bytes belongs to the caller. */
exports.EXTERNAL_SIGNER_PROTOCOL_VERSION = 1;
exports.EXTERNAL_SIGNER_SCHEME = 'metalet://sign';
function nonEmpty(value) {
    return typeof value === 'string' && value.trim().length > 0;
}
function validRequest(input) {
    return nonEmpty(input.requestId) && nonEmpty(input.summary)
        && (input.app === 'oac' || input.app === 'idbots' || input.app === 'idbots-mobile')
        && (input.chain === 'mvc' || input.chain === 'btc')
        && (input.callback === undefined || nonEmpty(input.callback))
        && (input.message === undefined || nonEmpty(input.message))
        && (input.payload === undefined || nonEmpty(input.payload))
        && (input.action === 'signMessage' ? nonEmpty(input.message)
            : (input.action === 'signPsbt' || input.action === 'signMvcTx') && nonEmpty(input.payload));
}
function buildExternalSignUri(input) {
    if (!validRequest(input))
        throw new Error('Invalid external signing request.');
    const { action, requestId, app, chain, message, payload, summary, callback } = input;
    const params = new URLSearchParams({
        v: String(exports.EXTERNAL_SIGNER_PROTOCOL_VERSION), action, requestId, app, chain,
    });
    if (message !== undefined)
        params.set('message', message);
    if (payload !== undefined)
        params.set('payload', payload);
    params.set('summary', summary);
    if (callback !== undefined)
        params.set('callback', callback);
    return `${exports.EXTERNAL_SIGNER_SCHEME}?${params}`;
}
function parseExternalSignUri(uri) {
    const prefix = `${exports.EXTERNAL_SIGNER_SCHEME}?`;
    if (typeof uri !== 'string' || !uri.startsWith(prefix) || uri.includes('#'))
        return null;
    const query = uri.slice(prefix.length);
    // Reject broken percent escapes and UTF-8 instead of silently replacing signed bytes.
    try {
        decodeURIComponent(query);
    }
    catch {
        return null;
    }
    const params = new URLSearchParams(query);
    if (params.get('v') !== String(exports.EXTERNAL_SIGNER_PROTOCOL_VERSION))
        return null;
    const seen = new Set();
    for (const key of params.keys()) {
        if (seen.has(key))
            return null;
        seen.add(key);
    }
    const request = {
        action: params.get('action'),
        requestId: params.get('requestId') ?? '',
        app: params.get('app'),
        chain: params.get('chain'),
        ...(params.has('message') ? { message: params.get('message') } : {}),
        ...(params.has('payload') ? { payload: params.get('payload') } : {}),
        summary: params.get('summary') ?? '',
        ...(params.has('callback') ? { callback: params.get('callback') } : {}),
    };
    return validRequest(request) ? { v: exports.EXTERNAL_SIGNER_PROTOCOL_VERSION, ...request } : null;
}
/** A malformed envelope must never fall back to the three bare binding fields. */
function hasExternalSignMessageResponseFields(record) {
    return ['v', 'action', 'requestId', 'signedMessage', 'algorithm'].some((key) => key in record);
}
function parseExternalSignMessageResponse(raw) {
    let value;
    try {
        value = typeof raw === 'string' ? JSON.parse(raw) : raw;
    }
    catch {
        return null;
    }
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return null;
    const { v, action, requestId, ownerGlobalMetaId, ownerPublicKey, mvcAddress, signedMessage, signature, algorithm } = value;
    if (v !== exports.EXTERNAL_SIGNER_PROTOCOL_VERSION || action !== 'signMessage'
        || !nonEmpty(ownerGlobalMetaId) || !nonEmpty(ownerPublicKey) || !nonEmpty(signedMessage) || !nonEmpty(signature)
        || (requestId !== undefined && !nonEmpty(requestId))
        || (mvcAddress !== undefined && !nonEmpty(mvcAddress))
        || (algorithm !== undefined && !nonEmpty(algorithm)))
        return null;
    return {
        v, action, ownerGlobalMetaId, ownerPublicKey, signedMessage, signature,
        ...(requestId !== undefined ? { requestId } : {}),
        ...(mvcAddress !== undefined ? { mvcAddress } : {}),
        ...(algorithm !== undefined ? { algorithm } : {}),
    };
}
