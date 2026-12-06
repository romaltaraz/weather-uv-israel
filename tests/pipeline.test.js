// בדיקות לכל ה-pipeline ולנקודות ה-API, עם fetch מדומה (בלי רשת אמיתית)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { runWeatherPipeline } from '../lib/pipeline.js';
import { clearAiCache } from '../lib/ai/generate.js';
import { GET as weatherGET } from '../api/weather.js';
import { GET as reportGET } from '../api/daily-report.js';
import { makeOpenMeteoResponse, mockFetch, jsonResponse } from './helpers.js';

const ENV = {
  AI_BASE_URL: 'https://primary.test/v1', AI_API_KEY: 'secret-primary', AI_MODEL: 'primary-model',
  AI_FALLBACK_BASE_URL: 'https://backup.test/v1', AI_FALLBACK_API_KEY: 'secret-backup', AI_FALLBACK_MODEL: 'backup-model'
};
const AI_TEXTS = {
  daily_summary: 'יום חם ושמשי, עם קרינה חזקה בשעות הצהריים.',
  uv_explanation: 'רמת הקרינה גבוהה מאוד, והעור עלול להיפגע מהר. כדאי למעט בשהייה בשמש ולחפש צל.',
  daily_recommendation: 'מומלץ ביגוד קל ובהיר וכובע רחב. הקפידו על קרם הגנה ומשקפי שמש, ושתו הרבה מים.'
};
const chat = (content) => jsonResponse({ choices: [{ message: { content } }] });

// מחזיר handler ל-fetch המדומה. overrides: פונקציות לפי שירות
function services(overrides = {}) {
  return (url) => {
    if (url.includes('open-meteo')) return (overrides.openMeteo || (() => jsonResponse(makeOpenMeteoResponse())))();
    if (url.includes('nominatim')) return jsonResponse({ address: { city: 'באר שבע' } });
    if (url.includes('weatherapi')) return (overrides.weatherApi || (() => new Response('no', { status: 500 })))();
    if (url.startsWith('https://primary.test')) return (overrides.primary || (() => chat(JSON.stringify(AI_TEXTS))))();
    if (url.startsWith('https://backup.test')) return (overrides.backup || (() => chat(JSON.stringify(AI_TEXTS))))();
    throw new Error(`unexpected url ${url}`);
  };
}

async function run(params, env, overrides) {
  const logs = [];
  const mock = mockFetch(services(overrides));
  try {
    const data = await runWeatherPipeline(params, { env, logger: (line) => logs.push(JSON.parse(line)) });
    return { data, logs, calls: mock.calls };
  } finally {
    mock.restore();
  }
}

beforeEach(() => clearAiCache());

test('הצלחה מלאה: מבנה JSON קבוע, טקסט AI מהספק הראשי, ולוגים', async () => {
  const { data, logs, calls } = await run({ cityKey: 'tel-aviv' }, ENV);
  for (const key of ['run_id', 'generated_at', 'location', 'local', 'current', 'uv', 'heat', 'warnings',
    'yesterday', 'sun', 'timeline', 'daily', 'ai', 'meta']) {
    assert.ok(key in data, key);
  }
  assert.equal(data.location.name, 'תל אביב-יפו');
  assert.equal(data.location.source_label, 'עיר שבחרת');
  assert.equal(data.local.weekday, 'יום רביעי');
  assert.equal(data.uv.level_key, 'very_high');
  assert.equal(data.uv.protection_rules.length, 4);
  assert.equal(data.heat.level_key, 'extreme_caution');
  assert.deepEqual(data.warnings.map((w) => w.type), ['uv', 'heat']);
  assert.equal(data.daily.length, 7);
  assert.equal(data.timeline.length, 24);
  assert.deepEqual(data.ai.generated_by, { summary: 'ai', uv: 'ai', recommendation: 'ai' });
  assert.equal(data.ai.provider, 'primary');
  assert.equal(data.ai.prompt_version, '2.1');
  assert.equal(data.meta.weather_source, 'open-meteo');
  assert.equal(calls.filter((u) => u.includes('backup.test')).length, 0);

  assert.deepEqual(logs.map((l) => l.type).sort(), ['ai_run', 'weather_run']);
  const all = JSON.stringify(logs);
  assert.ok(!all.includes('secret-primary') && !all.includes('secret-backup'), 'מפתחות לא נכתבים ללוג');
});

