// Pure rules engine (no DOM). Real rules from the official Instructions; [P] = interpretation, see RULES.md.
import { KINGDOMS, CHAR_ORDER, ACTIONS, REACH_ACTIONS, ACE, buildDeck, usesOf, cardInfo, label } from './data.js';

const PICK = ['King', 'Queen', 'General', 'Knight', 'Priest']; // who sits out first with <5 characters [P]
const MAX_TURNS = 800, MIN_HAND = 3, MAX_HAND = 7, ARMOUR_ARROW = 8, HORSE_LEVEL = 10;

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
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

export function createGame({ players = 2, humans = [0], charsPerPlayer = 5, specials = true, seed = Date.now() } = {}) {
  const r = rng(seed);
  const cards = {};
  buildDeck(specials).forEach(c => (cards[c.id] = c));
  const use = PICK.slice(0, charsPerPlayer);
  const s = {
    seed, r, cards, total: Object.keys(cards).length,
    deck: shuffle(Object.keys(cards), r), discard: [],
    players: [], chars: [],
    turn: 0, dir: 1, needDir: false, turnCount: 0,
    pending: null, reachRound: null, winner: null, log: [],
  };
  for (let p = 0; p < players; p++) {
    const k = KINGDOMS[p];
    s.players.push({ name: humans.includes(p) ? 'You' : k.name, kingdom: k.name, color: k.color, human: humans.includes(p), hand: [], out: false });
    CHAR_ORDER.filter(t => use.includes(t)).forEach(type =>
      s.chars.push({ id: `p${p}-${type}`, owner: p, type, loc: 'castle', holder: null, guard: null, armour: null, horse: null }));
  }
  s.players.forEach((_, p) => { for (let i = 0; i < 5; i++) draw(s, p); });
  // Each player draws a card; highest (Aces high) goes first. Ties draw again. Those cards are discarded.
  let tied = s.players.map((_, p) => p);
  while (tied.length > 1) {
    const flips = tied.map(p => { const id = s.deck.pop(); s.discard.push(id); return { p, v: s.cards[id].value, id }; });
    log(s, 'Draw for first: ' + flips.map(f => `${s.players[f.p].kingdom} ${label(s.cards[f.id].value)}`).join(', '));
    const top = Math.max(...flips.map(f => f.v));
    tied = flips.filter(f => f.v === top).map(f => f.p);
  }
  s.turn = tied[0];
  if (s.players[s.turn].human) s.needDir = true;
  else setDirection(s, r() < 0.5 ? 1 : -1);
  return s;
}

// The first player chooses clockwise (+1) or counter-clockwise (-1).
export function setDirection(s, dir) {
  s.dir = dir; s.needDir = false;
  log(s, `${who(s, s.turn)} ${s.players[s.turn].human ? 'go' : 'goes'} first, ${dir > 0 ? 'clockwise' : 'counter-clockwise'}.`);
}

// ---------- helpers ----------
export const who = (s, p) => s.players[p].name;
const humanSeat = s => s.players.findIndex(p => p.human);
export const charName = (s, c) => `${c.owner === humanSeat(s) ? 'your' : s.players[c.owner].kingdom} ${c.type}`;
const getChar = (s, id) => s.chars.find(c => c.id === id);
const home = (s, p, type) => s.chars.some(c => c.owner === p && c.type === type && c.loc === 'castle');
export const alive = (s, p) => s.chars.some(c => c.owner === p && c.loc !== 'grave');
export const actor = s => (s.reachRound ? s.reachRound[0] : s.turn);
export function log(s, msg) { s.log.push(msg); if (s.log.length > 80) s.log.shift(); }
const verb = (s, p, v) => (s.players[p].human ? v : v + 's');

function draw(s, p) {
  if (!s.deck.length) { s.deck = shuffle(s.discard, s.r); s.discard = []; }
  if (s.deck.length) s.players[p].hand.push(s.deck.pop());
}
function take(s, p, id) { const h = s.players[p].hand; h.splice(h.indexOf(id), 1); }
function drop(s, c, key) { if (c[key]) { s.discard.push(c[key]); c[key] = null; } }
function detach(s, c) { drop(s, c, 'guard'); drop(s, c, 'armour'); drop(s, c, 'horse'); }

