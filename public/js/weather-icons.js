// אייקוני מזג אוויר מונפשים: גשם יורד, ברק מהבהב, קרני שמש מסתובבות, שלג נופל.
// בהשראת רכיב Animated Weather Icons (React + framer-motion), כתוב מחדש ב-SVG רגיל.
// התנועה עצמה מוגדרת ב-CSS (css/weather-icons.css), בלי ספריות.

// a(שם, השהיה) - מוסיף לאלמנט אנימציה מ-CSS. השהיה בשניות
const a = (name, delay = 0) => `class="wx-a wx-${name}" style="--d:${delay}s"`;

// צורת ענן, בכמה גבהים (כמו במקור)
const CLOUD_HIGH = 'M36 20H14a7 7 0 01-.5-14A9 9 0 0134 8a6 6 0 012 12z';
const CLOUD_MID = 'M36 22H14a7 7 0 01-.5-14A9 9 0 0134 10a6 6 0 012 12z';
const CLOUD_BIG = 'M36 30H14a8 8 0 01-.5-16A10 10 0 0134 16a7 7 0 012 14z';
const CLOUD_LOW = 'M38 34H18a7 7 0 01-.5-14A9 9 0 0136 22a6 6 0 012 12z';
const MOON_PATH = 'M30 9a15 15 0 1 0 6 25 12 12 0 0 1-6-25z'; // סהר (במקור יצא חצי עיגול)

// ענן: מילוי שקוף מאוד וקו מתאר
const cloud = (d, color, fill = color, fillOpacity = 0.12) =>
  `<path d="${d}" fill="${fill}" opacity="${fillOpacity}"/><path d="${d}" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;

// שמש: קרניים מסתובבות ומהבהבות, ועיגול "נושם"
const SUN = `<g ${a('spin12')}>${[0, 45, 90, 135, 180, 225, 270, 315].map((deg) =>
  `<line x1="24" y1="6" x2="24" y2="10" stroke="#FBBF24" stroke-width="2" stroke-linecap="round" transform="rotate(${deg} 24 24)" ${a('glow', deg / 360)}/>`).join('')}</g>
  <circle cx="24" cy="24" r="8" fill="#FBBF24" opacity=".2" ${a('breathe')}/>
  <circle cx="24" cy="24" r="8" stroke="#FBBF24" stroke-width="2"/>`;

// ירח עם כוכבים מנצנצים
const MOON = `<path d="${MOON_PATH}" fill="#A78BFA" opacity=".15"/>
  <path d="${MOON_PATH}" stroke="#A78BFA" stroke-width="2" stroke-linecap="round"/>
  ${[[38, 10, 0], [42, 18, 0.5], [34, 5, 1], [43, 11, 1.5]].map(([cx, cy, d]) =>
    `<circle cx="${cx}" cy="${cy}" r="1" fill="#A78BFA" ${a('twinkle', d)}/>`).join('')}`;

// ענן שזז לאט מצד לצד
const CLOUD = `<g ${a('drift')}>${cloud(CLOUD_BIG, '#94A3B8')}</g>`;

// טיפות גשם שנופלות מתחת לענן
const rain = (xs, speed) => `${cloud(CLOUD_MID, '#60A5FA', '#60A5FA', 0.1)}
  ${xs.map(([x, d]) => `<line x1="${x}" y1="26" x2="${x}" y2="30" stroke="#60A5FA" stroke-width="2" stroke-linecap="round" ${a(`fall-${speed}`, d)}/>`).join('')}`;

const HEAVY_RAIN = `${cloud(CLOUD_HIGH, '#3B82F6', '#3B82F6', 0.1)}
  ${[[14, 0], [19, 0.15], [24, 0.3], [29, 0.1], [34, 0.4], [37, 0.25]].map(([x, d]) =>
    `<line x1="${x}" y1="24" x2="${x - 2}" y2="30" stroke="#3B82F6" stroke-width="1.5" stroke-linecap="round" ${a('pour', d)}/>`).join('')}`;

// פתיתי שלג שנופלים ומתנדנדים (פעם ימינה, פעם שמאלה)
const SNOW = `${cloud(CLOUD_MID, '#CBD5E1', '#CBD5E1', 0.15)}
  ${[[16, 0], [22, 0.5], [28, 0.2], [34, 0.7], [19, 1], [31, 0.4]].map(([x, d], i) =>
    `<circle cx="${x}" cy="26" r="1.5" fill="#CBD5E1" ${a(i % 2 === 0 ? 'snow-r' : 'snow-l', d)}/>`).join('')}`;

// ברק שמהבהב פעמיים בכל 3 שניות
const BOLT = 'M26 20l-3 8h6l-3 10';
const THUNDER = `${cloud(CLOUD_HIGH, '#94A3B8', '#F59E0B', 0.08)}
  <path d="${BOLT}" stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" ${a('flash')}/>
  <path d="${BOLT}" fill="#F59E0B" ${a('flash-fill')}/>`;

// ערפל: ענן ומתחתיו פסי ערפל שנעים לאט (רק פסים, בלי ענן, לא נראו כמו מזג אוויר)
const FOG = `${cloud(CLOUD_MID, '#94A3B8')}
  ${[[28, 30, 0], [34, 24, 0.5], [40, 16, 1]].map(([y, w, d]) =>
    `<line x1="${24 - w / 2}" y1="${y}" x2="${24 + w / 2}" y2="${y}" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round" ${a('mist', d)}/>`).join('')}`;

// שמש קטנה (או ירח קטן בלילה) מאחורי ענן
const SMALL_SUN = `<g ${a('spin20')}>${[0, 60, 120, 180, 240, 300].map((deg) =>
  `<line x1="16" y1="6" x2="16" y2="9" stroke="#FBBF24" stroke-width="1.5" stroke-linecap="round" transform="rotate(${deg} 16 16)"/>`).join('')}</g>
  <circle cx="16" cy="16" r="6" stroke="#FBBF24" stroke-width="1.5" fill="#FBBF24" fill-opacity=".15"/>`;
const SMALL_MOON = `<g transform="translate(-1 1) scale(.6)"><path d="${MOON_PATH}" fill="#A78BFA" opacity=".15"/>
  <path d="${MOON_PATH}" stroke="#A78BFA" stroke-width="2.5" stroke-linecap="round"/></g>`;
const partly = (behind) => `${behind}<g ${a('drift-sm')}>${cloud(CLOUD_LOW, '#94A3B8')}</g>`;

// מפתח = icon מה-API
const WEATHER = {
  clear: SUN,
  partly_cloudy: partly(SMALL_SUN),
  cloudy: CLOUD,
  fog: FOG,
  drizzle: rain([[19, 0], [29, 0.5]], 'slow'),
  rain: rain([[16, 0], [22, 0.3], [28, 0.6], [34, 0.15]], 'fast'),
  heavy_rain: HEAVY_RAIN,
  snow: SNOW,
  thunderstorm: THUNDER,
  unknown: '<circle cx="24" cy="24" r="16" stroke="var(--icon-line)" stroke-width="2" stroke-opacity=".6" stroke-dasharray="6 6"/>'
};

// אייקון מזג אוויר. בלילה, שמיים בהירים מקבלים ירח
export function weatherIcon(key, { isDay = true, size = 48, label = '' } = {}) {
  let body = WEATHER[key] || WEATHER.unknown;
  if (isDay === false && key === 'clear') body = MOON;
  if (isDay === false && key === 'partly_cloudy') body = partly(SMALL_MOON);
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="wx-icon" width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" ${a11y}>${body}</svg>`;
}
