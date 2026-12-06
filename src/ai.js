// Heuristic AI: scores every legal move; defends, helps rivals' victims, bribes, rescues, plays Reach cards.
import { CHARACTERS, ACTIONS, ACE } from './data.js';
import { legalMoves, attackValue, reactOptions } from './engine.js';

const living = (s, q) => s.chars.filter(c => c.owner === q && c.loc !== 'grave').length;
const worthOf = c => CHARACTERS[c.type].worth;
const defensive = card => card.suit === 'green' || card.suit === 'brown';

function moveScore(s, p, m, leader) {
  const card = s.cards[m.card], c = m.target && s.chars.find(x => x.id === m.target);
  const w = c ? worthOf(c) : 0;
  const v = attackValue(s, p, card, m.action);
  // Rough odds an attack gets through: anyone at the table may block with an equal or higher card.
  const odds = card.value === ACE ? 0.95 : Math.max(0.15, Math.min(0.85, (v - 3) / 12));
  let score;
  switch (m.action) {
    case 'torture': score = odds * (w + 3); break;
    case 'kill':
      if (c.armour) score = 1;
      else if (c.horse && card.value < 10) return -1;
      else score = odds * (w + 3);
      break;
    case 'capture': score = odds * (w * 0.8 + 1); break;
    case 'decree': score = c.owner === p ? odds * w * 0.9 : 0.1; break;
    case 'decreeTake': score = odds * (w * 0.6 + 0.5); break;
    case 'merc': score = 0.5 * w; break;
    case 'bodyguard': score = 0.25 * w + card.value * 0.06; break;
    case 'rescue': score = w * 0.9 + 0.5 - card.value * 0.05; break;
    case 'escape': case 'armour': score = 0.5 * w + 0.5; break;
    case 'prisonbreak': {
      const mine = s.chars.filter(x => x.loc === 'dungeon' && x.owner === p).reduce((a, x) => a + worthOf(x), 0);
      const held = s.chars.filter(x => x.loc === 'dungeon' && x.holder === p).reduce((a, x) => a + worthOf(x), 0);
      score = mine - held * 0.8;
      break;
    }
    default: score = 0;
  }
  if (c && c.owner === leader && c.owner !== p) score += 0.4;
  if (ACTIONS[m.action].kind === 'attack') score -= card.value * 0.03;
  return score;
}

// Returns { type: 'play', move } | { type: 'discard', ids } | { type: 'pass' }
export function chooseTurn(s, p, inReachRound = false) {
  const rivals = s.players.map((_, q) => q).filter(q => q !== p && !s.players[q].out);
  const leader = rivals.sort((a, b) => living(s, b) - living(s, a) || s.r() - 0.5)[0];
  let best = null, bestScore = inReachRound ? 0.3 : 0.6;
  for (const m of legalMoves(s, p)) {
    const sc = moveScore(s, p, m, leader);
    if (sc > bestScore) { bestScore = sc; best = m; }
  }
  if (best) return { type: 'play', move: best };
  if (inReachRound) return { type: 'pass' };
  // Discard up to 2 weak, non-defensive cards (at least 1).
  const hand = s.players[p].hand.map(id => s.cards[id]).sort((a, b) => (!!a.special - !!b.special) || (defensive(a) - defensive(b)) || a.value - b.value);
  const ids = hand.filter(c => !c.special && !defensive(c) && c.value < 9).slice(0, 2).map(c => c.id);
  return { type: 'discard', ids: ids.length ? ids : [hand[0].id] };
}

// Should player q block the pending attack? Returns a card id or null.
export function chooseReaction(s, q) {
  const pd = s.pending;
  const opts = reactOptions(s, q).filter(o => o.enough).sort((a, b) => a.value - b.value);
  if (!opts.length) return null;
  const c = s.chars.find(x => x.id === pd.target);
  // Never block a Decree that frees your own character into the Reach.
  if (pd.action === 'decree' && c.owner === q) return null;
  const mine = c.owner === q || (pd.action.startsWith('decree') && c.holder === q);
  if (mine) return opts[0].id;
  // Helping another kingdom: only against a strong attacker, and only with a modest card.
  const bigThreat = pd.action === 'kill' || pd.action === 'torture';
  if (living(s, pd.attacker) > living(s, q) && (bigThreat || opts[0].value <= 8)) return opts[0].id;
  return null;
}
