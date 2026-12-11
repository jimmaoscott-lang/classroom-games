/**
 * STUDIO '68 - Guitar Hero style review game
 * Code.gs  |  Build 4 (one Sheet, many teachers: Teachers tab, Teacher column on the Roster,
 *                      teacher sign-in picker, Radio by teacher + period, dashboard roles)
 *            Build 4.1: Settings > Game link (the menu and Links tab showed an old link).
 *            Build 4.2: Studio 68 > Add demo data / Remove demo data (fake students for showing reports).
 *            Build 4.3: Hold the Keep runs from this web app (link + ?game=keep). Same sign-in, same
 *                       question sets, same Results tab (Event tag "Hold the Keep").
 *            Build 4.4: One student link for both games (?game=pick): a page with a button for each game.
 *            Build 4.5: Review Game Hub. The game list lives in games/registry.json on GitHub (one entry per
 *                       game), so a new game needs no Code.gs paste: ?game=ID, the picker and the teacher hub
 *                       all read it. Teacher hub: Games tab (who plays what) and All-Time Results (every
 *                       review combined or one review at a time, all dates).
 *            Build 3 added the teacher dashboard (web app link + ?teacher=1).
 *
 * Built from The Exiled Crown's reporting system (shared/reporting/exiled-crown-Code.gs.reference).
 * - Serves the game page from GitHub (live branch for students, ?test=1 for main)
 * - Roster sign-in, self sign-up by class period, backup codes
 * - Sets tab picks which question tabs are open
 * - Writes every answer to Results, every song played to Song Plays
 * - Saves tab keeps records, unlocks and songs; Radio tab holds shared songs
 * - Teacher menu "Studio 68": Set up tabs, Update reports, Make student report, backup codes, Radio on/off, New season
 */

var GAME_VERSION = 'Build 4.5';

// The game page loads straight from GitHub, so new builds need no pasting.
//   Student link:       .../exec          -> the "live" branch
//   Teacher test link:  .../exec?test=1   -> the "main" branch (newest build, not live yet)
// If GitHub cannot be reached, the small Index file saved in this Apps Script project is shown.
var GITHUB_RAW = 'https://raw.githubusercontent.com/jimmaoscott-lang/classroom-games/';
var PAGE_PATH = '/games/studio-68/game/index.html';
var KEEP_PATH = '/games/hold-the-keep/game/index.html';   // Hold the Keep: web app link + ?game=keep
var PICK_PATH = '/games/picker/index.html';               // Pick a game: web app link + ?game=pick
var REGISTRY_PATH = '/games/registry.json';               // the list of games (one entry per game)

// Used only if games/registry.json cannot be read. Keep in step with games/registry.json.
var GAMES_DEFAULT = [
  { id: 'studio', name: 'Studio 68', what: 'A 1960s TV game show. Answer questions to win the crowd.', plainLink: true,
    path: '/games/studio-68/game/index.html', marker: 'STUDIO68_PAGE', events: ['', 'demo'], colors: ['#ff8c2a', '#e2408a'] },
  { id: 'keep', name: 'Hold the Keep', what: 'A castle defense game. Answer questions to build walls and hire troops.',
    path: '/games/hold-the-keep/game/index.html', marker: 'HOLD_THE_KEEP_PAGE', events: ['Hold the Keep'], colors: ['#4f6b3a', '#2c4a6e'] }
];
var LIVE_BRANCH = 'live';
var TEST_BRANCH = 'main';

// Instrument sounds load from here (first address, then the backup if a filter blocks it).
var AUDIO_BASE_URLS = [
  'https://cdn.jsdelivr.net/gh/jimmaoscott-lang/classroom-games@main/games/studio-68/audio/',
  'https://raw.githubusercontent.com/jimmaoscott-lang/classroom-games/main/games/studio-68/audio/'
];

var ROSTER_HEADERS = ['School email', 'Student name', 'Class period', 'Read aloud', 'Extended time',
  'Reduced choices', 'Notes', 'Backup code', 'Teacher'];
var ROSTER_TEACHER_COL = 9;   // column I: the class's main teacher, as students see the name
var TEACHERS_HEADERS = ['Name students see', 'School email'];
var SETS_HEADERS = ['Set number', 'Set name', 'Question tab', 'Open?'];
var QUESTION_HEADERS = ['Question', 'Correct answer', 'Wrong answer 1', 'Wrong answer 2', 'Wrong answer 3',
  'Wrong answer 4', 'Resource tag', 'TEKS'];
var RESULTS_HEADERS = ['Time', 'Student email', 'Class period', 'Set', 'Question tab', 'Difficulty',
  'Question', 'TEKS', 'Right/Wrong', 'Accommodations active', 'Guess flag', 'Event tag'];
var PLAYS_HEADERS = ['Time', 'Student email', 'Class period', 'Song name', 'Song owner', 'Part',
  'Chart level', 'Assists', 'Accuracy', 'Stars', 'Score'];
var SAVES_HEADERS = ['Student email', 'Stage name', 'Records', 'Packs', 'Riffs', 'Songs', 'Game data', 'Last saved'];
var RADIO_HEADERS = ['Time', 'Student email', 'Class period', 'Stage name', 'Song name', 'Song data', 'Hide'];
var SETTINGS_HEADERS = ['Setting', 'Value', 'What it does'];
var GOALS_HEADERS = ['School email', 'Student name', 'IEP goal TEKS (commas)', 'Notes'];

var SUMMARY_HEADERS = ['Student email', 'Student name', 'Class period', 'Questions answered',
  '% correct', 'Highest difficulty answered', 'Class most-missed questions'];
var PROGRESS_HEADERS = ['Student email', 'Student name', 'Class period', 'TEKS', 'Questions answered',
  '% correct (guesses left out)', 'Guess-flagged answers', 'First attempt date', 'First attempt % correct',
  'Latest attempt date', 'Latest attempt % correct', 'Highest difficulty', 'Accommodations used'];

var DIFF_RANK = { 'easy': 1, 'medium': 2, 'hard': 3 };
var DIFF_NAME = ['', 'Easy', 'Medium', 'Hard'];
var CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no I, O, 0, 1 (easy to mix up)
var SAMPLE_TAB = 'Sample Vietnam Era';

/* =========================================================
   WEB APP
   ========================================================= */
