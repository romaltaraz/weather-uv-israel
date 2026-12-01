// מקור גיבוי: WeatherAPI.com (רק אם מוגדר WEATHERAPI_KEY)
// הוא נותן רק "מצב נוכחי", בלי תחזית שעתית או יומית ובלי אתמול.
// לכן הנתונים האלה יהיו ריקים, והאתר יציג "אין נתון" במקומם.

// WeatherAPI משתמש בקודי מזג אוויר משלו. כאן ממירים אותם לקודי WMO (כמו ב-Open-Meteo)
const CODE_TO_WMO = {
  1000: 0, 1003: 2, 1006: 3, 1009: 3, 1030: 45, 1135: 45, 1147: 48,
  1063: 80, 1066: 85, 1069: 66, 1072: 56, 1087: 95, 1114: 73, 1117: 75,
  1150: 51, 1153: 53, 1168: 56, 1171: 57, 1180: 61, 1183: 61, 1186: 63,
  1189: 63, 1192: 65, 1195: 65, 1198: 66, 1201: 67, 1204: 66, 1207: 67,
  1210: 71, 1213: 71, 1216: 73, 1219: 73, 1222: 75, 1225: 75, 1237: 77,
  1240: 80, 1243: 81, 1246: 82, 1249: 85, 1252: 86, 1255: 85, 1258: 86,
  1261: 77, 1264: 77, 1273: 95, 1276: 95, 1279: 95, 1282: 96
};

export async function fetchWeatherApi(lat, lon, apiKey) {
  const url = 'https://api.weatherapi.com/v1/current.json' +
    `?key=${encodeURIComponent(apiKey)}&q=${lat},${lon}&aqi=no`;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`WeatherAPI HTTP ${response.status}`);
  const data = await response.json();
  return normalizeWeatherApi(data);
}

// ממיר את התשובה של WeatherAPI לאותו מבנה פנימי של Open-Meteo
export function normalizeWeatherApi(data) {
  const c = data.current || {};
  const loc = data.location || {};
  // localtime מגיע בצורה "2026-12-01 9:05" - הופכים לפורמט "2026-12-01T09:05"
  const time = toIsoLocal(loc.localtime);
  const code = c.condition ? CODE_TO_WMO[c.condition.code] : undefined;

  return {
    source: 'weatherapi',
    timezone: loc.tz_id || null,
    current: {
      time,
      temperature_c: c.temp_c ?? null,
      feels_like_c: c.feelslike_c ?? null,
      humidity_pct: c.humidity ?? null,
      wind_kmh: c.wind_kph ?? null,
      weather_code: code ?? null,
      uv_index: c.uv ?? null,
      is_day: c.is_day === undefined || c.is_day === null ? null : c.is_day === 1
    },
    hourly: [],
    daily: [],
    yesterday_daily: null
  };
}

function toIsoLocal(text) {
  const match = /^(\d{4}-\d{2}-\d{2}) (\d{1,2}):(\d{2})$/.exec(text || '');
  if (!match) return null;
  return `${match[1]}T${match[2].padStart(2, '0')}:${match[3]}`;
}
