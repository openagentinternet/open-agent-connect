/**
 * Daemon-side root-owner handler group: the /api/owner/* verbs backing the
 * `metabot owner *` CLI surface (trust tiers P1). Thin ports over
 * core/owner/rootOwnerIdentity and device binding. Both signing modes use
 * the same device signer, traffic sponsor and trust cache invalidation.
 */

import { randomUUID } from 'node:crypto';
import { convertToGlobalMetaId } from '../core/identity/deriveIdentity';
import {
  commandFailed,
  commandSuccess,
  type MetabotCommandResult,
} from '../core/contracts/commandResult';
import {
  DeviceOwnerBindingError,
  publishDeviceOwnerBinding,
  publishDeviceOwnerBindingWithExternalSignature,
} from '../core/owner/deviceOwnerBinding';
import {
  buildExternalSignUri,
  hasExternalSignMessageResponseFields,
  parseExternalSignMessageResponse,
} from '../core/owner/externalSignerProtocol';
import { buildOwnerBindingMessage, OWNER_BINDING_ALGORITHM, OWNER_BINDING_PATH } from '../core/owner/ownerBinding';
import {
  readOwnerIdentity,
  type OwnerIdentityRecord,
} from '../core/owner/ownerIdentity';
import { createOwnerSigner } from '../core/owner/ownerSigner';
import {
  createRootOwnerIdentity,
  importRootOwnerIdentity,
  importWatchOnlyRootOwnerIdentity,
  loadRootOwnerIdentity,
  renameRootOwnerIdentity,
  revealRootOwnerMnemonic,
  RootOwnerIdentityError,
  toRootOwnerIdentityPublic,
  validateWatchOnlyRootOwnerIdentity,
} from '../core/owner/rootOwnerIdentity';
import type { ChainAdapterRegistry } from '../core/chain/adapters/types';
import { createTrustCacheStore } from '../core/trust/trustCacheStore';
import type { RequestMvcGasSubsidyOptions, RequestMvcGasSubsidyResult } from '../core/subsidy/requestMvcGasSubsidy';
import type { ResolveSponsorWritePin } from '../core/signing/localMnemonicSigner';
import type { Signer } from '../core/signing/signer';
import type { MetabotDaemonHttpHandlers } from './routes/types';

export interface OwnerDaemonHandlersInput {
  /** The machine-wide system home that owns `~/.metabot/owner/`. */
  systemHomeDir: string;
  /** Chain adapters for the device signer used by `bindDevice`. */
  adapters?: ChainAdapterRegistry;
  /** MVC traffic (代付) sponsor hook for the device signer; absent = self-pay. */
  resolveSponsorWritePin?: ResolveSponsorWritePin;
  /** Test seam: full override of the device signer construction. */
  createSigner?: (identity: OwnerIdentityRecord) => Signer;
  /** Optional device-wallet subsidy hook shared by both binding modes. */
  requestSubsidy?: (options: RequestMvcGasSubsidyOptions) => Promise<RequestMvcGasSubsidyResult>;
  /** Drop in-memory peer tiers after the device's trust root changes. */
  onTrustConfigChanged?: () => void;
  /**
   * Device→owner binding state for the `who` read (trust tiers UI): 'bound'
   * when the device identity's /info/owner pin names the root owner,
   * 'unbound' when it does not, 'unknown' when it cannot be read.
   */
  deviceBindingStatus?: () => Promise<'bound' | 'unbound' | 'unknown'>;
}

function rootOwnerFailure(error: unknown): MetabotCommandResult<never> {
  if (error instanceof RootOwnerIdentityError) {
    return commandFailed(error.code, error.message);
  }
  return commandFailed('root_owner_failed', error instanceof Error ? error.message : String(error));
}

function normalizeText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function missingDevice() {
  return commandFailed(
    'device_identity_missing',
    'No device identity exists on this machine. It is auto-created during onboarding; finish onboarding first.',
  );
}