function doGet(e) {
  var test = !!(e && e.parameter && String(e.parameter.test) === '1');
  if (e && e.parameter && String(e.parameter.teacher) === '1') return dashboardPage_(test);
  var game = e && e.parameter && e.parameter.game ? String(e.parameter.game).trim().toLowerCase() : '';
  if (game === 'pick') return pickPage_(test);
  if (game === 'keep') return keepPage_(test);
  if (game) {
    var g = gameById_(readGames_(test ? TEST_BRANCH : LIVE_BRANCH), game);
    if (g && !g.plainLink) return gamePage_(g, test);
  }
  var html = fetchGameHtml_(test ? TEST_BRANCH : LIVE_BRANCH);
  var out = html ? HtmlService.createHtmlOutput(html) : HtmlService.createHtmlOutputFromFile('Index');
  return out
    .setTitle("Studio '68")
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Hold the Keep: a second game that reads the same open sets and writes to the same Results tab. */
function keepPage_(test) {
  return gamePage_({ name: 'Hold the Keep', path: KEEP_PATH, marker: 'HOLD_THE_KEEP_PAGE' }, test);
}

/** Any game on the game list (web app link + ?game=ID). Same sign-in, same question sets, same Results tab. */
function gamePage_(g, test) {
  var html = fetchPage_(test ? TEST_BRANCH : LIVE_BRANCH, g.path, g.marker);
  var out = html ? HtmlService.createHtmlOutput(html) : HtmlService.createHtmlOutput(
    '<div style="font-family:Arial,sans-serif;max-width:520px;margin:60px auto;text-align:center;color:#222">' +
    '<h2>' + escHtml_(g.name) + ' could not load.</h2><p>Wait a minute, then open the link again.</p></div>');
  return out
    .setTitle(g.name)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ---------- The game list (games/registry.json) ---------- */
/** The games on a branch's list, checked. Falls back to GAMES_DEFAULT if the list cannot be read. */
function readGames_(branch) {
  var key = 'GAMES_' + branch, cache = null, text = '';
  try { cache = CacheService.getScriptCache(); text = cache.get(key) || ''; } catch (err) { cache = null; }
  if (!text) {
    try {
      var res = UrlFetchApp.fetch(GITHUB_RAW + branch + REGISTRY_PATH, { muteHttpExceptions: true });
      if (res.getResponseCode() === 200) text = res.getContentText('UTF-8');
    } catch (err2) { text = ''; }
  }
  var list = [];
  try { list = cleanGames_(JSON.parse(text).games); } catch (err3) { list = []; }
  if (!list.length) return cleanGames_(GAMES_DEFAULT);
  if (cache) { try { cache.put(key, text, 300); } catch (err4) {} }
  return list;
}

/** Keeps only well-formed entries. Studio 68 must be on the list (it is the plain link). */
function cleanGames_(raw) {
  var out = [], seen = {};
  (Array.isArray(raw) ? raw : []).forEach(function (g) {
    if (!g || typeof g !== 'object') return;
    var id = String(g.id || '').trim().toLowerCase();
    var path = String(g.path || '');
    if (!/^[a-z0-9-]{2,30}$/.test(id) || id === 'pick' || seen[id]) return;
    if (!/^\/games\/[a-z0-9-]+\/[a-z0-9\/._-]+\.html$/.test(path) || path.indexOf('..') >= 0) return;
    var marker = String(g.marker || '');
    if (!/^[A-Z0-9_]{4,40}$/.test(marker)) return;
    var colors = (Array.isArray(g.colors) ? g.colors : []).filter(function (c) { return /^#[0-9a-fA-F]{6}$/.test(c); });
    seen[id] = 1;
    out.push({
      id: id, name: String(g.name || id).slice(0, 40), what: String(g.what || '').slice(0, 140),
      plainLink: g.plainLink === true, path: path, marker: marker,
      events: (Array.isArray(g.events) ? g.events : []).map(function (t) { return String(t).trim().slice(0, 40); }),
      colors: colors.length === 2 ? colors : ['#3d5a80', '#293241']
    });
  });
  var plain = out.filter(function (g) { return g.plainLink; });
  if (plain.length !== 1 || plain[0].path !== PAGE_PATH) return [];
  return out;
}

function gameById_(games, id) {
  return games.filter(function (g) { return g.id === id; })[0] || null;
}

/** A game's student link (test: the newest build on main). */
function gameLink_(base, g, test) {
  if (g.plainLink) return base + (test ? '?test=1' : '');
  return base + '?game=' + g.id + (test ? '&test=1' : '');
}

/** Event tag (Results column L) -> game id. Tags not on any list show under their own name. */
function eventGameMap_(games) {
  var map = {};
  games.forEach(function (g) { g.events.forEach(function (t) { var k = t.toLowerCase(); if (!(k in map)) map[k] = g.id; }); });
  return map;
}

/** One link for both games: a page with a button for Studio 68 and a button for Hold the Keep. */
function pickPage_(test) {
  var url = webAppUrl_();
  var studio = url + (test ? '?test=1' : '');
  var keep = url + '?game=keep' + (test ? '&test=1' : '');
  var html = fetchPage_(test ? TEST_BRANCH : LIVE_BRANCH, PICK_PATH, 'GAME_PICKER_PAGE');
  if (!html) {
    html = '<!DOCTYPE html><html><head><base target="_top"></head><body style="font-family:Arial,sans-serif;max-width:520px;margin:60px auto;text-align:center;color:#222">' +
      '<h2>Pick a review game</h2><p><a id="studio" href="__STUDIO_URL__" style="font-size:22px">Play Studio 68</a></p>' +
      '<p><a id="keep" href="__KEEP_URL__" style="font-size:22px">Play Hold the Keep</a></p></body></html>';
  }
  if (!url) {
    html = '<div style="font-family:Arial,sans-serif;max-width:520px;margin:60px auto;text-align:center;color:#222">' +
      '<h2>This page could not find the game links.</h2><p>Use the game link your teacher gave you.</p></div>';
  } else {
    // Build 4.5: one button per game on the game list, between the GAMES markers in the picker page.
    var a = html.indexOf('<!--GAMES-->'), b = html.indexOf('<!--/GAMES-->');
    if (a >= 0 && b > a) {
      var buttons = readGames_(test ? TEST_BRANCH : LIVE_BRANCH).map(function (g) {
        return '<a class="game" id="' + g.id + '" href="' + escHtml_(gameLink_(url, g, test)) + '" style="background:linear-gradient(135deg,' +
          g.colors[0] + ',' + g.colors[1] + ')"><span class="name">' + escHtml_(g.name) + '</span><span class="what">' + escHtml_(g.what) +
          '</span><span class="go">Play ' + escHtml_(g.name) + '</span></a>';
      }).join('\n  ');
      html = html.slice(0, a + 12) + '\n  ' + buttons + '\n' + html.slice(b);
    }
    html = html.split('__STUDIO_URL__').join(escHtml_(studio)).split('__KEEP_URL__').join(escHtml_(keep));
  }
  return HtmlService.createHtmlOutput(html)
    .setTitle('Pick a review game')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Downloads the game page from a GitHub branch. Returns '' if anything goes wrong. */
function fetchGameHtml_(branch) {
  try {
    var res = UrlFetchApp.fetch(GITHUB_RAW + branch + PAGE_PATH, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return '';
    var text = res.getContentText('UTF-8');
    return text.indexOf('STUDIO68_PAGE') >= 0 && text.indexOf('</html>') > 0 ? text : '';
  } catch (err) {
    return '';
  }
}

/** Which build each link is running (menu: Studio 68 > Check game version). */
function checkGameVersion() {
  function ver(branch) {
    var t = fetchGameHtml_(branch);
    var m = t.match(/INDEX_VERSION = '([^']+)'/);
    return t ? (m ? m[1] : 'found, version unknown') : 'not on GitHub yet (or GitHub blocked)';
  }
  var msg = 'Student link (live): ' + ver(LIVE_BRANCH) + '  |  Test link (?test=1): ' + ver(TEST_BRANCH) +
    '  |  Code.gs: ' + GAME_VERSION;
  Logger.log(msg);
  toast_(msg);
  return msg;
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Studio 68')
    .addItem('Open teacher dashboard', 'openTeacherDashboard')
    .addSeparator()
    .addItem('Set up tabs', 'setupTabs')
    .addItem('Update reports', 'updateReports')
    .addItem('Make student report', 'makeStudentReport')
    .addItem('Make backup codes', 'makeBackupCodes')
    .addSeparator()
    .addItem('Turn Radio on', 'turnRadioOn')
    .addItem('Turn Radio off', 'turnRadioOff')
    .addSeparator()
    .addItem('Check game version', 'checkGameVersion')
    .addItem('New season (archive saves and Radio)', 'newSeason')
    .addSeparator()
    .addItem('Add demo data (fake students)', 'addDemoData')
    .addItem('Remove demo data', 'removeDemoData')
    .addToUi();
}

/** Called by the game when it first opens. */
function getStartupData() {
  var email = currentEmail_();
  return {
    email: email,
    student: readStudent_(email),
    sets: readSets_(),
    save: readSave_(email),
    radioOpen: radioOpen_(),
    teachers: readTeachers_().map(function (t) { return t.name; }),
    audioBases: AUDIO_BASE_URLS,
    version: GAME_VERSION
  };
}

function currentEmail_() {
  try { return Session.getActiveUser().getEmail() || ''; } catch (err) { return ''; }
}

/** The email to record: Google's, or the one a backup code was redeemed for. */
function who_(email) {
  return String(currentEmail_() || email || '').trim().toLowerCase();
}

/* =========================================================
   TEACHER SETUP
   ========================================================= */
function setupTabs() {
  requireTeacher_();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var made = [];
  function ensure(name, headers) {
    if (!ss.getSheetByName(name)) made.push(name);
    return getOrMakeSheet_(name, headers);
  }
  ensureRosterTeacherCol_(ensure('Roster', ROSTER_HEADERS));
  ensure('Teachers', TEACHERS_HEADERS);
  var sets = ensure('Sets', SETS_HEADERS);
  var sampleIsNew = !ss.getSheetByName(SAMPLE_TAB);
  var sample = ensure(SAMPLE_TAB, QUESTION_HEADERS);
  if (sampleIsNew && sample.getLastRow() < 2) {
    sample.getRange(2, 1, SAMPLE_QUESTIONS.length, QUESTION_HEADERS.length).setValues(SAMPLE_QUESTIONS);
  }
  if (sets.getLastRow() < 2) sets.getRange(2, 1, 1, 4).setValues([[1, 'Sample: Vietnam Era', SAMPLE_TAB, 'Yes']]);
  ensure('Results', RESULTS_HEADERS);
  ensure('Song Plays', PLAYS_HEADERS);
  ensure('Saves', SAVES_HEADERS);
  ensure('Radio', RADIO_HEADERS);
  var settings = ensure('Settings', SETTINGS_HEADERS);
  if (settings.getLastRow() < 2) {
    settings.getRange(2, 1, 1, 3).setValues([['Radio open?', 'No',
      'Yes lets students share songs with their class period and play classmates\' songs.']]);
  }
  ensure('Goals', GOALS_HEADERS);
  ensureReportSettings_();
  if (!ss.getSheetByName('Student Report')) made.push('Student Report');
  refreshStudentPicker_();
  toast_(made.length ? 'Made tabs: ' + made.join(', ') + '.' : 'All tabs were already set up.');
}

/* =========================================================
   SETS: Set number | Set name | Question tab | Open?
   ========================================================= */
function readSets_() {
  var sets = [];
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Sets');
  if (!sheet) return sets;
  var values = sheet.getDataRange().getDisplayValues();
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (row[1] === '' && row[2] === '') continue;
    if (!yes_(row[3])) continue;
    sets.push({
      number: Number(row[0]) || i,
      name: String(row[1] || row[2] || ''),
      questionTab: String(row[2] || '').trim()
    });
  }
  return sets;
}

/* =========================================================
   ROSTER
   School email | Student name | Class period | Read aloud | Extended time | Reduced choices | Notes | Backup code
   (Same columns as The Exiled Crown. Its "Unlocked character" column G is fine to keep.)
   ========================================================= */
function readRoster_() {
  var map = {};
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Roster');
  if (!sheet) return map;
  var values = sheet.getDataRange().getDisplayValues();
  for (var i = 1; i < values.length; i++) {
    var r = values[i];
    var em = String(r[0] || '').trim().toLowerCase();
    if (!em) continue;
    var s = {
      email: em,
      name: String(r[1] || '').trim() || nameFromEmail_(em),
      period: String(r[2] || ''),
      readAloud: yes_(r[3]),
      extended: yes_(r[4]),
      reduced: yes_(r[5]),
      code: String(r[7] || '').trim().toUpperCase(),
      teacher: String(r[8] || '').trim()
    };
    // An Exiled Crown character name in column G still counts if the boxes are blank
    var c = String(r[6] || '').trim().toLowerCase();
    if (!s.readAloud && !s.reduced) {
      if (c === 'champion') { s.readAloud = true; s.reduced = true; }
      else if (c === 'sage') s.readAloud = true;
      else if (c === 'ranger') s.reduced = true;
    }
    map[em] = s;
  }
  return map;
}

/** What the game is allowed to see about a student (backup codes stay on the server). */
function publicStudent_(s) {
  return {
    onRoster: !!s.email,
    name: s.name || '',
    period: s.period || '',
    teacher: s.teacher || '',
    readAloud: !!s.readAloud,
    extended: !!s.extended,
    reduced: !!s.reduced
  };
}

function readStudent_(email) {
  var roster = readRoster_();
  var s = roster[String(email || '').trim().toLowerCase()];
  return s ? publicStudent_(s) : publicStudent_({});
}

function yes_(v) {
  if (v === true) return true;
  var t = String(v).trim().toLowerCase();
  return t === 'yes' || t === 'y' || t === 'true' || t === 'x';
}

/** A student who is not on the Roster (or has no class period) picks a teacher, then a period 1-8.
 *  teacher is a name from the Teachers tab, or '' for "My teacher isn't listed". */
function registerStudent(period, teacher) {
  var email = currentEmail_().trim().toLowerCase();
  if (!email) return { ok: false, error: 'Google did not send your school email. Ask your teacher for help.' };
  var p = Number(period);
  if (!(p >= 1 && p <= 8)) return { ok: false, error: 'Pick a class period from 1 to 8.' };
  var t = teacherName_(teacher);
  if (t === null) return { ok: false, error: 'That teacher is not on the list. Pick again.' };
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var sheet = getOrMakeSheet_('Roster', ROSTER_HEADERS);
    ensureRosterTeacherCol_(sheet);
    var last = sheet.getLastRow();
    var emails = last > 1 ? sheet.getRange(2, 1, last - 1, 1).getValues() : [];
    var row = -1;
    for (var i = 0; i < emails.length; i++) {
      if (String(emails[i][0] || '').trim().toLowerCase() === email) { row = i + 2; break; }
    }
    if (row > 0) {
      sheet.getRange(row, 3).setValue(String(p));
      if (!String(sheet.getRange(row, 2).getValue() || '').trim()) sheet.getRange(row, 2).setValue(nameFromEmail_(email));
    } else {
      row = last + 1;
      for (var k = 0; k < emails.length; k++) {
        if (!String(emails[k][0] || '').trim()) { row = k + 2; break; }
      }
      sheet.getRange(row, 1, 1, 3).setValues([[email, nameFromEmail_(email), String(p)]]);
      sheet.getRange(row, 8).setValue(newUniqueCode_(sheet));
    }
    if (t) sheet.getRange(row, ROSTER_TEACHER_COL).setValue(t);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return { ok: true, student: readStudent_(email) };
}

/** A student already on the Roster with a blank Teacher picks one (asked at sign-in until they do). */
function setMyTeacher(teacher) {
  var email = currentEmail_().trim().toLowerCase();
  if (!email) return { ok: false, error: 'Google did not send your school email. Ask your teacher for help.' };
  var t = teacherName_(teacher);
  if (!t) return { ok: false, error: 'That teacher is not on the list. Pick again.' };
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var sheet = getOrMakeSheet_('Roster', ROSTER_HEADERS);
    ensureRosterTeacherCol_(sheet);
    var row = findRow_(sheet, email);
    if (row < 0) return { ok: false, error: 'You are not on the Roster yet. Reload the game.' };
    if (String(sheet.getRange(row, ROSTER_TEACHER_COL).getValue() || '').trim()) return { ok: true, student: readStudent_(email) };
    sheet.getRange(row, ROSTER_TEACHER_COL).setValue(t);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return { ok: true, student: readStudent_(email) };
}

/* =========================================================
   DEMO DATA (Build 4.2, owner only)
   Fake students for showing reports to admin. Every demo email ends in @studio68.demo,
   so Remove demo data deletes only them. Answers come from a real open question set
   (one with "World War" / "WW2" / "WWII" in its name if there is one).
   ========================================================= */
var DEMO_DOMAIN = '@studio68.demo';
var DEMO_TEACHER = 'Demo Teacher';
var DEMO_STUDENTS = [
  // name, period, read aloud, extended time, reduced choices, skill (0-1), plays?
  ['Avery Demo', '2', 0, 0, 0, 0.88, 1], ['Blake Demo', '2', 1, 1, 0, 0.55, 1], ['Carmen Demo', '2', 0, 0, 0, 0.74, 1],
  ['Dante Demo', '2', 0, 1, 1, 0.48, 1], ['Elena Demo', '2', 0, 0, 0, 0.92, 1], ['Felix Demo', '2', 0, 0, 0, 0.62, 0],
  ['Grace Demo', '4', 1, 0, 1, 0.58, 1], ['Hector Demo', '4', 0, 0, 0, 0.81, 1], ['Isla Demo', '4', 0, 1, 0, 0.66, 1],
  ['Jamal Demo', '4', 0, 0, 0, 0.45, 1], ['Kara Demo', '4', 0, 0, 0, 0.77, 1], ['Luis Demo', '4', 1, 1, 1, 0.52, 0]
];

function isDemoEmail_(em) { return /@studio68\.demo$/i.test(String(em || '').trim()); }

function addDemoData() {
  requireOwner_();
  var ui = SpreadsheetApp.getUi();
  var r = addDemoData_();
  ui.alert('Demo data', r.ok
    ? 'Added ' + r.students + ' demo students (' + DEMO_TEACHER + ', periods 2 and 4) with ' + r.answers + ' answers from "' + r.set + '" over the last two weeks.\n\n' +
      'Open the dashboard Reports tab and pick "' + DEMO_TEACHER + '" in the Teacher menu.\n' +
      'If Settings > Report dates are set, demo answers outside those dates will not show.\n\n' +
      'When you are done: Studio 68 > Remove demo data.'
    : r.error, ui.ButtonSet.OK);
}

function removeDemoData() {
  requireOwner_();
  var n = removeDemoData_();
  SpreadsheetApp.getUi().alert('Demo data', n ? 'Removed the demo students and ' + n + ' demo rows. Real students were not touched.' : 'There was no demo data to remove.', SpreadsheetApp.getUi().ButtonSet.OK);
}

function addDemoData_() {
  var sets = readSets_();
  if (!sets.length) return { ok: false, error: 'Open at least one question set first. Demo answers use its real questions.' };
  var set = sets.filter(function (x) { return /world war|ww\s?2|wwii/i.test(x.name + ' ' + x.questionTab); })[0] || sets[0];
  var qset = getQuestions(set.questionTab);
  if (!qset.questions.length) return { ok: false, error: qset.error || 'That set has no questions.' };
  removeDemoData_();
  var Q = qset.questions;
  var seed = 6811;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  var roster = getOrMakeSheet_('Roster', ROSTER_HEADERS);
  ensureRosterTeacherCol_(roster);
  var now = new Date();
  var day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // school days in the last two weeks (oldest first)
  var days = [];
  for (var k = 13; k >= 0 && days.length < 8; k--) {
    var d = new Date(day0.getTime() - k * 86400000);
    if (d.getDay() !== 0 && d.getDay() !== 6) days.push(d);
  }
  var results = [], plays = [], goals = [], rosterRows = [];
  var levels = ['Easy', 'Medium', 'Hard'];
  var songs = ['Liberty Boogie', 'Home Front Shuffle', 'Rosie\'s Rivet Rock', 'D-Day Drums', 'Victory Garden Blues'];
  DEMO_STUDENTS.forEach(function (st, i) {
    var email = 'demo' + ('0' + (i + 1)).slice(-2) + DEMO_DOMAIN;
    var accom = [st[2] ? 'Read aloud' : '', st[3] ? 'Extended time' : '', st[4] ? 'Reduced choices' : ''].filter(String).join(', ');
    rosterRows.push([email, st[0], st[1], st[2] ? 'Yes' : '', st[3] ? 'Yes' : '', st[4] ? 'Yes' : '', 'Demo student (fake)', randomCode_(), DEMO_TEACHER]);
    if (!st[6]) return;
    var sessions = 2 + Math.floor(rnd() * 3);
    var picked = [];
    for (var s = 0; s < sessions; s++) {
      var j = Math.min(days.length - 1, Math.floor(s * (days.length - 1) / Math.max(1, sessions - 1)) + (s === 0 ? i % 2 : 0));
      if (picked.indexOf(days[j]) < 0) picked.push(days[j]);
    }
    picked.forEach(function (d, sIdx) {
      var skill = Math.min(0.97, st[5] + sIdx * 0.06);   // a little better each time
      var level = levels[Math.min(2, Math.floor(st[5] * 3))];
      var count = 10 + Math.floor(rnd() * 9);
      var t = new Date(d.getTime() + (9 + (Number(st[1]) - 2) + rnd()) * 3600000);
      var guessRun = (i === 3 || i === 9) && sIdx === 0;   // two students guess on their first day
      for (var n = 0; n < count; n++) {
        var q = Q[Math.floor(rnd() * Q.length)];
        var right = rnd() < skill;
        var guess = false;
        if (guessRun && n >= 2 && n < 5) { right = false; guess = true; }
        t = new Date(t.getTime() + (20 + rnd() * 40) * 1000);
        results.push([t, email, st[1], set.name, set.questionTab, level, q.q, q.teks, right ? 'Right' : 'Wrong', accom, guess ? 'Yes' : '', 'demo']);
      }
      var acc = Math.round(60 + skill * 38);
      plays.push([new Date(t.getTime() + 60000), email, st[1], songs[(i + sIdx) % songs.length], 'Own song', ['Rhythm', 'Lead', 'Drums'][i % 3],
        level === 'Hard' ? 'Expert' : 'Normal', st[3] ? 'Slow speed, 4 lanes' : 'Normal speed, 4 lanes', acc, Math.max(1, Math.min(5, Math.round(acc / 20))), acc * 400]);
    });
  });
  // IEP goal TEKS for the students with accommodations, from the set's own TEKS
  var teks = {};
  Q.forEach(function (q) { String(q.teks || '').split(',').forEach(function (c) { c = c.trim(); if (c) teks[c] = (teks[c] || 0) + 1; }); });
  var top = Object.keys(teks).sort(function (a, b) { return teks[b] - teks[a]; }).slice(0, 2);
  if (top.length) [1, 3, 6].forEach(function (i) { goals.push(['demo' + ('0' + (i + 1)).slice(-2) + DEMO_DOMAIN, DEMO_STUDENTS[i][0], top.join(', '), 'Demo (fake)']); });
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    roster.getRange(roster.getLastRow() + 1, 1, rosterRows.length, rosterRows[0].length).setValues(rosterRows);
  } finally {
    lock.releaseLock();
  }
  if (results.length) appendRows_('Results', RESULTS_HEADERS, results);
  if (plays.length) appendRows_('Song Plays', PLAYS_HEADERS, plays);
  if (goals.length) appendRows_('Goals', GOALS_HEADERS, goals);
  return { ok: true, students: rosterRows.length, answers: results.length, set: set.name };
}

/** Deletes every row whose email ends in @studio68.demo. Returns how many rows went. */
function removeDemoData_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var removed = 0;
  [['Roster', 0], ['Results', 1], ['Song Plays', 1], ['Goals', 0], ['Saves', 0], ['Radio', 1]].forEach(function (t) {
    var sheet = ss.getSheetByName(t[0]);
    if (!sheet || sheet.getLastRow() < 2) return;
    var n = sheet.getLastRow() - 1, w = sheet.getLastColumn();
    var range = sheet.getRange(2, 1, n, w);
    var vals = range.getValues();
    var keep = vals.filter(function (r) { return !isDemoEmail_(r[t[1]]); });
    if (keep.length === vals.length) return;
    removed += vals.length - keep.length;
    range.clearContent();
    if (keep.length) sheet.getRange(2, 1, keep.length, w).setValues(keep);
  });
  SpreadsheetApp.flush();
  return removed;
}

/* =========================================================
   TEACHERS: Name students see | School email
   One Sheet for every teacher. Students pick their class's main teacher at sign-in.
   ========================================================= */
function readTeachers_() {
  var out = [];
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Teachers');
  if (!sheet || sheet.getLastRow() < 2) return out;
  sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getDisplayValues().forEach(function (r) {
    var name = String(r[0] || '').trim();
    if (name) out.push({ name: name, email: String(r[1] || '').trim().toLowerCase() });
  });
  return out;
}

/** The Teachers-tab spelling of a name; '' for blank; null if it is not on the list. */
function teacherName_(name) {
  name = String(name || '').trim();
  if (!name) return '';
  var hit = null;
  readTeachers_().forEach(function (t) { if (t.name.toLowerCase() === name.toLowerCase()) hit = t.name; });
  return hit;
}

function sameTeacher_(a, b) {
  return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
}

/** Adds the "Teacher" heading in Roster column I if it is missing (older Sheets). */
function ensureRosterTeacherCol_(sheet) {
  if (!sheet) return sheet;
  var cell = sheet.getRange(1, ROSTER_TEACHER_COL);
  if (String(cell.getValue() || '').trim() !== 'Teacher') cell.setValue('Teacher').setFontWeight('bold');
  return sheet;
}

/** "Ms. Lopez, Period 2", or just "2" when there is no teacher. Used to group reports and the Radio. */
function classKey_(teacher, period) {
  var p = String(period || '').trim() || '(no period)';
  return teacher ? teacher + ', Period ' + p : p;
}

/** firstname.lastname@brazosportisd.net -> "Firstname Lastname" (numbers dropped) */
function nameFromEmail_(email) {
  var local = String(email || '').split('@')[0].replace(/[0-9]+/g, '');
  return local.split(/[._-]+/).filter(String).map(function (w) {
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }).join(' ');
}

function newUniqueCode_(sheet) {
  var used = {};
  var last = sheet.getLastRow();
  if (last > 1) sheet.getRange(2, 8, last - 1, 1).getValues().forEach(function (c) {
    var t = String(c[0] || '').trim().toUpperCase(); if (t) used[t] = true;
  });
  var c;
  do { c = randomCode_(); } while (used[c]);
  return c;
}

/* =========================================================
   BACKUP CODES
   ========================================================= */
function redeemBackupCode(code) {
  code = String(code || '').trim().toUpperCase();
  if (!code) return { ok: false, error: 'Type your code first.' };
  var email = currentEmail_().trim().toLowerCase();
  var roster = readRoster_();
  var match = null;
  Object.keys(roster).forEach(function (em) {
    if (roster[em].code && roster[em].code === code) match = roster[em];
  });
  if (!match) return { ok: false, error: 'That code was not found. Check it with your teacher.' };
  if (email && email !== match.email) {
    return { ok: false, error: 'That code belongs to a different student. Codes only work for the student they were made for.' };
  }
  return { ok: true, email: match.email, student: publicStudent_(match), save: readSave_(match.email) };
}

/** Teacher menu: Studio 68 > Make backup codes. Fills empty cells in Roster column H. */
function makeBackupCodes() {
  requireTeacher_();
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Roster');
  if (!sheet || sheet.getLastRow() < 2) { toast_('Add students to the Roster tab first.'); return; }
  var n = sheet.getLastRow() - 1;
  var emails = sheet.getRange(2, 1, n, 1).getValues();
  var codeRange = sheet.getRange(2, 8, n, 1);
  var codes = codeRange.getValues();
  var used = {};
  codes.forEach(function (c) { var t = String(c[0] || '').trim().toUpperCase(); if (t) used[t] = true; });
  var made = 0;
  for (var i = 0; i < n; i++) {
    if (String(emails[i][0] || '').trim() && !String(codes[i][0] || '').trim()) {
      var c;
      do { c = randomCode_(); } while (used[c]);
      used[c] = true;
      codes[i][0] = c;
      made++;
    }
  }
  codeRange.setValues(codes);
  toast_(made ? made + ' backup codes made in the Roster tab (column H).' : 'Every student already has a backup code.');
}

function randomCode_() {
  var s = '';
  for (var i = 0; i < 6; i++) s += CODE_LETTERS.charAt(Math.floor(Math.random() * CODE_LETTERS.length));
  return s;
}

/* =========================================================
   QUESTIONS
   Question | Correct answer | Wrong 1 | Wrong 2 | Wrong 3 | Wrong 4 (Hard only) | Resource tag | TEKS
   ========================================================= */
function getQuestions(tabName) {
  tabName = String(tabName || '').trim();
  if (!tabName) return { tab: '', questions: [], error: 'No question tab is set for this set in the Sets tab.' };
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName);
  if (!sheet) return { tab: tabName, questions: [], error: 'The question tab "' + tabName + '" was not found.' };
  var values = sheet.getDataRange().getDisplayValues();
  var list = [];
  for (var i = 1; i < values.length; i++) {
    var r = values[i];
    var q = String(r[0] || '').trim();
    var a = String(r[1] || '').trim();
    if (!q || !a) continue;
    list.push({
      q: q,
      a: a,
      w: [String(r[2] || '').trim(), String(r[3] || '').trim(), String(r[4] || '').trim()],
      w4: String(r[5] || '').trim(),
      tag: String(r[6] || '').trim().toLowerCase(),
      teks: String(r[7] || '').trim()
    });
  }
  if (!list.length) return { tab: tabName, questions: [], error: 'The question tab "' + tabName + '" has no questions yet.' };
  return { tab: tabName, questions: list, error: '' };
}

/* =========================================================
   RESULTS LOGGING (the game sends answers in small batches)
   ========================================================= */
function logAnswers(rows) {
  if (!rows || !rows.length) return 0;
  var roster = readRoster_();
  var data = rows.map(function (r) {
    var email = who_(r.email);
    var student = roster[email] || {};
    return [
      new Date(Number(r.time) || Date.now()), email, student.period || '',
      r.set || '', r.tab || '', r.difficulty || '', r.question || '', r.teks || '',
      r.result || '', r.accom || '', r.guess ? 'Yes' : '', r.event || ''
    ];
  });
  appendRows_('Results', RESULTS_HEADERS, data);
  return data.length;
}

/** One row per song performance. Used only by the Student Report. */
function logPlay(r) {
  if (!r) return 0;
  var email = who_(r.email);
  var student = readRoster_()[email] || {};
  appendRows_('Song Plays', PLAYS_HEADERS, [[
    new Date(), email, student.period || '', r.song || '', r.owner || '', r.part || '',
    r.level || '', r.assists || '', Number(r.accuracy) || 0, Number(r.stars) || 0, Number(r.score) || 0
  ]]);
  return 1;
}

function appendRows_(name, headers, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var sheet = getOrMakeSheet_(name, headers);
    sheet.getRange(sheet.getLastRow() + 1, 1, data.length, headers.length).setValues(data);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function getOrMakeSheet_(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/* =========================================================
   SAVES
   Student email | Stage name | Records | Packs | Riffs | Songs (JSON) | Game data (JSON) | Last saved
   ========================================================= */
function findRow_(sheet, email) {
  var last = sheet.getLastRow();
  if (last < 2) return -1;
  var emails = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < emails.length; i++) {
    if (String(emails[i][0] || '').trim().toLowerCase() === email) return i + 2;
  }
  return -1;
}

function parse_(text, fallback) {
  try { var v = JSON.parse(String(text || '')); return v == null ? fallback : v; } catch (err) { return fallback; }
}

function readSave_(email) {
  email = String(email || '').trim().toLowerCase();
  if (!email) return null;
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Saves');
  if (!sheet) return null;
  var row = findRow_(sheet, email);
  if (row < 0) return null;
  var r = sheet.getRange(row, 1, 1, SAVES_HEADERS.length).getValues()[0];
  function list(v) { return String(v || '').split(',').map(function (x) { return x.trim(); }).filter(String); }
  return {
    stage: String(r[1] || ''),
    records: Number(r[2]) || 0,
    packs: list(r[3]),
    riffs: list(r[4]),
    songs: parse_(r[5], []),
    data: parse_(r[6], {})
  };
}

/** Game calls this after every unlock or song change. */
function saveProgress(save, email) {
  var who = who_(email);
  if (!who) return { ok: false, error: 'No school email, so progress was not saved.' };
  if (!save) return { ok: false, error: 'Nothing to save.' };
  var row = [
    who,
    String(save.stage || '').slice(0, 40),
    Math.max(0, Math.floor(Number(save.records) || 0)),
    (save.packs || []).join(', '),
    (save.riffs || []).join(', '),
    JSON.stringify(save.songs || []),
    JSON.stringify(save.data || {}),
    new Date()
  ];
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var sheet = getOrMakeSheet_('Saves', SAVES_HEADERS);
    var r = findRow_(sheet, who);
    if (r < 0) r = sheet.getLastRow() + 1;
    sheet.getRange(r, 1, 1, SAVES_HEADERS.length).setValues([row]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return { ok: true };
}

/* =========================================================
   RADIO
   Time | Student email | Class period | Stage name | Song name | Song data (JSON) | Hide
   ========================================================= */
function radioOpen_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Settings');
  if (!sheet || sheet.getLastRow() < 2) return false;
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getDisplayValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim().toLowerCase() === 'radio open?') return yes_(values[i][1]);
  }
  return false;
}

