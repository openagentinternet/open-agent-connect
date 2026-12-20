/**
 * Model-catalog Remote selection across DSH kernels.
 *
 * DSH <= 0.2.2 publishes the browser model catalog as
 * `remote.session.modelCatalog()`; DSH 0.2.3-alpha.3 moved it to the
 * settings-controller `models` namespace, `remote.models.catalog()`. The
 * client resolves the `models` namespace through its own `ctx.inject`
 * (feature detection: pending on <= 0.2.2 kernels) and keeps the session
 * method as the fallback there.
 */

/** One provider group in the model catalog, trimmed to what the seat reads. */
export type ModelCatalogGroup = {
  readonly id: string
  readonly models: ReadonlyArray<{ readonly id: string }>
}

/** Result envelope shared by DSH Remote calls (`RemoteResult<T>`). */
export type ModelCatalogResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: { readonly message: string; readonly details?: unknown } }

/** Reads the model catalog through the 0.2.3+ `models` namespace. */
export type ModelCatalogReader = () => Promise<ModelCatalogResult<{ readonly groups: ReadonlyArray<ModelCatalogGroup> }>>

/**
 * Build the `remote.models.catalog()` reader from a `remote` service
 * object, or `undefined` when the namespace is absent (DSH <= 0.2.2, or the
 * settings controller is not mounted in this profile).
 */
export function modelsCatalogReaderOf(remote: unknown): ModelCatalogReader | undefined {
  const models = (remote as { models?: { catalog?: unknown } } | undefined)?.models
  if (models === undefined || typeof models.catalog !== 'function') return undefined
  return () => (models.catalog as () => ReturnType<ModelCatalogReader>).call(models)
}
