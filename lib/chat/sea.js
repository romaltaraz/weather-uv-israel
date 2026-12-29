// האם יש ים במקום שעליו שאלו. נקבע בקוד לפי מיקום, ולא על ידי ה-AI.
import { CITIES } from '../cities.js';

// ערים מהרשימה של האתר שיש בהן חוף (ים תיכון, ים סוף או כנרת)
const BEACH_CITIES = new Set(['tel-aviv', 'haifa', 'eilat', 'tiberias', 'ashdod', 'netanya', 'ashkelon', 'bat-yam', 'herzliya',
  'hadera', 'tirat-carmel', 'nahariya', 'acre', 'kiryat-yam', 'rishon-lezion']);
const BEACHES = [...CITIES.filter((city) => BEACH_CITIES.has(city.key)), { name: 'עין בוקק', lat: 31.2, lon: 35.363 }];

// קווי החוף בקירוב, למקומות שאינם ברשימת הערים (יישוב קטן או מיקום GPS)
const SHORES = [
  [[31.22, 34.2], [31.53, 34.43], [31.67, 34.545], [31.82, 34.635], [32.05, 34.745], [32.33, 34.848], [32.5, 34.888],
    [32.7, 34.94], [32.83, 34.965], [32.815, 35.01], [32.83, 35.055], [32.92, 35.07], [33.09, 35.104], [33.3, 35.19]],
  [[31.77, 35.5], [31.46, 35.4], [31.2, 35.365], [31.08, 35.385]],
  [[32.89, 35.56], [32.79, 35.545], [32.71, 35.575], [32.76, 35.64], [32.86, 35.645], [32.89, 35.56]],
  [[29.49, 34.905], [29.55, 34.955], [29.54, 34.98], [29.45, 34.98]]
];
const MAX_KM_FROM_SHORE = 3;

const SEA_WORD = /(^|[^\u05D0-\u05EA])(ו?[לבה]?ים|ו?[לבמה]?חו(?:ף|פים))(?![\u05D0-\u05EA])/;
const CITY_NAMES_WITH_SEA = /(בת|קריי?ת)[\s-]ים/g;

// "ים" או "חוף" כמילה שלמה. "מים" לא נחשב, "בת ים" ו"קריית ים" הן שמות של ערים
export const mentionsSea = (text) => SEA_WORD.test(String(text ?? '').replace(CITY_NAMES_WITH_SEA, ''));

const inIsraelArea = ({ lat, lon }) => lat > 29.4 && lat < 33.4 && lon > 34.2 && lon < 35.9;

// הפרש בק"מ (מזרח, צפון). מדויק מספיק למרחקים בתוך הארץ
const offsetKm = (from, to) => [(to.lon - from.lon) * 111.3 * Math.cos((from.lat * Math.PI) / 180), (to.lat - from.lat) * 111.3];
const distanceKm = (from, to) => Math.hypot(...offsetKm(from, to));

function kmToSegment(place, a, b) {
  const [ax, ay] = offsetKm(place, { lat: a[0], lon: a[1] });
  const [bx, by] = offsetKm(place, { lat: b[0], lon: b[1] });
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy)));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

// true / false, או null כשאי אפשר לדעת (מקום בחו"ל)
export function hasSea(place) {
  const city = CITIES.find(({ name }) => name === place.name);
  if (city) return BEACH_CITIES.has(city.key);
  if (mentionsSea(place.name)) return true; // "ים המלח", "חוף דור"
  if (!inIsraelArea(place)) return null;
  return SHORES.some((shore) => shore.slice(1).some((point, i) => kmToSegment(place, shore[i], point) <= MAX_KM_FROM_SHORE));
}

export const nearestBeach = (place) => BEACHES.reduce((a, b) => (distanceKm(place, b) < distanceKm(place, a) ? b : a)).name;

const inPlace = (name) => (name === 'המיקום שלך' ? 'במיקום שלך' : /^[\u05D0-\u05EA]/.test(name) ? `ב${name}` : `ב-${name}`);

export const noSeaNote = (place) => `${inPlace(place.name)} אין חוף ים.`;

export function noSeaReply(place) {
  const beach = nearestBeach(place);
  return `${noSeaNote(place)} 🏖️\nהחוף הקרוב ביותר ברשימה שלי הוא ב${beach}.\nרוצים שאבדוק שם? כתבו "כדאי ללכת לים ב${beach}?"`;
}
