/**
 * Daemon-side root-owner handler group: the /api/owner/* verbs backing the
 * `metabot owner *` CLI surface (trust tiers P1). Thin ports over
 * core/owner/rootOwnerIdentity and device binding. Both signing modes use
 * the same device signer, traffic sponsor and trust cache invalidation.
 */
import { type OwnerIdentityRecord } from '../core/owner/ownerIdentity';
import type { ChainAdapterRegistry } from '../core/chain/adapters/types';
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
export declare function createOwnerDaemonHandlers(input: OwnerDaemonHandlersInput): NonNullable<MetabotDaemonHttpHandlers['owner']>;
