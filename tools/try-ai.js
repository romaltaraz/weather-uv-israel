// כלי בדיקה ל-AI: שולח את אותה בקשה לכל ספק שמוגדר ב-.env (קודם הראשי, ואז הגיבוי)
// ומדפיס מה קרה: האם הייתה תשובה, כמה זמן לקח, והאם הטקסט עבר את הבדיקה.
// הרצה: node tools/try-ai.js
// המפתחות עצמם לא מודפסים אף פעם.
import { readFileSync, existsSync } from 'node:fs';
import { SYSTEM_PROMPT, USER_TEMPLATE, fillTemplate } from '../lib/ai/prompt-template.js';
import { callChatCompletion } from '../lib/ai/client.js';
import { parseAiJson, validateAll } from '../lib/ai/validate.js';
import { configuredProviders, promptParams } from '../lib/ai/generate.js';

// טוען את .env (כמו dev-server.js)
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!match || line.trim().startsWith('#')) continue;
    if (process.env[match[1]] === undefined) process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
} else {
  console.log('לא נמצא קובץ .env בתיקייה הזאת. צריך להריץ מתוך תיקיית הפרויקט.');
}

// נתוני דוגמה קבועים: יום שמשי בתל אביב, UV גבוה
const input = {
  location_name: 'תל אביב', weekday: 'יום רביעי', local_time: '12:00', is_day: true,
  condition: 'בהיר', temperature_c: 29, feels_like_c: 31, humidity_pct: 50, wind_kmh: 12, rain_prob: 0,
  uv_index: 7, uv_label: 'גבוה', uv_level_key: 'high', is_precipitation: false,
  protection_rules: ['מומלץ להימנע מחשיפה ישירה לשמש בשעות הצהריים.', 'הגנה מלאה: קרם הגנה, כובע ומשקפי שמש.'],
  heat_label: null
};
const messages = [
  { role: 'system', content: SYSTEM_PROMPT },
  { role: 'user', content: fillTemplate(USER_TEMPLATE, promptParams(input)) }
];
const ctx = { uvLevelKey: 'high', isDay: true, isPrecipitation: false, rainProb: 0 };

const providers = configuredProviders(process.env);
if (providers.length === 0) console.log('אין אף ספק AI מוגדר ב-.env (צריך כתובת, מפתח ומודל).');

for (const p of providers) {
  console.log(`\n=== ${p.name === 'primary' ? 'ספק ראשי' : 'ספק גיבוי'}: ${p.model} (${new URL(p.baseUrl).host}) ===`);
  const started = Date.now();
  try {
    const raw = await callChatCompletion({ ...p, messages });
    console.log(`תשובה התקבלה אחרי ${((Date.now() - started) / 1000).toFixed(1)} שניות`);
    const parsed = parseAiJson(raw);
    if (!parsed.ok) {
      console.log('❌ התשובה לא במבנה הנכון:', parsed.reason);
      console.log('תחילת התשובה:', raw.slice(0, 300));
      continue;
    }
    for (const [field, result] of Object.entries(validateAll(parsed.data, ctx))) {
      console.log(result.ok ? `✅ ${field}: עבר` : `❌ ${field}: נפסל - ${result.reasons.join(', ')}`);
      if (!result.ok) console.log('   הטקסט:', parsed.data[field]);
    }
  } catch (error) {
    console.log(`❌ שגיאה אחרי ${((Date.now() - started) / 1000).toFixed(1)} שניות: ${error.kind || 'error'} - ${error.message}`);
    if (error.kind === 'http') await explain(p);
  }
}

// כשיש שגיאת HTTP: מדפיסים את הסבר השרת, ואת המודלים שזמינים עכשיו אצל הספק
async function explain(p) {
  const base = p.baseUrl.replace(/\/+$/, '');
  const headers = { Authorization: `Bearer ${p.apiKey}`, 'Content-Type': 'application/json' };
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST', headers,
      body: JSON.stringify({ model: p.model, messages: [{ role: 'user', content: 'hi' }], max_tokens: 5 })
    });
    console.log('   הסבר מהשרת:', (await res.text()).slice(0, 300).replace(/\s+/g, ' '));
  } catch { /* לא חשוב */ }
  try {
    const res = await fetch(`${base}/models`, { headers });
    const data = await res.json();
    const ids = (data.data || []).map((m) => String(m.id).replace(/^models\//, ''));
    const wanted = /gemini.*flash|llama|qwen|mistral|nemotron|gemma|deepseek|gpt-oss/i;
    const shown = ids.filter((id) => wanted.test(id) && !/embed|vision|guard|reward|tts|audio|image/i.test(id)).sort();
    console.log(`   מודלים זמינים לצ'אט (${shown.length} מתוך ${ids.length}):`);
    for (const id of shown.slice(0, 60)) console.log('    -', id);
  } catch (e) {
    console.log('   לא הצלחתי להביא את רשימת המודלים:', e.message);
  }
}
