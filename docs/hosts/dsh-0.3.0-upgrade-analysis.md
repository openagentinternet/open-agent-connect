# DSH 0.3.0 Upgrade Analysis for the OAC dsh-plugin

Date: 2026-12-20. Scope: upstream tags `dsh-v0.2.2-rc.3` (the current plugin build
baseline, 2026-11-13) through `dsh-v0.3.0-rc.4` (latest, 2026-12-17) in
`/Users/tusm/Documents/MetaID_Projects/deepseek-harness`, covering
`dsh-v0.2.2-rc.4/rc.5`, `dsh-v0.2.3-alpha.1..4`, `dsh-v0.3.0-alpha.1` and
`dsh-v0.3.0-rc.1..4`. On npm `@deepseek-ai/dsh` publishes
`latest: 0.3.0-rc.4` (also `next`), so a user who installs DSH today runs the
0.3.0 kernel line.

How this was verified (no live DSH 0.3 runtime was run — see section 2.8):

- read every upgrade guide added after `v0.2.2-rc.3` at the tag;
- read the source and published types of every DSH package and service the
  plugin consumes at `dsh-v0.3.0-rc.4`;
- compiled a copy of `dsh-plugin@0.9.9` against the published 0.3.0-rc.4
  packages with `react@19.3.1` / `@types/react@19.3.4` (host `tsc`, client
  `tsc`, `tsdown` bundle) and ran its 953 tests;
- evaluated the 0.9.9 manifest with the 0.3.0-rc.4
  `evaluatePluginCompatibility()` and ran `preset.test.mjs` against the
  0.3.0-rc.4 shipped `@deepseek-ai/dsh-web-app/presets/standard.patch.yml`.

## 1. Verdict

**Yes — an adaptation release is required, and it is small-to-medium.** The
plugin is not "just out of range": three real changes landed between 0.2.2 and
0.3.0, and DSH 0.3.0-rc.4 is now the npm `latest`.

| Blocker | Effect on DSH 0.3.0-rc.4 | Evidence |
|---|---|---|
| `engines.dsh` is `>=0.1.5-alpha.1 <0.3.0-0` | **Install is refused** before pnpm runs (`incompatible-version`) and a manually placed bundle is skipped/denied at startup | section 2.1 |
| `ctx.connection.requestRejection()` removed (0.2.3-alpha.1) | Host throws on every `/oac/api/*` request → Bots page and all plugin APIs fail | section 2.2 |
| `remote.session.modelCatalog()` removed (0.2.3-alpha.3) | Bot-chip preset selection silently stops syncing the session to the Bot's DSH model pair | section 2.3 |
| Web/Desktop clients run React 19 (0.2.3-alpha.2) | Manifest still declares React 18 peers/types; probe shows no code break, but the manifest and types must move per the guide | section 2.4 |
| Node floor `^24.22.3 || >=26.13.1` (0.2.3-alpha.1/0.3.0) | Node 26 hosts can run DSH 0.3 but not the `metabot` CLI (`>=20 <25`) via `process.execPath` | section 2.8 |

- **As shipped, `open-agent-connect-dsh@0.9.9` cannot be installed on DSH
  0.3.0-rc.4.** The real gate returns
  `{"requirements":{"engines.dsh":">=0.1.5-alpha.1 <0.3.0-0"},"exempted":false}`.
  `dsh plugin --profile web add open-agent-connect-dsh` is rejected before
  pnpm runs; the CLI/Web plugin manager print the exact
  `dsh plugin --profile <p> allow-version open-agent-connect-dsh@0.9.9
  --dsh-version 0.3.0-rc.4 --accept-risk` hint. A profile that starts with the
  bundle already listed skips it (`skippedBundles`) or denies the row without
  that exemption.
- **A user who grants the exemption still gets a broken plugin**: every
  `/oac/api/*` request throws `ctx.connection.requestRejection is not a
  function`, because `registerApi()`'s fence runs on each request.
- **The 0.2.3-alpha line is a silent trap.** `0.2.3-alpha.1..4` pass the current
  `engines.dsh` range, so people already running those prereleases can install
  0.9.9 and hit the same host break. The 0.2.3-alpha fix below also heals them.
- The rest of the surface survived: all slots/services/events/presets/schedule/
  pluginManager/tools/systemPrompt/approval/mcpManager seams the plugin uses
  still exist at 0.3.0-rc.4 (section 2.7), the client compiles cleanly under
  React 19 types, the client bundle builds, and 935/953 tests pass in the
  probe sandbox (all failures are sandbox artifacts except the gate test that
  asserts the *old* range, section 2.8).

