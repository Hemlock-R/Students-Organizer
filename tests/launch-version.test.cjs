const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');

function getSource(start, end) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex);
  assert.notEqual(startIndex, -1, 'source start marker exists');
  assert.notEqual(endIndex, -1, 'source end marker exists');
  return source.slice(startIndex, endIndex);
}

const defaultSettings = {
  theme: 'system',
  customTheme: '',
  name: '',
  askedName: false,
  widgets: [],
  pptxPreviewedFileIds: [],
  extraTasks: ['Default weekly task'],
  gradingScale: [{ letter: 'A', minimum: 90, points: 4 }]
};

function createBackupState(state) {
  const context = vm.createContext({
    state,
    LAUNCH: {
      grades: false,
      weeklyCheckin: false,
      accentThemes: false
    },
    DEFAULT_SETTINGS: defaultSettings,
    JSON
  });
  const code = getSource('function backupStateForExport(files)', 'async function exportBackup()');
  const prepare = vm.runInContext(code + '\nbackupStateForExport;', context);
  return prepare([]);
}

test('launch config hides the requested features and preserves core widgets', function () {
  const launch = vm.runInNewContext(getSource('const LAUNCH =', 'const CUSTOM_THEMES =') + '\nLAUNCH;');
  assert.deepEqual(JSON.parse(JSON.stringify(launch)), {
    grades: false,
    weeklyCheckin: false,
    focusTimer: false,
    dueToday: false,
    clockWidget: false,
    accentThemes: false,
    promoBanners: false
  });

  const context = vm.createContext({ LAUNCH: launch });
  const widgetAvailableAtLaunch = vm.runInContext(
    getSource('function widgetAvailableAtLaunch(widget)', 'const timer =') + '\nwidgetAvailableAtLaunch;',
    context
  );
  assert.equal(widgetAvailableAtLaunch({ id: 'clock' }), false);
  assert.equal(widgetAvailableAtLaunch({ id: 'today' }), false);
  assert.equal(widgetAvailableAtLaunch({ id: 'focus' }), false);
  assert.equal(widgetAvailableAtLaunch({ id: 'countdown' }), true);
  assert.equal(widgetAvailableAtLaunch({ id: 'week' }), true);
  assert.equal(widgetAvailableAtLaunch({ id: 'note' }), true);
});

test('the This week widget keeps deadline counts without weekly check-in UI', function () {
  const context = vm.createContext({
    LAUNCH: { weeklyCheckin: false },
    state: { deadlines: [] },
    todayStr: function () { return new Date().toISOString().slice(0, 10); },
    toDateStr: function (date) { return date.toISOString().slice(0, 10); },
    Date
  });
  const widgetWeek = vm.runInContext(
    getSource('function widgetWeek()', '/* Seconds left on the focus timer. */') + '\nwidgetWeek;',
    context
  );
  const html = widgetWeek();
  assert.match(html, /This week/);
  assert.match(html, /deadlines in the next 7 days/);
  assert.doesNotMatch(html, /Weekly check-in|progress/);
});

test('a fresh dashboard offers Add a class and Add a deadline together', function () {
  const hero = { innerHTML: '' };
  const context = vm.createContext({
    state: { deadlines: [], timetable: [] },
    sortedDeadlines: function () { return []; },
    nextUpcomingDeadline: function () { return null; },
    $: function () { return hero; },
    Date
  });
  const renderHero = vm.runInContext(
    getSource('function renderHero()', '/* Alerts pop-up */') + '\nrenderHero;',
    context
  );
  renderHero();
  assert.match(hero.innerHTML, /data-action="add-class"[^>]*>Add a class/);
  assert.match(hero.innerHTML, /data-action="add-deadline"[^>]*>Add a deadline/);
  assert.equal((hero.innerHTML.match(/<button\b/g) || []).length, 2);
});

