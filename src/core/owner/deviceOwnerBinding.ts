// Device -> Owner binding publish: the DEVICE identity (the machine-wide
// identity in `~/.metabot/owner/identity.json`, semantically the Device
// Identity) publishes an /info/owner pin whose payload embeds the ROOT OWNER
// identity's signature over `metabot-owner-binding:<deviceGlobalMetaId>`.
// The wire format, signing, and offline verification are exactly the Bot ->
// Device binding of ownerBinding.ts (`07-owner-binding`), with the Device as
// the subject — the protocol's generalized semantics: the /info/owner of X
// is the identity directly accountable for X.
//
// The broadcast itself (subsidy attempt + chain write + actionable funding
// error) is the shared identityChainPublisher machinery, so a non-profile
// identity (device or root owner) signs and pays for its own pins.
import type { ChainWriteResult } from '../chain/writePin';
import { IdentityPinPublishError, publishIdentityPin } from './identityChainPublisher';
import { buildOwnerBindingPayload, OWNER_BINDING_PATH, signOwnerBinding, verifyOwnerBinding } from './ownerBinding';
import type { OwnerIdentityRecord } from './ownerIdentity';
import type { RequestMvcGasSubsidyOptions, RequestMvcGasSubsidyResult } from '../subsidy/requestMvcGasSubsidy';
import type { Signer } from '../signing/signer';

export class DeviceOwnerBindingError extends Error {
  constructor(
    readonly code: 'invalid_subject' | 'invalid_signature' | 'watch_only_no_mnemonic' | 'chain_write_failed',
    message: string,
    readonly details?: { subsidyError?: string },
  ) {
    super(message);
    this.name = 'DeviceOwnerBindingError';
  }
}

export interface DeviceOwnerBindingSubsidyOutcome {
  /** False when no subsidy request ran (no requestSubsidy dependency injected). */
  requested: boolean;
  success: boolean;
  error?: string;
}

export interface PublishDeviceOwnerBindingResult {
  /** The signed /info/owner payload (owner signature over the device gmid). */
  payload: string;
  chainWrite: ChainWriteResult;
  subsidy: DeviceOwnerBindingSubsidyOutcome;
}

interface DeviceBindingPublishInput {
  device: Pick<OwnerIdentityRecord, 'globalMetaId' | 'mvcAddress' | 'mnemonic' | 'path'>;
  signer: Signer;
  requestSubsidy?: (options: RequestMvcGasSubsidyOptions) => Promise<RequestMvcGasSubsidyResult>;
}

function requireDeviceGlobalMetaId(device: DeviceBindingPublishInput['device']): string {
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
export async function publishDeviceOwnerBinding(input: DeviceBindingPublishInput & {
  rootOwner: Pick<OwnerIdentityRecord, 'globalMetaId' | 'mnemonic' | 'path' | 'signerMode'>;
}): Promise<PublishDeviceOwnerBindingResult> {
  const deviceGlobalMetaId = requireDeviceGlobalMetaId(input.device);
  if (input.rootOwner.signerMode === 'watch-only' || !input.rootOwner.mnemonic?.trim()) {
    throw new DeviceOwnerBindingError(
      'watch_only_no_mnemonic',
      'Root owner is watch-only. Run `metabot owner bind-challenge`, sign the message externally, then use `metabot owner bind-external`.',
    );
  }
  const { payload } = await signOwnerBinding(input.rootOwner, deviceGlobalMetaId);
  return publishBindingPayload(input, payload);
}

/** Verify consent for this device offline before requesting a subsidy or writing a pin. */
export async function publishDeviceOwnerBindingWithExternalSignature(input: DeviceBindingPublishInput & {
  ownerGlobalMetaId: string;
  ownerPublicKey: string;
  signature: string;
}): Promise<PublishDeviceOwnerBindingResult> {
  const deviceGlobalMetaId = requireDeviceGlobalMetaId(input.device);
  const payload = buildOwnerBindingPayload({
    ownerGlobalMetaId: input.ownerGlobalMetaId,
    ownerPublicKey: input.ownerPublicKey,
    botGlobalMetaId: deviceGlobalMetaId,
    signature: input.signature,
  });
  if (!verifyOwnerBinding(payload, deviceGlobalMetaId)) {
    throw new DeviceOwnerBindingError(
      'invalid_signature',
      'The external root owner signature does not verify for this device and owner public key.',
    );
  }
  return publishBindingPayload(input, payload);
}

async function publishBindingPayload(
  input: DeviceBindingPublishInput,
  payload: string,
): Promise<PublishDeviceOwnerBindingResult> {
  try {
    const { chainWrite, subsidy } = await publishIdentityPin({
      identity: input.device,
      signer: input.signer,
      requestSubsidy: input.requestSubsidy,
      request: {
        operation: 'create',
        path: OWNER_BINDING_PATH,
        contentType: 'application/json',
        payload,
        encoding: 'utf-8',
        encryption: '0',
        version: '1.0',
        network: 'mvc',
      },
    });
    return { payload, chainWrite, subsidy };
  } catch (error) {
    if (error instanceof IdentityPinPublishError) {
      throw new DeviceOwnerBindingError(error.code, error.message, error.details);
    }
    throw error;
  }
}
