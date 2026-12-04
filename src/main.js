// UI: rendering, touch input, turn loop.
import { SCENES, ACTIONS, CHARACTERS, CHAR_ORDER, KINGDOMS, buildDeck, label } from './data.js';
import { createGame, play, react, discard, targets, attackValue, reactOptions, who, charName } from './engine.js';
import { chooseTurn, chooseReaction } from './ai.js';
import { SCENE_ART, portrait } from './art.js';

const $ = sel => document.querySelector(sel);
const ME = 0;
const AI_DELAY = 850;
let S = null, ui = { mode: 'idle' }, settings = { opps: 2, chars: 5 }, watching = false;

// ---------- card + token markup ----------
const pcache = {};
const face = (type, color) => (pcache[type + color] ??= portrait(type, color));

function cardHTML(card, { full = false, w } = {}) {
  const sc = SCENES[card.scene], v = label(card.value);
  const rules = full
    ? sc.actions.map(a => `<p><b>${ACTIONS[a].name}</b> — ${ACTIONS[a].text}</p>`).join('')
    : sc.actions.map(a => `<b>${ACTIONS[a].name}</b>`).join(' · ');
  return `<div class="card ${card.suit}" data-card="${card.id}" ${w ? `style="--w:${w}px"` : ''}>
    <div class="chip tl">${v}</div><div class="title">${sc.title}</div>
    <div class="art">${SCENE_ART[sc.key]}</div><div class="rules">${rules}</div><div class="chip br">${v}</div></div>`;
}
function charCardHTML(type, color, w) {
  return `<div class="card char" style="--w:${w}px;--suit:${color}">
    <div class="chip tl">♛</div><div class="title">The ${type}</div>
    <div class="art">${face(type, color)}</div><div class="kind">Character</div>
    <div class="rules"><p>${CHARACTERS[type].text}</p></div></div>`;
}
function tok(c, tgt) {
  const col = S.players[c.owner].color;
  return `<div class="tok ${tgt.has(c.id) ? 'target' : ''}" data-char="${c.id}" style="--k:${col}" title="${charName(S, c)}">
    ${face(c.type, col)}${c.shield ? '<span class="sh">🛡</span>' : ''}</div>`;
}

// Seats clockwise from you (turn order): bottom, left, top, right.
const SEATS = { 2: ['b', 't'], 3: ['b', 'l', 't'], 4: ['b', 'l', 't', 'r'] };
const seatOf = p => SEATS[S.players.length][(p - ME + S.players.length) % S.players.length];

