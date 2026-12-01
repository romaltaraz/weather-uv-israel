// כלי בדיקה ידנית לשלב 1: מביא נתונים אמיתיים לעיר ומדפיס את כל החישובים
// הרצה: node tools/try-weather.js haifa   (בלי שם עיר = תל אביב)
import { findCity, DEFAULT_CITY_KEY } from '../lib/cities.js';
import { getWeather } from '../lib/weather-source.js';
import { describeLocalTime } from '../lib/date-he.js';
import { describeWeatherCode } from '../lib/weather-codes.js';
import { getUvLevel, getProtectionRules } from '../lib/uv.js';
import { computeUvPeak } from '../lib/uv-peak.js';
import { computeHeat } from '../lib/heat.js';
import { computeYesterday } from '../lib/yesterday.js';
import { computeSun } from '../lib/sun.js';
import { buildTimeline } from '../lib/timeline.js';
import { collectWarnings } from '../lib/warnings.js';

const city = findCity(process.argv[2] || DEFAULT_CITY_KEY);
if (!city) {
  console.error('עיר לא מוכרת. אפשרויות: tel-aviv, jerusalem, haifa, beer-sheva, eilat, tiberias, ashdod, netanya');
  process.exit(1);
}

const { weather, source_failures } = await getWeather(city.lat, city.lon);
const c = weather.current;
const uvLevel = typeof c.uv_index === 'number' ? getUvLevel(c.uv_index) : null;
const heat = computeHeat(c.temperature_c, c.feels_like_c);
const today = weather.daily[0] || {};

console.log('עיר:', city.name, '| מקור:', weather.source, '| אזור זמן:', weather.timezone);
console.log('זמן מקומי:', describeLocalTime(c.time));
console.log('מצב:', describeWeatherCode(c.weather_code));
console.log('טמפ׳:', c.temperature_c, '| מרגיש:', c.feels_like_c, '| לחות:', c.humidity_pct, '| רוח:', c.wind_kmh, '| יום?', c.is_day);
console.log('UV:', c.uv_index, uvLevel ? uvLevel.label : 'אין נתון');
if (uvLevel) console.log('כללי הגנה:', getProtectionRules(uvLevel.key));
console.log('שיא UV:', computeUvPeak(weather.hourly, c.time.slice(0, 10)));
console.log('עומס חום:', heat.label);
console.log('אתמול:', computeYesterday(weather));
console.log('שמש:', computeSun(today.sunrise, today.sunset));
console.log('אזהרות:', collectWarnings({ uvLevel, isDay: c.is_day, heat, weatherCode: c.weather_code }));
console.log('ציר זמן (3 שעות ראשונות):', buildTimeline(weather.hourly, c.time).slice(0, 3));
console.log('ימים בתחזית:', weather.daily.length, '| מקורות שנכשלו:', source_failures);
