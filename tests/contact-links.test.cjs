const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const start = source.indexOf('function contactLinksHTML');
const end = source.indexOf('function feedbackHTML', start);
assert.notEqual(start, -1, 'contact links helper exists');
assert.notEqual(end, -1, 'contact links helper has an end marker');

function renderContactLinks(phone, email) {
  const context = vm.createContext({
    APP_INFO: { CONTACT_PHONE: phone, CONTACT_EMAIL: email },
    esc: function (value) {
      return String(value).replace(/[&<>"']/g, function (char) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
      });
    }
  });
  return vm.runInContext(source.slice(start, end) + '\ncontactLinksHTML();', context);
}

test('contact details include call, WhatsApp, and email links', function () {
  const html = renderContactLinks('+233 54 110 8316', 'deskall.gh@gmail.com');
  assert.match(html, /href="tel:\+233541108316"/);
  assert.match(html, /href="https:\/\/wa\.me\/233541108316"/);
  assert.match(html, /href="mailto:deskall\.gh@gmail\.com"/);
  assert.match(html, /rel="noopener noreferrer"/);
});

test('empty phone details do not produce call or WhatsApp links', function () {
  const html = renderContactLinks('', 'deskall.gh@gmail.com');
  assert.doesNotMatch(html, /tel:|wa\.me/);
  assert.match(html, /mailto:deskall\.gh@gmail\.com/);
});
