// Runs the test suite, the big AI-vs-AI sim and a strategy tournament, then turns the numbers into findings.
import { spawnSync } from 'node:child_process';
import { runGame } from './harness.js';
import { strategy, heuristic } from './strategies.js';

export const RULE_PATHS = ['capture', 'kill', 'decree', 'decreeTake', 'merc', 'torture', 'bodyguard', 'rescue', 'prisonbreak', 'escape', 'armour',
  'kill-round', 'rescue-round', 'block-capture', 'block-kill', 'block-torture', 'block-decree', 'block-capture-helper', 'pillage', 'judge-and-jury'];
export const OPPONENTS = ['aggressive', 'defensive', 'turtle', 'random'];

const pct = x => Math.round(x * 1000) / 10;
const avg = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const quant = (xs, q) => { const a = [...xs].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(q * a.length))] : 0; };

// Rule unit tests. (tests/sim.test.js is the quick smoke version of the big sim below, so the loop skips it:
// the big sim classifies stalls as balance problems instead of code bugs.)
export function runTests() {
  const r = spawnSync(process.execPath, ['--test', 'tests/rules.test.js'], { encoding: 'utf8' });
  const out = r.stdout + r.stderr;
  const num = k => +(out.match(new RegExp(`# ${k} (\\d+)`)) || [0, 0])[1];
  const failed = [...out.matchAll(/^not ok \d+ - (.+)$/gm)].map(m => m[1]);
  return { ok: r.status === 0, tests: num('tests'), pass: num('pass'), fail: num('fail'), failed };
}

export function runSims(cfg) {
  const t0 = Date.now(), rows = [], errors = [], seen = new Set();
  let i = 0;
  for (const players of cfg.configs.players) for (const chars of cfg.configs.chars) for (const specials of cfg.configs.specials) {
    const res = [];
    for (let g = 0; g < cfg.gamesPerConfig; g++) res.push(runGame({ players, chars, specials, seed: cfg.seedBase + 100000 * i + g }));
    i++;
    const ok = res.filter(r => r.ok);
    ok.forEach(r => r.seen.forEach(x => seen.add(x)));
    res.filter(r => !r.ok).forEach(r => errors.push(r));
    const seatWins = Array(players).fill(0);
    ok.forEach(r => seatWins[r.winner]++);
    const per = ok.map(r => r.perPlayer);
    rows.push({
      key: `${players}p ${chars}ch ${specials ? 'specials' : 'no-specials'}`, players, chars, specials,
      games: res.length, failed: res.length - ok.length, stalemates: ok.filter(r => r.stalemate).length,
      p10: quant(per, 0.1), median: quant(per, 0.5), p90: quant(per, 0.9),
      seatWin: seatWins.map(w => w / Math.max(1, ok.length)),
      firstWin: ok.filter(r => r.winner === r.first).length / Math.max(1, ok.length),
      // Why are the slowest 10% slow? Share of turns spent discarding, and how many Castle characters had Bodyguards at the end.
      longDiscard: avg(ok.filter(r => r.perPlayer >= quant(per, 0.9)).map(r => r.discardShare)),
      allDiscard: avg(ok.map(r => r.discardShare)),
      longGuarded: avg(ok.filter(r => r.perPlayer >= quant(per, 0.9)).map(r => r.guardedShare)),
    });
  }
  return { rows, errors, seen: [...seen], games: rows.reduce((a, r) => a + r.games, 0), ms: Date.now() - t0 };
}

// Head-to-head win rate of strategy A vs B, seats mirrored over the same seeds.
export function headToHead(A, B, { games, players = 2, chars = 5, specials = true }, seedBase) {
  let wins = 0, done = 0;
  for (let g = 0; g < games; g++) {
    const aSeat = g % players;
    const strategies = Array.from({ length: players }, (_, k) => (k === aSeat ? A : B));
    const r = runGame({ players, chars, specials, strategies, seed: seedBase + Math.floor(g / players) });
    if (!r.ok) continue;
    done++;
    if (r.winner === aSeat) wins++;
  }
  return done ? wins / done : 0;
}

export function runTournament(cfg) {
  const t = cfg.tournament, base = strategy('baseline'), vs = {};
  for (const name of OPPONENTS) vs[name] = headToHead(base, strategy(name), t, cfg.seedBase + 7);
  // Does any non-random strategy beat everyone else?
  const names = ['baseline', 'aggressive', 'defensive', 'turtle'], matrix = {};
  for (const a of names) {
    matrix[a] = {};
    for (const b of names) if (a !== b) matrix[a][b] = a === 'baseline' ? vs[b] : b === 'baseline' ? 1 - vs[a] : headToHead(strategy(a), strategy(b), { ...t, games: t.games / 2 }, cfg.seedBase + 11);
  }
  return { vs, matrix };
}

