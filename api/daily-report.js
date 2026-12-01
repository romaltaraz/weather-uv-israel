// GET /api/daily-report?city=<key>
// בסיס בלבד לאוטומציית מייל עתידית: מחזיר { subject, text, html } בעברית. לא שולח כלום.
// משתמש באותו pipeline כמו /api/weather - אין לוגיקה כפולה.
import { runWeatherPipeline } from '../lib/pipeline.js';
import { buildDailyReport } from '../lib/report.js';
import { jsonResponse, errorResponse } from '../lib/http.js';
import { LocationError } from '../lib/location.js';

export async function GET(request) {
  const url = new URL(request.url);
  try {
    const cityKey = url.searchParams.get('city');
    if (!cityKey) throw new LocationError('חובה לבחור עיר (city)');
    const data = await runWeatherPipeline({ cityKey });
    return jsonResponse(buildDailyReport(data));
  } catch (error) {
    return errorResponse(error);
  }
}
