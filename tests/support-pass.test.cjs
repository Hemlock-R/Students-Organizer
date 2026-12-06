const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');

function createLocalStorage() {
  const values = new Map();
  return {
    get length() { return values.size; },
    key(index) { return Array.from(values.keys())[index] || null; },
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(String(key), String(value)); },
    removeItem(key) { values.delete(key); }
  };
}

function getSource(start, end) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex);
  assert.notEqual(startIndex, -1, 'source start marker exists');
  assert.notEqual(endIndex, -1, 'source end marker exists');
  return source.slice(startIndex, endIndex);
}

function createStorageHelpers() {
  const context = vm.createContext({
    localStorage: createLocalStorage(),
    Date,
    JSON,
    Number,
    Math,
    console
  });
  const code = [
    "const PASS_CLAIM_KEY_PREFIX = 'claim:';",
    'const PASS_CLAIM_MAX_AGE_MS = 24 * 60 * 60 * 1000;',
    getSource('function isValidPassReference', 'function cleanupExpiredPassClaimSecrets'),
    '({ savePassClaimSecret, readPassClaimSecret, readPendingPassClaimReferences, deletePassClaimSecret })'
  ].join('\n');
  return vm.runInContext(code, context);
}

function createDeviceIdHelper(localStorage, randomUUID) {
  const context = vm.createContext({
    localStorage: localStorage || createLocalStorage(),
    window: { crypto: { randomUUID: randomUUID || function () { return '123e4567-e89b-42d3-a456-426614174000'; } } },
    KEY_SUPPORT_PASS_DEVICE_ID: 'supportPassDeviceId'
  });
  const code = 'let supportPassDeviceIdCandidate = null;\n' +
    getSource('function getSupportPassDeviceId()', 'function isValidPassReference');
  return vm.runInContext(code + '\ngetSupportPassDeviceId;', context);
}

function createClaimHarness(apiResponse) {
  const storage = createStorageHelpers();
  const statusCalls = [];
  const passCodeDisplays = [];
  const savedCodes = [];
  const trackedEvents = [];
  const error = { textContent: '' };
  const context = vm.createContext({
    supportPassRuntime: { claiming: false, active: true, payload: { plan: apiResponse && apiResponse.plan || '30d' } },
    analyticsPassPlan: function (plan) { return plan === '30d' || plan === '60d' ? plan : 'other'; },
    track: function (name, data) { trackedEvents.push({ name, data }); },
    isValidPassReference: function (reference) {
      return typeof reference === 'string' && /^[A-Za-z0-9._~+/=-]+$/.test(reference);
    },
    readPassClaimSecret: storage.readPassClaimSecret,
    deletePassClaimSecret: storage.deletePassClaimSecret,
    getSupportPassDeviceId: function () { return '123e4567-e89b-42d3-a456-426614174000'; },
    openSupportPassDialog: function () {},
    $: function () { return error; },
    passApiRequest: async function (path, body) {
      statusCalls.push({ path, body });
      if (apiResponse instanceof Error) throw apiResponse;
      return apiResponse;
    },
    saveVerifiedPass: async function (token, code, onlineValidation) {
      savedCodes.push({ token, code, onlineValidation });
      return true;
    },
    showPassCode: function (code, plan, expiresAt) {
      passCodeDisplays.push({ code, plan, expiresAt });
    },
    removePassReturnParameters: function () {},
    toast: function () {}
  });
  const functionCode = getSource('async function claimReturnedPass(reference)', 'function handlePassReturnUrl');
  const claimReturnedPass = vm.runInContext(functionCode + '\nclaimReturnedPass;', context);
  return { storage, statusCalls, passCodeDisplays, savedCodes, trackedEvents, error, claimReturnedPass };
}