## 2. Compatibility changes that matter to the plugin

### 2.1 Install gate: `engines.dsh` excludes every 0.3.0 prerelease

Evidence:
- `packages/boot/app-boot/src/plugin-compatibility.ts` — `engines.dsh` decides
  alone when present; prereleases participate in ranges
  (`semver.satisfies(..., { includePrerelease: true })`).
- `packages/boot/app-boot/src/profile.ts:803-804` — an incompatible bundle
  throws `pluginCompatibilityWarning` and is collected into `skippedBundles`.
- `packages/boot/app-boot/src/compatibility-preflight.ts:105-106` — an
  incompatible row is disabled with a stderr diagnostic.
- `packages/boot/plugin-manager/README.md#version-compatibility-and-exemptions`
  — a registry install spec is checked **before pnpm runs**; refusal code is
  `incompatible-version`; exemptions are exact `name@version` → exact DSH
  versions in the profile's `compatibility.json`.
- `apps/cli/src/plugin.ts` — `dsh plugin version-exemptions`,
  `allow-version <pkg@version> --dsh-version <exact> --accept-risk`,
  `revoke-version`; the CLI prints the exact `allow-version` hint on refusal.

Probe against the real 0.3.0-rc.4 gate:

```text
runtime: 0.3.0-rc.4
current manifest  -> REFUSED {"engines.dsh":">=0.1.5-alpha.1 <0.3.0-0"}
engines <0.4.0-0  -> ADMITTED
  0.1.5-alpha.1 .. 0.3.0-rc.4 admitted, 0.3.0 admitted, 0.4.0-alpha.1 REFUSED
```

Consequences for OAC:
- Widen `engines.dsh` to `>=0.1.5-alpha.1 <0.4.0-0` (after the fixes below),
  or `... || >=0.3.0-rc.1 <0.4.0-0` if 0.3.0 is kept separate; note that
  `<0.4.0-0` also admits `0.2.3-alpha.*`, which is correct once the section 2.2 fix is in place.
- Update the compatibility gate test: it currently asserts that `0.3.0-alpha.1`
  is rejected; it must assert 0.3.0-rc.4 is admitted and `0.4.0-alpha.1` is
  rejected.
- Keep the peer arms in `package.json` in step (`^0.2.3-alpha.1`,
  `^0.3.0-rc.1`): they no longer gate ≥0.2.1-alpha.3 kernels, but the manifest
  should not contradict its own `engines.dsh` for older tooling.
- `dsh-plugin/README.md` and `docs/hosts/dsh.md` still say "built against
  0.2.1-rc.3 / verified 0.2.2-rc.1" and must be refreshed with the new baseline.

### 2.2 Host trust seam: `ctx.connection.requestRejection()` was removed in 0.2.3-alpha.1

Evidence:
- `docs/upgrade-guide/v0.2.2-rc.2/connection-page-peer/guide.md` (guide filed
  under rc.2, removal actually landed in `dsh-v0.2.3-alpha.1`):
  "Connection removes … `requestRejection` … Use `admit` instead of
  `requestRejection`."
- `packages/client/connection/src/rpc.ts` at 0.3.0-rc.4:
  - `HostConnectionHandle.admit(request: ConnectionTrustRequest): PeerAdmission`
  - `type PeerAdmission = { readonly peer: PeerScope } | { readonly rejection: 401 | 403 | 503 }`
  - `requestRejection` exists in 0.2.2-rc.3..rc.5 and is gone from
    0.2.3-alpha.1 onward.
- Plugin: `dsh-plugin/src/context-types.ts:9,229` (imports the real
  `HostConnectionHandle` type) and `dsh-plugin/src/index.ts:493-500`:

```ts
const fence = (req: PluginHttpRequest): 401 | 403 | undefined =>
  ctx.connection.requestRejection(req)
```

Probe result: this is the **only** host `tsc` error against 0.3.0-rc.4
(`src/index.ts(500,20): error TS2339: Property 'requestRejection' does not
exist on type 'HostConnectionHandle'`).

