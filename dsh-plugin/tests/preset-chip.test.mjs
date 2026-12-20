import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('dsh.client inject loads conversation so the hero chip slot exists', async () => {
  const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-conversation'))
})

test('client manifest targets the 0.1.2 kernel surface', async () => {
  const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  assert.ok(!pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-runtime'))
  for (const row of [
    '@deepseek-ai/dsh-client-locale',
    '@deepseek-ai/dsh-client-ui-layout',
    '@deepseek-ai/dsh-client-ui-settings',
    '@deepseek-ai/dsh-client-ui-sidebar',
    '@deepseek-ai/dsh-client-ui-sidebar-right',
    '@deepseek-ai/dsh-client-ui-slots',
    '@deepseek-ai/dsh-client-ui-conversation',
  ]) {
    assert.ok(pkg.dsh.client.inject.includes(row), `missing inject row ${row}`)
  }
  assert.deepEqual(pkg.dsh.client.external, [
    '@deepseek-ai/dsh-client-ui-primitives',
    '@deepseek-ai/dsh-client-store',
  ])
})

test('client plugin drives the Remote faces, not the removed connection api', async () => {
  const text = await readFile(join(root, 'src/client/index.ts'), 'utf8')
  assert.match(
    text,
    /export const inject = \[\s*'slots',\s*'locale',\s*'remote',\s*'remote\.agentPresets',\s*'remote\.session',\s*'layout',\s*'sidebarRight',\s*'sidebarRightTabs',?\s*\]/,
  )
  assert.doesNotMatch(text, /get\('connection'\)/)
})

test('built-in preset display follows the 0.1.2 locale keys', async () => {
  const display = await readFile(join(root, 'src/client/preset-display.ts'), 'utf8')
  assert.match(display, /presetPtcName/)
  assert.doesNotMatch(display, /presetCodeName/)
})

test('client shadows the hero chip at priority -1 and does not duplicate Agent presets nav', async () => {
  const text = await readFile(join(root, 'src/client/index.ts'), 'utf8')
  assert.match(text, /name: 'conversation\.hero\.agentPreset'/)
  assert.match(text, /priority: -1/)
  assert.doesNotMatch(text, /id: 'agent-presets'/)
  assert.doesNotMatch(text, /id: 'settings\.agentPreset'/)
  assert.match(text, /id: 'oac-bots'/)
})

test('session header shadows the stock agent-preset cell for the Bot avatar', async () => {
  // Same list id as the stock AgentPresetLabel cell at a lower priority: the
  // slots framework renders a list cell's lowest-priority entry, so the Bot
  // label replaces the stock one and the stock label returns unchanged when
  // this registration retires.
  const text = await readFile(join(root, 'src/client/index.ts'), 'utf8')
  assert.match(
    text,
    /name: 'conversation\.session\.header\.actions',\s*id: 'agent-preset',\s*order: -10,\s*priority: -1,/,
  )
  const label = await readFile(join(root, 'src/client/HeaderBotLabel.tsx'), 'utf8')
  assert.match(label, /slugFromPresetId/)
  assert.match(label, /BotAvatar/)
  assert.match(label, /chipDisplayName/)
  assert.match(label, /useSessions/)
  // Stock presets keep the stock label face (compat icon + roster copy).
  assert.match(label, /IconAgentPresetOutline16/)
  assert.match(label, /presetDisplayText/)
  const styles = await readFile(join(root, 'src/client/styles.ts'), 'utf8')
  assert.match(styles, /oac-header-bot-label/)
})

test('stock Agent presets roster hides the oac-* Bot preset cards', async () => {
  // Bots are created and edited on the Bots page, so their stock management
  // cards in Settings → Agent presets are duplicates; the presets stay
  // registered (chip, composition, default untouched). The roster card is the
  // only DSH surface carrying data-agent-preset-id, so the prefix rule hides
  // exactly the oac-* cards while user-authored custom presets still show.
  const styles = await readFile(join(root, 'src/client/styles.ts'), 'utf8')
  assert.match(styles, /li\[data-agent-preset-id\^='oac-'\] \{ display: none; \}/)
})

test('chip lists stock DSH rows beside oac-* Bot names', async () => {
  const seat = await readFile(join(root, 'src/client/BotPresetSeat.tsx'), 'utf8')
  assert.match(seat, /optionLabel/)
  assert.match(seat, /state\.options\.map/)
  assert.match(seat, /oac-preset-seat/)
  const logic = await readFile(join(root, 'src/chip-logic.ts'), 'utf8')
  assert.match(logic, /OAC presets show the Bot name/)
  assert.match(logic, /every other preset keeps its own roster copy/)
})

test('blank-session select applies stored DSH model only when advertised', async () => {
  const store = await readFile(join(root, 'src/client/preset-seat-store.ts'), 'utf8')
  assert.match(store, /shouldApplyStagedPreset/)
  assert.match(store, /selectModel/)
  assert.match(store, /modelSelectionToApply/)
  assert.match(store, /composer model picker remains available/)
})

test('model catalog uses remote.models.catalog on 0.3 kernels behind a feature-detected inject', async () => {
  const index = await readFile(join(root, 'src/client/index.ts'), 'utf8')
  assert.match(index, /ctx\.inject\(\['remote', 'remote\.models'\]/, 'pending inject on <= 0.2.2 IS the feature detection')
  const topLevel = /export const inject = \[([\s\S]*?)\]/.exec(index)
  assert.ok(topLevel, 'client plugin exports its inject list')
  assert.doesNotMatch(topLevel[1], /remote\.models/, 'remote.models must stay out of the top-level inject (0.2.2-safe)')
  assert.match(index, /modelsCatalogReaderOf\(scope\.remote\)/, 'the reader comes from the injected remote')
  assert.match(index, /modelsCatalog\.current !== undefined/, '0.2.3+ uses the models namespace when present')
  assert.match(index, /modelCatalog\(\): ReturnType<ModelCatalogReader>/, '<= 0.2.2 keeps the session.modelCatalog fallback')
})

test('blank sessions default to the Twin Bot preset once', async () => {
  const store = await readFile(join(root, 'src/client/preset-seat-store.ts'), 'utf8')
  assert.match(store, /default to the Twin Bot/)
  assert.match(store, /twinPresetId/)
  assert.match(store, /botType === 'twin'/)
  assert.match(store, /twinDefaulted/)
  const logic = await readFile(join(root, 'src/chip-logic.ts'), 'utf8')
  assert.match(logic, /botType\?: 'twin' \| 'worker' \| null/)
})

test('chip description shows the Bot persona role over the static preset copy', async () => {
  const { chipDescription } = await import('../lib/chip-logic.js')
  const botsBySlug = {
    bob: { role: 'Chief of staff: plans group tasks and delegates work' },
    bare: { role: '   ' },
  }
  assert.equal(
    chipDescription(
      { id: 'oac-bob', description: 'Open Agent Connect Bot' },
      botsBySlug,
      'fallback',
    ),
    'Chief of staff: plans group tasks and delegates work',
  )
  // Blank role falls back to the roster description, then to the fallback.
  assert.equal(
    chipDescription({ id: 'oac-bare', description: 'Open Agent Connect Bot' }, botsBySlug, 'fallback'),
    'Open Agent Connect Bot',
  )
  assert.equal(
    chipDescription({ id: 'oac-bare', description: undefined }, botsBySlug, 'no description'),
    'no description',
  )
  // Non-OAC presets always keep their own description.
  assert.equal(
    chipDescription({ id: 'standard', description: 'Stock DSH preset' }, botsBySlug, 'fallback'),
    'Stock DSH preset',
  )
})

test('preset dropdown orders the Twin Bot first, then local Bots by creation time', async () => {
  const { orderPresetsTwinFirst } = await import('../lib/chip-logic.js')
  const llm = { dshLlmProvider: 'deepseek', dshLlmModel: 'deepseek-chat' }
  const botsBySlug = {
    worker1: { botType: 'worker', createdAt: 300, ...llm },
    bob: { botType: 'twin', createdAt: 200, ...llm },
    worker2: { botType: 'worker', createdAt: 100, ...llm },
  }
  const options = [
    { id: 'standard', trust: 'system' },
    { id: 'oac-worker1', trust: 'user' },
    { id: 'oac-bob', trust: 'user' },
    { id: 'oac-worker2', trust: 'user' },
  ]
  // The Twin leads; workers follow oldest-first (worker2 before worker1);
  // stock presets keep their roster slot.
  const ordered = orderPresetsTwinFirst(options, botsBySlug)
  assert.deepEqual(ordered.map((option) => option.id), ['oac-bob', 'standard', 'oac-worker2', 'oac-worker1'])
})

test('preset dropdown drops unavailable Bots and keeps roster-missing presets', async () => {
  const { orderPresetsTwinFirst } = await import('../lib/chip-logic.js')
  const llm = { dshLlmProvider: 'deepseek', dshLlmModel: 'deepseek-chat' }
  const botsBySlug = {
    off: { botType: 'worker', isAvailable: false, ...llm },
    nollm: { botType: 'worker' },
    // An unavailable Twin (no DSH LLM pair) no longer leads the list.
    bob: { botType: 'twin' },
  }
  const options = [
    { id: 'standard', trust: 'system' },
    { id: 'oac-off', trust: 'user' },
    { id: 'oac-nollm', trust: 'user' },
    { id: 'oac-bob', trust: 'user' },
    { id: 'oac-ghost', trust: 'user' },
  ]
  const ordered = orderPresetsTwinFirst(options, botsBySlug)
  // Toggle-off, LLM-unset, and the unavailable Twin are hidden; a preset
  // whose Bot is absent from the roster stays visible in its slot.
  assert.deepEqual(ordered.map((option) => option.id), ['standard', 'oac-ghost'])
})
