# Pick a review game

One student link for both games. The Studio 68 web app serves this page for `?game=pick`
(Code.gs Build 4.4). It shows two buttons: Studio 68 (the plain web app link) and Hold the Keep (`?game=keep`).
With `&test=1` both buttons open the test versions. Code.gs fills in the real web app link
(`__STUDIO_URL__`, `__KEEP_URL__`), so this file holds no links of its own.

Test: `node games/picker/tests/picker-test.js` (needs jsdom).
