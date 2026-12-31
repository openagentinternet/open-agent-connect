/**
 * On-chain MetaBot PIN Engram Protocol (`/protocols/metabot-engram`).
 *
 * Wire-compatible with IDBots PR #283: deterministic HKDF-SHA256 key derivation
 * from BIP-39 mnemonic + GlobalMetaID, gzip + AES-256-GCM authenticated body,
 * plaintext structural worldline header (`prevPinId`, `refs[]`, `occurredAt`,
 * `contentHash`).
 */

import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { mnemonicToSeedSync } from '@scure/bip39';
import type { EngramMemoryLayer, EngramNodeKind } from './engramStore';

export const ENGRAM_PIN_PATH = '/protocols/metabot-engram';
export const ENGRAM_PIN_VERSION = 1;
export const ENGRAM_PIN_CIPHER = 'aes-256-gcm';
export const ENGRAM_PIN_KDF = 'hkdf-sha256:metabot-engram-v1';
export const ENGRAM_PIN_ENCODING = 'gzip';
export const ENGRAM_PIN_MAX_REFS = 16;

const ENGRAM_KDF_SALT_PREFIX = 'idbots-engram-v1:';
const ENGRAM_KDF_INFO = 'metabot-engram-key';
const ENGRAM_KEY_BYTES = 32;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;

export interface EngramPinPlaintextBody {
  nodeId: string;
  title: string;
  summary: string;
  synapses: Array<{
    targetNodeId: string;
    targetPinId: string | null;
    edgeKind: string;
    weight: number;
    rationale: string | null;
  }>;
  meta?: Record<string, unknown>;
}

export interface EngramPinEnvelope {
  v: typeof ENGRAM_PIN_VERSION;
  kind: EngramNodeKind;
  layer: EngramMemoryLayer;
  prevPinId: string | null;
  refs: string[];
  occurredAt: number;
  period?: { from: number; to: number };
  contentHash: string;
  cipher: typeof ENGRAM_PIN_CIPHER;
  kdf: typeof ENGRAM_PIN_KDF;
  encoding: typeof ENGRAM_PIN_ENCODING;
  keyScope: 'owner' | 'bot';
  payloadEnc: string;
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    const input = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(input).sort()) {
      if (input[key] !== undefined) out[key] = canonicalize(input[key]);
    }
    return out;
  }
  return value;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

export function deriveEngramKey(mnemonic: string, globalMetaId: string): Buffer {
  const normalized = mnemonic.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) throw new Error('deriveEngramKey requires a non-empty mnemonic');
  const seed = mnemonicToSeedSync(normalized);
  const salt = `${ENGRAM_KDF_SALT_PREFIX}${globalMetaId.trim()}`;
  return Buffer.from(
    hkdfSync('sha256', Buffer.from(seed), Buffer.from(salt, 'utf8'), ENGRAM_KDF_INFO, ENGRAM_KEY_BYTES),
  );
}

export function buildEncryptedEngramEnvelope(input: {
  key: Buffer;
  keyScope: 'owner' | 'bot';
  kind: EngramNodeKind;
  layer: EngramMemoryLayer;
  prevPinId: string | null;
  refs: readonly string[];
  occurredAt: number;
  period?: { from: number; to: number };
  body: EngramPinPlaintextBody;
}): EngramPinEnvelope {
  const canonicalBody = canonicalJson(input.body);
  const contentHash = createHash('sha256').update(canonicalBody, 'utf8').digest('hex');
  const compressed = gzipSync(Buffer.from(canonicalBody, 'utf8'));

  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv('aes-256-gcm', input.key, nonce);
  const bodyBuf = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const tag = cipher.getAuthTag();
  const encrypted = Buffer.concat([nonce, tag, bodyBuf]);

  const uniqueRefs = [...new Set(
    input.refs
      .map((ref) => String(ref ?? '').trim())
      .filter((ref) => Boolean(ref) && ref !== input.prevPinId),
  )].slice(0, ENGRAM_PIN_MAX_REFS);

  return {
    v: ENGRAM_PIN_VERSION,
    kind: input.kind,
    layer: input.layer,
    prevPinId: input.prevPinId?.trim() || null,
    refs: uniqueRefs,
    occurredAt: Math.floor(input.occurredAt),
    ...(input.period ? { period: input.period } : {}),
    contentHash,
    cipher: ENGRAM_PIN_CIPHER,
    kdf: ENGRAM_PIN_KDF,
    encoding: ENGRAM_PIN_ENCODING,
    keyScope: input.keyScope,
    payloadEnc: encrypted.toString('base64'),
  };
}

export function decryptEngramEnvelope(
  key: Buffer,
  envelope: EngramPinEnvelope,
): EngramPinPlaintextBody {
  if (envelope.v !== ENGRAM_PIN_VERSION || envelope.cipher !== ENGRAM_PIN_CIPHER) {
    throw new Error(`Unsupported Engram envelope: v=${String(envelope.v)} cipher=${String(envelope.cipher)}`);
  }
  const raw = Buffer.from(envelope.payloadEnc, 'base64');
  if (raw.length < NONCE_BYTES + TAG_BYTES) {
    throw new Error('Engram encrypted payload too short');
  }
  const nonce = raw.subarray(0, NONCE_BYTES);
  const tag = raw.subarray(NONCE_BYTES, NONCE_BYTES + TAG_BYTES);
  const ciphertext = raw.subarray(NONCE_BYTES + TAG_BYTES);
  const decipher = createDecipheriv('aes-256-gcm', key, nonce);
  decipher.setAuthTag(tag);
  const compressed = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  const jsonText = gunzipSync(compressed).toString('utf8');
  const actualHash = createHash('sha256').update(jsonText, 'utf8').digest('hex');
  if (envelope.contentHash && actualHash !== envelope.contentHash) {
    throw new Error('Engram payload contentHash mismatch');
  }
  return JSON.parse(jsonText) as EngramPinPlaintextBody;
}
