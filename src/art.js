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
  rack: wrap(`
    <path d="M10 70V28a40 30 0 0 1 80 0v42z" fill="${STONE}"/>
    <path d="M20 70V32a30 22 0 0 1 60 0v38z" fill="${INK}"/>
    <rect x="30" y="44" width="40" height="5" fill="${STONE}"/>
    <circle cx="30" cy="46.5" r="5" fill="none" stroke="${GOLD}" stroke-width="2"/>
    <circle cx="70" cy="46.5" r="5" fill="none" stroke="${GOLD}" stroke-width="2"/>
    <path d="M40 30v8M60 30v8" stroke="${STONE}" stroke-width="1.5" stroke-dasharray="2 1.5"/>
    <path d="M38 38h4M58 38h4" stroke="${STONE}" stroke-width="2"/>
    <circle cx="50" cy="60" r="4" fill="${BLOOD}"/>`, '#1a1720'),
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
  hunt: wrap(`
    <circle cx="20" cy="14" r="6" fill="${MOON}" opacity=".85"/>
    ${[[8, 70, 30], [26, 70, 40], [62, 70, 36], [84, 70, 44]].map(([x, y, h]) => `<path d="M${x} ${y - h}l-9 ${h}h18z" fill="${INK}"/>`).join('')}
    <path d="M0 70h100v-6H0z" fill="#1c2a22"/>
    <circle cx="46" cy="48" r="1.6" fill="${GOLD}"/><circle cx="51" cy="48" r="1.6" fill="${GOLD}"/>
    <path d="M60 20l26 10" stroke="${MOON}" stroke-width="1.4"/><path d="M86 30l-4-4m4 4l-5 1" stroke="${MOON}" stroke-width="1.4"/>`, '#1b2230'),
  guard: wrap(`
    <path d="M0 70V58h100v12z" fill="${STONE2}"/>
    <path d="M38 22l6-8 6 6 6-6 6 8v6H38z" fill="${GOLD}"/>
    ${[18, 34, 66, 82].map(x => `<path d="M${x} 70V20" stroke="${STONE}" stroke-width="2"/><path d="M${x - 3} 22l3-10 3 10z" fill="${MOON}"/>
      <circle cx="${x}" cy="44" r="5" fill="${INK}"/><path d="M${x - 7} 70V50h14v20z" fill="${INK}"/>`).join('')}`),
  blade: wrap(`
    <path d="M76 8a12 12 0 1 0 8 20 10 10 0 1 1-8-20z" fill="${MOON}"/>
    <path d="M28 70c0-22 6-36 16-36s16 14 16 36z" fill="${INK}"/>
    <path d="M44 22c-7 0-10 8-10 14h20c0-6-3-14-10-14z" fill="${INK}"/>
    <path d="M40 34h8" stroke="${BLOOD}" stroke-width="1.5"/>
    <g transform="rotate(35 66 46)"><path d="M66 22l3 4v20h-6V26z" fill="${MOON}"/><rect x="61" y="46" width="10" height="2.5" fill="${GOLD}"/><rect x="64.5" y="48" width="3" height="8" fill="#5a3a2a"/></g>
    <circle cx="70" cy="64" r="2" fill="${BLOOD}"/>`, '#1e1a2a'),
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
