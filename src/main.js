// UI: rendering, touch input, turn loop.
import { ACTIONS, REACH_ACTIONS, CHARACTERS, CHAR_ORDER, KINGDOMS, COLOURS, SPECIALS, ACE, cardInfo, usesOf, label } from './data.js';
import { createGame, play, respond, pass, discard, setDirection, targets, attackValue, reactOptions, legalMoves, actor, who, charName } from './engine.js';
import { chooseTurn, chooseReaction } from './ai.js';
import { SCENE_ART, portrait } from './art.js';

const $ = sel => document.querySelector(sel);
const ME = 0;
const AI_DELAY = 850;
let S = null, ui = { mode: 'idle' }, settings = { opps: 2, chars: 5, specials: true }, watching = false;

// ---------- card + token markup ----------
const pcache = {};
const face = (type, color) => (pcache[type + color] ??= portrait(type, color));
const aceText = v => (v === ACE ? 'Ace' : v);

function cardHTML(card, { full = false, w } = {}) {
  const info = cardInfo(card), v = info.unknown ? '?' : label(card.value), uses = info.uses;
  const rules = info.unknown ? `<p>Text not in the provided rules — placeholder, not dealt.</p>`
    : full ? uses.map(a => `<p><b>${ACTIONS[a].name}</b> — ${ACTIONS[a].text}</p>`).join('')
      : `<b>${info.mini || info.title}</b>`;
  return `<div class="card ${card.suit}" data-card="${card.id}" ${w ? `style="--w:${w}px"` : ''}>
    <div class="chip tl">${v}</div><div class="title">${full ? info.title : info.short || info.title}</div>
    <div class="art">${SCENE_ART[info.art]}</div><div class="rules">${rules}</div><div class="chip br">${v}</div></div>`;
}
function charCardHTML(type, color, w) {
  return `<div class="card char" style="--w:${w}px;--suit:${color}">
    <div class="chip tl">♛</div><div class="title">The ${type}</div>
    <div class="art">${face(type, color)}</div><div class="kind">Character</div>
    <div class="rules"><p>${CHARACTERS[type].text}</p></div></div>`;
}
function tok(c, tgt) {
  const col = S.players[c.owner].color;
  const badge = c.guard ? `🛡${label(S.cards[c.guard].value)}` : (c.armour ? '⛨' : '') + (c.horse ? '🐎' : '');
  return `<div class="tok ${tgt.has(c.id) ? 'target' : ''}" data-char="${c.id}" style="--k:${col}" title="${charName(S, c)}">
    ${face(c.type, col)}${badge ? `<span class="sh">${badge}</span>` : ''}</div>`;
}

// Seats clockwise from you: bottom, left, top, right (player order).
const SEATS = { 2: ['b', 't'], 3: ['b', 'l', 't'], 4: ['b', 'l', 't', 'r'] };
const seatOf = p => SEATS[S.players.length][(p - ME + S.players.length) % S.players.length];

function boardHTML(tgt) {
  const toks = f => `<div class="tokens">${S.chars.filter(f).map(c => tok(c, tgt)).join('')}</div>`;
  let reach = '';
  const now = S.winner === null ? actor(S) : -1;
  const seats = S.players.map((pl, p) => {
    const s = seatOf(p), st = `--k:${pl.color}`, out = pl.out ? 'out' : '';
    reach += `<div class="rz ${s}" style="${st}">${toks(c => c.owner === p && c.loc === 'reach')}</div>`;
    return `<div class="zone dun ${out}" data-label="Dungeon" style="grid-area:${s}d;${st}">${toks(c => c.loc === 'dungeon' && c.holder === p)}</div>
      <div class="zone cas ${out}" data-label="Castle" style="grid-area:${s}c;${st}">${toks(c => c.owner === p && c.loc === 'castle')}</div>
      <div class="corner ${now === p ? 'active' : ''} ${out}" style="grid-area:${s}g;${st}">
        <b>${p === ME ? 'You' : pl.kingdom}</b><span>✋${pl.hand.length}${pl.out ? ' · fallen' : ''}</span>
        ${toks(c => c.loc === 'grave' && c.holder === p)}</div>`;
  }).join('');
  return seats + `<div class="mid"><span class="wm">King's Reach</span>${reach}</div>`;
}

// Size tokens so each group fills its area without overflowing.
function fitTokens() {
  document.querySelectorAll('#board .tokens').forEach(el => {
    const n = el.children.length;
    if (!n) return;
    const W = el.clientWidth, H = el.clientHeight, g = 3;
    let best = 0;
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      best = Math.max(best, Math.min((W - (cols - 1) * g) / cols, (H - (rows - 1) * g) / rows));
    }
    el.style.setProperty('--s', Math.floor(Math.min(best, el.closest('.corner') ? 26 : 50)) + 'px');
  });
}

