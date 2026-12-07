#!/usr/bin/env node
// Autonomous test loop: test → simulate → analyze → fix → re-run, until a clean pass or a real decision is needed.
//   node sim/loop.js            one autonomous run (writes SIM_REPORT.md)
//   node sim/loop.js --watch    re-run automatically whenever src/, tests/ or sim/ change
//   flags: --no-agent  --no-ui  --games N (per config)  --max N (iterations)
//   node sim/loop.js --repro 3,5,1,SEED   replay one game (players,chars,specials 1/0,seed) and print its log tail
import { readFileSync, writeFileSync, appendFileSync, existsSync, watch, unlinkSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { runTests, runSims, runTournament, findings, tune } from './analyze.js';
import { PRESETS } from './strategies.js';
import { PARAMS } from '../src/ai-params.js';
import { runGame } from './harness.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const at = f => join(ROOT, f);
const args = process.argv.slice(2);
const flag = f => args.includes(f);
const opt = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
const cfg = JSON.parse(readFileSync(at('sim/config.json'), 'utf8'));
cfg.gamesPerConfig = +opt('--games', cfg.gamesPerConfig);
const MAX = +opt('--max', cfg.maxIterations);
const RULE_FILES = ['src/data.js', 'RULES.md'];
const EXIT = { CLEAN: 0, NEEDS_FIX: 2, NEEDS_DECISION: 3, MAX_ITERATIONS: 4 };
const pct = x => `${Math.round(x * 1000) / 10}%`;
const say = m => console.log(`[sim-loop] ${m}`);

if (flag('--repro')) {
  const [players, chars, specials, seed] = opt('--repro', '').split(',').map(Number);
  console.log(JSON.stringify(runGame({ players, chars, specials: !!specials, seed }), (k, v) => (v instanceof Set ? [...v] : v), 2));
  process.exit(0);
}

const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
const hashRules = () => createHash('sha1').update(RULE_FILES.map(f => readFileSync(at(f), 'utf8')).join('\0')).digest('hex');

// ---------- optional pieces ----------
function agentAvailable() {
  if (flag('--no-agent') || process.env.SIM_AGENT === 'off') return false;
  return spawnSync('claude', ['--version'], { encoding: 'utf8' }).status === 0;
}
function runAgent(report) {
  const prompt = `You are the fixer in the autonomous sim loop for The Queen's Assassin. Follow CLAUDE.md.
SIM_REPORT.md lists BUG findings (crash / rule-break / stuck turn / failing test). Fix their root cause in the code.
Reproduce a failing game with: node sim/loop.js --repro PLAYERS,CHARS,SPECIALS(1/0),SEED
Do NOT change game rules: never edit src/data.js values or RULES.md. If the only fix is a rule change, write the question to SIM_DECISION.md and stop.
Run npm test before finishing. Findings:\n${report}`;
  const r = spawnSync('claude', ['-p', prompt, '--permission-mode', 'acceptEdits', '--allowedTools', 'Read,Edit,Write,Grep,Glob,Bash(npm test*),Bash(node *)', '--max-turns', '40'],
    { cwd: ROOT, encoding: 'utf8', timeout: 20 * 60 * 1000 });
  const out = (r.stdout || '') + (r.stderr || '');
  return { ok: r.status === 0 && !/authentication|not signed in|api key/i.test(out), out: out.slice(-1500) };
}
function uiAvailable() {
  if (flag('--no-ui') || flag('--watch')) return false;
  return spawnSync('python3', ['-c', 'import playwright'], { encoding: 'utf8' }).status === 0;
}
async function runUi() {
  const server = spawn('python3', ['-m', 'http.server', '8080'], { cwd: ROOT, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 1200));
  const r = spawnSync('python3', ['tests/ui_check.py', '/tmp/sim-loop-ui'], { cwd: ROOT, encoding: 'utf8', timeout: 15 * 60 * 1000 });
  server.kill();
  const last = (r.stdout || '').trim().split('\n').pop() || r.stderr;
  return { ok: r.status === 0 && last.startsWith('OK'), detail: last.slice(0, 400) };
}

// ---------- one pass ----------
async function pass(withUi) {
  const t0 = Date.now();
  say('tests…'); const tests = runTests();
  say(`tests ${tests.pass}/${tests.tests}. simulating ${cfg.gamesPerConfig * 12} games…`); const sims = runSims(cfg);
  say(`sims done in ${sims.ms} ms. tournament…`); const tour = runTournament(cfg);
  const ui = withUi ? (say('phone UI check…'), await runUi()) : null;
  const run = { tests, sims, tour, ui, ms: Date.now() - t0 };
  run.findings = findings(run, cfg);
  return run;
}

// ---------- report ----------
function report(state) {
  const { run, iterations, status, next } = state;
  const commit = git('rev-parse', '--short', 'HEAD'), dirty = git('status', '--porcelain', 'src', 'tests', 'sim') ? ' + uncommitted changes' : '';
  const L = [];
  L.push(`# SIM_REPORT`, '', `**Status: ${status}** · ${new Date().toISOString().replace('T', ' ').slice(0, 16)} UTC · commit \`${commit}\`${dirty}`, '');
  L.push(`> ${next}`, '');
  L.push(`## This run`, '', '| # | Tests | Games | Failed games | Findings | Action |', '|---|---|---|---|---|---|');
  iterations.forEach(it => L.push(`| ${it.n} | ${it.tests} | ${it.games} | ${it.failed} | ${it.codes || '—'} | ${it.action} |`));
  L.push('', `## Tests`, '', `${run.tests.pass}/${run.tests.tests} passing${run.tests.failed.length ? ' — failing: ' + run.tests.failed.join('; ') : ''}.`);
  if (run.ui) L.push('', `Phone UI check: ${run.ui.ok ? 'pass' : 'FAIL'} (${run.ui.detail})`);
  L.push('', `## AI-vs-AI simulation (${run.sims.games} games, ${(run.sims.ms / 1000).toFixed(1)} s)`, '',
    '| Setup | Games | Crashed / broke / stuck | No winner | Turns per player p10 / median / p90 | Discard turns (slowest 10% / all) | Guarded at end (slowest 10%) | Seat wins | First player wins |', '|---|---|---|---|---|---|---|---|---|');
  run.sims.rows.forEach(r => L.push(`| ${r.key} | ${r.games} | ${r.failed} | ${r.stalemates} | ${r.p10.toFixed(1)} / ${r.median.toFixed(1)} / ${r.p90.toFixed(1)} | ${pct(r.longDiscard)} / ${pct(r.allDiscard)} | ${pct(r.longGuarded)} | ${r.seatWin.map(pct).join(' / ')} | ${pct(r.firstWin)} |`));
  L.push('', `Rule paths used: ${run.sims.seen.length}.`);
  L.push('', `## Strategy tournament (2 players, ${cfg.tournament.games} games per pairing, seats mirrored)`, '', 'Win rate of the row strategy against the column strategy.', '');
  const names = Object.keys(run.tour.matrix);
  L.push(`| | ${names.join(' | ')} | random |`, `|---|${names.map(() => '---').join('|')}|---|`);
  names.forEach(a => L.push(`| **${a}** | ${names.map(b => (a === b ? '—' : pct(run.tour.matrix[a][b]))).join(' | ')} | ${a === 'baseline' ? pct(run.tour.vs.random) : ''} |`));
  L.push('', `## Findings`, '');
  if (!run.findings.length) L.push('None — clean pass.');
  run.findings.forEach(f => L.push(`- **[${f.kind.toUpperCase()}] ${f.title}**${f.detail ? ' — ' + f.detail.replace(/\n/g, '<br>') : ''}`));
  if (state.tuneLog.length) {
    L.push('', `## AI tuning (rules untouched)`, '');
    state.tuneLog.forEach(t => L.push(`- Iteration ${t.n}, goal **${t.goal}**: best of ${t.tried.length} candidates was **${t.best.name}** — ${pct(t.best.two)} (2p) / ${pct(t.best.four)} (4p, fair 25%) against the previous AI${t.goal === 'length' ? `, self-play p90 ${t.baseLen.p90.toFixed(0)} → ${t.best.len.p90.toFixed(0)} turns per player` : ''} → ${t.adopt ? 'adopted into src/ai-params.js' : 'not good enough, kept the current AI'}.`));
  }
  L.push('', `## Current AI weights (src/ai-params.js)`, '', '```json', JSON.stringify(PARAMS), '```', '');
  L.push(`## Thresholds (sim/config.json)`, '', '```json', JSON.stringify(cfg.thresholds), '```', '');
  writeFileSync(at('SIM_REPORT.md'), L.join('\n'));
  appendFileSync(at('sim/history.jsonl'), JSON.stringify({ at: new Date().toISOString(), commit: commit + (dirty ? '+' : ''), status, iterations: iterations.length, games: run.sims.games, failedGames: run.sims.errors.length, tests: `${run.tests.pass}/${run.tests.tests}`, findings: run.findings.map(f => f.code) }) + '\n');
}

function writeParams(p, note) {
  Object.assign(PARAMS, p);
  const body = readFileSync(at('src/ai-params.js'), 'utf8');
  const head = body.slice(0, body.indexOf('export const PARAMS'));
  const lines = Object.entries(PARAMS).map(([k, v]) => `  ${k}: ${v},`).join('\n');
  writeFileSync(at('src/ai-params.js'), `${head.replace(/\/\/ Last tuned:.*\n/, '')}// Last tuned: ${note}\nexport const PARAMS = {\n${lines}\n};\n`);
}

// ---------- the loop ----------
async function loop() {
  const withUi = uiAvailable(), agent = agentAvailable();
  say(`start · agent fixer: ${agent ? 'claude CLI' : 'off'} · phone UI check: ${withUi ? 'on' : 'off'} · max ${MAX} iterations`);
  const state = { iterations: [], tuneLog: [], balanceTries: {} };
  if (existsSync(at('SIM_DECISION.md'))) unlinkSync(at('SIM_DECISION.md'));
  for (let n = 1; n <= MAX; n++) {
    say(`— iteration ${n} —`);
    const run = await pass(withUi);
    const F = run.findings, it = { n, tests: `${run.tests.pass}/${run.tests.tests}`, games: run.sims.games, failed: run.sims.errors.length, codes: Object.entries(F.reduce((m, f) => ((m[f.code] = (m[f.code] || 0) + 1), m), {})).map(([c, k]) => (k > 1 ? `${c} ×${k}` : c)).join(', ') };
    state.iterations.push(it); state.run = run;
    const finish = (status, next) => { it.action = 'stop'; state.status = status; state.next = next; report(state); say(`${status}: ${next}`); return EXIT[status]; };

    if (!F.length) return finish('CLEAN', `Clean pass: ${run.tests.pass} tests, ${run.sims.games} games, no crashes, rule breaks, stuck turns, unwinnable games or balance flags.`);

    const bugs = F.filter(f => f.kind === 'bug');
    if (bugs.length) {
      if (!agent) return finish('NEEDS_FIX', `Code bug(s) found and no fixer agent is available here. Fix them (or run this loop inside signed-in Claude Code), then re-run. Repro: \`node sim/loop.js --repro P,C,S,SEED\`.`);
      it.action = 'agent fix'; state.status = 'FIXING'; state.next = 'The Claude Code agent is fixing the bugs below; the loop re-runs afterwards.';
      report(state);
      const before = hashRules();
      const a = runAgent(bugs.map(b => `- ${b.title}: ${b.detail}`).join('\n'));
      if (!a.ok) return finish('NEEDS_FIX', `The fixer agent could not run (${a.out.split('\n').pop()}). Fix the bugs by hand and re-run.`);
      if (hashRules() !== before) return finish('NEEDS_DECISION', `The fixer changed a rules file (${RULE_FILES.join(' or ')}). Review that diff — rule changes need your OK.`);
      if (existsSync(at('SIM_DECISION.md'))) return finish('NEEDS_DECISION', `The fixer says the bug needs a rule decision: see SIM_DECISION.md.`);
      continue;
    }

    // AI problems are always auto-tuned. Balance problems get a few tuning attempts, then go to the user.
    const balance = F.filter(f => f.kind === 'balance');
    new Set(balance.map(f => f.code)).forEach(code => (state.balanceTries[code] = (state.balanceTries[code] || 0) + 1));
    const exhausted = balance.filter(f => state.balanceTries[f.code] > cfg.tune.balanceAttempts);
    const wantTune = F.some(f => f.kind === 'ai') || balance.some(f => state.balanceTries[f.code] <= cfg.tune.balanceAttempts);
    if (wantTune && !exhausted.length) {
      // Try the fixes that fit the findings: a stronger AI first if the AI was out-played, then shorter games if they drag.
      const goals = [];
      if (F.some(f => f.kind === 'ai')) goals.push('strength');
      if (F.some(f => f.code === 'too-long' || f.code === 'unwinnable')) goals.push('length');
      if (!goals.length) goals.push('strength');
      let adopted = null;
      for (const goal of goals) {
        say(`tuning the AI (goal: ${goal})…`);
        const t = tune(cfg, PARAMS, PRESETS, n, goal);
        state.tuneLog.push({ n, ...t });
        if (t.adopt) { adopted = t; break; }
      }
      if (adopted) {
        const t = adopted, why = t.goal === 'length' ? `long-game p90 ${t.baseLen.p90.toFixed(0)} → ${t.best.len.p90.toFixed(0)} turns/player` : 'stronger play';
        writeParams(t.best.params, `iteration ${n} (${why}), ${t.best.name}: ${pct(t.best.two)} vs previous AI (2p), ${pct(t.best.four)} (4p)`);
        it.action = `AI tuned for ${t.goal} (${t.best.name})`;
        continue;
      }
      if (!F.some(f => f.kind === 'balance')) return finish('NEEDS_DECISION', `AI tuning found nothing better, but these AI findings remain: ${F.map(f => f.title).join('; ')}. Decide whether to relax the thresholds in sim/config.json or add a new AI preset.`);
    }
    const left = F.filter(f => f.kind === 'balance');
    return finish('NEEDS_DECISION', `Balance problem(s) the AI tuning can't fix — these come from the rules or the thresholds, so they need your call: ${left.map(f => f.title).join('; ')}. No rules were changed.`);
  }
  state.status = 'MAX_ITERATIONS'; state.next = `Stopped after ${MAX} iterations without a clean pass — see findings.`;
  report(state); say(state.next);
  return EXIT.MAX_ITERATIONS;
}

if (flag('--watch')) {
  let busy = false, again = false, timer = null, quietUntil = 0;
  const go = async () => {
    if (busy) { again = true; return; }
    busy = true;
    const code = await loop();
    quietUntil = Date.now() + 2000; // ignore our own writes (ai-params, report)
    say(`exit ${code} — watching src/, tests/, sim/ for changes…`);
    busy = false;
    if (again) { again = false; go(); }
  };
  for (const dir of ['src', 'tests', 'sim']) watch(at(dir), { recursive: true }, (_, file) => {
    if (!file || file.endsWith('history.jsonl') || Date.now() < quietUntil || (busy && file.includes('ai-params'))) return;
    clearTimeout(timer); timer = setTimeout(go, 1500);
  });
  go();
} else {
  loop().then(code => process.exit(code));
}
