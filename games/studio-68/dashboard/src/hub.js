/* ---------- Review Game Hub: Games tab and All-Time Results tab (needs Code.gs Build 4.5) ----------
   dashHub() sends counts per student, review, game and day for every date. This page adds them up
   however the teacher filters them, so changing a filter needs no new trip to the Sheet. */
var HUB = null;                       // prepared dashHub() data
var hubF = { set: '', game: '', cls: '', view: 'combined' };
var HUBTABLE = { name: '', head: [], rows: [] };   // the table on screen, for Copy table
var GAMES_FALLBACK = [   // if Code.gs is older than Build 4.5
  { id: 'studio', name: 'Studio 68', what: 'A 1960s TV game show. Answer questions to win the crowd.', plainLink: true, colors: ['#ff8c2a', '#e2408a'] },
  { id: 'keep', name: 'Hold the Keep', what: 'A castle defense game. Answer questions to build walls and hire troops.', colors: ['#4f6b3a', '#2c4a6e'] }
];
function hubGames() { return D && D.games && D.games.length ? D.games : GAMES_FALLBACK; }
function gameLink(g, test) { return g.plainLink ? D.url + (test ? '?test=1' : '') : D.url + '?game=' + g.id + (test ? '&test=1' : ''); }
function niceDay(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? Number(p[1]) + '/' + Number(p[2]) + '/' + p[0] : ''; }
function pctOf(a) { return a.scored ? Math.round(100 * a.correct / a.scored) : null; }

function loadHub(force) {
  if (HUB && !force) { renderHub(); return Promise.resolve(); }
  ['hubGamesBody', 'hubResultsBody'].forEach(function (id) { $(id).innerHTML = '<div class="panel"><p class="sub">Loading every answer from the Sheet...</p></div>'; });
  var tooOld = hubServerTooOld();
  var p = tooOld ? Promise.reject(new Error('dashHub not found')) : call('dashHub');
  return p.then(function (h) {
    HUB = prepHub(h); renderHub(); if (force) toast('Refreshed');
  }).catch(function (e) {
    var m = e && e.message ? e.message : String(e);
    var old = tooOld || /dashHub|not found|unknown|not a function|reading 'apply'/i.test(m);
    var html = '<div class="panel"><div class="empty"><b>' + (old ? 'This part needs Code.gs Build 4.5.' : 'The hub could not read the Results tab.') + '</b>' +
      (old ? (isOwner() ? 'Paste the newest Code.gs and deploy a new version (User Guide > Updating Code.gs later). Everything else on this page still works.' : 'Ask Mr. Scott to update the game. Everything else on this page still works.') : esc(m)) + '</div></div>';
    $('hubGamesBody').innerHTML = gamesCardsOnly() + html; $('hubResultsBody').innerHTML = html;
  });
}

/** True when the Code.gs that answered dashLoad is older than Build 4.5 (it has no dashHub). */
function hubServerTooOld() {
  var v = (typeof D !== 'undefined' && D && D.version) ? String(D.version) : '';
  var n = v.match(/Build\s+(\d+)(?:\.(\d+))?/i);
  if (!n) return false;
  var major = +n[1], minor = n[2] ? +n[2] : 0;
  return major < 4 || (major === 4 && minor < 5);
}