function setRadio_(on) {
  requireTeacher_();
  var sheet = getOrMakeSheet_('Settings', SETTINGS_HEADERS);
  var last = sheet.getLastRow();
  var row = -1;
  if (last > 1) {
    var names = sheet.getRange(2, 1, last - 1, 1).getDisplayValues();
    for (var i = 0; i < names.length; i++) {
      if (String(names[i][0]).trim().toLowerCase() === 'radio open?') { row = i + 2; break; }
    }
  }
  if (row < 0) {
    row = last + 1;
    sheet.getRange(row, 1).setValue('Radio open?');
    sheet.getRange(row, 3).setValue('Yes lets students share songs with their class period and play classmates\' songs.');
  }
  sheet.getRange(row, 2).setValue(on ? 'Yes' : 'No');
  toast_(on ? 'The Radio is ON. Students see it the next time they open the game.' : 'The Radio is OFF.');
}
function turnRadioOn() { setRadio_(true); }
function turnRadioOff() { setRadio_(false); }

/** Songs shared by students in the same class period (hidden songs left out). */
function getRadio(email) {
  if (!radioOpen_()) return { open: false, songs: [] };
  var who = who_(email);
  var roster = readRoster_();
  var me = roster[who] || {};
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Radio');
  var songs = [];
  if (sheet && sheet.getLastRow() > 1) {
    var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, RADIO_HEADERS.length).getValues();
    values.forEach(function (r, i) {
      if (yes_(r[6])) return;
      if (String(r[2]) !== String(me.period || '')) return;
      var sharer = roster[String(r[1] || '').trim().toLowerCase()] || {};
      if (!sameTeacher_(sharer.teacher, me.teacher)) return;   // Radio groups: same teacher AND same period
      var data = parse_(r[5], null);
      if (!data || !data.sel) return;
      songs.push({ id: i + 2, stage: String(r[3] || 'Unknown artist'), name: String(r[4] || 'Untitled'),
        sel: data.sel, mine: String(r[1]).trim().toLowerCase() === who });
    });
  }
  songs.reverse();   // newest first
  return { open: true, songs: songs.slice(0, 60) };
}

