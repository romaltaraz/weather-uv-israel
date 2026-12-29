// הצ'אט עם הבוט: בדיקת הקלט → הבנה (AI) → נתונים וחישובים (קוד) → ניסוח (AI) → בדיקה (קוד).
// הכול רץ בשרת של האתר, עם אותם נתונים ואותם כללים כמו שאר העמודים.
import { randomUUID } from 'node:crypto';
import { callChatCompletion } from './ai/client.js';
import { configuredProviders } from './ai/generate.js';
import { getWeather, WeatherUnavailableError } from './weather-source.js';
import { logRun } from './log.js';
import { CHAT_PROMPT_VERSION, UNDERSTAND_PROMPT, PHRASE_PROMPT } from './chat/prompts.js';
import { PRESETS, parseUnderstanding, understandByWords, decide, cleanContext } from './chat/understand.js';
import { findPlace, cleanPlace } from './chat/place.js';
import { buildFacts } from './chat/facts.js';
import { hasSea, noSeaReply } from './chat/sea.js';
import { tidyReply, checkReply } from './chat/reply-check.js';
import { MAX_MESSAGE_LENGTH } from '../public/js/chat-config.js';

const AI_TIMEOUT_MS = 8000;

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

// שואל את הספק הראשי, ואם הוא נכשל או שהתשובה לא מתקבלת (accept מחזירה null) את הגיבוי
async function askModel({ env, system, user, temperature, accept, errors }) {
  const messages = [{ role: 'system', content: system }, { role: 'user', content: user }];
  for (const provider of configuredProviders(env)) {
    try {
      const value = accept(await callChatCompletion({ ...provider, messages, temperature, timeoutMs: AI_TIMEOUT_MS }));
      if (value) return { value, provider: provider.name };
      errors.push(`${provider.name}: rejected`);
    } catch (error) {
      errors.push(`${provider.name}: ${error.kind || error.name}`);
    }
  }
  return { value: null, provider: 'none' };
}

function israelNow(now) {
  return new Intl.DateTimeFormat('he-IL', {
    timeZone: 'Asia/Jerusalem', weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
  }).format(now);
}

// input = גוף הבקשה מהדפדפן: { message, action?, place?, context? }
// מחזיר { status, body }. body = { reply, ask_city, context } או { error }
export async function chat(input, { env = process.env, logger, ip = 'unknown', now = Date.now() } = {}) {
  const data = input && typeof input === 'object' ? input : {};
  // ביומן: מה כל שלב עשה, בלי תוכן השאלה ובלי המיקום
  const log = { run_id: randomUUID(), prompt_version: CHAT_PROMPT_VERSION, ai_errors: [] };
  const finish = (status, body, result) => {
    logRun('chat', { ...log, result, http_status: status, duration_ms: Date.now() - now }, logger);
    return { status, body };
  };

  const question = typeof data.message === 'string' ? data.message.trim() : '';
  if (!question || question.length > MAX_MESSAGE_LENGTH) return finish(400, { error: 'message' }, 'invalid_message');
  if (tooManyRequests(ip, now)) return finish(429, { error: 'rate' }, 'rate_limited');

  try {
    const { reply, result, askCity = false, context } = await answer({ question, data, env, now, log });
    return finish(200, { reply, ask_city: askCity, context }, result);
  } catch (error) {
    log.error = error.name;
    return finish(502, { error: 'unavailable' }, 'error');
  }
}

