const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const start = source.indexOf('function downloadOnlyKind');
const end = source.indexOf('function noPreviewNote', start);
assert.notEqual(start, -1, 'PPTX type helpers exist');
assert.notEqual(end, -1, 'PPTX type helpers have an end marker');
const helpers = vm.runInNewContext(source.slice(start, end) + '\n({ downloadOnlyKind, isPptxFile })');

test('PPTX files are recognized case-insensitively and no longer marked download-only', function () {
  assert.equal(helpers.isPptxFile('Lecture-Slides.PPTX'), true);
  assert.equal(helpers.downloadOnlyKind('Lecture-Slides.PPTX'), '');
  assert.equal(helpers.isPptxFile('Lecture-Slides.ppt'), false);
});

test('other office file formats remain download-only', function () {
  assert.equal(helpers.downloadOnlyKind('Legacy-Slides.ppt'), 'PowerPoint');
  assert.equal(helpers.downloadOnlyKind('Notes.docx'), 'Word');
  assert.equal(helpers.downloadOnlyKind('Grades.xlsx'), 'Excel');
});
