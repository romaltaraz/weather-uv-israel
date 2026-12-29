// שליפת נתונים מ-Open-Meteo והמרה למבנה הפנימי האחיד של האתר
// חשוב: כל הזמנים חוזרים בזמן המקומי של המיקום (timezone=auto) ונשמרים כטקסט.
// לא ממירים אותם עם new Date() כדי לא לערבב UTC עם זמן מקומי.

const BASE_URL = 'https://api.open-meteo.com/v1/forecast';

const CURRENT = 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,uv_index,is_day';
const HOURLY = 'temperature_2m,apparent_temperature,uv_index,precipitation_probability,weather_code,wind_speed_10m,relative_humidity_2m,precipitation,wind_gusts_10m';
const DAILY = 'temperature_2m_max,temperature_2m_min,uv_index_max,sunrise,sunset,precipitation_probability_max,weather_code';

export function buildOpenMeteoUrl(lat, lon) {
  return `${BASE_URL}?latitude=${lat}&longitude=${lon}` +
    `&current=${CURRENT}&hourly=${HOURLY}&daily=${DAILY}` +
    '&timezone=auto&wind_speed_unit=kmh&past_days=1&forecast_days=7';
}

// מביא נתונים ומחזיר אותם במבנה הפנימי. זורק שגיאה אם השירות לא זמין
export async function fetchOpenMeteo(lat, lon) {
  const response = await fetch(buildOpenMeteoUrl(lat, lon), {
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error(`Open-Meteo HTTP ${response.status}`);
  const data = await response.json();
  return normalizeOpenMeteo(data);
}

// ערך מתוך מערך, או null אם חסר
function at(array, i) {
  if (!Array.isArray(array)) return null;
  const value = array[i];
  return value === undefined ? null : value;
}

const FOG_CODES = [45, 48];

// הקוד היומי של Open-Meteo הוא המצב ה"חמור" ביותר ביממה, ולכן שעת ערפל אחת בלילה מסמנת יום שלם כערפל.
// ערפל נשאר רק אם הוא לפחות בחצי משעות האור. אחרת: המצב הנפוץ בשעות האור (בתיקו, המעונן יותר).
// גשם, שלג וסופות לא משתנים. אם חסרות שעות או זריחה ושקיעה, נשאר הקוד המקורי.
export function representativeDayCode(day, hourly) {
  if (!FOG_CODES.includes(day.weather_code) || !day.sunrise || !day.sunset) return day.weather_code;
  const codes = hourly
    .filter((row) => row.time >= day.sunrise && row.time <= day.sunset && row.weather_code !== null)
    .map((row) => row.weather_code);
  const clearOfFog = codes.filter((code) => !FOG_CODES.includes(code));
  if (codes.length === 0 || clearOfFog.length <= codes.length / 2) return day.weather_code;

  const count = (code) => clearOfFog.filter((other) => other === code).length;
  return clearOfFog.reduce((best, code) =>
    (count(code) > count(best) || (count(code) === count(best) && code > best) ? code : best));
}

// ממיר את התשובה הגולמית של Open-Meteo למבנה הפנימי
export function normalizeOpenMeteo(data) {
  const c = data.current || {};
  const h = data.hourly || {};
  const d = data.daily || {};

  const current = {
    time: c.time || null,
    temperature_c: c.temperature_2m ?? null,
    feels_like_c: c.apparent_temperature ?? null,
    humidity_pct: c.relative_humidity_2m ?? null,
    wind_kmh: c.wind_speed_10m ?? null,
    weather_code: c.weather_code ?? null,
    uv_index: c.uv_index ?? null,
    is_day: c.is_day === undefined || c.is_day === null ? null : c.is_day === 1
  };

  const hourly = (h.time || []).map((time, i) => ({
    time,
    temperature_c: at(h.temperature_2m, i),
    feels_like_c: at(h.apparent_temperature, i),
    uv_index: at(h.uv_index, i),
    rain_prob: at(h.precipitation_probability, i),
    weather_code: at(h.weather_code, i),
    wind_kmh: at(h.wind_speed_10m, i),
    humidity_pct: at(h.relative_humidity_2m, i),
    rain_mm: at(h.precipitation, i),
    gust_kmh: at(h.wind_gusts_10m, i)
  }));

  const allDays = (d.time || []).map((date, i) => ({
    date,
    max_c: at(d.temperature_2m_max, i),
    min_c: at(d.temperature_2m_min, i),
    uv_max: at(d.uv_index_max, i),
    sunrise: at(d.sunrise, i),
    sunset: at(d.sunset, i),
    rain_prob: at(d.precipitation_probability_max, i),
    weather_code: at(d.weather_code, i)
  })).map((day) => ({ ...day, weather_code: representativeDayCode(day, hourly) }));

  // מפרידים את "אתמול" (past_days=1) מהתחזית לפי התאריך המקומי של היום
  const today = current.time ? current.time.slice(0, 10) : null;
  const pastDays = allDays.filter((day) => today && day.date < today);
  const forecastDays = allDays.filter((day) => !today || day.date >= today);

  return {
    source: 'open-meteo',
    timezone: data.timezone || null,
    current,
    hourly,
    daily: forecastDays,
    yesterday_daily: pastDays.length ? pastDays[pastDays.length - 1] : null
  };
}
