// נתוני ציר הזמן השעתי של היום (שעות מקומיות 00:00–23:00)
import { getUvLevel } from './uv.js';
import { describeWeatherCode } from './weather-codes.js';
import { hoursOfDate, hourText } from './uv-peak.js';

// UV מעל הסף הזה מסומן כ"שעת קרינה גבוהה"
export const HIGH_UV_THRESHOLD = 6;

// hourly = כל השעות מהמבנה הפנימי, currentTime = "2026-12-01T12:16"
// מחזיר מערך: [{ hour, temp_c, uv, uv_level_key, uv_color, rain_prob, icon, is_current, is_high_uv }]
export function buildTimeline(hourly, currentTime) {
  if (!currentTime) return [];
  const today = currentTime.slice(0, 10);
  const currentHour = `${currentTime.slice(11, 13)}:00`;

  return hoursOfDate(hourly, today).map((row) => {
    const uvOk = typeof row.uv_index === 'number';
    const level = uvOk ? getUvLevel(row.uv_index) : null;
    const hour = hourText(row.time);
    return {
      hour,
      temp_c: row.temperature_c,
      uv: uvOk ? row.uv_index : null,
      uv_level_key: level ? level.key : null,
      uv_color: level ? level.color : null,
      rain_prob: row.rain_prob,
      icon: row.weather_code === null ? 'unknown' : describeWeatherCode(row.weather_code).icon,
      is_current: hour === currentHour,
      is_high_uv: uvOk && row.uv_index >= HIGH_UV_THRESHOLD
    };
  });
}
