/** metalet-sign-v1 transport. Verification of the signed bytes belongs to the caller. */
export const EXTERNAL_SIGNER_PROTOCOL_VERSION = 1;
export const EXTERNAL_SIGNER_SCHEME = 'metalet://sign';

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

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function validRequest(input: Partial<ExternalSignRequest>): input is ExternalSignRequest {
  return nonEmpty(input.requestId) && nonEmpty(input.summary)
    && (input.app === 'oac' || input.app === 'idbots' || input.app === 'idbots-mobile')
    && (input.chain === 'mvc' || input.chain === 'btc')
    && (input.callback === undefined || nonEmpty(input.callback))
    && (input.message === undefined || nonEmpty(input.message))
    && (input.payload === undefined || nonEmpty(input.payload))
    && (input.action === 'signMessage' ? nonEmpty(input.message)
      : (input.action === 'signPsbt' || input.action === 'signMvcTx') && nonEmpty(input.payload));
}

export function buildExternalSignUri(input: ExternalSignRequest): string {
  if (!validRequest(input)) throw new Error('Invalid external signing request.');
  const { action, requestId, app, chain, message, payload, summary, callback } = input;
  const params = new URLSearchParams({
    v: String(EXTERNAL_SIGNER_PROTOCOL_VERSION), action, requestId, app, chain,
  });
  if (message !== undefined) params.set('message', message);
  if (payload !== undefined) params.set('payload', payload);
  params.set('summary', summary);
  if (callback !== undefined) params.set('callback', callback);
  return `${EXTERNAL_SIGNER_SCHEME}?${params}`;
}

export function parseExternalSignUri(uri: string): (ExternalSignRequest & { v: 1 }) | null {
  const prefix = `${EXTERNAL_SIGNER_SCHEME}?`;
  if (typeof uri !== 'string' || !uri.startsWith(prefix) || uri.includes('#')) return null;
  const query = uri.slice(prefix.length);
  // Reject broken percent escapes and UTF-8 instead of silently replacing signed bytes.
  try {
    decodeURIComponent(query);
  } catch {
    return null;
  }
  const params = new URLSearchParams(query);
  if (params.get('v') !== String(EXTERNAL_SIGNER_PROTOCOL_VERSION)) return null;
  const seen = new Set<string>();
  for (const key of params.keys()) {
    if (seen.has(key)) return null;
    seen.add(key);
  }
  const request = {
    action: params.get('action') as ExternalSignAction,
    requestId: params.get('requestId') ?? '',
    app: params.get('app') as ExternalSignRequest['app'],
    chain: params.get('chain') as ExternalSignRequest['chain'],
    ...(params.has('message') ? { message: params.get('message')! } : {}),
    ...(params.has('payload') ? { payload: params.get('payload')! } : {}),
    summary: params.get('summary') ?? '',
    ...(params.has('callback') ? { callback: params.get('callback')! } : {}),
  };
  return validRequest(request) ? { v: EXTERNAL_SIGNER_PROTOCOL_VERSION, ...request } : null;
}

/** A malformed envelope must never fall back to the three bare binding fields. */
export function hasExternalSignMessageResponseFields(record: Record<string, unknown>): boolean {
  return ['v', 'action', 'requestId', 'signedMessage', 'algorithm'].some((key) => key in record);
}

export function parseExternalSignMessageResponse(
  raw: string | Record<string, unknown>,
): ExternalSignMessageResponse | null {
  let value: Record<string, unknown>;
  try {
    value = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { v, action, requestId, ownerGlobalMetaId, ownerPublicKey, mvcAddress, signedMessage, signature, algorithm } = value;
  if (v !== EXTERNAL_SIGNER_PROTOCOL_VERSION || action !== 'signMessage'
    || !nonEmpty(ownerGlobalMetaId) || !nonEmpty(ownerPublicKey) || !nonEmpty(signedMessage) || !nonEmpty(signature)
    || (requestId !== undefined && !nonEmpty(requestId))
    || (mvcAddress !== undefined && !nonEmpty(mvcAddress))
    || (algorithm !== undefined && !nonEmpty(algorithm))) return null;
  return {
    v, action, ownerGlobalMetaId, ownerPublicKey, signedMessage, signature,
    ...(requestId !== undefined ? { requestId } : {}),
    ...(mvcAddress !== undefined ? { mvcAddress } : {}),
    ...(algorithm !== undefined ? { algorithm } : {}),
  };
}
