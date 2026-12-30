import { type OwnerIdentityPublic, type OwnerIdentityRecord } from './ownerIdentity';
export type RootOwnerIdentityRecord = OwnerIdentityRecord;
export type RootOwnerIdentityPublic = OwnerIdentityPublic;
export declare class RootOwnerIdentityError extends Error {
    readonly code: 'root_owner_exists' | 'root_owner_missing' | 'invalid_mnemonic' | 'invalid_name' | 'invalid_public_key' | 'watch_only_no_mnemonic';
    constructor(code: 'root_owner_exists' | 'root_owner_missing' | 'invalid_mnemonic' | 'invalid_name' | 'invalid_public_key' | 'watch_only_no_mnemonic', message: string);
}
export declare function resolveRootOwnerIdentityPath(systemHomeDir: string): string;
export declare function toRootOwnerIdentityPublic(record: RootOwnerIdentityRecord): RootOwnerIdentityPublic;
interface WatchOnlyRootOwnerInput {
    globalMetaId: string;
    publicKey: string;
    mvcAddress?: string;
}
/** Check all supplied public fields before publishing a binding or saving a record. */
export declare function validateWatchOnlyRootOwnerIdentity(input: WatchOnlyRootOwnerInput): Pick<RootOwnerIdentityRecord, 'globalMetaId' | 'publicKey' | 'mvcAddress'>;
/** The root owner identity record, or null when this machine has none. */
export declare function loadRootOwnerIdentity(systemHomeDir: string): Promise<RootOwnerIdentityRecord | null>;
/** True when a root owner identity exists on this machine. */
export declare function rootOwnerExists(systemHomeDir: string): Promise<boolean>;
/** Create a brand-new root owner identity (fresh mnemonic). Fails if one exists. */
export declare function createRootOwnerIdentity(systemHomeDir: string, input: {
    name: string;
}): Promise<RootOwnerIdentityRecord>;
/** Import the root owner identity from an existing mnemonic. Fails if one exists. */
export declare function importRootOwnerIdentity(systemHomeDir: string, input: {
    name: string;
    mnemonic: string;
    path?: string;
}): Promise<RootOwnerIdentityRecord>;
/** Import public data only. The external signer retains all root owner secrets. */
export declare function importWatchOnlyRootOwnerIdentity(systemHomeDir: string, input: WatchOnlyRootOwnerInput & {
    name?: string;
    bindingSignature?: string;
}): Promise<RootOwnerIdentityRecord>;
/** Rename the root owner identity. */
export declare function renameRootOwnerIdentity(systemHomeDir: string, name: string): Promise<RootOwnerIdentityRecord>;
/** Reveal the stored mnemonic (backup view; same guarded channel as the device identity reveal). */
export declare function revealRootOwnerMnemonic(systemHomeDir: string): Promise<string>;
/** Delete the root owner identity. The device identity and its Bot bindings are untouched. */
export declare function deleteRootOwnerIdentity(systemHomeDir: string): Promise<void>;
export {};
