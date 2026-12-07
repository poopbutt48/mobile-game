#!/usr/bin/env node
// Claude Code Stop hook: every time Claude Code finishes a turn that changed src/, tests/ or sim/,
// run the autonomous sim loop. If it finds code bugs, exit 2 so Claude Code keeps working and fixes them.
// Clean pass or a decision for the user → let Claude Code stop. At most 5 forced fix rounds per session.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_ROUNDS = 5;
let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { /* no stdin */ }
const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' }).stdout || '';
const stamp = join(ROOT, '.git', 'sim-hook.json');
const state = existsSync(stamp) ? JSON.parse(readFileSync(stamp, 'utf8')) : {};

// Skip if nothing that the sims cover has changed since the last clean pass.
const finger = createHash('sha1').update(git('rev-parse', 'HEAD') + git('diff', 'HEAD', '--', 'src', 'tests', 'sim') + git('status', '--porcelain', 'src', 'tests', 'sim')).digest('hex');
if (state.clean === finger) process.exit(0);

const r = spawnSync(process.execPath, [join(ROOT, 'sim/loop.js'), '--no-agent', '--no-ui'], { cwd: ROOT, encoding: 'utf8' });
const summary = (r.stdout || '').split('\n').filter(l => /NEEDS_|CLEAN|MAX_ITER/.test(l)).pop() || 'see SIM_REPORT.md';
const save = () => writeFileSync(stamp, JSON.stringify(state));

if (r.status === 0) { state.clean = finger; save(); process.exit(0); }
if (r.status === 2) {
  const key = input.session_id || 'default';
  state.rounds = state.rounds || {};
  state.rounds[key] = (state.rounds[key] || 0) + 1;
  save();
  if (state.rounds[key] > MAX_ROUNDS) process.exit(0); // give up: leave it for the user
  const report = readFileSync(join(ROOT, 'SIM_REPORT.md'), 'utf8');
  const bugs = report.split('\n').filter(l => l.startsWith('- **[BUG]')).join('\n');
  process.stderr.write(`The autonomous sim loop found code bugs (round ${state.rounds[key]}/${MAX_ROUNDS}). Read SIM_REPORT.md, fix the root cause, and finish again — the loop re-runs automatically.
Do NOT change game rules (src/data.js values, RULES.md); if only a rule change would fix it, explain that to the user instead.
Repro a game: node sim/loop.js --repro PLAYERS,CHARS,SPECIALS(1/0),SEED
${bugs}\n`);
  process.exit(2);
}
// NEEDS_DECISION / MAX_ITERATIONS: the user has to decide; don't trap Claude Code in a loop.
process.stdout.write(`sim loop: ${summary}\n`);
process.exit(0);
