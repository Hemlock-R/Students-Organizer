const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function getSource(start, end) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex);
  assert.notEqual(startIndex, -1, 'source start marker exists');
  assert.notEqual(endIndex, -1, 'source end marker exists');
  return source.slice(startIndex, endIndex);
}

test('track is a no-op without Umami and catches a failed single attempt', function () {
  const calls = [];
  const warnings = [];
  const context = vm.createContext({
    window: {},
    console: { warn: function () { warnings.push(Array.from(arguments)); } }
  });
  const track = vm.runInContext(getSource('function track(name, data)', 'function trackFirstItemAdded') + '\ntrack;', context);

  assert.doesNotThrow(function () { track('class_saved'); });
  context.window.umami = {
    track: function () {
      calls.push(Array.from(arguments));
      throw new Error('test failure');
    }
  };
  assert.doesNotThrow(function () { track('file_added', { type: 'pdf' }); });
  assert.equal(calls.length, 1);
  assert.equal(warnings.length, 1);
});

test('first_item_added is persisted and emitted once per device', function () {
  const values = new Map();
  const events = [];
  const context = vm.createContext({
    KEY_ANALYTICS_FIRST_ITEM_ADDED: 'studydesk.analytics.firstItemAdded',
    window: {
      localStorage: {
        getItem: function (key) { return values.has(key) ? values.get(key) : null; },
        setItem: function (key, value) { values.set(key, value); }
      },
      umami: { track: function (name, data) { events.push([name, data]); } }
    },
    console: { warn: function () {} }
  });
  const helpers = getSource('function track(name, data)', 'function analyticsFileType');
  const functions = vm.runInContext(helpers + '\n({ trackFirstItemAdded: trackFirstItemAdded })', context);

  functions.trackFirstItemAdded();
  functions.trackFirstItemAdded();
  assert.equal(values.get('studydesk.analytics.firstItemAdded'), '1');
  assert.equal(events.length, 1);
  assert.equal(events[0][0], 'first_item_added');
});

test('file analytics types are limited to the approved categories', function () {
  const context = vm.createContext({});
  const classify = vm.runInContext(
    getSource('function analyticsFileType(file)', 'function analyticsPassPlan') + '\nanalyticsFileType;',
    context
  );
  assert.equal(classify({ name: 'private-notes.PDF', type: '' }), 'pdf');
  assert.equal(classify({ name: 'slides.pptx', type: '' }), 'pptx');
  assert.equal(classify({ name: 'photo', type: 'image/jpeg' }), 'image');
  assert.equal(classify({ name: 'private.docx', type: '' }), 'other');
});

test('success events, production domain, and privacy copy are configured', function () {
  const eventNames = Array.from(new Set(Array.from(source.matchAll(/track\('([^']+)'/g), function (match) { return match[1]; }))).sort();
  assert.deepEqual(eventNames, [
    'app_installed',
    'backup_exported',
    'checkout_started',
    'class_saved',
    'deadline_saved',
    'deadline_shared',
    'file_added',
    'file_opened',
    'first_item_added',
    'pass_activated',
    'pass_screen_opened'
  ]);
  assert.equal((source.match(/window\.umami\?\.track/g) || []).length, 1);
  assert.match(html, /data-domains="study-desk-offline\.onrender\.com"/);
  assert.match(source, /We count anonymous actions, such as adding a deadline, never what you write\./);
  assert.match(source, /track\('file_added', \{ type: analyticsFileType\(r\) \}\)/);
  assert.match(source, /track\('checkout_started', \{ plan: analyticsPassPlan\(plan\.id\) \}\)/);
  assert.match(source, /track\('pass_activated', \{ plan: analyticsPassPlan\(supportPassRuntime\.payload\.plan\) \}\)/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'), /CACHE_NAME = 'studydesk-v47'/);
});