// ---------- render ----------
const myTurn = () => S && S.winner === null && !S.pending && !S.needDir && actor(S) === ME && !S.players[ME].out;

function render() {
  const tgt = new Set(ui.mode === 'target' ? targets(S, ME, ui.action, S.cards[ui.card]).map(c => c.id) : []);
  $('#turn').textContent = S.winner !== null ? 'Game over' : S.reachRound ? 'Reach round' : myTurn() ? 'Your turn' : `${who(S, actor(S))}'s turn`;
  $('#board').innerHTML = boardHTML(tgt);
  fitTokens();
  renderStatus();
  renderHand();
}

// Message + buttons sit in the middle of the table (King's Reach).
function renderStatus() {
  const say = document.createElement('div'); say.className = 'say';
  const msg = document.createElement('div'), ctl = document.createElement('div');
  ctl.className = 'ctl';
  if (ui.mode === 'target') {
    const card = S.cards[ui.card], a = ACTIONS[ui.action];
    msg.innerHTML = `<b>${a.name}</b> — tap a glowing character${a.kind === 'attack' ? ` (attack ${aceText(attackValue(S, ME, card, ui.action))})` : ''}`;
    ctl.append(btn('Cancel', () => setMode({ mode: 'idle' })));
  } else if (ui.mode === 'discard') {
    msg.textContent = 'Pick cards to discard';
    ctl.append(btn(`Discard ${ui.sel.size}`, () => { discard(S, [...ui.sel]); setMode({ mode: 'idle' }); step(); }, 'primary', !ui.sel.size));
    ctl.append(btn('Cancel', () => setMode({ mode: 'idle' })));
  } else if (myTurn() && S.reachRound) {
    msg.innerHTML = '<b>Prison Break!</b> Play a Reach card (Kill, Rescue, Armour, Escape) or pass.';
    ctl.append(btn('Pass', () => { pass(S); step(); }));
  } else {
    msg.innerHTML = S.log[S.log.length - 1] || '';
    if (myTurn()) ctl.append(btn('Discard', () => setMode({ mode: 'discard', sel: new Set() })));
  }
  say.append(msg);
  if (ctl.children.length) say.append(ctl);
  $('#board .mid').append(say);
}

// One compact row; cards overlap when they don't fit side by side.
function renderHand() {
  const el = $('#hand'), ids = S.players[ME].hand, n = ids.length || 1;
  const W = el.clientWidth, H = el.clientHeight - 6, gap = 4;
  const w = Math.floor(Math.min(H * 5 / 7, 110));
  const step = n > 1 && n * w + (n - 1) * gap > W ? (W - w) / (n - 1) : w + gap;
  el.classList.toggle('waiting', !myTurn());
  const can = new Set(S.pending?.responder === ME ? reactOptions(S, ME).filter(o => o.enough).map(o => o.id) : []);
  el.innerHTML = ids.map(id => cardHTML(S.cards[id], { w })).join('');
  el.querySelectorAll('.card').forEach((c, i) => {
    if (i) c.style.marginLeft = `${Math.floor(step - w)}px`;
    if (ui.sel?.has(c.dataset.card) && ui.mode === 'discard') c.classList.add('sel');
    if (can.has(c.dataset.card)) c.classList.add('can');
  });
}

function btn(text, fn, cls = '', disabled = false) {
  const b = document.createElement('button');
  b.innerHTML = text; b.className = cls; b.disabled = disabled;
  b.onclick = e => { e.stopPropagation(); fn(); };
  return b;
}
function setMode(m) { ui = m; render(); }

// ---------- modals ----------
function modal(build) {
  const sh = $('#sheet'); sh.innerHTML = '';
  build(sh);
  $('#modal').hidden = false;
}
const closeModal = () => { $('#modal').hidden = true; };
const row = (...bs) => { const r = document.createElement('div'); r.className = 'row'; r.append(...bs); return r; };
const html = h => { const d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild || d; };