Consequences for OAC:
- Replace the fence with an `admit()`-first shim and keep the old call as a
  fallback for kernels before 0.2.3-alpha.1 (the plugin still declares
  0.1.5–0.2.2 peers):
  - call `ctx.connection.admit(req)` when it is a function, return
    `admission.rejection` when present (`'rejection' in admission`), else
    admit;
  - fall back to `ctx.connection.requestRejection(req)` when `admit` is
    absent;
  - `503` is a new possible rejection (no authentication provider decided);
    the JSON envelope needs a code for it (e.g. `unavailable`), and the
    existing 401/403 codes stay as they are.
- `ConnectionTrustRequest` accepts the plugin's request facts directly
  (`headers`, optional `method`/`url`/`signal`/`socket`), so passing
  `req` through is enough.
- Update the local `HostConnectionHandle` structural surface in
  `context-types.ts` (or keep importing the published type) and add a unit
  test covering `admit` admitted / 401 / 403 / 503 and the legacy fallback.

### 2.3 Client model catalog moved: `remote.session.modelCatalog()` → `remote.models.catalog()`

Evidence:
- `docs/upgrade-guide/v0.2.3-alpha.3/models-remote/guide.md`: "Replace
  `remote.session.modelCatalog()` with `remote.models.catalog()` and
  `remote.session.initializeDefaultModel()` with
  `remote.models.initializeDefaultModel()`… `@deepseek-ai/dsh-api-remotes/client`
  no longer exports them. The settings controller publishes … under the
  `models` Remote namespace."
- `packages/api/session-controller/src/index.ts` at 0.2.2-rc.3 has
  `@Remote('modelCatalog')`; at 0.3.0-rc.4 it is gone and
  `packages/api/settings-controller/src/models.ts` publishes the catalog with
  the same `{ default, routableProviders, groups, failures }` shape
  (`models/catalog`).
- `remote.session.selectModel` still exists at 0.3.0-rc.4.
- Plugin call sites: `dsh-plugin/src/client/index.ts:621`
  (`modelCatalog: () => remote.session.modelCatalog()`) and
  `dsh-plugin/src/client/preset-seat-store.ts:175`
  (`await this.api.sessions.modelCatalog()`, wrapped in a try/catch that
  soft-fails).

Probe result: this is **not** a compile error — `ctx.remote` is typed through
`TypertClientRemote` and accepts the removed method without complaint — so only
a runtime check or this audit catches it.

Impact: selecting a Bot preset chip (or the twin default on a blank session)
still switches the preset, but `applyStoredModel()` catches the missing method
and returns: the session no longer adopts the Bot's stored
`dshLlmProvider`/`dshLlmModel` pair. The composer model picker stays usable,
which is why this fails silently.

Consequences for OAC:
- Feature-detect at runtime: resolve `remote.models` through
  `ctx.inject(['remote.models'], ...)` (pending inject = feature detection,
  same pattern as `contextMenus`), call `remote.models.catalog()` when the
  service exists, otherwise `remote.session.modelCatalog()` for ≤0.2.2.
  Do not add `remote.models` to the top-level `inject` list — on ≤0.2.2
  kernels that would keep the whole client plugin pending.
- Optionally later: DSH 0.2.3+ also exposes the shared per-session model
  directory service `ctx.modelDirectories` from
  `@deepseek-ai/dsh-client-ui-model-selection` (section 5).

### 2.4 Client runtime is React 19 (0.2.3-alpha.2)

Evidence:
- `docs/upgrade-guide/v0.2.3-alpha.2/react-19-client-runtime/guide.md`: Web and
  Desktop run React 19.3, build against `@types/react` 19.3, and "DSH no longer
  supports React 18"; plugins that import react from the shared module table
  run on React 19; a bundled React 18 copy does not render under React 19.
  Migration: set `react`/`react-dom` to `^19.3.1`, `@types/react`/
  `@types/react-dom` to `~19.3`, keep React external, remove React 18-only
  APIs.
- Plugin manifest: peer `react`/`react-dom` `^18.2.0` (package.json:79-80),
  devDeps/types `^18.2.0`/`~18.3.1`; `dsh-plugin/tsdown.config.ts` externals
  include `react`, `react/jsx-runtime`, `react-dom`, `react-dom/client`,
  and `noExternal` bundles everything else, so the bundle itself carries no
  React copy.

Probe result: client `tsc --noEmit` reports **0 errors** against
`0.3.0-rc.4` packages with `react@19.3.1`/`@types/react@19.3.4`, and the
built `lib/client.js` still externalizes React. Greps for the APIs the guide
lists as removed (`ReactDOM.render`, `findDOMNode`,
`unmountComponentAtNode`, string refs, legacy context, `contextTypes`,
`getChildContext`, `defaultProps`, `propTypes`, `useRef<T>()`) find nothing;
`react-dom` is used only for `createPortal`, `react-dom/client` only for
`createRoot`.

