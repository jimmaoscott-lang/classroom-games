# Pick a review game

One student link for every game. The Studio 68 web app serves this page for `?game=pick`.
Code.gs (Build 4.5) puts one button per game between the `<!--GAMES-->` markers, taken from
`games/registry.json`, so a new game shows up here once it is on that list. The two buttons
already in this file are the fallback for an older Code.gs (Build 4.4 fills in `__STUDIO_URL__`
and `__KEEP_URL__`). With `&test=1` every button opens the test version.

Test: `node games/picker/tests/picker-test.js` (needs jsdom).