function createRestoreHarness() {
  const calls = [];
  const error = { textContent: '' };
  const fields = {
    passRestoreEmail: { value: 'local@example.test' },
    passRestoreCode: { value: 'ABCDE-12345' }
  };
  const context = vm.createContext({
    $: function (id) { return fields[id] || error; },
    getSupportPassDeviceId: function () { return '123e4567-e89b-42d3-a456-426614174000'; },
    passApiRequest: async function (path, body) {
      calls.push({ path, body });
      return { token: 'signed-token' };
    },
    saveVerifiedPass: async function () { return true; },
    renderSupportPassForm: function () {},
    supportPassBody: { insertAdjacentHTML: function () {} }
  });
  const functionCode = getSource('async function restoreSupportPass(event)', 'async function claimReturnedPass(reference)');
  const restoreSupportPass = vm.runInContext(functionCode + '\nrestoreSupportPass;', context);
  return { calls, error, restoreSupportPass };
}

function createApiRequestHarness(status, responseBody) {
  const context = vm.createContext({
    Date,
    kvSet: async function () {},
    kvGet: function () { return 0; },
    passApiUrl: function (path) { return 'https://example.invalid/' + path; },
    fetch: async function () {
      return {
        ok: status >= 200 && status < 300,
        status: status,
        headers: { get: function () { return null; } },
        json: async function () { return responseBody; }
      };
    }
  });
  const functionCode = getSource('async function passApiRequest(path, body, method)', 'function passNowMilliseconds');
  return vm.runInContext(functionCode + '\npassApiRequest;', context);
}

test('checkout credentials stay paired and individually retryable', function () {
  const storage = createStorageHelpers();
  assert.equal(storage.savePassClaimSecret('purchase-one', 'secret-one'), true);
  assert.equal(storage.savePassClaimSecret('purchase-two', 'secret-two'), true);
  assert.equal(storage.savePassClaimSecret('purchase-one', 'different-secret'), false);

  assert.equal(storage.readPassClaimSecret('purchase-one'), 'secret-one');
  assert.equal(storage.readPassClaimSecret('purchase-two'), 'secret-two');
  const pendingReferences = Array.from(storage.readPendingPassClaimReferences());
  assert.equal(pendingReferences.length, 2);
  assert.ok(pendingReferences.includes('purchase-one'));
  assert.ok(pendingReferences.includes('purchase-two'));
});

test('claim checks only its purchase once and leaves pending credentials available', async function () {
  const harness = createClaimHarness({ pending: true });
  harness.storage.savePassClaimSecret('purchase-one', 'secret-one');
  harness.storage.savePassClaimSecret('purchase-two', 'secret-two');

  await harness.claimReturnedPass('purchase-one');

  assert.equal(harness.statusCalls.length, 1);
  assert.equal(harness.statusCalls[0].path, 'status');
  assert.deepEqual(Object.keys(harness.statusCalls[0].body).sort(), ['claim_secret', 'device_id', 'reference']);
  assert.equal(harness.statusCalls[0].body.reference, 'purchase-one');
  assert.equal(harness.statusCalls[0].body.claim_secret, 'secret-one');
  assert.equal(harness.statusCalls[0].body.device_id, '123e4567-e89b-42d3-a456-426614174000');
  assert.equal(harness.storage.readPassClaimSecret('purchase-one'), 'secret-one');
  assert.equal(harness.storage.readPassClaimSecret('purchase-two'), 'secret-two');
  assert.match(harness.error.textContent, /No new payment was started/);
});

test('claim service failures keep the same purchase available for retry', async function () {
  const harness = createClaimHarness(new Error('The Support Pass service is temporarily unavailable.'));
  harness.storage.savePassClaimSecret('purchase-one', 'secret-one');

  await harness.claimReturnedPass('purchase-one');

  assert.equal(harness.statusCalls.length, 1);
  assert.equal(harness.storage.readPassClaimSecret('purchase-one'), 'secret-one');
  assert.match(harness.error.textContent, /No new payment was started/);
  assert.match(harness.error.textContent, /contact deskall\.gh@gmail\.com/);
});

test('claim accepts a legacy 90-day purchase without an optional code', async function () {
  const harness = createClaimHarness({ token: 'signed-token', plan: '90d', expiresAt: '2027-01-01T00:00:00Z' });
  harness.storage.savePassClaimSecret('purchase-one', 'secret-one');

  await harness.claimReturnedPass('purchase-one');

  assert.equal(harness.statusCalls.length, 1);
  assert.equal(harness.savedCodes[0].token, 'signed-token');
  assert.equal(harness.savedCodes[0].code, null);
  assert.equal(harness.passCodeDisplays[0].code, null);
  assert.equal(harness.storage.readPassClaimSecret('purchase-one'), null);
  assert.deepEqual(JSON.parse(JSON.stringify(harness.trackedEvents)), [{ name: 'pass_activated', data: { plan: 'other' } }]);
});

