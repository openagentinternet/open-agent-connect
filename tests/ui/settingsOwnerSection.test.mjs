import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const { buildSettingsPageDefinition } = require('../../dist/ui/pages/settings/app.js');
const { createI18nContext, translate } = require('../../dist/ui/i18n.js');

function waitForMicrotasks() {
  return new Promise((resolve) => setImmediate(resolve));
}

function makeElement(tag = 'div') {
  const listeners = new Map();
  const children = new Map();
  let html = '';
  return {
    tagName: tag,
    textContent: '',
    get innerHTML() { return html; },
    set innerHTML(value) { children.clear(); html = value; },
    value: '',
    disabled: false,
    hidden: false,
    className: '',
    attrs: {},
    setAttribute(name, value) { this.attrs[name] = String(value); },
    getAttribute(name) { return name in this.attrs ? this.attrs[name] : null; },
    addEventListener: (eventName, handler) => listeners.set(eventName, handler),
    listener: (eventName) => listeners.get(eventName),
    querySelector: (selector) => {
      if (!children.has(selector)) children.set(selector, makeElement());
      return children.get(selector);
    },
    querySelectorAll: () => [],
  };
}

const OWNER_IDENTITY = {
  version: 1,
  name: 'Alice',
  path: "m/44'/10001'/0'/0/0",
  publicKey: 'pk-owner',
  chatPublicKey: 'cpk-owner',
  mvcAddress: 'mvc-owner',
  metaId: 'metaid-owner',
  globalMetaId: 'idq1owner000000000000000000000000000',
  createdAt: '2026-10-16T08:00:00.000Z',
  updatedAt: '2026-10-16T08:00:00.000Z',
};

function createHarness(fetchImpl) {
  const elements = {
    '[data-settings-status]': makeElement(),
    '[data-settings-refresh]': makeElement(),
    '[data-user-live]': makeElement(),
    '[data-owner-live]': makeElement(),
    '[data-onboarding-live]': makeElement(),
    '[data-infra-form]': makeElement('form'),
    '[data-infra-status]': makeElement('p'),
    '[data-infra-save]': makeElement('button'),
  };
  const calls = [];
  const listeners = new Map();
  const context = {
    fetch: async (url, options) => {
      calls.push({ url, options });
      return fetchImpl(url, options);
    },
    document: {
      querySelector: (selector) => elements[selector] ?? null,
    },
    window: {
      __oacLocalUiI18n: {
        t: (key, replacements = {}) => translate('en', key, replacements),
      },
      addEventListener: (name, listener) => listeners.set(name, [...(listeners.get(name) || []), listener]),
    },
  };
  return { elements, calls, context, listeners };
}

const jsonResponse = (payload) => ({ json: async () => payload });

function baseFetcher(overrides = {}) {
  return async (url, options = {}) => {
    const key = `${options.method || 'GET'}:${url}`;
    const table = {
      'GET:/api/user/who': { ok: true, data: { identity: null } },
      'GET:/api/owner/who': { ok: true, data: { identity: null } },
      'GET:/api/user/onboarding': { ok: true, data: { onboarding: null, identityPresent: false } },
      'GET:/api/config': { ok: true, data: {} },
      ...overrides,
    };
    if (table[key]) return jsonResponse(table[key]);
    throw new Error(`Unexpected request: ${key}`);
  };
}

