import assert from 'node:assert/strict'
import test from 'node:test'

const { modelsCatalogReaderOf } = await import('../lib/model-catalog-logic.js')

test('modelsCatalogReaderOf binds remote.models.catalog as the 0.3 catalog reader', async () => {
  const calls = []
  const remote = {
    models: {
      async catalog() {
        calls.push(this === remote.models)
        return { ok: true, value: { groups: [{ id: 'deepseek', models: [{ id: 'deepseek-chat' }] }] } }
      },
    },
    session: {
      modelCatalog() {
        throw new Error('legacy session catalog must not be read when remote.models exists')
      },
    },
  }
  const reader = modelsCatalogReaderOf(remote)
  assert.equal(typeof reader, 'function')
  const result = await reader()
  assert.deepEqual(calls, [true])
  assert.deepEqual(result, { ok: true, value: { groups: [{ id: 'deepseek', models: [{ id: 'deepseek-chat' }] }] } })
})

test('modelsCatalogReaderOf returns undefined on kernels without the models namespace', () => {
  assert.equal(modelsCatalogReaderOf(undefined), undefined)
  assert.equal(modelsCatalogReaderOf({}), undefined)
  assert.equal(modelsCatalogReaderOf({ session: { modelCatalog: async () => ({ ok: true }) } }), undefined)
  assert.equal(modelsCatalogReaderOf({ models: {} }), undefined)
})
