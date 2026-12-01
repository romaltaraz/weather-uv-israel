// מציאת שם מקום (בעברית) מתוך קואורדינטות GPS, בעזרת OpenStreetMap Nominatim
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
