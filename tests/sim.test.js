// Bot-vs-bot simulations: every game must end and every rule invariant must hold.
import { createGame, play, respond, pass, discard, setDirection, actor, checkInvariants } from '../src/engine.js';
import { chooseTurn, chooseReaction } from '../src/ai.js';

export function runGame(opts) {
  const s = createGame({ humans: [], ...opts });
  const seen = new Set();
  while (s.winner === null) {
    if (s.needDir) setDirection(s, 1);
    else if (s.pending) {
      const id = chooseReaction(s, s.pending.responder);
      if (id) seen.add('block-' + s.pending.action + (s.pending.responder !== s.pending.primary ? '-helper' : ''));
      respond(s, id);
    } else {
      const p = actor(s), round = !!s.reachRound;
      const t = chooseTurn(s, p, round);
      if (t.type === 'play') { seen.add(t.move.action + (round ? '-round' : '')); play(s, t.move); }
      else if (t.type === 'pass') pass(s);
      else discard(s, t.ids);
    }
    checkInvariants(s);
  }
  if (s.log.some(l => l.includes('Pillage') || l.includes('pillage'))) seen.add('pillage');
  if (s.log.some(l => l.startsWith('⚖'))) seen.add('judge-and-jury');
  return { s, seen };
}

let fail = 0;
const allSeen = new Set();
for (const players of [2, 3, 4]) for (const chars of [3, 5]) for (const specials of [true, false]) {
  const N = 150, wins = Array(players).fill(0); let turns = 0, stale = 0;
  for (let i = 0; i < N; i++) {
    try {
      const { s, seen } = runGame({ players, charsPerPlayer: chars, specials, seed: 9000 * players + 31 * chars + (specials ? 7 : 0) + i });
      seen.forEach(x => allSeen.add(x));
      wins[s.winner]++; turns += s.turnCount; if (s.turnCount >= 800) stale++;
    } catch (e) { fail++; console.error(players, chars, specials, i, e.stack.split('\n').slice(0, 3).join(' | ')); }
  }
  console.log(`${players}p ${chars}ch specials=${specials}: avg ${(turns / N).toFixed(0)} turns, stalemates ${stale}, wins ${wins.join('/')}`);
}
// Every rule path should actually happen in AI play.
const need = ['capture', 'kill', 'decree', 'decreeTake', 'merc', 'torture', 'bodyguard', 'rescue', 'prisonbreak', 'escape', 'armour',
  'kill-round', 'rescue-round', 'block-capture', 'block-kill', 'block-torture', 'block-decree', 'block-capture-helper', 'pillage', 'judge-and-jury'];
const missing = need.filter(x => !allSeen.has(x));
if (missing.length) { console.error('never happened:', missing.join(', ')); fail++; }
if (fail) { console.error(fail + ' failures'); process.exit(1); }
console.log('OK — all rule paths exercised');
