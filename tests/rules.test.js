// One test per rule from the official Instructions (see RULES.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDeck } from '../src/data.js';
import { createGame, setDirection, play, respond, pass, discard, targets, attackValue, checkInvariants } from '../src/engine.js';

function setup(players = 2) {
  const s = createGame({ players, humans: [], seed: 1 });
  if (s.needDir) setDirection(s, 1);
  s.dir = 1; s.turn = 0; s.log = [];
  return s;
}
// Give player p exactly these cards (taken from wherever they are).
function hand(s, p, ids) {
  const pl = s.players[p];
  s.deck.push(...pl.hand); pl.hand = [];
  for (const id of ids) {
    for (const pile of [s.deck, s.discard, ...s.players.map(x => x.hand)]) { const i = pile.indexOf(id); if (i >= 0) { pile.splice(i, 1); break; } }
    pl.hand.push(id);
  }
}
const ch = (s, p, type) => s.chars.find(c => c.owner === p && c.type === type);
const put = (c, loc, holder = null) => { c.loc = loc; c.holder = holder; };
const NOBLOCK = ['blue2', 'blue3', 'blue4']; // Blue cannot block Capture or Kill

test('deck: 52 game cards, 13 per colour, values 2–Ace(14); 3 known Specials when on', () => {
  const d = buildDeck(false);
  assert.equal(d.length, 52);
  for (const suit of ['grey', 'brown', 'blue', 'green']) {
    const vs = d.filter(c => c.suit === suit).map(c => c.value);
    assert.equal(vs.length, 13); assert.equal(Math.max(...vs), 14);
  }
  assert.equal(buildDeck(true).length, 55);
});

test('start: 5 cards each; highest draw goes first and chooses direction', () => {
  for (let seed = 1; seed < 40; seed++) {
    const s = createGame({ players: 3, humans: [0], seed });
    s.players.forEach(p => assert.equal(p.hand.length, 5));
    const flips = s.log.filter(l => l.startsWith('Draw for first')).pop().split(': ')[1].split(', ')
      .map(x => x.split(' ')).map(([k, v]) => ({ k, v: v === 'A' ? 14 : v === '★' ? 0 : +v }));
    const top = Math.max(...flips.map(f => f.v));
    assert.deepEqual(flips.filter(f => f.v === top).map(f => f.k), [s.players[s.turn].kingdom]);
    assert.equal(s.needDir, s.turn === 0); // human first → must choose direction
  }
});

test('capture: Shield equal or higher blocks; lower does not (Capture 7 + Queen 2 = 9)', () => {
  let s = setup();
  hand(s, 0, ['grey7']); hand(s, 1, ['green9', ...NOBLOCK]);
  play(s, { card: 'grey7', action: 'capture', target: 'p1-King' });
  assert.equal(s.pending.responder, 1);
  respond(s, 'green9');
  assert.equal(ch(s, 1, 'King').loc, 'castle');

  s = setup();
  hand(s, 0, ['grey7']); hand(s, 1, ['green8', ...NOBLOCK]);
  play(s, { card: 'grey7', action: 'capture', target: 'p1-King' });
  assert.equal(s.pending, null, 'a player who cannot block is not asked');
  assert.equal(ch(s, 1, 'King').loc, 'dungeon'); assert.equal(ch(s, 1, 'King').holder, 0);
});

test('defence: ANY other player may block, and draws a replacement', () => {
  const s = setup(3);
  hand(s, 0, ['grey9']); hand(s, 1, [...NOBLOCK]); hand(s, 2, ['green11', 'blue5', 'blue6']);
  play(s, { card: 'grey9', action: 'capture', target: 'p1-Queen' });
  assert.equal(s.pending.responder, 2);
  respond(s, 'green11');
  assert.equal(ch(s, 1, 'Queen').loc, 'castle');
  assert.equal(s.players[2].hand.length, 3);
  assert.ok(!s.players[2].hand.includes('green11'));
});