// kind: bug = code is wrong (crash, rule break, stuck, failing test)
//       ai = the AI can be improved (auto-tunable, never touches rules)
//       balance = game-level problem; the loop tries AI tuning first, then asks the user
export function findings(run, cfg) {
  const th = cfg.thresholds, out = [];
  const add = (kind, code, title, detail) => out.push({ kind, code, title, detail });
  if (!run.tests.ok) add('bug', 'tests-failing', `${run.tests.fail} test(s) failing`, run.tests.failed.join('; '));
  for (const type of ['crash', 'rule-break', 'stuck']) {
    const errs = run.sims.errors.filter(e => e.type === type);
    if (errs.length) add('bug', type, `${errs.length} game(s): ${type}`, errs.slice(0, 3).map(e => `seed ${e.seed} (${e.players}p ${e.chars}ch ${e.specials ? 'specials' : 'no-specials'}) turn ${e.turn}: ${e.message} ${e.where || ''}`).join('\n'));
  }
  if (run.ui && !run.ui.ok) add('bug', 'ui-check', 'Phone UI check failed', run.ui.detail);
  for (const r of run.sims.rows) {
    if (r.stalemates) add('balance', 'unwinnable', `${r.key}: ${r.stalemates} game(s) hit the turn limit (no winner)`, 'Games that never end on their own.');
    if (r.p10 < th.minTurnsPerPlayerP10) add('balance', 'too-short', `${r.key}: games too short`, `10% of games end within ${r.p10.toFixed(1)} turns per player (limit ${th.minTurnsPerPlayerP10}).`);
    if (r.p90 > th.maxTurnsPerPlayerP90) add('balance', 'too-long', `${r.key}: games too long`, `10% of games last over ${r.p90.toFixed(1)} turns per player (limit ${th.maxTurnsPerPlayerP90}); those games spend ${Math.round(r.longDiscard * 100)}% of turns discarding (all games ${Math.round(r.allDiscard * 100)}%) and end with ${Math.round(r.longGuarded * 100)}% of Castle characters behind Bodyguards.`);
    const fair = 1 / r.players, worst = Math.max(...r.seatWin.map(w => Math.abs(w - fair)));
    if (r.games >= 100 && worst > th.seatBias) add('balance', 'seat-bias', `${r.key}: seat bias`, `Seat win rates ${r.seatWin.map(pct).join('/')}% vs fair ${pct(fair)}%.`);
    if (r.games >= 100 && r.firstWin - fair > th.firstPlayerBias) add('balance', 'first-player', `${r.key}: first player wins too often`, `${pct(r.firstWin)}% vs fair ${pct(fair)}%.`);
  }
  const missing = RULE_PATHS.filter(x => !run.sims.seen.includes(x));
  if (missing.length) add('balance', 'unused-rule', 'Rule paths never used', missing.join(', '));
  const { vs, matrix } = run.tour;
  if (vs.random < th.baselineVsRandomMin) add('ai', 'weak-ai', 'Baseline AI barely beats random play', `${pct(vs.random)}% (want ≥ ${pct(th.baselineVsRandomMin)}%).`);
  for (const name of ['aggressive', 'defensive', 'turtle'])
    if (1 - vs[name] > th.beatsBaseline) add('ai', 'beaten-by-' + name, `"${name}" strategy beats the baseline AI`, `${pct(1 - vs[name])}% of 2-player games.`);
  for (const a of Object.keys(matrix)) {
    if (a === 'baseline') continue;
    const rates = Object.values(matrix[a]);
    if (rates.every(x => x > th.dominates)) add('balance', 'dominant-' + a, `"${a}" beats every other strategy`, `Win rates ${Object.entries(matrix[a]).map(([b, x]) => `${b} ${pct(x)}%`).join(', ')}.`);
  }
  return out;
}

// Games of one AI against itself: how long do they run? (turns per player)
export function selfPlayLength(params, cfg, seedBase, games = 200) {
  const A = heuristic('self', params), per = [];
  for (let g = 0; g < games; g++) {
    const r = runGame({ players: 2, chars: 5, specials: true, strategies: [A, A], seed: seedBase + g });
    if (r.ok) per.push(r.perPlayer);
  }
  return { median: quant(per, 0.5), p90: quant(per, 0.9) };
}

// Search for better AI weights. Never touches rules.
// goal 'strength': must beat the current AI. goal 'length': must shorten long games without getting weaker.
export function tune(cfg, PARAMS, presets, iter, goal = 'strength') {
  let seed = cfg.seedBase + 31 * iter;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const keys = Object.keys(PARAMS);
  const cands = Object.entries(presets).map(([name, p]) => ({ name: 'preset:' + name, params: { ...PARAMS, ...p } }));
  while (cands.length < cfg.tune.candidates) {
    const p = { ...PARAMS };
    for (const k of keys) if (rnd() < 0.5) p[k] = Math.round(PARAMS[k] * (0.6 + 0.8 * rnd()) * 100) / 100;
    cands.push({ name: 'mutation-' + cands.length, params: p });
  }
  const base = heuristic('baseline', {});
  const baseLen = selfPlayLength(PARAMS, cfg, cfg.seedBase + 3000 + iter);
  const tried = cands.map(c => {
    const A = heuristic(c.name, c.params);
    const two = headToHead(A, base, { games: cfg.tune.games, players: 2 }, cfg.seedBase + 1000 + iter);
    const four = headToHead(A, base, { games: cfg.tune.games, players: 4 }, cfg.seedBase + 2000 + iter);
    const len = goal === 'length' ? selfPlayLength(c.params, cfg, cfg.seedBase + 3000 + iter) : null;
    const score = goal === 'length' ? (two >= 0.47 && four >= 0.22 ? baseLen.p90 - len.p90 : -1e9) : two + (four - 0.25);
    return { ...c, two, four, len, score };
  }).sort((a, b) => b.score - a.score);
  const best = tried[0];
  const adopt = goal === 'length'
    ? best.score > 0 && best.len.p90 <= baseLen.p90 * 0.9
    : best.two >= cfg.tune.accept && best.four >= 0.22; // 4-player: not clearly worse than fair (25% ± noise)
  return { goal, baseLen, tried: tried.map(({ name, two, four, len }) => ({ name, two, four, len })), best, adopt };
}
