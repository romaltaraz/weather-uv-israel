// תרגום בין שמות מקומות לקואורדינטות, בשני הכיוונים:
// reverseGeocode: שם מקום (בעברית) מתוך קואורדינטות GPS, בעזרת OpenStreetMap Nominatim.
// searchPlace: קואורדינטות מתוך שם מקום, בעזרת Open-Meteo Geocoding.
import { LocationError } from './location.js';

// אם השירות לא עונה תוך 3 שניות או נכשל - מחזירים "המיקום שלך"

export const GEOCODE_FALLBACK_NAME = 'המיקום שלך';
const USER_AGENT = 'weather-uv-israel/1.0 (BGU Information Systems student project)';

export async function reverseGeocode(lat, lon) {
  const url = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2' +
    `&lat=${lat}&lon=${lon}&zoom=10&accept-language=he`;
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(3000)
    });
    if (!response.ok) return { name: GEOCODE_FALLBACK_NAME, ok: false };
    const data = await response.json();
    const a = data.address || {};
    // לוקחים את השם הכי "עירוני" שקיים
    const name = a.city || a.town || a.village || a.municipality || a.county || data.name;
    return name ? { name, ok: true } : { name: GEOCODE_FALLBACK_NAME, ok: false };
  } catch {
    return { name: GEOCODE_FALLBACK_NAME, ok: false };
  }
}

// מחפש מקום לפי שם חופשי (בלי מפתח). מחזיר { name, lat, lon }
// אין תוצאה → 404. השירות לא ענה תוך 3 שניות או נכשל → 502
export async function searchPlace(query) {
  const url = 'https://geocoding-api.open-meteo.com/v1/search' +
    `?name=${encodeURIComponent(query)}&count=1&language=he`;
  let place;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    place = (await response.json()).results?.[0];
  } catch {
    throw new LocationError('חיפוש המקומות לא זמין כרגע. נסו שוב בעוד כמה דקות.', 502);
  }
  if (!place) throw new LocationError('לא מצאנו את המקום שביקשת', 404);
  return { name: place.name, lat: place.latitude, lon: place.longitude };
}
