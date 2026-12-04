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

function createClaimHarness(apiResponse) {
  const storage = createStorageHelpers();
  const statusCalls = [];
  const passCodeDisplays = [];
  const savedCodes = [];
  const error = { textContent: '' };
  const context = vm.createContext({
    supportPassRuntime: { claiming: false, active: true },
    isValidPassReference: function (reference) {
      return typeof reference === 'string' && /^[A-Za-z0-9._~+/=-]+$/.test(reference);
    },
    readPassClaimSecret: storage.readPassClaimSecret,
    deletePassClaimSecret: storage.deletePassClaimSecret,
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
  return { storage, statusCalls, passCodeDisplays, savedCodes, error, claimReturnedPass };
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
  assert.equal(harness.statusCalls[0].body.reference, 'purchase-one');
  assert.equal(harness.statusCalls[0].body.claim_secret, 'secret-one');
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

test('claim accepts a successful response without an optional code', async function () {
  const harness = createClaimHarness({ token: 'signed-token', plan: '30d', expiresAt: '2027-01-01T00:00:00Z' });
  harness.storage.savePassClaimSecret('purchase-one', 'secret-one');

  await harness.claimReturnedPass('purchase-one');

  assert.equal(harness.statusCalls.length, 1);
  assert.equal(harness.savedCodes[0].token, 'signed-token');
  assert.equal(harness.savedCodes[0].code, null);
  assert.equal(harness.passCodeDisplays[0].code, null);
  assert.equal(harness.storage.readPassClaimSecret('purchase-one'), null);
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
});

test('restore internal errors are reported as service failures, not invalid codes', async function () {
  const context = vm.createContext({
    Date,
    kvSet: async function () {},
    kvGet: function () { return 0; },
    passApiUrl: function (path) { return 'https://example.invalid/' + path; },
    fetch: async function () {
      return {
        ok: false,
        status: 500,
        headers: { get: function () { return null; } },
        json: async function () { return { error: 'internal_error' }; }
      };
    }
  });
  const functionCode = getSource('async function passApiRequest(path, body, method)', 'function passNowMilliseconds');
  const passApiRequest = vm.runInContext(functionCode + '\npassApiRequest;', context);

  await assert.rejects(passApiRequest('restore', { email: 'local@example.test', code: 'ABCDE-12345' }), function (error) {
    assert.match(error.message, /temporarily unavailable/);
    assert.match(error.message, /not been determined invalid/);
    return true;
  });
});