test('the next deadline skips overdue and completed deadlines', function () {
  const deadlines = [
    { id: 'overdue', done: false },
    { id: 'completed', done: true },
    { id: 'upcoming', done: false }
  ];
  const context = vm.createContext({
    sortedDeadlines: function () { return deadlines; },
    dueInfo: function (deadline) { return { overdue: deadline.id === 'overdue' }; }
  });
  const nextUpcomingDeadline = vm.runInContext(
    getSource('function nextUpcomingDeadline()', '/* Counts files added') + '\nnextUpcomingDeadline;',
    context
  );

  assert.equal(nextUpcomingDeadline().id, 'upcoming');
});

test('the hero says there is no upcoming deadline when only overdue work remains', function () {
  const hero = { innerHTML: '' };
  const context = vm.createContext({
    state: { deadlines: [{ id: 'late', done: false }], timetable: [] },
    sortedDeadlines: function () { return [{ id: 'late', done: false }]; },
    nextUpcomingDeadline: function () { return null; },
    dueInfo: function () { return { overdue: true }; },
    $: function () { return hero; },
    Date
  });
  const renderHero = vm.runInContext(
    getSource('function renderHero()', '/* Alerts pop-up */') + '\nrenderHero;',
    context
  );

  renderHero();
  assert.match(hero.innerHTML, /No upcoming deadlines/);
  assert.match(hero.innerHTML, /Overdue deadlines are listed below/);
  assert.doesNotMatch(hero.innerHTML, /Overdue by/);
});

test('the next-deadline widget has a readable empty state', function () {
  const context = vm.createContext({ nextUpcomingDeadline: function () { return null; } });
  const widgetCountdown = vm.runInContext(
    getSource('function widgetCountdown()', '/* Widget: what is due today (and anything overdue). */') + '\nwidgetCountdown;',
    context
  );
  const html = widgetCountdown();

  assert.match(html, /No upcoming deadlines/);
  assert.match(html, /w-empty-deadline/);
});

test('deadline copy uses singular hours and plural days', function () {
  const now = Date.parse('2026-12-06T10:15:00');
  class FixedDate extends Date {
    constructor() {
      if (arguments.length) super(...arguments);
      else super(now);
    }
    static now() { return now; }
  }
  const context = vm.createContext({
    Date: FixedDate,
    APP_SETTINGS: { URGENT_DAYS: 2, SOON_DAYS: 7 },
    dayDiff: function () { return 0; },
    todayStr: function () { return '2026-12-06'; },
    formatTime: function () { return '10:00 AM'; },
    dueDateTime: function (deadline) { return new Date(deadline.at); }
  });
  const dueInfo = vm.runInContext(
    getSource('function dueInfo(d)', 'function nextUpcomingDeadline()') + '\ndueInfo;',
    context
  );

  assert.equal(dueInfo({ date: '2026-12-06', time: '09:00', at: now - 60 * 60 * 1000 }).label, 'Overdue by 1 hour');
  assert.equal(dueInfo({ date: '2026-12-06', time: '12:15', at: now + 2 * 60 * 60 * 1000 }).label, 'Due in 2 hours');
  assert.equal(dueInfo({ date: '2026-12-06', time: '10:15', at: now - 2 * 86400000 }).label, 'Overdue by 2 days');
});

test('the banner is hidden when it repeats the next deadline card', function () {
  const banner = { innerHTML: 'shown' };
  let promptCheck = 0;
  const context = vm.createContext({
    ui: { view: 'dashboard', dismissed: new Set() },
    nextUpcomingDeadline: function () { return { id: 'same-deadline' }; },
    buildAlerts: function () {
      return [{ id: 'dl:same-deadline:danger', level: 'danger', deadlineId: 'same-deadline' }];
    },
    $: function () { return banner; },
    maybeShowQueuedPrompt: function () { promptCheck++; }
  });
  const renderBanner = vm.runInContext(
    getSource('function renderBanner()', '/* Redraws everything that is currently visible. */') + '\nrenderBanner;',
    context
  );

  renderBanner();
  assert.equal(banner.innerHTML, '');
  assert.equal(promptCheck, 1);
});

