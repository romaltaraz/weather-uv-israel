// מיקום בצד הדפדפן: העיר שנבחרה ידנית (נשמרת ב-URL וב-localStorage) ומיקום GPS

const STORAGE_KEY = 'weather-uv:city';

export const CITY_OPTIONS = [
  { key: 'tel-aviv', name: 'תל אביב-יפו' },
  { key: 'jerusalem', name: 'ירושלים' },
  { key: 'haifa', name: 'חיפה' },
  { key: 'beer-sheva', name: 'באר שבע' },
  { key: 'eilat', name: 'אילת' },
  { key: 'tiberias', name: 'טבריה' },
  { key: 'ashdod', name: 'אשדוד' },
  { key: 'netanya', name: 'נתניה' }
];

const isKnownCity = (key) => CITY_OPTIONS.some((c) => c.key === key);

// localStorage עלול להיות חסום (גלישה פרטית) - לכן תמיד בתוך try/catch
export function loadSavedCity() {
  try {
    const key = localStorage.getItem(STORAGE_KEY);
    return isKnownCity(key) ? key : null;
  } catch {
    return null;
  }
}

export function saveCity(key) {
  try {
    if (key) localStorage.setItem(STORAGE_KEY, key);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // אין גישה לאחסון - הבחירה תישמר רק ב-URL
  }
}

// העיר מה-URL קודמת לזו השמורה
export function initialCity(urlCity) {
  if (isKnownCity(urlCity)) return urlCity;
  return loadSavedCity();
}

// מבקש מיקום מהדפדפן. מחזיר {lat, lon} או null אם אין הרשאה / לא זמין
export function requestGps() {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({
        lat: Math.round(pos.coords.latitude * 10000) / 10000,
        lon: Math.round(pos.coords.longitude * 10000) / 10000
      }),
      () => resolve(null),
      { timeout: 10000, maximumAge: 10 * 60 * 1000 }
    );
  });
}