test('הספק הראשי נפל (רשת) → הספק הגיבוי', async () => {
  const { data } = await run({ cityKey: 'haifa' }, ENV, { primary: () => { throw new Error('ECONNRESET'); } });
  assert.equal(data.ai.provider, 'backup');
  assert.equal(data.ai.model, 'backup-model');
  assert.deepEqual(data.ai.generated_by, { summary: 'ai', uv: 'ai', recommendation: 'ai' });
});

test('הספק הראשי החזיר JSON שבור → הספק הגיבוי', async () => {
  const { data } = await run({ cityKey: 'haifa' }, ENV, { primary: () => chat('סליחה, לא הבנתי') });
  assert.equal(data.ai.provider, 'backup');
});

test('שני הספקים נכשלו → טקסט קבוע לכל שדה', async () => {
  const { data, logs } = await run({ cityKey: 'eilat' }, ENV, {
    primary: () => new Response('err', { status: 500 }),
    backup: () => new Response('err', { status: 429 })
  });
  assert.equal(data.ai.provider, 'none');
  assert.deepEqual(data.ai.generated_by, { summary: 'fallback', uv: 'fallback', recommendation: 'fallback' });
  assert.ok(data.ai.daily_summary.includes('אילת'));
  const aiLog = logs.find((l) => l.type === 'ai_run');
  assert.equal(aiLog.attempts.length, 2);
  assert.deepEqual(aiLog.fallback_fields, ['summary', 'uv', 'recommendation']);
});

test('שדה אחד נכשל בתוכן → רק הוא מוחלף, בלי לפנות לגיבוי', async () => {
  const bad = { ...AI_TEXTS, daily_summary: 'יום חם מאוד, שלושים ו-3 מעלות בצהריים.' };
  const { data, calls } = await run({ cityKey: 'eilat' }, ENV, { primary: () => chat(JSON.stringify(bad)) });
  assert.deepEqual(data.ai.generated_by, { summary: 'fallback', uv: 'ai', recommendation: 'ai' });
  assert.equal(data.ai.validation.daily_summary.ok, false);
  assert.equal(calls.filter((u) => u.includes('backup.test')).length, 0);
});

test('המלצה שנפסלה → ניסיון תיקון אחד מול אותו ספק, וההמלצה המתוקנת מוצגת', async () => {
  // תקלה אמיתית: המודל כתב מקדם הגנה במספרים, וההמלצה תמיד הוחלפה בטקסט קבוע
  const bad = { ...AI_TEXTS, daily_recommendation: 'מומלץ ביגוד קל. מרחו קרם הגנה SPF 50 וחבשו כובע ומשקפי שמש.' };
  let call = 0;
  const { data, calls, logs } = await run({ cityKey: 'ashdod' }, ENV, {
    primary: () => chat(JSON.stringify(call++ === 0 ? bad : AI_TEXTS))
  });
  assert.deepEqual(data.ai.generated_by, { summary: 'ai', uv: 'ai', recommendation: 'ai' });
  assert.equal(data.ai.daily_recommendation, AI_TEXTS.daily_recommendation);
  assert.equal(data.ai.validation.daily_recommendation.repaired, true);
  assert.equal(calls.filter((u) => u.includes('primary.test')).length, 2);
  assert.equal(calls.filter((u) => u.includes('backup.test')).length, 0);
  assert.deepEqual(logs.find((l) => l.type === 'ai_run').attempts.at(-1).repair, ['daily_recommendation']);
});

test('אחרי תיקון שגם הוא נכשל → טקסט קבוע, בלי ניסיון שלישי', async () => {
  const bad = { ...AI_TEXTS, daily_recommendation: 'מומלץ ביגוד קל. מרחו קרם הגנה SPF 50 וחבשו כובע ומשקפי שמש.' };
  const { data, calls } = await run({ cityKey: 'ashkelon' }, ENV, { primary: () => chat(JSON.stringify(bad)) });
  assert.equal(data.ai.generated_by.recommendation, 'fallback');
  assert.equal(data.ai.generated_by.summary, 'ai');
  assert.equal(calls.filter((u) => u.includes('primary.test')).length, 2);
});