function boardHTML(tgt) {
  const toks = f => `<div class="tokens">${S.chars.filter(f).map(c => tok(c, tgt)).join('')}</div>`;
  let reach = '';
  const seats = S.players.map((pl, p) => {
    const s = seatOf(p), st = `--k:${pl.color}`, out = pl.out ? 'out' : '';
    reach += `<div class="rz ${s}" style="${st}">${toks(c => c.owner === p && c.loc === 'reach')}</div>`;
    return `<div class="zone dun ${out}" data-label="Dungeon" style="grid-area:${s}d;${st}">${toks(c => c.loc === 'dungeon' && c.holder === p)}</div>
      <div class="zone cas ${out}" data-label="Castle" style="grid-area:${s}c;${st}">${toks(c => c.owner === p && c.loc === 'castle')}</div>
      <div class="corner ${S.turn === p && S.winner === null ? 'active' : ''} ${out}" style="grid-area:${s}g;${st}">
        <b>${p === ME ? 'You' : pl.kingdom}</b><span>✋${pl.hand.length}/${pl.maxHand}${pl.out ? ' · fallen' : ''}</span>
        ${toks(c => c.owner === p && c.loc === 'grave')}</div>`;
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
const myTurn = () => S && S.winner === null && !S.pending && S.turn === ME && !S.players[ME].out;

function render() {
  const tgt = new Set(ui.mode === 'target' ? targets(S, ME, ui.action).map(c => c.id) : []);
  $('#turn').textContent = S.winner !== null ? 'Game over' : myTurn() ? 'Your turn' : `${who(S, S.turn)}'s turn`;
  $('#board').innerHTML = boardHTML(tgt);
  fitTokens();
  renderStatus();
  renderHand();
}

function renderStatus() {
  const ctl = $('#ctl'); ctl.innerHTML = '';
  let msg;
  if (ui.mode === 'target') {
    const card = S.cards[ui.card], a = ACTIONS[ui.action];
    const av = a.kind === 'attack' ? ` Attack ${attackValue(S, ME, card, ui.action) === 99 ? 'Ace' : attackValue(S, ME, card, ui.action)}.` : '';
    msg = `<b>${a.name}</b>: tap a glowing character.${av}`;
    ctl.append(btn('Cancel', () => setMode({ mode: 'idle' })));
  } else if (ui.mode === 'discard') {
    msg = 'Tap cards to discard, then confirm. You draw the same number.';
    ctl.append(btn(`Discard ${ui.sel.size}`, () => { discard(S, [...ui.sel]); setMode({ mode: 'idle' }); step(); }, 'primary', !ui.sel.size));
    ctl.append(btn('Cancel', () => setMode({ mode: 'idle' })));
  } else {
    const last = S.log.slice(-2);
    msg = last.map((l, i) => `<div class="${i < last.length - 1 ? 'old' : ''}">${l}</div>`).join('');
    if (myTurn()) {
      msg += '<div class="old">Your turn — tap a card.</div>';
      ctl.append(btn('Discard', () => setMode({ mode: 'discard', sel: new Set() })));
    }
  }
  $('#msg').innerHTML = msg;
}

function renderHand() {
  const el = $('#hand'), ids = S.players[ME].hand, n = ids.length || 1;
  const W = el.clientWidth, H = el.clientHeight, gap = 5;
  let best = { w: 0, cols: n };
  for (const rows of [1, 2]) {
    const cols = Math.ceil(n / rows);
    const w = Math.floor(Math.min((W - (cols - 1) * gap) / cols, ((H - (rows - 1) * gap) / rows) * 5 / 7));
    if (w > best.w) best = { w, cols };
  }
  el.style.gridTemplateColumns = `repeat(${best.cols}, ${best.w}px)`;
  el.classList.toggle('waiting', !myTurn());
  const can = new Set(S.pending?.defender === ME ? reactOptions(S).filter(o => o.enough).map(o => o.id) : []);
  el.innerHTML = ids.map(id => cardHTML(S.cards[id], { w: best.w })).join('');
  el.querySelectorAll('.card').forEach(c => {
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

// ---------- modal ----------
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
  const w = Math.min(250, window.innerWidth * 0.62, (window.innerHeight * 0.55) * 5 / 7);
  modal(sh => {
    sh.append(html(`<div class="big">${cardHTML(card, { full: true, w })}</div>`));
    if (!myTurn()) { sh.append(row(btn('Close', closeModal))); return; }
    const acts = SCENES[card.scene].actions.map(a => {
      const A = ACTIONS[a];
      if (A.kind === 'react') return btn(`${A.name}<br><small>only when attacked</small>`, () => {}, '', true);
      const n = targets(S, ME, a).length;
      return btn(n ? A.name : `${A.name}<br><small>no targets</small>`, () => { closeModal(); setMode({ mode: 'target', card: id, action: a }); }, 'primary', !n);
    });
    sh.append(row(...acts));
    sh.append(row(btn('Discard…', () => { closeModal(); setMode({ mode: 'discard', sel: new Set([id]) }); }), btn('Close', closeModal)));
  });
}

function defenseModal() {
  const pd = S.pending, c = S.chars.find(x => x.id === pd.target), card = S.cards[pd.card];
  const what = pd.action === 'release' || pd.action === 'bribe'
    ? `free their ${c.type} from your Dungeon` : `${ACTIONS[pd.action].name} ${charName(S, c)}`;
  const opts = reactOptions(S).filter(o => o.enough);
  const w = Math.min(96, window.innerWidth / 4.2);
  modal(sh => {
    sh.append(html(`<h2>⚔ ${who(S, pd.attacker)} attacks!</h2>`));
    sh.append(html(`<div>${SCENES[card.scene].title} (${label(card.value)}): ${what}. <b>Attack ${pd.av === 99 ? 'Ace' : pd.av}.</b></div>`));
    if (opts.length) {
      sh.append(html('<div>Block with a card (total shown — includes character bonuses):</div>'));
      const box = document.createElement('div'); box.className = 'cards';
      opts.forEach(o => {
        const d = html(`<div class="opt">${cardHTML(S.cards[o.id], { w })}</div>`);
        d.append(btn(`${o.via === 'defend' ? 'Defend' : 'Rescue'} ${o.total === 99 ? 'A' : o.total}`, () => resolveDefense(o.id), 'primary'));
        box.append(d);
      });
      sh.append(box);
    } else sh.append(html('<div><i>No card in your hand can stop it.</i></div>'));
    sh.append(row(btn(opts.length ? 'Let it happen' : 'OK', () => resolveDefense(null))));
  });
}
function resolveDefense(id) { closeModal(); react(S, id); step(); }

function setupModal() {
  modal(sh => {
    sh.append(html(`<h2>The Queen's Assassin</h2>`));
    sh.append(html(`<div class="help">Last kingdom standing wins. Capture rival characters into your Dungeon, torture them to the Graveyard — and keep your own alive.</div>`));
    const seg = (key, vals) => {
      const d = document.createElement('div'); d.className = 'seg';
      vals.forEach(v => d.append(btn(String(v), () => { settings[key] = v; setupModal(); }, settings[key] === v ? 'on' : '')));
      return d;
    };
    const f1 = html('<div class="field"><span>AI opponents</span></div>'); f1.append(seg('opps', [1, 2, 3]));
    const f2 = html('<div class="field"><span>Characters each</span></div>'); f2.append(seg('chars', [3, 4, 5]));
    sh.append(f1, f2);
    sh.append(row(btn('How to play', () => helpModal(setupModal)), btn('Start', newGame, 'primary')));
  });
}

function helpModal(back = closeModal, tab = 'rules') {
  modal(sh => {
    sh.append(row(btn('Rules', () => helpModal(back, 'rules'), tab === 'rules' ? 'primary' : ''), btn('Cards', () => helpModal(back, 'cards'), tab === 'cards' ? 'primary' : '')));
    if (tab === 'rules') {
      sh.append(html(`<div class="help log">
        <div><b>Goal.</b> Be the last player with living characters — in your Castle, the King's Reach, or a rival's Dungeon.</div>
        <div><b>Your turn.</b> Tap a card and pick one of its two actions, then tap a glowing target. Or discard any number of cards and draw that many.</div>
        <div><b>Attacks</b> (Capture, Exile, Torture, Assassinate, Ambush, Release, Bribe) can be answered. The defender plays a <b>Defend</b> card (or <b>Rescue</b> vs Capture/Exile). If its value + bonuses is equal or higher, the attack fails. <b>Ace</b> beats any number.</div>
        <div><b>Places.</b> Castle = home. Dungeon = rivals you hold prisoner. King's Reach = wilderness; characters there can be Ambushed or Rescued. Graveyard = gone.</div>
        <div><b>Shields</b> break the next attack on that character.</div>
        <div><b>Hand size</b> starts at 5. Each kill: killer +1 (max 7), victim −1 (min 3).</div>
        <div><b>Characters</b> give bonuses — see the Cards tab.</div>
        <div style="color:var(--dim)">Digital v0.1 — card values and some effects are provisional, not from the printed rulebook.</div></div>`));
    } else {
      const w = Math.min(92, (Math.min(window.innerWidth, 420) - 60) / 4);
      const deck = buildDeck(), seen = new Set(), samples = [];
      deck.forEach(c => { if (!seen.has(c.scene)) { seen.add(c.scene); samples.push(c); } });
      samples.sort((a, b) => a.scene - b.scene);
      sh.append(html(`<div class="gallery">${samples.map(c => cardHTML(c, { w })).join('')}${CHAR_ORDER.map(t => charCardHTML(t, KINGDOMS[0].color, w)).join('')}</div>`));
      sh.append(html('<div style="font-size:12px;color:var(--dim)">Tap a card in your hand during play to read its full text.</div>'));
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
  S = createGame({ players: settings.opps + 1, humans: [ME], charsPerPlayer: settings.chars });
  ui = { mode: 'idle' }; watching = false;
  closeModal(); step();
}

let timer = null;
function step() {
  clearTimeout(timer);
  render();
  if (S.winner !== null) return endModal(S.winner === ME ? '♛ Victory — your kingdom stands!' : `☠ ${S.players[S.winner].kingdom} wins.`);
  if (S.players[ME].out && !watching) return endModal('☠ Your kingdom has fallen.');
  if (S.pending) {
    if (S.pending.defender === ME) return defenseModal();
    timer = setTimeout(() => { react(S, chooseReaction(S)); step(); }, AI_DELAY);
    return;
  }
  if (S.turn === ME) return;
  timer = setTimeout(() => {
    const t = chooseTurn(S, S.turn);
    if (t.type === 'play') play(S, t.move); else discard(S, t.ids);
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
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && S && !S.pending && S.winner === null && !(S.players[ME].out && !watching)) closeModal(); });
window.addEventListener('resize', () => S && render());

setupModal();
