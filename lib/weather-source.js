// מקבל נתוני מזג אוויר עם גיבוי:
// Open-Meteo → בדיקת סבירות → (אם נכשל) WeatherAPI → בדיקת סבירות → אחרת שגיאה
import { fetchOpenMeteo } from './open-meteo.js';
import { fetchWeatherApi } from './weatherapi.js';
import { checkWeather } from './sanity.js';

// שגיאה כשאין אף מקור תקין. ה-API יחזיר אותה כ-JSON בעברית עם סטטוס 502
export class WeatherUnavailableError extends Error {
  constructor(sourceFailures) {
    super('לא הצלחנו לקבל נתוני מזג אוויר תקינים כרגע. נסו שוב בעוד כמה דקות.');
    this.sourceFailures = sourceFailures;
  }
}

// מחזיר { weather, source_failures[] }
// source_failures מתעד כל מקור שנכשל ולמה (מוצג ב-meta ובלוג)
export async function getWeather(lat, lon, env = process.env) {
  const failures = [];

  const primary = await tryProvider('open-meteo', () => fetchOpenMeteo(lat, lon), failures);
  if (primary) return { weather: primary, source_failures: failures };

  if (env.WEATHERAPI_KEY) {
    const backup = await tryProvider(
      'weatherapi',
      () => fetchWeatherApi(lat, lon, env.WEATHERAPI_KEY),
      failures
    );
    if (backup) return { weather: backup, source_failures: failures };
  } else {
    failures.push({ source: 'weatherapi', reason: 'לא מוגדר מפתח WEATHERAPI_KEY' });
  }

  throw new WeatherUnavailableError(failures);
}

// מנסה מקור אחד. מחזיר את הנתונים אם תקינים, אחרת null ומוסיף סיבה לרשימה
async function tryProvider(name, fetcher, failures) {
  try {
    const weather = await fetcher();
    const check = checkWeather(weather);
    if (check.ok) return weather;
    failures.push({ source: name, reason: 'נתונים לא סבירים', details: check.problems.slice(0, 5) });
  } catch (error) {
    failures.push({ source: name, reason: error.message });
  }
  return null;
}
