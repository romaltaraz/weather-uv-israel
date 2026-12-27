// בדיקות ל-/api/weather: בלי פרמטרים חדשים כלום לא משתנה, והפרמטרים date, q ו-ai
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../api/weather.js';
import { clearAiCache } from '../lib/ai/generate.js';
import { makeOpenMeteoResponse, mockFetch, jsonResponse } from './helpers.js';

const AI_ENV = { AI_BASE_URL: 'https://ai.test/v1', AI_API_KEY: 'k', AI_MODEL: 'm' };
const PARIS = { results: [{ name: 'פריז', latitude: 48.85341, longitude: 2.3488 }] };

async function call(path, { env = {}, geocoding = () => jsonResponse({}), weather, weatherApi } = {}) {
  const saved = process.env;
  process.env = { ...env };
  const originalLog = console.log;
  console.log = () => {};
  const mock = mockFetch((url) => {
    if (url.includes('geocoding-api')) return geocoding();
    if (url.includes('api.open-meteo')) return weather ? weather() : jsonResponse(makeOpenMeteoResponse());
    if (url.includes('weatherapi')) return weatherApi();
    if (url.startsWith('https://ai.test')) return new Response('err', { status: 500 });
    throw new Error(`unexpected url ${url}`);
  });
  try {
    const response = await GET(new Request(`http://localhost${path}`));
    return { status: response.status, body: await response.json(), calls: mock.calls };
  } finally {
    mock.restore();
    console.log = originalLog;
    process.env = saved;
  }
}

beforeEach(() => clearAiCache());

// רשימת השדות כפי שהייתה לפני הוספת day. שינוי כאן = שבירה של האתר או של n8n
const EXISTING_FIELDS = {
  location: ['name', 'source', 'source_label', 'latitude', 'longitude', 'city_key'],
  local: ['date', 'weekday', 'time', 'timezone'],
  current: ['condition', 'icon', 'scene', 'temperature_c', 'feels_like_c', 'humidity_pct', 'wind_kmh', 'is_day', 'is_precipitation'],
  uv: ['index', 'level_key', 'level_label', 'color', 'protection_rules', 'max_today', 'max_hour', 'high_windows', 'hourly_note'],
  heat: ['level_key', 'label', 'text', 'color'],
  ai: ['daily_summary', 'uv_explanation', 'daily_recommendation', 'generated_by', 'validation', 'provider', 'model', 'prompt_version'],
  meta: ['weather_source', 'attribution', 'source_failures', 'duration_ms']
};

test('בלי פרמטרים חדשים: כל השדות הקיימים נשארו, ונוסף רק day', async () => {
  const { status, body } = await call('/api/weather?city=haifa');
  assert.equal(status, 200);
  assert.deepEqual(Object.keys(body).sort(), [
    'run_id', 'generated_at', 'location', 'local', 'current', 'uv', 'heat', 'warnings',
    'yesterday', 'sun', 'timeline', 'daily', 'ai', 'meta', 'day'
  ].sort());
  for (const [section, fields] of Object.entries(EXISTING_FIELDS)) {
    assert.deepEqual(Object.keys(body[section]), fields, section);
  }
  assert.deepEqual(Object.keys(body.timeline[0]),
    ['hour', 'temp_c', 'uv', 'uv_level_key', 'uv_color', 'rain_prob', 'icon', 'is_current', 'is_high_uv']);
  assert.deepEqual(Object.keys(body.daily[0]),
    ['date', 'weekday', 'min_c', 'max_c', 'uv_max', 'uv_level_key', 'rain_prob', 'icon']);
  assert.equal(body.timeline.filter((h) => h.is_current).length, 1);
});

test('date=מחר: day ו-timeline של מחר, וכל השאר עדיין מתאר את עכשיו', async () => {
  const raw = makeOpenMeteoResponse();
  // מחר UV קבוע של 1 בכל שעה, כדי להבדיל מהיום
  raw.hourly.time.forEach((time, i) => { if (time.startsWith('2026-07-16')) raw.hourly.uv_index[i] = 1; });
  const weather = () => jsonResponse(raw);
  const today = await call('/api/weather?city=haifa', { weather });
  const { status, body } = await call('/api/weather?city=haifa&date=2026-07-16', { weather });
  assert.equal(status, 200);
  assert.equal(body.day.date, '2026-07-16');
  assert.equal(body.day.uv_max, 1);
  assert.equal(body.timeline.length, 24);
  assert.ok(body.timeline.every((h) => h.uv === 1 && h.is_current === false));
  for (const key of ['local', 'current', 'uv', 'heat', 'warnings', 'yesterday', 'sun', 'daily']) {
    assert.deepEqual(body[key], today.body[key], key);
  }
});

