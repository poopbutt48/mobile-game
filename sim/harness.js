// Plays one game between strategies and reports what happened — or how it broke.
import { createGame, play, respond, pass, discard, setDirection, actor, checkInvariants } from '../src/engine.js';
import { baseline } from './strategies.js';

const STUCK_ACTIONS = 300; // engine steps without the turn advancing = stuck

export function runGame({ players = 2, chars = 5, specials = true, seed = 1, strategies } = {}) {
  const strats = strategies || Array.from({ length: players }, baseline);
  const seen = new Set();
  let s, phase = 'setup';
  try {
    s = createGame({ players, humans: [], charsPerPlayer: chars, specials, seed });
    const first = s.turn;
    let steps = 0, lastTurn = -1, discards = 0;
    phase = 'play';
    while (s.winner === null) {
      if (s.turnCount !== lastTurn) { lastTurn = s.turnCount; steps = 0; }
      if (++steps > STUCK_ACTIONS) return fail('stuck', `turn ${s.turnCount} never ended (${STUCK_ACTIONS} steps)`);
      if (s.needDir) setDirection(s, s.r() < 0.5 ? 1 : -1);
      else if (s.pending) {
        const q = s.pending.responder, pd = s.pending;
        const id = strats[q].react(s, q);
        if (id) seen.add('block-' + pd.action + (q !== pd.primary ? '-helper' : ''));
        respond(s, id);
      } else {
        const p = actor(s), round = !!s.reachRound;
        const t = strats[p].turn(s, p, round);
        if (t.type === 'play') { seen.add(t.move.action + (round ? '-round' : '')); play(s, t.move); }
        else if (t.type === 'pass') pass(s);
        else { discards++; discard(s, t.ids); }
      }
      phase = 'invariants';
      checkInvariants(s);
      phase = 'play';
    }
    if (s.log.some(l => /pillage/i.test(l))) seen.add('pillage');
    if (s.log.some(l => l.startsWith('⚖'))) seen.add('judge-and-jury');
    const stalemate = s.log.some(l => l.startsWith('Stalemate'));
    const inCastle = s.chars.filter(c => c.loc === 'castle');
    return { ok: true, seed, players, winner: s.winner, winnerStrategy: strats[s.winner].name, first, turns: s.turnCount, perPlayer: s.turnCount / players, stalemate, seen,
      discardShare: discards / Math.max(1, s.turnCount), guardedShare: inCastle.filter(c => c.guard).length / Math.max(1, inCastle.length) };
  } catch (e) {
    return fail(phase === 'invariants' ? 'rule-break' : 'crash', e.message, e.stack);
  }
  function fail(type, message, stack = '') {
    return { ok: false, seed, players, chars, specials, type, message, where: stack.split('\n').slice(1, 3).map(l => l.trim()).join(' | '), turn: s?.turnCount, lastLog: s?.log.slice(-3) };
  }
}