test('Ace beats any number; only an Ace stops an Ace', () => {
  let s = setup();
  hand(s, 0, ['grey14']); hand(s, 1, ['green13', ...NOBLOCK]);
  play(s, { card: 'grey14', action: 'capture', target: 'p1-King' });
  assert.equal(ch(s, 1, 'King').loc, 'dungeon');
  s = setup();
  hand(s, 0, ['grey13']); hand(s, 1, ['green14', ...NOBLOCK]);
  play(s, { card: 'grey13', action: 'capture', target: 'p1-King' });
  respond(s, 'green14');
  assert.equal(ch(s, 1, 'King').loc, 'castle');
});

test('Queen: Capture +2 while in your Castle', () => {
  const s = setup();
  const card = { value: 5 };
  assert.equal(attackValue(s, 0, card, 'capture'), 7);
  assert.equal(attackValue(s, 0, card, 'kill'), 5);
  put(ch(s, 0, 'Queen'), 'dungeon', 1);
  assert.equal(attackValue(s, 0, card, 'capture'), 5);
});

test('bodyguard: blocks Capture until a Mercenary of equal or higher removes it (unblockable)', () => {
  const s = setup();
  s.turn = 1;
  hand(s, 1, ['green9', ...NOBLOCK]);
  play(s, { card: 'green9', action: 'bodyguard', target: 'p1-King' });
  assert.equal(ch(s, 1, 'King').guard, 'green9');
  assert.equal(s.turn, 0);
  hand(s, 0, ['grey14', 'blue8', 'blue9']);
  assert.ok(!targets(s, 0, 'capture', s.cards.grey14).some(c => c.id === 'p1-King'));
  assert.ok(!targets(s, 0, 'merc', s.cards.blue8).some(c => c.id === 'p1-King'));
  hand(s, 1, ['blue14', 'brown14', 'green14']); // nothing may stop a Mercenary on a Bodyguard
  play(s, { card: 'blue9', action: 'merc', target: 'p1-King' });
  assert.equal(s.pending, null);
  assert.equal(ch(s, 1, 'King').guard, null);
  assert.ok(s.discard.includes('green9'));
});

test('rescue: any value brings your character home from the Reach; cannot be blocked', () => {
  const s = setup();
  put(ch(s, 0, 'King'), 'reach');
  hand(s, 0, ['green2']); hand(s, 1, ['green14', 'grey14', 'blue14']);
  play(s, { card: 'green2', action: 'rescue', target: 'p0-King' });
  assert.equal(s.pending, null);
  assert.equal(ch(s, 0, 'King').loc, 'castle');
});

test('torture: Bribe equal or higher saves the prisoner; otherwise death (killer +1 card, victim −1)', () => {
  let s = setup();
  put(ch(s, 1, 'King'), 'dungeon', 0);
  hand(s, 0, ['blue9', 'grey2', 'grey3', 'grey4', 'grey5']); hand(s, 1, ['brown9', ...NOBLOCK, 'blue5']);
  play(s, { card: 'blue9', action: 'torture', target: 'p1-King' });
  respond(s, 'brown9');
  assert.equal(ch(s, 1, 'King').loc, 'dungeon');

  s = setup();
  put(ch(s, 1, 'King'), 'dungeon', 0);
  hand(s, 0, ['blue10', 'grey2', 'grey3', 'grey4', 'grey5']); hand(s, 1, ['brown9', ...NOBLOCK, 'blue5']);
  play(s, { card: 'blue10', action: 'torture', target: 'p1-King' });
  const k = ch(s, 1, 'King');
  assert.equal(k.loc, 'grave'); assert.equal(k.holder, 0, 'dies to the killer\'s Graveyard');
  assert.equal(s.players[0].hand.length, 6); // played 1, drew 1, +1 for the kill
  assert.equal(s.players[1].hand.length, 4); // discarded 1
});