Consequences for OAC:
- Bump devDeps to `react@19.3.1`, `react-dom@19.3.1`, `@types/react@~19.3`,
  `@types/react-dom@~19.3`; move the peers to `^19.3.1` (per the guide) or
  `^18.2.0 || ^19.3.1` if the 0.1.5–0.2.2 React 18 hosts stay supported —
  the emitted JSX runtime is identical for both.
- Keep React external in both the manifest and tsdown config; never bundle a
  React copy.
- Runtime behaviour under React 19 (portal + `createRoot` DOM mounts: hero
  identity, conversation tabs, quote reply overlay) still needs a live smoke
  test — see section 4.

### 2.5 `ui-slots` and `ui-primitives` became dynamic plugin packages (0.2.3-alpha.2)

Evidence:
- `docs/upgrade-guide/v0.2.3-alpha.2/client-packages-dynamic-plugins/guide.md`:
  `@deepseek-ai/dsh-client-ui-slots`, `-ui-primitives` and `-ui-dockkit` are
  now dynamic plugin packages with `immediately: true`; `<package>/client` is
  the recommended specifier; the package root in Node is an empty Host entry;
  two compatibility commitments are kept: TypeScript root imports and
  `declare module '<package>'` augmentations keep compiling (root and
  `/client` types are one declaration file), and the browser
  `require('<package>')` returns the same exports as `require('<package>/client')`.
- Plugin: root imports (`@deepseek-ai/dsh-client-ui-slots` 33×,
  `ui-primitives` 26×) and root module augmentations
  (`src/client/index.ts:79`, `src/client/bots-page.tsx:62`), plus
  `dsh.client.inject` listing both packages in `package.json:36-43`.

Probe result: client `tsc` passes against 0.3.0-rc.4; `dsh.client` manifest
shape (`platform`, `inject`, `external`) is unchanged in
`@deepseek-ai/dsh-package-manifest@0.3.0-rc.4`; the shipped Web composition
lists the three dynamic rows.

Consequences for OAC: no change required for 0.9.10. Optional follow-up:
migrate imports/augmentations to `@deepseek-ai/dsh-client-ui-slots/client` and
`@deepseek-ai/dsh-client-ui-primitives/client`, which is the documented
long-term specifier.

### 2.6 Slot standard props and DOM wrapper changes (0.2.3-alpha.2)

Evidence:
- `theme-standard-prop` and `responsive-standard-props` guides: every Slot
  component now also receives `useTheme`, `useMediaQuery`, `useMobile`,
  `useDocumentPortal` and `useDocumentViewport` as standard props. Components
  that only declare their own `Injected` props (as this plugin does) keep
  compiling; a plugin that reads media queries should inject `uiResponsive`.
  The plugin injects no private theme source (`hooks: { theme … }` is absent).
- `hoc-slot-children-outlet`, `factory-content-roots`, `list-item-roots`
  guides: the renderer now wraps hoc-slot children in
  `[data-slot-children="key"]`, wraps Factory output and list items in extra
  DOM roots. Direct-child/sibling CSS selectors and DOM traversal across a hoc
  layer can break.
- `slot-class-name-props` guide: `contextMenu.button` and
  `conversation.hero.brand.mark` no longer accept `className`;
  `conversation.hero.brand.mark` occupants receive only `{ size }`
  (`ui-conversation/src/client/skeleton/EmptyHero.tsx:151` renders it with
  `{ size: 34 }`).
- Plugin DOM-mounted surfaces and the anchors they read:
  - `hero-identity.ts:84-113` climbs from a hero `svg` inside
    `[data-phase="hero"]` → `[data-composer-seat]`;
  - `conv-tab-mount.ts:40` queries `[data-slot="sidebar.workspaces"]`;
  - `a2a-panel-row.ts` matches its glyph inside the panellist `button`;
  - `QuoteReplyOverlay.tsx:66-70` reads `[data-conversation-scroll]`,
    `[data-chat-flow-kind]`, `[data-streaming]`;
  - `index.ts:114-120` appends one global `<style data-plugin="open-agent-connect-dsh">`
    (style isolation remains opt-in via
    `__unstable_enable_client_isolation: style`, default global).