function cardModal(id) {
  const card = S.cards[id];
  const w = Math.min(250, window.innerWidth * 0.62, (window.innerHeight * 0.5) * 5 / 7);
  modal(sh => {
    sh.append(html(`<div class="big">${cardHTML(card, { full: true, w })}</div>`));
    if (!myTurn()) { sh.append(row(btn('Close', closeModal))); return; }
    const moves = legalMoves(S, ME).filter(m => m.card === id);
    const acts = usesOf(card).map(a => {
      const A = ACTIONS[a];
      if (A.kind === 'react') return btn(`${A.name}<br><small>when defending</small>`, () => {}, '', true);
      if (S.reachRound && !REACH_ACTIONS.includes(a)) return btn(`${A.name}<br><small>not in Reach round</small>`, () => {}, '', true);
      const n = moves.filter(m => m.action === a).length;
      if (!n) return btn(`${A.name}<br><small>no targets</small>`, () => {}, '', true);
      if (a === 'prisonbreak') return btn(A.name, () => { closeModal(); play(S, { card: id, action: a, target: null }); step(); }, 'primary');
      return btn(A.name, () => { closeModal(); setMode({ mode: 'target', card: id, action: a }); }, 'primary');
    });
    sh.append(row(...acts));
    const close = btn('Close', closeModal);
    sh.append(S.reachRound ? row(close) : row(btn('Discard…', () => { closeModal(); setMode({ mode: 'discard', sel: new Set([id]) }); }), close));
  });
}

// You are asked to block — as the defender, or as another player who may help.
function responseModal() {
  const pd = S.pending, c = S.chars.find(x => x.id === pd.target), card = S.cards[pd.card];
  const counter = ACTIONS[ACTIONS[pd.action].counter];
  const opts = reactOptions(S, ME).filter(o => o.enough).sort((a, b) => a.value - b.value);
  const helping = pd.primary !== ME;
  const w = Math.min(92, window.innerWidth / 4.4);
  modal(sh => {
    sh.append(html(`<h2>${helping ? '🛡 Help defend?' : `⚔ ${who(S, pd.attacker)} attacks!`}</h2>`));
    sh.append(html(`<div>${who(S, pd.attacker)}: <b>${ACTIONS[pd.action].name} ${label(card.value)}</b> on ${charName(S, c)}${pd.av !== card.value ? ` (attack ${pd.av})` : ''}. A <b>${counter.name}</b> of ${pd.ace ? 'Ace' : pd.av} or higher blocks it.</div>`));
    const box = document.createElement('div'); box.className = 'cards';
    opts.forEach(o => {
      const d = html(`<div class="opt">${cardHTML(S.cards[o.id], { w })}</div>`);
      d.append(btn(`${counter.name} ${label(o.value)}`, () => resolve(o.id), 'primary'));
      box.append(d);
    });
    sh.append(box);
    sh.append(row(btn(helping ? 'Stay out of it' : 'Let it happen', () => resolve(null))));
  });
}
function resolve(id) { closeModal(); respond(S, id); step(); }

function directionModal() {
  modal(sh => {
    sh.append(html('<h2>You draw highest — you go first</h2>'));
    sh.append(html(`<div>${S.log[S.log.length - 1]}</div><div>Choose the direction of play:</div>`));
    const go = d => { setDirection(S, d); closeModal(); step(); };
    sh.append(row(btn('↻ Clockwise', () => go(1), 'primary'), btn('↺ Counter-clockwise', () => go(-1), 'primary')));
  });
}

function setupModal() {
  modal(sh => {
    sh.append(html(`<h2>The Queen's Assassin</h2>`));
    sh.append(html(`<div class="help">Last kingdom standing wins. Capture rivals into your Dungeon, torture them, hunt them in the King's Reach — and keep your own alive.</div>`));
    const seg = (key, vals, names = vals) => {
      const d = document.createElement('div'); d.className = 'seg';
      vals.forEach((v, i) => d.append(btn(String(names[i]), () => { settings[key] = v; setupModal(); }, settings[key] === v ? 'on' : '')));
      return d;
    };
    const f1 = html('<div class="field"><span>AI opponents</span></div>'); f1.append(seg('opps', [1, 2, 3]));
    const f2 = html('<div class="field"><span>Characters each</span></div>'); f2.append(seg('chars', [3, 4, 5]));
    const f3 = html('<div class="field"><span>Special cards</span></div>'); f3.append(seg('specials', [true, false], ['On', 'Off']));
    sh.append(f1, f2, f3);
    sh.append(row(btn('How to play', () => helpModal(setupModal)), btn('Start', newGame, 'primary')));
  });
}

