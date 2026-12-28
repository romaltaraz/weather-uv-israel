// צ'אט עם הבוט מתוך האתר: בדיקת הקלט והעברה ל-webhook של n8n, שם נמצא המוח של הבוט.
// כמו בהרשמה: הדפדפן אף פעם לא פונה ל-n8n ישירות, והכתובת והסוד נשארים בשרת.
import { logRun, round2 } from './log.js';
import { MAX_MESSAGE_LENGTH } from '../public/js/chat-config.js';

const TIMEOUT_MS = 45000; // הבוט קורא פעמיים ל-AI, ותשובה יכולה לקחת יותר מ-10 שניות
const MAX_REPLY_LENGTH = 4000;
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ACTIONS = ['menu_forecast', 'menu_uv', 'menu_activity'];

// הגבלת קצב "best effort" בזיכרון של השרת, כדי שלא יגמרו את מכסת ה-AI
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60000;
const MAX_TRACKED = 1000;
const recent = new Map();

export function clearRateLimit() {
  recent.clear();
}

function tooManyRequests(ip, now) {
  const times = (recent.get(ip) || []).filter((time) => now - time < RATE_WINDOW_MS);
  if (times.length >= RATE_LIMIT) return true;
  if (recent.size >= MAX_TRACKED) recent.clear();
  recent.set(ip, [...times, now]);
  return false;
}

// המיקום שמוצג באתר. מעוגל לכ-1 ק"מ, כי הבוט שומר אותו. לא תקין → null, והבוט ישאל באיזו עיר
function cleanPlace(place) {
  const lat = round2(place?.lat);
  const lon = round2(place?.lon);
  if (typeof place?.name !== 'string' || !place.name.trim() || lat === null || lon === null) return null;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { name: place.name.trim().slice(0, 80), lat, lon };
}

// input = גוף הבקשה מהדפדפן. מחזיר { status, body } לתשובה
export async function chat(input, { env = process.env, logger, ip = 'unknown', now = Date.now() } = {}) {
  const data = input && typeof input === 'object' ? input : {};
  // בלי תוכן השאלה, המיקום או מזהה השיחה בלוג
  const finish = (status, body, outcome) => {
    logRun('chat', { result: outcome, http_status: status, duration_ms: Date.now() - now }, logger);
    return { status, body };
  };

  const message = typeof data.message === 'string' ? data.message.trim() : '';
  if (!message || message.length > MAX_MESSAGE_LENGTH) return finish(400, { error: 'message' }, 'invalid_message');
  if (typeof data.session_id !== 'string' || !SESSION_ID.test(data.session_id)) {
    return finish(400, { error: 'session' }, 'invalid_session');
  }
  if (tooManyRequests(ip, now)) return finish(429, { error: 'rate' }, 'rate_limited');
  if (!env.N8N_CHAT_URL || !env.N8N_SUBSCRIBE_SECRET) return finish(502, { error: 'unavailable' }, 'missing_env');

  try {
    const response = await fetch(env.N8N_CHAT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-WW-Secret': env.N8N_SUBSCRIBE_SECRET },
      body: JSON.stringify({
        session_id: data.session_id,
        message,
        action: ACTIONS.includes(data.action) ? data.action : null,
        place: cleanPlace(data.place)
      }),
      redirect: 'error', // לא שולחים את הסוד לכתובת אחרת
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    const result = await response.json().catch(() => null);
    if (response.ok && typeof result?.reply === 'string' && result.reply.trim()) {
      return finish(200, { reply: result.reply.trim().slice(0, MAX_REPLY_LENGTH), ask_city: result.ask_city === true }, 'ok');
    }
    return finish(502, { error: 'unavailable' }, `n8n_http_${response.status}`);
  } catch (error) {
    // רק סוג השגיאה: ההודעה המלאה עלולה לכלול את הכתובת של n8n
    return finish(502, { error: 'unavailable' }, `n8n_${error.name}`);
  }
}
