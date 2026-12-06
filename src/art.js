// Flat, minimal dark-fantasy SVG art. Original shapes, no external assets.
const INK = '#14121a', STONE = '#3b3646', STONE2 = '#2a2633', GOLD = '#d9b45a', MOON = '#e9dfb8', BLOOD = '#a32f2f', SKY = '#232036';

const wrap = (body, bg = SKY) =>
  `<svg viewBox="0 0 100 70" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="70" fill="${bg}"/>${body}</svg>`;

export const SCENE_ART = {
  raid: wrap(`
    <circle cx="78" cy="16" r="9" fill="${MOON}"/>
    <path d="M0 70V50h10v-8h5v8h10V38h6v-6h6v6h6v32z" fill="${INK}"/>
    <rect x="22" y="44" width="3" height="5" fill="${GOLD}"/>
    <path d="M46 70l14-34M54 70l14-34" stroke="${STONE}" stroke-width="2"/>
    ${[0, 1, 2, 3, 4].map(i => `<path d="M${48 + i * 2.8} ${64 - i * 6.8}h8" stroke="${STONE}" stroke-width="1.6"/>`).join('')}
    <circle cx="64" cy="40" r="3" fill="${INK}"/><path d="M61 43h6l2 9h-10z" fill="${INK}"/>
    <path d="M0 70h100v-4H0z" fill="${STONE2}"/>`),
  key: wrap(`
    <rect x="20" y="10" width="44" height="60" rx="2" fill="${STONE}"/>
    <rect x="24" y="14" width="36" height="56" fill="#4a3a2c"/>
    ${[30, 38, 46, 54].map(x => `<rect x="${x}" y="14" width="1.5" height="56" fill="#3a2c20"/>`).join('')}
    <circle cx="54" cy="44" r="2.5" fill="${INK}"/>
    <g transform="rotate(-30 74 40)"><circle cx="74" cy="30" r="7" fill="none" stroke="${GOLD}" stroke-width="3"/>
    <path d="M74 37v22M74 52h5M74 57h4" stroke="${GOLD}" stroke-width="3"/></g>`),
  gold: wrap(`
    <rect x="14" y="8" width="34" height="30" fill="${INK}"/>
    ${[20, 27, 34, 41].map(x => `<rect x="${x}" y="8" width="2" height="30" fill="${STONE}"/>`).join('')}
    <rect x="12" y="6" width="38" height="3" fill="${STONE}"/><rect x="12" y="37" width="38" height="3" fill="${STONE}"/>
    <path d="M56 70c0-14 8-22 18-22s18 8 18 22z" fill="${INK}"/>
    <circle cx="74" cy="40" r="7" fill="${INK}"/>
    ${[[30, 60], [37, 62], [44, 59], [33, 54], [40, 55], [36, 49]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="2.5" fill="${GOLD}" stroke="#8a6a24" stroke-width=".6"/>`).join('')}`),
  wall: wrap(`
    <path d="M0 70V54h100v16z" fill="${STONE2}"/>
    ${[8, 30, 52, 74].map((x, i) => `<path d="M${x} 24h18v16c0 8-9 14-9 14s-9-6-9-14z" fill="${i % 2 ? STONE : '#55505f'}" stroke="${INK}" stroke-width="1.2"/>
      <path d="M${x + 9} 27v22M${x + 3} 35h12" stroke="${GOLD}" stroke-width="1.4"/>`).join('')}
    ${[16, 38, 60, 82].map(x => `<path d="M${x} 24V6" stroke="${INK}" stroke-width="1.5"/><path d="M${x - 2} 9l2-6 2 6z" fill="${MOON}"/>`).join('')}`),
  blade: wrap(`
    <path d="M76 8a12 12 0 1 0 8 20 10 10 0 1 1-8-20z" fill="${MOON}"/>
    <path d="M28 70c0-22 6-36 16-36s16 14 16 36z" fill="${INK}"/>
    <path d="M44 22c-7 0-10 8-10 14h20c0-6-3-14-10-14z" fill="${INK}"/>
    <path d="M40 34h8" stroke="${BLOOD}" stroke-width="1.5"/>
    <g transform="rotate(35 66 46)"><path d="M66 22l3 4v20h-6V26z" fill="${MOON}"/><rect x="61" y="46" width="10" height="2.5" fill="${GOLD}"/><rect x="64.5" y="48" width="3" height="8" fill="#5a3a2a"/></g>
    <circle cx="70" cy="64" r="2" fill="${BLOOD}"/>`, '#1e1a2a'),
  horse: wrap(`
    <circle cx="80" cy="14" r="8" fill="${GOLD}"/>
    <path d="M0 70V58h100v12z" fill="#2b3424"/>
    <path d="M22 52c4-12 18-16 34-14l10-12 6 2-2 8 8 8-4 4-8-4-4 8v14h-5V58l-14 2-4 12h-5l2-14c-6 0-12-2-14-6z" fill="${INK}"/>
    <path d="M60 30c-6-4-10-2-12 2l6 4z" fill="${INK}"/>
    <path d="M30 40c4-6 10-8 14-6" stroke="${INK}" stroke-width="3"/>
    <path d="M10 66h30M60 66h28" stroke="${MOON}" stroke-width=".8" opacity=".5"/>`, '#2a3346'),
  armour: wrap(`
    <path d="M30 14h40l8 10-6 8v26c0 6-10 10-22 10S28 64 28 58V32l-6-8z" fill="#6f6a7a" stroke="${INK}" stroke-width="1.5"/>
    <path d="M50 18v46M34 34h32M36 46h28" stroke="${INK}" stroke-width="1.2" opacity=".6"/>
    <path d="M40 14c2 6 18 6 20 0" fill="${STONE2}"/>
    <path d="M14 10l6 16M86 10l-6 16" stroke="${GOLD}" stroke-width="1.5"/>`),
  unknown: wrap(`
    <rect x="10" y="8" width="80" height="54" rx="6" fill="none" stroke="${STONE}" stroke-width="2" stroke-dasharray="4 3"/>
    <text x="50" y="47" text-anchor="middle" font-size="34" font-family="Georgia, serif" fill="${STONE}">?</text>`),
};

// Portraits: flat bust + type-specific headwear. color = kingdom.
const bust = color => `<path d="M10 60c0-14 9-20 20-20s20 6 20 20z" fill="${color}"/><circle cx="30" cy="28" r="10" fill="#c9a98a"/>`;
const HEAD = {
  King: c => `${bust(c)}<path d="M20 22l2-10 4 6 4-8 4 8 4-6 2 10z" fill="${GOLD}"/><path d="M22 32c2 8 14 8 16 0l-2 8h-12z" fill="#6b4a32"/>`,
  Queen: c => `<path d="M17 30c0-14 26-14 26 0v16H17z" fill="#4a2f22"/>${bust(c)}<path d="M23 19l3-6 4 4 4-4 3 6z" fill="${GOLD}"/><circle cx="30" cy="14" r="1.5" fill="${BLOOD}"/>`,
  Priest: c => `${bust(c)}<path d="M18 30c0-16 24-16 24 0l-4-2c-2-8-14-8-16 0z" fill="${STONE}"/><path d="M48 18v42" stroke="${GOLD}" stroke-width="2"/><circle cx="48" cy="16" r="3" fill="none" stroke="${GOLD}" stroke-width="1.5"/>`,
  General: c => `${bust(c)}<path d="M19 26c0-12 22-12 22 0z" fill="${STONE}"/><path d="M30 14c6-6 14-4 16 2-6-2-10 0-14 2z" fill="${BLOOD}"/><rect x="18" y="25" width="24" height="3" fill="${GOLD}"/>`,
  Knight: c => `${bust(c)}<path d="M19 38V24c0-12 22-12 22 0v14z" fill="#7d7888"/><rect x="22" y="27" width="16" height="2.5" fill="${INK}"/><path d="M30 18v18" stroke="#5d5868" stroke-width="1.5"/>`,
};
export const portrait = (type, color) =>
  `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"><rect width="60" height="60" fill="${SKY}"/>${HEAD[type](color)}</svg>`;

export const ICON = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" rx="18" fill="${SKY}"/><path d="M30 36l6-16 8 10 6-14 6 14 8-10 6 16z" fill="${GOLD}"/><g transform="rotate(35 50 60)"><path d="M50 34l4 6v30h-8V40z" fill="${MOON}"/><rect x="42" y="70" width="16" height="4" fill="${GOLD}"/><rect x="48" y="74" width="4" height="12" fill="#5a3a2a"/></g></svg>`;