/** Adds class labels and a few lookups to what dashHub sent. */
function prepHub(h) {
  var owner = isOwner();
  h.students.forEach(function (s) {
    var p = String(s.period || '').trim() || '(no period)';
    s.cls = s.teacher ? s.teacher + ', Period ' + p : p;
    s.clsLabel = (owner && s.teacher ? s.teacher + ', ' : '') + (p === '(no period)' ? 'No class period' : 'Period ' + p);
  });
  // games on the list first (hub order), then any other Event tags found in Results
  var listed = hubGames().map(function (g) { return g.id; });
  h.gameOrder = h.games.map(function (g, i) { return i; }).sort(function (a, b) {
    var x = listed.indexOf(h.games[a].id), y = listed.indexOf(h.games[b].id);
    return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || a - b;
  });
  return h;
}
function hubStudents() {
  var f = hubF.cls;
  return HUB.students.map(function (s, i) { return i; }).filter(function (i) {
    var s = HUB.students[i];
    if (!f) return true;
    if (f.indexOf('t:') === 0) return s.teacher === f.slice(2);
    return s.cls === f.slice(2);
  }).sort(function (a, b) {
    var x = HUB.students[a], y = HUB.students[b];
    return String(x.teacher).localeCompare(String(y.teacher)) || String(x.period).localeCompare(String(y.period), undefined, { numeric: true }) || x.name.localeCompare(y.name);
  });
}
/** Totals per student for the rows that pass the filters. opts.set / opts.game: '' = all. */
function hubTotals(opts) {
  var keep = {}; hubStudents().forEach(function (i) { keep[i] = 1; });
  var out = {};
  HUB.rows.forEach(function (r) {
    if (!keep[r[0]]) return;
    if (opts.set !== '' && r[1] !== Number(opts.set)) return;
    if (opts.game !== '' && r[2] !== Number(opts.game)) return;
    var t = out[r[0]] || (out[r[0]] = { answered: 0, scored: 0, correct: 0, guesses: 0, days: {}, last: '', games: {}, sets: {} });
    t.answered += r[4]; t.scored += r[5]; t.correct += r[6]; t.guesses += r[7];
    if (r[3]) { t.days[r[3]] = 1; if (r[3] > t.last) t.last = r[3]; }
    var g = t.games[r[2]] || (t.games[r[2]] = { answered: 0, last: '' }); g.answered += r[4]; if (r[3] > g.last) g.last = r[3];
    var s = t.sets[r[1]] || (t.sets[r[1]] = { answered: 0, scored: 0, correct: 0 }); s.answered += r[4]; s.scored += r[5]; s.correct += r[6];
  });
  return out;
}
function sum(list) {
  var a = { answered: 0, scored: 0, correct: 0, guesses: 0, played: 0, last: '' };
  list.forEach(function (t) { if (!t) return; a.played++; a.answered += t.answered; a.scored += t.scored; a.correct += t.correct; a.guesses += t.guesses || 0; if (t.last > a.last) a.last = t.last; });
  return a;
}

/* ---------- filters ---------- */
function classOptions() {
  var cls = {}, teachersSeen = {};
  HUB.students.forEach(function (s) { cls[s.cls] = s.clsLabel; if (s.teacher) teachersSeen[s.teacher] = 1; });
  var keys = Object.keys(cls).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); });
  var html = '<option value="">' + (isOwner() ? 'All classes, all teachers' : 'All my classes') + '</option>';
  if (isOwner()) html += Object.keys(teachersSeen).sort().map(function (t) { return '<option value="t:' + esc(t) + '"' + (hubF.cls === 't:' + t ? ' selected' : '') + '>All of ' + esc(t) + '\'s classes</option>'; }).join('');
  html += keys.map(function (k) { return '<option value="c:' + esc(k) + '"' + (hubF.cls === 'c:' + k ? ' selected' : '') + '>' + esc(cls[k]) + '</option>'; }).join('');
  return html;
}
function filterSelect(id, label, html) {
  return '<span class="flab">' + label + '</span><select class="big hubsel" id="' + id + '">' + html + '</select>';
}
function hubFilterChange(e) {
  var t = e.target; if (!t.classList.contains('hubsel')) return;
  if (t.id === 'hfClass' || t.id === 'gfClass') hubF.cls = t.value;
  if (t.id === 'hfSet') { hubF.set = t.value; if (t.value !== '') hubF.view = 'combined'; }
  if (t.id === 'hfGame') hubF.game = t.value;
  renderHub();
}
$('hubGamesBody').addEventListener('change', hubFilterChange);
$('hubResultsBody').addEventListener('change', hubFilterChange);
$('hubResultsBody').addEventListener('click', function (e) { var v = e.target.dataset.view; if (v) { hubF.view = v; renderHubResults(); } });

function renderHub() { renderHubGames(); renderHubResults(); }

