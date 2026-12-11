/* User Guide text (shown on the User Guide tab). Plain steps for teachers who do not code.
   One Sheet, many teachers (Build 4): Mr. Scott owns the only Sheet. Other teachers only use the dashboard link.
   Each entry: [key, title, html, who]  who = 'owner' (Sheet owner only), 'teacher' (other teachers only), 'all'. */
var REPO = 'https://github.com/jimmaoscott-lang/classroom-games/blob/main/games/studio-68/apps-script/';
function gl(file) { return '<a href="' + REPO + file + '" target="_blank" style="color:var(--teal)">' + file + ' on GitHub</a>'; }
var GUIDE = [
 ['t', 'Getting started (teachers)', '<p class="sub">Studio \'68 runs from one Google Sheet that Mr. Scott owns. You do not need the Sheet or any setup. Everything you need is on this dashboard, and it shows only your students.</p><ol class="steps">' +
  '<li>Bookmark this page. It is the same dashboard link for every teacher; it knows who you are from your school Google account.</li>' +
  '<li>On the <b>Games</b> tab, copy <b>One link for every game</b>. Post it in Google Classroom (see "Sharing the game with your class"). Students pick a game, then a review.</li>' +
  '<li>The first time a student opens the game, it asks <b>"Who is your history teacher?"</b> and then <b>"What period?"</b> When they pick your name, they show up on your <b>Roster</b>.</li>' +
  '<li>On the <b>Roster</b>, check each student\'s class period and turn on <b>Read aloud</b>, <b>Extended time</b>, or <b>Reduced choices</b> for students who need them. Click <b>Save changes</b>.</li>' +
  '<li>After students play, open <b>Reports</b> to see who has played, class % correct, guess flags, and most-missed questions. Print a <b>Student Report</b> for an ARD.</li></ol>' +
  '<div class="tip">Question sets, report dates, the Radio, and the teacher list are managed by Mr. Scott. Ask him if a set should be opened or closed, or if a student picked the wrong teacher.</div>', 'teacher'],
 ['a', 'First-time setup (owner only)', '<p class="sub">Done once, by the owner of the game\'s Sheet (Mr. Scott). Every teacher and student uses this one Sheet. Other teachers never copy the Sheet and do not need access to it.</p><ol class="steps">' +
  '<li>Open the Studio \'68 Sheet and click <b>Extensions > Apps Script</b>. A new tab opens with a file list on the left.</li>' +
  '<li>Click <b>Code.gs</b>. To put in a new version: open ' + gl('Code.gs') + ', click the copy button (two squares) above the code, go back to Apps Script, click in Code.gs, press <kbd>Ctrl</kbd>+<kbd>A</kbd>, then <kbd>Ctrl</kbd>+<kbd>V</kbd>. Press <kbd>Ctrl</kbd>+<kbd>S</kbd> to save.</li>' +
  '<li>Check the file list for <b>Index</b> and <b>Dashboard</b>. If one is missing: click the <b>+</b> next to Files, pick <b>HTML</b>, type the name (Index or Dashboard) and press Enter. Delete what is in it, paste in ' + gl('Index.html') + ' or ' + gl('Dashboard.html') + ', and save. These are backups used if GitHub cannot be reached.</li>' +
  '<li>Click the blue <b>Deploy</b> button (top right) > <b>New deployment</b>. Click the gear next to "Select type" and pick <b>Web app</b>. (Already deployed? Use Manage deployments instead. See "Updating Code.gs later.")</li>' +
  '<li>Type a description like "Studio 68". Set <b>Execute as: Me</b>. Set <b>Who has access</b> to <b>Anyone within brazosportisd.net</b>. Click <b>Deploy</b>.</li>' +
  '<li>Click <b>Authorize access</b> and pick your school account. If you see "Google hasn\'t verified this app," click <b>Advanced</b>, then <b>Go to</b> the project name, then <b>Allow</b>.</li>' +
  '<li>Copy the <b>Web app URL</b> (it ends in <b>/exec</b>). That is the student link for every class. Click <b>Done</b>. Keep it handy for step 10.</li>' +
  '<li>Go back to the Sheet and reload the page. Click <b>Studio 68 > Set up tabs</b>. This adds any missing tabs, including <b>Teachers</b>, and the <b>Teacher</b> column (column I) on the Roster.</li>' +
  '<li>Click <b>Studio 68 > Open teacher dashboard</b>, or open the Web app URL with <b>?teacher=1</b> on the end. Bookmark it.</li>' +
  '<li>Go to <b>Settings > Game link</b>, paste the Web app URL, and click <b>Save link</b>. The Links tab and the Studio 68 menu use this link. (Google sometimes reports an old link on its own, so set it here.)</li>' +
  '<li>Go to the <b>Teachers</b> tab in the dashboard and add each teacher (see "Adding teachers").</li></ol>' +
  '<div class="tip">Keep the Sheet shared with no one else. Other teachers see their students through the dashboard only. If they could open the Sheet, they would see every student.</div>', 'owner'],
 ['h', 'Adding teachers (owner only)', '<p class="sub">The <b>Teachers</b> tab is the list students pick from at sign-in, and the list of people who can open this dashboard.</p><ol class="steps">' +
  '<li>Go to the <b>Teachers</b> tab and click <b>+ Add a teacher</b>.</li>' +
  '<li><b>Name students see:</b> how students know them, like "Ms. Lopez." Add only the class\'s main history teacher. Students in a co-taught class pick the main teacher.</li>' +
  '<li><b>School email:</b> the account they sign in with. This is what lets them open the dashboard.</li>' +
  '<li>Click <b>Save changes</b>.</li>' +
  '<li>Send them the <b>dashboard link</b> and the <b>student link</b> from the Links tab. They do not need the Sheet.</li></ol>' +
  '<h3>What a teacher can do</h3><p class="sub">See and change only students who picked them: add or remove students, set periods and accommodations, make and print backup code cards, add IEP goal TEKS, and see Reports and Student Reports. They cannot see Question Sets, Settings, the Teachers list, or New season.</p>' +
  '<h3>Fixing a student\'s teacher</h3><p class="sub">On the <b>Roster</b>, change the <b>Teacher</b> box for that student and click <b>Save changes</b>. Use the <b>Teacher</b> menu above the Roster to see one teacher\'s students, or "No teacher yet" to find students who picked "My teacher isn\'t listed."</p>' +
  '<h3>Rename or remove a teacher</h3><p class="sub">Renaming a teacher moves all of their students to the new name. Removing a teacher locks them out of the dashboard. Their students keep the old name until you change it on the Roster.</p>', 'owner'],
 ['b', 'Sharing the game with your class', '<p class="sub">Every class uses the same <b>student link</b> (Links tab). Students sign in with their school Google account. The first time, the game asks <b>"Who is your history teacher?"</b>, then their class period, and adds them to the Roster under that teacher.</p>' +
  '<p class="sub">If their teacher is not on the list, they click <b>"My teacher isn\'t listed"</b> and keep playing. The game asks again the next time they sign in, until they pick one.</p>' +
  '<h3>Google Classroom</h3><ol class="steps"><li>Open your class and click <b>Classwork > Create > Material</b> (or Assignment).</li><li>Type a title like "Studio \'68 Review."</li><li>Click the <b>Link</b> button, paste the student link, and click <b>Add link</b>.</li><li>Click <b>Post</b>.</li></ol>' +
  '<h3>Google Site</h3><ol class="steps"><li>Open your Site and go to the page you want.</li><li>Click <b>Insert > Button</b>. Name it "Play Studio \'68" and paste the student link. Click <b>Insert</b>.</li><li>Click <b>Publish</b>.</li></ol>' +
  '<div class="tip">Use a button, not an embedded box. The game needs its own tab to sign students in and play sound.</div>' +
  '<h3>Any other way</h3><p class="sub">Paste the student link into an email, a slide, or a QR code maker. It works for anyone signed in to a brazosportisd.net account.</p>', 'all'],
 ['h', 'Games and All-Time Results', '<p class="sub">This page is the hub for every review game. Each game uses the open question sets, and every answer goes into the same Results tab, so all of it shows up here. Teachers see only their own students.</p>' +
  '<h3>Games tab (the first tab)</h3><ol class="steps"><li><b>One link for every game:</b> post it once in Google Classroom. Students pick a game, then a review.</li>' +
  '<li><b>Game cards:</b> how many students played each game, answers, % correct, and the last day anyone played. <b>Copy student link</b> copies the link for just that game.</li>' +
  '<li><b>Who is playing what:</b> each student, how many questions they answered in each game, and the last day they played it. Students who have not played any game are listed under the table.</li></ol>' +
  '<h3>All-Time Results tab</h3><ol class="steps"><li>Pick a <b>Review</b>: <b>All reviews combined</b>, or one review. Older reviews (renamed or deleted sets) are still listed.</li>' +
  '<li>Pick a <b>Game</b> (or All games) and a <b>Class</b>.</li>' +
  '<li>With All reviews combined, switch between <b>Combined</b> (one row per student with totals) and <b>Review by review</b> (one column per review).</li>' +
  '<li>Click <b>Copy table</b>, then paste into a Google Sheet, a Doc, or Google Classroom.</li></ol>' +
  '<div class="tip">All-Time Results always uses every date. Report dates in Settings change only the Reports tab. Guess-flagged answers are left out of % correct everywhere.</div>', 'all'],
 ['i', 'Adding a new game (owner only)', '<p class="sub">Every game on the hub comes from one list on GitHub: <b>games/registry.json</b>. Adding a game is one entry on that list. Claude does this part for you when a new game is built.</p><ol class="steps">' +
  '<li>The new game goes in its own folder in the classroom-games repo and is added to the list on <b>main</b>.</li>' +
  '<li>Try it with your test links: on the <b>Links</b> tab, the new game shows under Test links with "Not live yet," and the <b>Pick a game (test)</b> link shows its button.</li>' +
  '<li>When it works, say so, and the list goes live. It shows up on the Games tab, the Links tab, and the student picker within about 5 minutes. No Code.gs paste is needed.</li></ol>', 'owner'],
 ['c', 'Question sets (owner only)', '<p class="sub">A set is a list of questions. Each set lives on its own tab in the Sheet. Students only see sets that are <b>Open</b>. Every class sees the same open sets.</p>' +
  '<h3>Columns</h3><ol class="steps"><li><b>Question</b> and <b>Correct answer</b>: required.</li><li><b>Wrong 1, 2, 3</b>: at least two are required. Easy uses 2 wrong answers, Medium uses 3.</li><li><b>Wrong 4</b>: only used on Hard (5 choices). If blank, Hard uses 4 choices.</li><li><b>Resource tag</b>: optional. A short label for where the answer is found, like a reading or notes page.</li><li><b>TEKS</b>: the current adopted code, like 113.41(c)(8)(A). Separate two codes with a comma. A blank TEKS shows up as "(no TEKS)" in reports, so the dashboard marks it in red.</li></ol>' +
  '<h3>Change questions</h3><ol class="steps"><li>Go to <b>Question Sets</b> and click a set on the left.</li><li>Click any box and type. Changed boxes turn yellow.</li><li>Use <b>+ Add a question</b> for a new row, or <b>Delete</b> at the end of a row.</li><li>Click <b>Save changes</b> at the bottom. Nothing reaches the Sheet until you do.</li></ol>' +
  '<h3>Make a new set</h3><ol class="steps"><li>Click <b>+ New set</b> and type the name students will see.</li><li>Add questions and click <b>Save changes</b>.</li><li>Flip the switch to <b>Open to students</b>. An open set shows up in every game on the <b>Games</b> tab. <b>One link for every game</b> lets students pick which game to play.</li></ol>' +
  '<h3>Bring in a set from another game (like The Exiled Crown)</h3><ol class="steps"><li>Open the other game\'s Sheet and go to its question tab.</li><li>Select the question rows, columns A through H, and press <kbd>Ctrl</kbd>+<kbd>C</kbd>. Including the header row is fine.</li><li>In the dashboard click <b>Import a set</b>, type a name, click in the big box, and press <kbd>Ctrl</kbd>+<kbd>V</kbd>.</li><li>Check the preview. Rows marked in red are skipped. Click <b>Add this set</b>.</li><li>The new set starts Closed. Open it when you are ready.</li></ol>' +
  '<div class="tip">Opening or closing a set takes effect the next time a student opens or reloads the game.</div>', 'owner'],
 ['d', 'Accommodations, backup codes, guess flags', '<h3>Accommodations (Roster checkboxes)</h3><ol class="steps">' +
  '<li><b>Read aloud:</b> each question and its choices are read out loud when they appear. The student can press the speaker button or the V key to hear it again. Pack and riff descriptions get speaker buttons too. The guess timer starts after the voice finishes.</li>' +
  '<li><b>Extended time:</b> the guess check allows 1.5 times as long before an answer counts as "too fast," and the note highway starts on Slow.</li>' +
  '<li><b>Reduced choices:</b> Easy shows 2 choices, Medium and Hard show 3.</li></ol>' +
  '<p class="sub">Students do not see a label. The game just works that way for them. Every answer records which accommodations were on, and reports show them. Remember to click <b>Save changes</b> after checking boxes.</p>' +
  '<p class="sub">Every student can also pick play settings before each song: speed, 2 or 4 lanes, no-fail, quiet mode, and a timing check.</p>' +
  '<h3>Backup codes</h3><p class="sub">A 6-character code for a student whose Google sign-in does not send an email to the game. The student types it in the "Sign in with your backup code" box on the sign-in screen. A code only works for the student it was made for.</p>' +
  '<ol class="steps"><li>On the Roster, click <b>Make backup codes</b>. Students who already have one keep it. New students get one automatically.</li><li>Pick a class period and click <b>Print code cards</b>, then <b>Print cards</b>. Cut them out.</li><li>Keep cards private, like a password.</li></ol>' +
  '<h3>Guess flags</h3><p class="sub">The game flags guessing when a student gets 3 wrong in a row that are each faster than 1 second plus 0.25 seconds per word, or 3 wrong in a row in the same answer spot. Correct answers are never flagged and reset the count.</p>' +
  '<ol class="steps"><li><b>1st flag:</b> a 5-second pause with the message "The producer is checking your work... Slow down and read each question."</li><li><b>2nd flag:</b> a 10-second pause, and the next correct answer earns no record.</li><li><b>3rd flag and after:</b> a 15-second pause, and the next song\'s crowd meter starts at half.</li></ol>' +
  '<div class="tip">Flagged answers are left out of % correct and most-missed questions, and counted on their own. A student with many flags may need a check-in, a lower level, or an accommodation.</div>', 'all'],
 ['e', 'Reports and ARD printing', '<p class="sub">Reports read the Results tab, so they are current every time you open them. Click <b>Refresh</b> after students play. Teachers see only their own students. The owner can pick one teacher (or "All teachers") with the <b>Teacher</b> menu at the top of Reports.</p><ol class="steps">' +
  '<li><b>Class Overview:</b> one block per class (teacher and period): who has played, who has not, class % correct, guess flags by student, and the 5 most-missed questions.</li>' +
  '<li><b>Student Report:</b> one student on one printable page: teacher, Roster accommodations, totals, IEP goal TEKS progress, every TEKS practiced, guess flag dates, and songs played.</li>' +
  '<li><b>Progress by TEKS:</b> % correct on each TEKS for each class. Green is 80% and up, yellow 60 to 79%, red under 60%.</li>' +
  '<li><b>IEP goal TEKS:</b> students with goal TEKS on the Goals tab, comparing their first day practiced to their latest day. Use <b>+ Add a goal TEKS</b> to add one.</li></ol>' +
  '<h3>Print a Student Report for an ARD</h3><ol class="steps"><li>Check the <b>Dates</b> shown at the top of Reports. The owner sets them in <b>Settings > Report dates</b> (teachers: ask Mr. Scott to set an ARD date range if you need one).</li><li>Go to <b>Reports > Student Report</b> and pick the student.</li><li>Click <b>Print (one portrait page)</b>.</li><li>In the print box, set <b>Layout: Portrait</b>. To attach it to ARD paperwork, pick <b>Destination: Save as PDF</b>.</li></ol>' +
  '<div class="tip">Report dates change Class Overview and Student Report only. The Summary and Progress Report tabs in the Sheet (Studio 68 > Update reports) always use all dates.</div>', 'all'],
 ['f', 'Radio, New season, updating Code.gs (owner only)', '<h3>Radio</h3><p class="sub">Turn it on in <b>Settings</b>. Students click "Send to Radio" to share a song with their own class: the same teacher and the same period. Use <b>See and hide shared songs</b> to take a song off the Radio. Turning the Radio off hides the button in the game.</p>' +
  '<h3>New season</h3><p class="sub">Use it at a new semester or school year. Every student in every class goes back to 0 records and only the Folk pack. The old Saves and Radio tabs are copied to archive tabs first. The Roster, Teachers, question sets, and Results stay. Type NEW SEASON to confirm.</p>' +
  '<h3>Demo data (for showing admin or other teachers)</h3><p class="sub">In the Sheet, click <b>Studio 68 > Add demo data</b>. It adds 12 fake students ("Avery Demo" and so on) under "Demo Teacher," periods 2 and 4, with two weeks of answers from your World War II set (or the first open set). In Reports, pick <b>Demo Teacher</b> in the Teacher menu. Demo Teacher never shows up for students. When you are done, click <b>Studio 68 > Remove demo data</b>. It deletes only the fake students and their rows.</p>' +
  '<h3>Updating Code.gs later</h3><p class="sub">The game page and this dashboard update on their own. Code.gs only changes when you paste a new copy.</p><ol class="steps">' +
  '<li>Open ' + gl('Code.gs') + ' and click the copy button above the code.</li><li>In the Sheet, click <b>Extensions > Apps Script</b>, click <b>Code.gs</b>, press <kbd>Ctrl</kbd>+<kbd>A</kbd>, then <kbd>Ctrl</kbd>+<kbd>V</kbd>, then <kbd>Ctrl</kbd>+<kbd>S</kbd>.</li>' +
  '<li>Click <b>Deploy > Manage deployments</b>.</li><li>Click the <b>pencil</b> (Edit) at the top right.</li><li>Under <b>Version</b>, pick <b>New version</b>. Click <b>Deploy</b>, then <b>Done</b>.</li></ol>' +
  '<div class="tip">Use Manage deployments, not New deployment. A new deployment makes a new link, and the link every class has would stop getting updates. To check what is running: Studio 68 > Check game version.</div>', 'owner'],
 ['g', 'Troubleshooting', '<ol class="steps">' +
  '<li><b>"Sorry, unable to open the file at this time":</b> the link is old or in the wrong order. Use the link from Apps Script: Deploy > Manage deployments > Web app URL. The owner should paste it in <b>Settings > Game link</b> so the Links tab and menu show it.</li>' +
  '<li><b>Blank page or "could not load":</b> wait a few seconds and reload. If you are signed in to more than one Google account, Apps Script can get confused: use a Chrome profile (or a guest window) signed in to only your school account.</li>' +
  '<li><b>"This page is for the teacher only":</b> the account you are signed in with is not on the Teachers list. Switch to your school account, or ask Mr. Scott to add your email on the Teachers tab.</li>' +
  '<li><b>The dashboard says it could not read the Sheet:</b> Code.gs is older than Build 4, or the new version was not deployed. See "Updating Code.gs later."</li>' +
  '<li><b>A student is missing from your Roster:</b> they picked a different teacher or "My teacher isn\'t listed." Mr. Scott can fix the Teacher box on his Roster. Students with no teacher are asked again each time they sign in.</li>' +
  '<li><b>A student picked the wrong period:</b> fix the period on the Roster and click Save changes. If the student\'s email never comes through, give them their backup code.</li>' +
  '<li><b>A student does not see a set:</b> the set must be Open (Mr. Scott controls this). Then have the student reload the game.</li>' +
  '<li><b>Instruments sound like plain beeps:</b> the school web filter is blocking cdn.jsdelivr.net and raw.githubusercontent.com on student accounts. The game still works with built-in sounds. Ask campus tech to allow both sites for students.</li>' +
  '<li><b>The game or dashboard looks old after an update:</b> GitHub can take about 5 minutes to send the new version. Wait, then reload.</li>' +
  '<li><b>Report numbers look too low:</b> check the Dates shown at the top of Reports. The owner can click <b>Use all dates</b> in Settings to see everything.</li></ol>', 'all']
];
function guideFor() {
  var owner = typeof isOwner === 'function' && isOwner();
  return GUIDE.filter(function (g) { return g[3] === 'all' || g[3] === (owner ? 'owner' : 'teacher'); });
}
function renderGuide(k) {
  var list = guideFor();
  var g = list.filter(function (x) { return x[0] === k; })[0] || list[0];
  $('toc').innerHTML = '<h3>User Guide</h3>' + list.map(function (x, i) { return '<button class="' + (x[0] === g[0] ? 'on' : '') + '" onclick="renderGuide(\'' + x[0] + '\')">' + (i + 1) + '. ' + x[1] + '</button>'; }).join('');
  $('guideBody').innerHTML = '<h2>' + g[1] + '</h2>' + g[2];
}
