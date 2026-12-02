// זריחה, שקיעה ושעת זהב (בקירוב)
// שעת זהב (Golden Hour): שעה אחת בלבד - השעה האחרונה לפני השקיעה.
// חישוב פשוט על שעות מקומיות כטקסט, בלי אזורי זמן.
import { formatTime } from './date-he.js';

// "06:05" → 365 דקות מחצות
function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

// 365 → "06:05"
function toHhmm(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// מקבל את sunrise ו-sunset של היום (זמן מקומי) ומחזיר:
// { sunrise, sunset, golden_hour: {from,to} }
// ערך חסר → null
export function computeSun(sunriseIso, sunsetIso) {
  const sunrise = formatTime(sunriseIso);
  const sunset = formatTime(sunsetIso);

  const goldenHour = sunset
    ? { from: toHhmm(Math.max(toMinutes(sunset) - 60, 0)), to: sunset }
    : null;

  return { sunrise, sunset, golden_hour: goldenHour };
}