/* ---------- Games tab (the hub's home) ---------- */
function gamesCardsOnly() {
  if (!D.url) return '';
  return '<div class="gameGrid">' + hubGames().map(function (g) {
    return '<div class="gameCard" style="background:linear-gradient(135deg,' + g.colors[0] + ',' + g.colors[1] + ')"><div class="gname">' + esc(g.name) + (g.notLive ? ' <span class="badge">Not live yet</span>' : '') + '</div><div class="gwhat">' + esc(g.what) + '</div></div>';
  }).join('') + '</div>';
}
function renderHubGames() {
  var u = D.url, games = hubGames();
  var tot = hubTotals({ set: '', game: '' });
  var ids = hubStudents(), onRoster = ids.filter(function (i) { return HUB.students[i].onRoster; }).length;
  var byGame = {};   // game index -> totals across students
  HUB.rows.forEach(function (r) {
    if (!tot[r[0]]) return;
    var g = byGame[r[2]] || (byGame[r[2]] = { answered: 0, scored: 0, correct: 0, students: {}, last: '' });
    g.answered += r[4]; g.scored += r[5]; g.correct += r[6]; g.students[r[0]] = 1; if (r[3] > g.last) g.last = r[3];
  });
  function hubIdx(id) { for (var i = 0; i < HUB.games.length; i++) if (HUB.games[i].id === id) return i; return -1; }
  var cards = games.map(function (g) {
    var s = byGame[hubIdx(g.id)] || { answered: 0, scored: 0, correct: 0, students: {}, last: '' };
    var n = Object.keys(s.students).length, lid = 'hg_' + g.id;
    return '<div class="gameCard" style="background:linear-gradient(135deg,' + g.colors[0] + ',' + g.colors[1] + ')">' +
      '<div class="gname">' + esc(g.name) + (g.notLive ? ' <span class="badge">Not live yet</span>' : '') + '</div><div class="gwhat">' + esc(g.what) + '</div>' +
      '<div class="gstats"><div><b>' + n + '</b><span>students played</span></div><div><b>' + s.answered + '</b><span>answers</span></div><div><b>' + (pctOf(s) == null ? '-' : pctOf(s) + '%') + '</b><span>correct</span></div><div><b>' + (s.last ? niceDay(s.last) : '-') + '</b><span>last played</span></div></div>' +
      (u ? '<button class="btn small" id="' + lid + '" data-u="' + esc(gameLink(g, !!g.notLive)) + '" data-label="' + esc(g.name + (g.notLive ? ' test link' : ' link')) + '" onclick="copyText(this.dataset.u,this.dataset.label)">Copy ' + (g.notLive ? 'test ' : 'student ') + 'link</button>' : '') + '</div>';
  });
  // Event tags in Results that are not on the game list
  HUB.gameOrder.forEach(function (gi) {
    var hg = HUB.games[gi]; if (games.some(function (g) { return g.id === hg.id; })) return;
    var s = byGame[gi]; if (!s) return;
    cards.push('<div class="gameCard other"><div class="gname">' + esc(hg.name) + '</div><div class="gwhat">Answers with this Event tag are in Results, but it is not on the game list.</div><div class="gstats"><div><b>' + Object.keys(s.students).length + '</b><span>students</span></div><div><b>' + s.answered + '</b><span>answers</span></div><div><b>' + (s.last ? niceDay(s.last) : '-') + '</b><span>last played</span></div></div></div>');
  });

  // who is playing what
  var shownGames = HUB.gameOrder.filter(function (gi) { return byGame[gi] || games.some(function (g) { return g.id === HUB.games[gi].id; }); });
  var head = ['Student', 'Class'].concat(shownGames.map(function (gi) { return HUB.games[gi].name; })).concat(['All games', 'Last played']);
  var rows = [], notPlayed = [];
  ids.forEach(function (i) {
    var s = HUB.students[i], t = tot[i];
    if (!t) { if (s.onRoster) notPlayed.push(s.name); return; }
    rows.push({ i: i, cells: [s.name, s.clsLabel].concat(shownGames.map(function (gi) { var g = t.games[gi]; return g ? g.answered + ' (last ' + niceDay(g.last) + ')' : ''; })).concat([String(t.answered), niceDay(t.last)]) });
  });
  HUBTABLE = { name: 'Who is playing what', head: head, rows: rows.map(function (r) { return r.cells; }) };
  var played = rows.filter(function (r) { return HUB.students[r.i].onRoster; }).length;

  $('hubGamesBody').innerHTML =
    '<div class="panel"><div class="row"><div><h2>Games</h2><p class="sub">Every review game your students can play. They all use the open question sets and report here. All dates.</p></div><div class="spacer"></div>' +
      filterSelect('gfClass', 'Class:', classOptions()) + '<button class="btn small teal" onclick="loadHub(true)">Refresh</button></div>' +
      (u ? '<div class="pickBox"><div><b>One link for every game</b><div class="note">Students pick a game, then a review. Post this one link in Google Classroom.</div></div>' + linkBox('hPick', u + '?game=pick', 'One link for every game') + '</div>' : '') +
      '<div class="gameGrid">' + cards.join('') + '</div></div>' +
    '<div class="panel"><div class="row"><div><h2>Who is playing what</h2><p class="sub">Answers each student gave in each game, with the last day they played it. ' + played + ' of ' + onRoster + ' students on the Roster have played.</p></div><div class="spacer"></div><button class="btn small" onclick="copyHubTable()">Copy table</button></div>' +
      (rows.length ? tableHtml(head, rows.map(function (r) { return r.cells.map(function (c, j) { return j > 1 && !c ? '<span class="note">-</span>' : esc(c); }); })) : '<div class="empty"><b>No answers yet.</b>Once students play any game, they show up here.</div>') +
      (notPlayed.length ? '<p style="margin-top:12px"><b>Not played any game yet:</b> ' + notPlayed.map(esc).join(', ') + '</p>' : (onRoster ? '<p class="ok" style="margin-top:12px">Every student on the Roster has played.</p>' : '')) + '</div>';
}

