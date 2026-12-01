// GET /api/weather          → מיקום לפי IP (או ברירת מחדל תל אביב)
// GET /api/weather?city=haifa → עיר מהרשימה
// GET /api/weather?lat=..&lon=.. → מיקום GPS
// מחזיר תמיד JSON באותו מבנה (ראו lib/pipeline.js)
import { runWeatherPipeline } from '../lib/pipeline.js';
import { jsonResponse, errorResponse } from '../lib/http.js';

export async function GET(request) {
  const url = new URL(request.url);
  try {
    const data = await runWeatherPipeline({
      cityKey: url.searchParams.get('city'),
      lat: url.searchParams.get('lat'),
      lon: url.searchParams.get('lon'),
      headers: request.headers
    });
    return jsonResponse(data);
  } catch (error) {
    return errorResponse(error);
  }
}