Probe result: all of the anchor attributes above still exist at
`dsh-v0.3.0-rc.4`; the slot ids the plugin registers into
(`sidebar.panellist`, `shell.overlay`, `sidebar.right.pane.tab[.title]`,
`settings.agentPreset`, `conversation.session.header.actions`,
`conversation.input.dock`, `conversation.hero.agentPreset`,
`conversation.chat.markdown.fence`, `oac.bots.section`) all type-check
against the 0.3.0-rc.4 `SlotMap`. The new wrapper elements are
`display: contents` (zero layout box) and the hero mount skips zero-width
nodes, but this cannot be proven without a browser — put the hero identity,
conversation tabs, quote reply and MetaID fence card on the live smoke list.

### 2.7 Changes checked and absorbed (no plugin change needed)

| DSH change (guide) | Why the plugin is unaffected |
|---|---|
| `tool-registry-roots` (0.2.3-alpha.2) | `ctx.tools.register(tool)` and per-agent `agent.ctx.tools.register` still exist (`packages/core/tools/src/index.ts:168`); `ToolDefinition` fields used by `HostToolDefinition` remain |
| `agent-creation-registry` / `declarative-agent-config` (0.2.3-alpha.4) | plugin already creates agents through `ctx.agents.create({ sessionId, meta, agentOptions, setup, signal })`; `CreateAgentOptions` keeps those fields; `AgentCancelCause` union is unchanged |
| `session-data-package` / `session-store-package` / `session-construction-data` (0.2.3-alpha.3/4) | `SessionCreateRequest` (`sessionId`, `agentPreset`, `cwd`) used by `schedule-routes.ts` is byte-identical to 0.2.2-rc.3 |
| `session-panel-activities-api` (0.2.3-alpha.4) / `session-panel-indicator-removed` (0.2.3-alpha.3) | the plugin never registers `sessionActivities` or the removed indicator slot |
| `general-settings-group-slots` (0.2.3-alpha.2) | plugin adds `settings.oac.*` items of its own and never shadows built-in General Settings rows |
| `models-remote` (0.2.3-alpha.3) | see 2.3 (real break) |
| `chat-node-presentation-hook` (0.2.3-alpha.3) | plugin registers a `conversation.chat.markdown.fence` layer, not a chat-node renderer; slot contract type-checks |
| `subagent-continuable-provider`, `unrecorded-session-preset`, `headless-session-preset` | plugin does not provide subagent providers or create preset-less sessions |
| `exec-host-rename`, `working-directory-context-plugin`, `apply-patch-default-on`, `sqlite-event-rows`, `office-tools-renamed-document`, `cua-*`, `chat-tools` | outside the plugin's surface; the shipped `standard.patch.yml` changes (`tool-cordis` added, `tool-office` → `tool-document`, `applyPatch` config removed) are absorbed because the preset registry re-reads that file on every reconcile |
| `cordis-emit-error-isolation` / `cordis-listener-removal-snapshot` (0.2.3-alpha.3) | listener behaviour change only; plugin registers/removes listeners through its own effects |
| Plugin manager | `updateBundle(name, version, { requestId })` still exists (`packages/boot/plugin-manager/src/index.ts:796`); `plugin-manager/update-state` is still emitted (line 799); the in-product update bridge keeps working |
| Preset registry | `register`, `list`, `mount`, `composedPreset`, `select` all still exist (`packages/preset/agent-preset-registry/src/index.ts:123,219,324,360,404`); `preset.test.mjs` passes 23/23 against the 0.3.0-rc.4 `standard.patch.yml` |
| MCP / schedule / services | `ctx.mcpManager.register(name, entry)` exists (`packages/mcp/mcp-manager/src/index.ts:185`); `ScheduleService` public methods are identical between 0.2.2-rc.3 and 0.3.0-rc.4; `agentDefaultModel.currentSelection()`, `profileContext`, `dshHomePath`, `contextMenus.register` all present |
| Client events/services | `sessions` store (`byId`, `projectionValues.agentPreset`, `blank`), `remote.agentPresets.list/select`, `remote.session.selectModel`, `layout.selectPanel`, `sidebarRight.openTab`, `sidebarRightTabs`, `locale.register/bind`, `slots.getVersion/entries/subscribe`, `resolveSlotLabel` all type-check and exist at 0.3.0-rc.4 |

### 2.8 Toolchain and runtime notes