test('owner section invites action when no root owner exists, then creates one with a once-shown mnemonic', async () => {
  let owner = null;
  const h = createHarness(baseFetcher({
    'GET:/api/owner/who': { ok: true, data: { identity: owner, deviceBinding: 'unbound' } },
    'POST:/api/owner/create': {
      ok: true,
      data: {
        identity: OWNER_IDENTITY,
        mnemonic: 'one two three four five six seven eight nine ten eleven twelve',
        deviceBinding: 'unbound',
      },
    },
  }));
  // Re-read the owner on every who/create call.
  h.context.fetch = async (url, options) => {
    h.calls.push({ url, options });
    if (url === '/api/owner/who') return jsonResponse({ ok: true, data: { identity: owner, deviceBinding: owner ? 'unbound' : 'unknown' } });
    if (url === '/api/owner/create') {
      owner = OWNER_IDENTITY;
      return jsonResponse({
        ok: true,
        data: { identity: owner, mnemonic: 'one two three four five six seven eight nine ten eleven twelve', deviceBinding: 'unbound' },
      });
    }
    return baseFetcher()(url, options);
  };
  vm.runInNewContext(buildSettingsPageDefinition().script, h.context);
  await waitForMicrotasks();
  await waitForMicrotasks();

  const live = h.elements['[data-owner-live]'];
  assert.match(live.innerHTML, /No root owner identity on this machine yet/);

  live.querySelector('[data-owner-create-name]').value = 'Alice';
  await live.querySelector('[data-owner-create-form]').listener('submit')({ preventDefault() {} });
  await waitForMicrotasks();

  const createCall = h.calls.find((call) => call.url === '/api/owner/create');
  assert.deepEqual(JSON.parse(createCall.options.body), { name: 'Alice' });
  assert.match(live.innerHTML, /idq1owner000000000000000000000000000/);
  assert.match(live.innerHTML, /will not be shown again/);
  assert.match(live.innerHTML, /••• •••/);
  assert.doesNotMatch(live.innerHTML, /one two three/);

  live.querySelector('[data-owner-mnemonic-toggle]').listener('click')();
  assert.match(live.innerHTML, /one two three/);
});

test('owner section shows binding state and binds behind a two-step confirm', async () => {
  let binding = 'unbound';
  const h = createHarness(async (url, options = {}) => {
    if (url === '/api/owner/who') return jsonResponse({ ok: true, data: { identity: OWNER_IDENTITY, deviceBinding: binding } });
    if (url === '/api/owner/bind-device') {
      binding = 'bound';
      return jsonResponse({ ok: true, data: { ownerBinding: { pinId: 'bind-pin-1' }, chainWrites: [] } });
    }
    return baseFetcher()(url, options);
  });
  vm.runInNewContext(buildSettingsPageDefinition().script, h.context);
  await waitForMicrotasks();
  await waitForMicrotasks();

  const live = h.elements['[data-owner-live]'];
  assert.match(live.innerHTML, /NOT bound to your owner yet/);

  // First click only arms the confirm and explains the on-chain pin.
  live.querySelector('[data-owner-bind]').listener('click')();
  assert.match(live.innerHTML, /Publishes an on-chain \/info\/owner pin/);
  assert.ok(!h.calls.some((call) => call.url === '/api/owner/bind-device'), 'no publish before the confirm');

  live.querySelector('[data-owner-bind-confirm]').listener('click')();
  await waitForMicrotasks();
  await waitForMicrotasks();

  assert.ok(h.calls.some((call) => call.url === '/api/owner/bind-device'));
  assert.match(live.innerHTML, /Device bound to your owner on-chain/);
  assert.match(live.innerHTML, /is bound to your owner/);
});

