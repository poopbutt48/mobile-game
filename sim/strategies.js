// Strategy presets the sim pits against the baseline AI. A preset that reliably beats the
// baseline means the AI can improve; a preset that beats everything may mean a degenerate strategy.
import { chooseTurn, chooseReaction } from '../src/ai.js';
import { PARAMS } from '../src/ai-params.js';
import { legalMoves, reactOptions } from '../src/engine.js';

export const PRESETS = {
  aggressive: { attack: 1.6, guard: 0.4, rescue: 0.8, threshold: 0.3, helpMax: 0 },
  defensive: { attack: 0.7, guard: 1.8, rescue: 1.4, decree: 1.3, helpMax: 12 },
  turtle: { attack: 0.15, guard: 2, rescue: 1.5, special: 1.5, threshold: 0.4, helpMax: 14 },
  active: { attack: 1.2, threshold: 0.25, cardCost: 0.015, discardMax: 5, keepDefence: 2 }, // plays more, digs harder for useful cards
};

// A strategy = { name, turn(s, p, round), react(s, q) }.
export function heuristic(name, params) {
  const P = { ...PARAMS, ...params };
  return { name, params: P, turn: (s, p, r) => chooseTurn(s, p, r, P), react: (s, q) => chooseReaction(s, q, P) };
}

// Random-but-legal player: the floor every real strategy must beat.
export const random = {
  name: 'random',
  turn(s, p, round) {
    const moves = legalMoves(s, p);
    if (moves.length && (round || s.r() < 0.7)) return { type: 'play', move: moves[Math.floor(s.r() * moves.length)] };
    if (round) return { type: 'pass' };
    return { type: 'discard', ids: [s.players[p].hand[0]] };
  },
  react(s, q) {
    const ok = reactOptions(s, q).filter(o => o.enough);
    return ok.length && s.r() < 0.5 ? ok[0].id : null;
  },
};

export const baseline = () => heuristic('baseline', {});
export const strategy = name => (name === 'random' ? random : name === 'baseline' ? baseline() : heuristic(name, PRESETS[name]));