async function answer({ question, data, env, now, log }) {
  const last = cleanContext(data.context);
  const sitePlace = cleanPlace(data.place);
  // הבחירה האחרונה קובעת: אם העיר באתר השתנתה מאז השאלה הקודמת, עוברים אליה.
  // אחרת נשארים עם העיר של השיחה (למשל אחרי "העיר שלי היא חיפה")
  const siteChanged = sitePlace !== null && sitePlace.name !== last.site_place;
  const place = siteChanged ? sitePlace : cleanPlace(data.context?.place);
  if (siteChanged) Object.assign(last, { city: null, city_en: null });
  const keep = { ...last, place, site_place: sitePlace?.name ?? last.site_place };

  // 1. הבנה: כפתור → ידוע מראש. שאלה חופשית → AI, ואם נכשל → מילות מפתח
  const preset = Object.hasOwn(PRESETS, data.action ?? '') ? PRESETS[data.action] : null;
  let ai = preset;
  log.understood_by = 'button';
  if (!ai) {
    const { pending, site_place, ...previous } = last;
    const asked = await askModel({
      env, system: UNDERSTAND_PROMPT, temperature: 0, accept: parseUnderstanding, errors: log.ai_errors,
      user: `היום: ${israelNow(now)}\nהעיר השמורה של המשתמש: ${place?.name ?? 'אין'}\n` +
        `הקשר מהשאלה הקודמת: ${JSON.stringify(previous.intent ? previous : null)}\n\nהודעת המשתמש:\n${question}`
    });
    ai = asked.value || understandByWords(question);
    log.understood_by = asked.value ? asked.provider : 'words';
  }

  const decision = decide({ question, ai, last, place, isPreset: Boolean(preset) });
  log.intent = decision.intent;
  if (decision.next === 'direct') return { reply: decision.reply, result: 'direct', context: keep };
  if (decision.next === 'ask_city') {
    return { reply: decision.reply, result: 'ask_city', askCity: true, context: { ...keep, pending: decision.pending } };
  }

  // 2. מקום ונתונים
  const { request } = decision;
  let target = place;
  if (request.city) {
    try {
      target = await findPlace(request.city, request.city_en);
    } catch {
      return { reply: 'חיפוש המקומות לא זמין כרגע. נסו שוב בעוד כמה דקות 🙏', result: 'place_search_failed', context: keep };
    }
    if (!target) {
      return {
        reply: `לא הצלחתי למצוא את המקום "${request.city}" 🤔\nנסו לכתוב את השם אחרת, למשל באנגלית.`,
        result: 'place_not_found', context: keep
      };
    }
  }
  const context = {
    ...keep,
    intent: request.intent, activity: request.activity, activity_he: request.activity_he,
    day_offset: request.day_offset, days: request.days,
    city: request.save_city ? null : request.city, city_en: request.save_city ? null : request.city_en,
    place: request.save_city ? target : place,
    pending: null
  };

  // פעילות בים במקום שאין בו ים: הקוד עונה, בלי נתונים ובלי ניסוח של AI
  if (request.intent === 'activity' && request.activity === 'beach' && hasSea(target) === false) {
    return { reply: noSeaReply(target), result: 'no_sea', context };
  }

  let weather = null;
  try {
    ({ weather } = await getWeather(target.lat, target.lon, env));
    log.weather_source = weather.source;
  } catch (error) {
    if (!(error instanceof WeatherUnavailableError)) throw error;
  }

  // 3. חישובים והחלטות בקוד
  const { facts, fallback } = buildFacts({ weather, place: target, request });
  if (!facts.data_ok) return { reply: fallback, result: 'no_weather', context };

  // 4. ניסוח, ובדיקה של כל תשובה לפני שהיא מוצגת
  const phrased = await askModel({
    env, system: PHRASE_PROMPT, temperature: 0.2, errors: log.ai_errors,
    user: `שאלת המשתמש: ${request.question}\n\nעובדות (JSON):\n${JSON.stringify(facts)}`,
    accept: (raw) => {
      const reply = tidyReply(raw);
      const check = checkReply(reply, facts, question);
      if (!check.ok) log.ai_errors.push(check.reason);
      return check.ok ? reply : null;
    }
  });
  log.phrased_by = phrased.value ? phrased.provider : 'fallback';
  return { reply: phrased.value || fallback, result: 'ok', context };
}
