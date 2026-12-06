// Card + character data, from the official Instructions (K5 Gaming).
// Anything the provided rules text does not give is marked UNKNOWN / [P] here and in RULES.md.

export const KINGDOMS = [
  { name: 'Red', color: '#b8383b' },
  { name: 'Green', color: '#3f9a5a' },
  { name: 'Blue', color: '#3a6fc4' },
  { name: 'Grey', color: '#8d8a96' },
];

const UNKNOWN = 'Ability printed on the card — not in the provided rules text. No effect yet.';
export const CHARACTERS = {
  King: { worth: 5, text: UNKNOWN },
  Queen: { worth: 4, text: 'Capture attacks +2 (e.g. Capture 5 becomes 7) while she is in your Castle.' },
  Priest: { worth: 3, text: UNKNOWN },
  General: { worth: 4, text: UNKNOWN },
  Knight: { worth: 3, text: UNKNOWN },
};
export const CHAR_ORDER = ['King', 'Queen', 'Priest', 'General', 'Knight'];

// kind: attack = others may answer with `counter`; self = cannot be blocked; react = only when defending.
export const ACTIONS = {
  capture: { name: 'Capture', kind: 'attack', counter: 'shield', text: 'Capture a character from a rival Castle into your Dungeon.' },
  kill: { name: 'Kill', kind: 'attack', counter: 'heal', text: 'Arrow attack on a rival character in the King\'s Reach. Dies to your Graveyard.' },
  decree: { name: 'King\'s Decree', kind: 'attack', counter: 'merc', text: 'Release a character from a rival Dungeon into the King\'s Reach. Not on your own jailers.' },
  decreeTake: { name: 'Decree → your Dungeon', kind: 'attack', counter: 'merc', text: 'Or transfer that prisoner into your own Dungeon instead.' },
  bribe: { name: 'Bribe', kind: 'react', text: 'Stop a Torture on any character (equal or higher).' },
  merc: { name: 'Mercenary', kind: 'self', text: 'Remove a Bodyguard of equal or lower value — cannot be defended. Also kills the messenger of a King\'s Decree.' },
  torture: { name: 'Torture', kind: 'attack', counter: 'bribe', text: 'Torture a character in your own Dungeon. Dies to your Graveyard.' },
  shield: { name: 'Shield', kind: 'react', text: 'Block a Capture (equal or higher).' },
  bodyguard: { name: 'Bodyguard', kind: 'self', text: 'Place under a character in your Castle (one each). Must be removed by a Mercenary before it can be Captured.' },
  rescue: { name: 'Rescue', kind: 'self', text: 'Any value: bring your character home from the Reach. Cannot be blocked.' },
  heal: { name: 'Healing', kind: 'react', text: 'Block a Kill in the Reach (equal or higher).' },
  prisonbreak: { name: 'Prison Break', kind: 'self', special: true, text: 'Release ALL characters in ALL Dungeons into the Reach. Then each player may play a Reach card, in turn order.' },
  escape: { name: 'Daylight Escape', kind: 'self', special: true, text: 'A horse (level 10) for your character in the Reach: only an arrow of 10 or higher can kill them — a lower arrow sends them home to the Castle.' },
  armour: { name: 'Reach Armour', kind: 'self', special: true, text: 'Your turn only, on your character in the Reach. An attacker must first destroy it with an arrow of 8+ (cannot be blocked).' },
};
export const REACH_ACTIONS = ['kill', 'rescue', 'escape', 'armour'];

// The four colours, 13 cards each. Titles are the real card names.
export const COLOURS = {
  grey: { title: 'Capture / Attack', short: 'Capture', mini: 'Capture · Kill', art: 'raid', uses: ['capture', 'kill'] },
  brown: { title: 'King\'s Decree / Bribe', short: 'King\'s Decree', mini: 'Decree · Bribe', art: 'gold', uses: ['decree', 'decreeTake', 'bribe'] },
  blue: { title: 'Mercenary / Torture', short: 'Mercenary', mini: 'Mercenary · Torture', art: 'blade', uses: ['merc', 'torture'] },
  green: { title: 'Shield / Bodyguard / Healing', short: 'Shield', mini: 'Shield · Guard · Rescue · Heal', art: 'wall', uses: ['shield', 'bodyguard', 'rescue', 'heal'] },
};

// 10 Special cards. Only 3 have text in the provided rules; the other 7 are placeholders and are NOT dealt.
export const SPECIALS = [
  { key: 'prisonbreak', title: 'Prison Break', art: 'key', uses: ['prisonbreak'], value: 0 },
  { key: 'escape', title: 'Daring Daylight Escape', short: 'Daylight Escape', art: 'horse', uses: ['escape'], value: 10 },
  { key: 'armour', title: 'Reach Armour', art: 'armour', uses: ['armour'], value: 0 },
  ...[4, 5, 6, 7, 8, 9, 10].map(n => ({ key: 'unknown' + n, title: `Special #${n}`, art: 'unknown', uses: [], value: 0, unknown: true })),
];

// Ace = 14 and beats any number. The 13 values per colour are [P]: 2–13 + Ace.
export const ACE = 14;
export function buildDeck(specials = true) {
  const cards = [];
  Object.keys(COLOURS).forEach(suit => {
    for (let v = 2; v <= ACE; v++) cards.push({ id: `${suit}${v}`, suit, value: v });
  });
  if (specials) SPECIALS.filter(sp => !sp.unknown).forEach(sp => cards.push({ id: 'sp-' + sp.key, suit: 'special', special: sp.key, value: sp.value }));
  return cards;
}
export const cardInfo = c => (c.special ? SPECIALS.find(sp => sp.key === c.special) : COLOURS[c.suit]);
export const usesOf = c => cardInfo(c).uses;
export const label = v => (v === ACE ? 'A' : v ? String(v) : '★');
