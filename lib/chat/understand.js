// הבנת השאלה: המודל מחזיר JSON, והקוד כאן בודק אותו, משלים מההקשר ומחליט מה הצעד הבא.
import { CITIES } from '../cities.js';
import { mentionsSea } from './sea.js';

export const INTENTS = ['forecast', 'uv', 'activity', 'set_city', 'alerts', 'smalltalk', 'out_of_scope'];
export const ACTIVITIES = ['running', 'walking', 'cycling', 'beach', 'outdoor_sport', 'picnic', 'general'];
export const FORECAST_DAYS = 7;

// כפתורי התפריט: הכוונה ידועה מראש, ולכן לא צריך לשאול את המודל
export const PRESETS = {
  menu_forecast: { intent: 'forecast', day_offset: 0 },
  menu_uv: { intent: 'uv', day_offset: 0 },
  menu_activity: { intent: 'activity', activity: 'general', day_offset: 0 }
};

const ABOUT_ME = 'אני WeatherWise ☀️ – אפשר לשאול אותי על תחזית, על מדד ה-UV או מתי כדאי לצאת לפעילות בחוץ.';
const ALERTS_REPLY = 'אני עונה על שאלות בזמן אמת ולא שולח התראות 🙂\nמי שרוצה עדכון קבוע יכול להירשם באתר למייל הבוקר.';
const ASK_CITY = 'באיזו עיר לבדוק? 📍\nבחרו מהכפתורים למטה, או כתבו שם של כל עיר אחרת.';

const FOREIGN_SCRIPT = /[\u0370-\u03FF\u0400-\u052F\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const GLUED_SCRIPTS = /[\u05D0-\u05EA][A-Za-z]|[A-Za-z][\u05D0-\u05EA]/;
const HEBREW = /[\u05D0-\u05EA]/;

// עברית בלבד: בלי כתב זר, ובלי אנגלית שדבוקה לעברית באותה מילה
export function isCleanHebrew(text) {
  return HEBREW.test(text) && !FOREIGN_SCRIPT.test(text) && !GLUED_SCRIPTS.test(text);
}

const text = (value, max = 80) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null);
const toInt = (value) => (/^-?\d{1,3}$/.test(String(value ?? '')) ? Number(value) : null);
const toHour = (value) => {
  const hour = toInt(value);
  return hour !== null && hour >= 0 && hour <= 23 ? hour : null;
};

// מוציא את ה-JSON מתשובת המודל, גם אם הוא עטוף בטקסט. לא תקין → null
export function parseUnderstanding(raw) {
  try {
    const value = JSON.parse(String(raw).match(/\{[\s\S]*\}/)[0]);
    return INTENTS.includes(value.intent) ? value : null;
  } catch {
    return null;
  }
}

const ACTIVITY_WORDS = [
  ['running', /ריצה|לרוץ/], ['cycling', /אופניים/], ['walking', /הליכה|ללכת/]
];
// פעילויות שצריך בשבילן ים, ופעילויות שצריך בשבילן שלג (אין לנו נתוני שלג)
const SEA_SPORT = /גלישת גלים|לגלוש (?!ב?(?:אינטרנט|רשת|שלג))|גלשן|(^|\s)ב?סאפ(?=[\s?.!,]|$)|שנורקל/;
const SNOW_SPORT = /(^|[\s,])[לב]?סקי(?! מים)(?=[\s?.!,]|$)|סנובורד|מזחלת|(?:גלישת|גלישה ב|לגלוש ב)\s?שלג/;
const POOL = /ב?ברי?כה|ברי?כת/;
const SNOW_REPLY = 'אין לי נתונים על שלג או על אתרי סקי, ולכן אני לא יכול להמליץ על זה ⛷️\nאפשר לשאול אותי על התחזית, על ה-UV או על פעילות אחרת בחוץ.';

const isSeaActivity = (text) => !POOL.test(text) && !SNOW_SPORT.test(text) && (mentionsSea(text) || SEA_SPORT.test(`${text} `));
const UV_WORDS = /uv|יו.?וי|קרינה|קרם|שמש/i;
const WEATHER_WORDS = /תחזית|מזג|uv|קרינה|קרם הגנה|גשם|טמפרטור|מעלות|רוח|ריצה|לרוץ|חוף|הליכה|אופניים|לבוש|ללבוש|קר |חם /i;

