// סט אייקונים אחיד (SVG בתוך הקוד, בלי קבצים חיצוניים)

// אייקוני מזג אוויר צבעוניים ועדינים (בסגנון אייפון): שמש צהובה, ענן לבן, טיפות תכלת
const SUN = '<circle cx="12" cy="12" r="4.4" fill="#ffd23f" stroke="none"/><path stroke="#ffd23f" stroke-width="1.6" d="M12 2.8v1.9M12 19.3v1.9M2.8 12h1.9M19.3 12h1.9M5.5 5.5l1.3 1.3M17.2 17.2l1.3 1.3M5.5 18.5l1.3-1.3M17.2 6.8l1.3-1.3"/>';
const MOON = '<path d="M16 4.5a7.5 7.5 0 1 0 4 12.4A6.2 6.2 0 0 1 16 4.5z" fill="var(--moon)" stroke="none"/>';
const CLOUD = '<path d="M7 18.5h10.2a4 4 0 0 0 .4-8 5.6 5.6 0 0 0-10.7 1.4A3.3 3.3 0 0 0 7 18.5z" fill="#fff" fill-opacity=".95" stroke="none"/>';
const CLOUD_UP = `<g transform="translate(0 -2.5)">${CLOUD}</g>`;
const DROPS = (xs) => xs.map((x) => `<path stroke="#7cc8ff" stroke-width="1.6" d="M${x} 19.5l-.9 2.4"/>`).join('');
const SMALL = (body) => `<g transform="translate(-3.2 -3.2) scale(.75)">${body}</g>`;

// מפתח = icon מה-API
const WEATHER = {
  clear: SUN,
  partly_cloudy: `${SMALL(SUN)}${CLOUD}`,
  cloudy: CLOUD,
  fog: `${CLOUD_UP}<path stroke="var(--icon-line)" stroke-opacity=".8" d="M5 19.5h14M7 22h10"/>`,
  drizzle: `${CLOUD_UP}${DROPS([10, 14])}`,
  rain: `${CLOUD_UP}${DROPS([8.5, 12, 15.5])}`,
  heavy_rain: `${CLOUD_UP}${DROPS([7.5, 10.5, 13.5, 16.5])}`,
  snow: `${CLOUD_UP}<path d="M8.5 20.5h.01M12 22h.01M15.5 20.5h.01" stroke="var(--icon-line)" stroke-width="2.4"/>`,
  thunderstorm: `${CLOUD_UP}<path fill="#ffd23f" stroke="none" d="M13 15.5l-3.2 4.3h2.6l-1.4 3.4 3.8-4.6h-2.6l1.6-3.1z"/>`,
  unknown: '<circle cx="12" cy="12" r="8" stroke-opacity=".6" stroke-dasharray="3 3"/>'
};

// אייקון מזג אוויר. בלילה, שמיים בהירים מקבלים ירח
export function weatherIcon(key, { isDay = true, size = 48, label = '' } = {}) {
  let body = WEATHER[key] || WEATHER.unknown;
  if (isDay === false && key === 'clear') body = MOON;
  if (isDay === false && key === 'partly_cloudy') body = `${SMALL(MOON)}${CLOUD}`;
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="wx-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="var(--icon-line)" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${body}</svg>`;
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
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${UI[name] || UI.shield}</svg>`;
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
