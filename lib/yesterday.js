// השוואה לאתמול (נתוני עבר מתוך past_days=1 של Open-Meteo)
// אם חסר נתון - "אין נתון", לעולם לא ממציאים ערך.
import { describeWeatherCode } from './weather-codes.js';

export const MISSING = 'אין נתון';

// התאריך של אתמול, מחושב מהתאריך המקומי של היום (חישוב לוח שנה בלבד)
export function previousDate(dateText) {
  const [y, m, d] = dateText.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1));
  return prev.toISOString().slice(0, 10);
}

// טקסט השוואה: "חם יותר מאתמול ב-3 מעלות" / "קר יותר..." / "בדומה לאתמול"
// prefix אופציונלי שמופיע לפני הטקסט, למשל "מקסימום היום: "
export function compareText(today, yesterday, suffix = '', prefix = '') {
  if (typeof today !== 'number' || typeof yesterday !== 'number') return MISSING;
  const diff = today - yesterday;
  if (Math.abs(diff) < 1) return `${prefix}בדומה לאתמול${suffix}`;
  const degrees = Math.round(Math.abs(diff));
  const amount = degrees === 1 ? 'במעלה אחת' : `ב-${degrees} מעלות`;
  const direction = diff > 0 ? 'חם יותר' : 'קר יותר';
  return `${prefix}${direction} מאתמול${suffix} ${amount}`;
}

// weather = המבנה הפנימי (current, hourly, daily, yesterday_daily)
// מחזיר { temp_same_hour, max, condition, comparison_text, max_comparison_text }
export function computeYesterday(weather) {
  const currentTime = weather.current && weather.current.time;
  if (!currentTime) {
    return { temp_same_hour: null, max: null, condition: null, comparison_text: MISSING, max_comparison_text: MISSING };
  }

  const yDate = previousDate(currentTime.slice(0, 10));
  const sameHour = `${yDate}T${currentTime.slice(11, 13)}:00`;
  const row = (weather.hourly || []).find((r) => r.time === sameHour);
  const tempSameHour = row && typeof row.temperature_c === 'number' ? row.temperature_c : null;

  const yDay = weather.yesterday_daily && weather.yesterday_daily.date === yDate
    ? weather.yesterday_daily
    : null;
  const yMax = yDay && typeof yDay.max_c === 'number' ? yDay.max_c : null;
  const condition = yDay && yDay.weather_code !== null && yDay.weather_code !== undefined
    ? describeWeatherCode(yDay.weather_code).description
    : null;

  const todayMax = weather.daily && weather.daily[0] ? weather.daily[0].max_c : null;

  return {
    temp_same_hour: tempSameHour,
    max: yMax,
    condition,
    comparison_text: compareText(weather.current.temperature_c, tempSameHour, ' באותה שעה'),
    max_comparison_text: compareText(todayMax, yMax, '', 'מקסימום היום: ')
  };
}
