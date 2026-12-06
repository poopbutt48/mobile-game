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

### Tests

```bash
npm test                          # 1,800 AI-vs-AI games: termination, invariants, every rule path used
python3 tests/ui_check.py         # needs the server running + Playwright; phone-viewport checks
```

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