- **DSH 0.3.0-rc.4 requirements**: Node `^24.22.3 || >=26.13.1` (raised in
  0.2.3-alpha.1, guide `v0.2.3-alpha.1/node-24-22-3`), pnpm 11.28.5,
  `@deepseek-ai/cordis` 4.2.1, `cordis-plugin-include/loader/group` 1.2.1,
  `schemastery` 3.20.x.
- **Cordis peer**: plugin peer `^4.0.1` admits 4.2.1, no manifest change
  needed there.
- **`@deepseek-ai/cordis-plugin-include`**: plugin pins its own `1.0.7` copy in
  `dependencies` and imports `entryListSchema` (`src/preset-registry.ts:28`,
  `src/preset.ts:34`). DSH 0.3 ships include `1.2.1`, which no longer exports
  `entryListSchema` (exports `parseEntryYaml`/`stringifyEntryYaml` instead).
  The plugin keeps working because installed plugins receive the copy they
  declare, but do not bump include without replacing those imports.
- **Node 26 hosts**: DSH 0.3 supports Node `>=26.13.1`, while the `metabot`
  CLI is `>=20 <25`. The plugin's node resolution uses `process.execPath` only
  when that Node is in range (then nvm 20–24, else the manual setup card), so a
  DSH 0.3 host on Node 26 falls back to the manual card unless
  `OAC_NODE_PATH` points at a Node 20–24. Worth a follow-up (support Node 26
  in the CLI, or document `OAC_NODE_PATH` for Node 26 hosts).
- **Probe results, in full**:
  - host `tsc`: 1 error — `src/index.ts(500,20)` `requestRejection`
    (section 2.2);
  - client `tsc`: 0 errors under React 19 types + 0.3.0-rc.4 packages;
  - `tsdown`: `lib/client.js` builds (1.16 MB, externals unchanged);
  - tests: 953 total, 935 pass, 17 fail, 1 skipped. The 17 failures: 1 is the
    compatibility-gate test that asserts the pre-0.3 range (expected, update
    it); 15 are sandbox artifacts because the copy lives in `/tmp` (tests
    reading `../tests/helpers`, `../../dist`, `../../src/daemon` or the
    installed `open-agent-connect` dist); 1 is a debounce timing flake
    (`bot-events.test.mjs:154`, passes 10/10 when the file runs alone);
  - `preset.test.mjs`: 23/23 against `@deepseek-ai/dsh-web-app@0.3.0-rc.4`.
- **Not yet verified**: no live run on DSH 0.3.0-rc.4. This machine has Node
  26.7.0 and nvm 20.20.0/24.13.1 only — all below DSH 0.3's Node floor — so a
  real host/client smoke test needs Node 24.22.3+ first.

## 3. Adaptation map

| Area | 0.2.3/0.3 change | OAC action for 0.9.10 | Status |
|---|---|---|---|
| `engines.dsh` | 0.3.0 prereleases excluded | widen to `>=0.1.5-alpha.1 <0.4.0-0` | must |
| Peer arms | new 0.2.3/0.3 lines | add `^0.2.3-alpha.1`, `^0.3.0-rc.1` | must (hygiene) |
| Host fence | `requestRejection` removed → `admit()` | `admit`-first shim + `requestRejection` fallback, 503 envelope, local type update | must |
| Model catalog | `remote.session.modelCatalog` → `remote.models.catalog` | feature-detected `remote.models` via `ctx.inject`, fallback to old call | must |
| React runtime | React 19 only | devDeps/types to 19.3, peers `^19.3.1` (or union), keep React external | must |
| Dev deps | 0.2.2-rc.3 | bump the 16 `@deepseek-ai/*` devDeps to 0.3.0-rc.4; regenerate lockfile | must |
| Gate test | asserts 0.3 rejected | assert 0.3.0-rc.4 admitted, 0.4.0-alpha.1 rejected | must |
| Docs | 0.2.2 support matrix | README + `docs/hosts/dsh.md` support lines, Node floor, 0.2.3 fence note | must |
| Client package specifiers | `ui-slots`/`ui-primitives` dynamic | optional migrate to `/client` | follow-up |
| Standard props | `useTheme`/`useMediaQuery`/`useMobile` | optional adopt via `uiResponsive`; no compile break | follow-up |
| DOM mounts | hoc/factory/list wrappers | verify hero/tabs/quote/fence in live UI | verify |
| Style isolation | opt-in `__unstable_enable_client_isolation: style` | optional opt-in after scoping audit | follow-up |
| Node 26 host | DSH on Node ≥26.13.1 | CLI Node 26 support or document `OAC_NODE_PATH` | follow-up |

