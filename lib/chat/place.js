// מאיפה שואלים: קודם רשימת הערים של האתר (אותן קואורדינטות, ולכן אותם מספרים), ואחר כך חיפוש בכל העולם
import { CITIES } from '../cities.js';
import { parseCoordinates } from '../location.js';

const normalize = (name) => name.replace(/[\s\-'"׳״]/g, '').replace(/יי/g, 'י').replace(/וו/g, 'ו');

// "תל אביב" → "תל אביב-יפו", "בחיפה" → "חיפה"
function fromSiteCities(name) {
  const find = (query) => CITIES.find((city) => normalize(city.name) === normalize(query)) ||
    CITIES.find((city) => city.name.startsWith(`${query}-`));
  const city = find(name) || (/^ב./.test(name) ? find(name.slice(1)) : null);
  return city ? { name: city.name, lat: city.lat, lon: city.lon } : null;
}

// מחזיר { name, lat, lon }, או null אם אין מקום כזה. זורק שגיאה אם שירות החיפוש לא עונה
export async function findPlace(name, nameEn) {
  const city = fromSiteCities(name);
  if (city) return city;

  const response = await fetch('https://geocoding-api.open-meteo.com/v1/search' +
    `?name=${encodeURIComponent(nameEn || name)}&count=5&language=he&format=json`, { signal: AbortSignal.timeout(4000) });
  if (!response.ok) throw new Error(`Geocoding HTTP ${response.status}`);
  const results = (await response.json()).results || [];
  // שם בעברית: מעדיפים תוצאה בישראל
  const found = (/[\u05D0-\u05EA]/.test(name) && results.find((r) => r.country_code === 'IL')) || results[0];
  if (!found) return null;
  const label = found.country_code === 'IL' ? name : [found.name, found.country].filter(Boolean).join(', ');
  return { name: label, lat: found.latitude, lon: found.longitude };
}

// מיקום שהגיע מהדפדפן. נבדק באותה בדיקה של /api/weather, כדי לקבל בדיוק את הנתונים שהאתר מציג. לא תקין → null
export function cleanPlace(place) {
  const coords = parseCoordinates(place?.lat, place?.lon);
  if (!coords || typeof place.name !== 'string' || !place.name.trim()) return null;
  return { name: place.name.trim().slice(0, 80), ...coords };
}