test('claim preserves and displays a returned Pass Code', async function () {
  const harness = createClaimHarness({
    token: 'signed-token',
    code: 'ABCDE-12345',
    plan: '30d',
    expiresAt: '2027-01-01T00:00:00Z'
  });
  harness.storage.savePassClaimSecret('purchase-one', 'secret-one');

  await harness.claimReturnedPass('purchase-one');

  assert.equal(harness.savedCodes[0].code, 'ABCDE-12345');
  assert.equal(harness.passCodeDisplays[0].code, 'ABCDE-12345');
  assert.deepEqual(JSON.parse(JSON.stringify(harness.trackedEvents)), [{ name: 'pass_activated', data: { plan: '30d' } }]);
});

test('installation device ID is generated once and reused from persistent storage', function () {
  const localStorage = createLocalStorage();
  let generated = 0;
  const getDeviceId = createDeviceIdHelper(localStorage, function () {
    generated++;
    return '123e4567-e89b-42d3-a456-426614174000';
  });

  const first = getDeviceId();
  const second = getDeviceId();

  assert.equal(first, '123e4567-e89b-42d3-a456-426614174000');
  assert.equal(second, first);
  assert.equal(generated, 1);
  assert.equal(localStorage.getItem('supportPassDeviceId'), first);
});

test('a failed device ID persistence attempt retries the same ID', function () {
  const values = new Map();
  let saveAttempts = 0;
  let generated = 0;
  const localStorage = {
    getItem: function (key) { return values.has(key) ? values.get(key) : null; },
    setItem: function (key, value) {
      saveAttempts++;
      if (saveAttempts === 1) throw new Error('storage unavailable');
      values.set(key, String(value));
    }
  };
  const getDeviceId = createDeviceIdHelper(localStorage, function () {
    generated++;
    return '123e4567-e89b-42d3-a456-426614174000';
  });

  assert.throws(getDeviceId, /Could not save this installation/);
  assert.equal(getDeviceId(), '123e4567-e89b-42d3-a456-426614174000');
  assert.equal(generated, 1);
});

test('restore sends its email, code, and saved installation device ID', async function () {
  const harness = createRestoreHarness();
  await harness.restoreSupportPass({ preventDefault: function () {} });

  assert.equal(harness.calls.length, 1);
  assert.equal(harness.calls[0].path, 'restore');
  assert.deepEqual(Object.keys(harness.calls[0].body).sort(), ['code', 'device_id', 'email']);
  assert.equal(harness.calls[0].body.email, 'local@example.test');
  assert.equal(harness.calls[0].body.code, 'ABCDE-12345');
  assert.equal(harness.calls[0].body.device_id, '123e4567-e89b-42d3-a456-426614174000');
});

test('refresh sends only its saved token and installation device ID', async function () {
  const calls = [];
  const context = vm.createContext({
    KEY_SUPPORT_PASS_TOKEN: 'supportPassToken',
    navigator: { onLine: true },
    supportPassRuntime: { payload: { refresh_by: 1 }, refreshing: false },
    getSupportPassDeviceId: function () { return '123e4567-e89b-42d3-a456-426614174000'; },
    kvGet: function () { return 'signed-token'; },
    passNowMilliseconds: function () { return 100000; },
    passApiRequest: async function (path, body) {
      calls.push({ path, body });
      return { token: 'renewed-token' };
    },
    saveVerifiedPass: async function () { return true; }
  });
  const functionCode = getSource('async function refreshSupportPass(force)', 'async function initializeSupportPass()');
  const refreshSupportPass = vm.runInContext(functionCode + '\nrefreshSupportPass;', context);

  assert.equal(await refreshSupportPass(true), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, 'status');
  assert.deepEqual(Object.keys(calls[0].body).sort(), ['device_id', 'token']);
  assert.equal(calls[0].body.token, 'signed-token');
  assert.equal(calls[0].body.device_id, '123e4567-e89b-42d3-a456-426614174000');
});