// Defence: equal or higher blocks. An Ace beats any number; Ace vs Ace -> defender (equal).
const blocks = (defCard, pd) => defCard.value === ACE || (!pd.ace && defCard.value >= pd.av);
// Mercenary must be equal or higher than the Bodyguard.
const beatsGuard = (s, card, c) => card.value === ACE || (s.cards[c.guard].value !== ACE && card.value >= s.cards[c.guard].value);

// ---------- targeting ----------
export function targets(s, p, action, card) {
  const rival = c => c.owner !== p && !s.players[c.owner].out;
  switch (action) {
    case 'capture': return s.chars.filter(c => rival(c) && c.loc === 'castle' && !c.guard);
    case 'kill': return s.chars.filter(c => rival(c) && c.loc === 'reach' && (!c.armour || card.value >= ARMOUR_ARROW));
    case 'decree': return s.chars.filter(c => c.loc === 'dungeon' && c.holder !== p);
    case 'decreeTake': return s.chars.filter(c => c.loc === 'dungeon' && c.holder !== p && c.owner !== p);
    case 'merc': return s.chars.filter(c => rival(c) && c.loc === 'castle' && c.guard && beatsGuard(s, card, c));
    case 'torture': return s.chars.filter(c => c.loc === 'dungeon' && c.holder === p);
    case 'bodyguard': return s.chars.filter(c => c.owner === p && c.loc === 'castle' && !c.guard);
    case 'rescue': return s.chars.filter(c => c.owner === p && c.loc === 'reach');
    case 'escape': return s.chars.filter(c => c.owner === p && c.loc === 'reach' && !c.horse);
    case 'armour': return s.chars.filter(c => c.owner === p && c.loc === 'reach' && !c.armour);
    default: return [];
  }
}
const prisoners = s => s.chars.filter(c => c.loc === 'dungeon');

export function attackValue(s, p, card, action) {
  return card.value + (action === 'capture' && home(s, p, 'Queen') ? 2 : 0);
}

export function legalMoves(s, p) {
  const moves = [];
  for (const id of s.players[p].hand) {
    const card = s.cards[id];
    for (const action of usesOf(card)) {
      if (ACTIONS[action].kind === 'react') continue;
      if (s.reachRound && !REACH_ACTIONS.includes(action)) continue;
      if (action === 'prisonbreak') { if (prisoners(s).length) moves.push({ card: id, action, target: null }); continue; }
      for (const t of targets(s, p, action, card)) moves.push({ card: id, action, target: t.id });
    }
  }
  return moves;
}

// Cards player q could answer the pending attack with.
export function reactOptions(s, q) {
  const pd = s.pending;
  if (!pd || q === pd.attacker || s.players[q].out) return [];
  const counter = ACTIONS[pd.action].counter;
  return s.players[q].hand.map(id => s.cards[id])
    .filter(card => usesOf(card).includes(counter))
    .map(card => ({ id: card.id, value: card.value, enough: blocks(card, pd) }));
}

// ---------- actions ----------
export function play(s, move) {
  const p = actor(s);
  if (s.pending || s.winner !== null || s.needDir) throw new Error('not now');
  const card = s.cards[move.card];
  if (!s.players[p].hand.includes(move.card)) throw new Error('card not in hand');
  if (!legalMoves(s, p).some(m => m.card === move.card && m.action === move.action && m.target === move.target)) throw new Error('illegal move');
  const wasRound = !!s.reachRound;
  const c = move.target ? getChar(s, move.target) : null;
  const A = ACTIONS[move.action];
  take(s, p, move.card);
  const attached = ['bodyguard', 'escape', 'armour'].includes(move.action);
  if (!attached) s.discard.push(move.card);
  draw(s, p); // always draw as soon as a card is played
  const tag = card.special ? cardInfo(card).title : `${A.name} ${label(card.value)}`;
  log(s, `${who(s, p)}: ${tag}${c ? ' → ' + charName(s, c) : ''}.`);

  if (move.action === 'kill' && c.armour) { // armour must be destroyed first; that arrow cannot be blocked
    drop(s, c, 'armour'); log(s, `The armour on ${charName(s, c)} is destroyed.`);
    return finish(s, wasRound);
  }
  if (move.action === 'kill' && c.horse && card.value < HORSE_LEVEL) { // [P] reading of Daring Daylight Escape
    drop(s, c, 'horse'); c.loc = 'castle'; log(s, `🐎 ${charName(s, c)} gallops home to the Castle!`);
    return finish(s, wasRound);
  }
  if (A.kind === 'self') {
    succeed(s, p, move.action, c, move.card);
    return finish(s, wasRound);
  }
  const primary = move.action === 'decree' || move.action === 'decreeTake' ? c.holder : c.owner;
  const order = [];
  for (let i = 1, q = p; i < s.players.length; i++) { q = (q + s.dir + s.players.length) % s.players.length; order.push(q); }
  s.pending = {
    attacker: p, action: move.action, target: c.id, card: move.card, wasRound,
    av: attackValue(s, p, card, move.action), ace: card.value === ACE, primary,
    queue: [primary, ...order.filter(q => q !== primary)], responder: null,
  };
  return nextResponder(s);
}

