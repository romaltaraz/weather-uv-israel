// בדיקה אוטומטית (דטרמיניסטית) של כל תשובת AI לפני שמציגים אותה.
// שדה שלא עובר בדיקה לא מוצג - מחליפים אותו בטקסט קבוע (fallback.js).
import { levelRank } from '../uv.js';

export const FIELDS = ['daily_summary', 'uv_explanation', 'daily_recommendation'];

// אורך מותר (בתווים) לכל שדה
export const LENGTH_LIMITS = {
  daily_summary: [20, 200],
  uv_explanation: [20, 220],
  daily_recommendation: [30, 350]
};

const SUN_WORDS = /קרם|הגנה|צל|כובע|שמש|משקפ/;
const ALARM_WORDS = /סכנה|מסוכן|קיצוני|להימנע לחלוטין/;
const UNSAFE_WORDS = /בטוח לחלוטין|אין צורך בקרם/;
const UMBRELLA = /מטרי/;
// "אין צורך במטרייה" / "לא צריך מטרייה" - שלילה, לא המלצה (מותר כשלא צפוי גשם)
const NO_UMBRELLA = /(אין צורך|לא צריך|לא נדרש|אין סיבה|לא תצטרכ|לא תזדקק|לא צפוי|בלי|ללא|אין)[^.,]{0,16}מטרי/;
// מריחה חוזרת של קרם הגנה: מעל רמה "נמוך" חייבים לכתוב "כל שעתיים", לא ניסוח עמום
const SUNSCREEN = /קרם/;
const EVERY_TWO_HOURS = /שעתיים/;
const VAGUE_TIME = /מדי פעם|מידי פעם|מפעם לפעם|מעת לעת|לפעמים|כל כמה זמן|מדי כמה שעות/;
const RAIN_WORDS = /מטרי|גשם|גשמ|גשו|ממטר|טפטו/;
// כל אות שאינה עברית ואינה אנגלית (A-Z). ניקוד וסימני פיסוק אינם אותיות ולכן מותרים
const FOREIGN_LETTER = /(?![A-Za-z])(?!\p{Script=Hebrew})\p{L}/u;

// שלב 1: הופך את הטקסט הגולמי ל-JSON. מחזיר { ok, data, reason }
// כישלון כאן = "שגיאת פורמט", ואז מנסים את הספק הגיבוי
export function parseAiJson(raw) {
  if (typeof raw !== 'string') return { ok: false, data: null, reason: 'אין טקסט' };
  // מסירים ```json ... ``` אם המודל עטף את התשובה, ו"מחשבות" של מודלים חושבים (<think>...</think>)
  let text = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
    .replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  // אם יש טקסט לפני או אחרי ה-JSON - לוקחים רק את האובייקט עצמו
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first > 0 && last > first) text = text.slice(first, last + 1);
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, data: null, reason: 'JSON לא תקין' };
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, data: null, reason: 'התשובה אינה אובייקט JSON' };
  }
  for (const field of FIELDS) {
    if (typeof data[field] !== 'string') {
      return { ok: false, data: null, reason: `השדה ${field} חסר או אינו טקסט` };
    }
  }
  return { ok: true, data, reason: null };
}

// כמה אותיות עבריות ולטיניות יש בטקסט
function countLetters(text) {
  const hebrew = (text.match(/[א-ת]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  return { hebrew, latin };
}

// שלב 2: בודק שדה אחד. ctx = { uvLevelKey, isDay, isPrecipitation, rainProb }
// מחזיר { ok, reasons[] }
export function validateField(field, text, ctx) {
  const reasons = [];
  const value = typeof text === 'string' ? text.trim() : '';
  const [min, max] = LENGTH_LIMITS[field];
  const rank = ctx.uvLevelKey ? levelRank(ctx.uvLevelKey) : -1;

  if (value.length < min || value.length > max) {
    reasons.push(`אורך ${value.length} מחוץ לטווח ${min}–${max}`);
  }

  const { hebrew, latin } = countLetters(value);
  if (hebrew === 0 || latin >= hebrew * 0.1) reasons.push('הטקסט אינו בעברית');
  // אותיות משפה אחרת (ערבית, רוסית, סינית...) - גם אות אחת בתוך מילה פוסלת את הטקסט.
  // דוגמה אמיתית: מודל כתב "بلבוש" במקום "לבוש"
  if (FOREIGN_LETTER.test(value)) reasons.push('יש אותיות שאינן בעברית');

  if (/\d/.test(value)) reasons.push('יש ספרות בטקסט');

  // עקביות UV: ביום עם UV גבוה ומעלה חובה להזכיר הגנה מהשמש
  const needsSunWords = field === 'uv_explanation' || field === 'daily_recommendation';
  if (needsSunWords && ctx.isDay && rank >= levelRank('high') && !SUN_WORDS.test(value)) {
    reasons.push('חסרה התייחסות להגנה מהשמש ב-UV גבוה');
  }
  // UV נמוך: אסור להפחיד
  if (ctx.uvLevelKey === 'low' && ALARM_WORDS.test(value)) {
    reasons.push('מילות אזהרה מוגזמות ב-UV נמוך');
  }

  // קרם הגנה: אסור ניסוח עמום כמו "מדי פעם" - צריך לחדש כל שעתיים (מרמה בינונית ומעלה)
  if (SUNSCREEN.test(value) && VAGUE_TIME.test(value)) {
    reasons.push('ניסוח עמום למריחת קרם הגנה (צריך "כל שעתיים")');
  }
  // בהמלצה, ביום עם UV בינוני ומעלה: חובה להזכיר מריחה חוזרת כל שעתיים
  if (field === 'daily_recommendation' && ctx.isDay && rank >= levelRank('moderate') && !EVERY_TWO_HOURS.test(value)) {
    reasons.push('חסר "למרוח קרם הגנה מחדש כל שעתיים"');
  }
  // UV נמוך: אין צורך במריחה חוזרת, אז לא כותבים "כל שעתיים"
  if (ctx.uvLevelKey === 'low' && EVERY_TWO_HOURS.test(value)) {
    reasons.push('מריחה חוזרת כל שעתיים ב-UV נמוך (אין בה צורך)');
  }

  // עקביות מזג אוויר (רק בהמלצה)
  if (field === 'daily_recommendation') {
    const lowRain = !ctx.isPrecipitation && typeof ctx.rainProb === 'number' && ctx.rainProb < 30;
    if (lowRain && UMBRELLA.test(value) && !NO_UMBRELLA.test(value)) reasons.push('ממליץ על מטרייה כשלא צפוי גשם');
    if (ctx.isPrecipitation && !RAIN_WORDS.test(value)) reasons.push('לא מזכיר את הגשם שיורד עכשיו');
  }

  // בטיחות: אסור לטעון שאין סיכון כשה-UV בינוני ומעלה ביום
  if (ctx.isDay && rank >= levelRank('moderate') && UNSAFE_WORDS.test(value)) {
    reasons.push('טענה מסוכנת שאין צורך בהגנה');
  }

  return { ok: reasons.length === 0, reasons };
}

// בודק את שלושת השדות. מחזיר { daily_summary: {ok, reasons}, ... }
export function validateAll(data, ctx) {
  const result = {};
  for (const field of FIELDS) result[field] = validateField(field, data[field], ctx);
  return result;
}