function readExternalBinding(raw: Record<string, unknown> | string, deviceGlobalMetaId: string) {
  const options = typeof raw === 'string' ? { response: raw } : raw;
  if (options.saveWatchOnlyOwner !== undefined && typeof options.saveWatchOnlyOwner !== 'boolean') {
    return commandFailed('invalid_request', 'saveWatchOnlyOwner must be a boolean.');
  }
  const source = options.response === undefined ? options : options.response;
  if (typeof source !== 'string' && (!source || typeof source !== 'object' || Array.isArray(source))) {
    return commandFailed('invalid_response', 'Expected a signed message response.');
  }
  const fields = source as Record<string, unknown> | string;
  const enveloped = typeof fields === 'string' || hasExternalSignMessageResponseFields(fields);
  const response = enveloped ? parseExternalSignMessageResponse(fields) : null;
  if (enveloped && !response) {
    return commandFailed('invalid_response', 'Expected a v1 signMessage response.');
  }
  if (response && (response.signedMessage !== buildOwnerBindingMessage(deviceGlobalMetaId)
    || (response.algorithm && response.algorithm !== OWNER_BINDING_ALGORITHM))) {
    return commandFailed('invalid_signature', 'The signed message or algorithm does not match this device binding.');
  }

  const binding = response ?? (fields as Record<string, unknown>);
  const signature = normalizeText(binding.signature);
  const mvcAddress = normalizeText(binding.mvcAddress);
  let globalMetaId = normalizeText(binding.ownerGlobalMetaId);
  // Some extensions expose the MVC address instead of a GlobalMetaID.
  // Always cross-check the supplied address against the signing key below.
  if (binding.ownerGlobalMetaId === undefined && mvcAddress && mvcAddress.length <= 35) {
    try {
      globalMetaId = convertToGlobalMetaId(mvcAddress);
    } catch {
      return commandFailed('invalid_public_key', 'Invalid MVC address.');
    }
  }
  if (!signature) return commandFailed('invalid_signature', 'An external signature is required.');
  if (binding.mvcAddress !== undefined && !mvcAddress) {
    return commandFailed('invalid_public_key', 'Invalid MVC address.');
  }
  const identity = validateWatchOnlyRootOwnerIdentity({
    globalMetaId, publicKey: normalizeText(binding.ownerPublicKey), mvcAddress,
  });
  return {
    identity,
    signature,
    name: normalizeText(options.name),
    saveWatchOnlyOwner: options.saveWatchOnlyOwner !== false,
  };
}

