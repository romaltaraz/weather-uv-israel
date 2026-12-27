// סיכום של יום שלם (ולא של "עכשיו"): בשביל המייל היומי והבוט.
// ב-07:00 ה-UV הוא כמעט 0, ולכן מי שכותב על כל היום צריך את ערכי השיא של היום.
// הכול מחושב עם הכללים הקבועים הקיימים (uv, uv-peak, heat, warnings), בלי AI ובלי ספים חדשים.
import { LocationError } from './location.js';
import { weekdayName } from './date-he.js';
import { describeWeatherCode } from './weather-codes.js';
import { UV_LEVELS, getUvLevel, getProtectionRules } from './uv.js';
import { computeUvPeak, findWindows, hoursOfDate, hourText } from './uv-peak.js';
import { computeHeat } from './heat.js';
import { collectWarnings } from './warnings.js';
import { isRainLikely } from './rain.js';

const FORECAST_DAYS = 7;
const MISSING = 'אין נתון';
const DAY_MS = 24 * 60 * 60 * 1000;

const levelMin = (key) => UV_LEVELS.find((level) => level.key === key).min;
const isNumber = (value) => typeof value === 'number';

// "2026-12-22" → מספר לחישוב הפרש ימים, או null אם זה לא תאריך אמיתי (כמו 30 בפברואר)
function parseDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const ms = Date.parse(`${text}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === text ? ms : null;
}

// איזה תאריך לסכם. בלי בקשה מפורשת: היום (בזמן המקומי של המיקום).
// 400 = התאריך לא בתחזית. 502 = התאריך תקין, אבל במקור הגיבוי אין תחזית לימים הבאים
export function resolveDate(requested, weather) {
  const today = weather.current.time.slice(0, 10);
  if (!requested || requested === today) return today;
  if (weather.daily.some((day) => day.date === requested)) return requested;

  const ms = parseDate(requested);
  const daysAhead = ms === null ? -1 : (ms - parseDate(today)) / DAY_MS;
  if (daysAhead > 0 && daysAhead < FORECAST_DAYS) {
    throw new LocationError('אין כרגע תחזית לתאריך שביקשת. נסו שוב בעוד כמה דקות.', 502);
  }
  throw new LocationError('התאריך שביקשת לא נמצא בתחזית ל-7 הימים הקרובים');
}

// התחזית מגיעה לפי שעות שלמות. כאן מוסיפים נקודה בכל חצי שעה: הממוצע של שתי השעות שסביבה.
// אם אחת מהן חסרה, גם חצי השעה חסרה (null) ולא מנחשים.
// הערכים מעוגלים כמו ב-getUvLevel, כדי שהשעות יתאימו תמיד לרמה שמוצגת.
function halfHourUv(hours) {
  const points = [];
  hours.forEach((row, i) => {
    points.push({ time: row.time, uv_index: row.uv_index });
    const next = hours[i + 1];
    if (!next || Number(next.time.slice(11, 13)) !== Number(row.time.slice(11, 13)) + 1) return;
    const known = isNumber(row.uv_index) && isNumber(next.uv_index);
    points.push({
      time: `${row.time.slice(0, 14)}30`,
      uv_index: known ? (row.uv_index + next.uv_index) / 2 : null
    });
  });
  return points.map((p) => ({ ...p, uv_index: isNumber(p.uv_index) ? Math.round(p.uv_index) : null }));
}

// weather = המבנה הפנימי האחיד, date = "YYYY-MM-DD". ערך חסר → null (או רשימה ריקה)
export function computeDay(weather, date) {
  const daily = weather.daily.find((day) => day.date === date) || {};
  const hours = hoursOfDate(weather.hourly, date);
  const weatherCode = daily.weather_code ?? null;
  const code = describeWeatherCode(weatherCode);

  const tempMax = daily.max_c ?? null;
  const feels = hours.map((row) => row.feels_like_c).filter(isNumber);
  const feelsMax = feels.length ? Math.max(...feels) : null;

  const peak = computeUvPeak(weather.hourly, date);
  const uvLevel = peak.has_data ? getUvLevel(peak.max_today) : null;
  const uvPoints = halfHourUv(hours);

  // בלי נתוני טמפרטורה אי אפשר לומר "אין אזהרה", ולכן כתוב "אין נתון"
  const heat = computeHeat(tempMax, feelsMax);
  const heatKnown = isNumber(tempMax) && isNumber(feelsMax);

  return {
    date,
    weekday: weekdayName(date),
    condition: code.description,
    icon: code.icon,
    temp_min_c: daily.min_c ?? null,
    temp_max_c: tempMax,
    feels_like_max_c: feelsMax,
    rain_prob_max: daily.rain_prob ?? null,
    rain_hours: hours.filter((row) => isRainLikely(row.rain_prob)).map((row) => hourText(row.time)),
    uv_max: peak.max_today,
    uv_max_hour: peak.max_hour,
    uv_level_key: uvLevel ? uvLevel.key : null,
    uv_level_label: uvLevel ? uvLevel.label : MISSING,
    protection_rules: uvLevel ? getProtectionRules(uvLevel.key) : [],
    // חלונות בצעדים של חצי שעה. "to" הוא הנקודה האחרונה (כולל) שבה הקרינה עדיין ברמה הזו,
    // כמו ב-findWindows: "to": "13:30" אומר שב-13:30 עוד צריך הגנה, וב-14:00 כבר לא
    protection_windows: findWindows(uvPoints, levelMin('moderate')),
    high_uv_windows: findWindows(uvPoints, levelMin('high')),
    heat: { level_key: heat.level_key, label: heatKnown ? heat.label : MISSING, text: heat.text },
    warnings: collectWarnings({ uvLevel, isDay: true, heat, weatherCode })
  };
}