test('אין מפתח AI → טקסט קבוע, בלי שום קריאה למודל', async () => {
  const { data, calls } = await run({ cityKey: 'jerusalem' }, {});
  assert.equal(data.ai.provider, 'none');
  assert.equal(data.ai.generated_by.summary, 'fallback');
  assert.equal(calls.filter((u) => u.includes('.test/')).length, 0);
});

test('cache: אותו מיקום ואותה שעה → בלי קריאה שנייה למודל', async () => {
  const first = await run({ cityKey: 'netanya' }, ENV);
  const second = await run({ cityKey: 'netanya' }, ENV);
  assert.equal(first.calls.filter((u) => u.includes('primary.test')).length, 1);
  assert.equal(second.calls.filter((u) => u.includes('primary.test')).length, 0);
  assert.equal(second.data.ai.daily_summary, AI_TEXTS.daily_summary);
});

test('GPS: שם מ-Nominatim ועיר קרובה', async () => {
  const { data } = await run({ lat: '31.2601', lon: '34.8001' }, {});
  assert.equal(data.location.source, 'gps');
  assert.equal(data.location.name, 'באר שבע');
  assert.equal(data.location.city_key, 'beer-sheva');
});

test('Open-Meteo נפל → WeatherAPI, וחלקים חסרים ריקים', async () => {
  const { data } = await run({ cityKey: 'ashdod' }, { WEATHERAPI_KEY: 'k' }, {
    openMeteo: () => new Response('down', { status: 503 }),
    weatherApi: () => jsonResponse({
      location: { tz_id: 'Asia/Jerusalem', localtime: '2026-07-15 9:05' },
      current: { temp_c: 29, feelslike_c: 31, humidity: 50, wind_kph: 10, uv: 7, is_day: 1, condition: { code: 1000 } }
    })
  });
  assert.equal(data.meta.weather_source, 'weatherapi');
  assert.equal(data.meta.source_failures[0].source, 'open-meteo');
  assert.deepEqual(data.timeline, []);
  assert.deepEqual(data.daily, []);
  assert.equal(data.uv.max_today, null);
  assert.equal(data.uv.hourly_note, 'אין נתוני תחזית לפי שעות');
  assert.equal(data.yesterday.comparison_text, 'אין נתון');
  assert.equal(data.sun.sunrise, null);
});

// נקודות ה-API עצמן (משתמשות ב-process.env, אז מוודאים שאין בו מפתחות AI)
async function callApi(handler, path, overrides) {
  const saved = { ...process.env };
  for (const key of Object.keys(ENV)) delete process.env[key];
  delete process.env.WEATHERAPI_KEY;
  const originalLog = console.log;
  console.log = () => {};
  const mock = mockFetch(services(overrides));
  try {
    const response = await handler(new Request(`http://localhost${path}`));
    return { response, body: await response.json() };
  } finally {
    mock.restore();
    console.log = originalLog;
    process.env = saved;
  }
}

test('API: נתונים לא סבירים → 502 עם הודעה בעברית', async () => {
  const nonsense = makeOpenMeteoResponse();
  nonsense.current.relative_humidity_2m = 250;
  const { response, body } = await callApi(weatherGET, '/api/weather?city=haifa', {
    openMeteo: () => jsonResponse(nonsense)
  });
  assert.equal(response.status, 502);
  assert.match(body.error, /לא הצלחנו/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('API: קואורדינטות לא תקינות → 400', async () => {
  const { response, body } = await callApi(weatherGET, '/api/weather?lat=500&lon=34');
  assert.equal(response.status, 400);
  assert.match(body.error, /קואורדינטות/);
});

test('API: בקשה בלי פרמטרים → ברירת מחדל תל אביב', async () => {
  const { response, body } = await callApi(weatherGET, '/api/weather');
  assert.equal(response.status, 200);
  assert.equal(body.location.source, 'default');
});

test('daily-report מחזיר subject, text ו-html בעברית', async () => {
  const { response, body } = await callApi(reportGET, '/api/daily-report?city=tiberias');
  assert.equal(response.status, 200);
  assert.match(body.subject, /טבריה/);
  assert.match(body.text, /שיא UV היום/);
  assert.match(body.html, /dir="rtl"/);
  assert.match(body.html, /#e04848/); // צבע רמת UV גבוה מאוד
  const missingCity = await callApi(reportGET, '/api/daily-report');
  assert.equal(missingCity.response.status, 400);
});