/** "Send to Radio": one Radio row per student and song name (sending again replaces it). */
function shareSong(song, email) {
  if (!radioOpen_()) return { ok: false, error: 'The Radio is off right now.' };
  var who = who_(email);
  if (!who) return { ok: false, error: 'No school email, so the song was not shared.' };
  if (!song || !song.sel || !song.name) return { ok: false, error: 'Pick a song first.' };
  var me = readRoster_()[who] || {};
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var sheet = getOrMakeSheet_('Radio', RADIO_HEADERS);
    var row = -1;
    var last = sheet.getLastRow();
    if (last > 1) {
      var values = sheet.getRange(2, 1, last - 1, 5).getValues();
      for (var i = 0; i < values.length; i++) {
        if (String(values[i][1]).trim().toLowerCase() === who && String(values[i][4]) === String(song.name)) { row = i + 2; break; }
      }
    }
    var hidden = row > 0 ? sheet.getRange(row, 7).getValue() : '';
    if (row < 0) row = last + 1;
    sheet.getRange(row, 1, 1, RADIO_HEADERS.length).setValues([[new Date(), who, me.period || '',
      String(song.stage || '').slice(0, 40), String(song.name).slice(0, 60), JSON.stringify({ sel: song.sel }), hidden]]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return { ok: true };
}

/** Teacher menu: New season. Archives Saves and Radio, then empties them. Results are kept. */
function newSeason() {
  requireTeacher_();
  var ui = SpreadsheetApp.getUi();
  var ok = ui.alert('New season',
    'This copies the Saves and Radio tabs into archive tabs, then empties them. Every student starts over with 0 records and only the Folk pack. Results and reports are kept. Continue?',
    ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var stamp = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd HHmm');
  var moved = [];
  [['Saves', SAVES_HEADERS], ['Radio', RADIO_HEADERS]].forEach(function (t) {
    var sheet = ss.getSheetByName(t[0]);
    if (!sheet || sheet.getLastRow() < 2) return;
    sheet.copyTo(ss).setName(t[0] + ' archive ' + stamp);
    sheet.getRange(2, 1, sheet.getLastRow() - 1, Math.max(t[1].length, sheet.getLastColumn())).clearContent();
    moved.push(t[0]);
  });
  toast_(moved.length ? 'New season started. Archived: ' + moved.join(' and ') + ' (' + stamp + ').' : 'Nothing to archive. The season is already fresh.');
}

/* =========================================================
   TEACHER REPORTS (menu: Studio 68 > Update reports)
   ========================================================= */
function updateReports() {
  requireTeacher_();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var results = ss.getSheetByName('Results');
  if (!results || results.getLastRow() < 2) {
    toast_('No answers in the Results tab yet.');
    return;
  }
  var roster = readRoster_();
  var goals = readGoals_();
  var tz = ss.getSpreadsheetTimeZone();
  var values = results.getRange(2, 1, results.getLastRow() - 1, RESULTS_HEADERS.length).getValues();

  var students = {};   // email -> summary info
  var teksRows = {};   // email|teks -> progress info
  var missed = {};     // question -> {wrong, total}

  values.forEach(function (r) {
    var email = String(r[1] || '').trim().toLowerCase();
    var question = String(r[6] || '');
    if (!email || !question || question === 'CONNECTION TEST') return;
    var diffRank = DIFF_RANK[String(r[5] || '').trim().toLowerCase()] || 0;
    var period = String(r[2] || '');
    var s = students[email] || (students[email] = { email: email, period: period, answered: 0, scored: 0, correct: 0, best: 0 });
    if (period) s.period = period;

    var right = String(r[8]) === 'Right';
    var guess = String(r[10]) === 'Yes';
    s.answered++;
    if (!guess) { s.scored++; if (right) s.correct++; }
    if (diffRank > s.best) s.best = diffRank;

    var m = missed[question] || (missed[question] = { wrong: 0, total: 0 });
    m.total++;
    if (!right) m.wrong++;

    var when = r[0] instanceof Date ? r[0] : new Date(r[0]);
    var day = isNaN(when.getTime()) ? '' : Utilities.formatDate(when, tz, 'yyyy-MM-dd');
    var accom = String(r[9] || '').trim();
    var codes = String(r[7] || '').split(',').map(function (c) { return c.trim(); }).filter(String);
    if (!codes.length) codes = ['(no TEKS)'];

    codes.forEach(function (code) {
      var key = email + '|' + code;
      var p = teksRows[key] || (teksRows[key] = {
        email: email, teks: code, answered: 0, scored: 0, correct: 0, guesses: 0,
        days: {}, best: 0, accom: {}
      });
      p.answered++;
      if (guess) p.guesses++;
      else { p.scored++; if (right) p.correct++; }
      if (day) {
        var d = p.days[day] || (p.days[day] = { scored: 0, correct: 0 });
        if (!guess) { d.scored++; if (right) d.correct++; }
      }
      if (diffRank > p.best) p.best = diffRank;
      if (accom) accom.split(',').forEach(function (a) { a = a.trim(); if (a) p.accom[a] = true; });
    });
  });

  // ---- Summary tab ----
  var mostMissed = Object.keys(missed)
    .filter(function (q) { return missed[q].wrong > 0; })
    .sort(function (a, b) { return missed[b].wrong - missed[a].wrong || missed[b].total - missed[a].total; })
    .slice(0, 10)
    .map(function (q) { return q + '  (missed ' + missed[q].wrong + ' of ' + missed[q].total + ')'; });

  var sumRows = Object.keys(students).map(function (em) {
    var s = students[em];
    var info = roster[em] || {};
    return [em, info.name || '', info.period || s.period || '', s.answered,
      s.scored ? s.correct / s.scored : '', s.best ? DIFF_NAME[s.best] : '', ''];
  });
  sumRows.sort(sortByPeriodName_);
  for (var i = 0; i < mostMissed.length; i++) {
    if (!sumRows[i]) sumRows.push(['', '', '', '', '', '', '']);
    sumRows[i][6] = mostMissed[i];
  }
  writeTab_('Summary', SUMMARY_HEADERS, sumRows, [5]);

  // ---- Progress Report tab ----
  var progRows = [];
  Object.keys(teksRows).forEach(function (key) {
    var p = teksRows[key];
    var goalList = goals[p.email];
    if (goalList && goalList.length && goalList.indexOf(p.teks) < 0) return;   // only IEP goal TEKS when set
    var info = roster[p.email] || {};
    var dayKeys = Object.keys(p.days).sort();
    var first = dayKeys[0], last = dayKeys[dayKeys.length - 1];
    function pct(d) { return d && d.scored ? d.correct / d.scored : ''; }
    progRows.push([
      p.email, info.name || '', info.period || (students[p.email] && students[p.email].period) || '', p.teks,
      p.answered, p.scored ? p.correct / p.scored : '', p.guesses,
      first || '', pct(p.days[first]), last || '', pct(p.days[last]),
      p.best ? DIFF_NAME[p.best] : '', Object.keys(p.accom).join(', ')
    ]);
  });
  progRows.sort(function (a, b) {
    return sortByPeriodName_(a, b) || String(a[3]).localeCompare(String(b[3]));
  });
  writeTab_('Progress Report', PROGRESS_HEADERS, progRows, [6, 9, 11]);

  var overview = buildClassOverview_();
  refreshStudentPicker_();

  toast_('Reports updated: ' + sumRows.length + ' summary rows, ' + progRows.length + ' progress rows, ' +
    overview.periods + ' class periods on Class Overview.' + (overview.problem ? ' ' + overview.problem : ''));
}

/* =========================================================
   REPORT DATES (Settings tab: "Report start date" and "Report end date")
   Blank means all dates. Used by Class Overview and Student Report only.
   ========================================================= */
var REPORT_SETTINGS = [
  ['Report start date', '', 'Class Overview and Student Report count answers from this date on. Blank = all dates.'],
  ['Report end date', '', 'Class Overview and Student Report count answers through this date. Blank = all dates.']
];

/** Adds the two report date rows to Settings if they are missing. */
function ensureReportSettings_() {
  var sheet = getOrMakeSheet_('Settings', SETTINGS_HEADERS);
  var last = sheet.getLastRow();
  var names = last > 1 ? sheet.getRange(2, 1, last - 1, 1).getDisplayValues().map(function (r) {
    return String(r[0]).trim().toLowerCase();
  }) : [];
  REPORT_SETTINGS.forEach(function (row) {
    if (names.indexOf(row[0].toLowerCase()) >= 0) return;
    last = sheet.getLastRow() + 1;
    sheet.getRange(last, 1, 1, 3).setValues([row]);
  });
}

/** Reads the report dates. Returns {start, end, label, problem}. */
function reportDates_() {
  ensureReportSettings_();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone();
  var sheet = ss.getSheetByName('Settings');
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  var out = { start: null, end: null, label: 'All dates', problem: '' };
  values.forEach(function (r) {
    var name = String(r[0]).trim().toLowerCase();
    if (name !== 'report start date' && name !== 'report end date') return;
    if (r[1] === '' || r[1] === null) return;
    var d = r[1] instanceof Date ? new Date(r[1].getTime()) : new Date(String(r[1]));
    if (isNaN(d.getTime())) { out.problem = 'The ' + r[0] + ' in Settings is not a date, so it was ignored.'; return; }
    if (name === 'report start date') { d.setHours(0, 0, 0, 0); out.start = d; }
    else { d.setHours(23, 59, 59, 999); out.end = d; }
  });
  function show(d) { return Utilities.formatDate(d, tz, 'M/d/yyyy'); }
  if (out.start && out.end) out.label = show(out.start) + ' to ' + show(out.end);
  else if (out.start) out.label = show(out.start) + ' to today';
  else if (out.end) out.label = 'Through ' + show(out.end);
  return out;
}

function inDates_(when, dates) {
  if (!dates.start && !dates.end) return true;
  if (isNaN(when.getTime())) return false;
  if (dates.start && when < dates.start) return false;
  if (dates.end && when > dates.end) return false;
  return true;
}

/** Results rows inside the report dates, as simple objects. */
function readResultsInDates_(dates) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone();
  var sheet = ss.getSheetByName('Results');
  var out = [];
  if (!sheet || sheet.getLastRow() < 2) return out;
  sheet.getRange(2, 1, sheet.getLastRow() - 1, RESULTS_HEADERS.length).getValues().forEach(function (r) {
    var email = String(r[1] || '').trim().toLowerCase();
    var question = String(r[6] || '');
    if (!email || !question || question === 'CONNECTION TEST') return;
    var when = r[0] instanceof Date ? r[0] : new Date(r[0]);
    if (!inDates_(when, dates)) return;
    out.push({
      email: email,
      period: String(r[2] || ''),
      day: isNaN(when.getTime()) ? '' : Utilities.formatDate(when, tz, 'yyyy-MM-dd'),
      diff: DIFF_RANK[String(r[5] || '').trim().toLowerCase()] || 0,
      question: question,
      teks: String(r[7] || '').split(',').map(function (c) { return c.trim(); }).filter(String),
      right: String(r[8]) === 'Right',
      accom: String(r[9] || '').split(',').map(function (a) { return a.trim(); }).filter(String),
      guess: String(r[10]) === 'Yes',
      set: String(r[3] || '').trim(),
      event: String(r[11] || '').trim()
    });
  });
  return out;
}

function pctText_(correct, scored) {
  return scored ? Math.round(100 * correct / scored) + '%' : '-';
}

function niceDay_(isoDay) {   // yyyy-MM-dd -> M/d/yyyy
  var p = String(isoDay || '').split('-');
  return p.length === 3 ? Number(p[1]) + '/' + Number(p[2]) + '/' + p[0] : String(isoDay || '');
}

function byPeriod_(a, b) {
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

/** Clears a report tab from a row down (values, formats, and dropdowns). */
function clearFromRow_(sheet, row) {
  var rows = sheet.getMaxRows() - row + 1;
  if (rows > 0) sheet.getRange(row, 1, rows, sheet.getMaxColumns()).clear().clearDataValidations();
}

/** Writes a block of rows (all padded to the same width) starting at a row. */
function writeBlock_(sheet, row, rows, width) {
  if (!rows.length) return;
  var padded = rows.map(function (r) {
    var out = r.slice(0, width);
    while (out.length < width) out.push('');
    return out;
  });
  sheet.getRange(row, 1, padded.length, width).setValues(padded);
}

/* =========================================================
   CLASS OVERVIEW (rebuilt by Studio 68 > Update reports)
   One block per class period.
   ========================================================= */
var OVERVIEW_WIDTH = 6;

function buildClassOverview_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone();
  var dates = reportDates_();
  var roster = readRoster_();
  var results = readResultsInDates_(dates);

  var periods = {};   // class (teacher + period) -> info
  function per(teacher, p) {
    var key = classKey_(teacher, p);
    return periods[key] || (periods[key] = { name: key, roster: [], students: {}, answered: 0, scored: 0, correct: 0, missed: {} });
  }
  Object.keys(roster).forEach(function (em) { per(roster[em].teacher, roster[em].period).roster.push(em); });

  results.forEach(function (r) {
    var info = roster[r.email];
    var P = info ? per(info.teacher, info.period) : per('', r.period);
    var s = P.students[r.email] || (P.students[r.email] = { answered: 0, guesses: 0 });
    s.answered++;
    P.answered++;
    if (r.guess) { s.guesses++; return; }
    P.scored++;
    if (r.right) P.correct++;
    var m = P.missed[r.question] || (P.missed[r.question] = { wrong: 0, total: 0 });
    m.total++;
    if (!r.right) m.wrong++;
  });

  function nameOf(em) { return roster[em] ? roster[em].name : nameFromEmail_(em); }
  function byName(a, b) { return nameOf(a).localeCompare(nameOf(b)); }

  var rows = [], bold = [], shade = [];
  rows.push(["STUDIO '68 CLASS OVERVIEW", '', 'Dates: ' + dates.label, '', 'Updated: ' +
    Utilities.formatDate(new Date(), tz, 'M/d/yyyy h:mm a')]);
  bold.push(1);
  rows.push(['Guess-flagged answers are left out of % correct and most-missed questions.']);
  rows.push([]);

  Object.keys(periods).sort(byPeriod_).forEach(function (p) {
    var P = periods[p];
    var played = Object.keys(P.students);
    var notPlayed = P.roster.filter(function (em) { return !P.students[em]; }).sort(byName);
    rows.push([(/, Period /.test(p) ? p : 'Period ' + p).toUpperCase(), 'Roster: ' + P.roster.length, 'Played: ' + played.length,
      'Not played: ' + notPlayed.length]);
    bold.push(rows.length); shade.push(rows.length);
    rows.push(['Not played yet:', notPlayed.length ? notPlayed.map(nameOf).join(', ') : 'Everyone has played']);
    rows.push(['Class % correct (guesses left out):', pctText_(P.correct, P.scored),
      'Questions answered:', P.answered]);
    var flagged = played.filter(function (em) { return P.students[em].guesses > 0; })
      .sort(function (a, b) { return P.students[b].guesses - P.students[a].guesses || byName(a, b); });
    rows.push(['Guess-flagged answers:', flagged.length ? flagged.map(function (em) {
      return nameOf(em) + ' (' + P.students[em].guesses + ')';
    }).join(', ') : 'None']);
    var top = Object.keys(P.missed)
      .filter(function (q) { return P.missed[q].wrong > 0; })
      .sort(function (a, b) { return P.missed[b].wrong - P.missed[a].wrong || P.missed[b].total - P.missed[a].total; })
      .slice(0, 5);
    rows.push(['Most-missed questions:', top.length ? '' : 'None yet']);
    bold.push(rows.length);
    top.forEach(function (q, i) {
      rows.push([(i + 1) + ')', q + '  (missed ' + P.missed[q].wrong + ' of ' + P.missed[q].total + ')']);
    });
    rows.push([]);
  });

  var sheet = ss.getSheetByName('Class Overview') || ss.insertSheet('Class Overview');
  clearFromRow_(sheet, 1);
  writeBlock_(sheet, 1, rows, OVERVIEW_WIDTH);
  sheet.getRange(1, 1).setFontSize(14);
  bold.forEach(function (r) { sheet.getRange(r, 1, 1, OVERVIEW_WIDTH).setFontWeight('bold'); });
  shade.forEach(function (r) { sheet.getRange(r, 1, 1, OVERVIEW_WIDTH).setBackground('#d9e2f3'); });
  sheet.setColumnWidth(1, 240);
  return { periods: Object.keys(periods).length, problem: dates.problem };
}

/* =========================================================
   STUDENT REPORT (menu: Studio 68 > Make student report)
   Pick a student in cell B1, then run the menu item. One printable page.
   ========================================================= */
var REPORT_WIDTH = 6;

/** Dropdown labels like "2 - Jane Doe", sorted by period then name. Returns {labels, byLabel}. */
function studentChoices_() {
  var roster = readRoster_();
  var list = Object.keys(roster).map(function (em) { return roster[em]; });
  list.sort(function (a, b) { return byPeriod_(a.period, b.period) || a.name.localeCompare(b.name); });
  var byLabel = {}, labels = [];
  list.forEach(function (s) {
    var label = (s.period || '?') + ' - ' + s.name;
    if (byLabel[label]) label += ' (' + s.email.split('@')[0] + ')';
    byLabel[label] = s.email;
    labels.push(label);
  });
  return { labels: labels, byLabel: byLabel };
}

/** Makes the Student Report tab (if needed) and refreshes its dropdown in B1. */
function refreshStudentPicker_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Student Report') || ss.insertSheet('Student Report');
  var choices = studentChoices_();
  sheet.getRange(1, 1, 1, 3).setValues([['Pick a student:', sheet.getRange(1, 2).getValue(),
    'Then Studio 68 > Make student report']]);
  sheet.getRange(1, 1).setFontWeight('bold');
  if (choices.labels.length) {
    var rule = SpreadsheetApp.newDataValidation().requireValueInList(choices.labels, true)
      .setAllowInvalid(true).build();
    sheet.getRange(1, 2).setDataValidation(rule).setBackground('#fff2cc');
  }
  [190, 90, 170, 90, 190, 90].forEach(function (w, i) { sheet.setColumnWidth(i + 1, w); });
  return { sheet: sheet, choices: choices };
}

