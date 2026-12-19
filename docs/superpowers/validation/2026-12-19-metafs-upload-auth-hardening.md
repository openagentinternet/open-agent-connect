# MetaFS Upload Auth Hardening Validation

Date: 2026-12-19

Scope: Open Agent Connect (OAC) MetaFS upload caller paths used by `metabot-upload-file` / `metabot file upload-large`, including request signing, multipart storage, `storageKey` binding, file-indexer availability probing, and task endpoint compatibility.

## Changes

- Added `src/core/files/metaFsRequestAuth.ts` to sign every MetaFS write request with:
  - `X-MetaID-Address` (derived MVC P2PKH address)
  - `X-MetaID-PublicKey` (compressed secp256k1 public key hex)
  - `X-MetaID-Timestamp` (Unix seconds, generated per request)
  - `X-MetaID-Nonce` (32-char random visible ASCII hex, generated per request)
  - `X-MetaID-Signature` (low-S ECDSA DER hex over `SHA256(canonical)`)
- Canonical request format: `METHOD\nPATH_WITH_QUERY\nTIMESTAMP\nNONCE\nHEX(SHA256(RAW_BODY))`.
- Wired signing into every MetaFS POST issued by the production large uploader: multipart `initiate`, each `upload-part`, `complete`, `estimate-chunked-upload`, and `chunked-upload` (including retries; every attempt re-signs with a fresh timestamp and nonce).
- Added multipart limits enforced by the client:
  - single part at most 10 MiB (clamps the server chunk size);
  - part count at most 1000 (rejected before `initiate` when predictable);
  - cumulative uploaded bytes at most `min(fileSize + 1 MiB, maxFileSize)`.
- Prefers the keys returned by the completed multipart session (`storageKey`, then `key`, then the initiate key) when binding `estimate-chunked-upload` and `chunked-upload` to the completed upload.
- Existing surfaces remain unchanged:
  - `GET /api/v1/config` is an unsigned read.
  - `metafileVerifier.ts` already probes the canonical `/metafile-indexer/api/v1/files/content/:pinId` path with `HEAD` (with GET fallback only for 403/405).
  - OAC does not call `GET /api/v1/files/tasks` or `GET /api/v1/files/task/:taskId`; its MetaFS upload is the synchronous `chunked-upload` flow.

## Verification

Commands (Node v24.13.1, inside the feature worktree):

```bash
pnpm run build
node --test --test-concurrency=1 \
  tests/files/metaFsRequestAuth.test.mjs \
  tests/files/metaFsLargeUploader.test.mjs \
  tests/files/metafileVerifier.test.mjs \
  tests/files/uploadLargeFile.test.mjs
```

Result: 54 tests passed, 0 failed.

Coverage highlights:

- Canonical request string and body hashing (including the empty-body SHA-256).
- Header fields, public-key-to-address derivation, compressed key format, low-S DER signature verification, and `metaId = SHA256(address)`.
- Fresh nonce for every signed request, including every multipart part, and fresh timestamps.
- Invalid identity/address/metaId/nonce rejection.
- Successful mocked multipart + estimate + chunked-upload flow with all seven write requests signature-verified.
- `storageKey` binding from the completed session into estimate and chunked-upload.
- 1000-part ceiling, 10 MiB part clamp, cumulative part-byte ceiling, and 50 MiB upload as 50 signed 1 MiB parts.
- HTTP 400/401/403/413/429 error messages surfaced with `large_file_upload_metafs_failed`.

## Live Smoke Against Deployed Uploader

Performed with a freshly generated throwaway MVC identity (no funded transactions were broadcast; the chain-broadcasting `chunked-upload` submit step was intentionally not executed):

- `GET https://file.metaid.io/metafile-uploader/api/v1/config` -> HTTP 200, `maxFileSize = 52428800`, MVC `chunkSize = 1048576`.
- Signed `POST /api/v1/files/multipart/initiate` -> HTTP 200, returned `uploadId` and `key`.
- Signed `POST /api/v1/files/multipart/upload-part` (part 1, 5-byte file) -> HTTP 200, returned `etag`.
- Signed `POST /api/v1/files/multipart/complete` -> HTTP 200, returned `key`, `uploadId`, `fileSize`; no separate `storageKey` field, so the completed `key` is the bound storage key.
- Signed `POST /api/v1/files/estimate-chunked-upload` with that `storageKey` -> HTTP 200, returned fee estimate fields.
- `GET /api/v1/files/tasks` -> HTTP 404, `task list is disabled`.
- `GET /api/v1/files/task/nonexistent-id` -> envelope HTTP 200 / code 50000 `record not found`, confirming the single-task route exists.
- `HEAD https://file.metaid.io/metafile-indexer/api/v1/files/content/:pinId` -> HTTP 200.

Note: the deployed uploader is currently in `auth.mode=observe`, so the live smoke verifies protocol/schema compatibility and successful signed requests, but does not prove server-side rejection under `enforce`. Signature correctness was independently verified offline with `meta-contract` ECDSA verification in unit tests.

## Residual Notes

- OAC's bundled static MetaApp pages (`src/ui/metaapps/{chat,buzz}/idframework/commands/PostBuzzCommand.js`) still contain browser-side MetaFS uploader calls. They are outside the runtime `metabot-upload-file` / `upload-largefile` path changed here and were not exercised; confirm whether those bundled apps are still an active OAC upload caller before `enforce`.
- Full funded 50 MiB chain upload (with UTXO funding and broadcast) was not run to avoid spending wallet funds; the 50 MiB multipart flow is covered by the signed mocked regression test.
