// Heuristic AI: score every legal move, else discard weak cards.
import { CHARACTERS, SCENES, ACTIONS } from './data.js';
import { legalMoves, attackValue, defenseBonus, defenderOf, reactOptions } from './engine.js';

const GAIN = { assassinate: 1.1, ambush: 1.0, torture: 1.0, capture: 0.75, release: 0.8, bribe: 0.8, exile: 0.4, rescue: 0.5, shield: 0.3 };
const isDefensive = card => SCENES[card.scene].actions.includes('defend');

export function chooseTurn(s, p) {
  const living = q => s.chars.filter(c => c.owner === q && c.loc !== 'grave').length;
  const leader = s.players.map((_, q) => q).filter(q => q !== p && !s.players[q].out).sort((a, b) => living(b) - living(a) || s.r() - 0.5)[0];
  let best = null, bestScore = 0.6;
  for (const m of legalMoves(s, p)) {
    const card = s.cards[m.card];
    const c = s.chars.find(x => x.id === m.target);
    const worth = CHARACTERS[c.type].worth;
    let chance = 1;
    if (ACTIONS[m.action].kind === 'attack') {
      const av = attackValue(s, p, card, m.action);
      const d = defenderOf(s, m.action, c);
      if (c.shield && d === c.owner) chance = 0.15; // only strips the shield
      else if (av < 99) chance = Math.max(0.15, Math.min(0.95, (av - defenseBonus(s, m.action, c)) / 14));
      if (c.type === 'King' && m.action === 'torture' && !c.spared) chance *= 0.3;
    }
    let score = chance * (GAIN[m.action] * worth + 1);
    if (m.action === 'shield') score = s.players.some((pl, q) => q !== p && !pl.out) ? 0.4 * worth * 0.5 : 0;
    if (c.owner === leader && c.owner !== p) score += 0.4;
    score -= card.value * 0.04 + (isDefensive(card) ? 0.8 : 0);
    if (score > bestScore) { bestScore = score; best = m; }
  }
  if (best) return { type: 'play', move: best };
  // Discard up to 2 weakest non-defensive cards (always at least 1).
  const hand = s.players[p].hand.map(id => s.cards[id]).sort((a, b) => (isDefensive(a) - isDefensive(b)) || a.value - b.value);
  const ids = hand.filter(c => !isDefensive(c) && c.value < 9).slice(0, 2).map(c => c.id);
  return { type: 'discard', ids: ids.length ? ids : [hand[0].id] };
}

// Block with the cheapest card that is enough; save it only against a minor Exile.
export function chooseReaction(s) {
  const opts = reactOptions(s).filter(o => o.enough).sort((a, b) => a.total - b.total);
  if (!opts.length) return null;
  const pd = s.pending;
  const c = s.chars.find(x => x.id === pd.target);
  if (pd.action === 'exile' && CHARACTERS[c.type].worth < 4 && opts.length < 2) return null;
  return opts[0].id;
}
