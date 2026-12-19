"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.METAFS_AUTH_HEADER_SIGNATURE = exports.METAFS_AUTH_HEADER_NONCE = exports.METAFS_AUTH_HEADER_TIMESTAMP = exports.METAFS_AUTH_HEADER_PUBLIC_KEY = exports.METAFS_AUTH_HEADER_ADDRESS = void 0;
exports.sha256Hex = sha256Hex;
exports.buildMetaFsCanonicalRequest = buildMetaFsCanonicalRequest;
exports.createMetaFsRequestSigner = createMetaFsRequestSigner;
const node_crypto_1 = require("node:crypto");
const meta_contract_1 = require("meta-contract");
const deriveIdentity_1 = require("../identity/deriveIdentity");
exports.METAFS_AUTH_HEADER_ADDRESS = 'X-MetaID-Address';
exports.METAFS_AUTH_HEADER_PUBLIC_KEY = 'X-MetaID-PublicKey';
exports.METAFS_AUTH_HEADER_TIMESTAMP = 'X-MetaID-Timestamp';
exports.METAFS_AUTH_HEADER_NONCE = 'X-MetaID-Nonce';
exports.METAFS_AUTH_HEADER_SIGNATURE = 'X-MetaID-Signature';
const VISIBLE_ASCII_NONCE_PATTERN = /^[\x21-\x7e]{8,128}$/u;
const NONCE_BYTES = 16;
function normalizeText(value) {
    return typeof value === 'string' ? value.trim() : '';
}
function toBodyBuffer(rawBody) {
    if (typeof rawBody === 'string')
        return Buffer.from(rawBody, 'utf8');
    if (rawBody instanceof Uint8Array)
        return Buffer.from(rawBody);
    return Buffer.alloc(0);
}
function sha256Hex(data) {
    const buffer = typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data);
    return (0, node_crypto_1.createHash)('sha256').update(buffer).digest('hex');
}
function buildMetaFsCanonicalRequest(input) {
    const method = normalizeText(input.method).toUpperCase();
    const timestamp = normalizeText(input.timestamp);
    const nonce = normalizeText(input.nonce);
    const bodyHashHex = normalizeText(input.bodyHashHex).toLowerCase();
    if (!method || !input.pathWithQuery || !timestamp || !nonce || !bodyHashHex) {
        throw new Error('MetaFS canonical request requires method, path, timestamp, nonce, and body hash.');
    }
    return `${method}\n${input.pathWithQuery}\n${timestamp}\n${nonce}\n${bodyHashHex}`;
}
async function createMetaFsRequestSigner(input) {
    const address = normalizeText(input.identity.addresses?.mvc) || normalizeText(input.identity.mvcAddress);
    const metaId = normalizeText(input.identity.metaId);
    const mnemonic = normalizeText(input.identity.mnemonic);
    const path = normalizeText(input.identity.path);
    if (!address || !metaId || !mnemonic || !path) {
        throw new Error('MetaFS request signing requires an MVC address, metaId, mnemonic, and derivation path.');
    }
    const privateKeyHex = await (0, deriveIdentity_1.derivePrivateKeyHex)({ mnemonic, path });
    if (!privateKeyHex) {
        throw new Error('MetaFS request signing could not derive the MVC private key.');
    }
    const privateKey = new meta_contract_1.mvc.PrivateKey(privateKeyHex, meta_contract_1.mvc.Networks.livenet);
    const derivedAddress = privateKey.toAddress(meta_contract_1.mvc.Networks.livenet).toString();
    if (derivedAddress !== address) {
        throw new Error('MetaFS request signing identity address does not match the derived MVC key.');
    }
    const expectedMetaId = sha256Hex(address);
    if (metaId.toLowerCase() !== expectedMetaId) {
        throw new Error('MetaFS request signing metaId must equal SHA256(address).');
    }
    const publicKeyHex = privateKey.publicKey.toHex();
    const now = input.now ?? (() => Date.now());
    const nextNonce = input.nonce ?? (() => (0, node_crypto_1.randomBytes)(NONCE_BYTES).toString('hex'));
    return {
        address,
        metaId,
        signRequest(request) {
            const method = normalizeText(request.method).toUpperCase();
            if (!method || typeof request.pathWithQuery !== 'string' || !request.pathWithQuery) {
                throw new Error('MetaFS request signing requires an HTTP method and path.');
            }
            const timestampMs = now();
            if (!Number.isFinite(timestampMs) || timestampMs < 0) {
                throw new Error('MetaFS request signing requires a valid timestamp.');
            }
            const timestamp = String(Math.floor(timestampMs / 1000));
            const nonce = nextNonce();
            if (!VISIBLE_ASCII_NONCE_PATTERN.test(nonce)) {
                throw new Error('MetaFS request nonce must be 8-128 visible ASCII characters.');
            }
            const bodyHashHex = sha256Hex(toBodyBuffer(request.rawBody));
            const canonical = buildMetaFsCanonicalRequest({
                method,
                pathWithQuery: request.pathWithQuery,
                timestamp,
                nonce,
                bodyHashHex,
            });
            const digest = (0, node_crypto_1.createHash)('sha256').update(canonical, 'utf8').digest();
            const signature = meta_contract_1.mvc.crypto.ECDSA.sign(digest, privateKey);
            if (!signature.hasLowS()) {
                throw new Error('MetaFS request signing produced a non-canonical signature.');
            }
            return {
                [exports.METAFS_AUTH_HEADER_ADDRESS]: address,
                [exports.METAFS_AUTH_HEADER_PUBLIC_KEY]: publicKeyHex,
                [exports.METAFS_AUTH_HEADER_TIMESTAMP]: timestamp,
                [exports.METAFS_AUTH_HEADER_NONCE]: nonce,
                [exports.METAFS_AUTH_HEADER_SIGNATURE]: signature.toDER().toString('hex'),
            };
        },
    };
}
