/* StudyDesk copyright 2026 RANSFORD VINDINOBA. all rights reserved */

/* A. App settings */
    const APP_SETTINGS = {
      // Urgent deadline threshold, in days.
      URGENT_DAYS: 2,
      // Upcoming deadline threshold, in days.
      SOON_DAYS: 7,
      // false = calendar weeks start on Sunday, true = on Monday.
      WEEK_STARTS_ON_MONDAY: false,
      // Time pre-filled in the deadline form (24-hour format, HH:MM).
      DEFAULT_DUE_TIME: '23:59',
      // Maximum upload size in bytes.
      MAX_FILE_BYTES: 200 * 1024 * 1024,
      // Maximum file size included in backups.
      MAX_BACKUP_FILE_BYTES: 2 * 1024 * 1024,
      MAX_BACKUP_IMPORT_BYTES: 50 * 1024 * 1024,
      MAX_BACKUP_STRING_LENGTH: 4096,
      MAX_BACKUP_FILE_DATA_URL_LENGTH: 2800000,
      // Extra weekly checklist items.
      EXTRA_WEEKLY_TASKS: [
        'Check each syllabus for new deadlines',
        'Review next week\u2019s calendar',
        'Back up important files'
      ],
      // The kinds of deadline you can pick in the form.
      DEADLINE_TYPES: ['Assignment', 'Quiz', 'Exam', 'Project', 'Other'],
      // Maximum folder depth.
      MAX_FOLDER_DEPTH: 4,
      // Folder and calendar colors.
      FOLDER_COLORS: ['#2f6fed', '#0ea5a4', '#8b5cf6', '#e0731f', '#d6336c', '#4d9a2f'],
      // Days before showing another backup reminder.
      BACKUP_REMIND_DAYS: 14,
      // A class alert turns RED (urgent) this many minutes before the class begins.
      CLASS_ALERT_MINUTES: 60,
      // Hours before class to start alerts.
      CLASS_ALERT_HOURS: 24
    };

    /* A2. App info */
    const APP_INFO = {
      NAME: 'StudyDesk',
      VERSION: '1.5.0',

      /* Set a Tally form URL to enable Settings > Feedback. */
      TALLY_FORM_URL: 'https://tally.so/r/NqXDdl',   // <-- PASTE YOUR TALLY LINK HERE

      /* Optional contact shown on the Feedback and Privacy tabs. */
      CONTACT_EMAIL: 'deskall.gh@gmail.com',
      CONTACT_PHONE: '+233 54 110 8316',

      /* Update when the Privacy policy changes. */
      PRIVACY_UPDATED: 'December 5, 2026',

    };

    const PASS_API_BASE = 'https://deskall-api.deskall-gh.workers.dev';
    const SUPPORT_PASS_PUBLIC_JWK = Object.freeze({
      kty: 'EC',
      crv: 'P-256',
      x: 'GqwGITlRCpOultyHTFr5lyj0Z6Ei0xDrS1V8McqxrCE',
      y: 'uErJe3fHoa68xL5R00o5mPhC5LvhHRKAyhYP3pOAbvE',
      ext: true
    });
    const FREE_PPTX_PREVIEWS = 10;
    const PASS_PLANS = [
      { id: '30d', label: '1 Month Pass', detail: '30 days', price: 'GHS 10' },
      { id: '60d', label: '2 Month Pass', detail: '60 days', price: 'GHS 15', note: 'Best value' }
    ];
    const PASS_FEATURES = [
      { name: 'Open unlimited PowerPoint files in the app', available: true },
      { name: 'Supporter badge', available: true }
    ];

    const LAUNCH = Object.freeze({
      grades: false,
      weeklyCheckin: false,
      focusTimer: false,
      dueToday: false,
      clockWidget: false,
      accentThemes: false,
      promoBanners: false
    });

    const CUSTOM_THEMES = [
      { id: 'ocean', name: 'Ocean' },
      { id: 'forest', name: 'Forest' },
      { id: 'sunset', name: 'Sunset' },
      { id: 'violet', name: 'Violet' },
      { id: 'rose', name: 'Rose' },
      { id: 'graphite', name: 'Graphite' }
    ];

    /* Default values for Settings. */
    const DEFAULT_SETTINGS = {
      name: '',                                          // the student's name, used in the greeting
      askedName: false,                                  // true once the welcome question has been answered or skipped
      theme: 'system',                                   // 'system' | 'light' | 'dark'
      customTheme: '',
      urgentDays: APP_SETTINGS.URGENT_DAYS,
      soonDays: APP_SETTINGS.SOON_DAYS,
      weekStartsMonday: APP_SETTINGS.WEEK_STARTS_ON_MONDAY,
      defaultTime: APP_SETTINGS.DEFAULT_DUE_TIME,
      extraTasks: APP_SETTINGS.EXTRA_WEEKLY_TASKS.slice(),
      pptxPreviewedFileIds: [],
      gradingScale: [
        { letter: 'A+', minimum: 80, points: 4 },
        { letter: 'A-', minimum: 75, points: 3.5 },
        { letter: 'B+', minimum: 70, points: 3 },
        { letter: 'B-', minimum: 65, points: 2.5 },
        { letter: 'C+', minimum: 60, points: 2 },
        { letter: 'C-', minimum: 55, points: 1.5 },
        { letter: 'D+', minimum: 50, points: 1 },
        { letter: 'F', minimum: 0, points: 0 }
      ],
      widgets: []                                        // ids of the dashboard widgets switched on in Settings
    };



    /* B. App state */
    let state = emptyState();          // folders, files, deadlines, checklist ticks
    const runtimeFiles = {};           // only used if IndexedDB is blocked: files kept in memory for this visit
    const blobUrls = {};               // temporary preview links for the file viewer (fileId -> url)
    let activePptxViewer = null;
    let pptxRenderRequest = 0;
    let activeViewerPptxFileId = null;
    let pptxLimitFileId = null;
    let db = null;                     // the open IndexedDB database (null if the browser blocks it)
    const kvCache = {};                // a copy of every small saved value so the app can read it instantly
    let storageWorks = true;           // flips to false if IndexedDB can't be used
    let storageWarned = false;         // so the "couldn't save" message only shows once
    let toastTimer = null;             // timer that hides the toast message
    let confirmCallback = null;        // what to do when "Delete" is pressed in confirm pop-up

    /* Things that only matter while the page is open (not saved) */
    const ui = {
      view: 'dashboard',
      folderId: null,                                   // folder open on the Files page
      cal: { y: new Date().getFullYear(), m: new Date().getMonth() },  // month shown in calendar
      dismissed: new Set(),                             // banners the user closed
      editingId: null,                                  // deadline being edited (or null)
      viewingId: null,                                  // deadline shown in the read-only pop-up
      settingsTab: 'settings',                          // 'settings' | 'feedback' | 'privacy'
      expanded: new Set(),                              // main folders / subfolders currently opened in the tree
      ttDay: new Date().getDay(),                       // weekday shown on the phone timetable (0 = Sunday)
      editingClassId: null,                             // class being edited in the timetable pop-up (or null)
      more: new Set()                                   // lists where "View more" was pressed
    };

    /* Creates a blank data object. */
    function emptyState() {
      return { v: 1, folders: [], files: [], deadlines: [], timetable: [], checklist: {}, settings: Object.assign({}, DEFAULT_SETTINGS) };
    }


    /* C. Helpers */

    /* Shortcut for document.getElementById. */
    function $(id) { return document.getElementById(id); }

    /* Makes a short random ID for new folders, files and deadlines. */
    function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

    function track(name, data) {
      try {
        window.umami?.track(name, data);
      } catch (error) {
        console.warn('StudyDesk analytics event failed.', error);
      }
    }

    function trackFirstItemAdded() {
      try {
        if (window.localStorage.getItem(KEY_ANALYTICS_FIRST_ITEM_ADDED) === '1') return;
        window.localStorage.setItem(KEY_ANALYTICS_FIRST_ITEM_ADDED, '1');
      } catch (error) {
        console.warn('StudyDesk could not save its first-item analytics flag.', error);
        return;
      }
      track('first_item_added');
    }

    function analyticsFileType(file) {
      const name = String(file.name || '').toLowerCase();
      const type = String(file.type || '').toLowerCase();
      if (type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
      if (type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' || name.endsWith('.pptx')) return 'pptx';
      if (/^image\//.test(type) || /\.(avif|bmp|gif|jpe?g|png|svg|webp|heic|tiff?)$/.test(name)) return 'image';
      return 'other';
    }

    function analyticsPassPlan(plan) {
      return PASS_PLANS.some(function (item) { return item.id === plan; }) ? plan : 'other';
    }

    /* Escapes user text before adding it to HTML. */
    function esc(s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }

    /* Adds a leading zero: 5 -> "05". */
    function pad(n) { return String(n).padStart(2, '0'); }

    /* Turns a Date into "YYYY-MM-DD" (local time). */
    function toDateStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

    /* Turns "YYYY-MM-DD" back into a Date at midnight (local time). */
    function parseDateStr(s) { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }

    /* Today's date as "YYYY-MM-DD". */
    function todayStr() { return toDateStr(new Date()); }

    /* How many calendar days from one date string to another (negative = in the past). */
    function dayDiff(fromStr, toStr) {
      return Math.round((parseDateStr(toStr) - parseDateStr(fromStr)) / 86400000);
    }

    /* Returns the Monday of the week that contains a date, as "YYYY-MM-DD".
       The weekly checklist resets every Monday. */
    function weekStartStr(date) {
      const d = new Date(date);
      d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      return toDateStr(d);
    }

    /* "23:59" -> "11:59 PM". Returns "" when there is no time. */
    function formatTime(t) {
      if (!t) return '';
      const p = t.split(':').map(Number);
      const h12 = p[0] % 12 === 0 ? 12 : p[0] % 12;
      return h12 + ':' + pad(p[1]) + ' ' + (p[0] < 12 ? 'AM' : 'PM');
    }

    /* "2026-10-30" -> "Fri, Oct 30". */
    function formatDate(s) {
      return parseDateStr(s).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    }

    /* 1536000 -> "1.5 MB". */
    function formatSize(b) {
      if (b < 1024) return b + ' B';
      if (b < 1048576) return Math.round(b / 1024) + ' KB';
      return (b / 1048576).toFixed(1) + ' MB';
    }

    /* Gives the short extension shown on a file tile: "lecture.pdf" -> "PDF". */
    function fileExt(name) {
      return name.indexOf('.') > -1 ? name.split('.').pop().slice(0, 4).toUpperCase() : 'FILE';
    }

    /* Returns the office-file type that requires downloading, if any. */
    function downloadOnlyKind(name) {
      const ext = (String(name).split('.').pop() || '').toLowerCase();
      if (/^(doc|docx|odt|rtf)$/.test(ext)) return 'Word';
      if (/^(xls|xlsx|ods)$/.test(ext)) return 'Excel';
      return '';
    }

    function isPptxFile(name) {
      return /\.pptx$/i.test(String(name));
    }

    /* Viewer message for files that cannot be previewed. */
    function noPreviewNote(name) {
      const kind = downloadOnlyKind(name);
      if (kind) {
        return '<div class="viewer-note"><strong>' + kind + ' files can\u2019t be previewed here.</strong><br>Tap Download to open it in another app, or save it as a PDF to read it inside StudyDesk.</div>';
      }
      return '<div class="viewer-note">Browsers can\u2019t preview this file type. Use Download to open it in another app.</div>';
    }

    /* Finds a folder by its ID (or undefined). */
    function folderById(id) { return state.folders.find(function (f) { return f.id === id; }); }

    /* Folder tree helpers */

    /* Folders directly inside a parent ('' = the main, top-level folders). */
    function childFolders(parentId) {
      return state.folders.filter(function (f) { return (f.parentId || '') === (parentId || ''); });
    }

    /* The main (top-level) folders. These act as your courses. */
    function rootFolders() { return childFolders(''); }

    /* Climbs up to the main folder that contains a folder. */
    function rootOf(id) {
      let f = folderById(id), guard = 0;
      while (f && f.parentId && guard++ < 20) {
        const p = folderById(f.parentId);
        if (!p) break;
        f = p;
      }
      return f;
    }

    /* How deep a folder is: 0 = main folder, 1 = subfolder, 2 = sub-subfolder... */
    function folderDepth(id) {
      let d = 0, f = folderById(id);
      while (f && f.parentId && d < 20) { f = folderById(f.parentId); d++; }
      return d;
    }

    /* A folder's id plus the ids of everything inside it, at any depth. */
    function descendantIds(id) {
      let out = [id];
      childFolders(id).forEach(function (c) { out = out.concat(descendantIds(c.id)); });
      return out;
    }

    /* Readable location, e.g. "CICS 111 / Lectures / Week 3". */
    function folderPath(id) {
      const parts = [];
      let f = folderById(id), g = 0;
      while (f && g++ < 20) { parts.unshift(f.name); f = f.parentId ? folderById(f.parentId) : null; }
      return parts.join(' / ');
    }

    /* Number of files in a folder including all its subfolders. */
    function fileCountDeep(id) {
      const ids = descendantIds(id);
      return state.files.filter(function (x) { return ids.indexOf(x.folderId) > -1; }).length;
    }

    /* The course name to display for a deadline. */
    function courseName(id) { const f = folderById(id); return f ? f.name : 'General'; }

    /* The color to display for a deadline's course. */
    function courseColor(id) { const f = rootOf(id); return f ? f.color : '#64748b'; }

    /* Grade helpers */
    function scoredPart(part) {
      return !!part && part.score !== null && part.score !== undefined &&
        part.max !== null && part.max !== undefined && Number(part.max) > 0;
    }

    function courseStanding(course) {
      if (!course || !Array.isArray(course.gradeParts)) return { percentage: null, earnedWeight: 0, scored: 0, total: 0 };
      let earnedMarks = 0;
      let scoredWeight = 0;
      let scored = 0;
      course.gradeParts.forEach(function (part) {
        if (scoredPart(part)) {
          earnedMarks += (Number(part.score) / Number(part.max)) * Number(part.weight);
          scoredWeight += Number(part.weight);
          scored++;
        }
      });
      const percentage = scoredWeight > 0 ? (earnedMarks / scoredWeight) * 100 : null;
      return { percentage: percentage, earnedMarks: earnedMarks, scoredWeight: scoredWeight, scored: scored, total: course.gradeParts.length };
    }

    function sortedGradeScaleRows(includeBlank) {
      return state.settings.gradingScale.map(function (row, index) {
        return { letter: row.letter, minimum: row.minimum, points: row.points, index: index };
      }).filter(function (row) { return includeBlank || row.letter.trim(); })
        .sort(function (a, b) { return b.minimum - a.minimum || a.index - b.index; });
    }

    function gradeRangeForRow(row, sortedScale) {
      const rowIndex = sortedScale.findIndex(function (candidate) { return candidate.index === row.index; });
      let higher = null;
      for (let i = rowIndex - 1; i >= 0; i--) {
        if (sortedScale[i].minimum > row.minimum) {
          higher = sortedScale[i];
          break;
        }
      }
      return row.minimum + ' to ' + (higher ? 'under ' + higher.minimum : '100');
    }

    function gradeForPercentage(percentage) {
      const scale = sortedGradeScaleRows(false);
      if (!Number.isFinite(percentage) || !scale.length) return { letter: '', points: null };
      for (let i = 0; i < scale.length; i++) {
        if (percentage >= scale[i].minimum) {
          return {
            letter: scale[i].letter,
            points: scale[i].points,
            minimum: scale[i].minimum,
            range: gradeRangeForRow(scale[i], scale)
          };
        }
      }
      return { letter: '', points: null };
    }

    function semesterGPA() {
      let pointsCredits = 0;
      let credits = 0;
      let courseCount = 0;
      rootFolders().forEach(function (course) {
        const standing = courseStanding(course);
        const courseCredits = Number(course.credits);
        if (standing.percentage !== null && Number.isFinite(courseCredits) && courseCredits > 0) {
          const grade = gradeForPercentage(standing.percentage);
          if (Number.isFinite(grade.points)) {
            pointsCredits += grade.points * courseCredits;
            credits += courseCredits;
            courseCount++;
          }
        }
      });
      return credits > 0 ? { points: pointsCredits / credits, courseCount: courseCount } : null;
    }

    /* Draws a small inline icon (no external icon library needed). */
    function icon(name) {
      const paths = {
        home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
        folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
        calendar: 'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18M8 2v4M16 2v4',
        bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0',
        check: 'M20 6L9 17l-5-5',
        trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6',
        eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
        upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
        heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z',
        chev: 'M6 9l6 6 6-6',
        sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
        download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
        plus: 'M12 5v14M5 12h14',
        left: 'M15 18l-6-6 6-6',
        right: 'M9 18l6-6-6-6',
        x: 'M18 6L6 18M6 6l12 12',
        edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
        alert: 'M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
        clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
        book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5',
        chart: 'M3 3v18h18M8 16v-5M13 16V7M18 16V4',
        share: 'M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13',
        lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4'
      };
      return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (paths[name] || '') + '"/></svg>';
    }

    function passLockMarker() {
      return '<span class="pass-lock" title="Requires a Support Pass">' + icon('lock') + '<span>Pass</span></span>';
    }

    /* Shows a short message at the bottom of the screen. */
    function toast(msg) {
      const t = $('toast');
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
    }


    /* D. IndexedDB storage */
    const DB_NAME = 'studydesk';        // name of the database inside the browser
    const DB_VERSION = 1;               // only raise this if you add another "store" in openDatabase()
    const STORE_KV = 'kv';              // drawer for small values
    const STORE_FILES = 'files';        // drawer for uploaded files

    /* Keys for saved values. */
    const KEY_STATE = 'state';                  // folders, files list, deadlines, checklist ticks, settings
    const KEY_UI = 'ui';                        // which folders were left open
    const KEY_SUPPORT_PASS_TOKEN = 'supportPassToken';
    const KEY_SUPPORT_PASS_CODE = 'supportPassCode';
    const KEY_SUPPORT_PASS_DEVICE_ID = 'supportPassDeviceId';
    const KEY_LAST_SEEN_ONLINE = 'lastSeenOnline';
    const KEY_SUPPORT_PASS_SERVER_TIME = 'supportPassServerTime';
    const KEY_SUPPORT_PASS_SERVER_LOCAL_TIME = 'supportPassServerLocalTime';
    const KEY_SUPPORT_PASS_CLOCK_LOCKED = 'supportPassClockLocked';
    const KEY_LAST_BACKUP = 'lastBackupAt';          // when the last backup was exported (ms)
    const KEY_BACKUP_SNOOZE = 'backupSnoozeUntil';  // backup reminder stays quiet until then (ms)
    const KEY_NOTE = 'note';                    // the Quick note widget text
    const KEY_INSTALL = 'installDismissed';     // when "Install app" was last dismissed
    const KEY_INSTALLED = 'appInstalled';       // true once the browser reported the app was installed (hides the Install button)
    const KEY_DASHBOARD_PROMPT_DISMISSED = 'studydesk.dashboardPromptDismissed';
    const KEY_ANALYTICS_FIRST_ITEM_ADDED = 'studydesk.analytics.firstItemAdded';
    let dashboardPromptDismissed = null;

    /* Legacy localStorage keys used during migration. */
    const LEGACY_KEYS = {
      state: 'studydesk.v1', ui: 'studydesk.ui',
      note: 'studydesk.note', installDismissed: 'studydesk.installDismissed'
    };

    /* Opens the database, or returns null if IndexedDB is unavailable. */
    function openDatabase() {
      return new Promise(function (resolve) {
        if (!window.indexedDB) { resolve(null); return; }
        let req;
        try { req = window.indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { resolve(null); return; }
        /* Runs the first time only: creates the two drawers. */
        req.onupgradeneeded = function () {
          const d = req.result;
          if (!d.objectStoreNames.contains(STORE_KV)) d.createObjectStore(STORE_KV);
          if (!d.objectStoreNames.contains(STORE_FILES)) d.createObjectStore(STORE_FILES);
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
      });
    }

    /* Loads saved values into the startup cache. */
    function loadAllValues() {
      return new Promise(function (resolve) {
        if (!db) { resolve(); return; }
        try {
          const req = db.transaction(STORE_KV, 'readonly').objectStore(STORE_KV).openCursor();
          req.onsuccess = function () {
            const cur = req.result;
            if (cur) { kvCache[cur.key] = cur.value; cur.continue(); } else { resolve(); }
          };
          req.onerror = function () { resolve(); };
        } catch (e) { resolve(); }
      });
    }

    /* Shows a one-time warning if the device refused to save something. */
    function storageProblem() {
      storageWorks = false;
      if (!storageWarned) {
        storageWarned = true;
        toast('Couldn\u2019t save to this device. Free up some space and try again.');
      }
    }

    /* Reads a small saved value (instantly, from the cache). */
    function kvGet(key, fallback) {
      return kvCache[key] === undefined ? fallback : kvCache[key];
    }

    /* Saves a small value and updates the cache immediately. */
    function kvSet(key, value) {
      kvCache[key] = value;
      return new Promise(function (resolve) {
        if (!db) { resolve(false); return; }
        try {
          const tx = db.transaction(STORE_KV, 'readwrite');
          tx.objectStore(STORE_KV).put(value, key);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = tx.onabort = function () { storageProblem(); resolve(false); };
        } catch (e) { storageProblem(); resolve(false); }
      });
    }

    /* Deletes a small saved value. */
    function kvDelete(key) {
      delete kvCache[key];
      return new Promise(function (resolve) {
        if (!db) { resolve(true); return; }
        try {
          const tx = db.transaction(STORE_KV, 'readwrite');
          tx.objectStore(STORE_KV).delete(key);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = tx.onabort = function () { storageProblem(); resolve(false); };
        } catch (e) { storageProblem(); resolve(false); }
      });
    }

    /* Saves an uploaded file. Resolves true if it is safely stored on the device,
       false if it could only be kept in memory for this visit (storage blocked or full). */
    function putFileBlob(id, blob) {
      return new Promise(function (resolve) {
        function keepInMemory() { runtimeFiles[id] = blob; resolve(false); }
        if (!db) { keepInMemory(); return; }
        try {
          const tx = db.transaction(STORE_FILES, 'readwrite');
          tx.objectStore(STORE_FILES).put(blob, id);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = tx.onabort = keepInMemory;
        } catch (e) { keepInMemory(); }
      });
    }

    /* Reads an uploaded file back. Resolves with the file, or null if it isn't there. */
    function getFileBlob(id) {
      if (runtimeFiles[id]) return Promise.resolve(runtimeFiles[id]);
      return new Promise(function (resolve) {
        if (!db) { resolve(null); return; }
        try {
          const req = db.transaction(STORE_FILES, 'readonly').objectStore(STORE_FILES).get(id);
          req.onsuccess = function () { resolve(req.result || null); };
          req.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    }

    /* Deletes one uploaded file from the database. */
    function deleteFileBlob(id) {
      delete runtimeFiles[id];
      return new Promise(function (resolve) {
        if (!db) { resolve(); return; }
        try {
          const tx = db.transaction(STORE_FILES, 'readwrite');
          tx.objectStore(STORE_FILES).delete(id);
          tx.oncomplete = tx.onerror = tx.onabort = function () { resolve(); };
        } catch (e) { resolve(); }
      });
    }

    /* Deletes every uploaded file from the database. */
    function clearAllFileBlobs() {
      Object.keys(runtimeFiles).forEach(function (k) { delete runtimeFiles[k]; });
      return new Promise(function (resolve) {
        if (!db) { resolve(); return; }
        try {
          const tx = db.transaction(STORE_FILES, 'readwrite');
          tx.objectStore(STORE_FILES).clear();
          tx.oncomplete = tx.onerror = tx.onabort = function () { resolve(); };
        } catch (e) { resolve(); }
      });
    }

    /* Asks the browser not to clear our data when the phone is low on space.
       Installed apps are usually granted this automatically. */
    function requestPersistentStorage() {
      if (navigator.storage && navigator.storage.persist) {
        return navigator.storage.persist().catch(function () { return false; });
      }
      return Promise.resolve(false);
    }

    /* Saves app state; file contents are stored separately. */
    function saveState() {
      kvSet(KEY_STATE, JSON.stringify(state));
      return true;
    }

    /* Loads saved state, or null for a new user. */
    function loadState() {
      const raw = kvGet(KEY_STATE, null);
      if (!raw) return null;
      try { return normalizeState(JSON.parse(raw)); } catch (e) { return null; }
    }

    /* Checks whether the old demo data is unchanged. */
    function looksLikeDemoData(d) {
      const names = (d.folders || []).map(function (f) { return f && f.name; });
      const titles = (d.deadlines || []).map(function (x) { return x && x.title; });
      const hasAll = function (list, need) { return need.every(function (n) { return list.indexOf(n) > -1; }); };
      return hasAll(names, ['CICS 111', 'MATH 173', 'ENGL 112']) &&
        hasAll(titles, ['Homework 3', 'Quiz 2', 'Essay draft', 'Midterm exam']) && !(d.files || []).length;
    }

    /* Migrates existing users' data from localStorage to IndexedDB once. */
    async function migrateLegacyStorage() {
      let raw = null;
      try { raw = localStorage.getItem(LEGACY_KEYS.state); } catch (e) { return; }
      let legacyData = null;
      let migrationSucceeded = true;
      if (raw) {
        try { legacyData = JSON.parse(raw); } catch (e) { migrationSucceeded = false; }
      }

      if (raw && kvCache[KEY_STATE] === undefined) {
        let data = legacyData;
        if (data && looksLikeDemoData(data)) data = { settings: data.settings };   // keep preferences, drop the demo
        if (data) {
          /* Convert legacy data URLs into stored files. */
          const files = Array.isArray(data.files) ? data.files : [];
          for (let i = 0; i < files.length; i++) {
            const f = files[i];
            if (f && typeof f.data === 'string' && f.data.indexOf('data:') === 0) {
              try {
                f.stored = await putFileBlob(f.id, await (await fetch(f.data)).blob());
              } catch (e) {
                f.stored = false;
              }
              if (!f.stored) migrationSucceeded = false;
            } else if (f) { f.stored = false; }
            if (f) delete f.data;
          }
          if (!await kvSet(KEY_STATE, JSON.stringify(data))) migrationSucceeded = false;
        }
      } else if (raw && legacyData && kvCache[KEY_STATE] !== undefined) {
        let current = null;
        try { current = JSON.parse(kvCache[KEY_STATE]); } catch (e) { migrationSucceeded = false; }
        if (current && Array.isArray(current.files) && Array.isArray(legacyData.files)) {
          let stateChanged = false;
          for (let i = 0; i < legacyData.files.length; i++) {
            const oldFile = legacyData.files[i];
            if (!oldFile || typeof oldFile.data !== 'string' || oldFile.data.indexOf('data:') !== 0) continue;
            const currentFile = current.files.find(function (f) { return f && f.id === oldFile.id; });
            if (!currentFile || currentFile.stored !== false) continue;
            try {
              currentFile.stored = await putFileBlob(oldFile.id, await (await fetch(oldFile.data)).blob());
            } catch (e) {
              currentFile.stored = false;
            }
            if (currentFile.stored) stateChanged = true;
            else migrationSucceeded = false;
          }
          if (stateChanged && !await kvSet(KEY_STATE, JSON.stringify(current))) migrationSucceeded = false;
        }
      }
      /* Copy other legacy values that are not saved yet. */
      const pairs = [[LEGACY_KEYS.ui, KEY_UI, true], [LEGACY_KEYS.note, KEY_NOTE, false], [LEGACY_KEYS.installDismissed, KEY_INSTALL, 'num']];
      for (let i = 0; i < pairs.length; i++) {
        let v = null;
        try { v = localStorage.getItem(pairs[i][0]); } catch (e) { v = null; }
        if (v !== null && kvCache[pairs[i][1]] === undefined) {
          let val = v;
          if (pairs[i][2] === true) { try { val = JSON.parse(v); } catch (e) { val = {}; } }
          if (pairs[i][2] === 'num') val = Number(v) || 0;
          if (!await kvSet(pairs[i][1], val)) migrationSucceeded = false;
        }
      }
      /* Remove legacy copies after migration. */
      if (migrationSucceeded) {
        Object.keys(LEGACY_KEYS).forEach(function (k) { try { localStorage.removeItem(LEGACY_KEYS[k]); } catch (e) { /* ignore */ } });
      }
    }

    /* Validates loaded or imported data and applies safe defaults. */
    function normalizeState(data) {
      const st = emptyState();
      if (!data || typeof data !== 'object') return st;
      const folders = (Array.isArray(data.folders) ? data.folders : []).filter(function (f) { return f && typeof f.id === 'string' && typeof f.name === 'string'; })
        .map(function (f) {
          const credits = Number(f.credits);
          const parts = (Array.isArray(f.gradeParts) ? f.gradeParts : []).filter(function (p) {
            return p && typeof p.id === 'string' && typeof p.name === 'string';
          }).map(function (p) {
            const weight = Number(p.weight);
            const score = p.score === '' || p.score === null || p.score === undefined ? null : Number(p.score);
            const max = p.max === '' || p.max === null || p.max === undefined ? null : Number(p.max);
            return {
              id: p.id,
              name: p.name.trim().slice(0, 80),
              weight: Number.isFinite(weight) ? Math.max(0, weight) : 0,
              score: Number.isFinite(score) ? Math.max(0, score) : null,
              max: Number.isFinite(max) ? Math.max(0, max) : null
            };
          });
          return {
            id: f.id,
            name: f.name,
            parentId: typeof f.parentId === 'string' ? f.parentId : '',
            color: APP_SETTINGS.FOLDER_COLORS.indexOf(f.color) > -1 ? f.color : APP_SETTINGS.FOLDER_COLORS[0],
            credits: Number.isFinite(credits) && credits >= 0 ? credits : '',
            gradeParts: parts
          };
        });
      /* Remove invalid, missing, or cyclic parent references. */
      const ids = Object.create(null);
      folders.forEach(function (f) { ids[f.id] = f; });
      folders.forEach(function (f) { if (f.parentId && (!ids[f.parentId] || f.parentId === f.id)) f.parentId = ''; });
      folders.forEach(function (f) {
        let cur = f, steps = 0;
        while (cur && cur.parentId && steps < 50) { cur = ids[cur.parentId]; steps++; }
        if (steps >= 50) f.parentId = '';
      });
      st.folders = folders;
      st.files = (Array.isArray(data.files) ? data.files : []).filter(function (f) { return f && typeof f.id === 'string' && typeof f.name === 'string' && typeof f.folderId === 'string'; })
        .map(function (f) { return { id: f.id, folderId: f.folderId, name: f.name, size: Number(f.size) || 0, type: String(f.type || ''), added: typeof f.added === 'string' ? f.added : new Date().toISOString(), stored: f.stored !== false }; });
      st.files = st.files.filter(function (f) { return !!ids[f.folderId]; });   // drop files whose folder is gone
      st.deadlines = (Array.isArray(data.deadlines) ? data.deadlines : []).filter(function (d) { return d && typeof d.id === 'string' && typeof d.title === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.date || ''); })
        .map(function (d) { return { id: d.id, title: d.title, course: String(d.course || ''), type: String(d.type || 'Other'), date: d.date, time: /^\d{2}:\d{2}$/.test(d.time || '') ? d.time : '', done: !!d.done }; });
      st.timetable = (Array.isArray(data.timetable) ? data.timetable : []).filter(function (c) { return c && typeof c.id === 'string' && /^[0-6]$/.test(String(c.day)) && /^\d{2}:\d{2}$/.test(c.start || '') && /^\d{2}:\d{2}$/.test(c.end || ''); })
        .map(function (c) { return { id: c.id, gid: typeof c.gid === 'string' ? c.gid : '', course: (typeof c.course === 'string' && ids[c.course]) ? c.course : '', title: String(c.title || '').slice(0, 80), day: Number(c.day), start: c.start, end: c.end, room: String(c.room || '').slice(0, 40) }; });
      st.checklist = (data.checklist && typeof data.checklist === 'object') ? data.checklist : {};
      const set = Object.assign({}, DEFAULT_SETTINGS, data.settings || {});
      if (['system', 'light', 'dark'].indexOf(set.theme) === -1) set.theme = 'system';
      if (!CUSTOM_THEMES.some(function (theme) { return theme.id === set.customTheme; })) set.customTheme = '';
      set.name = typeof set.name === 'string' ? set.name.trim().slice(0, 40) : '';
      set.askedName = !!set.askedName;
      set.widgets = (Array.isArray(set.widgets) ? set.widgets : []).filter(function (id, i, arr) {
        return WIDGET_CATALOG.some(function (w) { return w.id === id; }) && arr.indexOf(id) === i;
      });
      set.extraTasks = (Array.isArray(set.extraTasks) ? set.extraTasks : DEFAULT_SETTINGS.extraTasks)
        .filter(function (task) { return typeof task === 'string'; })
        .slice(0, 10).map(function (task) { return task.trim().slice(0, 90); }).filter(Boolean);
      set.pptxPreviewedFileIds = (Array.isArray(set.pptxPreviewedFileIds) ? set.pptxPreviewedFileIds : [])
        .filter(function (id, index, ids) {
          return typeof id === 'string' && id.length > 0 && id.length <= 128 && ids.indexOf(id) === index;
        });
      set.gradingScale = (Array.isArray(set.gradingScale) ? set.gradingScale : DEFAULT_SETTINGS.gradingScale).filter(function (row) {
        return row && typeof row.letter === 'string';
      }).map(function (row) {
        const minimum = Number(row.minimum);
        const points = Number(row.points);
        return {
          letter: row.letter.trim(),
          minimum: Number.isFinite(minimum) ? Math.max(0, Math.min(100, minimum)) : 0,
          points: Number.isFinite(points) ? Math.max(0, points) : 0
        };
      });
      st.settings = set;
      return st;
    }

    /* E. Deadline logic */

    /* Returns all deadlines sorted by date, then time. */
    function sortedDeadlines() {
      return state.deadlines.slice().sort(function (a, b) {
        return (a.date + (a.time || '23:59')).localeCompare(b.date + (b.time || '23:59'));
      });
    }

    /* Deadlines that fall on one specific day. */
    function deadlinesOn(dateStr) {
      return sortedDeadlines().filter(function (d) { return d.date === dateStr; });
    }

    /* Returns the deadline's countdown, status, and display label. */
    function dueInfo(d) {
      const diff = dayDiff(todayStr(), d.date);
      const at = d.time ? ' at ' + formatTime(d.time) : '';
      const dueAt = dueDateTime(d);
      const remainingMs = dueAt.getTime() - Date.now();
      const overdue = remainingMs < 0;
      if (d.done) return { diff: diff, overdue: false, level: 'done', label: 'Completed' };
      if (overdue) {
        const overdueMs = -remainingMs;
        let label;
        if (overdueMs < 86400000) {
          const hours = Math.max(1, Math.floor(overdueMs / 3600000));
          label = 'Overdue by ' + hours + (hours === 1 ? ' hour' : ' hours');
        } else {
          const days = Math.floor(overdueMs / 86400000);
          label = 'Overdue by ' + days + (days === 1 ? ' day' : ' days');
        }
        return { diff: diff, overdue: true, level: 'danger', label: label };
      }
      let label;
      if (d.time && remainingMs < 86400000) {
        const hours = Math.max(1, Math.ceil(remainingMs / 3600000));
        label = 'Due in ' + hours + (hours === 1 ? ' hour' : ' hours');
      } else if (diff === 0) label = 'Due today' + at;
      else if (diff === 1) label = 'Due tomorrow' + at;
      else label = 'Due in ' + diff + ' days';
      const level = diff <= APP_SETTINGS.URGENT_DAYS ? 'danger' : (diff <= APP_SETTINGS.SOON_DAYS ? 'warn' : 'calm');
      return { diff: diff, overdue: false, level: level, label: label };
    }

    function nextUpcomingDeadline() {
      return sortedDeadlines().find(function (d) { return !d.done && !dueInfo(d).overdue; }) || null;
    }

    /* Counts files added to a folder during the current week. */
    function filesThisWeek(folderId) {
      const wk = weekStartStr(new Date());
      const ids = descendantIds(folderId);   // includes files in all subfolders
      return state.files.filter(function (f) {
        return ids.indexOf(f.folderId) > -1 && weekStartStr(new Date(f.added)) === wk;
      }).length;
    }

    /* Is a weekly checklist item ticked for the current week? */
    function isChecked(key) {
      const wk = state.checklist[weekStartStr(new Date())];
      return !!(wk && wk[key]);
    }

    /* Builds deadline, class, and weekly-slide alerts. */
    function buildAlerts() {
      const out = [];
      state.deadlines.forEach(function (d) {
        if (d.done) return;
        const info = dueInfo(d);
        if (info.level !== 'danger' && info.level !== 'warn') return;
        out.push({
          id: 'dl:' + d.id + ':' + info.level,
          level: info.level,
          rank: info.overdue ? -1000 + info.diff : info.diff,   // most urgent first
          title: d.title,
          course: courseName(d.course),
          message: info.label + (info.level === 'danger' ? '!' : ''),
          deadlineId: d.id
        });
      });
      /* Add class alerts with a live countdown. */
      const nowMs = Date.now();
      state.timetable.forEach(function (c) {
        for (let off = 0; off <= 1; off++) {
          const startTs = classTimeTs(c, c.start, off), endTs = classTimeTs(c, c.end, off);
          if (new Date(startTs).getDay() !== c.day || nowMs >= endTs) continue;   // not that weekday, or already over
          const room = roomText(c) ? ' \u2022 ' + roomText(c) : '';
          if (nowMs >= startTs) {
            out.push({ id: 'cls:' + c.id + ':' + startTs + ':now', level: 'info', rank: 5000, title: classLabel(c), classTitle: String(c.title || '').trim(), course: courseName(c.course), message: 'In session until ' + formatTime(c.end) + room, classId: c.id });
            continue;
          }
          const left = startTs - nowMs;
          if (left > APP_SETTINGS.CLASS_ALERT_HOURS * 3600000) continue;
          const urgent = left <= APP_SETTINGS.CLASS_ALERT_MINUTES * 60000;
          out.push({
            id: 'cls:' + c.id + ':' + startTs + ':' + (urgent ? 'danger' : 'warn'),
            level: urgent ? 'danger' : 'warn',
            rank: urgent ? -1 + left / 6e7 : left / 86400000,
            title: classLabel(c), classTitle: String(c.title || '').trim(), course: courseName(c.course),
            message: (off === 0 ? 'Today' : 'Tomorrow') + ' at ' + formatTime(c.start) + room,
            countdownTo: startTs, classId: c.id
          });
        }
      });
      out.sort(function (a, b) { return a.rank - b.rank; });

      const wk = weekStartStr(new Date());
      rootFolders().forEach(function (f) {
        if (filesThisWeek(f.id) === 0 && !isChecked('slides:' + f.id)) {
          out.push({
            id: 'slides:' + f.id + ':' + wk,
            level: 'info',
            rank: 9999,
            title: 'No ' + f.name + ' files uploaded this week',
            course: f.name,
            message: 'Have you added this week\u2019s lecture slides?',
            folderId: f.id
          });
        }
      });
      return out;
    }


    /* F. Navigation and header */

    /* Shows the requested page. */
    function showView(name) {
      ui.view = name;
      ['dashboard', 'files', 'calendar', 'timetable', 'settings'].forEach(function (v) {
        $('view-' + v).hidden = (v !== name);
        $('nav-' + v).setAttribute('aria-current', v === name ? 'page' : 'false');
      });
      renderAll();
      window.scrollTo(0, 0);
    }

    /* Updates the page title and date line at the top. */
    function renderHeader() {
      const now = new Date();
      const hour = now.getHours();
      const greeting = hour < 12 ? 'Good morning' : (hour < 18 ? 'Good afternoon' : 'Good evening');
      const who = state.settings.name ? ', ' + state.settings.name : '';
      const titles = { dashboard: greeting + who, files: 'Files and folders', calendar: 'Study calendar', timetable: 'Class timetable', settings: 'Settings' };
      $('pageTitle').textContent = titles[ui.view];
      const date = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
      const time = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      $('pageSub').textContent = ui.view === 'calendar' ? date + ' · ' + time : date;
    }

    /* Fills in the sidebar buttons and the bell with their icons and labels. */
    function renderChrome() {
      $('brandMark').innerHTML = icon('check');
      $('nav-dashboard').innerHTML = icon('home') + '<span>Dashboard</span>';
      $('nav-files').innerHTML = icon('folder') + '<span>Files</span>';
      $('nav-calendar').innerHTML = icon('calendar') + '<span>Calendar</span>';
      $('nav-timetable').innerHTML = icon('clock') + '<span>Timetable</span>';
      $('nav-settings').innerHTML = icon('sliders') + '<span>Settings</span>';
      $('addDeadlineBtn').innerHTML = icon('plus') + '<span>Add deadline</span>';
      $('installBtn').innerHTML = icon('download') + '<span>Install app</span>';
      $('installBtn').hidden = appIsInstalled();
      $('supporterBadge').hidden = !supportPassRuntime.active;
      $('storageNote').textContent = storageWorks ? 'Saved on this device only.' : 'Saving is blocked in this browser. Your data lasts until you close the page.';
    }

    /* Redraws the bell and its red number (urgent + upcoming alerts only). */
    function renderBell() {
      const n = buildAlerts().filter(function (a) { return a.level !== 'info'; }).length;
      $('bellBtn').innerHTML = icon('bell') + (n ? '<span class="count">' + n + '</span>' : '');
      $('bellBtn').setAttribute('aria-label', n ? n + ' deadline alerts' : 'No deadline alerts');
    }

    /* Draws the colored banner at the top for the most urgent open alert. */
    function renderBanner() {
      const next = ui.view === 'dashboard' ? nextUpcomingDeadline() : null;
      const activeAlerts = buildAlerts().filter(function (a) {
        return a.level !== 'info' && !ui.dismissed.has(a.id);
      });
      const alerts = activeAlerts.filter(function (a) { return !(next && a.deadlineId === next.id); });
      const area = $('bannerArea');
      if (!alerts.length) {
        area.innerHTML = '';
        maybeShowQueuedPrompt();
        return;
      }
      const top = alerts[0];
      const more = activeAlerts.filter(function (alert) {
        return alert.deadlineId && alert.deadlineId !== top.deadlineId;
      }).length;
      const moreText = more ? '<small>' + more + ' more deadline' + (more === 1 ? ' needs' : 's need') + ' attention</small>' : '';
      const classHeading = top.classId ?
        (top.classTitle && top.classTitle !== top.course ? esc(top.classTitle) + ' (' + esc(top.course) + ')' : esc(top.course)) : '';
      const bannerText = top.classId ?
        '<div class="banner-text banner-class-text"><strong>' + classHeading + '</strong><span>' + esc(top.message) + countdownHTML(top) + '</span>' +
        moreText + '</div>' :
        '<div class="banner-text">' + esc(top.title) + ' (' + esc(top.course) + '): ' + esc(top.message) + countdownHTML(top) +
        moreText + '</div>';
      area.innerHTML =
        '<div class="banner banner-' + top.level + (top.classId ? ' banner-class' : '') + '" role="alert">' + icon('alert') +
        bannerText +
        (top.classId ? '<button class="btn btn-small" data-action="nav" data-view="timetable">Timetable</button>' : '<button class="btn btn-small" data-action="view-deadline" data-id="' + esc(top.deadlineId) + '">View</button>') +
        '<button class="icon-btn" data-action="dismiss-banner" data-id="' + esc(top.id) + '" aria-label="Dismiss alert">' + icon('x') + '</button>' +
        '</div>';
    }

    /* Redraws everything that is currently visible. */
    function renderAll() {
      renderChrome();
      renderHeader();
      renderBell();
      renderBanner();
      if (ui.view === 'dashboard') renderDashboard();
      if (ui.view === 'files') renderFiles();
      if (ui.view === 'calendar') renderCalendar();
      if (ui.view === 'timetable') renderTimetable();
      if (ui.view === 'settings') renderSettings();
      updateGradeReportButton();
      maybeShowQueuedPrompt();
    }


    /* G. Dashboard */

    /* Builds one deadline row (used on the dashboard and under the calendar). */
    function deadlineRowHTML(d) {
      const info = dueInfo(d);
      const status = info.overdue ? 'Overdue' : (info.level === 'danger' || info.level === 'warn' ? 'Due soon' : '');
      return '<li class="dl-row ' + (d.done ? 'is-done' : '') + '" style="--c:' + courseColor(d.course) + '" data-action="view-deadline" data-id="' + esc(d.id) + '">' +
        '<button class="check ' + (d.done ? 'on' : '') + '" data-action="toggle-deadline" data-id="' + esc(d.id) + '" aria-pressed="' + d.done + '" aria-label="Mark ' + esc(d.title) + (d.done ? ' not done' : ' done') + '">' + (d.done ? icon('check') : '') + '</button>' +
        '<div><div class="dl-title">' + esc(d.title) + '</div>' +
        '<div class="dl-meta"><span class="tag-course">' + esc(courseName(d.course)) + '</span>' +
        '<span class="badge type-' + esc(d.type.toLowerCase()) + '">' + esc(d.type) + '</span></div></div>' +
        '<div class="dl-due due-' + info.level + '">' + (status ? '<span class="deadline-status-chip">' + status + '</span> ' : '') +
        '<span class="dl-due-label">' + esc(info.label) + '</span><small>' + esc(formatDate(d.date)) + (d.time ? ', ' + esc(formatTime(d.time)) : '') + '</small></div>' +
        '<div class="row-actions">' +
        '<button class="icon-btn" data-action="view-deadline" data-id="' + esc(d.id) + '" aria-label="View ' + esc(d.title) + '">' + icon('eye') + '</button>' +
        '<button class="icon-btn danger" data-action="delete-deadline" data-id="' + esc(d.id) + '" aria-label="Delete ' + esc(d.title) + '">' + icon('trash') + '</button>' +
        '</div></li>';
    }

    /* Draws the dashboard sections. */
    function renderDashboard() {
      renderWidgets();
      renderHero();
      renderTodayClasses();
      renderUpcoming();
      $('checklistCard').hidden = !LAUNCH.weeklyCheckin;
      if (LAUNCH.weeklyCheckin) renderChecklist();
      renderFolderSummary();
      renderSemesterGPA();
    }

    /* The big blue "next deadline" card at the top of the dashboard. */
    function renderHero() {
      const next = nextUpcomingDeadline();
      if (!next) {
        const firstRun = !state.timetable.length && !state.deadlines.length;
        const hasOverdueDeadlines = sortedDeadlines().some(function (d) { return !d.done && dueInfo(d).overdue; });
        const actions = firstRun
          ? '<div class="hero-actions"><button class="btn" data-action="add-class" data-day="' + new Date().getDay() + '">Add a class</button>' +
            '<button class="btn" data-action="add-deadline">Add a deadline</button></div>'
          : '<button class="btn" data-action="add-deadline">Add a deadline</button>';
        $('heroArea').innerHTML =
          '<div class="hero"><div><div class="hero-when">No upcoming deadlines</div>' +
          '<div class="hero-meta">' + (hasOverdueDeadlines ? 'Overdue deadlines are listed below.' : (firstRun ? 'Add your first assignment, quiz or exam and it will show up here.' : 'No open deadlines. Add one when your next assignment is announced.')) + '</div></div>' +
          actions + '</div>';
        return;
      }
      const info = dueInfo(next);
      const status = info.level === 'danger' || info.level === 'warn' ? '<span class="hero-status-chip">Due soon</span>' : '';
      $('heroArea').innerHTML =
        '<div class="hero ' + (info.level === 'danger' ? 'is-danger' : '') + '" style="--c:' + courseColor(next.course) + '">' +
        '<div><div class="hero-when">' + esc(info.label) + status + '</div>' +
        '<div class="hero-title">' + esc(next.title) + ' (' + esc(courseName(next.course)) + ')</div>' +
        '<div class="hero-meta">' + esc(formatDate(next.date)) + (next.time ? ' at ' + esc(formatTime(next.time)) : '') + '</div></div>' +
        '<button class="btn" data-action="view-deadline" data-id="' + esc(next.id) + '">View details</button></div>';
    }

    /* Alerts pop-up */

    /* Builds the list of alerts (or a friendly "all clear" message). */
    function alertListHTML() {
      const alerts = buildAlerts();
      if (!alerts.length) {
        return '<div class="empty"><strong>No alerts right now</strong>Nothing is due in the next ' + APP_SETTINGS.SOON_DAYS + ' days.</div>';
      }
      return alerts.map(function (a) {
        const action = a.classId ? '<button class="btn btn-ghost btn-small" data-action="nav" data-view="timetable">Timetable</button>' : a.deadlineId
          ? '<button class="btn btn-ghost btn-small" data-action="view-deadline" data-id="' + esc(a.deadlineId) + '">View</button>'
          : '<button class="btn btn-ghost btn-small" data-action="goto-folder" data-id="' + esc(a.folderId) + '">Upload</button>';
        return '<div class="alert-row alert-' + a.level + '"' + (a.deadlineId ? ' data-action="view-deadline" data-id="' + esc(a.deadlineId) + '"' : '') + '><span class="alert-dot">' + icon(a.classId ? 'clock' : (a.deadlineId ? (a.level === 'danger' ? 'alert' : 'clock') : 'upload')) + '</span>' +
          '<div class="alert-body"><strong>' + esc(a.title) + '</strong><span>' + esc((a.deadlineId || a.classId) ? a.course + ': ' : '') + esc(a.message) + countdownHTML(a) + '</span></div>' + action + '</div>';
      }).join('');
    }

    /* Opens the alerts pop-up (called when the bell is tapped). */
    function openAlertsDialog() {
      $('alertsHint').textContent = 'Deadlines within ' + APP_SETTINGS.SOON_DAYS + ' days are flagged. You can change this in Settings.';
      $('alertsBody').innerHTML = alertListHTML();
      if (!$('alertsDialog').open) $('alertsDialog').showModal();
    }

    /* The next few open deadlines. */
    function renderUpcoming() {
      const open = sortedDeadlines().filter(function (d) { return !d.done; });
      let html = '<div class="card-head"><h2>Upcoming deadlines</h2><button class="btn btn-ghost btn-small" data-action="nav" data-view="calendar">Open calendar</button></div>';
      if (!open.length) {
        html += '<div class="empty"><strong>Nothing coming up</strong>Click Add deadline to track an assignment, quiz, or exam.</div>';
      } else {
        html += '<ul>' + open.slice(0, 6).map(deadlineRowHTML).join('') + '</ul>';
        if (open.length > 6) html += '<p class="hint" style="margin-top:10px;color:var(--text-muted)">Showing 6 of ' + open.length + '. See all in the calendar.</p>';
      }
      html += dashboardWidgetSetupPromptHTML();
      $('upcomingCard').innerHTML = html;
    }

    function dashboardWidgetSetupPromptHTML() {
      const hasWidgets = WIDGET_CATALOG.some(function (widget) {
        return widgetAvailableAtLaunch(widget) && state.settings.widgets.indexOf(widget.id) > -1;
      });
      if (hasWidgets || isDashboardPromptDismissed()) return '';
      return '<div class="widget-empty"><div><strong>Make this dashboard yours</strong><span>Add a next-deadline countdown or quick note.</span></div>' +
        '<div class="widget-empty-actions"><button class="btn btn-ghost btn-small" data-action="goto-widgets">' + icon('plus') +
        '<span>Add widgets</span></button><button class="btn btn-ghost btn-small" data-action="dismiss-dashboard-prompt">Not now</button></div></div>';
    }

    function isDashboardPromptDismissed() {
      if (dashboardPromptDismissed !== null) return dashboardPromptDismissed;
      try {
        dashboardPromptDismissed = localStorage.getItem(KEY_DASHBOARD_PROMPT_DISMISSED) === '1';
      } catch (error) {
        dashboardPromptDismissed = false;
        console.warn('Could not read the dashboard prompt preference.', error);
        toast('Could not read this dashboard preference from this device.');
      }
      return dashboardPromptDismissed;
    }

    function dismissDashboardPrompt() {
      try {
        localStorage.setItem(KEY_DASHBOARD_PROMPT_DISMISSED, '1');
        if (localStorage.getItem(KEY_DASHBOARD_PROMPT_DISMISSED) !== '1') throw new Error('Dashboard preference was not saved.');
        dashboardPromptDismissed = true;
        renderUpcoming();
      } catch (error) {
        console.warn('Could not save the dashboard prompt preference.', error);
        toast('Could not remember this dashboard preference. Please try again.');
      }
    }

    /* The weekly checklist: slides for every course, plus your extra tasks. */
    function renderChecklist() {
      const wk = weekStartStr(new Date());
      const items = [];
      rootFolders().forEach(function (f) {
        const n = filesThisWeek(f.id);
        items.push({
          key: 'slides:' + f.id,
          label: 'Lecture slides uploaded for ' + f.name,
          hint: n ? '<span class="ok">' + n + (n === 1 ? ' file' : ' files') + ' added this week</span>' : '<span class="missing">No files added this week yet</span>',
          folderId: f.id
        });
      });
      const slideCount = items.length;
      APP_SETTINGS.EXTRA_WEEKLY_TASKS.forEach(function (t, i) { items.push({ key: 'extra:' + i, label: t, hint: '' }); });

      const done = items.filter(function (i) { return isChecked(i.key); }).length;
      const pct = items.length ? Math.round(done / items.length * 100) : 0;
      const weekLabel = parseDateStr(wk).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

      let html = '<div class="card-head"><h2>Weekly check-in</h2><span class="hint">Week of ' + esc(weekLabel) + '</span></div>' +
        '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="Weekly checklist progress"><div style="width:' + pct + '%"></div></div>';
      if (!items.length) {
        html += '<div class="empty"><strong>No tasks yet</strong>Create a course folder and its slide reminder will appear here.</div>';
      }
      items.forEach(function (it, idx) {
        if (idx === 0 && slideCount) html += '<p class="sec-label" style="margin-top:0">Did you upload all required slides?</p>';
        if (idx === slideCount && idx > 0) html += '<p class="sec-label">Other weekly habits</p>';
        const on = isChecked(it.key);
        html += '<div class="todo ' + (on ? 'is-done' : '') + '">' +
          '<button class="check ' + (on ? 'on' : '') + '" data-action="toggle-check" data-key="' + esc(it.key) + '" aria-pressed="' + on + '" aria-label="' + esc(it.label) + '">' + (on ? icon('check') : '') + '</button>' +
          '<div class="todo-text"><strong>' + esc(it.label) + '</strong>' + (it.hint ? it.hint : '') + '</div>' +
          (it.folderId && !on ? '<button class="btn btn-ghost btn-small" data-action="goto-folder" data-id="' + esc(it.folderId) + '">Upload</button>' : '') +
          '</div>';
      });
      if (items.length && done === items.length) html += '<p style="margin-top:12px;color:var(--ok);font-weight:650">All done for this week.</p>';
      $('checklistCard').innerHTML = html;
    }

    /* A quick list of your folders with file counts. */
    function renderFolderSummary() {
      let html = '<div class="card-head"><h2>Your courses</h2><button class="btn btn-ghost btn-small" data-action="nav" data-view="files">Manage files</button></div>';
      if (!state.folders.length) {
        html += '<div class="empty"><strong>No folders yet</strong>Create one folder per course to keep slides and notes together.<br><button class="btn btn-small" data-action="new-folder">New folder</button></div>';
      } else {
        html += rootFolders().map(function (f) {
          const total = fileCountDeep(f.id);
          return '<button class="mini-folder" data-action="goto-folder" data-id="' + esc(f.id) + '"><span class="fold-tile sm" style="--c:' + f.color + '">' + icon('folder') + '</span>' +
            '<span class="name">' + esc(f.name) + '</span><span class="num">' + total + (total === 1 ? ' file' : ' files') + '</span></button>';
        }).join('');
      }
      $('folderSummaryCard').innerHTML = html;
    }

    /* Semester GPA is shown only when at least one course has a standing and credits. */
    function renderSemesterGPA() {
      const area = $('checklistCard').parentElement;
      const existing = area.querySelector('.semester-gpa-card');
      if (existing) existing.remove();
      if (!LAUNCH.grades) return;
      const gpa = semesterGPA();
      if (gpa === null) return;
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = '<div class="card-head"><h2>Semester GPA</h2></div>' +
        '<div class="gpa-value">' + gpa.points.toFixed(2) + '</div>' +
        '<p class="hint">Based on ' + gpa.courseCount + ' ' + (gpa.courseCount === 1 ? 'course' : 'courses') + ' with scored marks and credits.</p>';
      card.className = 'card semester-gpa-card';
      area.appendChild(card);
    }


    /* H. Files and folders */

    /* Remember expanded folders. */

    /* Loads the list of folders that were left open last time. */
    function loadUiPrefs() {
      const p = kvGet(KEY_UI, {}) || {};
      (Array.isArray(p.expanded) ? p.expanded : []).forEach(function (id) { ui.expanded.add(id); });
    }

    /* Saves which folders are open. */
    function saveUiPrefs() {
      kvSet(KEY_UI, { expanded: Array.from(ui.expanded) });
    }

    /* Opens a closed folder in the tree, or closes an open one. */
    function toggleExpanded(id) {
      if (ui.expanded.has(id)) ui.expanded.delete(id); else ui.expanded.add(id);
      saveUiPrefs();
    }

    /* Opens every folder above the given one, so it is visible in the tree. */
    function expandPathTo(id) {
      let f = folderById(id), g = 0;
      while (f && f.parentId && g++ < 20) { ui.expanded.add(f.parentId); f = folderById(f.parentId); }
      saveUiPrefs();
    }

    /* Returns the selected folder and its parents. */
    function selectedPathIds() {
      const out = [];
      let f = folderById(ui.folderId), g = 0;
      while (f && g++ < 20) { out.push(f.id); f = f.parentId ? folderById(f.parentId) : null; }
      return out;
    }

    /* Builds the expandable folder tree. */
    function folderTreeHTML(parentId) {
      const kids = childFolders(parentId);
      const limit = parentId ? 5 : 8;                       // <-- how many to show before "View more"
      const key = parentId || 'root';
      const showAll = ui.more.has(key);
      const path = selectedPathIds();
      const visible = kids.filter(function (f, i) { return showAll || i < limit || path.indexOf(f.id) > -1; });
      const hidden = kids.length - visible.length;

      let out = visible.map(function (f) {
        const depth = folderDepth(f.id);
        const color = rootOf(f.id).color;
        const hasKids = childFolders(f.id).length > 0;
        const open = hasKids && ui.expanded.has(f.id);
        return '<div class="folder-item ' + (depth === 0 ? 'is-main' : 'is-sub') + '" style="--depth:' + depth + ';--c:' + color + '">' +
          '<button class="folder-pick" data-action="toggle-folder" data-id="' + esc(f.id) + '" aria-pressed="' + (f.id === ui.folderId) + '"' + (hasKids ? ' aria-expanded="' + open + '"' : '') + '>' +
          (depth === 0 ? '<span class="fold-tile">' + icon('folder') + '</span>' : '<span class="fold-mini">' + icon('folder') + '</span>') +
          '<span class="name">' + esc(f.name) + '</span><span class="num">' + fileCountDeep(f.id) + '</span>' +
          (hasKids ? '<span class="chev ' + (open ? 'open' : '') + '">' + icon('chev') + '</span>' : '') + '</button>' +
          (LAUNCH.grades && depth === 0 ? '<button class="icon-btn folder-grade-btn" data-action="open-grades" data-id="' + esc(f.id) + '" aria-label="Grades" title="Open Grades for ' + esc(f.name) + '">' + icon('chart') + '</button>' : '') +
          (depth < APP_SETTINGS.MAX_FOLDER_DEPTH - 1 ? '<button class="icon-btn" data-action="new-folder" data-parent="' + esc(f.id) + '" aria-label="New subfolder in ' + esc(f.name) + '">' + icon('plus') + '</button>' : '') +
          '<button class="icon-btn danger" data-action="delete-folder" data-id="' + esc(f.id) + '" aria-label="Delete folder ' + esc(f.name) + '">' + icon('trash') + '</button></div>' +
          (open ? folderTreeHTML(f.id) : '');
      }).join('');

      const vm = 'style="--depth:' + (parentId ? folderDepth(parentId) + 1 : 0) + '" data-id="' + esc(key) + '"';
      if (hidden > 0) out += '<button class="view-more" ' + vm + ' data-action="view-more">View ' + hidden + ' more</button>';
      else if (showAll && kids.length > limit) out += '<button class="view-more" ' + vm + ' data-action="view-less">Show less</button>';
      return out;
    }

    /* Draws the folder tree and selected folder. */
    function renderFiles() {
      if (!folderById(ui.folderId)) { const r = rootFolders()[0]; ui.folderId = r ? r.id : null; }

      /* --- Left: tree of folders --- */
      let list = '<div class="card-head"><h2>Folders</h2><button class="btn btn-small" data-action="new-folder" data-parent="" aria-label="New main folder">' + icon('plus') + '<span>New</span></button></div>';
      if (!state.folders.length) {
        list += '<div class="empty"><strong>Start with a course folder</strong>For example CICS 111 or MATH 173. You can add subfolders inside it later.</div>';
      } else {
        list += '<div class="folder-tree">' + folderTreeHTML('') + '</div>';
      }
      $('folderListCard').innerHTML = list;

      /* --- Right: the selected folder --- */
      const f = folderById(ui.folderId);
      if (!f) {
        $('folderDetailCard').innerHTML = '<div class="empty"><strong>No folder selected</strong>Create a folder to start uploading files.<br><button class="btn" data-action="new-folder" data-parent="">Create a folder</button></div>';
        return;
      }
      const color = rootOf(f.id).color;
      const subs = childFolders(f.id);
      const files = state.files.filter(function (x) { return x.folderId === f.id; })
        .sort(function (a, b) { return b.added.localeCompare(a.added); });

      /* Breadcrumb path: CICS 111 / Lecture slides (each earlier part is clickable) */
      const chain = [];
      let c = f, g = 0;
      while (c && g++ < 20) { chain.unshift(c); c = c.parentId ? folderById(c.parentId) : null; }
      const crumbs = chain.length > 1 ? '<nav class="crumbs" aria-label="Folder path">' + chain.map(function (x, i) {
        return i < chain.length - 1
          ? '<button class="crumb" data-action="select-folder" data-id="' + esc(x.id) + '">' + esc(x.name) + '</button><span class="sep">/</span>'
          : '<span class="crumb-current">' + esc(x.name) + '</span>';
      }).join('') + '</nav>' : '';

      const canAddSub = folderDepth(f.id) < APP_SETTINGS.MAX_FOLDER_DEPTH - 1;
      let html = crumbs + '<div class="card-head folder-detail-head"><div class="folder-title ' + (f.parentId ? 'is-sub' : 'is-main') + '" style="--c:' + color + '">' +
        (f.parentId ? '<span class="fold-mini">' + icon('folder') + '</span>' : '<span class="fold-tile big">' + icon('folder') + '</span>') +
        '<div><h2>' + esc(f.name) + '</h2><span class="kind">' + (f.parentId ? 'Subfolder in ' + esc(folderById(f.parentId) ? folderById(f.parentId).name : '') : 'Main folder') + '</span></div></div>' +
        '<div class="head-actions"><span class="hint">' + files.length + (files.length === 1 ? ' file here' : ' files here') + '</span>' +
        (canAddSub ? '<button class="btn btn-ghost btn-small" data-action="new-folder" data-parent="' + esc(f.id) + '">' + icon('plus') + '<span>New subfolder</span></button>' : '') +
        (LAUNCH.grades ? '<button class="btn btn-small folder-header-grade-btn" data-action="open-grades" data-id="' + esc(rootOf(f.id).id) + '">' + icon('chart') + '<span>Grades</span></button>' : '') +
        '</div></div>';

      if (subs.length) {
        html += '<p class="sub-label">Subfolders</p><div class="subfolders">' + subs.map(function (sf) {
          return '<button class="subfolder" style="--c:' + color + '" data-action="select-folder" data-id="' + esc(sf.id) + '">' + icon('folder') +
            '<span class="name">' + esc(sf.name) + '</span><span class="num">' + fileCountDeep(sf.id) + '</span></button>';
        }).join('') + '</div>';
      }

      html += '<div class="dropzone" data-action="pick-files" tabindex="0" role="button" aria-label="Upload files to ' + esc(folderPath(f.id)) + '">' +
        icon('upload') + '<strong>Drop files here or click to choose</strong>' +
        '<span>They will be added to ' + esc(folderPath(f.id)) + '</span>' +
            '<span class="dz-tip">Tip: PDFs, PPTX slides, images and text open inside the app. Word and Excel files are download-only.</span></div>';

      if (!files.length) {
        html += '<div class="empty" style="margin-top:14px"><strong>No files in this folder yet</strong>' + (subs.length ? 'Open a subfolder above, or upload here.' : 'Upload lecture slides, notes, or readings.') + '</div>';
      } else {
        html += '<ul style="margin-top:14px">' + files.map(function (x) {
          return '<li class="file-row"><span class="file-ext">' + esc(fileExt(x.name)) + '</span>' +
            '<div class="file-info"><strong title="' + esc(x.name) + '">' + esc(x.name) + '</strong>' +
            '<span>' + formatSize(x.size) + ', added ' + esc(new Date(x.added).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })) + (x.stored === false ? ', contents not saved' : '') + (downloadOnlyKind(x.name) ? ' <b class="dl-only">Download only</b>' : '') + '</span></div>' +
            '<button class="icon-btn" data-action="view-file" data-id="' + esc(x.id) + '" aria-label="View ' + esc(x.name) + '">' + icon('eye') + '</button>' +
            '<button class="icon-btn danger" data-action="remove-file" data-id="' + esc(x.id) + '" aria-label="Remove ' + esc(x.name) + '">' + icon('trash') + '</button></li>';
        }).join('') + '</ul>';
      }
      $('folderDetailCard').innerHTML = html;
    }

    /* Adds files to a folder and saves them in IndexedDB. */
    function handleFiles(fileList, folderId) {
      const folder = folderById(folderId);
      if (!folder) { toast('Create a folder first, then upload.'); return; }
      const files = Array.prototype.slice.call(fileList || []);
      if (!files.length) return;

      /* Skip files bigger than the limit in APP_SETTINGS.MAX_FILE_BYTES */
      const tooBig = files.filter(function (f) { return f.size > APP_SETTINGS.MAX_FILE_BYTES; });
      const okFiles = files.filter(function (f) { return f.size <= APP_SETTINGS.MAX_FILE_BYTES; });
      if (tooBig.length) toast(tooBig[0].name + ' is bigger than ' + formatSize(APP_SETTINGS.MAX_FILE_BYTES) + ' and was skipped.');
      if (!okFiles.length) return;

      Promise.all(okFiles.map(function (file) {
        const rec = { id: uid(), folderId: folderId, name: file.name, size: file.size, type: file.type || '', added: new Date().toISOString(), stored: true };
        return putFileBlob(rec.id, file).then(function (saved) { rec.stored = saved; return rec; });
      })).then(function (recs) {
        recs.forEach(function (r) { state.files.push(r); });
        saveState();
        recs.forEach(function (r) { track('file_added', { type: analyticsFileType(r) }); });
        if (recs.length) trackFirstItemAdded();
        const unsaved = recs.filter(function (r) { return !r.stored; }).length;
            const noPreview = recs.filter(function (r) { return downloadOnlyKind(r.name); });
        if (unsaved) toast(unsaved + (unsaved === 1 ? ' file' : ' files') + ' couldn\u2019t be saved on this device and will only last until you close the page.');
        else if (noPreview.length) toast(downloadOnlyKind(noPreview[0].name) + ' files can\u2019t be previewed here. Export to PDF to read them inside StudyDesk.');
            else if (!tooBig.length) toast(recs.length + (recs.length === 1 ? ' file' : ' files') + ' added to ' + folderPath(folderId));
        renderAll();
      });
    }

    /* Detects file type from its MIME type or extension. */
    function guessMime(f, blob) {
      const t = String(f.type || blob.type || '').toLowerCase();
      if (t && t !== 'application/octet-stream') return t;
      const ext = (f.name.split('.').pop() || '').toLowerCase();
      const map = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp',
        mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg',
        txt: 'text/plain', md: 'text/plain', csv: 'text/plain', json: 'text/plain' };
      return map[ext] || t;
    }

    /* Use the page viewer for mobile PDFs. */
    function canShowPdfInline() {
      return !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && navigator.pdfViewerEnabled !== false;
    }

    /* Loads the PDF reader library the first time it is needed (needs internet once). */
    function loadPdfJs() {
      if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
      return new Promise(function (resolve, reject) {
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
        s.onload = function () {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
          resolve(window.pdfjsLib);
        };
        s.onerror = reject;
        document.head.appendChild(s);
      });
    }

    /* Draws every page of a PDF as pictures inside the pop-up. */
    async function renderPdfPages(blob, body) {
      const lib = await loadPdfJs();
      const pdf = await lib.getDocument({ data: await blob.arrayBuffer() }).promise;
      body.innerHTML = '<div class="pdf-pages"></div>';
      const wrap = body.firstChild;
      const cssWidth = Math.max(240, Math.min(body.clientWidth || 600, 900) - 16);
      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: (cssWidth / base.width) * (window.devicePixelRatio || 1) });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width; canvas.height = vp.height;
        canvas.style.width = cssWidth + 'px';
        wrap.appendChild(canvas);
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
      }
    }

    function disposePptxViewer() {
      pptxRenderRequest++;
      if (activePptxViewer) {
        activePptxViewer.destroy();
        activePptxViewer = null;
      }
      activeViewerPptxFileId = null;
      $('pptxPreviewUsage').hidden = true;
    }

    function registerPptxPreview(fileId, passActive) {
      const openedIds = state.settings.pptxPreviewedFileIds;
      if (openedIds.indexOf(fileId) !== -1) return true;
      if (!passActive && openedIds.length >= FREE_PPTX_PREVIEWS) return false;
      // Re-importing a file creates a new ID and may reset its count; this is accepted.
      openedIds.push(fileId);
      saveState();
      return true;
    }

    function fileObjectUrl(file, blob) {
      if (!blobUrls[file.id]) {
        const type = guessMime(file, blob);
        blobUrls[file.id] = URL.createObjectURL(type ? new Blob([blob], { type: type }) : blob);
      }
      return blobUrls[file.id];
    }

    function updatePptxPreviewUsage() {
      const usage = $('pptxPreviewUsage');
      const file = activeViewerPptxFileId && state.files.find(function (item) { return item.id === activeViewerPptxFileId; });
      if (!file || !isPptxFile(file.name) || supportPassRuntime.active) {
        usage.hidden = true;
        return;
      }
      usage.textContent = 'Free previews: ' + state.settings.pptxPreviewedFileIds.length + ' of ' + FREE_PPTX_PREVIEWS + ' used';
      usage.hidden = false;
    }

    function downloadPptxFromLimit() {
      const file = state.files.find(function (item) { return item.id === pptxLimitFileId; });
      const url = pptxLimitFileId && blobUrls[pptxLimitFileId];
      if (!file || !url) {
        toast('Re-add this file to download it.');
        return;
      }
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      $('pptxPreviewLimitDialog').close();
    }

    async function getPptxPreviewPass() {
      const fileId = pptxLimitFileId;
      $('pptxPreviewLimitDialog').close();
      try {
        if (await window.requirePass('PowerPoint viewer') && fileId) openFileViewer(fileId);
      } catch (error) {
        console.error('StudyDesk could not verify the Support Pass for PowerPoint preview.', error);
        toast('Could not verify the Support Pass. Try again.');
      }
    }

    async function renderPptxPreview(blob, body, requestId) {
      const renderer = await import('./vendor/pptx-renderer/renderer.browser.es.js');
      if (requestId !== pptxRenderRequest) return;
      const viewer = await renderer.PptxViewer.open(await blob.arrayBuffer(), body, {
        zipLimits: renderer.RECOMMENDED_ZIP_LIMITS,
        externalMedia: 'block',
        lazySlides: true,
        lazyMedia: true,
        listOptions: { windowed: true, initialSlides: 2, batchSize: 4 },
        scrollContainer: body
      });
      if (requestId !== pptxRenderRequest) {
        viewer.destroy();
        return;
      }
      activePptxViewer = viewer;
    }

    /* Opens a saved file in the viewer when its type is supported. */
    async function openFileViewer(id) {
      const f = state.files.find(function (x) { return x.id === id; });
      if (!f) return;
      let pptxBlob = null;
      if (isPptxFile(f.name) && state.settings.pptxPreviewedFileIds.indexOf(id) === -1) {
        try {
          pptxBlob = await getFileBlob(id);
        } catch (error) {
          console.error('StudyDesk could not read this PowerPoint file.', error);
          toast('Could not read this PowerPoint file. Try again.');
          return;
        }
        if (pptxBlob) {
          let passActive;
          try {
            passActive = await hasPass();
          } catch (error) {
            console.error('StudyDesk could not verify the Support Pass for PowerPoint preview.', error);
            toast('Could not verify the Support Pass. Try again.');
            return;
          }
          if (!registerPptxPreview(id, passActive)) {
            fileObjectUrl(f, pptxBlob);
            pptxLimitFileId = id;
            $('pptxPreviewLimitDialog').showModal();
            return;
          }
        }
      }
      disposePptxViewer();
      const requestId = pptxRenderRequest;
      $('viewerTitle').textContent = f.name;
      $('viewerMeta').textContent = folderPath(f.folderId) + ', ' + formatSize(f.size);
      const body = $('viewerBody');
      const dl = $('viewerDownload');
      dl.innerHTML = '';
      body.innerHTML = '<div class="viewer-note">Loading\u2026</div>';
      activeViewerPptxFileId = isPptxFile(f.name) ? id : null;
      $('viewerDialog').showModal();
      updatePptxPreviewUsage();

      (pptxBlob ? Promise.resolve(pptxBlob) : getFileBlob(id)).then(function (blob) {
        if (requestId !== pptxRenderRequest) return;
        if (!blob) {
          body.innerHTML = '<div class="viewer-note">Re-add this file to open it.</div>';
          return;
        }
        track('file_opened', { type: analyticsFileType(f) });
        const type = guessMime(f, blob);
        /* Set the MIME type so the browser can preview the file. */
        const src = fileObjectUrl(f, blob);
        const previewable = /^(image|video|audio)\//.test(type) || type === 'application/pdf';
        dl.innerHTML = (previewable ? '<a class="btn btn-ghost" target="_blank" rel="noopener" href="' + esc(src) + '">Open</a> ' : '') +
          '<a class="btn btn-ghost" download="' + esc(f.name) + '" href="' + esc(src) + '">Download</a>';
        if (type.indexOf('image/') === 0) {
          body.innerHTML = '<img alt="' + esc(f.name) + '" src="' + esc(src) + '">';
        } else if (type.indexOf('video/') === 0) {
          body.innerHTML = '<video controls playsinline src="' + esc(src) + '"></video>';
        } else if (type.indexOf('audio/') === 0) {
          body.innerHTML = '<audio controls src="' + esc(src) + '"></audio>';
        } else if (type === 'application/pdf') {
          if (canShowPdfInline()) {
            body.innerHTML = '<iframe title="' + esc(f.name) + '" src="' + esc(src) + '"></iframe>';
          } else {
            body.innerHTML = '<div class="viewer-note">Loading PDF\u2026</div>';
            renderPdfPages(blob, body).catch(function () {
              body.innerHTML = '<div class="viewer-note">Couldn\u2019t show this PDF here (the PDF viewer needs internet the first time). Use Open or Download.</div>';
            });
          }
        } else if (type.indexOf('text/') === 0 || /\.(txt|md|csv|json)$/.test(f.name.toLowerCase())) {
          blobToText(blob).then(function (t) {
            body.innerHTML = '<pre>' + esc(t.slice(0, 20000)) + (t.length > 20000 ? '\n\n(Preview shortened)' : '') + '</pre>';
          }).catch(function () {
            body.innerHTML = '<div class="viewer-note">Couldn\u2019t show a preview. Use Download to open it.</div>';
          });
        } else if (isPptxFile(f.name)) {
          body.innerHTML = '<div class="viewer-note">Preparing PowerPoint preview\u2026</div>';
          renderPptxPreview(blob, body, requestId).catch(function (error) {
            if (requestId !== pptxRenderRequest) return;
            console.error('StudyDesk could not render this PowerPoint file.', error);
            body.innerHTML = '<div class="viewer-note">Couldn\u2019t preview this PowerPoint file. It may be damaged or use unsupported features. Use Download to open the original file.</div>';
          });
        } else {
          body.innerHTML = noPreviewNote(f.name);
        }
      }).catch(function (error) {
        if (requestId !== pptxRenderRequest) return;
        console.error('StudyDesk could not read this file.', error);
        body.innerHTML = '<div class="viewer-note">Couldn\u2019t read this file. Try uploading it again.</div>';
      });
    }

    /* Reads a file as text (for the .txt/.md/.csv preview). */
    function blobToText(blob) {
      return new Promise(function (resolve, reject) {
        const r = new FileReader();
        r.onload = function () { resolve(String(r.result)); };
        r.onerror = reject;
        r.readAsText(blob);
      });
    }

    /* Reads a file as a "data:" link (used when packing small files into a backup). */
    function blobToDataURL(blob) {
      return new Promise(function (resolve, reject) {
        const r = new FileReader();
        r.onload = function () { resolve(String(r.result)); };
        r.onerror = reject;
        r.readAsDataURL(blob);
      });
    }

    /* Builds folder destination options. */
    function folderParentOptions(selected) {
      let out = '<option value=""' + (!selected ? ' selected' : '') + '>Main folder (top level)</option>';
      (function walk(pid) {
        childFolders(pid).forEach(function (f) {
          if (folderDepth(f.id) < APP_SETTINGS.MAX_FOLDER_DEPTH - 1) {
            out += '<option value="' + esc(f.id) + '"' + (f.id === selected ? ' selected' : '') + '>Inside: ' + esc(folderPath(f.id)) + '</option>';
          }
          walk(f.id);
        });
      })('');
      return out;
    }

    /* Updates the pop-up title and hides the color choice when making a subfolder
       (subfolders use their main folder's color). */
    function syncFolderModal() {
      const isSub = !!$('folderParent').value;
      $('folderColorField').hidden = isSub;
      $('folderDlgTitle').textContent = isSub ? 'New subfolder' : 'New main folder';
    }

    /* Opens the folder dialog, optionally inside a parent. */
    function openFolderModal(parentId) {
      $('folderForm').reset();
      $('folderError').textContent = '';
      $('folderParent').innerHTML = folderParentOptions(parentId || '');
      const used = rootFolders().map(function (f) { return f.color; });
      const pick = APP_SETTINGS.FOLDER_COLORS.find(function (c) { return used.indexOf(c) === -1; }) || APP_SETTINGS.FOLDER_COLORS[0];
      $('folderColors').innerHTML = APP_SETTINGS.FOLDER_COLORS.map(function (c, i) {
        return '<label><input type="radio" name="fcolor" value="' + c + '" ' + (c === pick ? 'checked' : '') + ' aria-label="Color ' + (i + 1) + '"><span class="dot" style="--c:' + c + '"></span></label>';
      }).join('');
      syncFolderModal();
      $('folderDialog').showModal();
      $('folderName').focus();
    }

    /* Saves the new folder from the pop-up. */
    function saveFolder(e) {
      e.preventDefault();
      const name = $('folderName').value.trim();
      const parentId = $('folderParent').value;
      const err = $('folderError');
      if (!name) { err.textContent = 'Enter a folder name, such as ' + (parentId ? 'Lecture slides.' : 'CICS 111.'); return; }
      if (state.folders.some(function (f) { return (f.parentId || '') === parentId && f.name.toLowerCase() === name.toLowerCase(); })) {
        err.textContent = 'There is already a folder called ' + name + ' here.'; return;
      }
      const checked = document.querySelector('input[name="fcolor"]:checked');
      const color = parentId ? rootOf(parentId).color : (checked ? checked.value : APP_SETTINGS.FOLDER_COLORS[0]);
      const folder = { id: uid(), name: name, color: color, parentId: parentId, credits: '', gradeParts: [] };
      state.folders.push(folder);
      ui.folderId = folder.id;
      expandPathTo(folder.id);   // open the parent so the new subfolder is visible
      saveState();
      $('folderDialog').close();
      if (ui.view !== 'files') showView('files'); else renderAll();
      toast((parentId ? 'Subfolder created: ' : 'Folder created: ') + name);
    }

    /* Deletes a folder, everything inside it, and its files (after confirming).
       Deadlines for a deleted course are kept and shown as General. */
    function deleteFolder(id) {
      const f = folderById(id);
      if (!f) return;
      const ids = descendantIds(id);
      const fileN = state.files.filter(function (x) { return ids.indexOf(x.folderId) > -1; }).length;
      const subN = ids.length - 1;
      const msg = 'This removes the folder' + (subN ? ', its ' + subN + (subN === 1 ? ' subfolder' : ' subfolders') : '') +
        ' and ' + fileN + (fileN === 1 ? ' file' : ' files') + '.' + (f.parentId ? '' : ' Deadlines for this course are kept and shown as General.');
      askConfirm('Delete ' + f.name + '?', msg, 'Delete folder', function () {
        state.files.filter(function (x) { return ids.indexOf(x.folderId) > -1; }).forEach(function (x) { discardFile(x.id); });
        state.files = state.files.filter(function (x) { return ids.indexOf(x.folderId) === -1; });
        state.deadlines.forEach(function (d) { if (ids.indexOf(d.course) > -1) d.course = ''; });
        state.folders = state.folders.filter(function (x) { return ids.indexOf(x.id) === -1; });
        if (ids.indexOf(ui.folderId) > -1) ui.folderId = f.parentId || null;
        saveState(); renderAll(); toast('Folder deleted');
      });
    }

    /* Removes one file (after confirming). */
    function removeFile(id) {
      const f = state.files.find(function (x) { return x.id === id; });
      if (!f) return;
      askConfirm('Remove this file?', f.name + ' will be removed from ' + folderPath(f.folderId) + '.', 'Remove file', function () {
        discardFile(id);
        state.files = state.files.filter(function (x) { return x.id !== id; });
        saveState(); renderAll(); toast('File removed');
      });
    }

    /* Fully removes one file: its saved contents in IndexedDB and its preview link. */
    function discardFile(id) {
      if (blobUrls[id]) { URL.revokeObjectURL(blobUrls[id]); delete blobUrls[id]; }
      deleteFileBlob(id);
    }

    /* Frees every preview link (used before clearing or restoring all data). */
    function releaseAllPreviews() {
      Object.keys(blobUrls).forEach(function (id) { URL.revokeObjectURL(blobUrls[id]); delete blobUrls[id]; });
    }


    /* I. Calendar */

    /* Draws the month grid and the list of that month's deadlines. */
    function renderCalendar() {
      const y = ui.cal.y, m = ui.cal.m;
      const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const order = APP_SETTINGS.WEEK_STARTS_ON_MONDAY ? names.slice(1).concat(names[0]) : names;
      const first = new Date(y, m, 1);
      const offset = APP_SETTINGS.WEEK_STARTS_ON_MONDAY ? (first.getDay() + 6) % 7 : first.getDay();
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      const cellCount = Math.ceil((offset + daysInMonth) / 7) * 7;
      const today = todayStr();

      let html = '<div class="cal-head"><h2>' + esc(first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })) + '</h2>' +
        '<div class="cal-nav"><button class="btn btn-ghost btn-small" data-action="cal-today">Today</button>' +
        '<button class="icon-btn" style="border-color:var(--border)" data-action="cal-prev" aria-label="Previous month">' + icon('left') + '</button>' +
        '<button class="icon-btn" style="border-color:var(--border)" data-action="cal-next" aria-label="Next month">' + icon('right') + '</button></div></div>' +
        '<div class="cal-grid" role="grid">' + order.map(function (n) { return '<div class="cal-dow">' + n + '</div>'; }).join('');

      for (let i = 0; i < cellCount; i++) {
        const d = new Date(y, m, 1 - offset + i);
        const ds = toDateStr(d);
        const items = deadlinesOn(ds);
        const cls = ['cell'];
        if (d.getMonth() !== m) cls.push('other');
        if (ds === today) cls.push('today');
        const chips = items.slice(0, 3).map(function (it) {
          return '<span class="chip ' + (it.done ? 'is-done' : '') + '" style="--c:' + courseColor(it.course) + '" data-action="view-deadline" data-id="' + esc(it.id) + '" title="' + esc(it.title + ' (' + courseName(it.course) + ')') + '">' + esc(it.title) + '</span>';
        }).join('') + (items.length > 3 ? '<span class="more">+' + (items.length - 3) + '</span>' : '');
        html += '<div class="' + cls.join(' ') + '" tabindex="0" data-action="add-on-day" data-date="' + ds + '" aria-label="' + esc(d.toDateString()) + ', ' + items.length + ' deadlines. Press Enter to add one.">' +
          '<span class="daynum">' + d.getDate() + '</span><div class="chips">' + chips + '</div></div>';
      }
      html += '</div><p style="margin-top:10px;color:var(--text-muted);font-size:13.5px">Click any day to add a deadline. Click a deadline to edit it.</p>';
      $('calendarCard').innerHTML = html;

      /* Month list under the calendar (also the full-detail view on phones) */
      const prefix = y + '-' + pad(m + 1);
      const monthItems = sortedDeadlines().filter(function (d) { return d.date.indexOf(prefix) === 0; });
      let list = '<div class="card-head"><h2>Deadlines in ' + esc(first.toLocaleDateString(undefined, { month: 'long' })) + '</h2><span class="hint">' + monthItems.length + ' total</span></div>';
      list += monthItems.length ? '<ul>' + monthItems.map(deadlineRowHTML).join('') + '</ul>'
        : '<div class="empty"><strong>No deadlines this month</strong>Click a day on the calendar to add one.</div>';
      $('monthListCard').innerHTML = list;
    }

    /* Moves the calendar by a number of months (-1 = back, +1 = forward). */
    function shiftMonth(delta) {
      const d = new Date(ui.cal.y, ui.cal.m + delta, 1);
      ui.cal.y = d.getFullYear();
      ui.cal.m = d.getMonth();
      renderCalendar();
    }


    /* J. Deadline editing */

    /* Opens the deadline pop-up. Pass {date} to add on a day, or {id} to edit. */
    function openDeadlineModal(opts) {
      opts = opts || {};
      const editing = opts.id ? state.deadlines.find(function (d) { return d.id === opts.id; }) : null;
      ui.editingId = editing ? editing.id : null;

      $('deadlineDlgTitle').textContent = editing ? 'Edit deadline' : 'Add deadline';
      $('dlDeleteBtn').hidden = !editing;
      $('dlError').textContent = '';

      /* Course dropdown: your folders plus "General" */
      $('dlCourse').innerHTML = rootFolders().map(function (f) { return '<option value="' + esc(f.id) + '">' + esc(f.name) + '</option>'; }).join('') +
        '<option value="">General (no course)</option>';
      $('dlType').innerHTML = APP_SETTINGS.DEADLINE_TYPES.map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('');

      if (editing) {
        $('dlTitle').value = editing.title;
        $('dlCourse').value = editing.course;
        $('dlType').value = editing.type;
        $('dlDate').value = editing.date;
        $('dlTime').value = editing.time || '';
      } else {
        $('dlTitle').value = '';
        $('dlCourse').value = (ui.view === 'files' && ui.folderId && rootOf(ui.folderId)) ? rootOf(ui.folderId).id : (rootFolders()[0] ? rootFolders()[0].id : '');
        $('dlType').value = APP_SETTINGS.DEADLINE_TYPES[0];
        $('dlDate').value = opts.date || todayStr();
        $('dlTime').value = APP_SETTINGS.DEFAULT_DUE_TIME;
      }

      /* Show what's already due on that day, so you can spot clashes */
      const existing = (!editing && opts.date) ? deadlinesOn(opts.date) : [];
      $('dayList').innerHTML = existing.length
        ? '<div class="day-list"><strong>Already due on ' + esc(formatDate(opts.date)) + '</strong><ul>' +
        existing.map(function (d) { return '<li>' + esc(d.title) + ' (' + esc(courseName(d.course)) + ')' + (d.time ? ', ' + esc(formatTime(d.time)) : '') + '</li>'; }).join('') + '</ul></div>'
        : '';

      $('deadlineDialog').showModal();
      $('dlTitle').focus();
    }

    /* Validates and saves the deadline form. */
    function saveDeadline(e) {
      e.preventDefault();
      const wasEditing = !!ui.editingId;
      const title = $('dlTitle').value.trim();
      const date = $('dlDate').value;
      const err = $('dlError');
      if (!title) { err.textContent = 'Enter a title, such as Homework 3.'; $('dlTitle').focus(); return; }
      if (!date) { err.textContent = 'Choose a due date.'; $('dlDate').focus(); return; }

      const data = { title: title, course: $('dlCourse').value, type: $('dlType').value, date: date, time: $('dlTime').value };
      if (ui.editingId) {
        const d = state.deadlines.find(function (x) { return x.id === ui.editingId; });
        if (d) Object.assign(d, data);
      } else {
        state.deadlines.push(Object.assign({ id: uid(), done: false }, data));
      }
      /* Jump the calendar to the month of the saved deadline */
      const dd = parseDateStr(date);
      ui.cal.y = dd.getFullYear(); ui.cal.m = dd.getMonth();
      saveState();
      track('deadline_saved');
      if (!wasEditing) trackFirstItemAdded();
      $('deadlineDialog').close();
      renderAll();
      toast(ui.editingId ? 'Deadline updated' : 'Deadline added');
    }

    /* Ticks a deadline done / not done. */
    function toggleDeadline(id) {
      const d = state.deadlines.find(function (x) { return x.id === id; });
      if (!d) return;
      d.done = !d.done;
      saveState(); renderAll();
      if ($('viewDialog').open && ui.viewingId === id) renderViewDialog();
      toast(d.done ? 'Marked as done' : 'Marked as not done');
    }

    /* Deletes a deadline after confirming. */
    function deleteDeadline(id, closeModalFirst) {
      const d = state.deadlines.find(function (x) { return x.id === id; });
      if (!d) return;
      if (closeModalFirst) $('deadlineDialog').close();
      askConfirm('Delete this deadline?', d.title + ' (' + courseName(d.course) + ') will be removed.', 'Delete deadline', function () {
        state.deadlines = state.deadlines.filter(function (x) { return x.id !== id; });
        if ($('viewDialog').open) $('viewDialog').close();
        saveState(); renderAll(); toast('Deadline deleted');
      });
    }

    /* Ticks / unticks a weekly checklist item. It resets automatically each Monday. */
    function toggleCheck(key) {
      const wk = weekStartStr(new Date());
      state.checklist[wk] = state.checklist[wk] || {};
      state.checklist[wk][key] = !state.checklist[wk][key];
      /* Keep only the 8 most recent weeks so storage stays small */
      Object.keys(state.checklist).sort().slice(0, -8).forEach(function (k) { delete state.checklist[k]; });
      saveState(); renderAll();
    }


    /* J2. Read-only deadline view */

    /* Opens the read-only details pop-up for a deadline. */
    function openViewDialog(id) {
      if (!state.deadlines.some(function (d) { return d.id === id; })) return;
      ui.viewingId = id;
      renderViewDialog();
      if (!$('viewDialog').open) $('viewDialog').showModal();
    }

    /* Fills the details pop-up (also called again after "Mark as done"). */
    function renderViewDialog() {
      const d = state.deadlines.find(function (x) { return x.id === ui.viewingId; });
      if (!d) return;
      const info = dueInfo(d);
      const fullDate = parseDateStr(d.date).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
      $('viewDlBody').innerHTML =
        '<div class="dlg view-dl" style="--c:' + courseColor(d.course) + '">' +
        '<div class="vd-top"><span class="tag-course">' + esc(courseName(d.course)) + '</span>' +
        '<span class="badge type-' + esc(d.type.toLowerCase()) + '">' + esc(d.type) + '</span></div>' +
        '<h2 class="vd-title" id="vdTitle">' + esc(d.title) + '</h2>' +
        '<p class="vd-when due-' + info.level + '">' + esc(info.label) + '</p>' +
        '<dl class="vd-grid">' +
        '<div><dt>Due date</dt><dd>' + esc(fullDate) + '</dd></div>' +
        '<div><dt>Time</dt><dd>' + (d.time ? esc(formatTime(d.time)) : 'No time set') + '</dd></div>' +
        '<div><dt>Course</dt><dd>' + esc(courseName(d.course)) + '</dd></div>' +
        '<div><dt>Status</dt><dd>' + (d.done ? 'Completed' : 'Not done yet') + '</dd></div></dl>' +
        '<div class="dlg-actions">' +
        '<button type="button" class="btn btn-danger" data-action="delete-deadline" data-id="' + esc(d.id) + '">Delete</button>' +
        '<span class="spacer"></span>' +
        '<button type="button" class="btn btn-ghost" data-action="share-deadline" data-id="' + esc(d.id) + '">' + icon('share') + '<span>Share</span></button>' +
        '<button type="button" class="btn btn-ghost" data-action="toggle-deadline" data-id="' + esc(d.id) + '">' + (d.done ? 'Mark as not done' : 'Mark as done') + '</button>' +
        '<button type="button" class="btn" data-action="edit-deadline" data-id="' + esc(d.id) + '">' + icon('edit') + '<span>Edit</span></button>' +
        '</div>' +
        '<div class="dlg-actions" style="margin-top:10px"><button type="button" class="btn btn-ghost" style="width:100%" data-action="close-dialog">Close</button></div>' +
        '</div>';
    }


    /* K. Confirmation and reset */

    /* Shows the "Are you sure?" pop-up; runs onOk if the user confirms. */
    function askConfirm(title, message, okText, onOk) {
      $('confirmTitle').textContent = title;
      $('confirmMsg').textContent = message;
      $('confirmOk').textContent = okText || 'Delete';
      confirmCallback = onOk;
      $('confirmDialog').showModal();
    }

    /* Wipes all data (after confirming). */
    function resetAll() {
      askConfirm('Clear all data?', 'This deletes every folder, file, and deadline stored on this device. It cannot be undone.', 'Clear everything', function () {
        let legacyStorageCleared = true;
        Object.keys(LEGACY_KEYS).forEach(function (k) {
          try { localStorage.removeItem(LEGACY_KEYS[k]); } catch (e) { legacyStorageCleared = false; }
        });
        releaseAllPreviews();
        clearAllFileBlobs();                   // delete every uploaded file from IndexedDB
        kvDelete(KEY_NOTE);                    // and the quick note
        const keepSettings = state.settings;   // clearing data keeps your preferences
        state = emptyState();
        state.settings = keepSettings;
        ui.folderId = null;
        ui.expanded.clear(); saveUiPrefs();
        saveState(); renderAll();
        toast(legacyStorageCleared ? 'All data cleared' : 'Data cleared, but old browser data could not be removed');
      });
    }


    /* L. Event handling */

    /* Every clickable element carries data-action="something". This function
       looks at that name and runs the matching feature. */
    document.addEventListener('click', function (e) {
      const dlg = e.target;
      /* Clicking the dark backdrop closes a pop-up */
      if (dlg.tagName === 'DIALOG' && dlg.id !== 'welcomeDialog') { dlg.close(); return; }

      const el = e.target.closest('[data-action]');
      if (!el) return;
      const action = el.dataset.action;
      const id = el.dataset.id;

      /* Close alerts before navigating. */
      if (el.closest('#alertsDialog') && /^(view-deadline|goto-folder|nav)$/.test(el.dataset.action)) $('alertsDialog').close();

      switch (action) {
        case 'nav': showView(el.dataset.view); break;
        case 'go-alerts': openAlertsDialog(); break;
        case 'add-deadline': openDeadlineModal({ date: todayStr() }); break;
        case 'add-on-day': openDeadlineModal({ date: el.dataset.date }); break;
        case 'view-deadline': openViewDialog(id); break;
        case 'pptx-limit-download': downloadPptxFromLimit(); break;
        case 'pptx-limit-get-pass': getPptxPreviewPass(); break;
        case 'edit-deadline':
          if ($('viewDialog').open) $('viewDialog').close();   // Edit lives inside the view pop-up
          openDeadlineModal({ id: id });
          break;
        case 'install-app': showInstallPopup(); break;
        case 'settings-tab': ui.settingsTab = el.dataset.tab; renderSettings(); window.scrollTo(0, 0); break;
        case 'export-backup': exportBackup(); break;
        case 'import-backup': $('importInput').click(); break;
        case 'install-now': runInstall(); break;
        case 'install-later': $('installDialog').close(); break;
        case 'skip-name': finishWelcome(''); break;
        case 'toggle-folder': ui.folderId = id; if (childFolders(id).length) toggleExpanded(id); renderFiles(); break;
        case 'view-more': ui.more.add(id); renderFiles(); break;
        case 'view-less': ui.more.delete(id); renderFiles(); break;
        case 'open-support-pass': openSupportPassDialog(); break;
        case 'support-tab': renderSupportPassForm(el.dataset.tab); break;
        case 'select-pass-plan': selectPassPlan(el.dataset.plan); break;
        case 'pass-continue-checkout': beginPassCheckout(); break;
        case 'retry-pass-claim': claimReturnedPass(el.dataset.reference); break;
        case 'copy-pass-code': copySupportPassCode(); break;
        case 'remove-support-pass': confirmRemoveSupportPass(); break;
        case 'custom-theme':
          if (!LAUNCH.accentThemes) break;
          (function () {
            const theme = el.dataset.theme;
            if (!CUSTOM_THEMES.some(function (item) { return item.id === theme; })) return;
            state.settings.customTheme = theme;
            saveState();
            applySettings();
            renderAll();
            toast(CUSTOM_THEMES.find(function (item) { return item.id === theme; }).name + ' theme applied');
          })();
          break;
        case 'goto-widgets':
          ui.settingsTab = 'settings';
          showView('settings');
          setTimeout(function () { const c = $('widgetsCard'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
          break;
        case 'timer-toggle': toggleTimer(); break;
        case 'timer-reset': timer.running = false; timer.remaining = timer.len; renderWidgets(); break;
        case 'timer-len': timer.len = Number(el.dataset.min) * 60; timer.remaining = timer.len; timer.running = false; renderWidgets(); break;
        case 'toggle-deadline': toggleDeadline(id); break;
        case 'delete-deadline': deleteDeadline(id, false); break;
        case 'delete-from-modal': deleteDeadline(ui.editingId, true); break;
        case 'add-class': openTimetableModal({ day: el.dataset.day }); break;
        case 'edit-class': openTimetableModal({ id: id }); break;
        case 'delete-class-from-modal': deleteClass(ui.editingClassId, true); break;
        case 'tt-day': ui.ttDay = Number(el.dataset.day); renderTimetable(); break;
        case 'share-deadline': shareDeadline(id); break;
        case 'backup-export': hideBackupBanner(); exportBackup(); break;
        case 'backup-later': snoozeBackupBanner(); break;
        case 'dismiss-banner': ui.dismissed.add(id); renderBanner(); maybeShowQueuedPrompt(); break;
        case 'dismiss-dashboard-prompt': dismissDashboardPrompt(); break;
        case 'toggle-check': toggleCheck(el.dataset.key); break;
        case 'goto-folder': ui.folderId = id; showView('files'); break;
        case 'new-folder': openFolderModal(el.dataset.parent || ''); break;
        case 'select-folder': expandPathTo(id); ui.folderId = id; renderFiles(); break;
        case 'delete-folder': deleteFolder(id); break;
        case 'open-grades': openGrades(id); break;
        case 'download-grade-report': openGradeReport(); break;
        case 'print-grade-report': window.print(); break;
        case 'add-grade-part': openGradePartModal(id); break;
        case 'edit-grade-part': openGradePartModal(el.dataset.course, id); break;
        case 'grade-template':
          (function () {
            const course = folderById(id);
            if (!course || course.gradeParts.length) return;
            course.gradeParts = [
              { id: uid(), name: 'Continuous assessment', weight: 30, score: null, max: null },
              { id: uid(), name: 'Exam', weight: 70, score: null, max: null }
            ];
            saveState();
            renderGrades(course.id);
            renderAll();
          })();
          break;
        case 'delete-grade-part': deleteGradePart(); break;
        case 'add-grade-scale':
          state.settings.gradingScale.push({ letter: '', minimum: 0, points: 0 });
          saveState();
          renderSettings();
          break;
        case 'remove-grade-scale':
          state.settings.gradingScale.splice(Number(el.dataset.index), 1);
          saveState();
          renderSettings();
          break;
        case 'reset-grade-scale':
          state.settings.gradingScale = DEFAULT_SETTINGS.gradingScale.map(function (row) { return Object.assign({}, row); });
          saveState();
          renderSettings();
          toast('Grading scale reset to default');
          break;
        case 'pick-files': $('fileInput').click(); break;
        case 'view-file': openFileViewer(id); break;
        case 'remove-file': removeFile(id); break;
        case 'cal-prev': shiftMonth(-1); break;
        case 'cal-next': shiftMonth(1); break;
        case 'cal-today':
          ui.cal.y = new Date().getFullYear(); ui.cal.m = new Date().getMonth(); renderCalendar(); break;
        case 'close-dialog': el.closest('dialog').close(); break;
        case 'reset-all': resetAll(); break;
      }

    });

    /* Lets keyboard users press Enter or Space on calendar days and the upload box. */
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.cell, .dropzone')) {
        e.preventDefault();
        e.target.click();
      }
    });

    /* When files are chosen with the file picker. */
    $('fileInput').addEventListener('change', function (e) {
      handleFiles(e.target.files, ui.folderId);
      e.target.value = '';   // lets you pick the same file again later
    });
    $('viewerDialog').addEventListener('close', disposePptxViewer);
    $('pptxPreviewLimitDialog').addEventListener('close', function () { pptxLimitFileId = null; });

    /* Drag-and-drop: highlight the box and accept dropped files. */
    document.addEventListener('dragover', function (e) {
      e.preventDefault();   // stops the browser from opening a dropped file in a new tab
      const zone = e.target.closest && e.target.closest('.dropzone');
      document.querySelectorAll('.dropzone.drag-over').forEach(function (z) { if (z !== zone) z.classList.remove('drag-over'); });
      if (zone) zone.classList.add('drag-over');
    });
    document.addEventListener('dragleave', function (e) {
      const zone = e.target.closest && e.target.closest('.dropzone');
      if (zone && !zone.contains(e.relatedTarget)) zone.classList.remove('drag-over');
    });
    document.addEventListener('drop', function (e) {
      e.preventDefault();
      document.querySelectorAll('.dropzone.drag-over').forEach(function (z) { z.classList.remove('drag-over'); });
      if (e.target.closest && e.target.closest('.dropzone')) handleFiles(e.dataTransfer.files, ui.folderId);
    });

    /* Form submissions and the confirm button. */
    $('deadlineForm').addEventListener('submit', saveDeadline);
    $('timetableForm').addEventListener('submit', saveClass);
    $('ttDays').addEventListener('change', onTtDayChange);
    $('folderForm').addEventListener('submit', saveFolder);
    $('folderParent').addEventListener('change', syncFolderModal);
    $('gradePartForm').addEventListener('submit', saveGradePart);
    $('confirmOk').addEventListener('click', function () {
      $('confirmDialog').close();
      if (confirmCallback) { const cb = confirmCallback; confirmCallback = null; cb(); }
    });


    /* L3. Settings, feedback, and privacy */

    /* Applies the saved options to the running app (theme, alert timing, etc.).
       Called at start-up and every time a setting changes. */
    function applySettings() {
      const st = state.settings;
      APP_SETTINGS.URGENT_DAYS = st.urgentDays;
      APP_SETTINGS.SOON_DAYS = st.soonDays;
      APP_SETTINGS.WEEK_STARTS_ON_MONDAY = st.weekStartsMonday;
      APP_SETTINGS.DEFAULT_DUE_TIME = st.defaultTime;
      APP_SETTINGS.EXTRA_WEEKLY_TASKS = st.extraTasks;
      if (st.theme === 'system') document.documentElement.removeAttribute('data-theme');
      else document.documentElement.setAttribute('data-theme', st.theme);
      const activeCustomTheme = LAUNCH.accentThemes && CUSTOM_THEMES.some(function (theme) { return theme.id === st.customTheme; });
      if (activeCustomTheme) document.documentElement.setAttribute('data-accent', st.customTheme);
      else document.documentElement.removeAttribute('data-accent');
    }

    /* Saves one changed setting, then refreshes the app. */
    function saveSetting(key, val) {
      const st = state.settings;
      switch (key) {
        case 'name': st.name = String(val).trim().slice(0, 40); st.askedName = true; break;
        case 'theme':
          st.theme = ['light', 'dark', 'system'].indexOf(val) > -1 ? val : 'system';
          break;
        case 'urgentDays':
          st.urgentDays = Number(val);
          if (st.soonDays < st.urgentDays) st.soonDays = st.urgentDays;   // keep "soon" at least as long as "urgent"
          break;
        case 'soonDays':
          st.soonDays = Number(val);
          if (st.urgentDays > st.soonDays) st.urgentDays = st.soonDays;
          break;
        case 'weekStart': st.weekStartsMonday = (val === 'monday'); break;
        case 'defaultTime': st.defaultTime = val || DEFAULT_SETTINGS.defaultTime; break;
        case 'extraTasks':
          st.extraTasks = String(val).split('\n').map(function (t) { return t.trim().slice(0, 80); }).filter(Boolean).slice(0, 10);
          break;
        default: return;
      }
      saveState();
      applySettings();
      renderAll();
      toast('Settings saved');
    }

    function saveGradingScale() {
      const scale = [];
      const rows = document.querySelectorAll('.grade-scale-row');
      rows.forEach(function (row) {
        const letter = row.querySelector('[data-grade-letter]');
        const minimum = row.querySelector('[data-grade-minimum]');
        const points = row.querySelector('[data-grade-points]');
        if (!letter) return;
        const minValue = parseFloat(minimum.value);
        const pointValue = parseFloat(points.value);
        scale.push({
          letter: letter.value.trim(),
          minimum: Number.isFinite(minValue) ? Math.max(0, Math.min(100, minValue)) : 0,
          points: Number.isFinite(pointValue) ? Math.max(0, pointValue) : 0
        });
      });
      state.settings.gradingScale = scale;
      saveState();
      renderAll();
    }

    /* Listens for changes on any control marked with data-setting="...". */
    document.addEventListener('change', function (e) {
      const el = e.target.closest ? e.target.closest('[data-setting]') : null;
      if (el) saveSetting(el.dataset.setting, el.value);
      const sw = e.target.closest ? e.target.closest('[data-widget]') : null;
      if (sw) toggleWidget(sw.dataset.widget, sw.checked);
      const credit = e.target.closest ? e.target.closest('[data-grade-credit]') : null;
      if (credit) {
        const course = folderById(credit.dataset.gradeCredit);
        if (course) {
          const value = credit.value === '' ? '' : Number(credit.value);
          course.credits = Number.isFinite(value) && value >= 0 ? value : '';
          saveState();
          renderAll();
          renderGrades(course.id);
        }
      }
      const scaleLetter = e.target.closest ? e.target.closest('[data-grade-letter], [data-grade-minimum], [data-grade-points]') : null;
      if (scaleLetter) saveGradingScale();
      const needPick = e.target.closest ? e.target.closest('[data-grade-need-part]') : null;
      if (needPick) updateGradeNeed(needPick.dataset.gradeNeedPart);
    });

    document.addEventListener('input', function (e) {
      const target = e.target.closest ? e.target.closest('[data-grade-target]') : null;
      if (target) updateGradeNeed(target.dataset.gradeTarget);
      const pick = e.target.closest ? e.target.closest('[data-grade-need-part]') : null;
      if (pick) updateGradeNeed(pick.dataset.gradeNeedPart);
    });

    /* Draws the Settings page: the tab bar plus whichever tab is open. */
    function renderSettings() {
      const tabs = [['settings', 'Settings'], ['feedback', 'Feedback'], ['privacy', 'Privacy policy']];
      const tab = ui.settingsTab;
      let html = '<div class="tabs" role="tablist">' + tabs.map(function (t) {
        return '<button class="tab" role="tab" aria-selected="' + (t[0] === tab) + '" data-action="settings-tab" data-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>';
      html += tab === 'feedback' ? feedbackHTML() : (tab === 'privacy' ? privacyHTML() : settingsHTML());
      html += '<p class="settings-copyright">&copy; 2026 StudyDesk. all rights reserved</p>';
      $('settingsArea').innerHTML = html;
    }

    /* One row in the settings list: label + hint on the left, control on the right. */
    function setRow(label, hint, control, stack) {
      return '<div class="set-row' + (stack ? ' stack' : '') + '"><div class="set-text"><strong>' + label + '</strong>' + (hint ? '<span>' + hint + '</span>' : '') + '</div><div class="set-ctl">' + control + '</div></div>';
    }

    /* Course grades */
    function openGrades(courseId) {
      if (!LAUNCH.grades) return;
      const course = folderById(courseId);
      if (!course) return;
      renderGrades(courseId);
      if (!$('gradesDialog').open) $('gradesDialog').showModal();
    }

    function renderGrades(courseId) {
      if (!LAUNCH.grades) return;
      const course = folderById(courseId);
      if (!course) return;
      const standing = courseStanding(course);
      const totalWeight = course.gradeParts.reduce(function (sum, part) { return sum + Number(part.weight || 0); }, 0);
      const pct = standing.percentage === null ? null : Math.max(0, Math.min(100, standing.percentage));
      const grade = pct === null ? null : gradeForPercentage(pct);
      const unscored = course.gradeParts.filter(function (part) { return !scoredPart(part); });
      const reportLocked = !supportPassRuntime.active;

      let html = '<div class="dlg grades-dlg" style="--c:' + course.color + '">' +
        '<div class="grades-head"><div><h2>' + esc(course.name) + ' Grades</h2><p class="hint">Check these weights against your course outline.</p></div>' +
        '<div class="grades-head-actions"><button type="button" class="btn btn-ghost btn-small" data-action="download-grade-report" aria-label="Download grade report' + (reportLocked ? ', requires a Support Pass' : '') + '">' + icon('download') + '<span>Download grade report</span>' +
        (reportLocked ? passLockMarker() : '') + '</button><button type="button" class="btn btn-ghost btn-small" data-action="close-dialog">Close</button></div></div>' +
        '<div class="grade-grid">' +
        '<div class="card"><div class="card-head"><h2>Current standing</h2>' + (grade ? '<span class="badge type-project">' + esc(grade.letter) + (grade.points !== null ? ' · ' + grade.points + ' pts' : '') + '</span>' : '') + '</div>' +
        '<div class="grade-standing">' + (pct === null ? '<strong>No marks entered</strong>' : '<strong>' + pct.toFixed(1) + '%</strong>' +
          (grade && grade.range ? '<span class="grade-current-result"> = ' + esc(grade.letter) + ' (' + esc(grade.range) + ')</span>' : '')) + '</div>' +
        '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + (pct === null ? 0 : Math.round(pct)) + '"><div style="width:' + (pct === null ? 0 : Math.round(pct)) + '%"></div></div>' +
        '<p class="hint grade-mark-count">' + standing.scored + ' of ' + standing.total + ' marks earned</p></div>' +
        '<div class="card"><div class="card-head"><h2>Course details</h2></div>' +
        '<label class="field"><span>Credits</span><input type="number" min="0" step="0.5" data-grade-credit="' + esc(course.id) + '" value="' + (course.credits === '' ? '' : esc(course.credits)) + '" placeholder="e.g. 3"></label>' +
        '<p class="grade-total">Total weight: <strong>' + Number(totalWeight).toFixed(1) + '%</strong></p>' +
        (course.gradeParts.length > 0 && Math.abs(totalWeight - 100) > 0.01 ? '<p class="hint grade-warning">The total weight is not 100%.</p>' : '') + '</div>' +
        '</div>';

      html += '<div class="card grade-parts-card"><div class="card-head"><h2>Grade parts</h2><button type="button" class="btn btn-small" data-action="add-grade-part" data-id="' + esc(course.id) + '">Add a part</button></div>';
      if (!course.gradeParts.length) {
        html += '<div class="empty"><strong>No grade parts yet</strong>Add your assessment parts, or start with the usual split.<br>' +
          '<button type="button" class="btn btn-ghost btn-small" data-action="grade-template" data-id="' + esc(course.id) + '" style="margin-top:10px">Start from template</button></div>';
      } else {
        html += '<div class="grade-parts">' + course.gradeParts.map(function (part) {
          const hasScore = scoredPart(part);
          return '<button type="button" class="grade-part" data-action="edit-grade-part" data-course="' + esc(course.id) + '" data-id="' + esc(part.id) + '">' +
            '<span><strong>' + esc(part.name) + '</strong><small>' + Number(part.weight).toFixed(1) + '% weight</small></span>' +
            '<span class="grade-part-score">' + (hasScore ? esc(Number(part.score).toFixed(1)) + ' / ' + esc(Number(part.max).toFixed(1)) : '<span class="btn btn-ghost btn-small">Add score</span>') + '</span></button>';
        }).join('') + '</div>';
      }
      html += '</div>';

      html += '<div class="card grade-target-card"><div class="card-head"><h2>What do I need?</h2></div>' +
        '<label class="field"><span>Target percentage</span><input type="number" min="0" max="100" step="0.1" data-grade-target="' + esc(course.id) + '" placeholder="e.g. 70"></label>';
      if (unscored.length > 1) {
        html += '<label class="field"><span>Calculate for</span><select data-grade-need-part="' + esc(course.id) + '">' +
          '<option value="">Choose an unscored part</option>' + unscored.map(function (part) {
            return '<option value="' + esc(part.id) + '">' + esc(part.name) + '</option>';
          }).join('') + '</select></label>';
      }
      html += '<p class="grade-result" id="gradeNeedResult" data-course="' + esc(course.id) + '"></p></div>' +
        '</div>';
      $('gradesBody').innerHTML = html;
    }

    function updateGradeReportButton() {
      if (!LAUNCH.grades) return;
      const button = document.querySelector('#gradesBody [data-action="download-grade-report"]');
      if (!button) return;
      const locked = !supportPassRuntime.active;
      button.setAttribute('aria-label', 'Download grade report' + (locked ? ', requires a Support Pass' : ''));
      const marker = button.querySelector('.pass-lock');
      if (locked && !marker) button.insertAdjacentHTML('beforeend', passLockMarker());
      if (!locked && marker) marker.remove();
    }

    async function openGradeReport() {
      if (!LAUNCH.grades) return;
      if (!(await window.requirePass('PDF grade report'))) return;
      const gpa = semesterGPA();
      const scale = sortedGradeScaleRows(false);
      const courses = rootFolders();
      const gpaCourseCount = gpa ? gpa.courseCount : 0;
      const today = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
      const studentName = String(state.settings.name || '').trim();
      const courseRows = courses.map(function (course) {
        const standing = courseStanding(course);
        const percentage = standing.percentage;
        const grade = percentage === null ? null : gradeForPercentage(percentage);
        const credits = course.credits === '' || course.credits === null || course.credits === undefined ?
          'Not set' : (Number.isFinite(Number(course.credits)) ? String(Number(course.credits)) : 'Not set');
        return '<tr><th scope="row">' + esc(course.name) + '</th><td>' + esc(credits) + '</td><td>' +
          (percentage === null ? 'No scores' : esc(percentage.toFixed(1) + '%')) + '</td><td>' +
          (grade && grade.letter ? esc(grade.letter) : '\u2014') + '</td><td>' +
          (grade && Number.isFinite(grade.points) ? esc(Number(grade.points).toFixed(2)) : '\u2014') + '</td></tr>';
      }).join('');
      const scaleRows = scale.map(function (row) {
        return '<tr><th scope="row">' + esc(row.letter) + '</th><td>' + esc(gradeRangeForRow(row, scale)) + '</td><td>' +
          esc(Number(row.points).toFixed(2)) + '</td></tr>';
      }).join('');
      $('gradeReportBody').innerHTML =
        '<div class="grade-report">' +
        '<div class="grade-report-actions"><button type="button" class="btn btn-ghost btn-small" data-action="close-dialog">Close</button>' +
        '<button type="button" class="btn btn-small" data-action="print-grade-report">' + icon('download') + '<span>Print / Save as PDF</span></button></div>' +
        '<header class="grade-report-header"><h1 id="gradeReportTitle">Grade report</h1>' +
        (studentName ? '<p class="grade-report-student">' + esc(studentName) + '</p>' : '') +
        '<p>' + esc(today) + '</p></header>' +
        '<section><h2>Courses</h2><table class="grade-report-table"><thead><tr><th scope="col">Course</th><th scope="col">Credits</th><th scope="col">Percentage</th><th scope="col">Letter grade</th><th scope="col">Grade points</th></tr></thead>' +
        '<tbody>' + (courseRows || '<tr><td colspan="5">No courses yet.</td></tr>') + '</tbody></table>' +
        '<p class="grade-report-note">Courses with no scored marks or 0/missing credits are excluded from GPA.</p></section>' +
        '<section class="grade-report-gpa"><h2>Semester GPA</h2><strong>' + (gpa ? gpa.points.toFixed(2) : '\u2014') + '</strong>' +
        '<p>Based on ' + gpaCourseCount + ' ' + (gpaCourseCount === 1 ? 'course' : 'courses') + '</p></section>' +
        '<section><h2>Grading scale</h2><table class="grade-report-table grade-report-scale"><thead><tr><th scope="col">Letter grade</th><th scope="col">Percentage range</th><th scope="col">Grade points</th></tr></thead>' +
        '<tbody>' + (scaleRows || '<tr><td colspan="3">No grading scale set.</td></tr>') + '</tbody></table></section>' +
        '<footer class="grade-report-footer">Generated with StudyDesk. Figures are estimates: check your university&#39;s official records.</footer></div>';
      if (!$('gradeReportDialog').open) $('gradeReportDialog').showModal();
    }

    function openGradePartModal(courseId, partId) {
      const course = folderById(courseId);
      if (!course) return;
      const part = partId ? course.gradeParts.find(function (p) { return p.id === partId; }) : null;
      $('gradePartDlgTitle').textContent = part ? 'Edit grade part' : 'Add grade part';
      $('gpCourse').value = courseId;
      $('gpPart').value = part ? part.id : '';
      $('gpName').value = part ? part.name : '';
      $('gpWeight').value = part ? part.weight : '';
      $('gpScore').value = part && scoredPart(part) ? part.score : '';
      $('gpMax').value = part && scoredPart(part) ? part.max : '';
      $('gpDeleteBtn').hidden = !part;
      $('gpError').textContent = '';
      if (!$('gradePartDialog').open) $('gradePartDialog').showModal();
    }

    function saveGradePart(e) {
      e.preventDefault();
      const course = folderById($('gpCourse').value);
      if (!course) return;
      const name = $('gpName').value.trim();
      const weight = Number($('gpWeight').value);
      const scoreRaw = $('gpScore').value.trim();
      const maxRaw = $('gpMax').value.trim();
      if (!name) { $('gpError').textContent = 'Enter a name.'; return; }
      if (!Number.isFinite(weight) || weight < 0) { $('gpError').textContent = 'Enter a valid weight.'; return; }
      if (scoreRaw && !maxRaw) { $('gpError').textContent = 'Enter the maximum score before saving.'; return; }
      if (!scoreRaw && maxRaw) { $('gpError').textContent = 'Enter both score and max, or leave both empty.'; return; }
      const score = scoreRaw ? Number(scoreRaw) : null;
      const max = maxRaw ? Number(maxRaw) : null;
      if ((score !== null && (!Number.isFinite(score) || score < 0)) || (max !== null && (!Number.isFinite(max) || max <= 0))) {
        $('gpError').textContent = 'Enter a valid score and max.';
        return;
      }
      const partId = $('gpPart').value;
      if (partId) {
        const part = course.gradeParts.find(function (p) { return p.id === partId; });
        if (part) Object.assign(part, { name: name.slice(0, 80), weight: weight, score: score, max: max });
      } else {
        course.gradeParts.push({ id: uid(), name: name.slice(0, 80), weight: weight, score: score, max: max });
      }
      saveState();
      $('gradePartDialog').close();
      renderGrades(course.id);
      renderAll();
      toast('Grade part saved');
    }

    function deleteGradePart() {
      const course = folderById($('gpCourse').value);
      const partId = $('gpPart').value;
      if (!course || !partId) return;
      const part = course.gradeParts.find(function (p) { return p.id === partId; });
      if (!part) return;
      askConfirm('Delete ' + part.name + '?', 'This grade part will be removed from ' + course.name + '.', 'Delete part', function () {
        course.gradeParts = course.gradeParts.filter(function (p) { return p.id !== partId; });
        $('gradePartDialog').close();
        saveState();
        renderGrades(course.id);
        renderAll();
        toast('Grade part deleted');
      });
    }

    function updateGradeNeed(courseId) {
      const course = folderById(courseId);
      const targetInput = document.querySelector('[data-grade-target="' + CSS.escape(courseId) + '"]');
      const result = $('gradeNeedResult');
      if (!course || !targetInput || !result) return;
      const target = Number(targetInput.value);
      if (!targetInput.value || !Number.isFinite(target)) { result.textContent = ''; return; }
      const standing = courseStanding(course);
      const earnedMarks = standing.earnedMarks || 0;
      let part = null;
      const unscored = course.gradeParts.filter(function (p) { return !scoredPart(p); });
      if (unscored.length === 1) part = unscored[0];
      else {
        const pick = document.querySelector('[data-grade-need-part="' + CSS.escape(courseId) + '"]');
        if (!pick || !pick.value) { result.textContent = 'Choose which unscored part to calculate for.'; return; }
        part = unscored.find(function (p) { return p.id === pick.value; }) || null;
      }
      if (!part) { result.textContent = 'There are no unscored parts left.'; return; }
      const weight = Number(part.weight);
      if (weight <= 0) { result.textContent = 'This part has no weight.'; return; }
      const needed = ((target - earnedMarks) / weight) * 100;
      if (needed <= 0) result.textContent = 'Your target is already secured.';
      else if (needed > 100) result.textContent = 'Your target is not reachable with this part.';
      else {
        const targetGrade = gradeForPercentage(target);
        const article = targetGrade.letter && /^[AF]/i.test(targetGrade.letter) ? 'an ' : 'a ';
        const targetBoundary = targetGrade.letter ?
          ' to finish at ' + target.toFixed(1) + '% for ' + article + targetGrade.letter + ' (' + targetGrade.range + ')' :
          ' to reach your target';
        result.textContent = 'You need ' + needed.toFixed(1) + '% on ' + part.name + targetBoundary + '.';
      }
    }

    /* Turns [[value, label], ...] into <option> tags with the current one selected. */
    function optionsHTML(list, current) {
      return list.map(function (o) {
        return '<option value="' + o[0] + '"' + (String(o[0]) === String(current) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      }).join('');
    }

    /* The main Settings tab. */
    function settingsHTML() {
      const st = state.settings;
      const days = function (n) { return [n, n + (n === 1 ? ' day' : ' days')]; };
      const urgent = [1, 2, 3, 5].map(days);
      const soon = [3, 5, 7, 10, 14, 21, 30].map(days);
      const scaleRows = LAUNCH.grades ? sortedGradeScaleRows(true) : [];
      const activeScaleRows = LAUNCH.grades ? sortedGradeScaleRows(false) : [];
      const duplicateMinimumIndexes = new Set();
      activeScaleRows.forEach(function (row) {
        if (activeScaleRows.some(function (other) { return other.index !== row.index && other.minimum === row.minimum; })) {
          duplicateMinimumIndexes.add(row.index);
        }
      });

      let h = '<div class="settings-wrap">';

      h += '<div class="card"><div class="card-head"><h2>Profile</h2></div>' +
        setRow('Your name', 'Used in your greeting, like \u201CGood morning, Akua\u201D. Leave it empty to hide it.',
          '<input type="text" data-setting="name" maxlength="40" value="' + esc(st.name || '') + '" placeholder="Your name" autocomplete="given-name" aria-label="Your name">') +
        '</div>';

      h += '<div class="card" id="widgetsCard"><div class="card-head"><h2>Widgets</h2><span class="hint">Shown at the top of your dashboard</span></div>' +
        WIDGET_CATALOG.filter(widgetAvailableAtLaunch).map(function (w) {
          const on = st.widgets.indexOf(w.id) > -1;
          return setRow(esc(w.name), esc(w.desc),
            '<label class="switch"><input type="checkbox" data-widget="' + w.id + '"' + (on ? ' checked' : '') + ' aria-label="Show the ' + esc(w.name) + ' widget"><span class="slider"></span></label>');
        }).join('') + '</div>';

      h += '<div class="card"><div class="card-head"><h2>Appearance</h2></div>' +
        setRow('Theme', 'Choose light, dark, or follow your device.',
          '<select data-setting="theme" aria-label="Theme">' + optionsHTML([
            ['system', 'Match my device'],
            ['light', 'Light'],
            ['dark', 'Dark']
          ], st.theme) + '</select>') +
        '</div>';

      if (LAUNCH.accentThemes) {
        h += '<div class="card custom-themes-card"><div class="card-head"><h2>Custom themes</h2></div>' +
          '<p class="custom-themes-hint">Choose an accent color for the app.</p>' +
          '<div class="accent-swatches">' + CUSTOM_THEMES.map(function (theme) {
            const selected = st.customTheme === theme.id;
            return '<button type="button" class="accent-swatch' + (selected ? ' is-selected' : '') + '" data-action="custom-theme" data-theme="' + theme.id + '" data-accent-choice="' + theme.id + '" aria-label="Select ' + theme.name + ' theme" aria-pressed="' + selected + '">' +
              '<span class="accent-dot"></span><span class="accent-name">' + theme.name + '</span>' +
              '</button>';
          }).join('') + '</div></div>';
      }

      if (LAUNCH.grades) h += '<div class="card" id="gradingScaleCard"><div class="card-head"><h2>Grading scale</h2><div class="head-actions">' +
        '<button type="button" class="btn btn-ghost btn-small" data-action="reset-grade-scale">Reset to default</button>' +
        '<button type="button" class="btn btn-ghost btn-small" data-action="add-grade-scale">Add row</button></div></div>' +
        '<div class="grade-scale-table"><div class="grade-scale-head"><span>Letter</span><span>Minimum %</span><span>Range</span><span class="grade-scale-points-title"><span class="grade-scale-points-full">Grade points</span><span class="grade-scale-points-short">Points</span></span><span></span></div>' +
        scaleRows.map(function (row) {
          return '<div class="grade-scale-row">' +
            '<input type="text" aria-label="Grade letter" data-grade-letter="' + row.index + '" value="' + esc(row.letter) + '">' +
            '<input type="number" min="0" max="100" step="any" aria-label="Minimum percentage" data-grade-minimum="' + row.index + '"' +
            (duplicateMinimumIndexes.has(row.index) ? ' class="grade-scale-duplicate" aria-invalid="true" title="Same minimum as another grade"' : '') +
            ' value="' + esc(row.minimum) + '">' +
            '<span class="grade-scale-range">' + esc(row.letter.trim() ? gradeRangeForRow(row, activeScaleRows) : '-') + '</span>' +
            '<input type="number" min="0" step="any" aria-label="Grade points" data-grade-points="' + row.index + '" value="' + esc(row.points) + '">' +
            '<button type="button" class="icon-btn danger" data-action="remove-grade-scale" data-index="' + row.index + '" aria-label="Remove grading scale row">&times;</button></div>';
        }).join('') + '</div>' +
        (duplicateMinimumIndexes.size ? '<p class="hint grade-warning">Two or more grades share the same minimum percentage.</p>' : '') +
        (activeScaleRows.every(function (row) { return row.minimum !== 0; }) ? '<p class="hint grade-warning">Add a grade with a minimum of 0%.</p>' : '') +
        '<p class="hint grade-scale-note">Default scale. Edit it to match your university&#39;s handbook.</p></div>';

      h += '<div class="card"><div class="card-head"><h2>Deadlines and calendar</h2></div>' +
        setRow('Red alert when due within', 'These deadlines show in red on the banner and alerts.',
          '<select data-setting="urgentDays" aria-label="Urgent alert days">' + optionsHTML(urgent, st.urgentDays) + '</select>') +
        setRow('Amber alert when due within', 'Earlier heads-up for upcoming deadlines.',
          '<select data-setting="soonDays" aria-label="Upcoming alert days">' + optionsHTML(soon, st.soonDays) + '</select>') +
        setRow('Default due time', 'Pre-filled when you add a deadline.',
          '<input type="time" data-setting="defaultTime" value="' + esc(st.defaultTime) + '" aria-label="Default due time">') +
        setRow('Calendar week starts on', '',
          '<select data-setting="weekStart" aria-label="Week starts on">' + optionsHTML([['sunday', 'Sunday'], ['monday', 'Monday']], st.weekStartsMonday ? 'monday' : 'sunday') + '</select>') +
        '</div>';

      if (LAUNCH.weeklyCheckin) h += '<div class="card"><div class="card-head"><h2>Weekly check-in</h2></div>' +
        setRow('Your weekly tasks', 'One per line, up to 10. Slide reminders for each course are added automatically.',
          '<textarea data-setting="extraTasks" aria-label="Weekly tasks" maxlength="900">' + esc(st.extraTasks.join('\n')) + '</textarea>', true) +
        '</div>';

      h += '<div class="card"><div class="card-head"><h2>App</h2></div>' +
        setRow('Install on your device', appIsInstalled() ? 'StudyDesk is installed and running as an app.' : 'Open StudyDesk full screen from your home screen, like any other app.',
          appIsInstalled() ? '<span class="badge type-project">Installed</span>' : '<button class="btn btn-ghost btn-small" data-action="install-app">' + icon('download') + '<span>Install app</span></button>') +
        setRow('Support Pass', 'Manage your pass or restore access.',
          '<button class="btn btn-ghost btn-small" data-action="open-support-pass">' + icon('check') + '<span>' + (supportPassRuntime.active ? 'Manage Support Pass' : 'View plans') + '</span></button>' +
          '<button type="button" class="support-deskall-link" data-action="open-support-pass">Support DeskAll</button>') +
        '</div>';

      h += '<div class="card"><div class="card-head"><h2>Your data</h2></div>' +
        setRow('Back up', 'Save everything to a file you can keep. Files up to ' + formatSize(APP_SETTINGS.MAX_BACKUP_FILE_BYTES) + ' are included; bigger ones stay on this device, so keep your originals.',
          '<button class="btn btn-ghost btn-small" data-action="export-backup">Export backup</button>') +
        setRow('Restore', 'Load a backup file. This replaces what is in the app now.',
          '<button class="btn btn-ghost btn-small" data-action="import-backup">Import backup</button>') +
        setRow('Clear all data', 'Deletes every folder, file and deadline. Your settings are kept.',
          '<button class="btn btn-danger btn-small" data-action="reset-all">Clear all data</button>') +
        '</div>';

      h += '<div class="card"><div class="card-head"><h2>About</h2></div>' +
        setRow(esc(APP_INFO.NAME) + ' version ' + esc(APP_INFO.VERSION), 'Your information stays on this device.',
          '<button class="btn btn-ghost btn-small" data-action="settings-tab" data-tab="feedback">Send feedback</button>' +
          '<button class="btn btn-ghost btn-small" data-action="settings-tab" data-tab="privacy">Privacy policy</button>') +
        '</div>';

      return h + '</div>';
    }

    /* Builds the embeddable version of the Tally link (or '' if none/invalid).
       Accepts either https://tally.so/r/ID or an https://tally.so/embed/ID link. */
    function feedbackEmbedUrl() {
      let u = String(APP_INFO.TALLY_FORM_URL || '').trim();
      if (!/^https:\/\//i.test(u)) return '';
      u = u.replace('/r/', '/embed/');
      return u + (u.indexOf('?') > -1 ? '&' : '?') + 'alignLeft=1&hideTitle=1&transparentBackground=1';
    }

    function contactLinksHTML() {
      const links = [];
      const phone = String(APP_INFO.CONTACT_PHONE || '').trim();
      const phoneDigits = phone.replace(/\D/g, '');
      if (phoneDigits) {
        links.push('call <a href="tel:+' + esc(phoneDigits) + '">' + esc(phone) + '</a>');
        links.push('chat on <a href="https://wa.me/' + esc(phoneDigits) + '" target="_blank" rel="noopener noreferrer">WhatsApp</a>');
      }
      if (APP_INFO.CONTACT_EMAIL) {
        links.push('email <a href="mailto:' + esc(APP_INFO.CONTACT_EMAIL) + '">' + esc(APP_INFO.CONTACT_EMAIL) + '</a>');
      }
      return links.join(' or ');
    }

    /* The Feedback tab: shows your Tally form, or a notice if it isn't connected yet. */
    function feedbackHTML() {
      const embed = feedbackEmbedUrl();
      const contact = contactLinksHTML();
      let h = '<div class="settings-wrap"><div class="card prose"><div class="card-head"><h2>Send feedback</h2></div>' +
        '<p class="lead">Tell us what\u2019s working and what isn\u2019t.</p>' +
        (contact ? '<p>Need help? ' + contact + '.</p>' : '') +
        '<p>Found a bug, or have an idea that would make ' + esc(APP_INFO.NAME) + ' better for students? Every message is read.</p>';
      if (embed) {
        h += '<iframe class="frame" src="' + esc(embed) + '" title="Feedback form" loading="lazy"></iframe>' +
          '<p style="margin-top:12px"><a class="btn btn-ghost btn-small" href="' + esc(APP_INFO.TALLY_FORM_URL.trim()) + '" target="_blank" rel="noopener">Open the form in a new tab</a></p>';
      } else {
        h += '<div class="empty" style="margin-top:14px"><strong>The feedback form isn\u2019t available yet</strong>' +
          (contact ? 'For now, contact us via ' + contact + '.' : 'Please check back soon.') + '</div>';
      }
      return h + '</div></div>';
    }

    /* Update this wording when the app's data practices change. */
    function privacyHTML() {
      const contact = contactLinksHTML() || 'use the Feedback tab';
      return '<div class="settings-wrap"><div class="card prose"><div class="card-head"><h2>Privacy policy</h2><span class="hint">Updated ' + esc(APP_INFO.PRIVACY_UPDATED) + '</span></div>' +
        '<p class="lead">' + esc(APP_INFO.NAME) + ' stores your course data and files on this device. Umami receives website usage, performance and error metrics. Feedback and Support Pass details are sent only when you choose to submit them.</p>' +

        '<h3>What the app stores</h3>' +
        '<p>Your course folders, the files you add, your deadlines, your weekly checklist ticks and your settings. All of it is saved in your browser\u2019s private storage (IndexedDB) on this device. Files you add never leave your device.</p>' +

        '<h3>What we don\u2019t do</h3>' +
        '<ul><li>No sign-up or personal accounts.</li><li>No advertising.</li><li>No server-side copy of your course data or files.</li></ul>' +

        '<h3>Analytics</h3>' +
        '<p>' + esc(APP_INFO.NAME) + ' uses Umami to measure page usage, performance and errors, and count anonymous actions. Custom events send only action names and broad file-type or plan categories, never names, emails, course or file names, codes, tokens, or anything you write. See <a href="https://umami.is/privacy" target="_blank" rel="noopener noreferrer">Umami\u2019s privacy policy</a>.</p>' +
        '<p>We count anonymous actions, such as adding a deadline, never what you write.</p>' +

        '<h3>Feedback form</h3>' +
        '<p>If you send feedback, what you type (and your email, if you give one) is submitted through Tally, a third-party form service, and reaches the app owner. Tally handles it under its own privacy policy. Please don\u2019t include anything you wouldn\u2019t want to share.</p>' +

        '<h3>Support Pass</h3>' +
        '<p>Support Pass purchases are handled by the payment provider; ' + esc(APP_INFO.NAME) + ' never receives your card or mobile money details. To issue, restore, and validate a pass, we store your email address and the pass details needed to restore it, including its payment reference and expiry date. Your pass token, Pass Code, and local clock-check metadata are stored in IndexedDB on this device. A random installation ID is stored in localStorage and sent with claim, restore, and refresh requests to bind the pass to this device. Each checkout reference and its temporary claim secret are stored together in localStorage for up to 24 hours and then deleted; they are not included in backups.</p>' +

        '<h3>Installing and offline use</h3>' +
        '<p>If you install the app, your browser keeps a copy of the app\u2019s own files on your device so it can open quickly and work offline. This copy contains no personal information.</p>' +

        '<h3>Your choices</h3>' +
        '<ul><li>Export a backup or restore one at any time in Settings.</li><li>Use Clear all data in Settings to delete everything the app holds.</li><li>Clearing your browser data or uninstalling the app also removes it.</li></ul>' +
        '<p>Because your data lives only on your device, we can\u2019t recover it if it is lost. Back it up with Export backup.</p>' +

        '<h3>Changes and contact</h3>' +
        '<p>If this policy changes, the date above is updated. Questions? ' + contact + '.</p></div></div>';
    }

    /* Saves your data to a .json backup file on the device.
       Small files (see MAX_BACKUP_FILE_BYTES in APP_SETTINGS) are packed inside it;
       bigger files stay on the device only. */
    function isPassBackupKey(key) {
      const normalized = key.toLowerCase().replace(/[-_\s]/g, '');
      return normalized.indexOf('supportpass') !== -1 || normalized.indexOf('supporter') !== -1 ||
        normalized.indexOf('premium') !== -1 || normalized.indexOf('claimsecret') !== -1 ||
        normalized.indexOf('email') !== -1 ||
        normalized.indexOf('token') !== -1 || normalized.indexOf('code') !== -1 ||
        normalized.indexOf('pass') === 0 || /^(?:is|has)?pass$/.test(normalized);
    }

    function sanitizeBackupValue(value, path, depth) {
      depth = depth || 0;
      if (depth > 30) throw new Error('The backup structure is too deeply nested.');
      if (typeof value === 'string') {
        const isFileData = /\.files\.\d+\.data$/.test(path);
        const maxLength = isFileData ? APP_SETTINGS.MAX_BACKUP_FILE_DATA_URL_LENGTH : APP_SETTINGS.MAX_BACKUP_STRING_LENGTH;
        if (isFileData && value.length > maxLength) throw new Error('A file in this backup is too large.');
        return value.slice(0, maxLength);
      }
      if (Array.isArray(value)) {
        if (value.length > 10000) throw new Error('The backup contains too many entries.');
        return value.map(function (item, index) { return sanitizeBackupValue(item, path + '.' + index, depth + 1); });
      }
      if (!value || typeof value !== 'object') return value;
      const safe = Object.create(null);
      Object.keys(value).forEach(function (key) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
          throw new Error('The backup contains an unsafe property.');
        }
        if (key.length > 256) throw new Error('The backup contains an oversized property name.');
        if (isPassBackupKey(key)) return;
        safe[key] = sanitizeBackupValue(value[key], path + '.' + key, depth + 1);
      });
      return safe;
    }

    function isBackupDataShape(data) {
      if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
      const arrays = ['folders', 'files', 'deadlines', 'timetable'];
      if (arrays.some(function (key) {
        return data[key] !== undefined && (!Array.isArray(data[key]) ||
          data[key].some(function (entry) { return !entry || typeof entry !== 'object' || Array.isArray(entry); }));
      })) return false;
      return (data.settings === undefined || (data.settings && typeof data.settings === 'object' && !Array.isArray(data.settings))) &&
        (data.checklist === undefined || (data.checklist && typeof data.checklist === 'object' && !Array.isArray(data.checklist)));
    }

    function sanitizeBackupData(data) {
      const safe = sanitizeBackupValue(data, 'data', 0);
      if (!isBackupDataShape(safe)) throw new Error('That file is not a valid StudyDesk backup.');
      return safe;
    }

    function backupStateForExport(files) {
      const data = Object.assign({}, state, { files: files });
      data.settings = Object.assign({}, state.settings);

      if (!LAUNCH.grades) {
        data.folders = state.folders.map(function (folder) {
          const copy = Object.assign({}, folder);
          if (!Array.isArray(copy.gradeParts) || !copy.gradeParts.length) delete copy.gradeParts;
          if (copy.credits === '' || copy.credits === null || copy.credits === undefined) delete copy.credits;
          return copy;
        });
        if (JSON.stringify(data.settings.gradingScale) === JSON.stringify(DEFAULT_SETTINGS.gradingScale)) {
          delete data.settings.gradingScale;
        }
      }

      if (!LAUNCH.weeklyCheckin) {
        if (!data.checklist || !Object.keys(data.checklist).length) delete data.checklist;
        if (JSON.stringify(data.settings.extraTasks) === JSON.stringify(DEFAULT_SETTINGS.extraTasks)) {
          delete data.settings.extraTasks;
        }
      }

      if (!LAUNCH.accentThemes && !data.settings.customTheme) delete data.settings.customTheme;
      if (!data.settings.widgets.length) delete data.settings.widgets;
      return data;
    }

    async function exportBackup() {
      const files = [];
      for (let i = 0; i < state.files.length; i++) {
        const rec = Object.assign({}, state.files[i]);
        if (rec.size <= APP_SETTINGS.MAX_BACKUP_FILE_BYTES) {
          const blob = await getFileBlob(rec.id);
          if (blob) { try { rec.data = await blobToDataURL(blob); } catch (e) { /* leave it out */ } }
        }
        files.push(rec);
      }
      const backupState = backupStateForExport(files);
      backupState.note = kvGet(KEY_NOTE, '');
      const data = sanitizeBackupData(backupState);
      const payload = { app: 'studydesk', version: APP_INFO.VERSION, exported: new Date().toISOString(), data: data };
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'studydesk-backup-' + todayStr() + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      track('backup_exported');
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      if (LAUNCH.promoBanners) kvSet(KEY_LAST_BACKUP, Date.now());
      hideBackupBanner();
      toast('Backup saved to your downloads');
    }

    /* Restores a confirmed backup. */
    async function restoreBackup(incoming) {
      incoming = sanitizeBackupData(incoming);
      releaseAllPreviews();
      await clearAllFileBlobs();
      const next = normalizeState(incoming);
      const dataById = Object.create(null);
      (Array.isArray(incoming.files) ? incoming.files : []).forEach(function (f) {
        if (f && typeof f.data === 'string' && f.data.indexOf('data:') === 0) dataById[f.id] = f.data;
      });
      for (let i = 0; i < next.files.length; i++) {
        const f = next.files[i];
        f.stored = false;
        if (dataById[f.id]) {
          try { f.stored = await putFileBlob(f.id, await (await fetch(dataById[f.id])).blob()); } catch (e) { f.stored = false; }
        }
      }
      state = next;
      if (typeof incoming.note === 'string') kvSet(KEY_NOTE, incoming.note.slice(0, 2000));
      ui.folderId = rootFolders()[0] ? rootFolders()[0].id : null;
      saveState();
      applySettings();
      renderAll();
      toast('Backup restored');
    }

    /* Reads a backup file and, after confirming, replaces the app's data with it. */
    $('importInput').addEventListener('change', function (e) {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        let parsed;
        let safeData;
        try {
          parsed = sanitizeBackupValue(JSON.parse(reader.result), 'backup', 0);
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || parsed.app !== 'studydesk') {
            throw new Error('Invalid backup');
          }
          safeData = sanitizeBackupData(parsed.data);
        } catch (err) {
          toast('That file isn\u2019t a valid StudyDesk backup.');
          return;
        }
        askConfirm('Replace your data?', 'Everything currently in the app will be replaced by this backup (' + file.name + ').', 'Restore backup', function () {
          restoreBackup(safeData).catch(function () { toast('Could not restore that backup.'); });
        });
      };
      reader.onerror = function () { toast('Could not read that backup file.'); };
      if (file.size > APP_SETTINGS.MAX_BACKUP_IMPORT_BYTES) {
        toast('That backup file is too large to import.');
        return;
      }
      reader.readAsText(file);
    });


    /* L2. Installable app */
    let deferredInstallPrompt = null;                    // the browser's install offer, once it arrives
    let installHelpPending = false;

    /* True when the app is already running installed (not in a normal browser tab). */
    function isStandalone() {
      return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    }

    /* Checks install state, including the saved browser result. */
    function appIsInstalled() {
      return isStandalone() || kvGet(KEY_INSTALLED, false) === true;
    }

    /* True on iPhone/iPad, which has no automatic install button. */
    function isIOS() {
      return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    }

    /* Creates the app icon as a PNG data URL. */
    function makeAppIcon(size) {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const x = c.getContext('2d');
      x.fillStyle = '#0b1b36';
      x.fillRect(0, 0, size, size);
      const s = size * 0.56, o = (size - s) / 2;
      x.fillStyle = '#2f6fed';
      x.beginPath();
      if (x.roundRect) x.roundRect(o, o, s, s, s * 0.24); else x.rect(o, o, s, s);
      x.fill();
      x.strokeStyle = '#ffffff';
      x.lineWidth = size * 0.065;
      x.lineCap = 'round'; x.lineJoin = 'round';
      x.beginPath();
      x.moveTo(size * 0.38, size * 0.51); x.lineTo(size * 0.465, size * 0.595); x.lineTo(size * 0.625, size * 0.41);
      x.stroke();
      return c.toDataURL('image/png');
    }

    /* Has the user already dismissed install help? */
    function installRecentlyDismissed() {
      return !!kvGet(KEY_INSTALL, 0);
    }

    /* Remembers that the user closed the pop-up, so it doesn't nag. */
    function rememberInstallDismissed() {
      kvSet(KEY_INSTALL, Date.now());
    }

    /* Updates the Install button. */
    function updateInstallButton() {
      $('installBtn').hidden = appIsInstalled();
    }

    /* Fills and opens the install pop-up with the right instructions for this device. */
    function showInstallPopup() {
      if (appIsInstalled()) {
        installHelpPending = false;
        return;
      }
      if (($('installDialog').open === false && document.querySelector('dialog[open]')) || $('bannerArea').firstElementChild) {
        installHelpPending = true;
        return;
      }
      const icon192 = makeAppIcon(112);
      const head = '<div class="install-hero"><img alt="" src="' + icon192 + '"><h2 id="installTitle">Install StudyDesk</h2></div>';
      let body;
      if (deferredInstallPrompt) {
        body = head + '<p style="color:var(--text-muted)">Add StudyDesk to your home screen. It opens full screen like a normal app, with no browser bar, and your data stays on this device.</p>' +
          '<div class="dlg-actions"><button type="button" class="btn btn-ghost" data-action="install-later">Not now</button>' +
          '<button type="button" class="btn" data-action="install-now">' + icon('download') + '<span>Install app</span></button></div>';
      } else if (isIOS()) {
        body = head + '<p style="color:var(--text-muted)">To install on iPhone or iPad:</p><ol class="install-steps">' +
          '<li>Tap the Share button in Safari.</li><li>Choose Add to Home Screen.</li><li>Tap Add.</li></ol>' +
          '<div class="dlg-actions"><button type="button" class="btn" data-action="install-later">Not now</button></div>';
      } else {
        body = head + '<p style="color:var(--text-muted)">Open your browser menu (the \u22EE or \u22EF button) and choose Install app or Add to Home screen.</p>' +
          '<p style="color:var(--text-muted);margin-top:8px">If you don\u2019t see that option, open this page from its https:// web address instead of from a file saved on your device.</p>' +
          '<div class="dlg-actions"><button type="button" class="btn" data-action="install-later">Not now</button></div>';
      }
      $('installBody').innerHTML = body;
      if (!$('installDialog').open) $('installDialog').showModal();
    }

    /* Shows install help when appropriate. */
    function maybeAutoShowInstall() {
      if (appIsInstalled() || installRecentlyDismissed()) {
        installHelpPending = false;
        return;
      }
      installHelpPending = true;
      maybeShowQueuedPrompt();
    }

    function maybeShowQueuedPrompt() {
      if (document.hidden || document.querySelector('dialog[open]') || $('bannerArea').firstElementChild) return;
      if (!state.settings.name && !state.settings.askedName) {
        maybeShowWelcome();
        return;
      }
      if (installHelpPending) {
        installHelpPending = false;
        showInstallPopup();
      }
    }

    /* Runs the browser's real install prompt after the user taps "Install app". */
    function runInstall() {
      if (!deferredInstallPrompt) { showInstallPopup(); return; }
      const promptEvent = deferredInstallPrompt;
      deferredInstallPrompt = null;
      $('installDialog').close();
      promptEvent.prompt();
      promptEvent.userChoice.then(function (choice) {
        if (choice.outcome !== 'accepted') rememberInstallDismissed();
      });
    }

    /* Sets up everything that makes the page installable. Runs once at start-up. */
    function setupPWA() {
      /* Home-screen icon for iPhone */
      const apple = document.createElement('link');
      apple.rel = 'apple-touch-icon';
      apple.href = makeAppIcon(180);
      document.head.appendChild(apple);

      /* The app manifest is built here so no extra file is needed.
         It tells the browser the name, icon, colors and "standalone" (no browser bar). */
      if (/^https?:$/.test(location.protocol)) {
        const big = makeAppIcon(512), small = makeAppIcon(192);
        const manifest = {
          name: 'StudyDesk \u2013 Student Organizer',
          short_name: 'StudyDesk',
          description: 'Organize course files, deadlines and weekly reminders.',
          start_url: location.href.split('#')[0],
          scope: new URL('./', location.href).href,
          display: 'standalone',
          background_color: '#0b1b36',
          theme_color: '#0b1b36',
          icons: [
            { src: small, sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: big, sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: big, sizes: '512x512', type: 'image/png', purpose: 'maskable' }
          ]
        };
        const link = document.createElement('link');
        link.rel = 'manifest';
        link.href = URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' }));
        document.head.appendChild(link);

        /* Optional offline support: works when sw.js sits next to this file. */
        if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { /* sw.js not found: app still works online */ });
      }

      /* Save the browser's install offer. */
      window.addEventListener('beforeinstallprompt', function (e) {
        e.preventDefault();
        deferredInstallPrompt = e;
        if (kvGet(KEY_INSTALLED, false)) kvSet(KEY_INSTALLED, false);   // the browser offers install again, so the app was uninstalled
        updateInstallButton();
        setTimeout(maybeAutoShowInstall, 1200);
      });

      /* After a successful install. */
      window.addEventListener('appinstalled', function () {
        deferredInstallPrompt = null;
        installHelpPending = false;
        kvSet(KEY_INSTALLED, true);                 // remember it, so the Install button disappears for good
        track('app_installed');
        if ($('installDialog').open) $('installDialog').close();
        updateInstallButton();                      // hides the header button right away
        if (ui.view === 'settings') renderSettings();
        toast('StudyDesk installed');
      });

      /* Tracks standalone mode and updates the Install button. */
      if (isStandalone()) kvSet(KEY_INSTALLED, true);
      const standaloneQuery = window.matchMedia('(display-mode: standalone)');
      if (standaloneQuery && standaloneQuery.addEventListener) {
        standaloneQuery.addEventListener('change', function () {
          if (isStandalone()) kvSet(KEY_INSTALLED, true);
          updateInstallButton();
        });
      }
      updateInstallButton();

      /* Remember "Not now" when the pop-up is closed any way (button, Esc, backdrop). */
      $('installDialog').addEventListener('close', rememberInstallDismissed);
      document.addEventListener('close', function (e) {
        if (e.target && e.target.tagName === 'DIALOG') setTimeout(maybeShowQueuedPrompt, 0);
      }, true);

      /* iPhone never fires the install event, so show the how-to once on a fresh visit. */
      if (isIOS() && !appIsInstalled()) setTimeout(maybeAutoShowInstall, 2000);
    }


    /* L4. First-run welcome */

    /* Shows the welcome pop-up if the name hasn't been given (or skipped) yet. */
    function maybeShowWelcome() {
      const st = state.settings;
      if (st.name || st.askedName) return;
      if (document.querySelector('dialog[open]') || $('bannerArea').firstElementChild) return;
      $('welcomeIcon').src = makeAppIcon(112);
      $('welcomeName').value = '';
      $('welcomeError').textContent = '';
      $('welcomeDialog').showModal();
      setTimeout(function () { $('welcomeName').focus(); }, 60);
    }

    /* Saves the name and closes the welcome dialog. */
    function finishWelcome(name) {
      state.settings.name = name;
      state.settings.askedName = true;
      saveState();
      $('welcomeDialog').close();
      renderAll();
      if (name) toast('Nice to meet you, ' + name + '!');
      setTimeout(maybeAutoShowInstall, 900);   // now it's a good moment to offer installing
    }

    /* Pressing "Get started" with a name typed in. */
    $('welcomeForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const name = $('welcomeName').value.trim().slice(0, 40);
      if (!name) { $('welcomeError').textContent = 'Enter your name, or choose Not now.'; return; }
      finishWelcome(name);
    });

    /* The Esc key shouldn't dismiss the welcome question by accident. */
    $('welcomeDialog').addEventListener('cancel', function (e) { e.preventDefault(); });


    /* Support Pass: local verification and Worker API requests. */
    const supportPassRuntime = { payload: null, verified: false, refreshRequired: false, refreshFailed: false, refreshError: '', active: false, refreshing: false, claiming: false, checkoutStarting: false, selectedPlan: null, tab: 'plans' };
    let supportPassExpiryTimer = null;
    const PASS_CLAIM_KEY_PREFIX = 'claim:';
    const PASS_CLAIM_MAX_AGE_MS = 24 * 60 * 60 * 1000;
    const PASS_CLAIM_MISSING_MESSAGE = 'Saved checkout details for this purchase are unavailable on this device. Do not pay again. If you were charged, contact deskall.gh@gmail.com with your payment receipt for help reconciling it. Use Restore Pass only if you already have a Pass Code.';
    let supportPassDeviceIdCandidate = null;

    function getSupportPassDeviceId() {
      let existing;
      try {
        existing = localStorage.getItem(KEY_SUPPORT_PASS_DEVICE_ID);
      } catch (e) {
        throw new Error('Could not read this installation\u2019s Support Pass device ID. Check browser storage and try again.');
      }
      if (existing !== null) {
        if (/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(existing)) {
          supportPassDeviceIdCandidate = existing;
          return existing;
        }
        throw new Error('This installation\u2019s Support Pass device ID is invalid and will not be changed automatically. Contact deskall.gh@gmail.com for help.');
      }
      if (!supportPassDeviceIdCandidate) {
        if (!window.crypto || typeof window.crypto.randomUUID !== 'function') {
          throw new Error('This browser cannot create a secure Support Pass device ID. Update your browser and try again.');
        }
        try {
          supportPassDeviceIdCandidate = window.crypto.randomUUID();
        } catch (e) {
          throw new Error('This browser could not create a secure Support Pass device ID. No request was sent; try again in a supported browser.');
        }
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(supportPassDeviceIdCandidate)) {
          supportPassDeviceIdCandidate = null;
          throw new Error('This browser returned an invalid Support Pass device ID. No request was sent.');
        }
      }
      try {
        localStorage.setItem(KEY_SUPPORT_PASS_DEVICE_ID, supportPassDeviceIdCandidate);
        if (localStorage.getItem(KEY_SUPPORT_PASS_DEVICE_ID) !== supportPassDeviceIdCandidate) throw new Error('Device ID persistence failed.');
      } catch (e) {
        throw new Error('Could not save this installation\u2019s Support Pass device ID. No request was sent; check browser storage and try again.');
      }
      return supportPassDeviceIdCandidate;
    }

    function isValidPassReference(reference) {
      return typeof reference === 'string' && reference.length > 0 && reference.length <= 512 &&
        /^[A-Za-z0-9._~+/=-]+$/.test(reference);
    }

    function savePassClaimSecret(reference, secret) {
      if (!isValidPassReference(reference) || typeof secret !== 'string' || !secret || secret.length > 4096) return false;
      const key = PASS_CLAIM_KEY_PREFIX + reference;
      let existingEntry = false;
      try {
        const existing = localStorage.getItem(key);
        if (existing) {
          existingEntry = true;
          const entry = JSON.parse(existing);
          return !!entry && entry.claim_secret === secret &&
            (!entry.reference || entry.reference === reference);
        }
        localStorage.setItem(key, JSON.stringify({
          reference: reference,
          claim_secret: secret,
          timestamp: Date.now()
        }));
        return true;
      } catch (e) {
        if (!existingEntry) {
          try {
            localStorage.removeItem(key);
          } catch (cleanupError) {
            console.warn('Could not clear incomplete checkout claim data.');
          }
        }
        return false;
      }
    }

    function readPassClaimSecret(reference) {
      const key = PASS_CLAIM_KEY_PREFIX + reference;
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const entry = JSON.parse(raw);
        const timestamp = entry && Number(entry.timestamp);
        if (!entry || (entry.reference && entry.reference !== reference) ||
            typeof entry.claim_secret !== 'string' || !entry.claim_secret ||
            entry.claim_secret.length > 4096 || !Number.isFinite(timestamp) ||
            Date.now() - timestamp > PASS_CLAIM_MAX_AGE_MS || timestamp > Date.now() + 300000) {
          localStorage.removeItem(key);
          return null;
        }
        return entry.claim_secret;
      } catch (e) {
        return null;
      }
    }

    function deletePassClaimSecret(reference) {
      try {
        const key = PASS_CLAIM_KEY_PREFIX + reference;
        localStorage.removeItem(key);
        return localStorage.getItem(key) === null;
      } catch (e) {
        return false;
      }
    }

    function readPendingPassClaimReferences() {
      try {
        const claims = [];
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.indexOf(PASS_CLAIM_KEY_PREFIX) === 0) keys.push(key);
        }
        keys.forEach(function (key) {
          const reference = key.slice(PASS_CLAIM_KEY_PREFIX.length);
          if (!isValidPassReference(reference) || !readPassClaimSecret(reference)) return;
          const entry = JSON.parse(localStorage.getItem(key));
          claims.push({ reference: reference, timestamp: Number(entry.timestamp) });
        });
        claims.sort(function (a, b) { return b.timestamp - a.timestamp; });
        return claims.map(function (claim) { return claim.reference; });
      } catch (e) {
        return [];
      }
    }

    function cleanupExpiredPassClaimSecrets() {
      try {
        const now = Date.now();
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.indexOf(PASS_CLAIM_KEY_PREFIX) === 0) keys.push(key);
        }
        keys.forEach(function (key) {
          let entry = null;
          try { entry = JSON.parse(localStorage.getItem(key)); } catch (e) { entry = null; }
          const timestamp = entry && Number(entry.timestamp);
          const reference = key.slice(PASS_CLAIM_KEY_PREFIX.length);
          if (!entry || !isValidPassReference(reference) ||
              (entry.reference && entry.reference !== reference) ||
              typeof entry.claim_secret !== 'string' || !entry.claim_secret ||
              entry.claim_secret.length > 4096 || !Number.isFinite(timestamp) ||
              now - timestamp > PASS_CLAIM_MAX_AGE_MS || timestamp > now + 300000) {
            localStorage.removeItem(key);
          }
        });
      } catch (e) {
        toast('Could not clean up expired checkout data from this browser.');
      }
    }

    function removePassReturnParameters() {
      const url = new URL(window.location.href);
      url.searchParams.delete('pass');
      url.searchParams.delete('ref');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    }

    function showMissingPassClaim() {
      openSupportPassDialog('plans');
      const error = $('supportPassError');
      if (error) error.textContent = PASS_CLAIM_MISSING_MESSAGE;
      removePassReturnParameters();
    }

    function passApiUrl(path) {
      const base = String(PASS_API_BASE || '').trim().replace(/\/+$/, '');
      if (!base || base === 'YOUR_WORKER_URL') throw new Error('Support Pass is not connected yet.');
      let url;
      try { url = new URL(base); } catch (e) { throw new Error('The Support Pass service URL is invalid.'); }
      if (url.protocol !== 'https:') throw new Error('The Support Pass service must use HTTPS.');
      return url.href.replace(/\/+$/, '') + '/' + path;
    }

    async function passApiRequest(path, body, method) {
      const options = {
        method: method || 'POST',
        headers: { 'Accept': 'application/json' }
      };
      if (body !== undefined) {
        options.headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
      }
      const response = await fetch(passApiUrl(path), options);
      if (response.ok) {
        const localNow = Date.now();
        const serverDate = Date.parse(response.headers.get('Date') || '');
        if (Number.isFinite(serverDate)) {
          await kvSet(KEY_SUPPORT_PASS_SERVER_TIME, serverDate);
          await kvSet(KEY_SUPPORT_PASS_SERVER_LOCAL_TIME, localNow);
        }
        const lastSeen = Number(kvGet(KEY_LAST_SEEN_ONLINE, 0)) || 0;
        if (!lastSeen || localNow >= lastSeen) await kvSet(KEY_LAST_SEEN_ONLINE, localNow);
      }
      let result;
      try { result = await response.json(); } catch (e) { throw new Error('The Support Pass service returned an unreadable response.'); }
      if (!response.ok) {
        const errorCode = result && typeof result.error === 'string' ? result.error : '';
        if (response.status === 403 && errorCode === 'device_limit') {
          throw new Error('This Support Pass is already registered on three devices. This installation ID will not be changed and no new checkout was started. Contact deskall.gh@gmail.com for help managing your devices.');
        }
        if (response.status >= 500 || errorCode === 'internal_error') {
          const message = path === 'restore' ?
            'The restore service is temporarily unavailable. Your Pass Code has not been determined invalid. Please try again later or contact deskall.gh@gmail.com.' :
            'The Support Pass service is temporarily unavailable. No new payment was started. Retry this saved purchase later or contact deskall.gh@gmail.com for help.';
          throw new Error(message);
        }
        const message = errorCode || 'Support Pass request failed (' + response.status + ').';
        throw new Error(message);
      }
      return result;
    }

    function passNowMilliseconds() {
      const serverTime = Number(kvGet(KEY_SUPPORT_PASS_SERVER_TIME, 0)) || 0;
      const serverLocalTime = Number(kvGet(KEY_SUPPORT_PASS_SERVER_LOCAL_TIME, 0)) || 0;
      if (serverTime && serverLocalTime) return serverTime + Math.max(0, Date.now() - serverLocalTime);
      return Date.now();
    }

    function clockMovedBackwards() {
      const lastSeen = Number(kvGet(KEY_LAST_SEEN_ONLINE, 0)) || 0;
      if (!lastSeen || Date.now() >= lastSeen - 300000) return false;
      supportPassRuntime.refreshRequired = true;
      kvSet(KEY_SUPPORT_PASS_CLOCK_LOCKED, true);
      return true;
    }

    function setPassActive(active) {
      if (supportPassRuntime.active === active) return;
      supportPassRuntime.active = active;
      applySettings();
      renderAll();
      if ($('supportPassDialog').open) renderSupportPassForm(supportPassRuntime.tab);
      firePassChange();
    }

    function currentPassInfo() {
      const payload = supportPassRuntime.payload;
      const expiry = payload && Number(payload.exp);
      const expiryDate = Number.isFinite(expiry) ? new Date(expiry * 1000) : null;
      return {
        active: supportPassRuntime.active,
        plan: payload && payload.plan ? String(payload.plan) : null,
        expiresAt: expiryDate && Number.isFinite(expiryDate.getTime()) ? expiryDate.toISOString() : null
      };
    }

    function firePassChange() {
      window.dispatchEvent(new CustomEvent('passchange', { detail: currentPassInfo() }));
    }

    window.addEventListener('passchange', renderSupportPassExpiry);
    window.addEventListener('passchange', updatePptxPreviewUsage);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        renderSupportPassExpiry();
        scheduleSupportPassExpiryRefresh();
      }
    });

    async function hasPass() {
      supportPassRuntime.refreshRequired = supportPassRuntime.refreshRequired || !!kvGet(KEY_SUPPORT_PASS_CLOCK_LOCKED, false);
      clockMovedBackwards();
      const token = kvGet(KEY_SUPPORT_PASS_TOKEN, '');
      if (!token) {
        supportPassRuntime.payload = null;
        supportPassRuntime.verified = false;
        setPassActive(false);
        return false;
      }
      let deviceId;
      try {
        deviceId = getSupportPassDeviceId();
      } catch (e) {
        supportPassRuntime.payload = null;
        supportPassRuntime.verified = false;
        supportPassRuntime.refreshRequired = true;
        supportPassRuntime.refreshFailed = true;
        supportPassRuntime.refreshError = e.message;
        setPassActive(false);
        return false;
      }
      let payload = await verifyPassToken(token);
      supportPassRuntime.payload = payload;
      supportPassRuntime.verified = !!payload;
      if (payload && payload.device_id === undefined) {
        supportPassRuntime.refreshRequired = true;
        await kvSet(KEY_SUPPORT_PASS_CLOCK_LOCKED, true);
        if (navigator.onLine) await refreshSupportPass(true);
        payload = supportPassRuntime.payload;
        if (!payload || payload.device_id !== deviceId) payload = null;
      } else if (payload && payload.device_id !== deviceId) {
        supportPassRuntime.payload = null;
        supportPassRuntime.verified = false;
        supportPassRuntime.refreshRequired = true;
        supportPassRuntime.refreshFailed = true;
        supportPassRuntime.refreshError = 'This Support Pass is registered to a different installation. Use Restore Pass with your Pass Code on this device.';
        await kvSet(KEY_SUPPORT_PASS_CLOCK_LOCKED, true);
        payload = null;
      }
      if (payload && (supportPassRuntime.refreshRequired || passNowMilliseconds() / 1000 > Number(payload.refresh_by))) {
        supportPassRuntime.refreshRequired = true;
        await kvSet(KEY_SUPPORT_PASS_CLOCK_LOCKED, true);
        if (navigator.onLine) await refreshSupportPass(true);
        payload = supportPassRuntime.payload;
      }
      const active = !!payload && supportPassRuntime.verified && !supportPassRuntime.refreshRequired &&
        passNowMilliseconds() / 1000 < Number(payload.exp) &&
        passNowMilliseconds() / 1000 <= Number(payload.refresh_by);
      setPassActive(active);
      return active;
    }

    async function passInfo() {
      const active = await hasPass();
      const info = currentPassInfo();
      info.active = active;
      return info;
    }

    async function requirePass(featureName) {
      if (await hasPass()) return true;
      openSupportPassDialog('plans', featureName || 'this feature');
      return false;
    }

    window.hasPass = hasPass;
    window.passInfo = passInfo;
    window.requirePass = requirePass;

    function decodeBase64Url(value) {
      const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
      const binary = atob(normalized + new Array((4 - normalized.length % 4) % 4 + 1).join('='));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return bytes;
    }

    async function verifyPassToken(token) {
      if (typeof token !== 'string') return null;
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      let header;
      let payload;
      try {
        header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
        payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));
      } catch (e) { return null; }
      if (!header || header.alg !== 'ES256' || !payload || payload.iss !== 'deskall-api' ||
          payload.aud !== 'deskall-study' || payload.v !== 1 ||
          typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= 0 ||
          typeof payload.refresh_by !== 'number' || !Number.isFinite(payload.refresh_by) || payload.refresh_by <= 0) return null;
      if (!window.crypto || !window.crypto.subtle) return null;
      try {
        const key = await crypto.subtle.importKey('jwk', SUPPORT_PASS_PUBLIC_JWK, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
        const valid = await crypto.subtle.verify(
          { name: 'ECDSA', hash: 'SHA-256' },
          key,
          decodeBase64Url(parts[2]),
          new TextEncoder().encode(parts[0] + '.' + parts[1])
        );
        return valid ? payload : null;
      } catch (e) {
        return null;
      }
    }

    async function saveVerifiedPass(token, code, onlineValidation) {
      const payload = await verifyPassToken(token);
      if (!payload || payload.device_id !== getSupportPassDeviceId() ||
          Number(payload.exp) <= passNowMilliseconds() / 1000) return false;
      if (code && !(await kvSet(KEY_SUPPORT_PASS_CODE, String(code)))) return false;
      if (!(await kvSet(KEY_SUPPORT_PASS_TOKEN, token))) return false;
      const wasActive = supportPassRuntime.active;
      supportPassRuntime.payload = payload;
      supportPassRuntime.verified = true;
      supportPassRuntime.refreshFailed = false;
      supportPassRuntime.refreshError = '';
      if (onlineValidation) {
        supportPassRuntime.refreshRequired = false;
        await kvSet(KEY_SUPPORT_PASS_CLOCK_LOCKED, false);
        await kvSet(KEY_LAST_SEEN_ONLINE, Date.now());
      }
      await hasPass();
      if (supportPassRuntime.active === wasActive) firePassChange();
      return supportPassRuntime.active;
    }

    async function refreshSupportPass(force) {
      if (!navigator.onLine || supportPassRuntime.refreshing || !supportPassRuntime.payload) return false;
      const refreshBy = Number(supportPassRuntime.payload.refresh_by);
      if (!Number.isFinite(refreshBy) || (!force && passNowMilliseconds() / 1000 <= refreshBy)) return false;
      const token = kvGet(KEY_SUPPORT_PASS_TOKEN, '');
      if (!token) return false;
      supportPassRuntime.refreshing = true;
      try {
        const result = await passApiRequest('status', { token: token, device_id: getSupportPassDeviceId() });
        if (result.token) {
          const renewed = await saveVerifiedPass(result.token, null, true);
          supportPassRuntime.refreshFailed = !renewed;
          return renewed;
        }
        supportPassRuntime.refreshFailed = true;
        supportPassRuntime.refreshError = 'The Support Pass service did not return a refreshed pass. Connect to the internet and try again.';
        return false;
      } catch (e) {
        supportPassRuntime.refreshFailed = true;
        supportPassRuntime.refreshError = e.message || 'Could not refresh the Support Pass.';
        if ($('supportPassDialog').open) renderSupportPassForm(supportPassRuntime.tab);
        return false;
      } finally {
        supportPassRuntime.refreshing = false;
      }
    }

    async function initializeSupportPass() {
      await kvDelete('supportPassPublicKey');
      getSupportPassDeviceId();
      supportPassRuntime.refreshRequired = !!kvGet(KEY_SUPPORT_PASS_CLOCK_LOCKED, false);
      await hasPass();
    }

    async function passOnlineAgain() {
      await hasPass();
    }

    function monitorSupportPass() {
      const now = Date.now();
      if (!clockMovedBackwards()) {
        const lastSeen = Number(kvGet(KEY_LAST_SEEN_ONLINE, 0)) || 0;
        if (!lastSeen || now >= lastSeen) kvSet(KEY_LAST_SEEN_ONLINE, now);
      }
      hasPass().catch(function () { toast('Could not verify the Support Pass.'); });
    }

    window.addEventListener('online', function () {
      passOnlineAgain().catch(function () { toast('Could not verify the Support Pass.'); });
    });

    /* Opens the plans and restore forms in the Support Pass dialog. */
    function openSupportPassDialog(tab, featureName) {
      const wasOpen = $('supportPassDialog').open;
      renderSupportPassForm(tab || 'plans', '', featureName);
      if (!$('supportPassDialog').open) $('supportPassDialog').showModal();
      if (!wasOpen) track('pass_screen_opened');
    }

    function formatPassExpiry(expiresAt) {
      const expiryMilliseconds = Number(expiresAt) * 1000;
      const expiry = new Date(expiryMilliseconds);
      if (!Number.isFinite(expiry.getTime())) return 'Unknown';
      const date = expiry.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      const remainingMilliseconds = expiryMilliseconds - Date.now();
      if (remainingMilliseconds <= 0) return 'Expired on ' + date;
      if (remainingMilliseconds < 86400000) {
        const hoursLeft = Math.ceil(remainingMilliseconds / 3600000);
        return date + ' \u2022 ' + hoursLeft + (hoursLeft === 1 ? ' hour left' : ' hours left');
      }
      const daysLeft = Math.ceil(remainingMilliseconds / 86400000);
      return date + ' \u2022 ' + daysLeft + (daysLeft === 1 ? ' day left' : ' days left');
    }

    function renderSupportPassExpiry() {
      const expiryElement = $('supportPassExpiry');
      if (!expiryElement) return;
      const expiresAt = supportPassRuntime.payload && Number(supportPassRuntime.payload.exp);
      if (Number.isFinite(expiresAt)) expiryElement.textContent = formatPassExpiry(expiresAt);
    }

    function scheduleSupportPassExpiryRefresh() {
      window.clearTimeout(supportPassExpiryTimer);
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
      supportPassExpiryTimer = window.setTimeout(function () {
        renderSupportPassExpiry();
        scheduleSupportPassExpiryRefresh();
      }, Math.max(1, nextMidnight - Date.now()));
    }

    function renderSupportPassForm(tab, error, featureName) {
      supportPassRuntime.tab = tab === 'restore' ? 'restore' : 'plans';
      const restore = supportPassRuntime.tab === 'restore';
      const active = supportPassRuntime.active;
      const email = $('passEmail') ? $('passEmail').value : '';
      const passCode = String(kvGet(KEY_SUPPORT_PASS_CODE, '') || '');
      const expiresAt = supportPassRuntime.payload && Number(supportPassRuntime.payload.exp);
      const hasStoredPass = !!kvGet(KEY_SUPPORT_PASS_TOKEN, '') || !!passCode;
      cleanupExpiredPassClaimSecrets();
      const pendingReferences = readPendingPassClaimReferences();
      const refreshNotice = !active && (supportPassRuntime.refreshRequired || supportPassRuntime.refreshFailed) ?
        '<p class="small-print" role="status">' + esc(supportPassRuntime.refreshError || 'Connect to the internet to refresh and verify your Support Pass.') + '</p>' : '';
      const pendingClaimNotice = pendingReferences.length ?
        '<p class="small-print" role="status">Check each saved purchase separately. Retrying does not start another payment.</p>' +
        pendingReferences.map(function (reference) {
          return '<button type="button" class="btn btn-ghost btn-small" data-action="retry-pass-claim" data-reference="' +
            esc(reference) + '">Finish a payment you started</button>';
        }).join('') : '';
      const showPassSummary = active || (hasStoredPass && Number.isFinite(expiresAt));
      const passSummary = showPassSummary ?
        '<div class="pass-details">' + (active ?
          '<div><strong>Pass Code</strong><p>' + (passCode ? esc(passCode) : 'Not available on this device') + '</p>' +
          (passCode ? '<button type="button" class="btn btn-ghost btn-small" data-action="copy-pass-code">Copy</button>' : '') + '</div>' : '') +
        '<div><strong>Expiration Date</strong><p><span id="supportPassExpiry" aria-live="polite">' +
        (Number.isFinite(expiresAt) ? esc(formatPassExpiry(expiresAt)) : 'Unknown') + '</span></p></div></div>' : '';
      $('supportPassBody').innerHTML =
        '<div class="dlg">' +
        (featureName ? '<p class="pass-feature-prompt">Unlock ' + esc(featureName) + ' with the Support Pass</p>' : '') +
        '<div class="install-hero"><span class="fold-tile big" style="--c:#2f6fed">' + icon('check') + '</span><h2 id="supportPassTitle">' + (active || featureName ? 'Manage Support Pass' : 'Support Pass') + '</h2></div>' +
        refreshNotice + passSummary + pendingClaimNotice +
        '<p style="color:var(--text-muted)">Unlock these benefits with a time-limited pass:</p>' +
        '<ul class="pass-unlocks">' + PASS_FEATURES.map(function (feature) {
          return '<li>' + esc(feature.name) + (feature.available ? '' : ' <span class="pass-coming-soon">Coming soon</span>') + '</li>';
        }).join('') + '</ul>' +
        '<div class="tabs" role="tablist" aria-label="Support Pass options">' +
        '<button type="button" class="tab" role="tab" aria-selected="' + (!restore) + '" data-action="support-tab" data-tab="plans">' + (active ? 'Extend your pass' : 'Get a pass') + '</button>' +
        '<button type="button" class="tab" role="tab" aria-selected="' + restore + '" data-action="support-tab" data-tab="restore">Restore Pass</button></div>' +
        (restore ?
          '<form id="passRestoreForm" novalidate>' +
          '<label class="field"><span>Email</span><input type="email" id="passRestoreEmail" maxlength="100" autocomplete="email" placeholder="you@example.com" required><small class="field-hint">Used only to restore your pass.</small></label>' +
          '<label class="field"><span>Pass Code</span><input type="text" id="passRestoreCode" maxlength="11" autocomplete="off" placeholder="XXXXX-XXXXX" required></label>' +
          '<p class="error-text" id="supportPassError" role="alert">' + esc(error || '') + '</p>' +
          '<div class="dlg-actions"><button type="button" class="btn btn-ghost" data-action="close-dialog">Cancel</button><button type="submit" class="btn">Restore Pass</button></div></form>' :
          (active ? '<p class="small-print">New time is added to the end of your current pass.</p>' : '') +
          '<label class="field"><span>Email</span><input type="email" id="passEmail" maxlength="100" autocomplete="email" placeholder="you@example.com" required></label>' +
          '<p class="error-text" id="supportPassError" role="alert">' + esc(error || '') + '</p>' +
          '<div class="field"><span>Choose your plan</span><div class="pass-plans" role="radiogroup" aria-label="Support Pass plans">' +
          PASS_PLANS.map(function (plan) {
            const label = active ? (plan.id === '30d' ? 'Extend by 1 month' : 'Extend by 2 months') : plan.label;
            return '<button type="button" role="radio" aria-checked="' + (supportPassRuntime.selectedPlan === plan.id) +
              '" class="btn btn-ghost pass-plan' + (supportPassRuntime.selectedPlan === plan.id ? ' is-selected' : '') +
              '" data-action="select-pass-plan" data-plan="' + esc(plan.id) + '"><strong>' + esc(label) +
              '</strong><span>' + esc(plan.detail) + ' · ' + esc(plan.price) + '</span>' +
              (plan.note ? '<small>' + esc(plan.note) + '</small>' : '') + '</button>';
          }).join('') + '</div></div>' +
          '<p class="pass-summary" id="supportPassSummary" aria-live="polite" hidden></p>' +
          '<p class="small-print">You\u2019ll pay on Paystack\u2019s secure page, then return here to get your pass code.</p>' +
          '<div class="dlg-actions"><button type="button" class="btn btn-ghost" data-action="close-dialog">Close</button>' +
          '<button type="button" class="btn" id="passContinueButton" data-action="pass-continue-checkout" disabled>Continue to payment</button></div>') +
        (hasStoredPass ? '<div class="dlg-actions"><button type="button" class="btn btn-ghost btn-small" data-action="remove-support-pass">Remove pass from this device</button></div>' : '') +
        '</div>';
      const emailInput = $('passEmail');
      if (emailInput) emailInput.value = email;
      updatePassCheckoutState();
    }

    function selectPassPlan(planId) {
      if (!PASS_PLANS.some(function (plan) { return plan.id === planId; })) return;
      supportPassRuntime.selectedPlan = planId;
      Array.from($('supportPassBody').querySelectorAll('[data-action="select-pass-plan"]')).forEach(function (button) {
        const selected = button.dataset.plan === planId;
        button.setAttribute('aria-checked', String(selected));
        button.classList.toggle('is-selected', selected);
      });
      updatePassCheckoutState();
    }

    function updatePassCheckoutState() {
      const emailInput = $('passEmail');
      const button = $('passContinueButton');
      if (!emailInput || !button) return;
      const email = emailInput.value.trim();
      const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      const plan = PASS_PLANS.find(function (item) { return item.id === supportPassRuntime.selectedPlan; });
      const summary = $('supportPassSummary');
      const canContinue = validEmail && !!plan && !supportPassRuntime.checkoutStarting;
      button.disabled = !canContinue;
      button.textContent = supportPassRuntime.checkoutStarting ? 'Opening payment page…' : 'Continue to payment';
      if (summary) {
        summary.hidden = !validEmail || !plan;
        summary.textContent = validEmail && plan ?
          (supportPassRuntime.active ? (plan.id === '30d' ? 'Extend by 1 month' : 'Extend by 2 months') : plan.label) +
          ', ' + plan.price + ', for ' + email : '';
      }
    }

    function confirmRemoveSupportPass() {
      askConfirm('Remove Support Pass from this device?', 'This removes the saved pass token and Pass Code from this device. It does not cancel your purchase.', 'Remove pass', function () {
        removeSupportPass().catch(function () { toast('Could not remove the Support Pass from this device.'); });
      });
    }

    async function removeSupportPass() {
      const deleted = await Promise.all([
        kvDelete(KEY_SUPPORT_PASS_TOKEN),
        kvDelete(KEY_SUPPORT_PASS_CODE),
        kvDelete(KEY_SUPPORT_PASS_CLOCK_LOCKED)
      ]);
      if (deleted.some(function (succeeded) { return !succeeded; })) {
        throw new Error('Support Pass data could not be deleted from storage.');
      }
      supportPassRuntime.payload = null;
      supportPassRuntime.verified = false;
      supportPassRuntime.refreshRequired = false;
      supportPassRuntime.refreshFailed = false;
      await hasPass();
      renderSupportPassForm('plans');
      toast('Support Pass removed from this device.');
    }

    function showPassCode(code, plan, expiresAt) {
      const expiry = supportPassRuntime.payload && Number(supportPassRuntime.payload.exp);
      const expiryText = Number.isFinite(expiry) ?
        '<span id="supportPassExpiry" aria-live="polite">' + esc(formatPassExpiry(expiry)) + '</span>' : esc(expiresAt || '');
      $('supportPassBody').innerHTML =
        '<div class="dlg"><div class="install-hero"><span class="fold-tile big" style="--c:#2f6fed">' + icon('check') + '</span><h2 id="supportPassTitle">Your Support Pass is ready</h2></div>' +
        (code ?
          '<p style="color:var(--text-muted)">Save this Pass Code somewhere safe; you can use it with your email to restore your pass.</p>' +
          '<p class="pass-code" aria-label="Pass Code">' + esc(code) + '</p>' :
          '<p style="color:var(--text-muted)">Your pass is active, but no Pass Code was returned. Do not make another payment. Contact deskall.gh@gmail.com if you need help restoring this pass.</p>') +
        '<p class="small-print">' + (plan ? 'Plan: ' + esc(plan) + '. ' : '') + (expiryText ? 'Expires: ' + expiryText + '.' : '') + '</p>' +
        '<div class="dlg-actions">' + (code ? '<button type="button" class="btn btn-ghost" data-action="copy-pass-code">Copy Pass Code</button>' : '') +
        '<button type="button" class="btn" data-action="close-dialog">' + (code ? 'I saved my code' : 'Close') + '</button></div></div>';
      if (!$('supportPassDialog').open) $('supportPassDialog').showModal();
    }

    async function beginPassCheckout() {
      const emailInput = $('passEmail');
      const error = $('supportPassError');
      if (!emailInput || !error) return;
      const email = emailInput.value.trim();
      const plan = PASS_PLANS.find(function (item) { return item.id === supportPassRuntime.selectedPlan; });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        error.textContent = 'Please enter a valid email address.';
        emailInput.focus();
        return;
      }
      if (!plan || supportPassRuntime.checkoutStarting) return;
      supportPassRuntime.checkoutStarting = true;
      updatePassCheckoutState();
      try {
        error.textContent = '';
        const result = await passApiRequest('checkout', { email: email, plan: plan.id, user_id: '' });
        const authorization = new URL(result.authorization_url);
        if (authorization.protocol !== 'https:' || authorization.hostname !== 'checkout.paystack.com' ||
            authorization.username || authorization.password || authorization.port) {
          throw new Error('The payment link is invalid.');
        }
        const reference = result.reference || result.ref || result.payment_reference;
        if (!isValidPassReference(reference) || typeof result.claim_secret !== 'string' ||
            !result.claim_secret || result.claim_secret.length > 4096) {
          throw new Error('Could not prepare your Support Pass claim. Please retry checkout or use Restore Pass.');
        }
        if (!savePassClaimSecret(reference, result.claim_secret)) {
          throw new Error('Checkout was not opened because this device could not save the purchase activation details. No payment has been started. Try again later or contact deskall.gh@gmail.com for help.');
        }
        track('checkout_started', { plan: analyticsPassPlan(plan.id) });
        window.location.assign(authorization.href);
      } catch (e) {
        error.textContent = e.message || 'Could not start checkout. Please try again.';
      } finally {
        supportPassRuntime.checkoutStarting = false;
        updatePassCheckoutState();
      }
    }

    async function restoreSupportPass(event) {
      event.preventDefault();
      const email = $('passRestoreEmail').value.trim();
      const code = $('passRestoreCode').value.trim().toUpperCase();
      const error = $('supportPassError');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        error.textContent = 'Please enter a valid email address.';
        $('passRestoreEmail').focus();
        return;
      }
      if (!/^[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(code)) {
        error.textContent = 'Enter your Pass Code in the XXXXX-XXXXX format.';
        $('passRestoreCode').focus();
        return;
      }
      try {
        error.textContent = '';
        const result = await passApiRequest('restore', { email: email, code: code, device_id: getSupportPassDeviceId() });
        if (!result.token || !(await saveVerifiedPass(result.token, code, true))) throw new Error('The pass could not be verified or saved. Check your details and try again.');
        track('pass_activated', { plan: analyticsPassPlan(supportPassRuntime.payload.plan) });
        renderSupportPassForm('plans');
        $('supportPassBody').insertAdjacentHTML('afterbegin', '<p class="small-print" role="status">Your Support Pass has been restored on this device.</p>');
      } catch (e) {
        renderSupportPassForm('restore', e.message || 'Could not restore the pass. Check your details and try again.');
      }
    }

    async function claimReturnedPass(reference) {
      if (supportPassRuntime.claiming) return false;
      if (!isValidPassReference(reference)) {
        showMissingPassClaim();
        return false;
      }
      const claimSecret = readPassClaimSecret(reference);
      if (!claimSecret) {
        showMissingPassClaim();
        return false;
      }
      supportPassRuntime.claiming = true;
      openSupportPassDialog('plans');
      const claimError = $('supportPassError');
      if (claimError) claimError.textContent = 'Checking your payment and activating your Support Pass...';
      try {
        const result = await passApiRequest('status', { reference: reference, claim_secret: claimSecret, device_id: getSupportPassDeviceId() });
        if (!result || result.pending || !result.token) {
          throw new Error('Your payment has not been confirmed yet. No new payment was started. The details for this purchase are saved on this device so you can check it again later. If you were charged and still need help, contact deskall.gh@gmail.com with your payment receipt.');
        }
        if (!(await saveVerifiedPass(result.token, result.code || null, true))) throw new Error('The returned pass could not be verified or saved.');
        track('pass_activated', { plan: analyticsPassPlan(supportPassRuntime.payload.plan) });
        showPassCode(result.code || null, result.plan, result.expiresAt);
        const secretDeleted = deletePassClaimSecret(reference);
        removePassReturnParameters();
        if (!secretDeleted) {
          toast('Your pass is ready, but temporary checkout data could not be removed from this device.');
        }
      } catch (e) {
        openSupportPassDialog('plans');
        const error = $('supportPassError');
        if (error) {
          const message = e.message || 'Could not confirm your Support Pass.';
          error.textContent = message.indexOf('deskall.gh@gmail.com') !== -1 ? message :
            message + ' No new payment was started. Your details for this purchase are still saved. Retry this purchase later or contact deskall.gh@gmail.com with your payment receipt.';
        }
      } finally {
        supportPassRuntime.claiming = false;
      }
      return supportPassRuntime.active;
    }

    function handlePassReturnUrl() {
      const url = new URL(window.location.href);
      const completed = url.searchParams.get('pass') === 'done';
      const reference = url.searchParams.get('ref');
      if (completed) {
        removePassReturnParameters();
        claimReturnedPass(reference);
      }
    }

    async function copySupportPassCode() {
      const code = String(kvGet(KEY_SUPPORT_PASS_CODE, '') || '');
      if (!code) {
        toast('No Pass Code is saved on this device.');
        return;
      }
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        toast('Copying isn\u2019t supported in this browser.');
        return;
      }
      try {
        await navigator.clipboard.writeText(code);
        toast('Pass Code copied');
      } catch (e) {
        toast('Couldn\u2019t copy the Pass Code. Please try again.');
      }
    }

    document.addEventListener('submit', function (e) {
      if (e.target.id === 'passRestoreForm') restoreSupportPass(e);
    });


    /* L6. Dashboard widgets */

    /* Widget options shown in Settings. */
    const WIDGET_CATALOG = [
      { id: 'clock', name: 'Clock', desc: "Live time and today's date.", render: widgetClock },
      { id: 'countdown', name: 'Next deadline', desc: 'A live countdown to your next deadline.', render: widgetCountdown },
      { id: 'today', name: 'Due today', desc: 'Everything due today or overdue.', render: widgetToday },
      { id: 'week', name: 'This week', desc: LAUNCH.weeklyCheckin ? 'Deadlines ahead and weekly check-in progress.' : 'Deadlines ahead.', render: widgetWeek },
      { id: 'focus', name: 'Focus timer', desc: 'A study timer with 15, 30, 45 and 60 minute options.', render: widgetFocus },
      { id: 'note', name: 'Quick note', desc: 'A scratch pad that saves as you type.', render: widgetNote }
    ];

    function widgetAvailableAtLaunch(widget) {
      if (widget.id === 'clock') return LAUNCH.clockWidget;
      if (widget.id === 'today') return LAUNCH.dueToday;
      if (widget.id === 'focus') return LAUNCH.focusTimer;
      return true;
    }

    const timer = { len: 25 * 60, remaining: 25 * 60, running: false, endAt: 0 };   // the focus timer's memory
    let noteTimer = null;

    /* Draws enabled widgets or the setup prompt. */
    function renderWidgets() {
      const area = $('widgetArea');
      const ids = state.settings.widgets;
      const selected = WIDGET_CATALOG.filter(function (w) {
        return widgetAvailableAtLaunch(w) && ids.indexOf(w.id) > -1;
      });
      if (!selected.length) {
        area.innerHTML = '';
        return;
      }
      area.innerHTML = '<div class="widgets">' + selected.map(function (w) { return w.render(); }).join('') + '</div>';
    }

    /* Switches a widget on or off (from the Settings page). */
    function toggleWidget(id, on) {
      const widget = WIDGET_CATALOG.find(function (item) { return item.id === id; });
      if (!widget || !widgetAvailableAtLaunch(widget)) return;
      const cur = state.settings.widgets;
      state.settings.widgets = WIDGET_CATALOG.map(function (w) { return w.id; })
        .filter(function (wid) { return wid === id ? on : cur.indexOf(wid) > -1; });
      saveState();
      toast(on ? 'Widget added to your dashboard' : 'Widget removed');
    }

    /* "10:42 AM" style time. */
    function clockText() { return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }

    /* The exact moment a deadline is due (end of day if no time was set). */
    function dueDateTime(d) {
      const x = parseDateStr(d.date);
      const p = (d.time || '23:59').split(':').map(Number);
      x.setHours(p[0], p[1], 0, 0);
      return x;
    }

    /* "2d 5h", "3h 12m" or "9m 05s" until a moment in time. */
    function countdownText(iso) {
      const ms = new Date(iso) - new Date();
      if (ms <= 0) return 'Overdue';
      const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
      if (d > 0) return d + 'd ' + h + 'h';
      if (h > 0) return h + 'h ' + m + 'm';
      return m + 'm ' + pad(s % 60) + 's';
    }

    /* Widget: clock. */
    function widgetClock() {
      return '<div class="widget w-dark"><div class="w-label">Right now</div><div class="w-big" data-live="clock">' + esc(clockText()) + '</div>' +
        '<div class="w-sub">' + esc(new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })) + '</div></div>';
    }

    /* Widget: live countdown to the next open deadline. */
    function widgetCountdown() {
      const next = nextUpcomingDeadline();
      if (!next) return '<div class="widget"><div class="w-label">Next deadline</div><div class="w-big w-empty-deadline">No upcoming deadlines</div></div>';
      const iso = dueDateTime(next).toISOString();
      return '<div class="widget w-click" style="border-left:5px solid ' + courseColor(next.course) + '" data-action="view-deadline" data-id="' + esc(next.id) + '">' +
        '<div class="w-label">Next deadline</div><div class="w-big" data-live="countdown" data-due="' + iso + '">' + esc(countdownText(iso)) + '</div>' +
        '<div class="w-sub">' + esc(next.title) + ' (' + esc(courseName(next.course)) + ')</div></div>';
    }

    /* Widget: what is due today (and anything overdue). */
    function widgetToday() {
      const t = todayStr();
      const items = sortedDeadlines().filter(function (d) { return !d.done && d.date <= t; }).slice(0, 4);
      const body = items.length
        ? '<div class="w-list">' + items.map(function (d) {
          return '<button class="w-item" data-action="view-deadline" data-id="' + esc(d.id) + '"><span>' + esc(d.title) + '</span><small>' +
            esc(dueInfo(d).overdue ? 'Overdue' : (d.time ? formatTime(d.time) : 'Today')) + '</small></button>';
        }).join('') + '</div>'
        : '<div class="w-sub" style="margin-top:6px">Nothing due today.</div>';
      return '<div class="widget"><div class="w-label">Due today</div>' + body + '</div>';
    }

    /* How many weekly check-in items are ticked, out of the total. */
    function weeklyProgress() {
      const roots = rootFolders();
      let done = 0, total = roots.length + APP_SETTINGS.EXTRA_WEEKLY_TASKS.length;
      roots.forEach(function (f) { if (isChecked('slides:' + f.id)) done++; });
      APP_SETTINGS.EXTRA_WEEKLY_TASKS.forEach(function (t, i) { if (isChecked('extra:' + i)) done++; });
      return { done: done, total: total };
    }

    /* Widget: this week at a glance. */
    function widgetWeek() {
      const t = todayStr(), end = new Date();
      end.setDate(end.getDate() + 7);
      const endStr = toDateStr(end);
      const ahead = state.deadlines.filter(function (d) { return !d.done && d.date >= t && d.date <= endStr; }).length;
      if (!LAUNCH.weeklyCheckin) {
        return '<div class="widget"><div class="w-label">This week</div><div class="w-big">' + ahead + '</div>' +
          '<div class="w-sub">' + (ahead === 1 ? 'deadline' : 'deadlines') + ' in the next 7 days</div></div>';
      }
      const pr = weeklyProgress();
      const pct = pr.total ? Math.round(pr.done / pr.total * 100) : 0;
      return '<div class="widget"><div class="w-label">This week</div><div class="w-big">' + ahead + '</div>' +
        '<div class="w-sub">' + (ahead === 1 ? 'deadline' : 'deadlines') + ' in the next 7 days</div>' +
        '<div class="progress" aria-hidden="true"><div style="width:' + pct + '%"></div></div>' +
        '<div class="w-sub">Weekly check-in: ' + pr.done + ' of ' + pr.total + ' done</div></div>';
    }

    /* Seconds left on the focus timer. */
    function timerRemaining() { return timer.running ? Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000)) : timer.remaining; }

    /* "25:00" style text for the timer. */
    function timerText() { const r = timerRemaining(); return pad(Math.floor(r / 60)) + ':' + pad(r % 60); }

    /* Start or pause the focus timer. */
    function toggleTimer() {
      if (timer.running) {
        timer.remaining = timerRemaining();
        timer.running = false;
      } else {
        if (timer.remaining <= 0) timer.remaining = timer.len;
        timer.endAt = Date.now() + timer.remaining * 1000;
        timer.running = true;
      }
      renderWidgets();
    }

    /* Widget: focus timer. */
    function widgetFocus() {
      const chips = [15, 30, 45, 60].map(function (m) {
        return '<button class="w-chip ' + (timer.len === m * 60 ? 'on' : '') + '" data-action="timer-len" data-min="' + m + '">' + m + ' min</button>';
      }).join('');
      return '<div class="widget"><div class="w-label">Focus timer</div><div class="w-big" data-live="timer">' + timerText() + '</div>' +
        '<div class="w-btns"><button class="btn btn-small" data-action="timer-toggle">' + (timer.running ? 'Pause' : 'Start') + '</button>' +
        '<button class="btn btn-ghost btn-small" data-action="timer-reset">Reset</button></div><div class="w-btns">' + chips + '</div></div>';
    }

    /* The saved text of the quick note. */
    function getNote() { return kvGet(KEY_NOTE, ''); }

    /* Widget: quick note (saved on this device as you type). */
    function widgetNote() {
      return '<div class="widget wide"><div class="w-label">Quick note</div>' +
        '<textarea id="noteWidget" maxlength="2000" placeholder="Jot something down\u2026" aria-label="Quick note">' + esc(getNote()) + '</textarea></div>';
    }

    /* Saves the note shortly after you stop typing. */
    document.addEventListener('input', function (e) {
      if (e.target.id === 'passEmail') updatePassCheckoutState();
      if (e.target.id !== 'noteWidget') return;
      const v = e.target.value;
      clearTimeout(noteTimer);
      noteTimer = setTimeout(function () { kvSet(KEY_NOTE, v); }, 400);
    });

    /* Updates live widget values every second. */
    function tickWidgets() {
      if (timer.running && timerRemaining() <= 0) {
        timer.running = false;
        timer.remaining = 0;
        toast('Focus session finished. Nice work!');
        try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) { /* ignore */ }
        if (ui.view === 'dashboard') renderWidgets();
      }
      document.querySelectorAll('[data-live]').forEach(function (el) {
        const k = el.dataset.live;
        if (k === 'clock') el.textContent = clockText();
        else if (k === 'countdown') el.textContent = countdownText(el.dataset.due);
        else if (k === 'timer') el.textContent = timerText();
      });
    }


    /* L7. Weekly timetable */

    const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    /* Weekday order follows the week-start setting. */
    function weekDayOrder() {
      return APP_SETTINGS.WEEK_STARTS_ON_MONDAY ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
    }

    /* "09:30" -> 570 (minutes since midnight). */
    function timeToMinutes(t) {
      return parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3, 5), 10);
    }

    /* The classes on one weekday, earliest first. */
    function classesOn(day) {
      return state.timetable.filter(function (c) { return c.day === day; })
        .sort(function (a, b) { return a.start < b.start ? -1 : (a.start > b.start ? 1 : 0); });
    }

    /* What to call a class: its own title, or else the course name. */
    function classLabel(c) { return c.title || courseName(c.course); }

    /* Formats a room label, or returns empty when unset. */
    function roomText(c) {
      if (!c.room) return '';
      return /^room\b/i.test(c.room) ? c.room : 'Room ' + c.room;
    }

    /* One colored class block (used in the desktop columns and the mobile day list). */
    function classBlockHTML(c) {
      return '<button type="button" class="tt-class" style="--c:' + courseColor(c.course) + '" data-action="edit-class" data-id="' + esc(c.id) + '">' +
        '<strong>' + esc(classLabel(c)) + '</strong>' +
        '<span>' + esc(formatTime(c.start)) + ' \u2013 ' + esc(formatTime(c.end)) + '</span>' +
        (c.room ? '<small>' + esc(roomText(c)) + '</small>' : '') + '</button>';
    }

    /* Draws the desktop and mobile timetable. */
    function renderTimetable() {
      const card = $('timetableCard');
      const today = new Date().getDay();
      const order = weekDayOrder();
      let html = '<div class="card-head"><h2>Weekly timetable</h2>' +
        '<button class="btn btn-small" data-action="add-class" data-day="' + ui.ttDay + '">' + icon('plus') + '<span>Add class</span></button></div>';

      if (!state.timetable.length) {
        card.innerHTML = html + '<div class="empty"><strong>No classes yet</strong>Add your weekly lectures and labs. They will show here and on your dashboard.<br>' +
          '<button class="btn" data-action="add-class" data-day="' + today + '">Add a class</button></div>';
        return;
      }

      /* Desktop / tablet: one column per day */
      html += '<div class="tt-grid">' + order.map(function (day) {
        const list = classesOn(day);
        return '<div class="tt-col' + (day === today ? ' is-today' : '') + '"><div class="tt-col-head">' + DAY_SHORT[day] + '</div>' +
          (list.length ? list.map(classBlockHTML).join('') : '<div class="tt-none">\u2014</div>') + '</div>';
      }).join('') + '</div>';

      /* Phone: day pills, one day at a time (starts on today) */
      const dayList = classesOn(ui.ttDay);
      html += '<div class="tt-mobile"><div class="tt-pills" role="group" aria-label="Choose a day">' + order.map(function (day) {
        return '<button type="button" class="tt-pill' + (day === ui.ttDay ? ' active' : '') + (day === today ? ' is-today' : '') + '" data-action="tt-day" data-day="' + day + '" aria-pressed="' + (day === ui.ttDay) + '">' + DAY_SHORT[day] + '</button>';
      }).join('') + '</div><div class="tt-day-list">' +
        (dayList.length ? dayList.map(classBlockHTML).join('') : '<div class="empty">No classes on ' + DAY_NAMES[ui.ttDay] + '.</div>') + '</div></div>';
      card.innerHTML = html;
    }

    /* Opens the class dialog to add or edit entries. */
    function openTimetableModal(opts) {
      opts = opts || {};
      const editing = opts.id ? state.timetable.find(function (c) { return c.id === opts.id; }) : null;
      const byDay = {};
      (editing ? classGroup(editing) : []).forEach(function (c) { byDay[c.day] = c; });
      ui.editingClassId = editing ? editing.id : null;
      $('ttDlgTitle').textContent = editing ? 'Edit class' : 'Add class';
      $('ttDeleteBtn').hidden = !editing;
      $('ttError').textContent = '';
      $('ttCourse').innerHTML = rootFolders().map(function (f) { return '<option value="' + esc(f.id) + '">' + esc(f.name) + '</option>'; }).join('') +
        '<option value="">General (no course)</option>';
      const startDay = (opts.day !== undefined && opts.day !== '') ? Number(opts.day) : ui.ttDay;
      /* One row per weekday: tick it, then set the times for that day */
      $('ttDays').innerHTML = weekDayOrder().map(function (d) {
        const c = byDay[d];
        const on = editing ? !!c : d === startDay;
        return '<div class="tt-dayrow" data-day="' + d + '">' +
          '<label class="tt-daypick"><input type="checkbox" value="' + d + '"' + (on ? ' checked' : '') + '><span>' + DAY_SHORT[d] + '</span></label>' +
          '<div class="tt-times"' + (on ? '' : ' hidden') + '>' +
          '<input type="time" class="tt-s" aria-label="' + DAY_NAMES[d] + ' start time" value="' + (c ? c.start : '09:00') + '">' +
          '<span>to</span>' +
          '<input type="time" class="tt-e" aria-label="' + DAY_NAMES[d] + ' end time" value="' + (c ? c.end : '10:00') + '"></div></div>';
      }).join('');
      if (editing) {
        $('ttCourse').value = editing.course;
        $('ttTitle').value = editing.title;
        $('ttRoom').value = editing.room;
      } else {
        $('ttCourse').value = rootFolders()[0] ? rootFolders()[0].id : '';
        $('ttTitle').value = '';
        $('ttRoom').value = '';
      }
      $('timetableDialog').showModal();
      $('ttTitle').focus();
    }

    /* Shows time fields when a day is selected. */
    function onTtDayChange(e) {
      const box = e.target;
      if (!box.matches || !box.matches('input[type="checkbox"]')) return;
      const row = box.closest('.tt-dayrow');
      row.querySelector('.tt-times').hidden = !box.checked;
      if (!box.checked) return;
      const other = Array.prototype.slice.call($('ttDays').querySelectorAll('.tt-dayrow')).find(function (r) {
        return r !== row && r.querySelector('input[type="checkbox"]').checked;
      });
      if (other) {
        row.querySelector('.tt-s').value = other.querySelector('.tt-s').value;
        row.querySelector('.tt-e').value = other.querySelector('.tt-e').value;
      }
    }

    /* Returns all entries for a grouped class. */
    function classGroup(c) {
      if (!c.gid) return [c];
      return state.timetable.filter(function (x) { return x.gid === c.gid; });
    }

    /* Validates and saves one entry per selected day. */
    function saveClass(e) {
      e.preventDefault();
      const err = $('ttError');
      const days = [];
      const rows = Array.prototype.slice.call($('ttDays').querySelectorAll('.tt-dayrow'));
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (!r.querySelector('input[type="checkbox"]').checked) continue;
        const d = Number(r.dataset.day), s = r.querySelector('.tt-s').value, en = r.querySelector('.tt-e').value;
        if (!s || !en) { err.textContent = 'Choose a start and an end time for ' + DAY_NAMES[d] + '.'; return; }
        if (en <= s) { err.textContent = DAY_NAMES[d] + ' must end after it starts.'; return; }
        days.push({ day: d, start: s, end: en });
      }
      if (!days.length) { err.textContent = 'Tick at least one day.'; return; }
      const wasEditing = !!ui.editingClassId;
      const old = wasEditing ? state.timetable.find(function (x) { return x.id === ui.editingClassId; }) : null;
      const gid = (old && old.gid) || uid();
      if (old) {                                        // replace every day of the class being edited
        const drop = classGroup(old).map(function (x) { return x.id; });
        state.timetable = state.timetable.filter(function (x) { return drop.indexOf(x.id) === -1; });
      }
      const base = { gid: gid, course: $('ttCourse').value, title: $('ttTitle').value.trim(), room: $('ttRoom').value.trim() };
      days.forEach(function (d) { state.timetable.push(Object.assign({ id: uid() }, base, d)); });
      const dayNums = days.map(function (d) { return d.day; });
      ui.ttDay = dayNums.indexOf(ui.ttDay) > -1 ? ui.ttDay : dayNums[0];
      saveState();
      track('class_saved');
      if (!wasEditing) trackFirstItemAdded();
      $('timetableDialog').close();
      renderAll();
      toast(wasEditing ? 'Class updated' : (days.length > 1 ? 'Class added on ' + days.length + ' days' : 'Class added'));
    }

    /* Deletes a class (all of its days) after confirming. */
    function deleteClass(id, closeModalFirst) {
      const c = state.timetable.find(function (x) { return x.id === id; });
      if (!c) return;
      const group = classGroup(c);
      const dayText = group.map(function (x) { return x.day; }).sort(function (a, b) { return a - b; }).map(function (d) { return DAY_SHORT[d]; }).join(', ');
      if (closeModalFirst) $('timetableDialog').close();
      askConfirm('Delete this class?', classLabel(c) + ' (' + dayText + ') will be removed.', 'Delete class', function () {
        const drop = group.map(function (x) { return x.id; });
        state.timetable = state.timetable.filter(function (x) { return drop.indexOf(x.id) === -1; });
        saveState(); renderAll(); toast('Class deleted');
      });
    }

    /* Gets today's or tomorrow's timestamp for a class time. */
    function classTimeTs(c, hhmm, offset) {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      d.setHours(parseInt(hhmm.slice(0, 2), 10), parseInt(hhmm.slice(3, 5), 10), 0, 0);
      return d.getTime();
    }

    /* 93784000 -> "1d 2h 03m 04s" (the live countdown text). */
    function formatCountdown(ms) {
      const t = Math.floor(Math.max(0, ms) / 1000);
      const d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
      return (d ? d + 'd ' : '') + (d || h ? h + 'h ' : '') + pad(m) + 'm ' + pad(s) + 's';
    }

    /* Countdown markup for a class alert. */
    function countdownHTML(a) {
      if (!a.countdownTo) return '';
      return ' \u2014 starts in <b class="cd" data-countdown="' + a.countdownTo + '">' + formatCountdown(a.countdownTo - Date.now()) + '</b>';
    }

    /* Updates class countdowns and refreshes expired alerts. */
    function tickClassCountdowns() {
      let expired = false;
      document.querySelectorAll('[data-countdown]').forEach(function (el) {
        const left = Number(el.dataset.countdown) - Date.now();
        if (left <= 0) expired = true; else el.textContent = formatCountdown(left);
      });
      if (!expired) return;
      renderBell(); renderBanner();
      if ($('alertsDialog').open) $('alertsBody').innerHTML = alertListHTML();
      if (ui.view === 'dashboard' && !document.querySelector('dialog[open]')) renderTodayClasses();
    }

    /* Draws today's classes when any are scheduled. */
    function renderTodayClasses() {
      const area = $('classesArea');
      if (!state.timetable.length) { area.innerHTML = ''; return; }
      const now = new Date();
      const mins = now.getHours() * 60 + now.getMinutes();
      const list = classesOn(now.getDay());
      const current = list.find(function (c) { return timeToMinutes(c.start) <= mins && mins < timeToMinutes(c.end); });
      const next = list.find(function (c) { return timeToMinutes(c.start) > mins; });
      let tag, main, sub = '', c = null, cdTs = 0;
      if (current) {
        c = current; tag = 'In class now';
        main = classLabel(c) + ' until ' + formatTime(c.end);
        sub = [roomText(c), next ? 'Then ' + classLabel(next) + ' at ' + formatTime(next.start) : ''].filter(Boolean).join(' \u2022 ');
      } else if (next) {
        c = next; tag = 'Next class'; cdTs = classTimeTs(c, c.start, 0);
        main = classLabel(c) + ' at ' + formatTime(c.start);
        sub = roomText(c);
      } else {
        tag = 'Today\u2019s classes';
        main = list.length ? 'All done for today' : 'No classes today';
      }
      area.innerHTML = '<div class="card today-classes" style="--c:' + (c ? courseColor(c.course) : 'var(--primary)') + '">' +
        '<span class="tc-icon">' + icon('clock') + '</span>' +
        '<div class="tc-text"><small>' + esc(tag) + (list.length ? ' \u2022 ' + list.length + ' today' : '') + '</small><strong>' + esc(main) + '</strong>' +
        ((sub || cdTs) ? '<span>' + esc(sub) + (cdTs ? (sub ? ' \u2022 ' : '') + 'starts in <b class="cd" data-countdown="' + cdTs + '">' + formatCountdown(cdTs - Date.now()) + '</b>' : '') + '</span>' : '') + '</div>' +
        '<button class="btn btn-ghost btn-small" data-action="nav" data-view="timetable">Timetable</button></div>';
    }


    /* L8. Share a deadline */

    /* Shares or copies a deadline summary. */
    function shareDeadline(id) {
      const d = state.deadlines.find(function (x) { return x.id === id; });
      if (!d) return;
      const fullDate = parseDateStr(d.date).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
      const text = '\uD83D\uDCCC ' + d.title + '\n' +
        'Course: ' + courseName(d.course) + '\n' +
        'Type: ' + d.type + '\n' +
        'Due: ' + fullDate + (d.time ? ' at ' + formatTime(d.time) : '') + '\n\n' +
        'Tracked with ' + APP_INFO.NAME + '\n' + window.location.origin;
      if (navigator.share) {
        navigator.share({ title: d.title, text: text }).then(
          function () { track('deadline_shared'); },
          function (err) { if (!err || err.name !== 'AbortError') copyShareText(text); }
        );
        return;
      }
      copyShareText(text);
    }

    /* Copies the message so it can be pasted into WhatsApp. */
    function copyShareText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          function () {
            track('deadline_shared');
            toast('Copied \u2014 ready to paste in WhatsApp!');
          },
          function () { toast('Couldn\u2019t copy. Please try again.'); }
        );
      } else {
        toast('Sharing isn\u2019t supported in this browser.');
      }
    }


    /* L9. Backup reminder */

    /* True once the student has anything worth backing up. */
    function hasSavedData() {
      return state.folders.length > 0 || state.deadlines.length > 0 || state.files.length > 0;
    }

    /* Is a reminder due? (14+ days since the last backup AND since the last "Later") */
    function backupReminderDue() {
      if (!LAUNCH.promoBanners) return false;
      if (!hasSavedData()) return false;
      const gap = APP_SETTINGS.BACKUP_REMIND_DAYS * 86400000;
      const now = Date.now();
      const last = Number(kvGet(KEY_LAST_BACKUP, 0)) || 0;
      const snooze = Number(kvGet(KEY_BACKUP_SNOOZE, 0)) || 0;
      if (last && now - last < gap) return false;
      if (now < snooze) return false;
      return true;
    }

    /* Checks a little after opening, never instantly. */
    function scheduleBackupBanner() {
      setTimeout(function () { showBackupBanner(false); }, 15000);
    }

    /* Slides the backup reminder up without covering a pop-up. */
    function showBackupBanner(retried) {
      if (!LAUNCH.promoBanners) return;
      if (!backupReminderDue()) return;
      if (document.querySelector('dialog[open]')) {
        if (!retried) setTimeout(function () { showBackupBanner(true); }, 20000);
        return;
      }
      const b = $('backupBanner');
      b.innerHTML = '<span class="fold-tile" style="--c:#2f6fed">' + icon('download') + '</span>' +
        '<div class="db-text"><strong>Time for a quick backup?</strong>' +
        '<span>Saving a backup file keeps your courses, deadlines and files safe if you ever clear this browser or change phones.</span>' +
        '<div class="db-actions"><button class="btn btn-small" data-action="backup-export">Export backup</button>' +
        '<button class="btn btn-ghost btn-small" data-action="backup-later">Later</button></div></div>';
      b.hidden = false;
    }

    /* Hides the banner. */
    function hideBackupBanner() { $('backupBanner').hidden = true; }

    /* "Later": stay quiet for another BACKUP_REMIND_DAYS days. */
    function snoozeBackupBanner() {
      if (!LAUNCH.promoBanners) return;
      hideBackupBanner();
      kvSet(KEY_BACKUP_SNOOZE, Date.now() + APP_SETTINGS.BACKUP_REMIND_DAYS * 86400000);
    }


    /* M. Startup */

    /* Loads saved data and starts the app. */
    async function init() {
      db = await openDatabase();
      storageWorks = !!db;
      if (db) {
        await loadAllValues();             // read every small saved value into memory
        await migrateLegacyStorage();      // one-time move from the old localStorage (existing students)
        requestPersistentStorage();        // ask the browser not to auto-clear our data
      } else {
        /* Use legacy data for this visit if IndexedDB is blocked. */
        try { const raw = localStorage.getItem(LEGACY_KEYS.state); if (raw) kvCache[KEY_STATE] = raw; } catch (e) { /* ignore */ }
      }

      cleanupExpiredPassClaimSecrets();
      setupPWA();
      loadUiPrefs();
      const saved = loadState();
      if (saved) {
        state = saved;
      } else {
        state = emptyState();   // Start new users with a clean slate.
        saveState();
      }
      applySettings();
      ui.folderId = rootFolders()[0] ? rootFolders()[0].id : null;
      showView('dashboard');
      maybeShowWelcome();
      if (LAUNCH.promoBanners) scheduleBackupBanner();
      scheduleSupportPassExpiryRefresh();
      initializeSupportPass().catch(function (error) { toast(error.message || 'Could not verify the Support Pass.'); });
      handlePassReturnUrl();
      setInterval(tickClassCountdowns, 1000);   // live class countdowns
      setInterval(tickWidgets, 1000);   // Keep widgets updated.
      setInterval(monitorSupportPass, 60000);

      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) {
          if (ui.view === 'calendar') renderHeader();
          maybeShowQueuedPrompt();
        }
      });

      /* Re-check alerts every minute so "Due in 2 days" stays correct overnight */
      setInterval(function () {
        if (document.hidden) return;
        renderHeader(); renderBell(); renderBanner();
        const typing = document.activeElement && document.activeElement.tagName === 'TEXTAREA';   // don't redraw while typing a note
        if (ui.view === 'dashboard' && !typing && !document.querySelector('dialog[open]')) renderDashboard();
      }, 60000);
    }

    init().catch(function (e) { console.error('StudyDesk failed to start', e); });