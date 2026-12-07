# The Queen's Assassin — mobile

A mobile-first digital version of **The Queen's Assassin**, the 2–4 player card game by Chet Kennedy, published by K5 Gaming. Last kingdom standing wins. Every character is public: you capture rivals' characters into your Dungeon, torture them to the Graveyard, and keep your own kingdom alive.

**Status: v0.2.** It's built from the official rules text: the 4-colour deck, defence by any player, Bodyguards, Torture/Bribe, Decree/Mercenary, Judge and Jury, Pillage, and 3 known Specials. You play one human against 1–3 AI kingdoms, in portrait, with touch controls and no scrolling. Anything the provided rules didn't cover is marked in [RULES.md](RULES.md).

## Play / test

The game uses plain HTML, CSS and JS ES modules. There is no build step and nothing to install.

```bash
python3 -m http.server 8080      # or: npm start
# open http://localhost:8080 on your PC
```

To test on your phone, use your PC's LAN IP on the same Wi-Fi network (for example `http://192.168.1.20:8080`). In the browser menu, choose **Add to Home screen** to run it full-screen.

### Tests and the autonomous sim loop

```bash
npm test               # 17 rule unit tests + 600-game smoke sim
npm run loop           # autonomous loop: tests → 1,200-game sim → strategy tournament → fix → re-run; writes SIM_REPORT.md
npm run loop:watch     # same, re-run automatically on every change in src/, tests/, sim/
node sim/loop.js --repro 3,5,1,SEED   # replay one game (players,chars,specials 1/0,seed)
python3 tests/ui_check.py              # phone-viewport check (needs the server + Playwright); the loop runs it when available
```

What each pass of the loop checks:
- **Rules:** the unit tests.
- **The sim:** crashes, rule-invariant breaks, stuck turns and unwinnable games.
- **Balance:** games too short or too long, seat or first-player bias, rule paths that never happen, a weak AI, and one strategy dominating. A 2-player tournament covers the last two: baseline vs aggressive, defensive, turtle and random.

What it does with what it finds:
- **AI problems:** fixes them itself by tuning `src/ai-params.js` (rules untouched), then re-runs to verify.
- **Code bugs:** calls Claude Code (`claude -p`) to fix them if it's installed and signed in, otherwise stops with `NEEDS_FIX`.
- **Rule or threshold problems:** stops with `NEEDS_DECISION` and never changes a rule.

Exit codes: 0 `CLEAN`, 2 `NEEDS_FIX`, 3 `NEEDS_DECISION`, 4 `MAX_ITERATIONS`. Thresholds and game counts are in `sim/config.json`, and every run is appended to `sim/history.jsonl`.

It runs automatically in three places:
- **In Claude Code:** a Stop hook (`.claude/settings.json`) runs the loop whenever a turn changed code. On code bugs it sends Claude Code back to fix them, up to 5 rounds.
- **`npm run loop:watch`:** on any file change.
- **GitHub Actions:** `.github/workflows/sim-loop.yml` on every push or PR.

## How to play (short)

- **Your turn:** tap a card, pick a use, then tap a glowing character. Or **Discard** any number of cards and draw that many.
- **Grey** Capture/Kill · **Brown** King's Decree/Bribe · **Blue** Mercenary/Torture · **Green** Shield/Bodyguard/Rescue/Healing.
- **Anyone may defend** with an equal or higher card of the right kind. You'll be asked to help when you can.
- Full rules are in [RULES.md](RULES.md) and in the ☰ menu inside the game.

## Layout

```
index.html            app shell (header, tabletop board, status bar, hand)
css/style.css         mobile layout + card layout (value chips, title, art window, rules text)
src/data.js           kingdoms, characters, actions, 4 colours (52 cards), 10 Specials
src/engine.js         pure rules engine (no DOM) — testable in Node
src/ai.js             heuristic AI (turns + defense)
src/art.js            flat 2D dark-fantasy SVG art (card scenes, 5 portraits, icon)
src/main.js           UI rendering, touch input, turn loop
tests/                bot simulations + Playwright phone checks
```

## Credits

The Queen's Assassin game design is by Chet Kennedy / K5 Gaming. This is a fan-made digital adaptation. The art is original. Rules follow the official Instructions; unknowns are marked in RULES.md. Not for app-store release: K5 Gaming owns the design and name.