## 4. Recommended 0.9.10 adaptation plan

Ship one compatibility release; every change below maps to a section above.

1. **Manifest and build inputs**
   - `package.json`: `engines.dsh` → `>=0.1.5-alpha.1 <0.4.0-0`; add
     `^0.2.3-alpha.1 || ^0.3.0-rc.1` to the `@deepseek-ai/dsh-*` peer arms;
     `react`/`react-dom` peers `^19.3.1` (or `^18.2.0 || ^19.3.1`);
     devDeps `@deepseek-ai/*` → `0.3.0-rc.4`, `react`/`react-dom` →
     `19.3.1`, `@types/react` → `~19.3`, `@types/react-dom` → `~19.3`.
   - Keep `dsh.client` (`inject`, `external`) and `tsdown.config.ts`
     externals unchanged (React external).
2. **Host fence (`src/index.ts`, `src/context-types.ts`)**
   - `admit()` first, `requestRejection()` fallback; map `{ rejection }` to
     401/403/503 and extend the JSON error envelope; add tests for every
     branch, including a 0.2.2-shaped connection and an `admit`-shaped one.
3. **Client model catalog (`src/client/index.ts`, `src/client/preset-seat-store.ts`)**
   - Resolve `remote.models` through `ctx.inject(['remote.models'], ...)`
     and call `remote.models.catalog()` when present; fall back to
     `remote.session.modelCatalog()`; keep the `{ groups }` mapping and the
     existing soft-fail catch; add a unit test with a fake 0.3 remote and a
     fake 0.2.2 remote.
4. **Tests and docs**
   - `dsh-plugin/tests/compatibility-gate.test.mjs`: rewrite the "rejects an
     unsupported DSH 0.3 kernel" case to "admits 0.3.0-rc.4 and rejects
     0.4.0-alpha.1".
   - `dsh-plugin/README.md` + `docs/hosts/dsh.md`: supported kernel lines
     through 0.3.0, built-against 0.3.0-rc.4, Node `^24.22.3 || >=26.13.1`
     host note, 0.2.3-alpha.1 fence change, upgrade note for 0.9.9 users.
   - Release prep per `CLAUDE.md` (plugin + runtime lockstep version bump,
     skillpack regeneration if required by the release steps).
5. **Live verification on DSH 0.3.0-rc.4** (needs Node 24.22.3+):
   - install through the plugin manager / `dsh plugin --profile web add
     open-agent-connect-dsh` → succeeds without an exemption;
   - host entry `active` in `pluginInventory/list`; `GET /oac/api/health`
     returns 200 with a browser cookie, 401 without, 403 with a forged Host;
   - Bots page renders; create a Bot; preset chip selects it and the session
     model switches to the Bot's stored provider/model (proves
     `remote.models`); hero identity, conversation tabs, quote reply and the
     "metaid" code-fence card all render with an empty console (React 19 + DOM
     wrappers); session context menu "Edit Bot"; in-product update banner.
6. **Follow-ups (not blocking 0.9.10)**: `/client` specifiers; `uiResponsive`
   props; style isolation opt-in; Node 26 CLI support; the feature adoptions
   in section 5.

## 5. DSH 0.3 capabilities worth following

Ordered by fit with OAC's current plugin roadmap.

### Near-term (directly replaces hand-written plugin code)

1. **Shared model directory / `remote.models`** (0.2.3-alpha.3, 0.3.0-rc.1).
   DSH now owns one per-session model directory (`ctx.modelDirectories` from
   `@deepseek-ai/dsh-client-ui-model-selection`) shared by the `/model` command
   and the composer's `conversation.input.model` seat; ordinary sessions call
   `session.selectModel`, continuable subagents call
   `subagents.selectModelByUser`. After the 2.3 fix, replace
   `BotPresetSeatController`'s ad-hoc catalog fetch + `selectModel` with this
   service so Bot chip selection, DSH's own model UI and subagent models stay
   in sync.
2. **Session panel + `sessionPanelActivities`** (0.2.3-alpha.1..4, 0.3.0-rc.1).
   `ctx.sessionPanelActivities.register({ id, title(), order, showOnIsland,
   observe(sessionId) })`; activity icon via
   `conversation.session.panel.activity.icon`; static sections via
   `conversation.session.panel.section` (+ `.section.actions`). OAC's
   TrackingTasksPanel, group-task worker runs, scheduled-task runs, Twin
   delegations and nightly dream jobs are natural activity items / island
   indicators, so users see Bot work in DSH's native Session panel.
