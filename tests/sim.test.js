// Smoke sim: 600 AI-vs-AI games must finish cleanly and use every rule path.
// The big autonomous run (thousands of games + balance checks) is `npm run loop`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runGame } from '../sim/harness.js';

const NEED = ['capture', 'kill', 'decree', 'decreeTake', 'merc', 'torture', 'bodyguard', 'rescue', 'prisonbreak', 'escape', 'armour',
  'kill-round', 'rescue-round', 'block-capture', 'block-kill', 'block-torture', 'block-decree', 'block-capture-helper', 'pillage', 'judge-and-jury'];

test('600 AI games finish with no crash, rule break, stuck turn or stalemate, and use every rule path', () => {
  const seen = new Set(), bad = [];
  for (const players of [2, 3, 4]) for (const chars of [3, 5]) for (const specials of [true, false])
    for (let i = 0; i < 50; i++) {
      const r = runGame({ players, chars, specials, seed: 9000 * players + 31 * chars + (specials ? 7 : 0) + i });
      if (!r.ok) bad.push(r); else { if (r.stalemate) bad.push({ ...r, type: 'stalemate' }); r.seen.forEach(x => seen.add(x)); }
    }
  assert.deepEqual(bad.map(b => `${b.type} seed ${b.seed}: ${b.message || ''}`), []);
  assert.deepEqual(NEED.filter(x => !seen.has(x)), [], 'rule paths never used');
});