test('a valid old token is refreshed and only the returned device-bound token activates the pass', async function () {
  const oldPayload = { exp: 200, refresh_by: 50, plan: '30d' };
  const newPayload = { exp: 200, refresh_by: 150, plan: '30d', device_id: '123e4567-e89b-42d3-a456-426614174000' };
  const values = new Map([['supportPassToken', 'old-token']]);
  const calls = [];
  const verifiedTokens = [];
  const runtime = { payload: null, verified: false, refreshRequired: false, refreshFailed: false, refreshError: '', active: false, refreshing: false };
  const context = vm.createContext({
    KEY_SUPPORT_PASS_TOKEN: 'supportPassToken',
    KEY_SUPPORT_PASS_CODE: 'supportPassCode',
    KEY_SUPPORT_PASS_CLOCK_LOCKED: 'supportPassClockLocked',
    KEY_LAST_SEEN_ONLINE: 'lastSeenOnline',
    supportPassRuntime: runtime,
    navigator: { onLine: true },
    getSupportPassDeviceId: function () { return '123e4567-e89b-42d3-a456-426614174000'; },
    kvGet: function (key, fallback) { return values.has(key) ? values.get(key) : fallback; },
    kvSet: async function (key, value) { values.set(key, value); return true; },
    verifyPassToken: async function (token) {
      verifiedTokens.push(token);
      return token === 'old-token' ? oldPayload : newPayload;
    },
    passNowMilliseconds: function () { return 100000; },
    clockMovedBackwards: function () {},
    setPassActive: function (active) { runtime.active = active; },
    firePassChange: function () {},
    applySettings: function () {},
    renderAll: function () {},
    $: function () { return { open: false }; },
    renderSupportPassForm: function () {},
    passApiRequest: async function (path, body) {
      calls.push({ path, body });
      return { token: 'new-token' };
    },
    window: { dispatchEvent: function () {} },
    CustomEvent: function () {}
  });
  const functions = [
    getSource('async function hasPass()', 'async function passInfo()'),
    getSource('async function saveVerifiedPass(token, code, onlineValidation)', 'async function refreshSupportPass(force)'),
    getSource('async function refreshSupportPass(force)', 'async function initializeSupportPass()')
  ].join('\n');
  const hasPass = vm.runInContext(functions + '\nhasPass;', context);

  assert.equal(await hasPass(), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, 'status');
  assert.deepEqual(Object.keys(calls[0].body).sort(), ['device_id', 'token']);
  assert.equal(calls[0].body.token, 'old-token');
  assert.equal(calls[0].body.device_id, '123e4567-e89b-42d3-a456-426614174000');
  assert.ok(verifiedTokens.includes('new-token'));
  assert.equal(values.get('supportPassToken'), 'new-token');
  assert.equal(runtime.payload.device_id, '123e4567-e89b-42d3-a456-426614174000');
  assert.equal(runtime.active, true);
});

test('a signed token for a different installation is not saved', async function () {
  const saved = [];
  const context = vm.createContext({
    KEY_SUPPORT_PASS_CODE: 'supportPassCode',
    KEY_SUPPORT_PASS_TOKEN: 'supportPassToken',
    getSupportPassDeviceId: function () { return '123e4567-e89b-42d3-a456-426614174000'; },
    verifyPassToken: async function () {
      return { device_id: '123e4567-e89b-42d3-a456-426614174001', exp: 200 };
    },
    passNowMilliseconds: function () { return 100000; },
    kvSet: async function (key, value) { saved.push({ key, value }); return true; }
  });
  const functionCode = getSource('async function saveVerifiedPass(token, code, onlineValidation)', 'async function refreshSupportPass(force)');
  const saveVerifiedPass = vm.runInContext(functionCode + '\nsaveVerifiedPass;', context);

  assert.equal(await saveVerifiedPass('other-device-token', null, true), false);
  assert.equal(saved.length, 0);
});

test('device limit errors explain the restriction without changing device identity', async function () {
  const passApiRequest = createApiRequestHarness(403, { error: 'device_limit' });
  await assert.rejects(passApiRequest('status', { reference: 'purchase-one' }), function (error) {
    assert.match(error.message, /already registered on three devices/);
    assert.match(error.message, /installation ID will not be changed/);
    assert.match(error.message, /no new checkout was started/);
    return true;
  });
});

