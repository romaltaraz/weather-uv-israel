// GET /api/cities → { cities: [{ key, name }] } - הערים שהאתר תומך בהן
// אובייקט ולא מערך: n8n מפצל מערך ברמה העליונה לפריטים נפרדים
import { CITIES } from '../lib/cities.js';
import { jsonResponse } from '../lib/http.js';

export function GET() {
  const cities = CITIES.map(({ key, name }) => ({ key, name }));
  return jsonResponse({ cities }, 200, { 'Cache-Control': 'public, max-age=3600' });
}
