# CLAUDE.md

Mobile-first web version of The Queen's Assassin card game. No build step: vanilla ES modules, open `index.html` via any static server.

- Keep rules logic in `src/engine.js` (pure, no DOM) so `npm test` can simulate games in Node. UI lives in `src/main.js`.
- Run `npm test` after any rules/AI change. Run `python3 tests/ui_check.py` (with `python3 -m http.server 8080` running) after any layout change: the game screen must never scroll at phone sizes (360×740, 384×832, 412×915).
- Art is original flat SVG in `src/art.js` (dark-fantasy, minimal). Do not copy printed card art.
- Rules come from the official Instructions (RULES.md). [P] = interpretation, UNKNOWN = not in the provided text. Never invent effects for UNKNOWN cards or character abilities. Update RULES.md when rules change.
- `npm test` also fails if any rule path (each action, blocks, helper blocks, Reach round, Judge and Jury, Pillage) never happens in AI play.
- Do not publish to an app store (K5 Gaming owns the design/name).
- Board is a tabletop: each player's Dungeon on the outer edge, Castle inside it, shared King's Reach in the middle, Graveyard in the corner to that player's right. Soft tinted areas, no hard outlines.
- Owner prefers minimal, simple code.
