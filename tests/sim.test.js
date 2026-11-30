// Bot-vs-bot simulations: every game must end, invariants must hold.
import { createGame, play, react, discard, checkInvariants } from '../src/engine.js';
import { chooseTurn, chooseReaction } from '../src/ai.js';

function run(players, chars, seed) {
  const s = createGame({ players, humans: [], charsPerPlayer: chars, seed });
  while (s.winner === null) {
    const t = chooseTurn(s, s.turn);
    if (t.type === 'play') play(s, t.move); else discard(s, t.ids);
    if (s.pending) react(s, chooseReaction(s));
    checkInvariants(s);
  }
  return s;
}

let fail = 0;
for (const players of [2, 3, 4]) for (const chars of [3, 5]) {
  const N = 300, wins = Array(players).fill(0); let turns = 0, stale = 0;
  for (let i = 0; i < N; i++) {
    try {
      const s = run(players, chars, 1000 * players + 7 * chars + i);
      wins[s.winner]++; turns += s.turnCount; if (s.turnCount >= 600) stale++;
    } catch (e) { fail++; console.error(players, chars, i, e.message); }
  }
  console.log(`${players}p ${chars}ch: avg ${(turns / N).toFixed(0)} turns, stalemates ${stale}, wins by seat ${wins.join('/')}`);
}
if (fail) { console.error(fail + ' failures'); process.exit(1); }
console.log('OK');