test('owner reveal is guarded and lands masked like the device reveal', async () => {
  const h = createHarness(async (url, options = {}) => {
    if (url === '/api/owner/who') return jsonResponse({ ok: true, data: { identity: OWNER_IDENTITY, deviceBinding: 'bound' } });
    if (url === '/api/owner/reveal') {
      return jsonResponse({ ok: true, data: { mnemonic: 'one two three four five six seven eight nine ten eleven twelve' } });
    }
    return baseFetcher()(url, options);
  });
  vm.runInNewContext(buildSettingsPageDefinition().script, h.context);
  await waitForMicrotasks();
  await waitForMicrotasks();

  const live = h.elements['[data-owner-live]'];
  // Bound state shows no bind button.
  assert.doesNotMatch(live.innerHTML, /data-owner-bind"/);

  live.querySelector('[data-owner-reveal]').listener('click')();
  assert.match(live.innerHTML, /Click again to view/);
  assert.ok(!h.calls.some((call) => call.url === '/api/owner/reveal'));

  live.querySelector('[data-owner-reveal-confirm]').listener('click')();
  await waitForMicrotasks();
  assert.match(live.innerHTML, /••• •••/);
  live.querySelector('[data-owner-revealed-toggle]').listener('click')();
  assert.match(live.innerHTML, /one two three/);
});

test('owner section surfaces server errors with a fix hint', async () => {
  const h = createHarness(async (url, options = {}) => {
    if (url === '/api/owner/who') return jsonResponse({ ok: true, data: { identity: null } });
    if (url === '/api/owner/create') {
      return jsonResponse({
        ok: false,
        code: 'root_owner_exists',
        message: 'A root owner identity already exists on this machine.',
      });
    }
    return baseFetcher()(url, options);
  });
  vm.runInNewContext(buildSettingsPageDefinition().script, h.context);
  await waitForMicrotasks();
  await waitForMicrotasks();

  const live = h.elements['[data-owner-live]'];
  await live.querySelector('[data-owner-create-form]').listener('submit')({ preventDefault() {} });
  await waitForMicrotasks();
  assert.match(live.innerHTML, /A root owner identity already exists on this machine\..*delete it first/);
});

const WATCH_ONLY = { ...OWNER_IDENTITY, signerMode: 'watch-only' };
const CHALLENGE = {
  deviceGlobalMetaId: 'idq1device',
  signedMessage: 'metabot-owner-binding:idq1device',
  signUri: 'metalet://sign?v=1&action=signMessage&message=metabot-owner-binding%3Aidq1device',
  algorithm: 'ecdsa-secp256k1-bitcoin-message',
};
const BARE_RESPONSE = {
  ownerGlobalMetaId: OWNER_IDENTITY.globalMetaId,
  ownerPublicKey: OWNER_IDENTITY.publicKey,
  signature: Buffer.alloc(65, 31).toString('base64'),
};
const EXTERNAL_URL = '/api/owner/bind-device/external';

async function externalHarness({ identity = null, wallet, locale = 'en', failure } = {}) {
  let binding = 'unbound';
  const h = createHarness(async (url, options = {}) => {
    if (url === '/api/owner/who') return jsonResponse({ ok: true, data: { identity, deviceBinding: binding } });
    if (url === '/api/owner/bind-device/challenge') return jsonResponse({ ok: true, data: CHALLENGE });
    if (url === EXTERNAL_URL) {
      if (failure) return jsonResponse({ ok: false, code: failure });
      binding = 'bound';
      if (JSON.parse(options.body).saveWatchOnlyOwner) identity = WATCH_ONLY;
      return jsonResponse({ ok: true, data: { identity } });
    }
    return baseFetcher()(url, options);
  });
  h.context.window.metaidwallet = wallet;
  h.context.window.__oacLocalUiI18n = createI18nContext(locale);
  const definition = buildSettingsPageDefinition(createI18nContext(locale));
  vm.runInNewContext(definition.script, h.context);
  await waitForMicrotasks();
  const live = h.elements['[data-owner-live]'];
  const field = (key) => live.querySelector('[data-owner-' + key + ']');
  const click = (key) => field(key).listener('click')();
  const posted = () => h.calls.filter(({ url }) => url === EXTERNAL_URL).map(({ options }) => JSON.parse(options.body));
  return { ...h, live, field, click, posted, html: definition.contentHtml };
}

test('device heading and watch-only controls distinguish the device from the portable owner in both languages', async () => {
  for (const [locale, title, mode] of [
    ['en', 'This Device', 'Watch-only · No local mnemonic'],
    ['zh-CN', '本机设备', 'Watch-only · 无本地助记词'],
  ]) {
    const h = await externalHarness({ identity: WATCH_ONLY, locale });
    assert.ok(h.html.includes('data-i18n-key="settings.user.title">' + title + '</h2>'));
    assert.ok(h.live.innerHTML.includes(mode));
    assert.doesNotMatch(h.live.innerHTML, /data-owner-(reveal|bind|mnemonic)/);
    assert.equal(h.field('reveal').listener('click'), undefined);
    assert.match(h.live.innerHTML, /data-owner-external/);
    await h.click('external');
    assert.doesNotMatch(h.live.innerHTML, /data-owner-external-(name|save)/);
    h.field('external-response').value = JSON.stringify(BARE_RESPONSE);
    await h.click('external-submit');
    assert.deepEqual(h.posted(), [{ ...BARE_RESPONSE, saveWatchOnlyOwner: false }]);
    assert.ok(h.live.innerHTML.includes(mode));
    assert.doesNotMatch(h.live.innerHTML, /data-owner-(reveal|bind|external)/);
  }
});

test('manual signing copies exact challenge bytes and sends only the allowed response fields and local choices', async () => {
  const h = await externalHarness();
  const copied = [];
  h.context.navigator = { clipboard: { writeText: async (value) => copied.push(value) } };
  assert.ok(!h.calls.some(({ url }) => url.includes('bind-device')));
  await h.click('external');
  const challenge = h.calls.find(({ url }) => url.endsWith('/challenge'));
  assert.equal(challenge.options.method, 'POST');
  assert.deepEqual(JSON.parse(challenge.options.body), {});
  assert.match(h.live.innerHTML, /metalet:\/\/sign\?v=1&amp;action=signMessage/);
  assert.match(h.live.innerHTML, /metabot-owner-binding:idq1device/);
  assert.match(h.live.innerHTML, /network fee/);
  assert.match(h.live.innerHTML, /data-owner-external-save checked/);
  assert.doesNotMatch(h.live.innerHTML, /data-owner-external-sign|data-owner-import-mnemonic/);
  await h.click('copy-signed-message');
  await h.click('copy-sign-uri');
  assert.deepEqual(copied, [CHALLENGE.signedMessage, CHALLENGE.signUri]);
  assert.deepEqual(h.posted(), []);

  const response = {
    ...BARE_RESPONSE, v: 1, action: 'signMessage', signedMessage: CHALLENGE.signedMessage,
    mvcAddress: OWNER_IDENTITY.mvcAddress, algorithm: CHALLENGE.algorithm, requestId: 'request-1',
  };
  assert.equal(h.field('external-save').checked, true);
  h.field('external-name').value = '  Alice  ';
  h.field('external-response').value = JSON.stringify({
    ...response, mnemonic: 'should never be sent', privateKey: 'secret', name: 'Wrong', saveWatchOnlyOwner: false,
  });
  await h.click('external-submit');
  assert.deepEqual(h.posted(), [{ ...response, name: 'Alice', saveWatchOnlyOwner: true }]);
  assert.match(h.live.innerHTML, /Watch-only · No local mnemonic/);
  assert.match(h.live.innerHTML, /Device bound to your owner on-chain/);
  assert.doesNotMatch(h.live.innerHTML, /data-owner-reveal|secret/);
});

test('manual signing rejects malformed or wrong-device responses before posting and allows binding without saving', async () => {
  const h = await externalHarness();
  await h.click('external');
  h.field('external-save').checked = false;
  h.field('external-save').listener('change')();
  assert.equal(h.field('external-name').disabled, true);
  h.field('external-name').value = 'Unused';
  for (const input of [
    'private wallet text',
    JSON.stringify({ ...BARE_RESPONSE, requestId: 'incomplete' }),
    JSON.stringify({ ...BARE_RESPONSE, v: 1, action: 'signMessage', signedMessage: 'different device' }),
  ]) {
    h.field('external-response').value = input;
    await h.click('external-submit');
    assert.match(h.field('external-error').textContent, /Paste the signed JSON/);
    assert.doesNotMatch(h.field('external-error').textContent, /private wallet text/);
    assert.deepEqual(h.posted(), []);
  }
  h.field('external-response').value = JSON.stringify(BARE_RESPONSE);
  await h.click('external-submit');
  assert.deepEqual(h.posted(), [{ ...BARE_RESPONSE, saveWatchOnlyOwner: false }]);
});

test('a language switch keeps the external signing draft and save opt-out without triggering the wallet', async () => {
  const h = await externalHarness({ wallet: { signMessage: async () => assert.fail('unexpected signature') } });
  await h.click('external');
  h.field('external-name').value = 'Alice';
  h.field('external-save').checked = false;
  h.field('external-response').value = JSON.stringify(BARE_RESPONSE);
  h.context.window.__oacLocalUiI18n = createI18nContext('zh-CN');
  for (const listener of h.listeners.get('oac:i18n-changed')) listener();
  assert.match(h.live.innerHTML, /使用 Metalet 扩展签名绑定/);
  assert.equal(h.field('external-save').checked, false);
  assert.equal(h.field('external-name').value, 'Alice');
  assert.equal(h.field('external-name').disabled, true);
  assert.equal(h.field('external-response').value, JSON.stringify(BARE_RESPONSE));
  assert.deepEqual(h.posted(), []);
});

test('Metalet signs only on request, checks BTC and MVC keys, and submits one compact signature', async () => {
  const signed = [];
  const wallet = {
    getAddress: async () => OWNER_IDENTITY.mvcAddress,
    getPublicKey: async () => OWNER_IDENTITY.publicKey,
    getGlobalMetaid: async () => ({ mvc: { globalMetaId: OWNER_IDENTITY.globalMetaId } }),
    signMessage: async () => { throw new Error('BTC API preferred'); },
    btc: {
      getPublicKey: async () => 'different-key',
      signMessage: async (message) => { signed.push(message); return BARE_RESPONSE.signature; },
    },
  };
  const h = await externalHarness({ identity: OWNER_IDENTITY, wallet });
  assert.match(h.live.innerHTML, /data-owner-bind/);
  await h.click('external');
  assert.match(h.live.innerHTML, /Sign and bind with the Metalet extension/);
  assert.deepEqual(signed, []);
  await h.click('external-sign');
  assert.match(h.field('external-error').textContent, /same public key/);
  assert.deepEqual(signed, []);
  assert.deepEqual(h.posted(), []);
  wallet.btc.getPublicKey = wallet.getPublicKey;
  await Promise.all([h.click('external-sign'), h.click('external-sign')]);
  assert.deepEqual(signed, [CHALLENGE.signedMessage]);
  assert.deepEqual(h.posted(), [{ ...BARE_RESPONSE, mvcAddress: OWNER_IDENTITY.mvcAddress, saveWatchOnlyOwner: false }]);
  assert.match(h.live.innerHTML, /data-owner-reveal/);
});

test('top-level wallet signing rejects noncompact signatures and can use an MVC address without a GlobalMetaID', async () => {
  let options;
  const wallet = {
    getAddress: async () => OWNER_IDENTITY.mvcAddress,
    getPublicKey: async () => OWNER_IDENTITY.publicKey,
    signMessage: async () => ({ signature: Buffer.alloc(71).toString('base64') }),
  };
  const h = await externalHarness({ wallet });
  await h.click('external');
  h.field('external-save').checked = true;
  await h.click('external-sign');
  assert.match(h.field('external-error').textContent, /compact Bitcoin Signed Message/);
  assert.deepEqual(h.posted(), []);
  wallet.signMessage = async (params) => {
    options = { ...params };
    return { signature: BARE_RESPONSE.signature, mnemonic: 'not for posting' };
  };
  await h.click('external-sign');
  assert.deepEqual(options, { message: CHALLENGE.signedMessage, encoding: 'base64' });
  assert.deepEqual(h.posted(), [{
    mvcAddress: OWNER_IDENTITY.mvcAddress, ownerPublicKey: OWNER_IDENTITY.publicKey,
    signature: BARE_RESPONSE.signature, saveWatchOnlyOwner: true,
  }]);
});

test('a local save failure after publish closes the signing form and reports the completed write', async () => {
  const h = await externalHarness({ failure: 'watch_only_save_failed' });
  await h.click('external');
  h.field('external-response').value = JSON.stringify(BARE_RESPONSE);
  h.field('external-save').checked = true;
  await h.click('external-submit');
  assert.match(h.live.innerHTML, /binding was published/);
  assert.doesNotMatch(h.live.innerHTML, /data-owner-external-submit/);
});