function makeStudentReport() {
  requireTeacher_();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone();
  var pick = refreshStudentPicker_();
  var sheet = pick.sheet;
  var label = String(sheet.getRange(1, 2).getValue() || '').trim();
  var email = pick.choices.byLabel[label];
  if (!email) {
    clearFromRow_(sheet, 2);
    toast_(label ? 'That name is not on the Roster list. Pick a student from the dropdown in B1, then run Make student report again.'
                 : 'Pick a student from the dropdown in B1, then run Make student report again.');
    return { ok: false };
  }
  var roster = readRoster_();
  var s = roster[email];
  var dates = reportDates_();
  var mine = readResultsInDates_(dates).filter(function (r) { return r.email === email; });
  var goals = readGoals_()[email] || [];

  // ---- Totals and per-TEKS numbers ----
  var t = { answered: 0, scored: 0, correct: 0, guesses: 0, best: 0, days: {}, accom: {}, guessDays: {} };
  var teks = {};
  mine.forEach(function (r) {
    t.answered++;
    if (r.guess) { t.guesses++; if (r.day) t.guessDays[r.day] = (t.guessDays[r.day] || 0) + 1; }
    else { t.scored++; if (r.right) t.correct++; }
    if (r.diff > t.best) t.best = r.diff;
    if (r.day) t.days[r.day] = true;
    r.accom.forEach(function (a) { t.accom[a] = true; });
    (r.teks.length ? r.teks : ['(no TEKS)']).forEach(function (code) {
      var k = teks[code] || (teks[code] = { answered: 0, scored: 0, correct: 0, guesses: 0, days: {} });
      k.answered++;
      if (r.guess) { k.guesses++; return; }
      k.scored++;
      if (r.right) k.correct++;
      if (r.day) {
        var d = k.days[r.day] || (k.days[r.day] = { scored: 0, correct: 0 });
        d.scored++;
        if (r.right) d.correct++;
      }
    });
  });

  // ---- Songs (Song Plays tab) ----
  var songs = { count: 0, accTotal: 0, assists: {} };
  var plays = ss.getSheetByName('Song Plays');
  if (plays && plays.getLastRow() > 1) {
    plays.getRange(2, 1, plays.getLastRow() - 1, PLAYS_HEADERS.length).getValues().forEach(function (r) {
      if (String(r[1] || '').trim().toLowerCase() !== email) return;
      var when = r[0] instanceof Date ? r[0] : new Date(r[0]);
      if (!inDates_(when, dates)) return;
      songs.count++;
      songs.accTotal += Number(r[8]) || 0;
      String(r[7] || '').split(',').forEach(function (a) { a = a.trim(); if (a) songs.assists[a] = true; });
    });
  }

  // ---- Build the page ----
  var rosterAccom = [];
  if (s.readAloud) rosterAccom.push('Read aloud');
  if (s.extended) rosterAccom.push('Extended time');
  if (s.reduced) rosterAccom.push('Reduced choices');

  var rows = [], bold = [], shade = [];
  function add(r) { rows.push(r || []); return rows.length; }
  function heading(text) { var n = add([text]); bold.push(n); shade.push(n); }

  bold.push(add(["STUDIO '68 STUDENT REPORT", '', '', '', 'Dates: ' + dates.label]));
  var title = rows.length;
  add(['Name: ' + s.name, '', 'Class period: ' + (s.period || '-'), '',
    'Report made: ' + Utilities.formatDate(new Date(), tz, 'M/d/yyyy')]);
  add(['Accommodations on Roster: ' + (rosterAccom.length ? rosterAccom.join(', ') : 'None')]);
  add();
  heading('TOTALS');
  add(['Questions answered', t.answered, '% correct (guesses left out)', pctText_(t.correct, t.scored),
    'Guess-flagged answers', t.guesses]);
  add(['Highest difficulty', t.best ? DIFF_NAME[t.best] : '-', 'Days played', Object.keys(t.days).length,
    'Accommodations active']);
  add(['', '', '', '', Object.keys(t.accom).length ? Object.keys(t.accom).join(', ') : 'None']);
  add();

  heading('IEP GOAL TEKS PROGRESS (from the Goals tab)');
  if (!goals.length) {
    add(['No IEP goal TEKS on the Goals tab for this student.']);
  } else {
    bold.push(add(['TEKS', 'Answered', '% correct', 'First attempt', 'Latest attempt', 'Change']));
    goals.forEach(function (code) {
      var k = teks[code];
      if (!k || !k.answered) { add([code, 0, '-', 'Not practiced yet', '', '']); return; }
      var dayKeys = Object.keys(k.days).sort();
      var f = k.days[dayKeys[0]], l = k.days[dayKeys[dayKeys.length - 1]];
      var change = '-';
      if (dayKeys.length > 1) {
        var pts = Math.round(100 * l.correct / l.scored) - Math.round(100 * f.correct / f.scored);
        change = (pts > 0 ? '+' : '') + pts + ' points';
      } else if (dayKeys.length === 1) change = 'One day only';
      add([code, k.answered, pctText_(k.correct, k.scored),
        dayKeys.length ? niceDay_(dayKeys[0]) + ': ' + pctText_(f.correct, f.scored) : '-',
        dayKeys.length ? niceDay_(dayKeys[dayKeys.length - 1]) + ': ' + pctText_(l.correct, l.scored) : '-',
        change]);
    });
  }
  add();

  heading('ALL TEKS PRACTICED');
  var codes = Object.keys(teks).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); });
  if (!codes.length) add(['No answers in these dates.']);
  else {
    bold.push(add(['TEKS', 'Answered', '% correct', 'Guess-flagged']));
    codes.forEach(function (code) {
      var k = teks[code];
      add([code, k.answered, pctText_(k.correct, k.scored), k.guesses]);
    });
  }
  add();

  heading('GUESS FLAG DATES');
  var gd = Object.keys(t.guessDays).sort();
  add([gd.length ? gd.map(function (d) { return niceDay_(d) + ' (' + t.guessDays[d] + ')'; }).join(', ') : 'None']);
  add();

  heading('SONGS');
  add(['Songs played', songs.count, 'Average accuracy',
    songs.count ? Math.round(songs.accTotal / songs.count) + '%' : '-', 'Assists used']);
  add(['', '', '', '', Object.keys(songs.assists).length ? Object.keys(songs.assists).join(', ') : 'None']);

  clearFromRow_(sheet, 2);
  writeBlock_(sheet, 3, rows, REPORT_WIDTH);
  sheet.getRange(2 + title, 1).setFontSize(14);
  bold.forEach(function (r) { sheet.getRange(2 + r, 1, 1, REPORT_WIDTH).setFontWeight('bold'); });
  shade.forEach(function (r) { sheet.getRange(2 + r, 1, 1, REPORT_WIDTH).setBackground('#d9e2f3'); });
  sheet.getRange(3, 1, rows.length, REPORT_WIDTH).setHorizontalAlignment('left');
  ss.setActiveSheet(sheet);
  toast_('Student report made for ' + s.name + (dates.problem ? '. ' + dates.problem : '.') +
    ' To print: File > Print, Portrait, Fit to width.');
  return { ok: true, rows: rows.length };
}

function sortByPeriodName_(a, b) {
  return String(a[2]).localeCompare(String(b[2]), undefined, { numeric: true }) ||
         String(a[1] || a[0]).localeCompare(String(b[1] || b[0]));
}

/** Goals: School email | Student name | IEP goal TEKS (commas) | Notes */
function readGoals_() {
  var map = {};
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Goals');
  if (!sheet || sheet.getLastRow() < 2) return map;
  sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getDisplayValues().forEach(function (r) {
    var em = String(r[0] || '').trim().toLowerCase();
    if (!em) return;
    var codes = String(r[2] || '').split(',').map(function (c) { return c.trim(); }).filter(String);
    map[em] = (map[em] || []).concat(codes);
  });
  return map;
}

function writeTab_(name, headers, rows, percentCols) {
  var sheet = getOrMakeSheet_(name, headers);
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  var last = sheet.getLastRow();
  if (last > 1) sheet.getRange(2, 1, last - 1, Math.max(headers.length, sheet.getLastColumn())).clearContent();
  if (rows.length) {
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
    percentCols.forEach(function (c) {
      sheet.getRange(2, c, rows.length, 1).setNumberFormat('0%');
    });
  }
}

function toast_(msg) {
  try { SpreadsheetApp.getActiveSpreadsheet().toast(msg, 'Studio 68', 6); } catch (e) {}
}

/* =========================================================
   SAMPLE QUESTION TAB (made by "Set up tabs"; fill in the TEKS column with current codes)
   ========================================================= */
var SAMPLE_QUESTIONS = [
  ['What did the Gulf of Tonkin Resolution (1964) give President Johnson?', 'Broad power to use military force in Vietnam without a declaration of war', 'The power to end the draft', 'A treaty ending the war with North Vietnam', 'Money to rebuild South Vietnam after the war', 'Control of the Federal Reserve', '', ''],
  ['What did the domino theory predict?', 'If one Southeast Asian nation fell to communism, its neighbors would follow', 'Communism would collapse on its own', 'The U.S. economy would fall if the war ended', 'Vietnam would split into many small nations', 'Europe would join the war', '', ''],
  ['Why was the Tet Offensive (1968) a turning point?', 'It shocked Americans and turned more public opinion against the war', 'It was the first U.S. victory in Vietnam', 'It ended the war in a cease-fire', 'It was the first battle with U.S. ground troops', 'It led to the draft lottery', '', ''],
  ['What was the "credibility gap"?', 'Public doubt that the government was telling the truth about the war', 'The gap between rich and poor soldiers', 'A break in the Ho Chi Minh Trail', 'The age gap between voters and soldiers', 'A shortage of weapons in Vietnam', '', ''],
  ['What was Vietnamization?', "Nixon's plan to withdraw U.S. troops while South Vietnam took over the fighting", 'Moving Vietnamese refugees to the U.S.', 'Teaching U.S. soldiers the Vietnamese language', 'A plan to unite North and South Vietnam', 'A plan to send more U.S. troops', '', ''],
  ['What did the 26th Amendment (1971) do?', 'Lowered the voting age to 18', 'Ended the military draft', 'Limited presidents to two terms', 'Gave Congress control of war spending', 'Gave women the right to vote', '', ''],
  ['What happened at Kent State University in 1970?', 'National Guard troops fired on student protesters, killing four', 'Students burned draft cards at a concert', 'The first draft lottery was held', 'Nixon announced the end of the war', 'Students took over the White House lawn', '', ''],
  ['How did the 1969 draft lottery decide who was called first?', 'By birth date, drawn at random', 'By last name, in alphabetical order', 'By grades in school', 'By state population', 'By height and weight', '', ''],
  ['What did the War Powers Resolution (1973) require?', 'The president must notify Congress within 48 hours of sending troops into combat', 'Every war must be approved by voters', 'The draft must end in peacetime', 'Only Congress can command the military', 'Troops can only serve one year overseas', '', ''],
  ['What happened at the fall of Saigon in 1975?', 'North Vietnam captured the South Vietnamese capital, ending the war', 'U.S. troops captured Hanoi', 'South Vietnam signed a peace treaty with the U.S.', 'The Tet Offensive began', 'The UN took control of Vietnam', '', ''],
  ['What did the Pentagon Papers reveal?', 'The government had misled the public about the war for years', 'Plans to invade China', 'Secret peace talks that ended the war', 'The names of antiwar protest leaders', 'A plan to end the draft early', '', ''],
  ['Who were the Viet Cong?', 'Communist guerrilla fighters in South Vietnam', 'South Vietnamese army officers', 'U.S. Special Forces units', 'French colonial soldiers', 'Chinese air force pilots', '', ''],
  ['What was the Ho Chi Minh Trail?', 'A supply route through Laos and Cambodia into South Vietnam', 'A protest march in Washington, D.C.', 'A U.S. Navy shipping lane', 'The border line between North and South Vietnam', 'A railroad built by the French', '', ''],
  ['Why is Vietnam called the "living room war"?', 'Nightly TV news brought images of combat into American homes', 'Soldiers fought mostly inside buildings', 'Most Americans watched it live in theaters', 'It was planned from the White House living room', 'Radio was the only way to get news', '', ''],
  ['Who were the "silent majority"?', 'Americans Nixon said quietly supported his policies and did not protest', 'Soldiers who refused to talk to reporters', 'Members of Congress who skipped war votes', 'Protesters who used silent sit-ins', 'Voters who stayed home on election day', '', ''],
  ['In the Vietnam debate, what did "doves" want?', 'To end U.S. involvement in the war', 'To escalate the war and win', 'To bring back the draft', 'To invade North Vietnam', 'To send troops to Cambodia', '', '']
];

