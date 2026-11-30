// Card + character data. Values marked PROVISIONAL are digital-v0 choices,
// not taken from the printed rulebook (see RULES.md).

export const KINGDOMS = [
  { name: 'Crimson', color: '#b8383b' },
  { name: 'Cobalt', color: '#3a6fc4' },
  { name: 'Verdant', color: '#3f9a5a' },
  { name: 'Amber', color: '#c98a2b' },
];

// Character portraits (5). worth = AI priority only.
export const CHARACTERS = {
  King: { worth: 5, text: 'Bribe +3 while in your Castle. In a Dungeon, survives the first Torture.' },
  Queen: { worth: 4, text: 'While in your Castle, every Castle defense +1.' },
  Priest: { worth: 3, text: 'Rescue +2 while in your Castle. Defense +3 in the King\'s Reach.' },
  General: { worth: 4, text: 'Capture, Exile, Assassinate and Ambush +2 while in your Castle. Defense +3 vs Torture.' },
  Knight: { worth: 3, text: 'Castle defense +2 vs Assassinate. Takes the King\'s place if the King falls in the Castle.' },
};
export const CHAR_ORDER = ['King', 'Queen', 'Priest', 'General', 'Knight'];

// Actions. kind: attack = target may react; self = no reaction; react = only when defending.
export const ACTIONS = {
  capture: { name: 'Capture', kind: 'attack', text: 'Take a rival Castle character into your Dungeon.' },
  exile: { name: 'Exile', kind: 'attack', text: 'Drive a rival Castle character into the King\'s Reach.' },
  torture: { name: 'Torture', kind: 'attack', text: 'Send a prisoner in your Dungeon to the Graveyard.' },
  assassinate: { name: 'Assassinate', kind: 'attack', text: 'Send a rival Castle character to the Graveyard. Attack −3.' },
  ambush: { name: 'Ambush', kind: 'attack', text: 'Send a rival character in the King\'s Reach to the Graveyard.' },
  release: { name: 'Release', kind: 'attack', text: 'Free your character from a rival Dungeon.' },
  bribe: { name: 'Bribe', kind: 'attack', text: 'Free your character from a rival Dungeon. +3 if your King is home.' },
  rescue: { name: 'Rescue', kind: 'self', text: 'Bring your character home from the Reach. Also stops Capture or Exile.' },
  shield: { name: 'Shield', kind: 'self', text: 'Shield a Castle character. The shield breaks the next attack on it.' },
  defend: { name: 'Defend', kind: 'react', text: 'Stop any attack of equal or lower value.' },
};

// 8 action-card scenes, each offering two actions (player picks one).
export const SCENES = [
  { key: 'raid', title: 'Night Raid', actions: ['capture', 'exile'] },
  { key: 'rack', title: 'The Rack', actions: ['torture', 'capture'] },
  { key: 'key', title: 'The Iron Key', actions: ['release', 'rescue'] },
  { key: 'gold', title: 'Jailer\'s Gold', actions: ['bribe', 'shield'] },
  { key: 'wall', title: 'Shield Wall', actions: ['shield', 'defend'] },
  { key: 'hunt', title: 'The Hunt', actions: ['ambush', 'exile'] },
  { key: 'guard', title: 'Royal Guard', actions: ['defend', 'rescue'] },
  { key: 'blade', title: 'The Assassin', actions: ['assassinate', 'torture'] },
];

// 52 game cards: 4 suits x (2..13, Ace). Ace (14) beats any number. PROVISIONAL.
export const SUITS = ['grey', 'blue', 'green', 'brown'];
export const ACE = 14;
export function buildDeck() {
  const cards = [];
  let i = 0;
  SUITS.forEach((suit, s) => {
    for (let v = 2; v <= ACE; v++) {
      cards.push({ id: 'c' + i, suit, value: v, scene: (v + s * 3) % SCENES.length });
      i++;
    }
  });
  return cards;
}
export const label = v => (v === ACE ? 'A' : String(v));