3. **Native subagents as the Twin/Worker runtime** (0.2.3-alpha.3/4,
   0.3.0-rc.1/2). Subagent chats now support images, model switching, stop and
   parent/child attribution; local subagent providers declare `continuable`;
   `remote.subagents` exists. OAC currently spawns Workers with
   `ctx.agents.create` and renders its own tracking UI; adopting the subagent
   provider would put Workers into the native subagent panel/chat. Evaluate
   before growing `twin-tools.ts`.
4. **Connection auth provider + Web remote connection** (0.2.2-rc.2 guide,
   0.3.0-rc.1). `ctx.connection.admit()` + `ctx.connection.authentication.register(provider)`
   + `ctx.connection.createPeer({ principal, interactions })`; DSH ships Web
   remote connection settings with QR codes, sign-in links and device-pairing
   management. Once OAC fences with `admit`, its `/oac/api/*` routes can run
   over paired remote sessions; check non-owner principals before exposing
   mutations.
5. **Connectors page and MCP fleet** (0.2.3-alpha.3, 0.3.0-rc.1). Plugins →
   Connectors manages official connectors (Feishu, WeCom, DingTalk, Notion,
   Linear, Tencent Docs, Tencent Meeting), custom MCP servers, on-demand tool
   loading and Codex/Claude Code MCP import. OAC already registers its session
   MCP server through `ctx.mcpManager.register`; the next step is packaging
   OAC's remote skills/MCP as a connector entry so it is managed in that
   surface.
6. **Plugin market / Discover index** (0.2.3-alpha.1, 0.3.0-rc.1, guide
   `docs/user/guide/plugin-market.md`). Format-1 JSON index (npm or git
   source, per-version `engines.dsh`, icon/repository/homepage), custom index
   sources, `plugin_market` tool, compatibility-filtered recommended version.
   Publishing an OAC index lets DSH users install
   `open-agent-connect-dsh` from Discover; the plugin card already ships
   icon/locale/repository metadata.

### Medium-term (product-surface alignment)

7. **`plugins.item` / `plugins.item.control` slots and plugin inventory**
   (0.3.0-rc.1). Put OAC runtime/Node/daemon health and an "Open Bots" control
   on the plugin's own card on the Plugins page instead of only inside the
   Bots page; pair with `pluginInventory/list` and `cordis_inspect`
   (`@deepseek-ai/dsh-tool-cordis`, 0.2.2-rc.3/0.2.3-alpha.2) for
   `oac doctor --host dsh`.
8. **Responsive props, package assets, style isolation** (0.2.2-rc.1,
   0.2.3-alpha.2). `useMediaQuery`/`useMobile` via `uiResponsive`;
   `./assets/*` export served at `/plugins/<pkg>/assets` with
   `require.asset`/`context.asset`; loader
   `__unstable_enable_client_isolation: style`. Use for OAC icons/avatars and
   to scope the global `<style data-plugin>` sheet.
9. **Hero slots** (0.2.2-rc.3 `conversation.hero.options`; 0.2.3-alpha.2
   `conversation.hero.brand.mark` size-only). `hero-identity.ts` still
   DOM-mounts the Bot avatar above the headline because no slot existed; the
   hero frame/options slots and brand mark are the native route if they fit
   the layout.
10. **CUA and browser-use are now default/bundled** (0.3.0-rc.1/rc.2/rc.3;
    `packages/browser-use`). Computer Use loads by default on macOS/Windows;
    the browser-use service allows exactly one provider at a time; the
    built-in Chat preset is limited to web search/fetch. OAC's Bot Browser
    iframe and `metabot-browser` tools still coexist, but decide whether to
    delegate automation to DSH's browser-use provider or register an OAC
    provider, and watch for `cua_*` tool-name overlap.

### Watch (adjacent DSH features; avoid duplicating)

11. Session UX added in 0.3.0: unread status, side conversations (`/side`),
    auto-resume plugin, IM plugin (Feishu/Telegram/QQ), LiveShare, Forge code
    review, Timeline, Read aloud, voice cloud transcription, DeepSeek chat
    import, agent team/shared tasks. The overlap to watch: OAC's session mail
    agent / daemon-pinned runs vs the auto-resume plugin; OAC private chat vs
    the IM plugin; OAC group tasks vs agent-team shared tasks.