/* =========================================================
   TEACHER DASHBOARD (Build 3, roles added in Build 4)
   Open with the web app link plus ?teacher=1 (menu: Studio 68 > Open teacher dashboard).
   ROLES (checked on the server in every dash...() function):
   - Owner (the Sheet owner): everything.
   - Teacher (email on the Teachers tab): Roster, Reports, Links, User Guide, only for
     students whose Teacher is their name. Every call is filtered; other students are refused.
   - Anyone else (students): "This page is for the teacher only."
   Owner-only dash functions start with requireOwner_(); shared ones start with requireStaff_().
   ========================================================= */
var DASH_PATH = '/games/studio-68/dashboard/index.html';

/** The Sheet owner's email (falls back to the account the web app runs as). */
function ownerEmail_() {
  var em = '';
  try { var o = SpreadsheetApp.getActiveSpreadsheet().getOwner(); if (o) em = o.getEmail(); } catch (err) {}
  if (!em) { try { em = Session.getEffectiveUser().getEmail(); } catch (err2) {} }
  return String(em || '').trim().toLowerCase();
}

function isOwner_() {
  var me = String(currentEmail_() || '').trim().toLowerCase();
  var owner = ownerEmail_();
  return !!me && !!owner && me === owner;
}

/** Menu items (Studio 68 menu in the Sheet): the owner only. Other teachers use the dashboard. */
function requireTeacher_() {
  requireOwner_();
}

/** Owner-only dashboard functions call this first. Throws for anyone but the owner. */
function requireOwner_() {
  if (!isOwner_()) throw new Error('Only the teacher who owns this game\'s Sheet can do this.');
}

/** Who is signed in: {role:'owner'|'teacher'|'none', email, teacher (name on the Teachers tab)}. */
function dashRole_() {
  var me = String(currentEmail_() || '').trim().toLowerCase();
  if (!me) return { role: 'none', email: '', teacher: '' };
  if (isOwner_()) return { role: 'owner', email: me, teacher: '' };
  var hit = null;
  readTeachers_().forEach(function (t) { if (t.email && t.email === me) hit = t; });
  return hit ? { role: 'teacher', email: me, teacher: hit.name } : { role: 'none', email: me, teacher: '' };
}

/** Shared dashboard functions call this first. Owner or a listed teacher; throws for anyone else. */
function requireStaff_() {
  var r = dashRole_();
  if (r.role === 'none') throw new Error('Only a teacher on this game\'s Teachers list can do this.');
  return r;
}

/** True if this signed-in person may see or change this student. */
function canSee_(me, student) {
  if (me.role === 'owner') return true;
  return !!student && sameTeacher_(student.teacher, me.teacher);
}

/** The Roster limited to what this person may see (owner: everyone; optional teacher filter). */
function rosterFor_(me, filter) {
  var all = readRoster_(), out = {};
  Object.keys(all).forEach(function (em) {
    var s = all[em];
    if (!canSee_(me, s)) return;
    if (me.role === 'owner' && filter) {
      if (filter === '(none)' ? s.teacher : !sameTeacher_(s.teacher, filter)) return;
    }
    out[em] = s;
  });
  return out;
}

function dashboardPage_(test) {
  var who = String(currentEmail_() || '').trim();
  if (dashRole_().role === 'none') {
    return HtmlService.createHtmlOutput(
      '<div style="font-family:Arial,sans-serif;max-width:520px;margin:60px auto;text-align:center;color:#222">' +
      '<h2>This page is for the teacher only.</h2>' +
      '<p>Only teachers on this game\'s Teachers list can open the teacher dashboard.</p>' +
      '<p style="color:#666;font-size:14px">Signed in as: ' + (who ? escHtml_(who) : 'unknown (sign in to your school Google account)') + '</p>' +
      '<p>Students: use the game link your teacher gave you.</p></div>')
      .setTitle('Review Game Hub');
  }
  if (isOwner_()) rememberWebAppUrl_();
  var html = fetchPage_(test ? TEST_BRANCH : LIVE_BRANCH, DASH_PATH, 'STUDIO68_DASHBOARD');
  var out;
  if (html) out = HtmlService.createHtmlOutput(html);
  else {
    try { out = HtmlService.createHtmlOutputFromFile('Dashboard'); }
    catch (err) {
      out = HtmlService.createHtmlOutput('<div style="font-family:Arial,sans-serif;max-width:560px;margin:60px auto;color:#222">' +
        '<h2>The dashboard could not load.</h2><p>GitHub could not be reached, and this Apps Script project has no file named <b>Dashboard</b>.</p>' +
        '<p>Fix: in Apps Script, add an HTML file named Dashboard and paste in the Dashboard file from the setup steps. Then reload this page.</p></div>');
    }
  }
  return out.setTitle('Review Game Hub').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Downloads a page from GitHub. Returns '' if anything goes wrong. */
function fetchPage_(branch, path, marker) {
  try {
    var res = UrlFetchApp.fetch(GITHUB_RAW + branch + path, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return '';
    var text = res.getContentText('UTF-8');
    return text.indexOf(marker) >= 0 && text.indexOf('</html>') > 0 ? text : '';
  } catch (err) {
    return '';
  }
}

function escHtml_(s) {
  return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}

/** Saves the web app link so the menu and Links tab can show it.
 *  Google sometimes reports an old link or one in a broken order (script.google.com/a/DOMAIN/macros/...),
 *  so a link the owner pasted in Settings > Game link always wins and is never overwritten. */
function rememberWebAppUrl_() {
  try {
    var props = PropertiesService.getScriptProperties();
    if (props.getProperty('WEB_APP_URL_SET_BY_OWNER') === 'yes') return;
    var url = fixWebAppUrl_(ScriptApp.getService().getUrl());
    if (url) props.setProperty('WEB_APP_URL', url);
  } catch (err) {}
}

/** Puts a district link in the order that opens: script.google.com/a/macros/DOMAIN/s/ID/exec. '' if it is not a web app link. */
function fixWebAppUrl_(url) {
  url = String(url || '').trim().replace(/[?#].*$/, '');
  url = url.replace(/^https?:\/\/script\.google\.com\/a\/(?!macros\/)([^\/]+)\/macros\/s\//i, 'https://script.google.com/a/macros/$1/s/');
  return /^https:\/\/script\.google\.com\/(a\/macros\/[^\/]+\/|macros\/)s\/[A-Za-z0-9_-]+\/exec$/.test(url) ? url : '';
}

function webAppUrl_() {
  var url = '';
  try { url = PropertiesService.getScriptProperties().getProperty('WEB_APP_URL') || ''; } catch (err) {}
  if (!url) { try { url = ScriptApp.getService().getUrl() || ''; } catch (err2) {} }
  return fixWebAppUrl_(url) || url;
}

/** Settings > Game link (owner only): the link copied from Deploy > Manage deployments. */
function dashSetGameLink(url) {
  requireOwner_();
  var fixed = fixWebAppUrl_(url);
  if (!fixed) return { ok: false, error: 'That does not look like the web app link. Copy it from Apps Script: Deploy > Manage deployments > Web app URL. It ends in /exec.' };
  var props = PropertiesService.getScriptProperties();
  props.setProperty('WEB_APP_URL', fixed);
  props.setProperty('WEB_APP_URL_SET_BY_OWNER', 'yes');
  return { ok: true, url: fixed };
}

/** Menu: Studio 68 > Open teacher dashboard. */
function openTeacherDashboard() {
  var url = webAppUrl_();
  var body = url
    ? '<p style="font-family:Arial">Click to open the dashboard in a new tab. Bookmark it so you can come back.</p>' +
      '<p><a href="' + escHtml_(url) + '?teacher=1" target="_blank" style="display:inline-block;background:#ff8c2a;color:#fff;font-family:Arial;font-weight:bold;padding:12px 22px;border-radius:24px;text-decoration:none">Open teacher dashboard</a></p>' +
      '<p style="font-family:Arial;font-size:12px;color:#666;word-break:break-all">' + escHtml_(url) + '?teacher=1</p>'
    : '<p style="font-family:Arial">The game has not been deployed yet. In Apps Script, click Deploy &gt; New deployment &gt; Web app first (see the User Guide, First-time setup). Then open the web app link with <b>?teacher=1</b> on the end.</p>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(body).setWidth(420).setHeight(200), 'Teacher dashboard');
}

/* ---------- Load everything the dashboard needs ---------- */
function dashLoad() {
  var me = requireStaff_();
  if (me.role === 'owner') {
    ensureReportSettings_();
    ensureRosterTeacherCol_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Roster'));
  }
  var dates = reportDates_();
  var tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  function iso(d) { return d ? Utilities.formatDate(d, tz, 'yyyy-MM-dd') : ''; }
  var owner = me.role === 'owner';
  return {
    role: me.role,
    me: me.email,
    teacher: me.teacher,
    owner: owner ? ownerEmail_() : '',
    version: GAME_VERSION,
    url: webAppUrl_(),
    roster: dashRosterList_(me),
    teachers: owner ? dashTeacherList_() : readTeachers_().filter(function (t) { return sameTeacher_(t.name, me.teacher); })
      .map(function (t) { return { name: t.name, email: t.email, count: 0 }; }),
    sets: owner ? dashSetList_() : [],
    teks: dashTeksChoices_(),
    goals: goalsFor_(me),
    games: hubGames_(owner),
    settings: owner ? { radio: radioOpen_(), start: iso(dates.start), end: iso(dates.end), label: dates.label }
      : { label: dates.label }
  };
}

function goalsFor_(me) {
  var all = readGoals_(), mine = rosterFor_(me), out = {};
  Object.keys(all).forEach(function (em) { if (me.role === 'owner' || mine[em]) out[em] = all[em]; });
  return out;
}

/* ---------- Teachers list (owner only) ---------- */
function dashTeacherList_() {
  var roster = readRoster_();
  return readTeachers_().map(function (t) {
    var n = 0;
    Object.keys(roster).forEach(function (em) { if (sameTeacher_(roster[em].teacher, t.name)) n++; });
    return { name: t.name, email: t.email, count: n };
  });
}

/** list: [{orig, name, email}] replaces the Teachers tab. A renamed teacher's students move with them. */
function dashSaveTeachers(list) {
  requireOwner_();
  var clean = [], problems = [], seenName = {}, seenEmail = {}, renames = [];
  (list || []).forEach(function (t) {
    var name = String((t && t.name) || '').trim().slice(0, 40);
    var email = String((t && t.email) || '').trim().toLowerCase();
    var orig = String((t && t.orig) || '').trim();
    if (!name && !email) return;
    if (!name) { problems.push(email + ' needs a name students will see.'); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { problems.push(name + ' needs a school email.'); return; }
    if (seenName[name.toLowerCase()]) { problems.push('"' + name + '" is on the list twice.'); return; }
    if (seenEmail[email]) { problems.push(email + ' is on the list twice.'); return; }
    seenName[name.toLowerCase()] = 1; seenEmail[email] = 1;
    clean.push([name, email]);
    if (orig && orig !== name) renames.push([orig, name]);
  });
  if (problems.length) return { ok: false, problems: problems, teachers: dashTeacherList_() };
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var sheet = getOrMakeSheet_('Teachers', TEACHERS_HEADERS);
    var last = sheet.getLastRow();
    if (last > 1) sheet.getRange(2, 1, last - 1, 2).clearContent();
    if (clean.length) sheet.getRange(2, 1, clean.length, 2).setValues(clean);
    if (renames.length) {
      var roster = getOrMakeSheet_('Roster', ROSTER_HEADERS);
      ensureRosterTeacherCol_(roster);
      if (roster.getLastRow() > 1) {
        var range = roster.getRange(2, ROSTER_TEACHER_COL, roster.getLastRow() - 1, 1);
        var vals = range.getValues();
        vals.forEach(function (v) {
          renames.forEach(function (rn) { if (sameTeacher_(v[0], rn[0])) v[0] = rn[1]; });
        });
        range.setValues(vals);
      }
    }
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return { ok: true, problems: [], teachers: dashTeacherList_(), roster: dashRosterList_(dashRole_()) };
}

/* ---------- Roster ---------- */
function dashRosterList_(me) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Roster');
  var out = [];
  if (!me || me.role === 'none' || !sheet || sheet.getLastRow() < 2) return out;
  var roster = readRoster_();
  sheet.getRange(2, 1, sheet.getLastRow() - 1, ROSTER_HEADERS.length).getDisplayValues().forEach(function (r) {
    var em = String(r[0] || '').trim().toLowerCase();
    if (!em) return;
    var s = roster[em];
    if (!canSee_(me, s)) return;
    out.push({ email: em, name: String(r[1] || '').trim(), period: String(r[2] || '').trim(), teacher: s.teacher || '',
      ra: !!s.readAloud, et: !!s.extended, rc: !!s.reduced, code: s.code || '' });
  });
  return out;
}

/** changes: {edits:[{orig, email, name, period, teacher, ra, et, rc}], adds:[{email, name, period, teacher, ra, et, rc}]}
 *  A teacher may only edit their own students; their new students always get their name as Teacher.
 *  Only the owner can set or change the Teacher box. */
function dashSaveRoster(changes) {
  var me = requireStaff_();
  changes = changes || {};
  var problems = [];
  var owner = me.role === 'owner';
  var roster = readRoster_();
  function teacherFor(c, current) {
    if (!owner) return me.teacher;
    if (c.teacher === undefined || sameTeacher_(c.teacher, current)) return current || '';
    var t = teacherName_(c.teacher);
    if (t === null) { problems.push('"' + c.teacher + '" is not on the Teachers list, so ' + (c.name || c.email) + ' kept their teacher.'); return current || ''; }
    return t;
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var sheet = getOrMakeSheet_('Roster', ROSTER_HEADERS);
    ensureRosterTeacherCol_(sheet);
    function clean(s) {
      return { email: String(s.email || '').trim().toLowerCase(), name: String(s.name || '').trim(),
        period: String(s.period || '').trim(), ra: s.ra ? 'Yes' : '', et: s.et ? 'Yes' : '', rc: s.rc ? 'Yes' : '' };
    }
    function emailsNow() {
      var last = sheet.getLastRow();
      return last > 1 ? sheet.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0] || '').trim().toLowerCase(); }) : [];
    }
    (changes.edits || []).forEach(function (ed) {
      var c = clean(ed), list = emailsNow();
      var origEm = String(ed.orig || '').trim().toLowerCase();
      var i = list.indexOf(origEm);
      if (i < 0 || !canSee_(me, roster[origEm])) { problems.push('Could not find ' + (ed.orig || c.email) + ' on your Roster.'); return; }
      if (!/@/.test(c.email)) { problems.push('"' + c.email + '" is not an email, so that row was not changed.'); return; }
      if (c.email !== list[i] && list.indexOf(c.email) >= 0) { problems.push(c.email + ' is already on the Roster.'); return; }
      var t = teacherFor({ teacher: ed.teacher, name: c.name, email: c.email }, (roster[origEm] || {}).teacher);
      sheet.getRange(i + 2, 1, 1, 6).setValues([[c.email, c.name || nameFromEmail_(c.email), c.period, c.ra, c.et, c.rc]]);
      sheet.getRange(i + 2, ROSTER_TEACHER_COL).setValue(t);
    });
    (changes.adds || []).forEach(function (ad) {
      var c = clean(ad), list = emailsNow();
      if (!/@/.test(c.email)) { problems.push('"' + (c.email || c.name || 'A new student') + '" needs a school email, so it was not added.'); return; }
      if (list.indexOf(c.email) >= 0) { problems.push(c.email + ' is already on the Roster.'); return; }
      var row = sheet.getLastRow() + 1;
      var t = teacherFor({ teacher: ad.teacher, name: c.name, email: c.email }, '');
      sheet.getRange(row, 1, 1, 6).setValues([[c.email, c.name || nameFromEmail_(c.email), c.period, c.ra, c.et, c.rc]]);
      sheet.getRange(row, 8).setValue(newUniqueCode_(sheet));
      sheet.getRange(row, ROSTER_TEACHER_COL).setValue(t);
    });
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return { ok: !problems.length, problems: problems, roster: dashRosterList_(me) };
}

function dashRemoveStudent(email) {
  var me = requireStaff_();
  email = String(email || '').trim().toLowerCase();
  if (!canSee_(me, readRoster_()[email])) return { ok: false, error: 'That student is not on your Roster.', roster: dashRosterList_(me) };
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Roster');
    var row = sheet ? findRow_(sheet, email) : -1;
    if (row < 0) return { ok: false, error: 'That student is not on the Roster.', roster: dashRosterList_(me) };
    sheet.deleteRow(row);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return { ok: true, roster: dashRosterList_(me) };
}

/** Fills missing backup codes (a teacher: only for their own students). */
function dashMakeCodes() {
  var me = requireStaff_();
  var mine = rosterFor_(me);
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Roster');
  var made = 0;
  if (sheet && sheet.getLastRow() > 1) {
    var n = sheet.getLastRow() - 1;
    var emails = sheet.getRange(2, 1, n, 1).getValues();
    var range = sheet.getRange(2, 8, n, 1);
    var codes = range.getValues();
    var used = {};
    codes.forEach(function (c) { var t = String(c[0] || '').trim().toUpperCase(); if (t) used[t] = true; });
    for (var i = 0; i < n; i++) {
      var em = String(emails[i][0] || '').trim().toLowerCase();
      if (em && mine[em] && !String(codes[i][0] || '').trim()) {
        var c; do { c = randomCode_(); } while (used[c]);
        used[c] = true; codes[i][0] = c; made++;
      }
    }
    range.setValues(codes);
  }
  return { made: made, roster: dashRosterList_(me) };
}

/* ---------- Question sets ---------- */
function dashSetList_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Sets');
  var out = [];
  if (!sheet || sheet.getLastRow() < 2) return out;
  sheet.getRange(2, 1, sheet.getLastRow() - 1, 4).getDisplayValues().forEach(function (r, i) {
    if (r[1] === '' && r[2] === '') return;
    var tab = String(r[2] || '').trim();
    var qs = ss.getSheetByName(tab);
    var count = 0, noTeks = 0;
    if (qs && qs.getLastRow() > 1) {
      qs.getRange(2, 1, qs.getLastRow() - 1, 8).getDisplayValues().forEach(function (q) {
        if (!String(q[0]).trim()) return;
        count++;
        if (!String(q[7]).trim()) noTeks++;
      });
    }
    out.push({ row: i + 2, number: r[0], name: String(r[1] || tab), tab: tab, open: yes_(r[3]),
      count: count, noTeks: noTeks, missing: !qs });
  });
  return out;
}

function dashGetSet(tab) {
  requireOwner_();
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(String(tab || ''));
  if (!sheet) return { ok: false, error: 'The question tab "' + tab + '" was not found.', questions: [] };
  var qs = [];
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getDisplayValues().forEach(function (r) {
      if (r.join('').trim()) qs.push(r.map(function (v) { return String(v); }));
    });
  }
  return { ok: true, tab: tab, questions: qs };
}