// Ask the defender first, then every other player in turn order. Players with no card that is enough are skipped.
function nextResponder(s) {
  const pd = s.pending;
  while (pd.queue.length) {
    const q = pd.queue.shift();
    if (reactOptions(s, q).some(o => o.enough)) { pd.responder = q; return s; }
  }
  s.pending = null;
  succeed(s, pd.attacker, pd.action, getChar(s, pd.target));
  return finish(s, pd.wasRound);
}

// Current responder blocks with cardId, or passes (null).
export function respond(s, cardId) {
  const pd = s.pending;
  if (!pd || pd.responder === null) throw new Error('nothing to answer');
  const q = pd.responder;
  if (!cardId) return nextResponder(s);
  const opt = reactOptions(s, q).find(o => o.id === cardId && o.enough);
  if (!opt) throw new Error('cannot block with that');
  take(s, q, cardId); s.discard.push(cardId); draw(s, q); // defender draws a replacement
  const c = getChar(s, pd.target);
  log(s, `${who(s, q)} ${verb(s, q, 'block')} with ${ACTIONS[ACTIONS[pd.action].counter].name} ${label(s.cards[cardId].value)}${q !== pd.primary ? ` to protect ${charName(s, c)}` : ''}!`);
  s.pending = null;
  return finish(s, pd.wasRound);
}

// Only during the Reach round after a Prison Break.
export function pass(s) {
  if (!s.reachRound || s.pending) throw new Error('cannot pass');
  log(s, `${who(s, actor(s))} ${verb(s, actor(s), 'pass')}.`);
  return finish(s, true);
}

// Discard up to all cards and draw the same number (a whole turn).
export function discard(s, ids) {
  const p = s.turn;
  if (s.pending || s.reachRound || s.needDir || !ids.length) throw new Error('bad discard');
  ids.forEach(id => { if (!s.players[p].hand.includes(id)) throw new Error('not in hand'); });
  ids.forEach(id => { take(s, p, id); s.discard.push(id); });
  ids.forEach(() => draw(s, p));
  log(s, `${who(s, p)} ${verb(s, p, 'discard')} ${ids.length} and ${verb(s, p, 'draw')} ${ids.length}.`);
  return finish(s, false);
}

// ---------- outcomes ----------
function succeed(s, p, action, c, cardId) {
  switch (action) {
    case 'capture': c.loc = 'dungeon'; c.holder = p; log(s, `⛓ ${charName(s, c)} is captured.`); break;
    case 'kill': case 'torture': killChar(s, p, c); break;
    case 'decree': c.loc = 'reach'; c.holder = null; log(s, `📜 ${charName(s, c)} is released into the Reach.`); break;
    case 'decreeTake': c.holder = p; log(s, `📜 ${charName(s, c)} is transferred to ${s.players[p].human ? 'your' : s.players[p].kingdom + '\'s'} Dungeon.`); break;
    case 'merc': drop(s, c, 'guard'); log(s, `The bodyguard of ${charName(s, c)} is removed.`); break;
    case 'bodyguard': c.guard = cardId; break;
    case 'rescue': detach(s, c); c.loc = 'castle'; log(s, `${charName(s, c)} is rescued home.`); break;
    case 'escape': c.horse = cardId; break;
    case 'armour': c.armour = cardId; break;
    case 'prisonbreak': {
      prisoners(s).forEach(x => { x.loc = 'reach'; x.holder = null; });
      log(s, '🔓 Prison Break! Every prisoner flees into the Reach.');
      const order = [];
      for (let i = 1, q = p; i <= s.players.length; i++) { q = (q + s.dir + s.players.length) % s.players.length; if (!s.players[q].out) order.push(q); }
      s.reachRound = order; // [P] starts with the next player and ends with whoever played it
      break;
    }
  }
}

