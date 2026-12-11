var DASH_VERSION = 'Dashboard 2';
var D = null;                       // everything from dashLoad()
var roster = [], rosterOrig = [];   // working copy and what the Sheet has
var curPeriod = 'All';
var curTeacher = '';                // owner's Roster filter: '' all, a name, or '(none)'
var teachers = [], teachersOrig = []; // Teachers tab working copy (owner)
function isOwner() { return D && D.role === 'owner'; }
var ROSTER_KEYS = ['name', 'email', 'period', 'teacher', 'ra', 'et', 'rc'];
var curTab = '';                    // question tab being edited
var qs = [], qsOrig = [], qDeleted = 0;   // qs rows: {v: 8 cells, o: saved cells or null if new}
var REP = null;
var $ = function (id) { return document.getElementById(id); };

/* ---------- talking to Code.gs ---------- */
function call(fn) {
  var args = Array.prototype.slice.call(arguments, 1);
  return new Promise(function (ok, bad) {
    if (!window.google || !google.script || !google.script.run) { bad(new Error('This page must be opened from the web app link with ?teacher=1 on the end.')); return; }
    var r = google.script.run.withSuccessHandler(ok).withFailureHandler(bad);
    r[fn].apply(r, args);
  });
}
function fail(e) { modal('<h2>Something went wrong</h2><p class="sub">' + esc(e && e.message ? e.message : e) + '</p><p class="sub">Nothing else was changed. Reload the page and try again. If it keeps happening, see User Guide > Troubleshooting.</p><div class="row"><div class="spacer"></div><button class="btn main" onclick="closeModal()">OK</button></div>', true); }

