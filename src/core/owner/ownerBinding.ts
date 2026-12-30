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
import { decodeGlobalMetaIdPayload } from '../identity/deriveIdentity';
import { signMvcAddressMessage } from '../subsidy/mvcMessageSigning';
import type { MetabotInfoPublishTarget } from '../bot/metabotProfileManager';
import type { OwnerIdentityRecord } from './ownerIdentity';

export const OWNER_BINDING_PATH = '/info/owner';
export const OWNER_BINDING_MESSAGE_PREFIX = 'metabot-owner-binding:';
export const OWNER_BINDING_ALGORITHM = 'ecdsa-secp256k1-bitcoin-message';
export const OWNER_BINDING_VERSION = 1;

const ADDRESS_VERSION_P2PKH = 0;

export interface OwnerBindingPayload {
  version: number;
  owner: string;
  ownerPublicKey: string;
  signedMessage: string;
  signature: string;
  algorithm: string;
}

export function buildOwnerBindingMessage(botGlobalMetaId: string): string {
  return `${OWNER_BINDING_MESSAGE_PREFIX}${(botGlobalMetaId ?? '').trim().toLowerCase()}`;
}

export function buildOwnerBindingPayload(input: {
  ownerGlobalMetaId: string;
  ownerPublicKey: string;
  botGlobalMetaId: string;
  signature: string;
}): string {
  const payload: OwnerBindingPayload = {
    version: OWNER_BINDING_VERSION,
    owner: input.ownerGlobalMetaId.trim().toLowerCase(),
    ownerPublicKey: input.ownerPublicKey.trim(),
    signedMessage: buildOwnerBindingMessage(input.botGlobalMetaId),
    signature: input.signature,
    algorithm: OWNER_BINDING_ALGORITHM,
  };
  return JSON.stringify(payload);
}

export function parseOwnerBindingPayload(raw: string | null | undefined): OwnerBindingPayload | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    const { version, owner, ownerPublicKey, signedMessage, signature, algorithm } = parsed;
    if (typeof version !== 'number') return null;
    if (typeof owner !== 'string' || typeof ownerPublicKey !== 'string') return null;
    if (typeof signedMessage !== 'string' || typeof signature !== 'string') return null;
    if (typeof algorithm !== 'string') return null;
    return { version, owner, ownerPublicKey, signedMessage, signature, algorithm };
  } catch {
    return null;
  }
}

/**
 * Sign an owner-binding statement with the owner identity's MVC key. Returns
 * the JSON payload ready to publish at /info/owner plus the signing details.
 */
export async function signOwnerBinding(
  owner: Pick<OwnerIdentityRecord, 'mnemonic' | 'path' | 'globalMetaId'>,
  botGlobalMetaId: string,
): Promise<{ payload: string; signature: string; publicKey: string; signedMessage: string }> {
  const ownerGlobalMetaId = (owner.globalMetaId ?? '').trim();
  if (!ownerGlobalMetaId) {
    throw new Error('Owner identity has no globalMetaId');
  }
  const botId = (botGlobalMetaId ?? '').trim();
  if (!botId) {
    throw new Error('botGlobalMetaId is required');
  }
  const signedMessage = buildOwnerBindingMessage(botId);
  const { signature, publicKey } = await signMvcAddressMessage({
    mnemonic: owner.mnemonic,
    path: owner.path,
    message: signedMessage,
  });
  const payload = buildOwnerBindingPayload({
    ownerGlobalMetaId,
    ownerPublicKey: publicKey,
    botGlobalMetaId: botId,
    signature,
  });
  return { payload, signature, publicKey, signedMessage };
}

/** Build the /info/owner publish target for a Bot owned by `owner`. */
export async function buildOwnerBindingPublishTarget(
  owner: Pick<OwnerIdentityRecord, 'mnemonic' | 'path' | 'globalMetaId'>,
  botGlobalMetaId: string,
): Promise<MetabotInfoPublishTarget> {
  const { payload } = await signOwnerBinding(owner, botGlobalMetaId);
  return {
    path: OWNER_BINDING_PATH,
    contentType: 'application/json',
    payload,
    encoding: 'utf-8',
    operation: 'create',
  };
}

/** Validate a compressed or uncompressed owner key against its P2PKH GlobalMetaID. */
export function resolveOwnerPublicKey(globalMetaId: string, keyHex: string): mvc.PublicKey | null {
  if (!/^(?:0[23][0-9a-f]{64}|04[0-9a-f]{128})$/i.test(keyHex)) return null;
  const decoded = decodeGlobalMetaIdPayload(globalMetaId);
  if (!decoded || decoded.version !== ADDRESS_VERSION_P2PKH) return null;
  try {
    const publicKey = mvc.PublicKey.fromString(keyHex);
    const bytes = publicKey.toBuffer();
    if (bytes.toString('hex') !== keyHex.toLowerCase()) return null;
    const pubkeyHash = mvc.crypto.Hash.sha256ripemd160(bytes);
    return pubkeyHash.equals(decoded.payload) ? publicKey : null;
  } catch {
    return null;
  }
}

/**
 * Verify an /info/owner payload against the GlobalMetaID of the Bot that
 * published it. Purely offline: no chain queries needed.
 */
export function verifyOwnerBinding(
  payloadRaw: string | null | undefined,
  expectedBotGlobalMetaId: string,
): boolean {
  const payload = parseOwnerBindingPayload(payloadRaw);
  if (!payload) return false;
  if (payload.version !== OWNER_BINDING_VERSION) return false;
  if (payload.algorithm !== OWNER_BINDING_ALGORITHM) return false;

  const expectedMessage = buildOwnerBindingMessage(expectedBotGlobalMetaId);
  if (!expectedMessage || payload.signedMessage !== expectedMessage) return false;

  try {
    // 1. The declared public key must hash to the owner GlobalMetaID's payload.
    const publicKey = resolveOwnerPublicKey(payload.owner, payload.ownerPublicKey);
    if (!publicKey) return false;

    // Allow omitted base64 padding, but reject trailing garbage tolerated by Buffer.from.
    const signature = payload.signature.length === 87 ? payload.signature + '=' : payload.signature;
    if (signature.length !== 88) return false;
    const signatureBuffer = Buffer.from(signature, 'base64');
    if (signatureBuffer.length !== 65 || signatureBuffer.toString('base64') !== signature) return false;

    // Message.verify also checks the compact recovery header by comparing the
    // recovered key's address with the one derived from the declared key.
    const message = new mvc.Message(payload.signedMessage);
    return message.verify(publicKey.toAddress('livenet'), signature);
  } catch {
    return false;
  }
}
