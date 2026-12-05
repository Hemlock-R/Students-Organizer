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

function createRegistrar(openedIds) {
  const state = { settings: { pptxPreviewedFileIds: openedIds || [] } };
  let saves = 0;
  const context = vm.createContext({
    state,
    FREE_PPTX_PREVIEWS: 10,
    saveState: function () { saves++; }
  });
  const code = getSource('function registerPptxPreview(fileId, passActive)', 'function fileObjectUrl');
  const register = vm.runInContext(code + '\nregisterPptxPreview;', context);
  return { register, state, get saves() { return saves; } };
}

test('free users can open ten distinct PowerPoint files and existing files remain openable', function () {
  const registrar = createRegistrar([]);
  for (let index = 0; index < 10; index++) {
    assert.equal(registrar.register('pptx-' + index, false), true);
  }
  assert.equal(registrar.state.settings.pptxPreviewedFileIds.length, 10);
  assert.equal(registrar.register('pptx-10', false), false);
  assert.equal(registrar.state.settings.pptxPreviewedFileIds.length, 10);
  assert.equal(registrar.register('pptx-0', false), true);
  assert.equal(registrar.saves, 10);
});

test('pass holders can add previews beyond the free limit', function () {
  const openedIds = Array.from({ length: 10 }, function (_, index) { return 'pptx-' + index; });
  const registrar = createRegistrar(openedIds);
  assert.equal(registrar.register('pptx-10', true), true);
  assert.equal(registrar.state.settings.pptxPreviewedFileIds.length, 11);
  assert.equal(registrar.saves, 1);
});

test('PowerPoint viewer shows usage only to non-pass users', function () {
  const usage = { hidden: true, textContent: '' };
  const context = vm.createContext({
    FREE_PPTX_PREVIEWS: 10,
    activeViewerPptxFileId: 'pptx-1',
    state: {
      files: [{ id: 'pptx-1', name: 'Slides.pptx' }],
      settings: { pptxPreviewedFileIds: ['pptx-1', 'pptx-2', 'pptx-3'] }
    },
    supportPassRuntime: { active: false },
    $: function () { return usage; },
    isPptxFile: function (name) { return /\.pptx$/i.test(name); }
  });
  const update = vm.runInContext(
    getSource('function updatePptxPreviewUsage()', 'function downloadPptxFromLimit') + '\nupdatePptxPreviewUsage;',
    context
  );
  update();
  assert.equal(usage.hidden, false);
  assert.equal(usage.textContent, 'Free previews: 3 of 10 used');

  context.supportPassRuntime.active = true;
  update();
  assert.equal(usage.hidden, true);
});

test('limit prompt offers the required copy, download, and pass actions', function () {
  assert.match(html, /You've used your free PowerPoint previews\. Download this file to open it in PowerPoint, or get the Support Pass to open unlimited PowerPoint files here\./);
  assert.match(html, /data-action="pptx-limit-download">Download/);
  assert.match(html, /data-action="pptx-limit-get-pass">Get Pass/);
  assert.match(getSource('async function getPptxPreviewPass()', 'async function openFileViewer'), /window\.requirePass\('PowerPoint viewer'\)/);
});

test('re-import behavior is explicitly documented in code', function () {
  assert.match(source, /Re-importing a file creates a new ID and may reset its count; this is accepted\./);
  assert.match(source, /const FREE_PPTX_PREVIEWS = 10/);
});
