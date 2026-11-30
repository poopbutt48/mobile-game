// Pure rules engine — no DOM. State is a plain object; functions mutate it.
import { KINGDOMS, CHAR_ORDER, ACTIONS, SCENES, ACE, buildDeck, label } from './data.js';

const PICK = ['King', 'Queen', 'General', 'Knight', 'Priest']; // who sits out first when <5 chars
const MAX_TURNS = 600;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(arr, r) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createGame({ players = 2, humans = [0], charsPerPlayer = 5, seed = Date.now() } = {}) {
  const r = rng(seed);
  const cards = {};
  buildDeck().forEach(c => (cards[c.id] = c));
  const use = PICK.slice(0, charsPerPlayer);
  const s = {
    seed, r, cards,
    deck: shuffle(Object.keys(cards), r),
    discard: [],
    players: [], chars: [],
    turn: 0, turnCount: 0, pending: null, winner: null, log: [],
  };
  for (let p = 0; p < players; p++) {
    const k = KINGDOMS[p];
    s.players.push({ name: humans.includes(p) ? 'You' : k.name, kingdom: k.name, color: k.color, human: humans.includes(p), hand: [], maxHand: 5, out: false });
    CHAR_ORDER.filter(t => use.includes(t)).forEach(type =>
      s.chars.push({ id: `p${p}-${type}`, owner: p, type, loc: 'castle', holder: null, shield: 0, spared: false }));
  }
  s.players.forEach((_, p) => drawTo(s, p));
  s.turn = Math.floor(r() * players);
  log(s, `${who(s, s.turn)} ${s.players[s.turn].human ? 'go' : 'goes'} first.`);
  return s;
}

// ---------- helpers ----------
export const who = (s, p) => s.players[p].name;
export const charName = (s, c) => `${c.owner === humanSeat(s) ? 'your' : s.players[c.owner].kingdom} ${c.type}`;
const humanSeat = s => s.players.findIndex(p => p.human);
const getChar = (s, id) => s.chars.find(c => c.id === id);
const home = (s, p, type) => s.chars.some(c => c.owner === p && c.type === type && c.loc === 'castle');
export const cardVal = c => (c.value === ACE ? 99 : c.value);
export function log(s, msg) { s.log.push(msg); if (s.log.length > 60) s.log.shift(); }

function draw(s, p) {
  if (!s.deck.length) { s.deck = shuffle(s.discard, s.r); s.discard = []; }
  if (s.deck.length) s.players[p].hand.push(s.deck.pop());
}
function drawTo(s, p) {
  const pl = s.players[p];
  let guard = 20;
  while (pl.hand.length < pl.maxHand && guard--) { const n = pl.hand.length; draw(s, p); if (pl.hand.length === n) break; }
}
function spend(s, p, cardId) {
  const h = s.players[p].hand;
  h.splice(h.indexOf(cardId), 1);
  s.discard.push(cardId);
}

// ---------- targeting & values ----------
export function targets(s, p, action) {
  const live = c => !s.players[c.owner].out;
  switch (action) {
    case 'capture': case 'exile': case 'assassinate':
      return s.chars.filter(c => c.owner !== p && live(c) && c.loc === 'castle');
    case 'torture': return s.chars.filter(c => c.loc === 'dungeon' && c.holder === p);
    case 'ambush': return s.chars.filter(c => c.owner !== p && c.loc === 'reach');
    case 'release': case 'bribe': return s.chars.filter(c => c.owner === p && c.loc === 'dungeon');
    case 'rescue': return s.chars.filter(c => c.owner === p && c.loc === 'reach');
    case 'shield': return s.chars.filter(c => c.owner === p && c.loc === 'castle' && !c.shield);
    default: return [];
  }
}

export function attackValue(s, p, card, action) {
  if (card.value === ACE) return 99;
  let v = card.value;
  if (['capture', 'exile', 'assassinate', 'ambush'].includes(action) && home(s, p, 'General')) v += 2;
  if (action === 'bribe' && home(s, p, 'King')) v += 3;
  if (action === 'assassinate') v -= 3;
  return v;
}

// Who answers an attack: the jailer for release/bribe, otherwise the target's owner.
export const defenderOf = (s, action, c) => (action === 'release' || action === 'bribe' ? c.holder : c.owner);