test('death: killer max 7 cards, victim min 3', () => {
  const s = setup();
  put(ch(s, 1, 'King'), 'dungeon', 0);
  hand(s, 0, ['blue10', 'grey2', 'grey3', 'grey4', 'grey5', 'grey6', 'grey7']); hand(s, 1, NOBLOCK);
  play(s, { card: 'blue10', action: 'torture', target: 'p1-King' });
  assert.equal(s.players[0].hand.length, 7);
  assert.equal(s.players[1].hand.length, 3);
});

test('King\'s Decree: release to the Reach or into your own Dungeon; Mercenary kills the messenger; not on your own jailers', () => {
  // release your own King from Blue's dungeon into the Reach
  let s = setup(3);
  put(ch(s, 0, 'King'), 'dungeon', 1);
  hand(s, 0, ['brown5']); hand(s, 1, ['grey2', 'grey3', 'grey4']); hand(s, 2, ['grey5', 'grey6', 'grey7']);
  play(s, { card: 'brown5', action: 'decree', target: 'p0-King' });
  assert.equal(ch(s, 0, 'King').loc, 'reach');
  // transfer a rival's prisoner into your own Dungeon
  s = setup(3);
  put(ch(s, 2, 'Queen'), 'dungeon', 1);
  hand(s, 0, ['brown5']); hand(s, 1, ['grey2', 'grey3', 'grey4']); hand(s, 2, ['grey5', 'grey6', 'grey7']);
  play(s, { card: 'brown5', action: 'decreeTake', target: 'p2-Queen' });
  assert.equal(ch(s, 2, 'Queen').holder, 0);
  // the jailer kills the messenger with a Mercenary
  s = setup(3);
  put(ch(s, 0, 'King'), 'dungeon', 1);
  hand(s, 0, ['brown5']); hand(s, 1, ['blue6', 'grey3', 'grey4']); hand(s, 2, ['grey5', 'grey6', 'grey7']);
  play(s, { card: 'brown5', action: 'decree', target: 'p0-King' });
  respond(s, 'blue6');
  assert.equal(ch(s, 0, 'King').loc, 'dungeon');
  // not on your own jailers
  s = setup();
  put(ch(s, 1, 'King'), 'dungeon', 0);
  assert.equal(targets(s, 0, 'decree', s.cards.brown14).length, 0);
});

test('Kill in the Reach: Healing equal or higher blocks; otherwise death', () => {
  let s = setup();
  put(ch(s, 1, 'King'), 'reach');
  hand(s, 0, ['grey9']); hand(s, 1, ['green9', ...NOBLOCK]);
  play(s, { card: 'grey9', action: 'kill', target: 'p1-King' });
  respond(s, 'green9');
  assert.equal(ch(s, 1, 'King').loc, 'reach');
  s = setup();
  put(ch(s, 1, 'King'), 'reach');
  hand(s, 0, ['grey10']); hand(s, 1, ['green9', ...NOBLOCK]);
  play(s, { card: 'grey10', action: 'kill', target: 'p1-King' });
  assert.equal(ch(s, 1, 'King').loc, 'grave');
});

test('Reach Armour: needs an arrow of 8+ to destroy first, and that arrow cannot be blocked', () => {
  const s = setup();
  const k = ch(s, 1, 'King'); put(k, 'reach');
  hand(s, 1, ['sp-armour', ...NOBLOCK]); s.turn = 1;
  play(s, { card: 'sp-armour', action: 'armour', target: 'p1-King' });
  assert.equal(k.armour, 'sp-armour');
  hand(s, 0, ['grey7', 'grey8']); hand(s, 1, ['green14', 'green13', 'green12']);
  assert.ok(!targets(s, 0, 'kill', s.cards.grey7).includes(k));
  play(s, { card: 'grey8', action: 'kill', target: 'p1-King' });
  assert.equal(s.pending, null);
  assert.equal(k.armour, null); assert.equal(k.loc, 'reach');
});

