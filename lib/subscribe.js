// הרשמה למייל היומי: בדיקת הקלט והעברה ל-webhook של n8n, ששומר את הנרשמים.
// הדפדפן אף פעם לא פונה ל-n8n ישירות, ולכן הכתובת והסוד נשארים בשרת.
import { findCity } from './cities.js';
import { logRun } from './log.js';
import { isValidEmail } from '../public/js/email.js';

const TIMEOUT_MS = 10000;

const OK_STATUSES = ['ok', 'updated', 'reactivated'];
const FIELDS = ['email', 'city_key', 'consent'];

const errorResult = (status, field) => ({ status, body: { status: 'error', field } });

// מחזיר את שם השדה הראשון שלא תקין, או null אם הכול תקין
export function invalidField({ email, city_key: cityKey, consent }) {
  if (!isValidEmail(email)) return 'email';
  if (!findCity(cityKey)) return 'city_key';
  if (consent !== true) return 'consent';
  return null;
}

// input = גוף הבקשה מהטופס. מחזיר { status, body } לתשובה
export async function subscribe(input, { env = process.env, logger } = {}) {
  const data = input && typeof input === 'object' ? input : {};
  // בלי כתובת המייל בלוג: רק העיר והתוצאה
  const finish = (result, outcome) => {
    const city = findCity(data.city_key);
    logRun('subscribe', { city_key: city ? city.key : null, result: outcome, http_status: result.status }, logger);
    return result;
  };

  // שדה נסתר שרק בוטים ממלאים: עונים "ok" ולא עושים כלום
  if (data.website) return finish({ status: 200, body: { status: 'ok' } }, 'honeypot');

  const email = typeof data.email === 'string' ? data.email.trim() : data.email;
  const field = invalidField({ ...data, email });
  if (field) return finish(errorResult(400, field), `invalid_${field}`);

  if (!env.N8N_SUBSCRIBE_URL || !env.N8N_SUBSCRIBE_SECRET) return finish(errorResult(502, null), 'missing_env');

  try {
    const response = await fetch(env.N8N_SUBSCRIBE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-WW-Secret': env.N8N_SUBSCRIBE_SECRET },
      body: JSON.stringify({ email, city_key: data.city_key, consent: true }),
      redirect: 'error', // לא שולחים את הסוד לכתובת אחרת
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    // תשובה שאינה JSON (למשל סוד שגוי, או ngrok כבוי) → null, וקוד ה-HTTP שלה נרשם ביומן
    const reply = await response.json().catch(() => null);

    // מעבירים לדפדפן רק תשובות מוכרות. הודעת שגיאה פנימית של n8n לא עוברת
    if (response.ok && OK_STATUSES.includes(reply?.status)) {
      return finish({ status: response.status, body: { status: reply.status } }, reply.status);
    }
    if (response.status === 400 && reply?.status === 'error' && FIELDS.includes(reply.field)) {
      return finish(errorResult(400, reply.field), `n8n_invalid_${reply.field}`);
    }
    return finish(errorResult(502, null), `n8n_http_${response.status}`);
  } catch (error) {
    // רק סוג השגיאה: ההודעה המלאה עלולה לכלול את הכתובת של n8n
    return finish(errorResult(502, null), `n8n_${error.name}`);
  }
}