/** Replaces every question on a tab with the list sent (8 columns each). */
function dashSaveQuestions(tab, rows) {
  requireOwner_();
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(String(tab || ''));
  if (!sheet) return { ok: false, error: 'The question tab "' + tab + '" was not found.' };
  var clean = (rows || []).map(function (r) {
    var out = [];
    for (var j = 0; j < 8; j++) out.push(String((r && r[j]) || '').trim());
    return out;
  }).filter(function (r) { return r.join('') !== ''; });
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var last = sheet.getLastRow();
    if (last > 1) sheet.getRange(2, 1, last - 1, 8).clearContent();
    if (clean.length) sheet.getRange(2, 1, clean.length, 8).setValues(clean);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return { ok: true, sets: dashSetList_() };
}

function dashSetOpen(tab, open) {
  requireOwner_();
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Sets');
  if (!sheet || sheet.getLastRow() < 2) return { ok: false, error: 'There is no Sets tab yet.' };
  var tabs = sheet.getRange(2, 3, sheet.getLastRow() - 1, 1).getDisplayValues();
  var hit = false;
  tabs.forEach(function (t, i) {
    if (String(t[0]).trim() === String(tab)) { sheet.getRange(i + 2, 4).setValue(open ? 'Yes' : 'No'); hit = true; }
  });
  return { ok: hit, error: hit ? '' : 'That set was not found.', sets: dashSetList_() };
}

/** Makes a new question tab and a Sets row (starts Closed). */
function dashNewSet(name, rows) {
  requireOwner_();
  name = String(name || '').trim().slice(0, 60);
  if (!name) return { ok: false, error: 'Type a name for the set.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tab = name.replace(/[\[\]\*\?\/\\:']/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50) || 'Questions';
  var base = tab, n = 2;
  while (ss.getSheetByName(tab) || ['Roster', 'Sets', 'Results', 'Song Plays', 'Saves', 'Radio', 'Settings', 'Goals',
    'Summary', 'Progress Report', 'Class Overview', 'Student Report', 'TEKS List', 'Teachers'].indexOf(tab) >= 0) tab = base + ' ' + (n++);
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    getOrMakeSheet_(tab, QUESTION_HEADERS);
    var sets = getOrMakeSheet_('Sets', SETS_HEADERS);
    var nums = sets.getLastRow() > 1 ? sets.getRange(2, 1, sets.getLastRow() - 1, 1).getValues().map(function (r) { return Number(r[0]) || 0; }) : [];
    var next = nums.length ? Math.max.apply(null, nums) + 1 : 1;
    sets.getRange(sets.getLastRow() + 1, 1, 1, 4).setValues([[next, name, tab, 'No']]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  var added = 0;
  if (rows && rows.length) {
    var good = rows.filter(function (r) { return r && String(r[0] || '').trim() && String(r[1] || '').trim() && String(r[2] || '').trim() && String(r[3] || '').trim(); });
    dashSaveQuestions(tab, good);
    added = good.length;
  }
  return { ok: true, tab: tab, added: added, sets: dashSetList_() };
}

/** Deletes a set. The confirm word must be DELETE. The question tab is removed only if no other set uses it. */
function dashDeleteSet(tab, word) {
  requireOwner_();
  if (String(word || '').trim().toUpperCase() !== 'DELETE') return { ok: false, error: 'Type DELETE to confirm.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sets = ss.getSheetByName('Sets');
  if (!sets || sets.getLastRow() < 2) return { ok: false, error: 'That set was not found.' };
  var tabs = sets.getRange(2, 3, sets.getLastRow() - 1, 1).getDisplayValues().map(function (r) { return String(r[0]).trim(); });
  var rowsToDelete = [];
  tabs.forEach(function (t, i) { if (t === String(tab)) rowsToDelete.push(i + 2); });
  if (!rowsToDelete.length) return { ok: false, error: 'That set was not found.' };
  rowsToDelete.reverse().forEach(function (r) { sets.deleteRow(r); });
  var qs = ss.getSheetByName(String(tab));
  if (qs && ss.getSheets().length > 1) ss.deleteSheet(qs);
  return { ok: true, sets: dashSetList_() };
}

/** TEKS choices: the TEKS List tab (column A) if there is one, plus every TEKS already used in a question tab. */
function dashTeksChoices_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var seen = {};
  var list = ss.getSheetByName('TEKS List');
  if (list && list.getLastRow() > 1) {
    list.getRange(2, 1, list.getLastRow() - 1, Math.min(2, Math.max(1, list.getLastColumn()))).getDisplayValues().forEach(function (r) {
      var code = String(r[0]).trim();
      if (code && !seen[code]) seen[code] = String(r[1] || '').trim();
    });
  }
  dashSetList_().forEach(function (s) {
    var sh = ss.getSheetByName(s.tab);
    if (!sh || sh.getLastRow() < 2) return;
    sh.getRange(2, 8, sh.getLastRow() - 1, 1).getDisplayValues().forEach(function (r) {
      String(r[0]).split(',').forEach(function (c) { c = c.trim(); if (c && seen[c] === undefined) seen[c] = ''; });
    });
  });
  return Object.keys(seen).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); })
    .map(function (c) { return { code: c, text: seen[c] }; });
}

/* ---------- Reports (data only; the dashboard draws them) ---------- */
/** teacherFilter (owner only): '' = all teachers, a teacher's name, or '(none)' = no teacher.
 *  A teacher always gets only their own students. */
function dashReports(teacherFilter) {
  var me = requireStaff_();
  var filter = me.role === 'owner' ? String(teacherFilter || '').trim() : '';
  var dates = reportDates_();
  var everyone = readRoster_();
  var roster = rosterFor_(me, filter);
  var limited = me.role !== 'owner' || !!filter;   // all-teachers view also counts answers from students not on the Roster
  var results = readResultsInDates_(dates).filter(function (r) { return roster[r.email] || (!limited && !everyone[r.email]); });
  function nameOf(em) { return roster[em] ? roster[em].name : nameFromEmail_(em); }

  // Class Overview, one block per class (teacher + period)
  var periods = {};
  function per(teacher, p) {
    var key = classKey_(teacher, p);
    return periods[key] || (periods[key] = { period: key, teacher: teacher || '', p: String(p || '').trim() || '(no period)',
      roster: [], students: {}, answered: 0, scored: 0, correct: 0, missed: {} });
  }
  Object.keys(roster).forEach(function (em) { per(roster[em].teacher, roster[em].period).roster.push(em); });
  // Progress by TEKS: teks -> class -> counts
  var byTeks = {};
  results.forEach(function (r) {
    var info = roster[r.email];
    var P = info ? per(info.teacher, info.period) : per('', r.period);
    var s = P.students[r.email] || (P.students[r.email] = { answered: 0, guesses: 0 });
    s.answered++; P.answered++;
    (r.teks.length ? r.teks : ['(no TEKS)']).forEach(function (code) {
      var t = byTeks[code] || (byTeks[code] = {});
      var c = t[P.period] || (t[P.period] = { answered: 0, scored: 0, correct: 0 });
      c.answered++;
      if (!r.guess) { c.scored++; if (r.right) c.correct++; }
    });
    if (r.guess) { s.guesses++; return; }
    P.scored++; if (r.right) P.correct++;
    var m = P.missed[r.question] || (P.missed[r.question] = { wrong: 0, total: 0 });
    m.total++; if (!r.right) m.wrong++;
  });
  var overview = Object.keys(periods).sort(byPeriod_).map(function (p) {
    var P = periods[p];
    var played = Object.keys(P.students);
    return {
      period: p, teacher: P.teacher, p: P.p, roster: P.roster.length, played: played.length,
      notPlayed: P.roster.filter(function (em) { return !P.students[em]; }).map(nameOf).sort(),
      pct: P.scored ? Math.round(100 * P.correct / P.scored) : null, answered: P.answered,
      flags: played.filter(function (em) { return P.students[em].guesses > 0; })
        .sort(function (a, b) { return P.students[b].guesses - P.students[a].guesses; })
        .map(function (em) { return [nameOf(em), P.students[em].guesses]; }),
      missed: Object.keys(P.missed).filter(function (q) { return P.missed[q].wrong > 0; })
        .sort(function (a, b) { return P.missed[b].wrong - P.missed[a].wrong || P.missed[b].total - P.missed[a].total; })
        .slice(0, 5).map(function (q) { return [q, P.missed[q].wrong, P.missed[q].total]; })
    };
  });
  var teksPeriods = Object.keys(periods).filter(function (p) { return Object.keys(periods[p].students).length; }).sort(byPeriod_);
  var teks = Object.keys(byTeks).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); })
    .map(function (code) {
      return { teks: code, cells: teksPeriods.map(function (p) {
        var c = byTeks[code][p];
        return c ? { answered: c.answered, pct: c.scored ? Math.round(100 * c.correct / c.scored) : null } : null;
      }) };
    });

  // IEP goal TEKS (Goals tab)
  var goals = readGoals_();
  var goalRows = [];
  Object.keys(goals).forEach(function (em) {
    if (limited && !roster[em]) return;
    var s = roster[em] || { name: nameFromEmail_(em), period: '' };
    goals[em].forEach(function (code) {
      var g = goalProgress_(results.filter(function (r) { return r.email === em; }), code);
      goalRows.push({ email: em, name: s.name, period: s.period, teks: code, first: g.first, latest: g.latest,
        firstDay: g.firstDay, latestDay: g.latestDay, answered: g.answered });
    });
  });
  goalRows.sort(function (a, b) { return byPeriod_(a.period, b.period) || a.name.localeCompare(b.name); });

  return { dates: dates.label, problem: dates.problem, filter: filter, overview: overview, teksPeriods: teksPeriods, teks: teks, goals: goalRows };
}

