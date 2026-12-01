// לוגיקת מיקום: סדר עדיפויות, בדיקת קואורדינטות, ועיר קרובה
import { CITIES, DEFAULT_CITY_KEY, findCity } from './cities.js';

// רדיוס (בק"מ) שבתוכו נחשב שהמשתמש נמצא "באותה עיר"
export const NEAREST_CITY_RADIUS_KM = 15;

// תיאור בעברית של איך זוהה המיקום
export const SOURCE_LABELS = {
  manual: 'עיר שבחרת',
  gps: 'לפי המיקום שלך (GPS)',
  ip: 'לפי מיקום משוער (כתובת IP)',
  default: 'ברירת מחדל'
};

// שגיאה בקלט מיקום (קואורדינטות או עיר לא תקינות) - הודעה בעברית למשתמש
export class LocationError extends Error {}

// עיגול ל-4 ספרות אחרי הנקודה (בערך 11 מטר)
export function round4(value) {
  return Math.round(value * 10000) / 10000;
}

// בודק קו רוחב וקו אורך. מחזיר {lat, lon} מעוגלים, או null אם לא תקין
export function parseCoordinates(latText, lonText) {
  if (latText === null || latText === undefined || latText === '') return null;
  if (lonText === null || lonText === undefined || lonText === '') return null;
  const lat = Number(latText);
  const lon = Number(lonText);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat: round4(lat), lon: round4(lon) };
}

// מרחק בק"מ בין שתי נקודות על כדור הארץ (נוסחת Haversine)
export function distanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

// העיר הקרובה ביותר מהרשימה, רק אם היא בתוך הרדיוס. אחרת null
export function nearestCity(lat, lon, maxKm = NEAREST_CITY_RADIUS_KM) {
  let best = null;
  let bestDistance = Infinity;
  for (const city of CITIES) {
    const d = distanceKm(lat, lon, city.lat, city.lon);
    if (d < bestDistance) {
      best = city;
      bestDistance = d;
    }
  }
  return bestDistance <= maxKm ? best : null;
}

// מיקום משוער לפי כתובת IP, מהכותרות ש-Vercel מוסיף לבקשה. null אם אין
export function locationFromIpHeaders(headers) {
  if (!headers || typeof headers.get !== 'function') return null;
  const coords = parseCoordinates(
    headers.get('x-vercel-ip-latitude'),
    headers.get('x-vercel-ip-longitude')
  );
  if (!coords) return null;
  let city = headers.get('x-vercel-ip-city');
  if (city) {
    try {
      city = decodeURIComponent(city);
    } catch {
      city = null; // שם עיר מקודד בצורה שבורה - פשוט לא משתמשים בו
    }
  }
  return { ...coords, city: city || null };
}

// מחליט מאיזה מיקום להביא נתונים, לפי סדר העדיפויות:
// עיר שנבחרה ידנית ← קואורדינטות GPS ← מיקום IP ← ברירת מחדל (תל אביב)
// מחזיר: { source, latitude, longitude, name, city_key, needsGeocode }
export function resolveLocation({ cityKey, lat, lon, headers } = {}) {
  if (cityKey) {
    const city = findCity(cityKey);
    if (!city) throw new LocationError('העיר שנבחרה לא מוכרת');
    return fromCity(city, 'manual');
  }

  const hasCoords = (lat !== null && lat !== undefined && lat !== '') ||
    (lon !== null && lon !== undefined && lon !== '');
  if (hasCoords) {
    const coords = parseCoordinates(lat, lon);
    if (!coords) throw new LocationError('הקואורדינטות שנשלחו אינן תקינות');
    const near = nearestCity(coords.lat, coords.lon);
    return {
      source: 'gps',
      latitude: coords.lat,
      longitude: coords.lon,
      name: null, // ייקבע לפי Nominatim
      city_key: near ? near.key : null,
      needsGeocode: true
    };
  }

  const ip = locationFromIpHeaders(headers);
  if (ip) {
    const near = nearestCity(ip.lat, ip.lon);
    return {
      source: 'ip',
      latitude: ip.lat,
      longitude: ip.lon,
      // שם בעברית אם קרוב לעיר מהרשימה, אחרת השם מ-Vercel
      name: near ? near.name : (ip.city || 'המיקום שלך'),
      city_key: near ? near.key : null,
      needsGeocode: false
    };
  }

  return fromCity(findCity(DEFAULT_CITY_KEY), 'default');
}

function fromCity(city, source) {
  return {
    source,
    latitude: city.lat,
    longitude: city.lon,
    name: city.name,
    city_key: city.key,
    needsGeocode: false
  };
}
