import assert from 'node:assert/strict';
import { createECDH } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

import { mkdtempTempRoot } from '../helpers/tempRoots.mjs';

const require = createRequire(import.meta.url);
const { mvc } = require('meta-contract');
const { convertToGlobalMetaId } = require('../../dist/core/identity/deriveIdentity.js');
const { signOwnerBinding } = require('../../dist/core/owner/ownerBinding.js');
const {
  createRootOwnerIdentity,
  deleteRootOwnerIdentity,
  importRootOwnerIdentity,
  importWatchOnlyRootOwnerIdentity,
  loadRootOwnerIdentity,
  renameRootOwnerIdentity,
  resolveRootOwnerIdentityPath,
  revealRootOwnerMnemonic,
  rootOwnerExists,
  toRootOwnerIdentityPublic,
  validateWatchOnlyRootOwnerIdentity,
  RootOwnerIdentityError,
} = require('../../dist/core/owner/rootOwnerIdentity.js');
const { resolveMetabotOwnerPaths } = require('../../dist/core/state/paths.js');

async function tempSystemHome() {
  return mkdtempTempRoot('metabot-root-owner-');
}

test('create writes a 0600 root owner identity and load returns it', async () => {
  const systemHomeDir = await tempSystemHome();
  const record = await createRootOwnerIdentity(systemHomeDir, { name: 'Alice' });
  assert.equal(record.name, 'Alice');
  assert.ok(record.mnemonic.split(/\s+/).length >= 12);
  assert.ok(record.globalMetaId.startsWith('id'));
  assert.ok(record.mvcAddress.length > 0);

  const readBack = await loadRootOwnerIdentity(systemHomeDir);
  assert.equal(readBack.globalMetaId, record.globalMetaId);
  assert.equal(await rootOwnerExists(systemHomeDir), true);

  const stat = await fs.stat(resolveRootOwnerIdentityPath(systemHomeDir));
  if (process.platform !== 'win32') {
    assert.equal(stat.mode & 0o777, 0o600);
  }

  const publicRecord = toRootOwnerIdentityPublic(record);
  assert.equal(publicRecord.mnemonic, undefined);
  assert.equal(publicRecord.signerMode, 'local-mnemonic');
  assert.equal(publicRecord.globalMetaId, record.globalMetaId);

  // The file lives at the central owner path next to the device identity.
  const ownerPaths = resolveMetabotOwnerPaths(systemHomeDir);
  assert.equal(resolveRootOwnerIdentityPath(systemHomeDir), ownerPaths.rootOwnerIdentityPath);
});

test('create fails when a root owner identity already exists', async () => {
  const systemHomeDir = await tempSystemHome();
  await createRootOwnerIdentity(systemHomeDir, { name: 'Alice' });
  await assert.rejects(
    () => createRootOwnerIdentity(systemHomeDir, { name: 'Bob' }),
    (error) => error instanceof RootOwnerIdentityError && error.code === 'root_owner_exists',
  );
});

test('import rejects an invalid mnemonic', async () => {
  const systemHomeDir = await tempSystemHome();
  await assert.rejects(
    () => importRootOwnerIdentity(systemHomeDir, { name: 'Alice', mnemonic: 'not a mnemonic at all' }),
    (error) => error instanceof RootOwnerIdentityError && error.code === 'invalid_mnemonic',
  );
});

test('import round-trips a mnemonic to the same globalMetaId', async () => {
  const sourceHome = await tempSystemHome();
  const targetHome = await tempSystemHome();
  const source = await createRootOwnerIdentity(sourceHome, { name: 'Portable Alice' });
  const mnemonic = await revealRootOwnerMnemonic(sourceHome);
  assert.equal(mnemonic, source.mnemonic);

  const imported = await importRootOwnerIdentity(targetHome, { name: 'Alice', mnemonic });
  assert.equal(imported.signerMode, 'local-mnemonic');
  assert.equal(imported.globalMetaId, source.globalMetaId);
  assert.equal(imported.mvcAddress, source.mvcAddress);
  assert.equal(await rootOwnerExists(targetHome), true);

  await assert.rejects(
    () => importRootOwnerIdentity(targetHome, { name: 'Again', mnemonic }),
    (error) => error instanceof RootOwnerIdentityError && error.code === 'root_owner_exists',
  );
});

