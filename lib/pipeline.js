// ה-pipeline המלא של האתר. משותף ל-/api/weather ול-/api/daily-report.
// 1. מיקום  2. נתונים חיצוניים  3. חישובים קבועים  4. טקסט AI (עם בדיקה)  5. JSON במבנה קבוע
import { randomUUID } from 'node:crypto';
import { resolveLocation, fromSearch, SOURCE_LABELS } from './location.js';
import { reverseGeocode, searchPlace } from './geocode.js';
import { getWeather } from './weather-source.js';
import { describeLocalTime, weekdayName } from './date-he.js';
import { describeWeatherCode } from './weather-codes.js';
import { getUvLevel, getProtectionRules } from './uv.js';
import { computeUvPeak } from './uv-peak.js';
import { computeHeat } from './heat.js';
import { computeYesterday } from './yesterday.js';
import { computeSun } from './sun.js';
import { buildTimeline } from './timeline.js';
import { computeDay, resolveDate } from './day.js';
import { collectWarnings } from './warnings.js';
import { generateAiTexts, skippedAiTexts } from './ai/generate.js';
import { logRun, round2 } from './log.js';

export const ATTRIBUTION = 'נתוני מזג אוויר: Open-Meteo.com (CC BY 4.0)';

// params = { cityKey, q, lat, lon, headers, date, skipAi }. זורק LocationError או WeatherUnavailableError
export async function runWeatherPipeline(params, { env = process.env, logger } = {}) {
  const started = Date.now();
  const runId = randomUUID();

  // 1. מיקום (במקביל: שם המקום מ-Nominatim ונתוני מזג האוויר)
  const resolved = resolveLocation(params);
  const location = resolved.searchQuery ? fromSearch(await searchPlace(resolved.searchQuery)) : resolved;
  const [geo, { weather, source_failures }] = await Promise.all([
    location.needsGeocode ? reverseGeocode(location.latitude, location.longitude) : null,
    getWeather(location.latitude, location.longitude, env)
  ]);
  const locationName = geo ? geo.name : location.name;

  // 2. חישובים קבועים
  const c = weather.current;
  const date = resolveDate(params.date, weather); // היום, אלא אם ביקשו תאריך אחר מהתחזית
  const today = weather.daily[0] || null;
  const code = describeWeatherCode(c.weather_code);
  const uvLevel = typeof c.uv_index === 'number' ? getUvLevel(c.uv_index) : null;
  const protectionRules = uvLevel ? getProtectionRules(uvLevel.key) : [];
  const peak = computeUvPeak(weather.hourly, c.time.slice(0, 10));
  const heat = computeHeat(c.temperature_c, c.feels_like_c);
  const local = describeLocalTime(c.time);
  const currentRow = buildTimeline(weather.hourly, c.time).find((h) => h.is_current);
  const rainProb = today && typeof today.rain_prob === 'number'
    ? today.rain_prob
    : (currentRow ? currentRow.rain_prob : null);

  // 3. AI: מקבל רק נתונים שכבר חושבו
  const aiInput = {
    location_name: locationName,
    weekday: local.weekday,
    local_time: local.time,
    local_date: c.time.slice(0, 10),
    local_hour: c.time.slice(11, 13),
    latitude: location.latitude,
    longitude: location.longitude,
    condition: code.description,
    temperature_c: c.temperature_c,
    feels_like_c: c.feels_like_c,
    humidity_pct: c.humidity_pct,
    wind_kmh: c.wind_kmh,
    rain_prob: rainProb,
    uv_index: c.uv_index,
    uv_level_key: uvLevel ? uvLevel.key : null,
    uv_label: uvLevel ? uvLevel.label : null,
    protection_rules: protectionRules,
    heat_label: heat.level_key ? heat.label : null,
    is_day: c.is_day,
    is_precipitation: code.isPrecipitation
  };
  const ai = params.skipAi ? skippedAiTexts() : await generateAiTexts(aiInput, { env, runId, logger });

  // 4. ה-JSON במבנה הקבוע
  const result = {
    run_id: runId,
    generated_at: new Date().toISOString(),
    location: {
      name: locationName,
      source: location.source,
      source_label: SOURCE_LABELS[location.source],
      latitude: location.latitude,
      longitude: location.longitude,
      city_key: location.city_key
    },
    local: { date: local.date, weekday: local.weekday, time: local.time, timezone: weather.timezone },
    current: {
      condition: code.description,
      icon: code.icon,
      scene: code.scene,
      temperature_c: c.temperature_c,
      feels_like_c: c.feels_like_c,
      humidity_pct: c.humidity_pct,
      wind_kmh: c.wind_kmh,
      is_day: c.is_day,
      is_precipitation: code.isPrecipitation
    },
    uv: {
      index: c.uv_index,
      level_key: uvLevel ? uvLevel.key : null,
      level_label: uvLevel ? uvLevel.label : 'אין נתון',
      color: uvLevel ? uvLevel.color : null,
      protection_rules: protectionRules,
      max_today: peak.max_today,
      max_hour: peak.max_hour,
      high_windows: peak.high_windows,
      hourly_note: peak.note
    },
    heat: { level_key: heat.level_key, label: heat.label, text: heat.text, color: heat.color },
    warnings: collectWarnings({ uvLevel, isDay: c.is_day, heat, weatherCode: c.weather_code }),
    yesterday: computeYesterday(weather),
    sun: today ? computeSun(today.sunrise, today.sunset) : computeSun(null, null),
    timeline: buildTimeline(weather.hourly, c.time, date),
    day: computeDay(weather, date),
    daily: weather.daily.map(dailyCard),
    ai: {
      daily_summary: ai.daily_summary,
      uv_explanation: ai.uv_explanation,
      daily_recommendation: ai.daily_recommendation,
      generated_by: ai.generated_by,
      validation: ai.validation,
      provider: ai.provider,
      model: ai.model,
      prompt_version: ai.prompt_version
    },
    meta: {
      weather_source: weather.source,
      attribution: ATTRIBUTION,
      source_failures,
      duration_ms: Date.now() - started
    }
  };

  logRun('weather_run', {
    run_id: runId,
    location: { source: location.source, city_key: location.city_key, latitude: round2(location.latitude), longitude: round2(location.longitude) },
    weather_source: weather.source,
    source_failures,
    uv_level: result.uv.level_key,
    heat_level: heat.level_key,
    warnings: result.warnings.map((w) => w.type),
    ai_generated_by: ai.generated_by,
    duration_ms: result.meta.duration_ms
  }, logger);

  return result;
}

// כרטיס יום אחד בתחזית ל-7 ימים
function dailyCard(day) {
  const uvOk = typeof day.uv_max === 'number';
  return {
    date: day.date,
    weekday: weekdayName(day.date),
    min_c: day.min_c,
    max_c: day.max_c,
    uv_max: day.uv_max,
    uv_level_key: uvOk ? getUvLevel(day.uv_max).key : null,
    rain_prob: day.rain_prob,
    icon: day.weather_code === null ? 'unknown' : describeWeatherCode(day.weather_code).icon
  };
}