function killChar(s, killer, c) {
  detach(s, c);
  c.loc = 'grave'; c.holder = killer;
  log(s, `☠ ${charName(s, c)} dies — to ${s.players[killer].human ? 'your' : s.players[killer].kingdom + '\'s'} Graveyard.`);
  if (s.players[killer].hand.length < MAX_HAND) draw(s, killer); // killer draws +1 (max 7)
  const v = c.owner, vh = s.players[v].hand;
  if (vh.length > MIN_HAND) { // victim discards 1 (min 3); [P] lowest card is discarded automatically
    const low = vh.reduce((a, b) => (s.cards[b].value < s.cards[a].value ? b : a));
    take(s, v, low); s.discard.push(low);
  }
  if (!alive(s, v)) knockOut(s, v, killer);
}

function knockOut(s, v, killer) {
  const pl = s.players[v];
  pl.out = true;
  log(s, `✖ The ${pl.kingdom} kingdom has fallen.`);
  // Judge and Jury: living prisoners in the fallen player's own Dungeon go to the killer — [P] rivals into the killer's Dungeon, the killer's own characters into the Reach.
  s.chars.filter(c => c.loc === 'dungeon' && c.holder === v).forEach(c => {
    if (c.owner === killer) { c.loc = 'reach'; c.holder = null; } else c.holder = killer;
    log(s, `⚖ ${charName(s, c)} is handed to ${who(s, killer)}.`);
  });
  // Pillage: the fallen hand goes to the killer, who keeps the same hand size ([P] keeps the best cards).
  const kh = s.players[killer].hand, n = kh.length;
  kh.push(...pl.hand); pl.hand = [];
  kh.sort((a, b) => score(s.cards[b]) - score(s.cards[a]));
  s.discard.push(...kh.splice(n));
  log(s, `${who(s, killer)} ${verb(s, killer, 'pillage')} the fallen hand.`);
}
const score = c => (c.special ? 20 : c.value);

function finish(s, wasRound) {
  // You must have at least 3 cards before play resumes.
  s.players.forEach((pl, p) => { if (!pl.out) while (pl.hand.length < MIN_HAND && (s.deck.length || s.discard.length)) draw(s, p); });
  const left = s.players.map((_, p) => p).filter(p => !s.players[p].out);
  if (left.length <= 1) {
    s.winner = left[0] ?? s.turn; s.reachRound = null;
    log(s, `♛ ${who(s, s.winner)} ${verb(s, s.winner, 'win')}!`); return s;
  }
  if (wasRound && s.reachRound) s.reachRound.shift();
  if (s.reachRound) {
    s.reachRound = s.reachRound.filter(q => !s.players[q].out);
    if (s.reachRound.length) return s;
    s.reachRound = null;
  }
  s.turnCount++;
  if (s.turnCount >= MAX_TURNS) {
    const n = p => s.chars.filter(c => c.owner === p && c.loc !== 'grave').length;
    s.winner = left.sort((a, b) => n(b) - n(a))[0];
    log(s, `Stalemate — ${who(s, s.winner)} ${verb(s, s.winner, 'hold')} the most.`); return s;
  }
  let q = s.turn;
  do q = (q + s.dir + s.players.length) % s.players.length; while (s.players[q].out);
  s.turn = q;
  return s;
}

// Every card is in exactly one place; characters are consistent.
export function checkInvariants(s) {
  const attached = s.chars.flatMap(c => [c.guard, c.armour, c.horse].filter(Boolean));
  const ids = [...s.deck, ...s.discard, ...s.players.flatMap(p => p.hand), ...attached];
  if (ids.length !== s.total || new Set(ids).size !== s.total) throw new Error('card leak ' + ids.length);
  for (const c of s.chars) {
    if (!['castle', 'dungeon', 'reach', 'grave'].includes(c.loc)) throw new Error('bad loc');
    if (['dungeon', 'grave'].includes(c.loc) !== (c.holder !== null)) throw new Error('holder mismatch ' + c.id);
    if (c.loc === 'dungeon' && c.holder === c.owner) throw new Error('own dungeon');
    if (c.guard && c.loc !== 'castle') throw new Error('guard outside castle');
    if ((c.armour || c.horse) && c.loc !== 'reach') throw new Error('reach card outside reach');
  }
  s.players.forEach(p => { if (!p.out && p.hand.length > MAX_HAND) throw new Error('hand too big ' + p.hand.length); });
}