test('legacy records infer local signing and cannot be replaced by watch-only import', async () => {
  const home = await tempSystemHome();
  const record = await createRootOwnerIdentity(home, { name: 'Alice' });
  delete record.signerMode;
  await fs.writeFile(resolveRootOwnerIdentityPath(home), JSON.stringify(record));
  assert.equal(toRootOwnerIdentityPublic(record).signerMode, 'local-mnemonic');
  assert.equal((await loadRootOwnerIdentity(home)).signerMode, 'local-mnemonic');
  await assert.rejects(() => importWatchOnlyRootOwnerIdentity(home, record), { code: 'root_owner_exists' });
  assert.equal(await revealRootOwnerMnemonic(home), record.mnemonic);
});

test('concurrent local and watch-only imports atomically retain the first completed record', async () => {
  const home = await tempSystemHome();
  const source = await createRootOwnerIdentity(await tempSystemHome(), { name: 'External' });
  const results = await Promise.allSettled([
    createRootOwnerIdentity(home, { name: 'Local' }),
    importWatchOnlyRootOwnerIdentity(home, source),
  ]);
  const winner = results.find((result) => result.status === 'fulfilled');
  const rejected = results.find((result) => result.status === 'rejected');
  assert.equal(rejected?.reason.code, 'root_owner_exists');
  assert.deepEqual(await loadRootOwnerIdentity(home), winner.value);
});

test('watch-only import round-trips public fields with mode 0600 and never stores supplied secrets', async () => {
  const source = await createRootOwnerIdentity(await tempSystemHome(), { name: 'Alice' });
  const home = await tempSystemHome();
  const { signature } = await signOwnerBinding(source, 'idq1testdevice');
  const record = await importWatchOnlyRootOwnerIdentity(home, {
    name: '  Portable Alice  ',
    globalMetaId: source.globalMetaId.toUpperCase(),
    publicKey: source.publicKey.toUpperCase(),
    bindingSignature: signature,
    mnemonic: source.mnemonic,
    privateKey: 'must-never-be-written',
  });
  assert.equal(record.name, 'Portable Alice');
  assert.equal(record.signerMode, 'watch-only');
  assert.equal(record.mnemonic, '');
  assert.equal(record.globalMetaId, source.globalMetaId);
  assert.equal(record.publicKey, source.publicKey);
  assert.equal(record.mvcAddress, source.mvcAddress);
  assert.equal(record.metaId, source.metaId);
  assert.equal(await rootOwnerExists(home), true);
  assert.deepEqual(await loadRootOwnerIdentity(home), record);

  const file = resolveRootOwnerIdentityPath(home);
  const raw = await fs.readFile(file, 'utf8');
  assert.deepEqual(JSON.parse(raw), record);
  assert.equal(raw.includes(source.mnemonic), false);
  assert.equal(raw.includes('must-never-be-written'), false);
  if (process.platform !== 'win32') assert.equal((await fs.stat(file)).mode & 0o777, 0o600);

  const renamed = await renameRootOwnerIdentity(home, 'Alice');
  const publicRecord = toRootOwnerIdentityPublic(renamed);
  assert.equal(publicRecord.signerMode, 'watch-only');
  assert.equal(publicRecord.bindingSignature, signature);
  assert.equal('mnemonic' in publicRecord, false);
  assert.deepEqual(await loadRootOwnerIdentity(home), renamed);
  await assert.rejects(() => revealRootOwnerMnemonic(home), {
    name: 'RootOwnerIdentityError',
    code: 'watch_only_no_mnemonic',
    message: 'Root owner is watch-only (externally signed) and has no local mnemonic stored on this machine.',
  });
  await assert.rejects(() => importWatchOnlyRootOwnerIdentity(home, source), { code: 'root_owner_exists' });
  await assert.rejects(() => importRootOwnerIdentity(home, source), { code: 'root_owner_exists' });
  await assert.rejects(() => createRootOwnerIdentity(home, { name: 'Bob' }), { code: 'root_owner_exists' });
  await deleteRootOwnerIdentity(home);
  assert.equal(await rootOwnerExists(home), false);
});

