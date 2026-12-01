# Handoff: Studio '68 teacher dashboard + multi-teacher (Dec 1, 2026)

## Update (Dec 1, 2026, later): section 12 is BUILT on `main`
- Code.gs Build 4 (includes Build 3), game Build 1.7 (teacher picker), Dashboard 2 (roles, Teachers tab, filters, new User Guide). All tests pass.
- Next: paste Code.gs Build 4 and the Dashboard file, deploy a New version, Mr. Scott tests ?teacher=1&test=1 and ?test=1, then publish game and dashboard to `live` after he approves.

## Where things stood before
- Game Build 1.6 is live. Code.gs Build 2 is pasted and deployed; Set up tabs, Update reports, Make student report all confirmed working in the real Sheet.
- On `main`, NOT pasted or deployed: Code.gs Build 3 (dashboard server + owner-only checks), `dashboard/` page, `apps-script/Dashboard.html` fallback. All tests pass (see tests/README.md).
- Mr. Scott was told to HOLD the Build 3 paste, because the multi-teacher change (design-plan.md section 12) changes Code.gs again. Paste once, after section 12 is built.

## Next session, in order
1. Read design-plan.md sections 11 and 12.
2. Build section 12 in Code.gs (call it Build 4; it includes everything from Build 3): Teachers tab, Teacher column on Roster, sign-in teacher picker in the game (src/, then build-game.sh), Radio by teacher + period, dashboard roles (owner / teacher / blocked) with server-side filtering.
3. Update dashboard: Teacher filter on Reports, Teacher column on Roster, Teachers list editor (owner), hide owner-only tabs for teachers, rewrite the User Guide for one-Sheet setup.
4. Tests: extend dashboard-gs-test.js (teacher sees only own students, cannot call owner-only functions, cannot edit another teacher's student) and dashboard-page-test.js (teacher view). Run all tests.
5. Then paste steps for Mr. Scott, one per message: Code.gs Build 4, Dashboard file, Manage deployments > Edit > New version, test with ?teacher=1&test=1 and ?test=1.
6. Publish game and dashboard to `live` only after he approves.

## Rules
- Public repo: fake names only in tests; screenshots go to /tmp (.gitignore blocks *.png in games/studio-68).
- Dev tools blocked on his computer: show errors on screen.
- One step per message for anything he pastes.
