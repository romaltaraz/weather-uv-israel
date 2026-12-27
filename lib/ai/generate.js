// שלב ה-AI המלא: ספק ראשי → בדיקה → (רק בשגיאת רשת/פורמט) ספק גיבוי → בדיקה
// → כל שדה שעדיין נכשל מקבל טקסט קבוע משלו. לעולם לא מציגים תשובה שלא עברה בדיקה.
import { PROMPT_VERSION, SYSTEM_PROMPT, USER_TEMPLATE, fillTemplate } from './prompt-template.js';
import { callChatCompletion } from './client.js';
import { parseAiJson, validateAll, FIELDS } from './validate.js';
import { fallbackFor } from './fallback.js';
import { logRun, round2, truncate } from '../log.js';

// שמות קצרים לשדות ב-generated_by
const SHORT = { daily_summary: 'summary', uv_explanation: 'uv', daily_recommendation: 'recommendation' };

// cache בזיכרון ("best effort"): מתאפס כשהשרת נכבה. מפתח = מיקום + תאריך + שעה מקומית
const cache = new Map();
const CACHE_MAX = 200;

export function clearAiCache() {
  cache.clear();
}

export function cacheKey(input) {
  return `${round2(input.latitude)},${round2(input.longitude)},${input.local_date},${input.local_hour}`;
}

// רשימת הספקים שמוגדרים במשתני הסביבה (ראשי ואז גיבוי)
export function configuredProviders(env) {
  const list = [];
  if (env.AI_BASE_URL && env.AI_API_KEY && env.AI_MODEL) {
    list.push({ name: 'primary', baseUrl: env.AI_BASE_URL, apiKey: env.AI_API_KEY, model: env.AI_MODEL });
  }
  if (env.AI_FALLBACK_BASE_URL && env.AI_FALLBACK_API_KEY && env.AI_FALLBACK_MODEL) {
    list.push({
      name: 'backup', baseUrl: env.AI_FALLBACK_BASE_URL,
      apiKey: env.AI_FALLBACK_API_KEY, model: env.AI_FALLBACK_MODEL
    });
  }
  return list;
}

// הופך את נתוני הקלט לפרמטרים של התבנית (טקסטים קריאים)
export function promptParams(input) {
  const num = (v, unit) => (typeof v === 'number' ? `${Math.round(v)}${unit}` : 'אין נתון');
  return {
    location: input.location_name,
    weekday: input.weekday || 'אין נתון',
    local_time: input.local_time || 'אין נתון',
    day_or_night: input.is_day === false ? 'לילה' : 'יום',
    condition: input.condition || 'אין נתון',
    temperature: num(input.temperature_c, ' מעלות'),
    feels_like: num(input.feels_like_c, ' מעלות'),
    humidity: num(input.humidity_pct, '%'),
    wind: num(input.wind_kmh, ' קמ"ש'),
    rain_prob: num(input.rain_prob, '%'),
    uv_value: typeof input.uv_index === 'number' ? String(input.uv_index) : 'אין נתון',
    uv_label: input.uv_label || 'אין נתון',
    protection_rules: input.protection_rules.length ? input.protection_rules.join(' ') : 'אין',
    heat_warning: input.heat_label || 'אין'
  };
}

// כשמבקשים ai=0: אותם שדות כמו תמיד, בלי טקסטים, בלי קריאה לספק ובלי cache
export function skippedAiTexts() {
  return {
    ...Object.fromEntries(FIELDS.map((field) => [field, null])),
    generated_by: Object.fromEntries(FIELDS.map((field) => [SHORT[field], 'skipped'])),
    validation: null,
    provider: 'none',
    model: null,
    prompt_version: null
  };
}