test('watch-only records also support uncompressed keys, missing mnemonics and derived addresses', async () => {
  const home = await tempSystemHome();
  const publicKey = createECDH('secp256k1').generateKeys('hex', 'uncompressed');
  const mvcAddress = mvc.PublicKey.fromString(publicKey).toAddress('livenet').toString();
  const globalMetaId = convertToGlobalMetaId(mvcAddress);
  const identity = { globalMetaId, publicKey, mvcAddress };
  assert.deepEqual(validateWatchOnlyRootOwnerIdentity({ globalMetaId, publicKey }), identity);
  const imported = await importWatchOnlyRootOwnerIdentity(home, identity);
  assert.equal(imported.name, 'User');
  assert.equal(imported.bindingSignature, undefined);

  const file = resolveRootOwnerIdentityPath(home);
  for (const extra of [{}, { signerMode: 'watch-only' }, { mnemonic: '   ' }]) {
    await fs.writeFile(file, JSON.stringify({ globalMetaId, publicKey, ...extra }));
    const reloaded = await loadRootOwnerIdentity(home);
    assert.equal(reloaded.mnemonic, '');
    assert.equal(reloaded.signerMode, 'watch-only');
    assert.equal(reloaded.mvcAddress, mvcAddress);
  }
  for (const bad of [{ publicKey: '' }, { globalMetaId: '' }, { mvcAddress: 'bad' }]) {
    await fs.writeFile(file, JSON.stringify({ ...imported, ...bad }));
    assert.equal(await loadRootOwnerIdentity(home), null);
  }
});

test('watch-only import rejects malformed or inconsistent public fields before writing', async () => {
  const home = await tempSystemHome();
  const source = await createRootOwnerIdentity(await tempSystemHome(), { name: 'Alice' });
  const other = await createRootOwnerIdentity(await tempSystemHome(), { name: 'Bob' });
  const { globalMetaId, publicKey } = source;
  for (const bad of [
    { publicKey: '' },
    { publicKey: '04' + '00'.repeat(64) },
    { publicKey: publicKey + 'x' },
    { publicKey: other.publicKey },
    { globalMetaId: globalMetaId.slice(0, -1) },
    { globalMetaId: other.globalMetaId },
    { mvcAddress: other.mvcAddress },
  ]) {
    await assert.rejects(
      () => importWatchOnlyRootOwnerIdentity(home, { globalMetaId, publicKey, ...bad }),
      (error) => error instanceof RootOwnerIdentityError && error.code === 'invalid_public_key',
    );
  }
  await assert.rejects(() => fs.stat(resolveRootOwnerIdentityPath(home)), { code: 'ENOENT' });
});

test('rename updates the name and rejects empty names', async () => {
  const systemHomeDir = await tempSystemHome();
  await createRootOwnerIdentity(systemHomeDir, { name: 'Alice' });
  const renamed = await renameRootOwnerIdentity(systemHomeDir, '  Alice Cooper  ');
  assert.equal(renamed.name, 'Alice Cooper');
  assert.equal((await loadRootOwnerIdentity(systemHomeDir)).name, 'Alice Cooper');
  await assert.rejects(
    () => renameRootOwnerIdentity(systemHomeDir, '   '),
    (error) => error instanceof RootOwnerIdentityError && error.code === 'invalid_name',
  );
});

test('reveal and missing-identity errors follow the device identity contract', async () => {
  const systemHomeDir = await tempSystemHome();
  await assert.rejects(
    () => revealRootOwnerMnemonic(systemHomeDir),
    (error) => error instanceof RootOwnerIdentityError && error.code === 'root_owner_missing',
  );
  await assert.rejects(
    () => renameRootOwnerIdentity(systemHomeDir, 'Alice'),
    (error) => error instanceof RootOwnerIdentityError && error.code === 'root_owner_missing',
  );

  await createRootOwnerIdentity(systemHomeDir, { name: 'Alice' });
  const mnemonic = await revealRootOwnerMnemonic(systemHomeDir);
  assert.ok(mnemonic.split(/\s+/).length >= 12);
});

test('delete removes the file and is idempotent', async () => {
  const systemHomeDir = await tempSystemHome();
  await createRootOwnerIdentity(systemHomeDir, { name: 'Alice' });
  await deleteRootOwnerIdentity(systemHomeDir);
  assert.equal(await loadRootOwnerIdentity(systemHomeDir), null);
  assert.equal(await rootOwnerExists(systemHomeDir), false);
  await deleteRootOwnerIdentity(systemHomeDir); // no throw on ENOENT
});