/* ---------- helpers ---------- */
function toast(t) { var e = $('toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(e._t); e._t = setTimeout(function () { e.style.display = 'none'; }, 2200); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function color(p) { return p >= 80 ? 'g' : p >= 60 ? 'y' : 'r'; }
function pctCell(p) { if (p == null) return '<span style="color:var(--muted)">-</span>'; return '<span class="pct"><span class="barbox"><span class="bar ' + color(p) + '" style="width:' + Math.max(2, p) + '%"></span></span>' + p + '%</span>'; }
function modal(html, danger) { $('modal').innerHTML = html; $('modal').className = danger ? 'danger' : ''; $('modalBack').style.display = 'flex'; var f = $('modal').querySelector('input,textarea,select'); if (f) setTimeout(function () { f.focus(); }, 50); }
function closeModal() { $('modalBack').style.display = 'none'; }
function busy(on) { $('app').classList.toggle('busy', !!on); }
function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
function confirmBox(title, text, yes, danger, onYes) {
  window._yes = onYes;
  modal('<h2>' + esc(title) + '</h2><p class="sub">' + text + '</p><div class="row"><div class="spacer"></div><button class="btn" onclick="closeModal()">Cancel</button><button class="btn ' + (danger ? 'danger fill' : 'main') + '" onclick="closeModal();window._yes()">' + esc(yes) + '</button></div>', danger);
}

/* ---------- start up (steps shown on screen; dev tools are blocked on district computers) ---------- */
function bootStep(id, state) { var li = $(id); if (li) li.className = state; }
function bootError(msg) {
  bootStep('b2', 'bad');
  var e = $('bootErr'); e.classList.remove('hidden');
  e.innerHTML = '<b>The dashboard could not read your Sheet.</b><br>' + esc(msg) +
    '<br><br>Most common fixes:<br>1. Make sure you are signed in to your school Google account (the one on the Teachers list, or the Sheet owner).<br>2. In Apps Script, check that Code.gs is Build 4 or newer and that you clicked Deploy > Manage deployments > Edit > New version after pasting it.<br>3. Reload this page.';
}
function start() {
  bootStep('b1', 'done');
  call('dashLoad').then(function (d) {
    bootStep('b2', 'done');
    D = d;
    try { drawAll(); } catch (e) { bootError('Drawing failed: ' + e.message); return; }
    bootStep('b3', 'done');
    $('boot').classList.add('hidden'); $('app').classList.remove('hidden');
  }).catch(function (e) { bootError(e && e.message ? e.message : String(e)); });
}
function drawAll() {
  var owner = isOwner();
  document.body.classList.toggle('role-teacher', !owner);
  $('whoLabel').textContent = owner ? 'Signed in as the Sheet owner' : 'Signed in as teacher: ' + D.teacher;
  $('ownerLine').textContent = D.me || D.owner;
  $('verLine').textContent = DASH_VERSION + ' | Code.gs ' + D.version;
  document.querySelectorAll('#tabs button').forEach(function (b) { if (!owner && /^(sets|settings|teachers)$/.test(b.dataset.tab)) b.remove(); });
  $('startList').innerHTML = owner
    ? '<li><b>Teachers:</b> add the main history teacher of every class that plays, with their school email.</li>' +
      '<li><b>Question Sets:</b> open at least one set so students can play it.</li>' +
      '<li><b>Links:</b> copy the test link and try the game yourself.</li>' +
      '<li><b>Links:</b> send the student link and the dashboard link to the teachers.</li>'
    : '<li><b>Links:</b> copy the student link and post it in Google Classroom.</li>' +
      '<li><b>Roster:</b> after students sign in, check their class periods and turn on accommodations.</li>' +
      '<li><b>Reports:</b> see who has played and print Student Reports.</li>';
  if (store('s68dashHideStart' + D.role) !== '1') $('startCard').classList.remove('hidden');
  setTeachers(D.teachers || []);
  setRoster(D.roster);
  renderTeksChoices();
  if (owner) {
    renderSets();
    if (D.sets.length) pickSet(D.sets[0].tab, true); else renderSet();
    renderSettings();
  } else {
    $('dateLabel').textContent = D.settings.label;
  }
  renderLinks();
  renderGuide(owner ? 'a' : 't');
}
function hideStart() { $('startCard').classList.add('hidden'); store('s68dashHideStart' + D.role, '1'); }

/* ---------- tabs ---------- */
function showTab(t) {
  document.querySelectorAll('section[id^=tab-]').forEach(function (s) { s.classList.toggle('hidden', s.id !== 'tab-' + t); });
  document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === t || (t === 'radioList' && b.dataset.tab === 'settings')); });
  if (t === 'reports' && !REP) loadReports(false);
  window.scrollTo(0, 0);
}
function guardLeave(go) {
  if (!dirtyCount()) { go(); return; }
  window._go = go;
  modal('<h2>You have unsaved changes</h2><p class="sub">Save them before you leave?</p><div class="row"><div class="spacer"></div><button class="btn" onclick="closeModal();undoAll();window._go()">Leave without saving</button><button class="btn main" onclick="closeModal();saveAll(window._go)">Save and go</button></div>');
}
$('tabs').onclick = function (e) { var t = e.target.dataset.tab; if (t) guardLeave(function () { showTab(t); }); };
window.addEventListener('beforeunload', function (e) { if (dirtyCount()) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- unsaved changes (roster table and question table) ---------- */
function rosterDiff() {
  var n = 0;
  roster.forEach(function (s) {
    if (s.isNew) { n++; return; }
    var o = rosterOrig.filter(function (x) { return x.email === s.orig; })[0] || {};
    ROSTER_KEYS.forEach(function (k) { if (String(s[k]) !== String(o[k])) n++; });
  });
  return n;
}
function teacherDiff() {
  if (!isOwner()) return 0;
  var a = JSON.stringify(teachers.filter(function (t) { return t.name.trim() || t.email.trim(); }).map(function (t) { return [t.orig || '', t.name.trim(), t.email.trim().toLowerCase()]; }));
  var b = JSON.stringify(teachersOrig.map(function (t) { return [t.name, t.name, t.email]; }));
  return a === b ? 0 : 1;
}
function qDiff() {
  var n = qDeleted;
  qs.forEach(function (q) { if (!q.o) { if (q.v.join('').trim()) n++; return; } for (var j = 0; j < 8; j++) if (q.v[j] !== q.o[j]) n++; });
  return n;
}
function qsFrom(list) { return list.map(function (x) { return { v: x.slice(), o: x.slice() }; }); }
function dirtyCount() { return rosterDiff() + qDiff() + teacherDiff(); }
function updateBar() {
  var n = dirtyCount();
  $('saveBar').style.display = n ? 'block' : 'none';
  $('saveCount').textContent = n + (n === 1 ? ' unsaved change' : ' unsaved changes');
}
function undoAll() { setRoster(rosterOrig.map(function (s) { var c = Object.assign({}, s); delete c.orig; return c; })); setTeachers(teachersOrig); qs = qsFrom(qsOrig); qDeleted = 0; if (isOwner()) renderSet(); updateBar(); toast('Changes undone'); }
function saveAll(after) {
  var jobs = [];
  if (rosterDiff()) {
    var ch = { edits: [], adds: [] };
    roster.forEach(function (s) {
      if (s.isNew) ch.adds.push(s);
      else {
        var o = rosterOrig.filter(function (x) { return x.email === s.orig; })[0] || {};
        if (ROSTER_KEYS.some(function (k) { return String(s[k]) !== String(o[k]); })) ch.edits.push(s);
      }
    });
    jobs.push(call('dashSaveRoster', ch).then(function (r) {
      setRoster(r.roster);
      if (r.problems && r.problems.length) modal('<h2>Some changes were not saved</h2><p class="sub">' + r.problems.map(esc).join('<br>') + '</p><div class="row"><div class="spacer"></div><button class="btn main" onclick="closeModal()">OK</button></div>', true);
    }));
  }
  if (teacherDiff()) {
    jobs.push(call('dashSaveTeachers', teachers.map(function (t) { return { orig: t.orig || '', name: t.name, email: t.email }; })).then(function (r) {
      if (!r.ok) { modal('<h2>The Teachers list was not saved</h2><p class="sub">' + r.problems.map(esc).join('<br>') + '</p><p class="sub">Fix the boxes and click Save changes again.</p><div class="row"><div class="spacer"></div><button class="btn main" onclick="closeModal()">OK</button></div>', true); return; }
      setTeachers(r.teachers); if (r.roster) setRoster(r.roster);
    }));
  }
  if (qDiff()) {
    var sending = qs.map(function (q) { return q.v; }).filter(function (v) { return v.join('').trim(); });
    jobs.push(call('dashSaveQuestions', curTab, sending).then(function (r) {
      if (!r.ok) throw new Error(r.error);
      D.sets = r.sets; qsOrig = sending.map(function (x) { return x.slice(); }); qs = qsFrom(qsOrig); qDeleted = 0;
      renderSets(); renderSet(); refreshTeks();
    }));
  }
  $('saveBtn').disabled = true; busy(true);
  Promise.all(jobs).then(function () { toast('Saved to the Sheet'); REP = null; if (typeof after === 'function') after(); })
    .catch(fail).then(function () { $('saveBtn').disabled = false; busy(false); updateBar(); });
}

/* ---------- roster ---------- */
function setRoster(list) {
  rosterOrig = list.map(function (s) { var c = Object.assign({}, s); c.orig = s.email; return c; });
  roster = rosterOrig.map(function (s) { return Object.assign({}, s); });
  D.roster = list;
  renderTeacherFilters(); renderChips(); renderRoster(); renderStudentPick(); updateBar();
}
function teacherMatch(s) { return !isOwner() || !curTeacher || (curTeacher === '(none)' ? !s.teacher : s.teacher === curTeacher) || s.isNew; }
function teacherOptions(cur, allLabel) {
  var names = teachersOrig.map(function (t) { return t.name; });
  // also teachers that are only on the Roster (like "Demo Teacher" from Add demo data)
  (rosterOrig || []).forEach(function (s) { if (s.teacher && names.indexOf(s.teacher) < 0) names.push(s.teacher); });
  if (cur && cur !== '(none)' && names.indexOf(cur) < 0) names.push(cur);
  return (allLabel ? '<option value="">' + esc(allLabel) + '</option>' : '<option value="">(no teacher)</option>') +
    names.map(function (n) { return '<option value="' + esc(n) + '"' + (n === cur ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') +
    (allLabel ? '<option value="(none)"' + (cur === '(none)' ? ' selected' : '') + '>No teacher yet</option>' : '');
}
function renderTeacherFilters() {
  if (!isOwner()) return;
  $('rosterTeacher').innerHTML = teacherOptions(curTeacher, 'All teachers');
  var rt = $('repTeacher').value;
  $('repTeacher').innerHTML = teacherOptions(rt, 'All teachers');
}
$('rosterTeacher').onchange = function () { curTeacher = this.value; curPeriod = 'All'; renderChips(); renderRoster(); };
function periodsList() {
  var p = {}; roster.forEach(function (s) { if (s.period && teacherMatch(s)) p[s.period] = 1; });
  return Object.keys(p).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); });
}
function renderChips() {
  var list = ['All'].concat(periodsList());
  if (list.indexOf(curPeriod) < 0) curPeriod = 'All';
  $('periodChips').innerHTML = list.map(function (p) { return '<button class="chip ' + (p === curPeriod ? 'on' : '') + '" data-p="' + esc(p) + '">' + (p === 'All' ? 'All' : 'Period ' + esc(p)) + '</button>'; }).join('');
}
$('periodChips').onclick = function (e) { var p = e.target.dataset.p; if (p) { curPeriod = p; renderChips(); renderRoster(); } };
function renderRoster() {
  var rows = roster.map(function (s, i) { return { s: s, i: i }; }).filter(function (o) { return teacherMatch(o.s) && (curPeriod === 'All' || o.s.period === curPeriod || o.s.isNew); });
  rows.sort(function (a, b) { return String(a.s.period).localeCompare(String(b.s.period), undefined, { numeric: true }) || a.s.name.localeCompare(b.s.name); });
  $('rosterTable').querySelector('tbody').innerHTML = rows.map(function (o) {
    var s = o.s, i = o.i, base = rosterOrig.filter(function (x) { return x.email === s.orig; })[0] || {};
    function cls(k) { return !s.isNew && String(s[k]) !== String(base[k]) ? ' class="changed"' : ''; }
    function txt(k, w) { return '<td' + cls(k) + (w ? ' style="width:' + w + 'px"' : '') + '><input type="text" data-i="' + i + '" data-k="' + k + '" value="' + esc(s[k]) + '"></td>'; }
    function ck(k) { return '<td class="ck' + (!s.isNew && s[k] !== base[k] ? ' changed' : '') + '"><input type="checkbox" data-i="' + i + '" data-k="' + k + '"' + (s[k] ? ' checked' : '') + '></td>'; }
    var tcell = isOwner() ? '<td' + cls('teacher') + '><select data-i="' + i + '" data-k="teacher">' + teacherOptions(s.teacher || '') + '</select></td>' : '';
    return '<tr' + (s.isNew ? ' class="newrow"' : '') + '>' + txt('name') + txt('email') + tcell + txt('period', 80) + ck('ra') + ck('et') + ck('rc') +
      '<td>' + (s.code ? '<span class="code">' + esc(s.code) + '</span>' : '<span class="note">' + (s.isNew ? 'made when saved' : 'none yet') + '</span>') + '</td>' +
      '<td><button class="trash" data-rm="' + i + '">Remove</button></td></tr>';
  }).join('');
  var none = !rows.length;
  $('rosterWrap').classList.toggle('hidden', none);
  $('rosterEmpty').classList.toggle('hidden', !none);
  $('rosterEmpty').innerHTML = roster.length ? '<b>No students match this filter.</b>' : '<b>No students on ' + (isOwner() ? 'the' : 'your') + ' Roster yet.</b>Click "+ Add a student," or students are added on their own the first time they sign in to the game and pick ' + (isOwner() ? 'their teacher and class period.' : 'you as their teacher.');
}
function rosterEdit(e) {
  var t = e.target, i = t.dataset.i, k = t.dataset.k; if (i == null) return;
  roster[i][k] = t.type === 'checkbox' ? t.checked : t.value;
  var td = t.closest('td'), s = roster[i], base = rosterOrig.filter(function (x) { return x.email === s.orig; })[0] || {};
  if (!s.isNew) td.classList.toggle('changed', String(s[k]) !== String(base[k]));
  updateBar();
}
$('rosterTable').addEventListener('input', rosterEdit);
$('rosterTable').addEventListener('change', function (e) { if (e.target.tagName === 'SELECT') rosterEdit(e); });
$('rosterTable').addEventListener('click', function (e) {
  var rm = e.target.dataset.rm; if (rm != null) removeStudent(Number(rm));
});
function addStudent() {
  var defT = curTeacher && curTeacher !== '(none)' ? curTeacher : '';
  modal('<h2>Add a student</h2><p class="sub">Students are also added on their own the first time they sign in and pick ' + (isOwner() ? 'their teacher and class period.' : 'you as their teacher.') + '</p>' +
    '<label class="f">Student name</label><input class="big" id="nName" placeholder="First Last">' +
    '<label class="f">School email</label><input class="big" id="nEmail" placeholder="first.last@brazosportisd.net">' +
    (isOwner() ? '<label class="f">Teacher</label><select class="big" id="nTeacher">' + teacherOptions(defT) + '</select>' : '') +
    '<label class="f">Class period</label><input class="big" id="nPer" placeholder="1" style="max-width:120px">' +
    '<label class="f">Accommodations</label><div class="row"><label><input type="checkbox" id="nRa"> Read aloud</label><label><input type="checkbox" id="nEt"> Extended time</label><label><input type="checkbox" id="nRc"> Reduced choices</label></div>' +
    '<p class="sub" id="nErr" style="color:var(--red)"></p>' +
    '<div class="row" style="margin-top:8px"><div class="spacer"></div><button class="btn" onclick="closeModal()">Cancel</button><button class="btn main" onclick="addStudentGo()">Add to the list</button></div>');
}
function addStudentGo() {
  var em = $('nEmail').value.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { $('nErr').textContent = 'Type the student\'s school email.'; return; }
  if (roster.some(function (s) { return s.email === em; })) { $('nErr').textContent = 'That email is already on the Roster.'; return; }
  roster.push({ isNew: true, orig: '', name: $('nName').value.trim(), email: em, period: $('nPer').value.trim(), teacher: isOwner() ? $('nTeacher').value : D.teacher, ra: $('nRa').checked, et: $('nEt').checked, rc: $('nRc').checked, code: '' });
  closeModal(); renderRoster(); updateBar(); toast('Added. Click Save changes to put it in the Sheet.');
}
function removeStudent(i) {
  var s = roster[i];
  if (s.isNew) { roster.splice(i, 1); renderRoster(); updateBar(); return; }
  var nm = s.name || s.email;
  confirmBox('Remove ' + nm + '?', 'This takes ' + esc(nm) + ' off the Roster right away. Answers already in Results stay. If ' + esc(nm) + ' signs in again, the game will ask for a teacher and class period.', 'Remove', true, function () {
    busy(true);
    call('dashRemoveStudent', s.orig).then(function (r) {
      var pending = roster.filter(function (x) { return x.isNew; });
      setRoster(r.roster); pending.forEach(function (p) { roster.push(p); }); renderRoster(); updateBar(); REP = null; toast('Removed');
    }).catch(fail).then(function () { busy(false); });
  });
}
function makeCodes() {
  var missing = rosterOrig.filter(function (s) { return !s.code; }).length;
  if (!missing) { modal('<h2>Backup codes</h2><p class="sub">Every student already has a code. Click "Print code cards" to print them.</p><div class="row"><div class="spacer"></div><button class="btn main" onclick="closeModal()">OK</button></div>'); return; }
  confirmBox('Make backup codes', missing + ' student' + (missing > 1 ? 's do' : ' does') + ' not have a code yet. Students who already have a code keep it.', 'Make ' + missing + ' code' + (missing === 1 ? '' : 's'), false, function () {
    busy(true);
    call('dashMakeCodes').then(function (r) {
      var pending = roster.filter(function (x) { return x.isNew; });
      setRoster(r.roster); pending.forEach(function (p) { roster.push(p); }); renderRoster(); updateBar(); toast(r.made + ' codes made');
    }).catch(fail).then(function () { busy(false); });
  });
}
function showCards() {
  var list = rosterOrig.filter(function (s) { return teacherMatch(s) && (curPeriod === 'All' || s.period === curPeriod) && s.code; });
  list.sort(function (a, b) { return String(a.period).localeCompare(String(b.period), undefined, { numeric: true }) || a.name.localeCompare(b.name); });
  $('cards').innerHTML = list.map(function (s) { return '<div class="card"><div class="t">Studio \'68 backup code</div><div class="n">' + esc(s.name) + ' (' + (s.teacher ? esc(s.teacher) + ', ' : '') + 'Period ' + esc(s.period) + ')</div><div class="c">' + esc(s.code) + '</div><div class="s">Use only if Google sign-in does not work. Keep this card private.</div></div>'; }).join('') ||
    '<div class="empty"><b>No codes to print' + (curPeriod === 'All' ? '' : ' for Period ' + esc(curPeriod)) + '.</b>Click "Make backup codes" first.</div>';
  $('cardsPanel').classList.remove('hidden'); $('cardsPanel').scrollIntoView({ behavior: 'smooth' });
}
function printMode(which) {
  document.body.classList.toggle('print-cards', which === 'cards');
  try { window.print(); } catch (e) { toast('Printing is blocked here. Press Ctrl+P.'); }
}

/* ---------- question sets ---------- */
function renderSets() {
  $('setList').innerHTML = D.sets.length ? D.sets.map(function (s) {
    return '<div class="setItem ' + (s.tab === curTab ? 'on' : '') + '" data-tab="' + esc(s.tab) + '"><div class="nm">' + esc(s.name) + '</div><div class="meta">' +
      (s.missing ? '<span class="flag">Question tab "' + esc(s.tab) + '" is missing</span>' : s.count + ' questions &middot; ' + (s.open ? '<span class="ok">Open</span>' : 'Closed') + (s.noTeks ? ' &middot; <span style="color:var(--red)">' + s.noTeks + ' need TEKS</span>' : '')) + '</div></div>';
  }).join('') : '<div class="empty"><b>No question sets yet.</b>Click "+ New set" or "Import a set."</div>';
}
$('setList').onclick = function (e) { var it = e.target.closest('.setItem'); if (it && it.dataset.tab !== curTab) guardLeave(function () { pickSet(it.dataset.tab); }); };
function curSetInfo() { return D.sets.filter(function (s) { return s.tab === curTab; })[0]; }
function pickSet(tab, quiet) {
  curTab = tab; qs = []; qsOrig = []; qDeleted = 0; renderSets(); renderSet();
  $('setSub').textContent = 'Loading questions...';
  return call('dashGetSet', tab).then(function (r) {
    if (tab !== curTab) return;
    qsOrig = (r.questions || []).map(function (x) { while (x.length < 8) x.push(''); return x.slice(0, 8); });
    qs = qsFrom(qsOrig);
    renderSet(); if (!r.ok && !quiet) fail(r.error);
  }).catch(fail);
}
function renderSet() {
  var s = curSetInfo();
  $('setPanel').classList.toggle('hidden', !s);
  if (!s) return;
  $('setTitle').textContent = s.name;
  $('setSub').innerHTML = qs.length + ' questions on the "' + esc(s.tab) + '" tab. Click any box to edit. Wrong 4 is only used on Hard. Students need a question, a correct answer, and at least 2 wrong answers.';
  $('openSwitch').classList.toggle('on', s.open); $('openWord').textContent = s.open ? 'Open to students' : 'Closed';
  var missing = qs.filter(function (q) { return q.v[0].trim() && !q.v[7].trim(); }).length;
  $('tekWarn').innerHTML = missing ? '<span class="flag">' + missing + ' question' + (missing > 1 ? 's need' : ' needs') + ' a TEKS</span>' : '';
  var tb = $('qTable').querySelector('tbody');
  if (!qs.length) { tb.innerHTML = '<tr><td colspan="9"><div class="empty" style="margin:10px 0"><b>This set has no questions yet.</b>Click "+ Add a question," or use "Import a set" to paste questions from another game.</div></td></tr>'; return; }
  tb.innerHTML = qs.map(function (row, i) {
    var q = row.v, o = row.o;
    function ch(j) { return !o || q[j] !== o[j] ? ' class="changed"' : ''; }
    var cells = '';
    for (var j = 0; j < 7; j++) {
      var red = (j === 1 && q[0].trim() && !q[1].trim()) ? ' style="border-color:var(--red)"' : '';
      cells += '<td' + ch(j) + '>' + (j === 0 ? '<textarea rows="2" data-i="' + i + '" data-j="0">' + esc(q[0]) + '</textarea>' : '<input type="text" data-i="' + i + '" data-j="' + j + '" value="' + esc(q[j]) + '"' + red + '>') + '</td>';
    }
    var noT = q[0].trim() && !q[7].trim();
    cells += '<td' + ch(7) + '><input type="text" class="teks" list="teksChoices" placeholder="Pick or type a TEKS" data-i="' + i + '" data-j="7" value="' + esc(q[7]) + '"' + (noT ? ' style="border-color:var(--red)"' : '') + '>' + (noT ? '<span class="flag">Needs TEKS</span>' : '') + '</td>';
    return '<tr' + (!o ? ' class="newrow"' : '') + '>' + cells + '<td><button class="trash" data-del="' + i + '">Delete</button></td></tr>';
  }).join('');
}
$('qTable').addEventListener('input', function (e) {
  var t = e.target; if (t.dataset.i == null) return;
  var i = Number(t.dataset.i), j = Number(t.dataset.j);
  qs[i].v[j] = t.value;
  var o = qs[i].o; t.closest('td').classList.toggle('changed', !o || o[j] !== t.value);
  updateBar();
});
$('qTable').addEventListener('change', function (e) { if (/^[017]$/.test(e.target.dataset.j || '')) flagRow(Number(e.target.dataset.i)); });
/** Updates the red marks on one row without redrawing the table (so a click in progress still lands). */
function flagRow(i) {
  var q = qs[i].v, tr = $('qTable').querySelectorAll('tbody tr')[i]; if (!tr) return;
  var noT = q[0].trim() && !q[7].trim();
  var t = tr.querySelector('input[data-j="7"]'), a = tr.querySelector('input[data-j="1"]');
  t.style.borderColor = noT ? 'var(--red)' : ''; a.style.borderColor = q[0].trim() && !q[1].trim() ? 'var(--red)' : '';
  var f = t.parentNode.querySelector('.flag');
  if (noT && !f) t.insertAdjacentHTML('afterend', '<span class="flag">Needs TEKS</span>'); else if (!noT && f) f.remove();
  var missing = qs.filter(function (r) { return r.v[0].trim() && !r.v[7].trim(); }).length;
  $('tekWarn').innerHTML = missing ? '<span class="flag">' + missing + ' question' + (missing > 1 ? 's need' : ' needs') + ' a TEKS</span>' : '';
}
$('qTable').addEventListener('click', function (e) {
  var d = e.target.dataset.del; if (d == null) return;
  var i = Number(d), row = qs[i];
  if (!row.o) { qs.splice(i, 1); renderSet(); updateBar(); return; }
  confirmBox('Delete this question?', '"' + esc(row.v[0] || '(blank question)') + '"<br><br>Answers students already gave stay in Results. The question leaves the Sheet when you click Save changes.', 'Delete', true, function () {
    qs.splice(i, 1); qDeleted++;
    renderSet(); updateBar(); toast('Deleted. Click Save changes.');
  });
});
function toggleOpen() {
  var s = curSetInfo(); if (!s) return;
  var to = !s.open;
  if (to && !s.count) { modal('<h2>Add questions first</h2><p class="sub">This set has no saved questions, so students would see an empty set. Add questions, click Save changes, then open it.</p><div class="row"><div class="spacer"></div><button class="btn main" onclick="closeModal()">OK</button></div>'); return; }
  busy(true);
  call('dashSetOpen', s.tab, to).then(function (r) { if (!r.ok) throw new Error(r.error); D.sets = r.sets; renderSets(); renderSet(); toast(to ? 'Students can now see this set' : 'Set closed to students'); }).catch(fail).then(function () { busy(false); });
}
function addQuestion() { qs.push({ v: ['', '', '', '', '', '', '', ''], o: null }); renderSet(); var rows = $('qTable').querySelectorAll('tbody tr'); rows[rows.length - 1].querySelector('textarea').focus(); updateBar(); }
function newSet() {
  modal('<h2>New question set</h2><label class="f">Set name (students see this)</label><input class="big" id="nsName" placeholder="Example: Unit 7 Cold War Review" maxlength="60"><p class="sub" style="margin-top:10px">The set starts Closed so you can add questions first. A new tab with the same name is made in your Sheet.</p><p class="sub" id="nsErr" style="color:var(--red)"></p>' +
    '<div class="row"><div class="spacer"></div><button class="btn" onclick="closeModal()">Cancel</button><button class="btn main" onclick="newSetGo()">Make the set</button></div>');
}
function newSetGo() {
  var nm = $('nsName').value.trim(); if (!nm) { $('nsErr').textContent = 'Type a name first.'; return; }
  closeModal(); guardLeave(function () {
    busy(true);
    call('dashNewSet', nm).then(function (r) { if (!r.ok) throw new Error(r.error); D.sets = r.sets; return pickSet(r.tab); }).then(function () { toast('Set made. Add questions, then Save.'); }).catch(fail).then(function () { busy(false); });
  });
}
function deleteSet() {
  var s = curSetInfo(); if (!s) return;
  modal('<h2>Delete "' + esc(s.name) + '"?</h2><p class="sub">This deletes the set and its question tab ("' + esc(s.tab) + '") with ' + s.count + ' questions. Student answers already in Results stay. This cannot be undone.</p><label class="f">Type DELETE to confirm</label><input class="big" id="delType" oninput="$(\'delGo\').disabled=this.value.trim().toUpperCase()!==\'DELETE\'">' +
    '<div class="row" style="margin-top:14px"><div class="spacer"></div><button class="btn" onclick="closeModal()">Keep the set</button><button class="btn danger fill" id="delGo" disabled onclick="deleteSetGo()">Delete set</button></div>', true);
}
function deleteSetGo() {
  var word = $('delType').value; closeModal(); busy(true);
  call('dashDeleteSet', curTab, word).then(function (r) {
    if (!r.ok) throw new Error(r.error);
    D.sets = r.sets; qs = []; qsOrig = []; qDeleted = 0; curTab = '';
    if (D.sets.length) pickSet(D.sets[0].tab); else { renderSets(); renderSet(); }
    updateBar(); toast('Set deleted');
  }).catch(fail).then(function () { busy(false); });
}
function importSet() {
  modal('<h2>Import a set from another game</h2>' +
    '<p class="sub">1. Open the other game\'s Sheet (like The Exiled Crown) and go to its question tab.<br>2. Select the question rows, columns A through H (Question to TEKS), and press <kbd>Ctrl</kbd>+<kbd>C</kbd>.<br>3. Click in the big box below and press <kbd>Ctrl</kbd>+<kbd>V</kbd>.</p>' +
    '<label class="f">Set name (students see this)</label><input class="big" id="impName" placeholder="Example: Great Depression Review" maxlength="60">' +
    '<label class="f">Paste questions here</label><textarea class="big" id="impBox" rows="5" placeholder="Paste here..." oninput="previewImport()"></textarea>' +
    '<div id="impPrev" style="margin-top:10px"></div>' +
    '<div class="row" style="margin-top:14px"><div class="spacer"></div><button class="btn" onclick="closeModal()">Cancel</button><button class="btn main" id="impGo" disabled onclick="importGo()">Add this set</button></div>');
}
function parsePaste(text) {
  var lines = String(text || '').split(/\r?\n/).filter(function (l) { return l.trim(); });
  var rows = lines.map(function (l) { var r = l.split('\t').map(function (c) { return c.trim(); }); while (r.length < 8) r.push(''); return r.slice(0, 8); });
  var skipped = false;
  if (rows.length && /question/i.test(rows[0][0]) && /correct/i.test(rows[0][1])) { rows = rows.slice(1); skipped = true; }
  return { rows: rows, skipped: skipped };
}
function rowProblems(r) {
  var p = [];
  if (!r[0]) p.push('missing question');
  if (!r[1]) p.push('missing correct answer');
  if (!r[2] || !r[3]) p.push('needs 2+ wrong answers');
  return p;
}
function previewImport() {
  var P = parsePaste($('impBox').value);
  if (!P.rows.length) { $('impPrev').innerHTML = ''; $('impGo').disabled = true; return; }
  var bad = 0, noT = 0, oneCol = P.rows.every(function (r) { return !r[1]; });
  var html = P.rows.map(function (r) {
    var p = rowProblems(r); if (p.length) bad++; else if (!r[7]) noT++;
    var show = p.slice(); if (!p.length && !r[7]) show.push('blank TEKS');
    return '<tr><td>' + esc(r[0].slice(0, 80)) + '</td><td>' + (show.length ? '<span class="flag">' + esc(show.join(', ')) + '</span>' : '<span class="ok">OK</span>') + '</td></tr>';
  }).join('');
  var good = P.rows.length - bad;
  $('impPrev').innerHTML = (oneCol ? '<div class="flag" style="display:block;padding:8px;margin-bottom:8px">Everything landed in one column. Copy the cells straight from the Sheet (not from a Doc), columns A through H.</div>' : '') +
    '<p class="sub" style="margin:0 0 6px"><b style="color:var(--text)">' + P.rows.length + ' questions found.</b> ' + (P.skipped ? 'Header row skipped. ' : '') +
    (bad ? '<span style="color:var(--red)">' + bad + ' will be skipped until fixed. </span>' : '') + (noT ? noT + ' will come in with a blank TEKS (you can add it later).' : '') + '</p>' +
    '<div class="tablewrap" style="max-height:220px;overflow:auto"><table><thead><tr><th>Question</th><th>Check</th></tr></thead><tbody>' + html + '</tbody></table></div>';
  $('impGo').disabled = !good; $('impGo').textContent = 'Add this set (' + good + ' questions)';
}
function importGo() {
  var nm = $('impName').value.trim();
  if (!nm) { $('impName').focus(); $('impName').style.borderColor = 'var(--red)'; return; }
  var rows = parsePaste($('impBox').value).rows.filter(function (r) { return !rowProblems(r).length; });
  closeModal(); guardLeave(function () {
    busy(true);
    call('dashNewSet', nm, rows).then(function (r) { if (!r.ok) throw new Error(r.error); D.sets = r.sets; refreshTeks(); return pickSet(r.tab).then(function () { toast(r.added + ' questions added. The set is Closed until you open it.'); }); }).catch(fail).then(function () { busy(false); });
  });
}
function renderTeksChoices() { $('teksChoices').innerHTML = (D.teks || []).map(function (t) { return '<option value="' + esc(t.code) + '">' + esc(t.text || '') + '</option>'; }).join(''); }
function refreshTeks() { var seen = {}; (D.teks || []).forEach(function (t) { seen[t.code] = 1; }); qs.forEach(function (q) { String(q.v[7]).split(',').forEach(function (c) { c = c.trim(); if (c && !seen[c]) { seen[c] = 1; D.teks.push({ code: c, text: '' }); } }); }); renderTeksChoices(); }

/* ---------- reports ---------- */
$('reportChips').onclick = function (e) {
  var r = e.target.dataset.r; if (!r) return;
  document.querySelectorAll('#reportChips .chip').forEach(function (c) { c.classList.toggle('on', c === e.target); });
  ['overview', 'student', 'teks', 'goals'].forEach(function (k) { $('r-' + k).classList.toggle('hidden', k !== r); });
  if (r === 'student' && !$('printArea').innerHTML) loadStudent();
};
function loadReports(force) {
  ['r-overview', 'r-teks', 'r-goals'].forEach(function (id) { $(id).innerHTML = '<p class="sub">Loading...</p>'; });
  return call('dashReports', isOwner() ? $('repTeacher').value : '').then(function (r) {
    REP = r; $('dateLabel').textContent = r.dates;
    renderOverview(); renderTeks(); renderGoals();
    if (force) { loadStudent(); toast('Reports refreshed'); }
    if (r.problem) toast(r.problem);
  }).catch(fail);
}
function renderOverview() {
  var list = REP.overview;
  $('r-overview').innerHTML = '<h2>Class Overview</h2><p class="sub">Guess-flagged answers are left out of % correct and most-missed questions.</p>' +
    (list.length ? '' : '<div class="empty"><b>No students or answers yet.</b>Once students play, each class period shows up here.</div>') +
    list.map(function (o) {
      if (!o.roster && !o.answered) return '';
      var fl = o.flags.reduce(function (a, f) { return a + f[1]; }, 0);
      return '<div class="period"><h3>' + classLabel(o) + '</h3>' +
        '<div class="kpis"><div class="kpi"><b>' + o.played + ' of ' + o.roster + '</b><span>Students played</span></div>' +
        '<div class="kpi"><b>' + (o.pct == null ? '-' : o.pct + '%') + '</b><span>Class % correct</span>' + (o.pct == null ? '' : '<div style="margin-top:6px"><span class="barbox" style="display:block;width:100%;background:rgba(255,255,255,.08);border-radius:6px"><span class="bar ' + color(o.pct) + '" style="display:block;width:' + Math.max(2, o.pct) + '%"></span></span></div>') + '</div>' +
        '<div class="kpi"><b>' + o.answered + '</b><span>Questions answered</span></div><div class="kpi"><b>' + fl + '</b><span>Guess-flagged</span></div></div>' +
        (o.roster ? '<p><b>Not played yet:</b> ' + (o.notPlayed.length ? o.notPlayed.map(esc).join(', ') : '<span class="ok">Everyone has played</span>') + '</p>' : '') +
        '<p><b>Guess-flagged answers:</b> ' + (o.flags.length ? o.flags.map(function (f) { return esc(f[0]) + ' (' + f[1] + ')'; }).join(', ') : 'None') + '</p>' +
        '<p style="margin-bottom:4px"><b>Most-missed questions:</b></p>' + (o.missed.length ? '<ol class="missed">' + o.missed.map(function (m) { return '<li>' + esc(m[0]) + ' <span style="color:var(--muted)">(missed ' + m[1] + ' of ' + m[2] + ')</span></li>'; }).join('') + '</ol>' : '<p style="color:var(--muted)">None yet</p>') + '</div>';
    }).join('');
}
function classLabel(o) {
  var p = o.p || o.period;
  var per = p === '(no period)' ? 'No class period' : 'Period ' + esc(p);
  return o.teacher && (isOwner() && !REP.filter) ? esc(o.teacher) + ', ' + per : per;
}
function keyLabel(k) {
  var m = String(k).match(/^(.*), Period (.*)$/);
  return classLabel(m ? { teacher: m[1], p: m[2] } : { teacher: '', p: k });
}
function renderTeks() {
  var P = REP.teksPeriods;
  $('r-teks').innerHTML = '<h2>Progress by TEKS</h2><p class="sub">How each class is doing on every TEKS practiced. Guesses left out. "(no TEKS)" means the question had a blank TEKS cell.</p>' +
    (REP.teks.length ? '<div class="tablewrap"><table><thead><tr><th>TEKS</th>' + P.map(function (p) { return '<th>' + keyLabel(p) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      REP.teks.map(function (t) {
        var info = (D.teks || []).filter(function (x) { return x.code === t.teks; })[0];
        return '<tr><td><b>' + esc(t.teks) + '</b>' + (info && info.text ? '<div class="qtag">' + esc(info.text) + '</div>' : '') + '</td>' + t.cells.map(function (c) { return '<td>' + (c ? pctCell(c.pct) + '<div class="qtag">' + c.answered + ' answers</div>' : '<span class="note">not practiced</span>') + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>' : '<div class="empty"><b>No answers in these dates yet.</b>Students need to answer questions first.</div>');
}
function renderGoals() {
  var rows = REP.goals;
  $('r-goals').innerHTML = '<h2>IEP goal TEKS</h2><p class="sub">Students with IEP goal TEKS on the Goals tab, and how they are doing on those TEKS in the game: first day practiced vs latest day, guesses left out.</p>' +
    (rows.length ? '<div class="tablewrap"><table><thead><tr><th>Student</th><th>Goal TEKS</th><th>First day</th><th>Latest day</th><th>Change</th><th></th></tr></thead><tbody>' + rows.map(function (g) {
      var change = g.first != null && g.latest != null && g.firstDay !== g.latestDay ? (g.latest - g.first) : null;
      return '<tr><td>' + esc(g.period) + ' - ' + esc(g.name) + '</td><td>' + esc(g.teks) + '</td>' +
        (g.answered ? '<td>' + pctCell(g.first) + '<div class="qtag">' + esc(g.firstDay) + '</div></td><td>' + pctCell(g.latest) + '<div class="qtag">' + esc(g.latestDay) + '</div></td><td>' + (change == null ? '<span class="note">one day only</span>' : '<b class="' + (change > 0 ? 'ok' : '') + '">' + (change > 0 ? '+' : '') + change + '</b>') + '</td>'
          : '<td colspan="3" class="note">Not practiced yet in the game</td>') +
        '<td><button class="btn small" data-sr="' + esc(g.email) + '">Student Report</button></td></tr>';
    }).join('') + '</tbody></table></div>' : '<div class="empty"><b>No IEP goal TEKS yet.</b>Add a goal TEKS for a student below. It goes on the Goals tab in your Sheet.</div>') +
    '<div style="margin-top:12px"><button class="btn small teal" onclick="addGoal()">+ Add a goal TEKS</button></div>';
}
$('r-goals').addEventListener('click', function (e) { var em = e.target.dataset.sr; if (!em) return; $('srPick').value = em; document.querySelector('[data-r=student]').click(); loadStudent(); });
function addGoal() {
  if (!rosterOrig.length) { toast('Add students to the Roster first.'); return; }
  modal('<h2>Add an IEP goal TEKS</h2><label class="f">Student</label><select class="big" id="gWho">' + $('srPick').innerHTML + '</select>' +
    '<label class="f">TEKS (more than one? separate with commas)</label><input class="big" id="gTeks" list="teksChoices" placeholder="113.41(c)(8)(A)">' +
    '<p class="sub" style="margin-top:8px">Use the current adopted TEKS code exactly as it appears in your question tabs, so answers match.</p>' +
    '<div class="row"><div class="spacer"></div><button class="btn" onclick="closeModal()">Cancel</button><button class="btn main" onclick="addGoalGo()">Add</button></div>');
}
function addGoalGo() {
  var em = $('gWho').value, codes = $('gTeks').value; closeModal(); busy(true);
  call('dashAddGoal', em, codes).then(function (r) { if (!r.ok) throw new Error(r.error); D.goals = r.goals; return loadReports(false); }).then(function () { toast('Goal TEKS added'); }).catch(fail).then(function () { busy(false); });
}
function renderStudentPick() {
  var keep = $('srPick').value;
  var list = rosterOrig.slice().sort(function (a, b) { return String(a.teacher || '').localeCompare(String(b.teacher || '')) || String(a.period).localeCompare(String(b.period), undefined, { numeric: true }) || a.name.localeCompare(b.name); });
  $('srPick').innerHTML = list.map(function (s) { return '<option value="' + esc(s.email) + '">' + esc((isOwner() && s.teacher ? s.teacher + ' - ' : '') + (s.period || '?') + ' - ' + (s.name || s.email)) + '</option>'; }).join('');
  if (keep) $('srPick').value = keep;
}
function loadStudent() {
  var em = $('srPick').value;
  if (!em) { $('printArea').innerHTML = '<div class="empty"><b>No students on the Roster yet.</b></div>'; return; }
  $('printArea').innerHTML = '<p class="sub">Loading...</p>';
  call('dashStudentReport', em).then(function (r) {
    if (!r.ok) { $('printArea').innerHTML = '<div class="empty"><b>' + esc(r.error) + '</b></div>'; return; }
    var acc = r.rosterAccom.length ? r.rosterAccom.join(', ') : 'None';
    $('printArea').innerHTML = '<div class="sr"><h1>STUDIO \'68 STUDENT REPORT</h1>' +
      '<div class="meta"><span><b>Name:</b> ' + esc(r.name) + '</span><span><b>Class period:</b> ' + esc(r.period || '-') + '</span>' + (r.teacher ? '<span><b>Teacher:</b> ' + esc(r.teacher) + '</span>' : '') + '<span><b>Dates:</b> ' + esc(r.dates) + '</span><span><b>Report made:</b> ' + esc(r.made) + '</span></div>' +
      '<div class="meta"><span><b>Accommodations on Roster:</b> ' + esc(acc) + '</span></div>' +
      '<h4>TOTALS</h4><table><tr><td>Questions answered</td><td><b>' + r.answered + '</b></td><td>% correct (guesses left out)</td><td>' + pctCell(r.pct) + '</td></tr>' +
      '<tr><td>Highest difficulty</td><td><b>' + esc(r.best) + '</b></td><td>Days played</td><td><b>' + r.days + '</b></td></tr>' +
      '<tr><td>Guess-flagged answers</td><td><b>' + r.guesses + '</b></td><td>Accommodations active</td><td>' + esc(r.accomActive.length ? r.accomActive.join(', ') : 'None') + '</td></tr></table>' +
      '<h4>IEP GOAL TEKS PROGRESS (from the Goals tab)</h4>' + (r.goals.length ? '<table><tr><th>TEKS</th><th>Answered</th><th>First day</th><th>Latest day</th><th>Change</th></tr>' + r.goals.map(function (g) {
        var change = g.first != null && g.latest != null && g.firstDay !== g.latestDay ? g.latest - g.first : null;
        return '<tr><td>' + esc(g.teks) + '</td><td>' + g.answered + '</td>' + (g.answered ? '<td>' + pctCell(g.first) + ' <span class="qtag">' + esc(g.firstDay) + '</span></td><td>' + pctCell(g.latest) + ' <span class="qtag">' + esc(g.latestDay) + '</span></td><td><b>' + (change == null ? 'One day only' : (change > 0 ? '+' : '') + change + ' points') + '</b></td>' : '<td colspan="3">Not practiced yet</td>') + '</tr>';
      }).join('') + '</table>' : '<p style="margin:4px 8px;font-size:13px">No IEP goal TEKS on the Goals tab for this student.</p>') +
      '<h4>ALL TEKS PRACTICED</h4>' + (r.teks.length ? '<table><tr><th>TEKS</th><th>Answered</th><th>% correct</th><th>Guess-flagged</th></tr>' + r.teks.map(function (t) { return '<tr><td>' + esc(t.teks) + '</td><td>' + t.answered + '</td><td>' + pctCell(t.pct) + '</td><td>' + t.guesses + '</td></tr>'; }).join('') + '</table>' : '<p style="margin:4px 8px;font-size:13px">No answers in these dates.</p>') +
      '<h4>GUESS FLAG DATES</h4><p style="margin:4px 8px;font-size:13px">' + esc(r.guessDays.length ? r.guessDays.join(', ') : 'None') + '</p>' +
      '<h4>SONGS</h4><table><tr><td>Songs played</td><td><b>' + r.songs.count + '</b></td><td>Average accuracy</td><td>' + pctCell(r.songs.avg) + '</td></tr><tr><td>Assists used</td><td colspan="3">' + esc(r.songs.assists.length ? r.songs.assists.join(', ') : 'None') + '</td></tr></table></div>';
  }).catch(fail);
}

/* ---------- settings ---------- */
function renderSettings() {
  $('radioSwitch').classList.toggle('on', D.settings.radio);
  $('radioWord').textContent = D.settings.radio ? 'Radio is ON' : 'Radio is OFF';
  $('dStart').value = D.settings.start || ''; $('dEnd').value = D.settings.end || '';
  $('dateLabel').textContent = D.settings.label;
  $('gameLink').value = D.url || '';
  $('gameLinkPanel').classList.toggle('hidden', D.version === 'Build 3' || D.version === 'Build 4');
}
function saveGameLink() {
  busy(true);
  call('dashSetGameLink', $('gameLink').value).then(function (r) {
    if (!r.ok) throw new Error(r.error);
    D.url = r.url; renderSettings(); renderLinks(); toast('Game link saved. The Links tab uses it now.');
  }).catch(fail).then(function () { busy(false); });
}
function toggleRadio() {
  busy(true);
  call('dashSetRadio', !D.settings.radio).then(function (r) { D.settings.radio = r.radio; renderSettings(); toast(r.radio ? 'Radio is ON. Students see it next time they open the game.' : 'Radio is OFF'); }).catch(fail).then(function () { busy(false); });
}
function saveDates() {
  busy(true);
  call('dashSetDates', $('dStart').value, $('dEnd').value).then(function (r) {
    if (!r.ok) throw new Error(r.error);
    D.settings.start = $('dStart').value; D.settings.end = $('dEnd').value; D.settings.label = r.label; renderSettings(); REP = null; $('printArea').innerHTML = '';
    toast('Report dates: ' + r.label);
  }).catch(fail).then(function () { busy(false); });
}
function newSeason() {
  modal('<h2>Start a new season?</h2>' +
    '<p class="sub"><b style="color:var(--text)">Every student loses:</b> gold records, unlocked packs and riffs, saved songs, stage names, and all Radio posts.</p>' +
    '<p class="sub"><b style="color:var(--text)">Kept:</b> the Roster, question sets, and every answer in Results (reports still work). Old saves are copied to archive tabs in your Sheet first.</p>' +
    '<p class="sub" style="color:var(--red);font-weight:800">Students cannot get their records back from the game.</p>' +
    '<label class="f">Type NEW SEASON to confirm</label><input class="big" id="nsWord" oninput="$(\'nsGo\').disabled=this.value.trim().toUpperCase()!==\'NEW SEASON\'">' +
    '<div class="row" style="margin-top:14px"><div class="spacer"></div><button class="btn" onclick="closeModal()">Cancel</button><button class="btn danger fill" id="nsGo" disabled onclick="newSeasonGo()">Start new season</button></div>', true);
}
function newSeasonGo() {
  var w = $('nsWord').value; closeModal(); busy(true);
  call('dashNewSeason', w).then(function (r) { if (!r.ok) throw new Error(r.error); toast(r.moved.length ? 'New season started. Archived: ' + r.moved.join(' and ') : 'New season started (nothing to archive)'); }).catch(fail).then(function () { busy(false); });
}
function openRadioList() {
  showTab('radioList'); $('radioListBody').innerHTML = '<p class="sub">Loading...</p>';
  call('dashRadioList').then(function (list) {
    $('radioListBody').innerHTML = list.length ? '<div class="tablewrap"><table><thead><tr><th>Shared</th><th>Period</th><th>Stage name</th><th>Song name</th><th>Shown on Radio?</th></tr></thead><tbody>' + list.map(function (s) {
      return '<tr><td>' + esc(s.when) + '</td><td>' + esc(s.period) + '</td><td>' + esc(s.stage) + '</td><td>' + esc(s.song) + '</td><td><span class="switch ' + (s.hidden ? '' : 'on') + '" data-row="' + s.row + '"><span class="track"></span><span>' + (s.hidden ? 'Hidden' : 'Shown') + '</span></span></td></tr>';
    }).join('') + '</tbody></table></div>' : '<div class="empty"><b>No songs shared yet.</b>When the Radio is on, students click "Send to Radio" in the game.</div>';
  }).catch(fail);
}
$('radioListBody').addEventListener('click', function (e) {
  var sw = e.target.closest('.switch'); if (!sw) return;
  var hide = sw.classList.contains('on');
  call('dashHideSong', Number(sw.dataset.row), hide).then(function (r) { if (!r.ok) throw new Error(r.error); sw.classList.toggle('on', !hide); sw.lastChild.textContent = hide ? 'Hidden' : 'Shown'; toast(hide ? 'Song hidden' : 'Song shown'); }).catch(fail);
});

/* ---------- teachers list (owner) ---------- */
function setTeachers(list) {
  teachersOrig = (list || []).map(function (t) { return { name: t.name, email: t.email, count: t.count || 0 }; });
  teachers = teachersOrig.map(function (t) { return { orig: t.name, name: t.name, email: t.email, count: t.count }; });
  D.teachers = list;
  renderTeachers(); renderTeacherFilters(); if (roster.length) renderRoster(); updateBar();
}
function renderTeachers() {
  if (!isOwner()) return;
  var tb = $('teachersTable').querySelector('tbody');
  tb.innerHTML = teachers.map(function (t, i) {
    var o = teachersOrig.filter(function (x) { return x.name === t.orig; })[0];
    function cls(k) { return !o || String(t[k]) !== String(o[k]) ? ' class="changed"' : ''; }
    return '<tr' + (!o ? ' class="newrow"' : '') + '><td' + cls('name') + '><input type="text" data-ti="' + i + '" data-k="name" placeholder="Ms. Lopez" value="' + esc(t.name) + '"></td>' +
      '<td' + cls('email') + '><input type="text" data-ti="' + i + '" data-k="email" placeholder="first.last@brazosportisd.net" value="' + esc(t.email) + '"></td>' +
      '<td>' + (o ? t.count : '<span class="note">new</span>') + '</td><td><button class="trash" data-trm="' + i + '">Remove</button></td></tr>';
  }).join('');
  $('teachersWrap').classList.toggle('hidden', !teachers.length);
  $('teachersEmpty').classList.toggle('hidden', !!teachers.length);
}
$('teachersTable').addEventListener('input', function (e) {
  var t = e.target, i = t.dataset.ti, k = t.dataset.k; if (i == null) return;
  teachers[i][k] = t.value;
  var o = teachersOrig.filter(function (x) { return x.name === teachers[i].orig; })[0];
  t.closest('td').classList.toggle('changed', !o || String(o[k]) !== t.value);
  updateBar();
});
$('teachersTable').addEventListener('click', function (e) {
  var i = e.target.dataset.trm; if (i == null) return;
  var t = teachers[Number(i)];
  if (!t.orig) { teachers.splice(Number(i), 1); renderTeachers(); updateBar(); return; }
  confirmBox('Remove ' + (t.name || 'this teacher') + '?', esc(t.name) + ' will not be able to open the dashboard' + (t.count ? ', and new students cannot pick them. Their ' + t.count + ' student' + (t.count === 1 ? '' : 's') + ' keep "' + esc(t.name) + '" on the Roster until you change it.' : '.') + ' The change happens when you click Save changes.', 'Remove', true, function () {
    teachers.splice(Number(i), 1); renderTeachers(); updateBar(); toast('Removed. Click Save changes.');
  });
});
function addTeacher() {
  teachers.push({ orig: '', name: '', email: '', count: 0 }); renderTeachers();
  var rows = $('teachersTable').querySelectorAll('tbody tr'); rows[rows.length - 1].querySelector('input').focus(); updateBar();
}

/* ---------- links ---------- */
function linkBox(id, url, label) {
  return '<div class="linkbox"><input class="big" id="' + id + '" readonly value="' + esc(url) + '" style="flex:1;min-width:240px;font-size:13px;color:var(--teal)"><button class="btn teal" onclick="copyLink(\'' + id + '\',\'' + label + '\')">Copy</button></div>';
}
function copyLink(id, label) {
  var el = $(id); el.focus(); el.select();
  var done = function () { toast(label + ' copied'); };
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(el.value).then(done, function () { document.execCommand('copy'); done(); }); return; } } catch (e) {}
  try { document.execCommand('copy'); done(); } catch (e) { toast('Press Ctrl+C to copy'); }
}
function renderLinks() {
  var u = D.url;
  if (!u && !isOwner()) { $('linksBody').innerHTML = '<div class="panel"><h2>Links</h2><div class="empty"><b>The game link is not set up yet.</b>Ask Mr. Scott for the student link.</div></div>'; return; }
  if (!u) {
    $('linksBody').innerHTML = '<div class="panel"><h2>Links</h2><div class="empty"><b>The web app link is not known yet.</b>Paste it below. It is the Web app URL Google showed after Deploy, ending in /exec.</div>' + fixLink() + '</div>';
    return;
  }
  if (!isOwner()) {
    $('linksBody').innerHTML =
      '<div class="panel"><h2>One link for both games</h2><p class="sub">Students pick Studio 68 or Hold the Keep. Post this one link instead of the two below.</p>' + linkBox('lPick', u + '?game=pick', 'One link for both games') + '</div>' +
      '<div class="panel"><h2>Student link</h2><p class="sub">Give this link to your students. Post it in Google Classroom, put it on a Google Site, or share it any other way. Students sign in with their school Google account and pick you as their teacher the first time.</p>' + linkBox('lStudent', u, 'Student link') + '</div>' +
      '<div class="panel"><h2>Hold the Keep link</h2><p class="sub">The castle game. It uses the same question sets you turn on here, and its answers go into the same reports. Students pick a review, then play.</p>' + linkBox('lKeep', u + '?game=keep', 'Hold the Keep link') + '</div>' +
      '<div class="panel"><h2>This dashboard</h2><p class="sub">Bookmark this so you can come back. It shows only your students.</p>' + linkBox('lDash', u + '?teacher=1', 'Dashboard link') + '</div>';
    return;
  }
  $('linksBody').innerHTML =
    '<div class="panel"><h2>One link for both games</h2><p class="sub">Students pick Studio 68 or Hold the Keep. Post this one link instead of the two below.</p>' + linkBox('lPick', u + '?game=pick', 'One link for both games') + '</div>' +
    '<div class="panel"><h2>Student link</h2><p class="sub">Give this link to students. Post it in Google Classroom, put it on a Google Site, or share it any other way. Students sign in with their school Google account.</p>' + linkBox('lStudent', u, 'Student link') + '</div>' +
    '<div class="panel"><h2>Hold the Keep link</h2><p class="sub">The castle game. It uses the same question sets you turn on here, and its answers go into the same reports. Students pick a review, then play.</p>' + linkBox('lKeep', u + '?game=keep', 'Hold the Keep link') + '</div>' +
    '<div class="panel"><h2>Test link (only for you)</h2><p class="sub">Opens the newest version of the game so you can try changes before students see them. Do not give this link to students.</p>' + linkBox('lTest', u + '?test=1', 'Test link') + '</div>' +
    '<div class="panel"><h2>Hold the Keep test link (only for you)</h2><p class="sub">Opens the newest Hold the Keep build.</p>' + linkBox('lKeepTest', u + '?game=keep&test=1', 'Hold the Keep test link') + '</div>' +
    '<div class="panel"><h2>Pick a game test link (only for you)</h2><p class="sub">Opens the newest game picker. Both buttons open the test versions.</p>' + linkBox('lPickTest', u + '?game=pick&test=1', 'Pick a game test link') + '</div>' +
    '<div class="panel"><h2>Dashboard link (for you and the teachers)</h2><p class="sub">Bookmark this so you can come back. Send it to the teachers on the Teachers tab: they sign in with their school account and see only their own students. Anyone else sees "This page is for the teacher only."</p>' + linkBox('lDash', u + '?teacher=1', 'Dashboard link') + '</div>' +
    '<div class="panel"><h3>Link looks wrong?</h3><p class="sub">If a link above does not open the game, paste the Web app URL from Apps Script (Deploy > Manage deployments) here.</p>' + fixLink() + '</div>';
}
function fixLink() { return '<div class="row"><input class="big" id="fixUrl" placeholder="https://script.google.com/.../exec" style="flex:1;min-width:260px"><button class="btn teal" onclick="saveLink()">Save link</button></div>'; }
function saveLink() {
  call('dashSetWebAppUrl', $('fixUrl').value).then(function (r) { if (!r.ok) throw new Error(r.error); D.url = r.url; renderLinks(); toast('Link saved'); }).catch(fail);
}

/* ---------- start ---------- */
$('modalBack').onclick = function (e) { if (e.target.id === 'modalBack') closeModal(); };
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
window.addEventListener('afterprint', function () { document.body.classList.remove('print-cards'); });
start();