export function defenseBonus(s, action, c) {
  if (action === 'release' || action === 'bribe') return 0;
  let b = 0;
  if (c.loc === 'castle' && home(s, c.owner, 'Queen')) b += 1;
  if (c.loc === 'castle' && action === 'assassinate' && c.type !== 'Knight' && home(s, c.owner, 'Knight')) b += 2;
  if (c.type === 'General' && action === 'torture') b += 3;
  if (c.type === 'Priest' && c.loc === 'reach') b += 3;
  return b;
}

// Cards the defender may answer with, each with its total defense.
export function reactOptions(s) {
  const pd = s.pending;
  if (!pd) return [];
  const c = getChar(s, pd.target);
  const base = defenseBonus(s, pd.action, c);
  const out = [];
  for (const id of s.players[pd.defender].hand) {
    const card = s.cards[id];
    const acts = SCENES[card.scene].actions;
    let via = null, bonus = base;
    if (acts.includes('defend')) via = 'defend';
    else if (acts.includes('rescue') && (pd.action === 'capture' || pd.action === 'exile')) {
      via = 'rescue';
      if (home(s, pd.defender, 'Priest')) bonus += 2;
    }
    if (!via) continue;
    const total = card.value === ACE ? 99 : card.value + bonus;
    out.push({ id, via, total, enough: total >= pd.av });
  }
  return out;
}

export function legalMoves(s, p) {
  const moves = [];
  for (const id of s.players[p].hand) {
    const card = s.cards[id];
    for (const action of SCENES[card.scene].actions) {
      if (ACTIONS[action].kind === 'react') continue;
      for (const t of targets(s, p, action)) moves.push({ card: id, action, target: t.id });
    }
  }
  return moves;
}

// ---------- turn actions ----------
export function play(s, move) {
  const p = s.turn;
  if (s.pending || s.winner !== null) throw new Error('not now');
  const card = s.cards[move.card];
  if (!s.players[p].hand.includes(move.card)) throw new Error('card not in hand');
  if (!SCENES[card.scene].actions.includes(move.action) || ACTIONS[move.action].kind === 'react') throw new Error('bad action');
  const c = getChar(s, move.target);
  if (!targets(s, p, move.action).includes(c)) throw new Error('bad target');
  spend(s, p, move.card);
  const A = ACTIONS[move.action].name;
  const tag = `${SCENES[card.scene].title} (${label(card.value)})`;

  if (ACTIONS[move.action].kind === 'self') {
    log(s, `${who(s, p)}: ${tag} — ${A} ${charName(s, c)}.`);
    succeed(s, p, move.action, c);
    return endTurn(s);
  }
  const av = attackValue(s, p, card, move.action);
  const d = defenderOf(s, move.action, c);
  log(s, `${who(s, p)}: ${tag} — ${A} ${charName(s, c)} (attack ${av === 99 ? 'Ace' : av}).`);
  if (c.shield && d === c.owner) {
    c.shield = 0;
    log(s, `The shield on ${charName(s, c)} breaks. Attack stopped.`);
    return endTurn(s);
  }
  if (s.players[d].out) { succeed(s, p, move.action, c); return endTurn(s); }
  s.pending = { attacker: p, defender: d, action: move.action, target: c.id, av, card: move.card };
  return s;
}

// Defender answers. cardId null = take it.
export function react(s, cardId) {
  const pd = s.pending;
  if (!pd) throw new Error('nothing pending');
  const c = getChar(s, pd.target);
  if (cardId) {
    const opt = reactOptions(s).find(o => o.id === cardId);
    if (!opt) throw new Error('cannot react with that');
    spend(s, pd.defender, cardId);
    draw(s, pd.defender);
    const card = s.cards[cardId];
    if (opt.enough) {
      log(s, `${who(s, pd.defender)} ${opt.via === 'defend' ? 'defend' : 'rescue'}${s.players[pd.defender].human ? '' : 's'} with ${SCENES[card.scene].title} (${opt.total === 99 ? 'Ace' : opt.total}). Stopped!`);
      s.pending = null;
      return endTurn(s);
    }
    log(s, `${who(s, pd.defender)} tried ${opt.total} — not enough.`);
  }
  s.pending = null;
  succeed(s, pd.attacker, pd.action, c);
  return endTurn(s);
}