test('the alert banner pluralizes remaining deadline attention', function () {
  const renderBannerCode = getSource('function renderBanner()', '/* Redraws everything that is currently visible. */');
  function bannerFor(deadlineCount) {
    const banner = { innerHTML: '' };
    const alerts = Array.from({ length: deadlineCount }, function (_, index) {
      return {
        id: 'deadline-' + index,
        level: 'danger',
        title: 'Deadline ' + index,
        course: 'General',
        message: 'Due soon',
        deadlineId: 'id-' + index
      };
    });
    const context = vm.createContext({
      ui: { view: 'calendar', dismissed: new Set() },
      nextUpcomingDeadline: function () { return null; },
      buildAlerts: function () { return alerts; },
      $: function () { return banner; },
      esc: function (value) { return String(value); },
      icon: function () { return ''; },
      countdownHTML: function () {},
      maybeShowQueuedPrompt: function () {}
    });
    vm.runInContext(renderBannerCode + '\nrenderBanner();', context);
    return banner.innerHTML;
  }

  assert.match(bannerFor(2), /1 more deadline needs attention/);
  assert.match(bannerFor(3), /2 more deadlines need attention/);
});

test('the calendar header includes local time and date', function () {
  const elements = {};
  const context = vm.createContext({
    state: { settings: { name: '' } },
    ui: { view: 'calendar' },
    $: function (id) {
      if (!elements[id]) elements[id] = { textContent: '' };
      return elements[id];
    },
    Date
  });
  const renderHeader = vm.runInContext(
    getSource('function renderHeader()', '/* Fills in the sidebar buttons') + '\nrenderHeader;',
    context
  );
  renderHeader();
  assert.equal(elements.pageTitle.textContent, 'Study calendar');
  assert.match(elements.pageSub.textContent, / · .+:\d{2}/);
});

