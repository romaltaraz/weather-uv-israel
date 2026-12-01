// סט אייקונים אחיד (SVG בתוך הקוד, בלי קבצים חיצוניים)

const SUN = '<circle cx="12" cy="12" r="4.6" fill="#ffc83d"/><g stroke="#f5a623" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></g>';
const MOON = '<path d="M15.5 3.5a8.5 8.5 0 1 0 5 13.6A7 7 0 0 1 15.5 3.5z" fill="#f4e7a1" stroke="#d8c46a" stroke-width="1"/>';
const CLOUD = (fill = '#ffffff', stroke = '#9fb4c8') =>
  `<path d="M7 18.5h10.2a4 4 0 0 0 .4-8 5.6 5.6 0 0 0-10.7 1.4A3.3 3.3 0 0 0 7 18.5z" fill="${fill}" stroke="${stroke}" stroke-width="1.3" stroke-linejoin="round"/>`;
const DROPS = (n) => {
  const xs = n === 3 ? [8, 12, 16] : [9.5, 14.5];
  return xs.map((x) => `<path d="M${x} 20.2l-1 2.3" stroke="#3b8fe0" stroke-width="1.8" stroke-linecap="round"/>`).join('');
};

// אייקוני מזג אוויר. מפתח = icon מה-API
const WEATHER = {
  clear: SUN,
  partly_cloudy: `<g transform="translate(-3 -3) scale(.8)">${SUN}</g>${CLOUD()}`,
  cloudy: CLOUD('#eef3f8', '#8ea3b8'),
  fog: `${CLOUD('#eef3f8', '#9aa9b8')}<path d="M4 21h16M6 23h12" stroke="#9aa9b8" stroke-width="1.5" stroke-linecap="round"/>`,
  drizzle: `<g transform="translate(0 -2)">${CLOUD('#e6eef6', '#8297ad')}</g>${DROPS(2)}`,
  rain: `<g transform="translate(0 -2)">${CLOUD('#dbe5ef', '#71879e')}</g>${DROPS(3)}`,
  heavy_rain: `<g transform="translate(0 -2)">${CLOUD('#c6d3e0', '#5d7187')}</g>${DROPS(3)}<path d="M10 19.5l-1.4 3.2M14 19.5l-1.4 3.2" stroke="#2f73c0" stroke-width="1.8" stroke-linecap="round"/>`,
  snow: `<g transform="translate(0 -2)">${CLOUD('#f2f6fa', '#9fb4c8')}</g><g fill="#8fb4d9"><circle cx="8" cy="21" r="1.2"/><circle cx="12" cy="22" r="1.2"/><circle cx="16" cy="21" r="1.2"/></g>`,
  thunderstorm: `<g transform="translate(0 -2)">${CLOUD('#c2cddb', '#56697e')}</g><path d="M12.5 16.5l-2.5 4h2.4l-1.4 3.2 4-4.8h-2.5l1.4-2.4z" fill="#ffcf3d" stroke="#e0a800" stroke-width=".6"/>`,
  unknown: '<circle cx="12" cy="12" r="8" fill="none" stroke="#9fb4c8" stroke-width="1.5" stroke-dasharray="3 3"/>'
};

// אייקון מזג אוויר. בלילה, שמיים בהירים מקבלים ירח
export function weatherIcon(key, { isDay = true, size = 48, label = '' } = {}) {
  let body = WEATHER[key] || WEATHER.unknown;
  if (isDay === false && key === 'clear') body = MOON;
  if (isDay === false && key === 'partly_cloudy') body = `<g transform="translate(-3 -3) scale(.8)">${MOON}</g>${CLOUD()}`;
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="wx-icon" width="${size}" height="${size}" viewBox="0 0 24 24" ${a11y}>${body}</svg>`;
}

// אייקוני ממשק (קו בלבד, בצבע הטקסט)
const UI = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  weather: '<path d="M7 18h10a4 4 0 0 0 .4-8 5.6 5.6 0 0 0-10.7 1.4A3.3 3.3 0 0 0 7 18z"/>',
  uv: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  wind: '<path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3"/>',
  thermo: '<path d="M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0z"/>',
  sunrise: '<path d="M4 18h16M7 14a5 5 0 0 1 10 0M12 4v5M9 7l3-3 3 3"/>',
  sunset: '<path d="M4 18h16M7 14a5 5 0 0 1 10 0M12 4v5M9 6l3 3 3-3"/>',
  bottle: '<path d="M10 3h4v3h-4zM9 6h6l1 3v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9z"/>',
  hat: '<path d="M3 16c2 2 16 2 18 0M7 15.5V11a5 5 0 0 1 10 0v4.5"/>',
  glasses: '<circle cx="7" cy="14" r="3.5"/><circle cx="17" cy="14" r="3.5"/><path d="M10.5 14h3M3.5 13L5 8M20.5 13L19 8"/>',
  shade: '<path d="M3 12a9 9 0 0 1 18 0zM12 12v8a2 2 0 0 1-4 0"/>',
  shirt: '<path d="M8 3l-5 3 2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="M12 3l10 18H2zM12 10v5M12 18v.5"/>',
  pin: '<path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  sparkle: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>'
};

export function uiIcon(name, size = 22) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${UI[name] || UI.shield}</svg>`;
}

// בוחר אייקון לכלל הגנה לפי מילות מפתח בטקסט (תצוגה בלבד)
export function ruleIcon(text) {
  if (/קרם/.test(text)) return uiIcon('bottle');
  if (/כובע/.test(text)) return uiIcon('hat');
  if (/משקפ/.test(text)) return uiIcon('glasses');
  if (/בגד/.test(text)) return uiIcon('shirt');
  if (/צל/.test(text)) return uiIcon('shade');
  return uiIcon('shield');
}