const activityFromWords = (question) => (isSeaActivity(question) ? 'beach' : null) || ACTIVITY_WORDS.find(([, words]) => words.test(question))?.[0] || null;
const intentFromWords = (question) => (UV_WORDS.test(question) ? 'uv'
  : activityFromWords(question) || /לצאת|פעילות/.test(question) ? 'activity' : 'forecast');

// גיבוי בלי AI: מילות מפתח, ועיר מהרשימה של האתר אם היא מופיעה בשאלה
export function understandByWords(question) {
  const city = CITIES.map((c) => c.name).filter((name) => question.includes(name)).sort((a, b) => b.length - a.length)[0];
  return {
    intent: intentFromWords(question),
    activity: activityFromWords(question),
    city: city || null,
    day_offset: /מחרתיים/.test(question) ? 2 : /מחר/.test(question) ? 1 : /אתמול/.test(question) ? -1 : null
  };
}

const GREETING = /^(היי|הי|שלום|תודה|אהלן|בוקר טוב|ערב טוב|לילה טוב|מה נשמע|מה קורה|ok|אוקי|סבבה|hi|hello|thanks)/i;
const isShort = (question) => question.split(/\s+/).length <= 3 && !/[?？]/.test(question);

// ai = הפלט של המודל, של מילות המפתח או של כפתור. last = ההקשר מהשאלה הקודמת. place = המקום הנוכחי של השיחה
// מחזיר { next: 'direct', reply } | { next: 'ask_city', reply, pending } | { next: 'answer', request }
export function decide({ question, ai, last, place, isPreset = false }) {
  const followup = ai.is_followup === true;
  let intent = INTENTS.includes(ai.intent) ? ai.intent : 'forecast';
  let aiReply = text(ai.reply, 600);

  // המודל סיווג כשיחת חולין, אבל יש בשאלה מילים ברורות של מזג אוויר
  if (['smalltalk', 'out_of_scope'].includes(intent) && (WEATHER_WORDS.test(`${question} `) || isSeaActivity(question))) {
    intent = intentFromWords(question);
    aiReply = null;
  }

  const request = {
    question, intent,
    activity: ACTIVITIES.includes(ai.activity) ? ai.activity : (followup ? last.activity : null),
    activity_he: text(ai.activity_he, 40) || (followup ? last.activity_he : null),
    ...resolveDays({ question, ai, last, followup }),
    ...resolveHours(ai)
  };
  // מילים ברורות בשאלה גוברות על הסיווג של המודל: ים, ובריכה שאינה ים
  if (isSeaActivity(question)) request.activity = 'beach';
  else if (request.activity === 'beach' && POOL.test(question)) request.activity = 'general';
  if (intent === 'activity' && !request.activity) request.activity = 'general';
  if (intent === 'activity' && SNOW_SPORT.test(`${question} ${request.activity_he ?? ''}`)) return { next: 'direct', intent, reply: SNOW_REPLY };

  let city = text(ai.city);
  let cityEn = text(ai.city_en);
  if (!city && followup && last.city) ({ city, city_en: cityEn } = last);

  // תשובה קצרה כמו "ירושלים", בלי שהמודל זיהה בה עיר
  const looksLikePlace = !isPreset && !city && !place && question.length <= 25 && isShort(question) &&
    /[\u05D0-\u05EAA-Za-z]/.test(question) && !GREETING.test(question);

  if (['smalltalk', 'out_of_scope'].includes(intent) && !looksLikePlace) {
    // תשובה חופשית של המודל לא נבדקת מול נתונים, ולכן אסור שיהיו בה מספרים
    return { next: 'direct', intent, reply: aiReply && isCleanHebrew(aiReply) && !/\d/.test(aiReply) ? aiReply : ABOUT_ME };
  }
  if (intent === 'alerts') return { next: 'direct', intent, reply: ALERTS_REPLY };
  if (intent === 'set_city' && !city && !looksLikePlace) {
    return {
      next: 'direct', intent,
      reply: place ? `📍 כרגע אני עונה על ${place.name}.\nכדי לשנות – כתבו למשל "העיר שלי היא חיפה", או בחרו עיר אחרת באתר.`
        : 'על איזו עיר לענות? 📍 כתבו למשל "העיר שלי היא חיפה".'
    };
  }

  if (looksLikePlace) city = question;
  if (!city && !place) {
    const pending = { ...request, intent: intent === 'set_city' ? 'forecast' : intent };
    return { next: 'ask_city', intent, reply: ASK_CITY, pending };
  }

  const sameAsCurrent = city && place && city.replace(/\s+/g, ' ') === place.name.replace(/\s+/g, ' ');
  request.city = sameAsCurrent ? null : city;
  request.city_en = sameAsCurrent ? null : cityEn;
  // עוברים לעיר החדשה לכל השיחה רק אם ביקשו במפורש, או אם עוד אין עיר
  request.save_city = Boolean(request.city) && (intent === 'set_city' || !place);

  // העיר הגיעה כתשובה ל"באיזו עיר?" → עונים על השאלה שחיכתה לה
  if (last.pending && request.save_city && (intent === 'set_city' || looksLikePlace || isShort(question))) {
    Object.assign(request, last.pending);
  }
  if (['set_city', 'smalltalk', 'out_of_scope'].includes(request.intent)) request.intent = 'forecast';
  return { next: 'answer', intent: request.intent, request };
}

