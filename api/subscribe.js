// POST /api/subscribe → הרשמה למייל היומי (ראו lib/subscribe.js)
// גוף הבקשה: { email, city_key, consent, website }. תשובה: { status, field? }
import { subscribe } from '../lib/subscribe.js';
import { jsonResponse } from '../lib/http.js';

export async function POST(request) {
  // JSON שבור מטופל כמו טופס ריק: 400 עם השדה הראשון שחסר
  const input = await request.json().catch(() => null);
  const { status, body } = await subscribe(input);
  return jsonResponse(body, status);
}

export function GET() {
  return jsonResponse({ status: 'error', field: null }, 405, { Allow: 'POST' });
}
