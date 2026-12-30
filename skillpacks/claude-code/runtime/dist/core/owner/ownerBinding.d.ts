/**
 * Owner binding: the local human owner signs a binding statement over the
 * Bot's GlobalMetaID with their MVC identity key (secp256k1, Bitcoin Signed
 * Message format). The Bot publishes the signature in an /info/owner pin, so
 * the binding carries both parties' consent: the pin itself is signed by the
 * Bot's key on-chain, and the embedded signature proves the human owner's
 * consent. Ported from IDBots ownerBindingService.ts (same wire format).
 *
 * Third-party verification is self-contained:
 *   1. decode payload.owner (GlobalMetaID) -> pubkey hash
 *   2. hash160(payload.ownerPublicKey) must equal that hash
 *   3. payload.signedMessage must match this Bot's GlobalMetaID
 *   4. ECDSA-verify payload.signature over magicHash(signedMessage) with
 *      payload.ownerPublicKey
 */
import { mvc } from 'meta-contract';
import type { MetabotInfoPublishTarget } from '../bot/metabotProfileManager';
import type { OwnerIdentityRecord } from './ownerIdentity';
export declare const OWNER_BINDING_PATH = "/info/owner";
export declare const OWNER_BINDING_MESSAGE_PREFIX = "metabot-owner-binding:";
export declare const OWNER_BINDING_ALGORITHM = "ecdsa-secp256k1-bitcoin-message";
export declare const OWNER_BINDING_VERSION = 1;
export interface OwnerBindingPayload {
    version: number;
    owner: string;
    ownerPublicKey: string;
    signedMessage: string;
    signature: string;
    algorithm: string;
}
export declare function buildOwnerBindingMessage(botGlobalMetaId: string): string;
export declare function buildOwnerBindingPayload(input: {
    ownerGlobalMetaId: string;
    ownerPublicKey: string;
    botGlobalMetaId: string;
    signature: string;
}): string;
export declare function parseOwnerBindingPayload(raw: string | null | undefined): OwnerBindingPayload | null;
/**
 * Sign an owner-binding statement with the owner identity's MVC key. Returns
 * the JSON payload ready to publish at /info/owner plus the signing details.
 */
export declare function signOwnerBinding(owner: Pick<OwnerIdentityRecord, 'mnemonic' | 'path' | 'globalMetaId'>, botGlobalMetaId: string): Promise<{
    payload: string;
    signature: string;
    publicKey: string;
    signedMessage: string;
}>;
/** Build the /info/owner publish target for a Bot owned by `owner`. */
export declare function buildOwnerBindingPublishTarget(owner: Pick<OwnerIdentityRecord, 'mnemonic' | 'path' | 'globalMetaId'>, botGlobalMetaId: string): Promise<MetabotInfoPublishTarget>;
/** Validate a compressed or uncompressed owner key against its P2PKH GlobalMetaID. */
export declare function resolveOwnerPublicKey(globalMetaId: string, keyHex: string): mvc.PublicKey | null;
/**
 * Verify an /info/owner payload against the GlobalMetaID of the Bot that
 * published it. Purely offline: no chain queries needed.
 */
export declare function verifyOwnerBinding(payloadRaw: string | null | undefined, expectedBotGlobalMetaId: string): boolean;
