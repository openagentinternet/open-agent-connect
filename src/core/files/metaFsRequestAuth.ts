import { createHash, randomBytes } from 'node:crypto';
import { mvc } from 'meta-contract';
import { derivePrivateKeyHex, type DerivedIdentity } from '../identity/deriveIdentity';

export const METAFS_AUTH_HEADER_ADDRESS = 'X-MetaID-Address';
export const METAFS_AUTH_HEADER_PUBLIC_KEY = 'X-MetaID-PublicKey';
export const METAFS_AUTH_HEADER_TIMESTAMP = 'X-MetaID-Timestamp';
export const METAFS_AUTH_HEADER_NONCE = 'X-MetaID-Nonce';
export const METAFS_AUTH_HEADER_SIGNATURE = 'X-MetaID-Signature';

const VISIBLE_ASCII_NONCE_PATTERN = /^[\x21-\x7e]{8,128}$/u;
const NONCE_BYTES = 16;

export interface MetaFsSignedRequestInput {
  method: string;
  pathWithQuery: string;
  rawBody?: string | Uint8Array | null;
}

export interface MetaFsRequestSigner {
  address: string;
  metaId: string;
  signRequest(input: MetaFsSignedRequestInput): Record<string, string>;
}

export interface CreateMetaFsRequestSignerInput {
  identity: Pick<DerivedIdentity, 'mnemonic' | 'path' | 'addresses' | 'mvcAddress' | 'metaId'>;
  now?: () => number;
  nonce?: () => string;
}

function normalizeText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function toBodyBuffer(rawBody: string | Uint8Array | null | undefined): Buffer {
  if (typeof rawBody === 'string') return Buffer.from(rawBody, 'utf8');
  if (rawBody instanceof Uint8Array) return Buffer.from(rawBody);
  return Buffer.alloc(0);
}

export function sha256Hex(data: string | Uint8Array): string {
  const buffer = typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data);
  return createHash('sha256').update(buffer).digest('hex');
}

export function buildMetaFsCanonicalRequest(input: {
  method: string;
  pathWithQuery: string;
  timestamp: string;
  nonce: string;
  bodyHashHex: string;
}): string {
  const method = normalizeText(input.method).toUpperCase();
  const timestamp = normalizeText(input.timestamp);
  const nonce = normalizeText(input.nonce);
  const bodyHashHex = normalizeText(input.bodyHashHex).toLowerCase();
  if (!method || !input.pathWithQuery || !timestamp || !nonce || !bodyHashHex) {
    throw new Error('MetaFS canonical request requires method, path, timestamp, nonce, and body hash.');
  }
  return `${method}\n${input.pathWithQuery}\n${timestamp}\n${nonce}\n${bodyHashHex}`;
}

export async function createMetaFsRequestSigner(
  input: CreateMetaFsRequestSignerInput,
): Promise<MetaFsRequestSigner> {
  const address = normalizeText(input.identity.addresses?.mvc) || normalizeText(input.identity.mvcAddress);
  const metaId = normalizeText(input.identity.metaId);
  const mnemonic = normalizeText(input.identity.mnemonic);
  const path = normalizeText(input.identity.path);
  if (!address || !metaId || !mnemonic || !path) {
    throw new Error('MetaFS request signing requires an MVC address, metaId, mnemonic, and derivation path.');
  }

  const privateKeyHex = await derivePrivateKeyHex({ mnemonic, path });
  if (!privateKeyHex) {
    throw new Error('MetaFS request signing could not derive the MVC private key.');
  }
  const privateKey = new mvc.PrivateKey(privateKeyHex, mvc.Networks.livenet as never);
  const derivedAddress = privateKey.toAddress(mvc.Networks.livenet as never).toString();
  if (derivedAddress !== address) {
    throw new Error('MetaFS request signing identity address does not match the derived MVC key.');
  }
  const expectedMetaId = sha256Hex(address);
  if (metaId.toLowerCase() !== expectedMetaId) {
    throw new Error('MetaFS request signing metaId must equal SHA256(address).');
  }

  const publicKeyHex = privateKey.publicKey.toHex();
  const now = input.now ?? (() => Date.now());
  const nextNonce = input.nonce ?? (() => randomBytes(NONCE_BYTES).toString('hex'));

  return {
    address,
    metaId,
    signRequest(request: MetaFsSignedRequestInput): Record<string, string> {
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
      const digest = createHash('sha256').update(canonical, 'utf8').digest();
      const signature = mvc.crypto.ECDSA.sign(digest, privateKey);
      if (!signature.hasLowS()) {
        throw new Error('MetaFS request signing produced a non-canonical signature.');
      }

      return {
        [METAFS_AUTH_HEADER_ADDRESS]: address,
        [METAFS_AUTH_HEADER_PUBLIC_KEY]: publicKeyHex,
        [METAFS_AUTH_HEADER_TIMESTAMP]: timestamp,
        [METAFS_AUTH_HEADER_NONCE]: nonce,
        [METAFS_AUTH_HEADER_SIGNATURE]: signature.toDER().toString('hex'),
      };
    },
  };
}
