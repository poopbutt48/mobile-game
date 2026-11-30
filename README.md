# The Queen's Assassin — mobile

A mobile-first digital version of **The Queen's Assassin**, the 2–4 player card game by Chet Kennedy, published by K5 Gaming. Last kingdom standing wins. Every character is public: you capture rivals' characters into your Dungeon, torture them to the Graveyard, and keep your own kingdom alive.

**Status: v0.1, a playable prototype.** You play one human against 1–3 AI kingdoms, in portrait, with touch controls and no scrolling.

## Play / test

The game uses plain HTML, CSS and JS ES modules. There is no build step and nothing to install.

```bash
python3 -m http.server 8080      # or: npm start
# open http://localhost:8080 on your PC
```

To test on your phone, use your PC's LAN IP on the same Wi-Fi network (for example `http://192.168.1.20:8080`). In the browser menu, choose **Add to Home screen** to run it full-screen.

### Tests

```bash
npm test                          # 1,800 AI-vs-AI games: termination + rule invariants
python3 tests/ui_check.py         # needs the server running + Playwright; phone-viewport checks
```

## How to play (short)

- **Your turn:** tap a card and pick one of its two actions, then tap a glowing character. You can also **Discard** any number of cards and draw that many.
- **Attacks:** Capture, Exile, Torture, Assassinate, Ambush, Release and Bribe can all be answered. The defender plays **Defend**, or **Rescue** against Capture/Exile. If the defender's total is equal or higher, the attack fails. **Ace** beats any number.
- **Places:** Castle (home), Dungeon (prisoners you hold), King's Reach (exposed wilderness), Graveyard.
- Full rules are in [RULES.md](RULES.md), and in the ☰ menu inside the game.

## Layout

```
index.html            app shell (header, opponents, status bar, your kingdom, hand)
css/style.css         mobile layout + card layout (value chips, title, art window, rules text)
src/data.js           kingdoms, 5 characters, 10 actions, 8 action-card scenes, 52-card deck
src/engine.js         pure rules engine (no DOM) — testable in Node
src/ai.js             heuristic AI (turns + defense)
src/art.js            flat 2D dark-fantasy SVG art (8 scenes, 5 portraits, icon)
src/main.js           UI rendering, touch input, turn loop
tests/                bot simulations + Playwright phone checks
```

## Credits

The Queen's Assassin game design is by Chet Kennedy / K5 Gaming. This is a fan-made digital adaptation. The art and rules wording here are original, and some card values are provisional (see RULES.md). You would need the publisher's permission before releasing it publicly.
