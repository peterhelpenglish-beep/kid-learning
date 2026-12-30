const ARMORS = ['training', 'gold', 'night', 'space', 'knight', 'badge'];

const HATS = {
  training: '',
  gold: '<path d="M60 62 Q100 12 140 62 L150 70 H50 Z" fill="#E8B95A" stroke="#3D694C" stroke-width="4"/>',
  night: '<path d="M52 75 Q100 20 148 75 L140 85 H60 Z" fill="#53648F" stroke="#31435D" stroke-width="4"/>',
  space: '<circle cx="100" cy="84" r="60" fill="#B8E5F4" fill-opacity=".15" stroke="#8ACBE3" stroke-width="5"/>',
  knight: '<path d="M55 78 L60 35 L85 50 L100 19 L115 50 L140 35 L145 78 Z" fill="#C6CDD5" stroke="#42535D" stroke-width="4"/>',
  badge: '<path d="M55 76 L60 30 L84 49 L100 13 L116 49 L140 30 L145 76 Z" fill="#F0CA73" stroke="#8B6A35" stroke-width="4"/>',
};

const BODY = {
  training: '#7BBC84',
  gold: '#D4AE52',
  night: '#687BA5',
  space: '#8FCBDD',
  knight: '#AEB7C1',
  badge: '#E4C46F',
};

export function renderRobot(armor) {
  const name = ARMORS.includes(armor) ? armor : 'training';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 246" role="img" aria-label="Dino the friendly explorer" data-armor="${name}">
    <ellipse cx="100" cy="231" rx="45" ry="7" fill="#263D36" opacity=".12"/>
    <path d="M38 167 Q2 153 17 119 Q38 111 62 142" fill="none" stroke="#4B9462" stroke-width="18" stroke-linecap="round"/>
    <ellipse cx="100" cy="178" rx="66" ry="57" fill="${BODY[name]}" stroke="#356B4D" stroke-width="4"/>
    <ellipse cx="100" cy="190" rx="34" ry="37" fill="#F4E2B0" stroke="#356B4D" stroke-width="3"/>
    <rect x="57" y="211" width="39" height="20" rx="10" fill="#4D9664" stroke="#356B4D" stroke-width="3"/>
    <rect x="105" y="211" width="39" height="20" rx="10" fill="#4D9664" stroke="#356B4D" stroke-width="3"/>
    <ellipse cx="100" cy="104" rx="72" ry="64" fill="${BODY[name]}" stroke="#356B4D" stroke-width="4"/>
    <path d="M42 59 L59 27 L78 63 M78 49 L101 15 L119 60 M119 58 L143 30 L151 76" fill="#EAB66B" stroke="#356B4D" stroke-width="4" stroke-linejoin="round"/>
    <ellipse cx="74" cy="98" rx="11" ry="14" fill="#FFF"/><ellipse cx="122" cy="98" rx="11" ry="14" fill="#FFF"/>
    <circle cx="77" cy="102" r="5" fill="#263D36"/><circle cx="125" cy="102" r="5" fill="#263D36"/>
    <path d="M91 126 Q105 136 119 125" fill="none" stroke="#356B4D" stroke-width="4" stroke-linecap="round"/>
    <circle cx="49" cy="129" r="11" fill="#EFA49A" opacity=".65"/><circle cx="151" cy="129" r="11" fill="#EFA49A" opacity=".65"/>
    ${HATS[name]}
  </svg>`;
}