test('Daring Daylight Escape: an arrow under 10 sends the character home; 10+ attacks normally', () => {
  let s = setup();
  let k = ch(s, 1, 'King'); put(k, 'reach');
  hand(s, 1, ['sp-escape', ...NOBLOCK]); s.turn = 1;
  play(s, { card: 'sp-escape', action: 'escape', target: 'p1-King' });
  hand(s, 0, ['grey9']);
  play(s, { card: 'grey9', action: 'kill', target: 'p1-King' });
  assert.equal(k.loc, 'castle'); assert.equal(k.horse, null);
  s = setup();
  k = ch(s, 1, 'King'); put(k, 'reach'); k.horse = 'sp-escape';
  hand(s, 0, ['grey10']); hand(s, 1, NOBLOCK);
  s.deck.splice(s.deck.indexOf('sp-escape'), 1);
  play(s, { card: 'grey10', action: 'kill', target: 'p1-King' });
  assert.equal(k.loc, 'grave');
  checkInvariants(s);
});

test('Prison Break: every prisoner to the Reach, then a Reach round in turn order', () => {
  const s = setup(3);
  put(ch(s, 1, 'King'), 'dungeon', 0); put(ch(s, 0, 'Queen'), 'dungeon', 2);
  hand(s, 0, ['sp-prisonbreak', 'grey5', 'grey6']);
  play(s, { card: 'sp-prisonbreak', action: 'prisonbreak', target: null });
  assert.ok(s.chars.every(c => c.loc !== 'dungeon'));
  assert.deepEqual(s.reachRound, [1, 2, 0]);
  pass(s); pass(s);
  assert.deepEqual(s.reachRound, [0]);
  hand(s, 0, ['green3', 'grey5', 'grey6']);
  play(s, { card: 'green3', action: 'rescue', target: 'p0-Queen' });
  assert.equal(s.reachRound, null);
  assert.equal(s.turn, 1);
});

test('fallen player: Judge and Jury hands their prisoners to the killer; Pillage keeps the killer\'s hand size', () => {
  const s = setup(3);
  for (const c of s.chars.filter(c => c.owner === 1 && c.type !== 'King')) put(c, 'grave', 2);
  put(ch(s, 1, 'King'), 'dungeon', 0);
  put(ch(s, 2, 'Queen'), 'dungeon', 1); put(ch(s, 0, 'Knight'), 'dungeon', 1);
  hand(s, 0, ['blue10', 'grey2', 'grey3', 'grey4', 'grey5']); hand(s, 1, ['green14', 'grey14', 'blue14']); hand(s, 2, ['grey6', 'grey7', 'grey8']);
  play(s, { card: 'blue10', action: 'torture', target: 'p1-King' });
  assert.ok(s.players[1].out);
  assert.equal(ch(s, 2, 'Queen').holder, 0, 'rival prisoner → killer\'s Dungeon');
  assert.equal(ch(s, 0, 'Knight').loc, 'reach', 'killer\'s own character → Reach');
  assert.equal(s.players[0].hand.length, 6);
  assert.ok(s.players[0].hand.includes('grey14'), 'pillage kept the best cards');
  assert.equal(s.turn, 2, 'turn skips the fallen player');
  checkInvariants(s);
});

test('turn: draw after playing; hand minimum 3; discard-and-draw keeps hand size; direction', () => {
  const s = setup(3);
  hand(s, 0, ['green5', 'grey2', 'grey3', 'grey4', 'grey5']); hand(s, 1, ['blue5', 'blue6']);
  put(ch(s, 0, 'King'), 'reach');
  play(s, { card: 'green5', action: 'rescue', target: 'p0-King' });
  assert.equal(s.players[0].hand.length, 5);
  assert.equal(s.players[1].hand.length, 3);
  const before = s.players[1].hand.length;
  discard(s, s.players[1].hand.slice(0, 2));
  assert.equal(s.players[1].hand.length, before);
  assert.equal(s.turn, 2);
  s.dir = -1; s.turn = 0;
  hand(s, 0, ['green6', 'grey2', 'grey3']);
  discard(s, ['grey2']);
  assert.equal(s.turn, 2, 'counter-clockwise from seat 0 is seat 2');
});