export function discard(s, ids) {
  const p = s.turn;
  if (s.pending || !ids.length) throw new Error('bad discard');
  ids.forEach(id => { if (!s.players[p].hand.includes(id)) throw new Error('not in hand'); });
  ids.forEach(id => spend(s, p, id));
  ids.forEach(() => draw(s, p));
  log(s, `${who(s, p)} discard${s.players[p].human ? '' : 's'} ${ids.length} card${ids.length > 1 ? 's' : ''}.`);
  return endTurn(s);
}

// ---------- outcomes ----------
function knightSwap(s, c) {
  if (c.type !== 'King' || c.loc !== 'castle') return c;
  const k = s.chars.find(x => x.owner === c.owner && x.type === 'Knight' && x.loc === 'castle');
  if (k) log(s, `${charName(s, k)} throws himself in front of the King!`);
  return k || c;
}
function kill(s, by, c) {
  c.loc = 'grave'; c.holder = null; c.shield = 0;
  log(s, `☠ ${charName(s, c)} goes to the Graveyard.`);
  const a = s.players[by], v = s.players[c.owner];
  if (by !== c.owner) { a.maxHand = Math.min(7, a.maxHand + 1); v.maxHand = Math.max(3, v.maxHand - 1); }
}
function succeed(s, p, action, c) {
  switch (action) {
    case 'capture': c = knightSwap(s, c); c.loc = 'dungeon'; c.holder = p; c.shield = 0; log(s, `⛓ ${charName(s, c)} is thrown in ${p === humanSeat(s) ? 'your' : s.players[p].kingdom + '\'s'} Dungeon.`); break;
    case 'exile': c.loc = 'reach'; c.shield = 0; log(s, `${charName(s, c)} flees into the King's Reach.`); break;
    case 'torture':
      if (c.type === 'King' && !c.spared) { c.spared = true; log(s, `The ${c.type} is spared — this time.`); break; }
      kill(s, p, c); break;
    case 'assassinate': kill(s, p, knightSwap(s, c)); break;
    case 'ambush': kill(s, p, c); break;
    case 'release': case 'bribe': case 'rescue': c.loc = 'castle'; c.holder = null; log(s, `${charName(s, c)} returns home.`); break;
    case 'shield': c.shield = 1; break;
  }
}

export const alive = (s, p) => s.chars.some(c => c.owner === p && c.loc !== 'grave');

function endTurn(s) {
  drawTo(s, s.turn);
  s.players.forEach((pl, p) => {
    if (!pl.out && !alive(s, p)) {
      pl.out = true;
      s.discard.push(...pl.hand); pl.hand = [];
      log(s, `✖ ${pl.kingdom} has fallen.`);
    }
  });
  const left = s.players.map((_, p) => p).filter(p => !s.players[p].out);
  s.turnCount++;
  if (left.length <= 1) { s.winner = left[0] ?? s.turn; log(s, `♛ ${who(s, s.winner)} ${s.players[s.winner].human ? 'win' : 'wins'}!`); return s; }
  if (s.turnCount >= MAX_TURNS) {
    const score = p => s.chars.filter(c => c.owner === p && c.loc !== 'grave').length;
    s.winner = left.sort((a, b) => score(b) - score(a))[0];
    log(s, `Stalemate — ${who(s, s.winner)} hold${s.players[s.winner].human ? '' : 's'} the most.`); return s;
  }
  let n = s.turn;
  do n = (n + 1) % s.players.length; while (s.players[n].out);
  s.turn = n;
  return s;
}

// Every character is in exactly one valid place; all 52 cards accounted for.
export function checkInvariants(s) {
  const ids = [...s.deck, ...s.discard, ...s.players.flatMap(p => p.hand)];
  if (ids.length !== 52 || new Set(ids).size !== 52) throw new Error('card leak ' + ids.length);
  for (const c of s.chars) {
    if (!['castle', 'dungeon', 'reach', 'grave'].includes(c.loc)) throw new Error('bad loc');
    if ((c.loc === 'dungeon') !== (c.holder !== null)) throw new Error('holder mismatch ' + c.id);
    if (c.holder === c.owner) throw new Error('own dungeon');
  }
  s.players.forEach(p => { if (p.maxHand < 3 || p.maxHand > 7) throw new Error('hand size'); });
}
