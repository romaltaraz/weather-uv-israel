// קריאה ל-/api/weather. מונה בקשות דואג שתשובה ישנה (שהגיעה מאוחר) לא תדרוס תשובה חדשה.

let requestCounter = 0;

// params: { city } או { lat, lon } או {} (מיקום לפי IP / ברירת מחדל)
// מחזיר { data } או { error }, או { stale: true } אם בינתיים נשלחה בקשה חדשה יותר
export async function fetchWeather(params = {}) {
  const myRequest = ++requestCounter;
  const query = new URLSearchParams();
  if (params.city) query.set('city', params.city);
  if (params.lat !== undefined) {
    query.set('lat', params.lat);
    query.set('lon', params.lon);
  }

  try {
    const response = await fetch(`/api/weather?${query}`);
    const body = await response.json().catch(() => null);
    if (myRequest !== requestCounter) return { stale: true };
    if (!response.ok || !body || body.error) {
      return { error: (body && body.error) || 'לא הצלחנו לטעון את הנתונים.' };
    }
    return { data: body };
  } catch {
    if (myRequest !== requestCounter) return { stale: true };
    return { error: 'אין חיבור לשרת. בדקו את החיבור לאינטרנט ונסו שוב.' };
  }
}
