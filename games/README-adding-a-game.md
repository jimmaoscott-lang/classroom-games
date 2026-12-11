# Adding a new game to the Review Game Hub

Every game in the hub and on the student picker comes from one list: `games/registry.json`.

## Steps

1. Build the game in its own folder, for example `games/my-game/game/index.html`.
2. Put a marker comment in the page, for example `<!-- MY_GAME_PAGE -->`. The web app checks for it so it never serves a broken page.
3. Have the game save answers to the Results tab the same way Hold the Keep does, with its own Event tag (for example `My Game`).
4. Add one entry to `games/registry.json`:

```json
{
  "id": "my-game",
  "name": "My Game",
  "what": "One short line students see on the picker.",
  "path": "/games/my-game/game/index.html",
  "marker": "MY_GAME_PAGE",
  "events": ["My Game"],
  "colors": ["#335577", "#112233"]
}
```

5. Merge to main. The game shows up on the test picker (`?game=pick&test=1`) and on the hub's Links tab under Test links with a "Not live yet" badge. No Code.gs change is needed.
6. When it is ready for students, update live. It then appears on the student picker and the hub's Games tab.

## Rules

- `id`: lowercase letters, numbers and dashes. Not `pick`.
- `path`: must start with `/games/` and end in `.html`.
- `marker`: capital letters, numbers and underscores.
- `colors`: two hex colors for the picker button.
- Bad entries are skipped. If the whole file breaks, the hub falls back to Studio 68 and Hold the Keep.
