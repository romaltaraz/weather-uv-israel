// POST /api/chat → שאלה לבוט מתוך האתר (ראו lib/chat.js)
// גוף הבקשה: { message, action?, place?, context? }. תשובה: { reply, ask_city, context } או { error }
import { chat } from '../lib/chat.js';
import { jsonResponse } from '../lib/http.js';

export async function POST(request) {
  const input = await request.json().catch(() => null);
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const { status, body } = await chat(input, { ip });
  return jsonResponse(body, status);
}

export function GET() {
  return jsonResponse({ error: 'method' }, 405, { Allow: 'POST' });
}
