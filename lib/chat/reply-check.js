// בדיקה קבועה אחרי הניסוח של המודל. תשובה שנכשלת לא מוצגת, ובמקומה נשלח הטקסט המוכן מ-facts.js
import { isCleanHebrew } from './understand.js';
import { mentionsSea } from './sea.js';

const MAX_LENGTH = 1800;

// מסיר סימוני Markdown ומתקן שגיאות כתיב חוזרות של המודל
export function tidyReply(raw) {
  return String(raw ?? '')
    .replace(/\*\*/g, '').replace(/^#{1,6}\s*/gm, '').replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/(^|[\s(\d])(?:קמ(?:יי|י)?שי?|קמ״ש)(?=[\s.,;:)!?]|$)/gm, '$1קמ"ש')
    .trim();
}

// מספרים בטקסט: "13:30" הוא מספר אחד, וגם "14.0" ו-"14" נחשבים שווים
const numbersIn = (text) => (text.match(/\d+:\d{2}|\d+(?:\.\d+)?/g) || []).map((n) => (n.includes(':') ? n.padStart(5, '0') : String(Number(n))));

// כל המספרים שמותר לכתוב: אלה שבעובדות (והעיגול שלהם) ואלה שהמשתמש כתב בשאלה
function allowedNumbers(facts, question) {
  const allowed = new Set(['30', ...numbersIn(question)]); // 30 = SPF 30
  const { date, ...rest } = facts;
  for (const number of numbersIn(JSON.stringify(rest))) {
    allowed.add(number);
    if (number.includes(':')) allowed.add(String(Number(number.slice(0, 2)))); // "בשעה 14"
    else for (const near of [Math.round(number), Math.floor(number), Math.ceil(number)]) allowed.add(String(near));
  }
  for (const part of String(date ?? '').split('-')) allowed.add(String(Number(part)));
  return allowed;
}

// "UV הוא 5", "UV: 5", "UV עד 5" → 5. לא נתפס: שעה, אחוז או מעלות
const UV_CLAIM = /UV[^\d\n,.;]{0,30}?(?:הוא|של|עד|:)\s*(\d+(?:\.\d+)?)(?!\.?\d|[:%°]|\s*מעלות)/g;

// ערכי ה-UV שמופיעים בעובדות, בכל רמת עיגול
function uvValues({ uv, requested_range: range, multi_day: days = [], hourly_brief: hours = [] }) {
  const values = [uv?.max, uv?.now, uv?.rest_of_day_max, range?.uv_max, ...days.map((d) => d.uv_max), ...hours.map((h) => h.uv)];
  return new Set(values.filter((v) => typeof v === 'number').flatMap((v) => [v, Math.round(v), Math.floor(v), Math.ceil(v)]));
}

// מחזיר { ok, reason }
export function checkReply(reply, facts, question = '') {
  if (!reply) return { ok: false, reason: 'empty' };
  if (reply.length > MAX_LENGTH) return { ok: false, reason: 'too_long' };
  if (!isCleanHebrew(reply)) return { ok: false, reason: 'foreign_script' };
  const allowed = allowedNumbers(facts, question);
  // "7 ימים" ו"7 הימים" הם כמות ימים ולא נתון
  const invented = numbersIn(reply.replace(/\b[1-7] ה?ימים/g, '')).find((number) => !allowed.has(number));
  if (invented) return { ok: false, reason: `number_not_in_facts:${invented}` };
  const uv = uvValues(facts);
  const wrongUv = [...reply.matchAll(UV_CLAIM)].find(([, value]) => !uv.has(Number(value)));
  if (wrongUv) return { ok: false, reason: `uv_not_in_facts:${wrongUv[1]}` };
  // ים במקום שאין בו ים. מותר רק כשהעובדות עצמן אומרות שאין שם חוף
  if (facts.has_sea === false && mentionsSea(reply) && !facts.notes?.some(mentionsSea)) return { ok: false, reason: 'no_sea_here' };
  if (facts.uv?.sunscreen_needed === true && /(אין|לא) (צורך|צריך|חובה|נדרש)\S* ב?קרם/.test(reply)) return { ok: false, reason: 'contradicts_uv' };
  return { ok: true, reason: null };
}
