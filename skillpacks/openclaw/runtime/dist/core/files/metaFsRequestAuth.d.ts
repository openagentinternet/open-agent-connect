import { type DerivedIdentity } from '../identity/deriveIdentity';
export declare const METAFS_AUTH_HEADER_ADDRESS = "X-MetaID-Address";
export declare const METAFS_AUTH_HEADER_PUBLIC_KEY = "X-MetaID-PublicKey";
export declare const METAFS_AUTH_HEADER_TIMESTAMP = "X-MetaID-Timestamp";
export declare const METAFS_AUTH_HEADER_NONCE = "X-MetaID-Nonce";
export declare const METAFS_AUTH_HEADER_SIGNATURE = "X-MetaID-Signature";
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
export declare function sha256Hex(data: string | Uint8Array): string;
export declare function buildMetaFsCanonicalRequest(input: {
    method: string;
    pathWithQuery: string;
    timestamp: string;
    nonce: string;
    bodyHashHex: string;
}): string;
export declare function createMetaFsRequestSigner(input: CreateMetaFsRequestSignerInput): Promise<MetaFsRequestSigner>;