test('empty hidden-feature values are omitted from backups without dropping saved values', function () {
  const emptyState = {
    folders: [{ id: 'course', name: 'General', credits: '', gradeParts: [] }],
    files: [],
    deadlines: [],
    timetable: [],
    checklist: {},
    settings: Object.assign({}, defaultSettings)
  };
  const emptyBackup = createBackupState(emptyState);
  assert.equal(Object.prototype.hasOwnProperty.call(emptyBackup, 'checklist'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(emptyBackup.settings, 'gradingScale'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(emptyBackup.settings, 'extraTasks'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(emptyBackup.settings, 'customTheme'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(emptyBackup.settings, 'widgets'), false);
  assert.deepEqual(Array.from(emptyBackup.settings.pptxPreviewedFileIds), []);
  assert.equal(Object.prototype.hasOwnProperty.call(emptyBackup.folders[0], 'credits'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(emptyBackup.folders[0], 'gradeParts'), false);

  const savedState = {
    folders: [{
      id: 'course',
      name: 'General',
      credits: 3,
      gradeParts: [{ id: 'exam', name: 'Exam', weight: 100, score: 80, max: 100 }]
    }],
    files: [],
    deadlines: [],
    timetable: [],
    checklist: { 'extra:0': true },
    settings: {
      gradingScale: [{ letter: 'B', minimum: 75, points: 3 }],
      extraTasks: ['Custom task'],
      customTheme: 'ocean',
      widgets: ['focus', 'clock', 'today'],
      pptxPreviewedFileIds: ['opened-pptx-id']
    }
  };
  const savedBackup = createBackupState(savedState);
  assert.equal(savedBackup.folders[0].credits, 3);
  assert.equal(savedBackup.folders[0].gradeParts[0].name, 'Exam');
  assert.equal(savedBackup.checklist['extra:0'], true);
  assert.equal(savedBackup.settings.gradingScale[0].letter, 'B');
  assert.deepEqual(Array.from(savedBackup.settings.extraTasks), ['Custom task']);
  assert.equal(savedBackup.settings.customTheme, 'ocean');
  assert.deepEqual(Array.from(savedBackup.settings.widgets), ['focus', 'clock', 'today']);
  assert.deepEqual(Array.from(savedBackup.settings.pptxPreviewedFileIds), ['opened-pptx-id']);
  assert.equal(savedState.folders[0].gradeParts.length, 1);
});

test('older backups without launch-only fields still validate and normalize with defaults', function () {
  const oldBackup = {
    folders: [{ id: 'course', name: 'General' }],
    files: [],
    deadlines: [],
    timetable: []
  };
  const shapeCheck = vm.runInNewContext(
    getSource('function isBackupDataShape(data)', 'function sanitizeBackupData(data)') + '\nisBackupDataShape;'
  );
  assert.equal(shapeCheck(oldBackup), true);

  const context = vm.createContext({
    APP_SETTINGS: { FOLDER_COLORS: ['#2f6fed'] },
    DEFAULT_SETTINGS: defaultSettings,
    CUSTOM_THEMES: [],
    WIDGET_CATALOG: [{ id: 'countdown' }],
    emptyState: function () {
      return {
        folders: [],
        files: [],
        deadlines: [],
        timetable: [],
        checklist: {},
        settings: Object.assign({}, defaultSettings)
      };
    }
  });
  const normalizeState = vm.runInContext(
    getSource('function normalizeState(data)', '/* E. Deadline logic */') + '\nnormalizeState;',
    context
  );
  const restored = normalizeState(oldBackup);
  assert.deepEqual(Array.from(restored.checklist && Object.keys(restored.checklist)), []);
  assert.equal(restored.folders[0].gradeParts.length, 0);
  assert.equal(restored.folders[0].credits, '');
  assert.equal(restored.settings.extraTasks[0], 'Default weekly task');
  assert.deepEqual(Array.from(restored.settings.pptxPreviewedFileIds), []);

  const restoredWithPreviewHistory = normalizeState(Object.assign({}, oldBackup, {
    settings: { pptxPreviewedFileIds: ['opened-id', 'opened-id', '', 'another-id'] }
  }));
  assert.deepEqual(Array.from(restoredWithPreviewHistory.settings.pptxPreviewedFileIds), ['opened-id', 'another-id']);
});

test('privacy copy covers provider-handled purchases and pass restoration', function () {
  const privacy = getSource('function privacyHTML()', '/* Saves your data to a .json backup file');
  assert.match(privacy, /purchases are handled by the payment provider/i);
  assert.match(privacy, /email address and the pass details needed to restore/i);
});

test('launch prompts wait for alerts and dialogs, then present ask-name before install help', function () {
  let hasDialog = false;
  let hasUrgentBanner = false;
  const shown = [];
  const context = vm.createContext({
    document: {
      querySelector: function () { return hasDialog ? {} : null; }
    },
    $: function () { return { firstElementChild: hasUrgentBanner ? {} : null }; },
    state: { settings: { name: '', askedName: false } },
    installHelpPending: true,
    maybeShowWelcome: function () { shown.push('ask-name'); },
    showInstallPopup: function () { shown.push('install-help'); }
  });
  const maybeShowQueuedPrompt = vm.runInContext(
    getSource('function maybeShowQueuedPrompt()', '/* Runs the browser') + '\nmaybeShowQueuedPrompt;',
    context
  );

  hasUrgentBanner = true;
  maybeShowQueuedPrompt();
  hasUrgentBanner = false;
  hasDialog = true;
  maybeShowQueuedPrompt();
  assert.deepEqual(shown, []);

  hasDialog = false;
  maybeShowQueuedPrompt();
  assert.deepEqual(shown, ['ask-name']);

  context.state.settings.askedName = true;
  maybeShowQueuedPrompt();
  assert.deepEqual(shown, ['ask-name', 'install-help']);
});
