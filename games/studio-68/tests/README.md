# Studio '68 headless tests
Serve this folder first: `python3 -m http.server 8768` (run from `games/studio-68`).
- `node tests/code-gs-test.js` - Code.gs against an in-memory Sheet (`gasmock.js`)
- `node tests/reports-test.js` - Class Overview, Student Report, report date range (fake names only)
- `node tests/play-test.js` - questions, records, guess flag, unlocks, a full song with a bot
- `node tests/assists-test.js` - accommodations, guess levels, 2 lanes, fail/no-fail, quiet, Radio, saves, synth fallback
- `node tests/end-to-end-test.js` - the page wired to Code.gs (sign-up, saves, Radio, backup code)
Playwright path in the scripts: `/opt/npm-tools/node_modules/playwright`; Chrome: `/usr/bin/google-chrome`.
- `node tests/dashboard-gs-test.js` - teacher dashboard server functions. Roles (Build 4): every dash function starts with requireOwner_() or requireStaff_(); owner-only ones refuse teachers; a teacher sees and changes only their own students; Teachers list, rename, Radio by teacher + period; menu items owner only
- `node tests/dashboard-page-test.js` - the dashboard page in headless Chrome wired to Code.gs on the fake Sheet (student blocked, roster, sets, import, reports, one-page print, settings, links, guide, Teachers tab, Teacher column and filters, and the teacher view). Screenshots go to /tmp/dash-shots.
- `node tests/signin-teacher-test.js` - game sign-in: pick teacher then period, "My teacher isn't listed", students with no teacher asked until they pick, empty Teachers tab keeps the old period-only flow. Screenshots go to /tmp.
Build the dashboard first with `bash dashboard/build.sh` (writes dashboard/index.html and apps-script/Dashboard.html).
Screenshots must never be committed (.gitignore blocks *.png in this folder).