// input: ראו buildAiInput ב-pipeline.js. env: משתני הסביבה. runId: מזהה הריצה ללוג
export async function generateAiTexts(input, { env = process.env, runId = null, logger } = {}) {
  const started = Date.now();
  const key = cacheKey(input);
  if (cache.has(key)) {
    const cached = { ...cache.get(key), cached: true };
    logAiRun({ runId, input, result: cached, raw: null, attempts: [], started, logger });
    return cached;
  }

  const ctx = {
    uvLevelKey: input.uv_level_key, isDay: input.is_day !== false,
    isPrecipitation: input.is_precipitation, rainProb: input.rain_prob
  };
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: fillTemplate(USER_TEMPLATE, promptParams(input)) }
  ];

  const attempts = [];
  let parsed = null;
  let used = null;
  let raw = null;

  // מנסים ספק אחרי ספק, אבל עוברים לגיבוי רק בשגיאת רשת או פורמט
  for (const provider of configuredProviders(env)) {
    try {
      raw = await callChatCompletion({ ...provider, messages });
      const result = parseAiJson(raw);
      if (result.ok) {
        parsed = result.data;
        used = provider;
        attempts.push({ provider: provider.name, model: provider.model, ok: true });
        break;
      }
      attempts.push({ provider: provider.name, model: provider.model, ok: false, error: `format: ${result.reason}` });
    } catch (error) {
      attempts.push({ provider: provider.name, model: provider.model, ok: false, error: `${error.kind || 'error'}: ${error.message}` });
    }
  }

  const validation = parsed ? validateAll(parsed, ctx) : null;

  // תיקון: אם שדה נפסל בבדיקה, מבקשים מאותו ספק פעם אחת לכתוב מחדש רק אותו,
  // ואומרים לו בדיוק למה הוא נפסל. רק מה שעובר את הבדיקה בניסיון השני נכנס.
  const failed = validation ? FIELDS.filter((field) => !validation[field].ok) : [];
  if (failed.length > 0) {
    const notes = failed.map((field) => `- ${field}: ${validation[field].reasons.join('; ')}`).join('\n');
    const repairMessages = [
      ...messages,
      { role: 'assistant', content: JSON.stringify(parsed) },
      { role: 'user', content: `חלק מהטקסטים נפסלו בבדיקה האוטומטית:\n${notes}\nכתוב מחדש את כל שלושת הטקסטים לפי כל הכללים, ותקן בדיוק את מה שנפסל. בלי ספרות, בלי אותיות באנגלית ובלי קיצורים כמו SPF. החזר JSON בלבד באותו מבנה.` }
    ];
    try {
      const retry = parseAiJson(await callChatCompletion({ ...used, messages: repairMessages }));
      if (retry.ok) {
        const retryValidation = validateAll(retry.data, ctx);
        for (const field of failed) {
          if (retryValidation[field].ok) {
            parsed[field] = retry.data[field];
            validation[field] = { ...retryValidation[field], repaired: true };
          }
        }
        attempts.push({ provider: used.name, model: used.model, ok: true, repair: failed });
      } else {
        attempts.push({ provider: used.name, model: used.model, ok: false, repair: failed, error: `format: ${retry.reason}` });
      }
    } catch (error) {
      attempts.push({ provider: used.name, model: used.model, ok: false, repair: failed, error: `${error.kind || 'error'}: ${error.message}` });
    }
  }
  const texts = {};
  const generatedBy = {};
  for (const field of FIELDS) {
    const useAi = validation && validation[field].ok;
    texts[field] = useAi ? parsed[field].trim() : fallbackFor(field, input);
    generatedBy[SHORT[field]] = useAi ? 'ai' : 'fallback';
  }

  const result = {
    ...texts,
    generated_by: generatedBy,
    validation,
    provider: used ? used.name : 'none',
    model: used ? used.model : null,
    prompt_version: PROMPT_VERSION,
    cached: false
  };

  // שומרים ב-cache רק כשלפחות שדה אחד נכתב ע"י AI (כדי לא "להיתקע" על טקסט קבוע)
  if (Object.values(generatedBy).includes('ai')) {
    if (cache.size >= CACHE_MAX) cache.clear();
    cache.set(key, result);
  }

  logAiRun({ runId, input, result, raw, attempts, started, logger });
  return result;
}

function logAiRun({ runId, input, result, raw, attempts, started, logger }) {
  logRun('ai_run', {
    run_id: runId,
    input: { ...input, latitude: round2(input.latitude), longitude: round2(input.longitude) },
    prompt_version: PROMPT_VERSION,
    provider: result.provider,
    model: result.model,
    cached: result.cached,
    attempts,
    raw_response: truncate(raw, 1000),
    validation: result.validation,
    fallback_fields: Object.keys(result.generated_by).filter((k) => result.generated_by[k] === 'fallback'),
    duration_ms: Date.now() - started
  }, logger);
}