function helpModal(back = closeModal, tab = 'rules') {
  modal(sh => {
    sh.append(row(btn('Rules', () => helpModal(back, 'rules'), tab === 'rules' ? 'primary' : ''), btn('Cards', () => helpModal(back, 'cards'), tab === 'cards' ? 'primary' : '')));
    if (tab === 'rules') {
      sh.append(html(`<div class="help log">
        <div><b>Goal.</b> Last kingdom standing. A character is alive in a Castle, a Dungeon or the King's Reach.</div>
        <div><b>Your turn.</b> Play one card (tap it, pick a use, tap a glowing target) — or discard any number and draw that many. You draw as soon as you play.</div>
        <div><b>Defending.</b> The defender <i>or any other player</i> may block with an equal or higher card: Shield vs Capture, Healing vs Kill, Mercenary vs King's Decree, Bribe vs Torture. Ace beats any number.</div>
        <div><b>Grey</b> Capture from a Castle / Kill in the Reach. <b>Brown</b> King's Decree frees a prisoner into the Reach (or into your Dungeon) / Bribe. <b>Blue</b> Mercenary removes a Bodyguard (unblockable) / Torture your prisoner. <b>Green</b> Shield / Bodyguard under a Castle character / Rescue from the Reach (any value, unblockable) / Healing.</div>
        <div><b>Death.</b> Killer draws +1 (max 7), victim discards 1 (min 3). A fallen player's prisoners go to whoever finished them (Judge and Jury) and their hand is pillaged.</div>
        <div><b>Specials.</b> Prison Break, Daring Daylight Escape, Reach Armour. 7 more exist but their text wasn't provided.</div>
        <div style="color:var(--dim)">v0.2 — from the official rules text. Unknowns are marked in RULES.md.</div></div>`));
    } else {
      const w = Math.min(92, (Math.min(window.innerWidth, 420) - 60) / 4);
      const samples = [...Object.keys(COLOURS).map(suit => ({ id: suit, suit, value: ACE })),
        ...SPECIALS.slice(0, 4).map(sp => ({ id: sp.key, suit: 'special', special: sp.key, value: sp.value }))];
      sh.append(html(`<div class="gallery">${samples.map(c => cardHTML(c, { w })).join('')}${CHAR_ORDER.map(t => charCardHTML(t, KINGDOMS[0].color, w)).join('')}</div>`));
      sh.append(html('<div style="font-size:12px;color:var(--dim)">Specials #4–#10: text not provided, not dealt. Tap a card in your hand to read it full size.</div>'));
    }
    sh.append(row(btn('Back', back)));
  });
}

function logModal() {
  modal(sh => {
    sh.append(html('<h2>Battle log</h2>'));
    const l = html(`<div class="log">${S.log.map(x => `<div>${x}</div>`).join('')}</div>`);
    sh.append(l);
    sh.append(row(btn('Rules', () => helpModal(logModal)), btn('New game', setupModal), btn('Close', closeModal)));
    setTimeout(() => (l.scrollTop = l.scrollHeight));
  });
}

function endModal(text) {
  modal(sh => {
    sh.append(html(`<h2>${text}</h2>`));
    const buttons = [btn('New game', setupModal, 'primary')];
    if (S.winner === null) buttons.unshift(btn('Watch', () => { watching = true; closeModal(); step(); }));
    sh.append(row(...buttons));
  });
}

// ---------- game loop ----------
function newGame() {
  S = createGame({ players: settings.opps + 1, humans: [ME], charsPerPlayer: settings.chars, specials: settings.specials });
  ui = { mode: 'idle' }; watching = false;
  closeModal(); step();
}

let timer = null;
function step() {
  clearTimeout(timer);
  render();
  if (S.winner !== null) return endModal(S.winner === ME ? '♛ Victory — your kingdom stands!' : `☠ ${S.players[S.winner].kingdom} wins.`);
  if (S.players[ME].out && !watching) return endModal('☠ Your kingdom has fallen.');
  if (S.needDir) return directionModal();
  if (S.pending) {
    if (S.pending.responder === ME) return responseModal();
    timer = setTimeout(() => { respond(S, chooseReaction(S, S.pending.responder)); step(); }, AI_DELAY);
    return;
  }
  const p = actor(S);
  if (p === ME) return;
  timer = setTimeout(() => {
    const t = chooseTurn(S, p, !!S.reachRound);
    if (t.type === 'play') play(S, t.move); else if (t.type === 'pass') pass(S); else discard(S, t.ids);
    step();
  }, AI_DELAY);
}

// ---------- input ----------
document.addEventListener('click', e => {
  if (!S) return;
  const t = e.target.closest('.tok.target');
  if (t && ui.mode === 'target') {
    play(S, { card: ui.card, action: ui.action, target: t.dataset.char });
    ui = { mode: 'idle' };
    return step();
  }
  const c = e.target.closest('#hand .card');
  if (c) {
    if (ui.mode === 'discard') { ui.sel.has(c.dataset.card) ? ui.sel.delete(c.dataset.card) : ui.sel.add(c.dataset.card); return render(); }
    if (ui.mode === 'target') ui = { mode: 'idle' };
    return cardModal(c.dataset.card);
  }
});
$('#logBtn').onclick = () => S && logModal();
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && S && !S.pending && !S.needDir && S.winner === null && !(S.players[ME].out && !watching)) closeModal(); });
window.addEventListener('resize', () => S && render());

setupModal();