test('restore internal errors are reported as service failures, not invalid codes', async function () {
  const passApiRequest = createApiRequestHarness(500, { error: 'internal_error' });

  await assert.rejects(passApiRequest('restore', { email: 'local@example.test', code: 'ABCDE-12345' }), function (error) {
    assert.match(error.message, /temporarily unavailable/);
    assert.match(error.message, /not been determined invalid/);
    return true;
  });
});

test('pass expiry display derives days, hours, and expired state from the current clock', function () {
  const now = Date.UTC(2026, 11, 5, 12);
  class FixedDate extends Date {
    static now() { return now; }
  }
  const context = vm.createContext({ Date: FixedDate, Number, Math });
  const functionCode = getSource('function formatPassExpiry(expiresAt)', 'function renderSupportPassExpiry()');
  const formatPassExpiry = vm.runInContext(functionCode + '\nformatPassExpiry;', context);

  assert.match(formatPassExpiry((now + 90 * 60 * 1000) / 1000), /2 hours left$/);
  assert.match(formatPassExpiry((now + 86400000) / 1000), /1 day left$/);
  assert.match(formatPassExpiry((now - 1000) / 1000), /^Expired on /);
});

test('pass expiry refreshes on pass changes, foregrounding, and local midnight', function () {
  const now = Date.UTC(2026, 11, 5, 12);
  const expiryElement = { textContent: 'stale' };
  const windowListeners = {};
  const documentListeners = {};
  const timers = [];
  class FixedDate extends Date {
    static now() { return now; }
  }
  const context = vm.createContext({
    Date: FixedDate,
    Number,
    Math,
    windowListeners,
    documentListeners,
    timers,
    expiryElement,
    supportPassExpiryTimer: null,
    supportPassRuntime: { payload: { exp: (now + 90 * 60 * 1000) / 1000 } },
    updatePptxPreviewUsage: function () {},
    document: {
      visibilityState: 'hidden',
      addEventListener: function (name, callback) { documentListeners[name] = callback; }
    },
    window: {
      addEventListener: function (name, callback) {
        if (!windowListeners[name]) windowListeners[name] = [];
        windowListeners[name].push(callback);
      },
      clearTimeout: function () {},
      setTimeout: function (callback, delay) {
        timers.push({ callback, delay });
        return timers.length;
      }
    },
    $: function (id) { return id === 'supportPassExpiry' ? expiryElement : null; }
  });
  const helpers = getSource('function formatPassExpiry(expiresAt)', 'function renderSupportPassForm(tab, error, featureName)');
  const listeners = getSource("window.addEventListener('passchange', renderSupportPassExpiry)", 'async function hasPass()');
  const harness = vm.runInContext([
    helpers,
    listeners,
    '({ windowListeners: windowListeners, documentListeners: documentListeners, timers: timers, expiryElement: expiryElement })'
  ].join('\n'), context);

  harness.windowListeners.passchange.forEach(function (listener) { listener(); });
  assert.match(expiryElement.textContent, /2 hours left$/);

  harness.documentListeners.visibilitychange();
  assert.equal(harness.timers.length, 0);
  context.document.visibilityState = 'visible';
  harness.documentListeners.visibilitychange();
  assert.equal(harness.timers.length, 1);
  assert.ok(harness.timers[0].delay > 0 && harness.timers[0].delay <= 86400000);

  harness.timers[0].callback();
  assert.equal(harness.timers.length, 2);
});

test('Support Pass benefits list only the shipped PowerPoint preview and badge features', function () {
  const featureCode = getSource('const PASS_FEATURES = [', 'const CUSTOM_THEMES =') + '\nPASS_FEATURES;';
  const features = JSON.parse(JSON.stringify(vm.runInNewContext(featureCode)));
  const featureNames = features.map(function (feature) { return feature.name; });
  const passForm = getSource('function renderSupportPassForm(tab, error, featureName)', 'function confirmRemoveSupportPass()');
  const themeAction = getSource("case 'custom-theme':", "case 'goto-widgets':");
  const applySettings = getSource('function applySettings()', 'function saveSetting(key, val)');

  assert.deepEqual(featureNames, ['Open unlimited PowerPoint files in the app', 'Supporter badge']);
  assert.ok(features.every(function (feature) { return feature.available; }));
  assert.match(passForm, /PASS_FEATURES\.map/);
  assert.match(passForm, /Coming soon/);
  assert.doesNotMatch(themeAction, /requirePass/);
  assert.doesNotMatch(applySettings, /supportPassRuntime\.active/);
});

