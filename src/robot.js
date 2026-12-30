const GOLD = '#D4A017';
const GOLD_LIGHT = '#F2C94C';
const GOLD_DARK = '#A87C0A';
const BLACK = '#1A1A1A';
const GLOW = '#FFF3B0';

const ARMORS = ['training', 'gold', 'night', 'space', 'knight', 'badge'];

const BEHIND = {
  training: '',
  gold: '',
  night: `
    <path d="M62 128 Q30 190 44 232 L100 220 L156 232 Q170 190 138 128 Z" fill="#14142B"/>
    <path d="M62 128 Q30 190 44 232 L58 228 Q52 180 70 132 Z" fill="#26264D"/>`,
  space: '',
  knight: '',
  badge: '',
};

const FRONT = {
  training: '',
  gold: `
    <path d="M72 140 H128 Q132 176 100 196 Q68 176 72 140 Z" fill="url(#shine)" stroke="${BLACK}" stroke-width="3"/>
    <path d="M82 148 Q86 168 98 180" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.7"/>
    <circle cx="100" cy="164" r="7" fill="${GLOW}" stroke="${BLACK}" stroke-width="2"/>`,
  night: `
    <circle cx="100" cy="166" r="14" fill="#E8EAF6"/>
    <circle cx="106" cy="162" r="12" fill="${BLACK}"/>
    <path d="M72 128 Q100 146 128 128" stroke="#3A3A7A" stroke-width="6" fill="none" stroke-linecap="round"/>`,
  space: `
    <circle cx="100" cy="88" r="62" fill="#CFEFFF" opacity="0.12" stroke="#CFEFFF" stroke-width="5"/>
    <path d="M62 62 Q74 40 100 36" stroke="#FFFFFF" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.7"/>
    <line x1="100" y1="26" x2="100" y2="8" stroke="${BLACK}" stroke-width="5" stroke-linecap="round"/>
    <circle cx="100" cy="7" r="7" fill="${GLOW}" stroke="${BLACK}" stroke-width="3"/>`,
  knight: `
    <path d="M48 62 Q48 20 100 20 Q152 20 152 62 Z" fill="#B8BCC4" stroke="${BLACK}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="62" y="44" width="76" height="9" rx="4.5" fill="${BLACK}"/>
    <path d="M100 20 Q92 0 112 -2 Q126 8 112 22 Z" fill="#E04848" stroke="${BLACK}" stroke-width="3"/>
    <path d="M8 138 H44 V164 Q44 184 26 192 Q8 184 8 164 Z" fill="#3A5BA0" stroke="${BLACK}" stroke-width="3"/>
    <path d="M26 152 L29 160 L37 160 L31 165 L33 173 L26 168 L19 173 L21 165 L15 160 L23 160 Z" fill="${GOLD_LIGHT}"/>`,
  badge: `
    <path d="M100 138 L106 152 L122 154 L110 164 L114 180 L100 172 L86 180 L90 164 L78 154 L94 152 Z" fill="${GOLD_LIGHT}" stroke="${BLACK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M70 46 L76 14 L90 34 L100 8 L110 34 L124 14 L130 46 Z" fill="${GOLD_LIGHT}" stroke="${BLACK}" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="76" cy="14" r="4" fill="${GLOW}"/><circle cx="100" cy="8" r="4" fill="${GLOW}"/><circle cx="124" cy="14" r="4" fill="${GLOW}"/>`,
};

export function renderRobot(armor) {
  const name = ARMORS.includes(armor) ? armor : 'training';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -6 200 246" role="img" aria-label="Robot X" data-armor="${name}">
  <defs>
    <radialGradient id="body-${name}" cx="35%" cy="30%" r="80%">
      <stop offset="0" stop-color="${GOLD_LIGHT}"/>
      <stop offset="0.6" stop-color="${GOLD}"/>
      <stop offset="1" stop-color="${GOLD_DARK}"/>
    </radialGradient>
    <linearGradient id="shine" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFF1B8"/>
      <stop offset="0.5" stop-color="${GOLD_LIGHT}"/>
      <stop offset="1" stop-color="${GOLD}"/>
    </linearGradient>
    <filter id="glow-${name}" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="3" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  ${BEHIND[name]}
  <ellipse cx="100" cy="232" rx="46" ry="6" fill="#000" opacity="0.12"/>
  <rect x="68" y="196" width="24" height="30" rx="12" fill="${BLACK}"/>
  <rect x="108" y="196" width="24" height="30" rx="12" fill="${BLACK}"/>
  <rect x="26" y="134" width="22" height="48" rx="11" fill="${GOLD}" stroke="${BLACK}" stroke-width="3"/>
  <rect x="152" y="134" width="22" height="48" rx="11" fill="${GOLD}" stroke="${BLACK}" stroke-width="3"/>
  <rect x="58" y="126" width="84" height="78" rx="34" fill="url(#body-${name})" stroke="${BLACK}" stroke-width="4"/>
  <circle cx="100" cy="166" r="10" fill="${BLACK}" opacity="0.85"/>
  <circle cx="100" cy="166" r="5" fill="${GLOW}" filter="url(#glow-${name})"/>
  <rect x="36" y="64" width="14" height="30" rx="7" fill="${BLACK}"/>
  <rect x="150" y="64" width="14" height="30" rx="7" fill="${BLACK}"/>
  <circle cx="100" cy="88" r="56" fill="url(#body-${name})" stroke="${BLACK}" stroke-width="4"/>
  <rect x="58" y="62" width="84" height="54" rx="27" fill="${BLACK}"/>
  <circle cx="82" cy="88" r="11" fill="${GLOW}" filter="url(#glow-${name})"/>
  <circle cx="118" cy="88" r="11" fill="${GLOW}" filter="url(#glow-${name})"/>
  <circle cx="85" cy="85" r="3.5" fill="#FFFFFF"/>
  <circle cx="121" cy="85" r="3.5" fill="#FFFFFF"/>
  <path d="M86 104 Q100 114 114 104" stroke="${GLOW}" stroke-width="4" fill="none" stroke-linecap="round"/>
  ${FRONT[name]}
</svg>`;
}