test('date מחוץ לתחזית או לא תקין → 400 בעברית', async () => {
  for (const date of ['2026-07-14', '2026-07-22', '2026-02-30', 'tomorrow']) {
    const { status, body } = await call(`/api/weather?city=haifa&date=${date}`);
    assert.equal(status, 400, date);
    assert.match(body.error, /התאריך/);
  }
});

test('מקור הגיבוי בלי תחזית: היום → 200 עם ערכים ריקים, מחר → 502', async () => {
  const options = {
    env: { WEATHERAPI_KEY: 'k' },
    weather: () => new Response('down', { status: 503 }),
    weatherApi: () => jsonResponse({
      location: { tz_id: 'Asia/Jerusalem', localtime: '2026-07-15 9:05' },
      current: { temp_c: 29, feelslike_c: 31, humidity: 50, wind_kph: 10, uv: 7, is_day: 1, condition: { code: 1000 } }
    })
  };
  const today = await call('/api/weather?city=haifa&date=2026-07-15', options);
  assert.equal(today.status, 200);
  assert.equal(today.body.day.uv_max, null);
  assert.equal((await call('/api/weather?city=haifa&date=2026-07-16', options)).status, 502);
});

test('q=אילת או q=eilat: בדיוק כמו city=eilat, בלי שירות חיפוש', async () => {
  const byCity = await call('/api/weather?city=eilat');
  for (const q of ['אילת', 'eilat', ' Eilat ']) {
    const byName = await call(`/api/weather?q=${encodeURIComponent(q)}`);
    assert.deepEqual(byName.body.location, byCity.body.location);
    assert.ok(!byName.calls.some((url) => url.includes('geocoding-api')));
  }
});

test('q=פריז: מקום משירות החיפוש, ו-q קודם ל-GPS', async () => {
  const { status, body, calls } = await call(`/api/weather?lat=32&lon=34.8&q=${encodeURIComponent('פריז')}`, {
    geocoding: () => jsonResponse(PARIS)
  });
  assert.equal(status, 200);
  assert.deepEqual(body.location, {
    name: 'פריז', source: 'search', source_label: 'לפי חיפוש',
    latitude: 48.8534, longitude: 2.3488, city_key: null
  });
  assert.ok(calls.some((url) => url.includes('api.open-meteo') && url.includes('latitude=48.8534')));
});

test('city קודם ל-q', async () => {
  const { body } = await call(`/api/weather?city=haifa&q=${encodeURIComponent('אילת')}`);
  assert.equal(body.location.city_key, 'haifa');
});

test('q לא מוכר → 404, ושירות חיפוש שנפל → 502', async () => {
  const missing = await call('/api/weather?q=zzzz');
  assert.equal(missing.status, 404);
  assert.deepEqual(missing.body, { error: 'לא מצאנו את המקום שביקשת' });
  const down = await call('/api/weather?q=zzzz', { geocoding: () => { throw new Error('timeout'); } });
  assert.equal(down.status, 502);
});

test('ai=0: בלי שום פנייה ל-AI, ואותם שדות כמו תמיד', async () => {
  const { body, calls } = await call('/api/weather?city=haifa&ai=0', { env: AI_ENV });
  assert.ok(!calls.some((url) => url.startsWith('https://ai.test')));
  assert.deepEqual(Object.keys(body.ai), EXISTING_FIELDS.ai);
  assert.equal(body.ai.daily_summary, null);
  assert.deepEqual(body.ai.generated_by, { summary: 'skipped', uv: 'skipped', recommendation: 'skipped' });
  assert.equal(body.ai.provider, 'none');

  // בקשה רגילה אחרי ai=0 עדיין פונה ל-AI (לא נשמר כלום ב-cache)
  const normal = await call('/api/weather?city=haifa', { env: AI_ENV });
  assert.ok(normal.calls.some((url) => url.startsWith('https://ai.test')));
});