test('Support Pass plans and checkout UI use the two current plans', function () {
  const planCode = getSource('const PASS_PLANS = [', 'const PASS_FEATURES =') + '\nPASS_PLANS;';
  const plans = JSON.parse(JSON.stringify(vm.runInNewContext(planCode)));
  const passForm = getSource('function renderSupportPassForm(tab, error, featureName)', 'function confirmRemoveSupportPass()');
  const selectPlan = getSource('function selectPassPlan(planId)', 'function updatePassCheckoutState()');
  const clickActions = getSource("case 'select-pass-plan':", "case 'retry-pass-claim':");

  assert.deepEqual(plans, [
    { id: '30d', label: '1 Month Pass', detail: '30 days', price: 'GHS 10' },
    { id: '60d', label: '2 Month Pass', detail: '60 days', price: 'GHS 15', note: 'Best value' }
  ]);
  assert.match(passForm, /PASS_PLANS\.map/);
  assert.match(passForm, /Finish a payment you started/);
  assert.match(passForm, /New time is added to the end of your current pass\./);
  assert.match(passForm, /Continue to payment/);
  assert.match(passForm, /You\\u2019ll pay on Paystack\\u2019s secure page, then return here to get your pass code\./);
  assert.doesNotMatch(passForm, /90d|Semester|pass-checkout/);
  assert.doesNotMatch(selectPlan, /passApiRequest|beginPassCheckout/);
  assert.match(clickActions, /case 'select-pass-plan': selectPassPlan\(el\.dataset\.plan\)/);
  assert.match(clickActions, /case 'pass-continue-checkout': beginPassCheckout\(\)/);
});

test('Continue to payment requires a valid email and selected plan', function () {
  const planCode = getSource('const PASS_PLANS = [', 'const PASS_FEATURES =');
  const updateCode = getSource('function updatePassCheckoutState()', 'function confirmRemoveSupportPass()');
  const email = { value: 'invalid' };
  const button = { disabled: false, textContent: '' };
  const summary = { hidden: false, textContent: '' };
  const elements = { passEmail: email, passContinueButton: button, supportPassSummary: summary };
  const context = vm.createContext({
    PASS_PLANS: vm.runInNewContext(planCode + '\nPASS_PLANS;'),
    supportPassRuntime: { selectedPlan: null, active: false, checkoutStarting: false },
    $: function (id) { return elements[id]; }
  });
  const updatePassCheckoutState = vm.runInContext(updateCode + '\nupdatePassCheckoutState;', context);

  updatePassCheckoutState();
  assert.equal(button.disabled, true);
  assert.equal(summary.hidden, true);

  email.value = 'student@example.test';
  updatePassCheckoutState();
  assert.equal(button.disabled, true);
  assert.equal(summary.hidden, true);

  context.supportPassRuntime.selectedPlan = '30d';
  updatePassCheckoutState();
  assert.equal(button.disabled, false);
  assert.equal(summary.hidden, false);
  assert.equal(summary.textContent, '1 Month Pass, GHS 10, for student@example.test');

  context.supportPassRuntime.checkoutStarting = true;
  updatePassCheckoutState();
  assert.equal(button.disabled, true);
  assert.equal(button.textContent, 'Opening payment page…');
});

test('Grades render a Support Pass lock for report downloads without an active pass', function () {
  const grades = getSource('function renderGrades(courseId)', 'function updateGradeReportButton()');

  assert.match(grades, /const reportLocked = !supportPassRuntime\.active/);
  assert.match(grades, /data-action="download-grade-report"/);
  assert.match(grades, /passLockMarker\(\)/);
  assert.match(source, /window\.requirePass\('PDF grade report'\)/);
});
