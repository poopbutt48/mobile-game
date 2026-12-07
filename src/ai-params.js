// AI weights. The sim loop (sim/loop.js) may rewrite this file when a tuned AI plays measurably better
// or keeps games from dragging. Changing these never changes the game rules — only how the AI chooses moves.
export const PARAMS = {
  attack: 1,        // multiplier on Capture / Kill / Torture / Decree-take scores
  rescue: 1,        // multiplier on Rescue
  guard: 1,         // multiplier on Bodyguard
  decree: 1,        // multiplier on freeing your own prisoners
  special: 1,       // multiplier on Prison Break / Escape / Armour
  threshold: 0.6,   // a move must score above this, otherwise discard
  leaderBonus: 0.4, // extra score for hitting the kingdom with most living characters
  cardCost: 0.03,   // cost per card value of spending an attack card
  helpMax: 8,       // highest card spent helping another kingdom defend (kills/tortures: always if stronger)
  discardMax: 2,    // most cards thrown away on a discard turn
  keepDefence: 5,   // Shield/Bribe-type cards kept when discarding (best first)
};
