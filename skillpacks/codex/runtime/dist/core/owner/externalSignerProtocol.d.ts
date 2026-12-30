/** metalet-sign-v1 transport. Verification of the signed bytes belongs to the caller. */
export declare const EXTERNAL_SIGNER_PROTOCOL_VERSION = 1;
export declare const EXTERNAL_SIGNER_SCHEME = "metalet://sign";
export type ExternalSignAction = 'signMessage' | 'signPsbt' | 'signMvcTx';
export interface ExternalSignRequest {
    action: ExternalSignAction;
    requestId: string;
    app: 'oac' | 'idbots' | 'idbots-mobile';
    chain: 'mvc' | 'btc';
    message?: string;
    payload?: string;
    summary: string;
    callback?: string;
}
export interface ExternalSignMessageResponse {
    v: 1;
    requestId?: string;
    action: 'signMessage';
    ownerGlobalMetaId: string;
    ownerPublicKey: string;
    mvcAddress?: string;
    signedMessage: string;
    signature: string;
    algorithm?: string;
}
export declare function buildExternalSignUri(input: ExternalSignRequest): string;
export declare function parseExternalSignUri(uri: string): (ExternalSignRequest & {
    v: 1;
}) | null;
/** A malformed envelope must never fall back to the three bare binding fields. */
export declare function hasExternalSignMessageResponseFields(record: Record<string, unknown>): boolean;
export declare function parseExternalSignMessageResponse(raw: string | Record<string, unknown>): ExternalSignMessageResponse | null;
