# SIM_REPORT

**Status: CLEAN** · 2026-12-07 16:35 UTC · commit `aa4f636`

> Clean pass: 17 tests, 1200 games, no crashes, rule breaks, stuck turns, unwinnable games or balance flags.

## This run

| # | Tests | Games | Failed games | Findings | Action |
|---|---|---|---|---|---|
| 1 | 17/17 | 1200 | 0 | — | stop |

## Tests

17/17 passing.

Phone UI check: pass (OK [])

## AI-vs-AI simulation (1200 games, 1.6 s)

| Setup | Games | Crashed / broke / stuck | No winner | Turns per player p10 / median / p90 | Discard turns (slowest 10% / all) | Guarded at end (slowest 10%) | Seat wins | First player wins |
|---|---|---|---|---|---|---|---|---|
| 2p 3ch specials | 100 | 0 | 0 | 14.5 / 29.0 / 55.0 | 58.9% / 36.7% | 90.9% | 49% / 51% | 50% |
| 2p 3ch no-specials | 100 | 0 | 0 | 14.5 / 29.5 / 67.0 | 63.9% / 33% | 70% | 57% / 43% | 55% |
| 2p 5ch specials | 100 | 0 | 0 | 33.0 / 47.5 / 72.5 | 57.7% / 33.8% | 90% | 52% / 48% | 51% |
| 2p 5ch no-specials | 100 | 0 | 0 | 27.0 / 44.5 / 63.0 | 53.9% / 29.7% | 70% | 51% / 49% | 54% |
| 3p 3ch specials | 100 | 0 | 0 | 18.3 / 28.0 / 45.7 | 56.8% / 30.6% | 100% | 40% / 29% / 31% | 38% |
| 3p 3ch no-specials | 100 | 0 | 0 | 16.3 / 25.7 / 44.7 | 52% / 26.3% | 91.7% | 31% / 35% / 34% | 35% |
| 3p 5ch specials | 100 | 0 | 0 | 32.0 / 44.7 / 63.7 | 50.5% / 24.3% | 80% | 32% / 33% / 35% | 36% |
| 3p 5ch no-specials | 100 | 0 | 0 | 29.7 / 39.0 / 60.3 | 46% / 23.2% | 90% | 30% / 29% / 41% | 22% |
| 4p 3ch specials | 100 | 0 | 0 | 18.5 / 25.5 / 36.0 | 47.5% / 23.6% | 80% | 24% / 23% / 29% / 24% | 22% |
| 4p 3ch no-specials | 100 | 0 | 0 | 16.8 / 23.0 / 32.8 | 49.7% / 18.1% | 100% | 20% / 30% / 30% / 20% | 28% |
| 4p 5ch specials | 100 | 0 | 0 | 31.3 / 40.8 / 54.8 | 39% / 17.6% | 90% | 28% / 16% / 25% / 31% | 27% |
| 4p 5ch no-specials | 100 | 0 | 0 | 28.8 / 36.5 / 49.8 | 33.2% / 17.5% | 100% | 28% / 32% / 16% / 24% | 22% |

Rule paths used: 27.

## Strategy tournament (2 players, 400 games per pairing, seats mirrored)

Win rate of the row strategy against the column strategy.

| | baseline | aggressive | defensive | turtle | random |
|---|---|---|---|---|---|
| **baseline** | — | 49.8% | 53.5% | 64.8% | 92% |
| **aggressive** | 50.2% | — | 53% | 63% |  |
| **defensive** | 46.5% | 47% | — | 61% |  |
| **turtle** | 35.3% | 37% | 39% | — |  |

## Findings

None — clean pass.

## Current AI weights (src/ai-params.js)

```json
{"attack":1,"rescue":1,"guard":1,"decree":1,"special":1,"threshold":0.6,"leaderBonus":0.4,"cardCost":0.03,"helpMax":8,"discardMax":2,"keepDefence":5}
```

## Thresholds (sim/config.json)

```json
{"minTurnsPerPlayerP10":4,"maxTurnsPerPlayerP90":80,"seatBias":0.1,"firstPlayerBias":0.15,"beatsBaseline":0.58,"dominates":0.65,"baselineVsRandomMin":0.75}
```