/* ---------- Review Game Hub (Build 4.5) ---------- */
/** The games for the hub's Games and Links tabs. The owner also sees games that are on main but not live yet. */
function hubGames_(owner) {
  var live = readGames_(LIVE_BRANCH);
  var out = live.map(function (g) { return { id: g.id, name: g.name, what: g.what, plainLink: g.plainLink, colors: g.colors, notLive: false }; });
  if (owner) {
    readGames_(TEST_BRANCH).forEach(function (g) {
      if (!gameById_(live, g.id)) out.push({ id: g.id, name: g.name, what: g.what, plainLink: g.plainLink, colors: g.colors, notLive: true });
    });
  }
  return out;
}

/** All-time results for the hub (every date, every review, every game), counted per student, review, game and day.
 *  The page adds these up however the teacher filters them. Teachers get only their own students. */
function dashHub() {
  var me = requireStaff_();
  var everyone = readRoster_();
  var roster = rosterFor_(me, '');
  var limited = me.role !== 'owner';   // the owner also sees answers from students not on the Roster
  var games = readGames_(LIVE_BRANCH);
  readGames_(TEST_BRANCH).forEach(function (g) { if (!gameById_(games, g.id)) games.push(g); });
  var tagMap = eventGameMap_(games);
  var gameList = games.map(function (g) { return { id: g.id, name: g.name }; });
  var gameIdx = {};
  gameList.forEach(function (g, i) { gameIdx[g.id] = i; });
  function gameOf(tag) {
    var id = tagMap[String(tag || '').toLowerCase()];
    if (id) return gameIdx[id];
    var key = 'tag:' + String(tag).toLowerCase();
    if (!(key in gameIdx)) { gameIdx[key] = gameList.length; gameList.push({ id: key, name: String(tag) }); }
    return gameIdx[key];
  }

  // Reviews: the Sets tab order first, then any older review names still in Results
  var setNames = [], setIdx = {};
  function setOf(name) {
    name = String(name || '').trim() || '(no review name)';
    if (!(name in setIdx)) { setIdx[name] = setNames.length; setNames.push(name); }
    return setIdx[name];
  }
  var setsSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Sets');
  if (setsSheet && setsSheet.getLastRow() > 1) {
    setsSheet.getRange(2, 1, setsSheet.getLastRow() - 1, 3).getDisplayValues().forEach(function (r) {
      if (r[1] !== '' || r[2] !== '') setOf(r[1] || r[2]);
    });
  }
  var onSetsTab = setNames.length;

  var students = [], stuIdx = {};
  function stuOf(em, period) {
    if (em in stuIdx) return stuIdx[em];
    var s = roster[em];
    stuIdx[em] = students.length;
    students.push(s ? { email: em, name: s.name, teacher: s.teacher || '', period: String(s.period || ''), onRoster: true }
      : { email: em, name: nameFromEmail_(em), teacher: '', period: String(period || ''), onRoster: false });
    return stuIdx[em];
  }
  Object.keys(roster).sort().forEach(function (em) { stuOf(em); });

  var cells = {}, rows = [];
  readResultsInDates_({ start: null, end: null }).forEach(function (r) {
    if (!roster[r.email] && (limited || everyone[r.email])) return;
    var key = [stuOf(r.email, r.period), setOf(r.set), gameOf(r.event), r.day].join('|');
    var c = cells[key];
    if (!c) { c = cells[key] = [stuIdx[r.email], setIdx[String(r.set || '').trim() || '(no review name)'], gameOf(r.event), r.day, 0, 0, 0, 0]; rows.push(c); }
    c[4]++;
    if (r.guess) c[7]++; else { c[5]++; if (r.right) c[6]++; }
  });
  // older review names (renamed or deleted sets) after the Sets tab ones, A to Z
  var extra = setNames.slice(onSetsTab).sort(byPeriod_);
  var order = setNames.slice(0, onSetsTab).concat(extra), remap = {};
  order.forEach(function (n, i) { remap[setIdx[n]] = i; });
  rows.forEach(function (c) { c[1] = remap[c[1]]; });

  var tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  return { ok: true, games: gameList, sets: order, oldSets: extra.length, students: students, rows: rows,
    made: Utilities.formatDate(new Date(), tz, 'M/d/yyyy') };
}

/** First-day vs latest-day % correct for one TEKS (guesses left out). */
function goalProgress_(rows, code) {
  var days = {}, answered = 0;
  rows.forEach(function (r) {
    if (r.teks.indexOf(code) < 0) return;
    answered++;
    if (r.guess || !r.day) return;
    var d = days[r.day] || (days[r.day] = { scored: 0, correct: 0 });
    d.scored++; if (r.right) d.correct++;
  });
  var keys = Object.keys(days).sort();
  function pct(d) { return d && d.scored ? Math.round(100 * d.correct / d.scored) : null; }
  return { answered: answered, first: keys.length ? pct(days[keys[0]]) : null, latest: keys.length ? pct(days[keys[keys.length - 1]]) : null,
    firstDay: keys.length ? niceDay_(keys[0]) : '', latestDay: keys.length ? niceDay_(keys[keys.length - 1]) : '' };
}

/** Everything on one student's printable report. */
function dashStudentReport(email) {
  var me = requireStaff_();
  email = String(email || '').trim().toLowerCase();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone();
  var roster = readRoster_();
  var s = roster[email];
  if (!s || !canSee_(me, s)) return { ok: false, error: 'That student is not on your Roster.' };
  var dates = reportDates_();
  var mine = readResultsInDates_(dates).filter(function (r) { return r.email === email; });
  var t = { answered: 0, scored: 0, correct: 0, guesses: 0, best: 0, days: {}, accom: {}, guessDays: {} };
  var teks = {};
  mine.forEach(function (r) {
    t.answered++;
    if (r.guess) { t.guesses++; if (r.day) t.guessDays[r.day] = (t.guessDays[r.day] || 0) + 1; }
    else { t.scored++; if (r.right) t.correct++; }
    if (r.diff > t.best) t.best = r.diff;
    if (r.day) t.days[r.day] = true;
    r.accom.forEach(function (a) { t.accom[a] = true; });
    (r.teks.length ? r.teks : ['(no TEKS)']).forEach(function (code) {
      var k = teks[code] || (teks[code] = { answered: 0, scored: 0, correct: 0, guesses: 0 });
      k.answered++;
      if (r.guess) k.guesses++; else { k.scored++; if (r.right) k.correct++; }
    });
  });
  var songs = { count: 0, accTotal: 0, assists: {} };
  var plays = ss.getSheetByName('Song Plays');
  if (plays && plays.getLastRow() > 1) {
    plays.getRange(2, 1, plays.getLastRow() - 1, PLAYS_HEADERS.length).getValues().forEach(function (r) {
      if (String(r[1] || '').trim().toLowerCase() !== email) return;
      var when = r[0] instanceof Date ? r[0] : new Date(r[0]);
      if (!inDates_(when, dates)) return;
      songs.count++;
      songs.accTotal += Number(r[8]) || 0;
      String(r[7] || '').split(',').forEach(function (a) { a = a.trim(); if (a) songs.assists[a] = true; });
    });
  }
  var rosterAccom = [];
  if (s.readAloud) rosterAccom.push('Read aloud');
  if (s.extended) rosterAccom.push('Extended time');
  if (s.reduced) rosterAccom.push('Reduced choices');
  return {
    ok: true, name: s.name, period: s.period, teacher: s.teacher || '', dates: dates.label, made: Utilities.formatDate(new Date(), tz, 'M/d/yyyy'),
    rosterAccom: rosterAccom, answered: t.answered, pct: t.scored ? Math.round(100 * t.correct / t.scored) : null,
    guesses: t.guesses, best: t.best ? DIFF_NAME[t.best] : '-', days: Object.keys(t.days).length, accomActive: Object.keys(t.accom),
    goals: (readGoals_()[email] || []).map(function (code) { var g = goalProgress_(mine, code); g.teks = code; return g; }),
    teks: Object.keys(teks).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); }).map(function (code) {
      var k = teks[code]; return { teks: code, answered: k.answered, pct: k.scored ? Math.round(100 * k.correct / k.scored) : null, guesses: k.guesses };
    }),
    guessDays: Object.keys(t.guessDays).sort().map(function (d) { return niceDay_(d) + ' (' + t.guessDays[d] + ')'; }),
    songs: { count: songs.count, avg: songs.count ? Math.round(songs.accTotal / songs.count) : null, assists: Object.keys(songs.assists) }
  };
}

/** Adds IEP goal TEKS for a student on the Goals tab (merged with any already there). */
function dashAddGoal(email, codes) {
  var me = requireStaff_();
  email = String(email || '').trim().toLowerCase();
  var list = String(codes || '').split(',').map(function (c) { return c.trim(); }).filter(String);
  if (!email || !list.length) return { ok: false, error: 'Pick a student and type at least one TEKS.' };
  var found = readRoster_()[email];
  if (me.role !== 'owner' && !canSee_(me, found)) return { ok: false, error: 'That student is not on your Roster.' };
  var s = found || { name: nameFromEmail_(email) };
  var sheet = getOrMakeSheet_('Goals', GOALS_HEADERS);
  var row = findRow_(sheet, email);
  if (row > 0) {
    var have = String(sheet.getRange(row, 3).getValue() || '').split(',').map(function (c) { return c.trim(); }).filter(String);
    list.forEach(function (c) { if (have.indexOf(c) < 0) have.push(c); });
    sheet.getRange(row, 3).setValue(have.join(', '));
  } else {
    sheet.getRange(sheet.getLastRow() + 1, 1, 1, 3).setValues([[email, s.name, list.join(', ')]]);
  }
  return { ok: true, goals: goalsFor_(me) };
}

/* ---------- Settings ---------- */
function dashSetRadio(on) {
  requireOwner_();
  setRadio_(!!on);
  return { ok: true, radio: radioOpen_() };
}

/** start and end are "yyyy-mm-dd" or "" (blank = all dates). */
function dashSetDates(start, end) {
  requireOwner_();
  ensureReportSettings_();
  function parse(v) {
    v = String(v || '').trim();
    if (!v) return '';
    var m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  }
  var a = parse(start), b = parse(end);
  if (a === null || b === null) return { ok: false, error: 'Pick dates with the date boxes.' };
  if (a && b && a > b) return { ok: false, error: 'The start date is after the end date.' };
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Settings');
  var names = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues();
  names.forEach(function (r, i) {
    var n = String(r[0]).trim().toLowerCase();
    if (n === 'report start date') sheet.getRange(i + 2, 2).setValue(a);
    if (n === 'report end date') sheet.getRange(i + 2, 2).setValue(b);
  });
  return { ok: true, label: reportDates_().label };
}

/** The confirm words must be NEW SEASON. Archives Saves and Radio, then empties them. */
function dashNewSeason(word) {
  requireOwner_();
  if (String(word || '').trim().toUpperCase() !== 'NEW SEASON') return { ok: false, error: 'Type NEW SEASON to confirm.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var stamp = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd HHmm');
  var moved = [];
  [['Saves', SAVES_HEADERS], ['Radio', RADIO_HEADERS]].forEach(function (t) {
    var sheet = ss.getSheetByName(t[0]);
    if (!sheet || sheet.getLastRow() < 2) return;
    sheet.copyTo(ss).setName(t[0] + ' archive ' + stamp);
    sheet.getRange(2, 1, sheet.getLastRow() - 1, Math.max(t[1].length, sheet.getLastColumn())).clearContent();
    moved.push(t[0]);
  });
  return { ok: true, moved: moved, stamp: stamp };
}

/** Shared songs on the Radio, newest first, for hiding or showing. */
function dashRadioList() {
  requireOwner_();
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Radio');
  var tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  var roster = readRoster_();
  var out = [];
  if (sheet && sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, RADIO_HEADERS.length).getValues().forEach(function (r, i) {
      if (!String(r[1] || '').trim()) return;
      var when = r[0] instanceof Date ? r[0] : new Date(r[0]);
      out.push({ row: i + 2, when: isNaN(when.getTime()) ? '' : Utilities.formatDate(when, tz, 'M/d h:mm a'),
        email: String(r[1]), period: classKey_((roster[String(r[1] || '').trim().toLowerCase()] || {}).teacher, r[2]), stage: String(r[3] || ''), song: String(r[4] || ''), hidden: yes_(r[6]) });
    });
  }
  return out.reverse();
}

function dashHideSong(row, hide) {
  requireOwner_();
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Radio');
  row = Number(row);
  if (!sheet || !(row >= 2) || row > sheet.getLastRow()) return { ok: false, error: 'That song was not found.' };
  sheet.getRange(row, 7).setValue(hide ? 'Yes' : '');
  return { ok: true };
}

/** Saves the web app link by hand (Links tab), in case Google reports the wrong one. */
function dashSetWebAppUrl(url) {
  requireOwner_();
  url = String(url || '').trim().replace(/\?.*$/, '');
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) return { ok: false, error: 'That does not look like a web app link. It should start with https://script.google.com and end with /exec.' };
  PropertiesService.getScriptProperties().setProperty('WEB_APP_URL', url);
  return { ok: true, url: url };
}
