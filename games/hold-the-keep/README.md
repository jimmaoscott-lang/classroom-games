# Hold the Keep

Castle defense review game. Answer questions to earn wood, food, stone and gold, then hold the keep through 8 raids.

## Two ways it runs
- **Inside Studio 68** (`game/index.html`): the Studio 68 web app serves it at the web app link plus `?game=keep` (`?game=keep&test=1` for the `main` branch). It uses the same student sign-in, the same question sets a teacher opens in the Studio 68 teacher dashboard, and writes every answer to the same Results tab with Event tag `Hold the Keep`, so the dashboard reports and Progress Report count it. Needs Code.gs Build 4.3.
- **On its own** (a Claude artifact copy, or the page opened anywhere else): plays the built-in Fall Semester Exam Review questions and ends with a results report to copy into Google Classroom.

## Files
- `game/index.html` - the page. The marker `HOLD_THE_KEEP_PAGE` must stay in it (Code.gs checks for it).
- `questions/fall-semester-exam-review-studio68.tsv` - Fall Semester Exam Review in the dashboard import format (79 questions, current 113.41(d) TEKS). Paste it into the dashboard: Question sets > Import.

## Tests (need jsdom: `npm install jsdom`, or set JSDOM to its path)
- `node tests/offline-test.js` - every built-in question, choice counts, marking, report with TEKS, Exit buttons
- `node tests/server-mock-test.js` - set picker, class picker for new students, Reduced choices, answer logging and guess flags, against a fake server
- `node tests/studio68-test.js` - the page wired to the real Code.gs on the in-memory Sheet: `?game=keep` link, import and open a set, a student plays, rows land in Results
