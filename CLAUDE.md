# CLAUDE.md

Mobile-first web version of The Queen's Assassin card game. No build step: vanilla ES modules, open `index.html` via any static server.

- Keep rules logic in `src/engine.js` (pure, no DOM) so `npm test` can simulate games in Node. UI lives in `src/main.js`.
- Run `npm test` after any rules/AI change. Run `python3 tests/ui_check.py` (with `python3 -m http.server 8080` running) after any layout change: the game screen must never scroll at phone sizes (360×740, 384×832, 412×915).
- Art is original flat SVG in `src/art.js` (dark-fantasy, minimal). Do not copy printed card art.
- RULES.md marks provisional values [P]. Update it when rules change.
- Owner prefers minimal, simple code.