function resolveDays({ question, ai, last, followup }) {
  let offset = toInt(ai.day_offset) ?? (followup ? last.day_offset : null) ?? 0;
  const dayPast = offset < 0;
  const dayOutOfRange = offset >= FORECAST_DAYS;
  offset = Math.min(Math.max(offset, 0), FORECAST_DAYS - 1);

  // מילים ברורות בשאלה גוברות אם המודל פספס שביקשו כמה ימים
  let days = toInt(ai.days) ?? (followup ? last.days : null) ?? 1;
  const written = /(\d)\s*ה?ימים/.exec(question);
  if (written && toInt(ai.days) === null) days = Number(written[1]);
  if (days < 2 && /שבוע|כל יום|כל הימים|הימים הקרובים|ימים הקרובים/.test(question)) days = FORECAST_DAYS;
  days = Math.min(Math.max(days, 1), FORECAST_DAYS);
  const daysCut = days > 1 && offset + days > FORECAST_DAYS;
  if (daysCut) days = FORECAST_DAYS - offset;
  return { day_offset: offset, day_past: dayPast, day_out_of_range: dayOutOfRange, days, days_cut: daysCut };
}

function resolveHours(ai) {
  const from = toHour(ai.time_from);
  const to = toHour(ai.time_to);
  if (from !== null && to !== null && to < from) return { time_from: to, time_to: from };
  return { time_from: from, time_to: to };
}

// ההקשר נשמר בדפדפן וחוזר עם כל שאלה, ולכן בודקים כל שדה לפני שמשתמשים בו
export function cleanContext(value) {
  const v = value && typeof value === 'object' ? value : {};
  const shared = (o) => ({
    intent: INTENTS.includes(o.intent) ? o.intent : null,
    activity: ACTIVITIES.includes(o.activity) ? o.activity : null,
    activity_he: text(o.activity_he, 40),
    day_offset: Math.min(Math.max(toInt(o.day_offset) ?? 0, 0), FORECAST_DAYS - 1),
    days: Math.min(Math.max(toInt(o.days) ?? 1, 1), FORECAST_DAYS)
  });
  const p = v.pending && typeof v.pending === 'object' && text(v.pending.question, 300) ? v.pending : null;
  return {
    ...shared(v),
    city: text(v.city),
    city_en: text(v.city_en),
    site_place: text(v.site_place),
    pending: p && {
      ...shared(p), intent: shared(p).intent || 'forecast', question: text(p.question, 300),
      ...resolveHours(p), day_past: p.day_past === true, day_out_of_range: p.day_out_of_range === true, days_cut: p.days_cut === true
    }
  };
}
