// Heuristic AI: scores every legal move; defends, helps rivals' victims, bribes, rescues, plays Reach cards.
// Weights come from ai-params.js (tunable by the sim loop); pass another params object to play a different strategy.
import { CHARACTERS, ACTIONS, ACE } from './data.js';
import { legalMoves, attackValue, reactOptions } from './engine.js';
import { PARAMS } from './ai-params.js';

const living = (s, q) => s.chars.filter(c => c.owner === q && c.loc !== 'grave').length;
const worthOf = c => CHARACTERS[c.type].worth;
const defensive = card => card.suit === 'green' || card.suit === 'brown';

function moveScore(s, p, m, leader, P) {
  const card = s.cards[m.card], c = m.target && s.chars.find(x => x.id === m.target);
  const w = c ? worthOf(c) : 0;
  const v = attackValue(s, p, card, m.action);
  // Rough odds an attack gets through: anyone at the table may block with an equal or higher card.
  const odds = card.value === ACE ? 0.95 : Math.max(0.15, Math.min(0.85, (v - 3) / 12));
  let score;
  switch (m.action) {
    case 'torture': score = P.attack * odds * (w + 3); break;
    case 'kill':
      if (c.armour) score = P.attack;
      else if (c.horse && card.value < 10) return -1;
      else score = P.attack * odds * (w + 3);
      break;
    case 'capture': score = P.attack * odds * (w * 0.8 + 1); break;
    case 'decree': score = c.owner === p ? P.decree * odds * w * 0.9 : 0.1; break;
    case 'decreeTake': score = P.attack * odds * (w * 0.6 + 0.5); break;
    case 'merc': score = P.attack * 0.5 * w; break;
    case 'bodyguard': score = P.guard * (0.25 * w + card.value * 0.06); break;
    case 'rescue': score = P.rescue * (w * 0.9 + 0.5 - card.value * 0.05); break;
    case 'escape': case 'armour': score = P.special * (0.5 * w + 0.5); break;
    case 'prisonbreak': {
      const mine = s.chars.filter(x => x.loc === 'dungeon' && x.owner === p).reduce((a, x) => a + worthOf(x), 0);
      const held = s.chars.filter(x => x.loc === 'dungeon' && x.holder === p).reduce((a, x) => a + worthOf(x), 0);
      score = P.special * (mine - held * 0.8);
      break;
    }
    default: score = 0;
  }
  if (c && c.owner === leader && c.owner !== p) score += P.leaderBonus;
  if (ACTIONS[m.action].kind === 'attack') score -= card.value * P.cardCost;
  return score;
}

// Returns { type: 'play', move } | { type: 'discard', ids } | { type: 'pass' }
export function chooseTurn(s, p, inReachRound = false, P = PARAMS) {
  const rivals = s.players.map((_, q) => q).filter(q => q !== p && !s.players[q].out);
  const leader = rivals.sort((a, b) => living(s, b) - living(s, a) || s.r() - 0.5)[0];
  let best = null, bestScore = inReachRound ? P.threshold / 2 : P.threshold;
  for (const m of legalMoves(s, p)) {
    const sc = moveScore(s, p, m, leader, P);
    if (sc > bestScore) { bestScore = sc; best = m; }
  }
  if (best) return { type: 'play', move: best };
  if (inReachRound) return { type: 'pass' };
  // Discard weak cards: low attack cards, plus defensive cards beyond the best `keepDefence` (at least 1 card).
  const hand = s.players[p].hand.map(id => s.cards[id]);
  const keep = new Set(hand.filter(defensive).sort((a, b) => b.value - a.value).slice(0, Math.round(P.keepDefence)).map(c => c.id));
  const junk = hand.filter(c => !c.special && !keep.has(c.id) && c.value < 9).sort((a, b) => a.value - b.value);
  const ids = junk.slice(0, Math.max(1, Math.round(P.discardMax))).map(c => c.id);
  return { type: 'discard', ids: ids.length ? ids : [hand.sort((a, b) => a.value - b.value)[0].id] };
}

// Should player q block the pending attack? Returns a card id or null.
export function chooseReaction(s, q, P = PARAMS) {
  const pd = s.pending;
  const opts = reactOptions(s, q).filter(o => o.enough).sort((a, b) => a.value - b.value);
  if (!opts.length) return null;
  const c = s.chars.find(x => x.id === pd.target);
  // Never block a Decree that frees your own character into the Reach.
  if (pd.action === 'decree' && c.owner === q) return null;
  const mine = c.owner === q || (pd.action.startsWith('decree') && c.holder === q);
  if (mine) return opts[0].id;
  // Helping another kingdom: only against a stronger attacker, and only with a modest card.
  const bigThreat = pd.action === 'kill' || pd.action === 'torture';
  if (living(s, pd.attacker) > living(s, q) && (bigThreat || opts[0].value <= P.helpMax)) return opts[0].id;
  return null;
}
