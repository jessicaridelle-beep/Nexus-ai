// The same silhouettes are used on the board, in capture trays and in dialogs.
// Fixed vector geometry keeps sizing and contrast independent of installed fonts.
export const names = {p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen', k:'king'};
const base = '<path d="M14 48Q32 45 50 48L55 55Q56 58 53 58H11Q8 58 9 55Z"/>';
const bodies = {
  p: `<path d="M20 48Q26 43 26 34H22Q20 34 21 31L24 27A11 11 0 1 1 40 27L43 31Q44 34 42 34H38Q38 43 44 48Q51 50 51 56Q51 58 49 58H15Q13 58 13 56Q13 50 20 48Z"/>`,
  n: `<path d="M14 49C15 36 34 36 32 23Q29 28 24 30L15 38Q12 40 9 36L6 32L17 16L22 13L20 5L31 10L37 5L39 11C52 15 56 31 51 49Z"/>${base}`,
  b: `<path d="M20 49Q26 44 26 37L24 33H40L38 37Q38 44 44 49Z"/>
      <path d="M22 35C9 24 24 15 30 10A4 4 0 1 1 34 10L39 15L31 23L34 26L42 18Q51 28 42 35Z"/>
      <rect x="20" y="33" width="24" height="6" rx="3"/>${base}`,
  r: `<path d="M15 49L20 42V24L13 19V7H21V14H28V7H36V14H43V7H51V19L44 24V42L49 49Z"/>${base}`,
  q: `<path d="M15 48L18 37L7 17L22 29L18 12L29 27L32 9L35 27L46 12L42 29L57 17L46 37L49 48Z"/>
      <circle cx="7" cy="17" r="3.3"/><circle cx="18" cy="11.5" r="3.3"/><circle cx="32" cy="8" r="3.3"/>
      <circle cx="46" cy="11.5" r="3.3"/><circle cx="57" cy="17" r="3.3"/>${base}`,
  k: `<path d="M32 4V19M26 9H38" stroke-width="4.3"/>
      <path d="M17 49L18 39C-2 23 14 12 26 22Q27 16 32 16Q37 16 38 22C50 12 66 23 46 39L47 49Z"/>${base}`
};
const trim = {
  p:'M25 34H39M21 48Q32 46 43 48',
  n:'M19 22L22 20M12 32L13 31M37 15Q48 21 45 41M32 23L34 20',
  b:'M25 36H39',
  r:'M16 19H48M21 25H43M21 42H43',
  q:'M18 37Q32 32 46 37M18 42Q32 38 46 42',
  k:'M26 22Q32 28 32 34Q32 28 38 22M18 39Q32 33 46 39M18 44Q32 38 46 44'
};

export function installPaint() {
  document.body.insertAdjacentHTML('afterbegin',`
    <svg aria-hidden="true" width="0" height="0" style="position:absolute">
      <defs>
        <linearGradient id="stone-w" x2="0.35" y2="1">
          <stop stop-color="#fff"/><stop offset=".67" stop-color="#fffdf7"/><stop offset="1" stop-color="#d9d4c9"/>
        </linearGradient>
        <linearGradient id="stone-b" x2="0.35" y2="1">
          <stop stop-color="#4f535d"/><stop offset=".44" stop-color="#252833"/><stop offset="1" stop-color="#151720"/>
        </linearGradient>
      </defs>
    </svg>`);
}

export function pieceSVG({type, color}) {
  const edge = color === 'w' ? '#23232a' : '#0c0d13';
  const lines = color === 'w' ? '#28272c' : '#bbc0c6';
  return `<svg class="piece ${color === 'w' ? 'white' : 'black'}" viewBox="0 0 64 64" aria-hidden="true">
    <g fill="url(#stone-${color})" stroke="${edge}" stroke-width="2.65" stroke-linecap="round" stroke-linejoin="round">
      ${bodies[type]}
      <path d="${trim[type]}" fill="none" stroke="${lines}" stroke-width="${color === 'w' ? 2.55 : 2.1}"/>
      <path d="M${type === 'p' ? '18 54H46' : '15 54H49'}" opacity=".36" stroke="${lines}" stroke-width="1.8"/>
    </g>
  </svg>`;
}

export function avatar(bot, color) {
  const kind = bot ? 'bot' : color === 'b' ? 'black' : 'white';
  const drawing = bot ?
    '<path d="M20 8v5M6 20v6m28-6v6" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><circle cx="20" cy="8" r="2.5"/><rect x="9" y="13" width="22" height="18" rx="6"/><path d="M15.5 20v3m9-3v3" stroke="#392212" stroke-width="3" stroke-linecap="round"/>' :
    '<circle cx="20" cy="14" r="7"/><path d="M8 32v-2a12 8 0 0 1 24 0v2Z"/>';
  return `<svg class="avatar ${kind}" viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">${drawing}</svg>`;
}