/* ---------- All-Time Results tab ---------- */
function renderHubResults() {
  var setOpts = '<option value="">All reviews combined</option>' + HUB.sets.map(function (n, i) {
    var old = i >= HUB.sets.length - HUB.oldSets;
    return '<option value="' + i + '"' + (hubF.set === String(i) ? ' selected' : '') + '>' + esc(n) + (old ? ' (older review)' : '') + '</option>';
  }).join('');
  var gameOpts = '<option value="">All games</option>' + HUB.gameOrder.map(function (gi) { return '<option value="' + gi + '"' + (hubF.game === String(gi) ? ' selected' : '') + '>' + esc(HUB.games[gi].name) + '</option>'; }).join('');
  var tot = hubTotals({ set: hubF.set, game: hubF.game });
  var ids = hubStudents(), onRoster = ids.filter(function (i) { return HUB.students[i].onRoster; }).length;
  var all = sum(ids.map(function (i) { return tot[i]; }));
  var played = ids.filter(function (i) { return tot[i] && HUB.students[i].onRoster; }).length;
  var byReview = hubF.set === '' && hubF.view === 'review';
  var title = hubF.set === '' ? 'All reviews combined' : HUB.sets[Number(hubF.set)];

  var head, rows = [], htmlRows;
  if (byReview) {
    var cols = HUB.sets.map(function (n, i) { return i; }).filter(function (si) { return ids.some(function (i) { return tot[i] && tot[i].sets[si]; }); });
    head = ['Student', 'Class'].concat(cols.map(function (si) { return HUB.sets[si]; })).concat(['All reviews']);
    htmlRows = [];
    ids.forEach(function (i) {
      var s = HUB.students[i], t = tot[i]; if (!t) return;
      rows.push([s.name, s.clsLabel].concat(cols.map(function (si) { var c = t.sets[si]; return c ? (pctOf(c) == null ? '-' : pctOf(c) + '%') + ' (' + c.answered + ')' : ''; })).concat([(pctOf(t) == null ? '-' : pctOf(t) + '%') + ' (' + t.answered + ')']));
      htmlRows.push([esc(s.name), esc(s.clsLabel)].concat(cols.map(function (si) { var c = t.sets[si]; return c ? pctCell(pctOf(c)) + '<div class="qtag">' + c.answered + ' answers</div>' : '<span class="note">not played</span>'; })).concat([pctCell(pctOf(t)) + '<div class="qtag">' + t.answered + ' answers</div>']));
    });
  } else {
    head = ['Student', 'Class', 'Reviews played', 'Answers', '% correct', 'Guess-flagged', 'Days played', 'Last played', 'Games'];
    htmlRows = [];
    ids.forEach(function (i) {
      var s = HUB.students[i], t = tot[i];
      if (!t) {
        if (!s.onRoster) return;
        rows.push([s.name, s.clsLabel, '0', '0', '', '0', '0', '', 'Not played yet']);
        htmlRows.push([esc(s.name), esc(s.clsLabel), '<span class="note">-</span>', '0', '<span class="note">-</span>', '0', '0', '<span class="note">-</span>', '<span class="note">Not played yet</span>']);
        return;
      }
      var gnames = Object.keys(t.games).map(Number).sort(function (a, b) { return HUB.gameOrder.indexOf(a) - HUB.gameOrder.indexOf(b); }).map(function (gi) { return HUB.games[gi].name; }).join(', ');
      var nSets = Object.keys(t.sets).length, p = pctOf(t);
      rows.push([s.name, s.clsLabel, String(nSets), String(t.answered), p == null ? '' : p + '%', String(t.guesses), String(Object.keys(t.days).length), niceDay(t.last), gnames]);
      htmlRows.push([esc(s.name), esc(s.clsLabel), String(nSets), String(t.answered), pctCell(p), String(t.guesses), String(Object.keys(t.days).length), niceDay(t.last), esc(gnames)]);
    });
  }
  HUBTABLE = { name: title, head: head, rows: rows };
  var gname = hubF.game === '' ? 'every game' : HUB.games[Number(hubF.game)].name;

  $('hubResultsBody').innerHTML =
    '<div class="panel"><div class="row"><div><h2>All-Time Results</h2><p class="sub">Every answer since the game started, from ' + esc(gname) + '. The report dates in Settings do not change this page. Guess-flagged answers are left out of % correct.</p></div><div class="spacer"></div><button class="btn small teal" onclick="loadHub(true)">Refresh</button></div>' +
      '<div class="row">' + filterSelect('hfSet', 'Review:', setOpts) + filterSelect('hfGame', 'Game:', gameOpts) + filterSelect('hfClass', 'Class:', classOptions()) + '</div>' +
      (hubF.set === '' ? '<div class="chips" style="margin-top:10px"><button class="chip ' + (byReview ? '' : 'on') + '" data-view="combined">Combined</button><button class="chip ' + (byReview ? 'on' : '') + '" data-view="review">Review by review</button></div>' : '') + '</div>' +
    '<div class="panel"><div class="row"><div><h2>' + esc(title) + '</h2></div><div class="spacer"></div><button class="btn small" onclick="copyHubTable()">Copy table</button></div>' +
      '<div class="kpis"><div class="kpi"><b>' + played + ' of ' + onRoster + '</b><span>Students played</span></div><div class="kpi"><b>' + (pctOf(all) == null ? '-' : pctOf(all) + '%') + '</b><span>Class % correct</span></div>' +
      '<div class="kpi"><b>' + all.answered + '</b><span>Questions answered</span></div><div class="kpi"><b>' + all.guesses + '</b><span>Guess-flagged</span></div></div>' +
      (htmlRows.length ? tableHtml(head, htmlRows) : '<div class="empty"><b>No answers match these choices yet.</b>Try All reviews combined or All games.</div>') + '</div>';
}

function tableHtml(head, rows) {
  return '<div class="tablewrap"><table class="hubTable"><thead><tr>' + head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
}
/** Copies a bit of text (a link) and says so. */
function copyText(text, label) {
  var done = function () { toast(label + ' copied'); };
  var fallback = function () {
    var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('Press Ctrl+C to copy'); }
    document.body.removeChild(ta);
  };
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, fallback); return; } } catch (e) {}
  fallback();
}
/** Copies the table on screen as tab-separated text: pastes into a Google Sheet, a Doc table, or Google Classroom. */
function copyHubTable() {
  var text = [HUBTABLE.head].concat(HUBTABLE.rows).map(function (r) { return r.map(function (c) { return String(c).replace(/[\t\n]/g, ' '); }).join('\t'); }).join('\n');
  copyText(text, 'Table');
}
