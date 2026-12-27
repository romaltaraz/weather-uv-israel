// GET /api/weather          → מיקום לפי IP (או ברירת מחדל תל אביב)
// GET /api/weather?city=haifa → עיר מהרשימה
// GET /api/weather?lat=..&lon=.. → מיקום GPS
// GET /api/weather?q=פריז → חיפוש מקום לפי שם
// פרמטרים נוספים, לא חובה: date=YYYY-MM-DD (יום מהתחזית, ל-day ול-timeline), ai=0 (בלי טקסטי AI)
// מחזיר תמיד JSON באותו מבנה (ראו lib/pipeline.js)
import { runWeatherPipeline } from '../lib/pipeline.js';
import { jsonResponse, errorResponse } from '../lib/http.js';

export async function GET(request) {
  const url = new URL(request.url);
  try {
    const data = await runWeatherPipeline({
      cityKey: url.searchParams.get('city'),
      q: url.searchParams.get('q'),
      lat: url.searchParams.get('lat'),
      lon: url.searchParams.get('lon'),
      headers: request.headers,
      date: url.searchParams.get('date'),
      skipAi: url.searchParams.get('ai') === '0'
    });
    return jsonResponse(data);
  } catch (error) {
    return errorResponse(error);
  }
}