export function createOwnerDaemonHandlers(
  input: OwnerDaemonHandlersInput,
): NonNullable<MetabotDaemonHttpHandlers['owner']> {
  const systemHomeDir = input.systemHomeDir;

  // Only one operation can choose a root owner while the first pin is in flight.
  let changingOwner = false;
  async function changeOwner(operation: () => Promise<MetabotCommandResult<unknown>>) {
    if (changingOwner) return commandFailed('root_owner_busy', 'Another root owner operation is in progress.');
    changingOwner = true;
    try {
      return await operation();
    } catch (error) {
      return rootOwnerFailure(error);
    } finally {
      changingOwner = false;
    }
  }

  async function bindDevice(externalInput?: Record<string, unknown> | string) {
    try {
      const device = await readOwnerIdentity(systemHomeDir).catch(() => null);
      if (!device) return missingDevice();
      const rootOwner = await loadRootOwnerIdentity(systemHomeDir);
      const external = externalInput === undefined ? null : readExternalBinding(externalInput, device.globalMetaId);
      if (external && 'ok' in external) return external;
      if (!external && !rootOwner) {
        return commandFailed(
          'root_owner_missing',
          'No root owner identity exists on this machine. Create one with `metabot owner create` or import it with `metabot owner import --mnemonic-stdin` first.',
        );
      }
      if (!external && !rootOwner?.mnemonic) {
        return commandFailed('root_owner_watch_only', 'Use `metabot owner bind-challenge` and `metabot owner bind-external` for a watch-only owner.');
      }
      if (external && rootOwner && external.identity.globalMetaId !== rootOwner.globalMetaId) {
        return commandFailed('root_owner_mismatch', 'The external signer does not match the configured root owner.');
      }

      const signer = input.createSigner
        ? input.createSigner(device)
        : input.adapters
          ? createOwnerSigner({
            systemHomeDir,
            owner: device,
            adapters: input.adapters,
            resolveSponsorWritePin: input.resolveSponsorWritePin,
          })
          : null;
      if (!signer) {
        return commandFailed('chain_unavailable', 'Chain publish is not configured in this daemon.');
      }
      const publish = { device, signer, requestSubsidy: input.requestSubsidy };
      const result = external
        ? await publishDeviceOwnerBindingWithExternalSignature({
          ...publish,
          ownerGlobalMetaId: external.identity.globalMetaId,
          ownerPublicKey: external.identity.publicKey,
          signature: external.signature,
        })
        : await publishDeviceOwnerBinding({ ...publish, rootOwner: rootOwner! });

      // Drop the pre-bind self-root resolution even if local persistence fails.
      await createTrustCacheStore(systemHomeDir).invalidate(device.globalMetaId).catch(() => {});
      input.onTrustConfigChanged?.();
      const data = {
        ownerBinding: {
          device: device.globalMetaId,
          owner: external?.identity.globalMetaId ?? rootOwner!.globalMetaId,
          path: OWNER_BINDING_PATH,
          pinId: result.chainWrite.pinId,
        },
        subsidy: result.subsidy,
        chainWrites: [result.chainWrite],
      };
      if (external?.saveWatchOnlyOwner && !rootOwner) {
        try {
          const saved = await importWatchOnlyRootOwnerIdentity(systemHomeDir, {
            ...external.identity, name: external.name, bindingSignature: external.signature,
          });
          return commandSuccess({ ...data, identity: toRootOwnerIdentityPublic(saved) });
        } catch {
          return commandFailed(
            'watch_only_save_failed',
            'The binding was published, but the watch-only owner could not be saved. Check the local root owner before retrying.',
            { data },
          );
        }
      }
      return commandSuccess(data);
    } catch (error) {
      if (error instanceof RootOwnerIdentityError) return rootOwnerFailure(error);
      if (error instanceof DeviceOwnerBindingError && error.code === 'invalid_signature') {
        return commandFailed(error.code, error.message);
      }
      return commandFailed('device_owner_bind_failed', error instanceof Error ? error.message : String(error));
    }
  }

  return {
    who: async () => {
      const record = await loadRootOwnerIdentity(systemHomeDir);
      let deviceBinding: 'bound' | 'unbound' | 'unknown' | null = null;
      if (record && input.deviceBindingStatus) {
        deviceBinding = await input.deviceBindingStatus().catch(() => 'unknown' as const);
      }
      return commandSuccess({
        identity: record ? toRootOwnerIdentityPublic(record) : null,
        ...(deviceBinding ? { deviceBinding } : {}),
      });
    },

    create: (rawInput) => changeOwner(async () => {
      const record = await createRootOwnerIdentity(systemHomeDir, { name: normalizeText(rawInput?.name) });
      // The mnemonic is shown exactly once, same as the device identity create.
      return commandSuccess({ identity: toRootOwnerIdentityPublic(record), mnemonic: record.mnemonic });
    }),

    import: (rawInput) => changeOwner(async () => {
      const mnemonic = normalizeText(rawInput?.mnemonic);
      if (!mnemonic) {
        return commandFailed('missing_mnemonic', 'mnemonic is required.');
      }
      const derivationPath = normalizeText(rawInput?.path) || undefined;
      const record = await importRootOwnerIdentity(systemHomeDir, {
        name: normalizeText(rawInput?.name),
        mnemonic,
        ...(derivationPath ? { path: derivationPath } : {}),
      });
      return commandSuccess({ identity: toRootOwnerIdentityPublic(record), mnemonic: record.mnemonic });
    }),

    importWatchOnly: (rawInput) => changeOwner(async () => {
      const record = await importWatchOnlyRootOwnerIdentity(systemHomeDir, {
        name: normalizeText(rawInput.name),
        globalMetaId: normalizeText(rawInput.globalMetaId ?? rawInput.ownerGlobalMetaId),
        publicKey: normalizeText(rawInput.publicKey ?? rawInput.ownerPublicKey),
        mvcAddress: normalizeText(rawInput.mvcAddress),
        bindingSignature: normalizeText(rawInput.bindingSignature),
      });
      return commandSuccess({ identity: toRootOwnerIdentityPublic(record) });
    }),

    rename: async (rawInput) => {
      const name = normalizeText(rawInput?.name);
      if (!name) {
        return commandFailed('missing_name', 'name is required.');
      }
      try {
        const record = await renameRootOwnerIdentity(systemHomeDir, name);
        return commandSuccess({ identity: toRootOwnerIdentityPublic(record) });
      } catch (error) {
        return rootOwnerFailure(error);
      }
    },

    reveal: async () => {
      try {
        const mnemonic = await revealRootOwnerMnemonic(systemHomeDir);
        return commandSuccess({ mnemonic });
      } catch (error) {
        return rootOwnerFailure(error);
      }
    },

    bindDevice: () => changeOwner(() => bindDevice()),

    bindDeviceChallenge: async () => {
      const device = await readOwnerIdentity(systemHomeDir).catch(() => null);
      if (!device) return missingDevice();
      const signedMessage = buildOwnerBindingMessage(device.globalMetaId);
      const signUri = buildExternalSignUri({
        action: 'signMessage',
        requestId: randomUUID(),
        app: 'oac',
        chain: 'mvc',
        message: signedMessage,
        summary: `Bind device ${device.globalMetaId} to your root owner identity.`,
      });
      return commandSuccess({ deviceGlobalMetaId: device.globalMetaId, signedMessage, signUri, algorithm: OWNER_BINDING_ALGORITHM });
    },

    bindDeviceExternal: (rawInput) => changeOwner(() => bindDevice(rawInput ?? {})),
  };
}
