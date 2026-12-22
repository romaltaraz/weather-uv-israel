// בדיקות לבלוק day: ערכים של היום כולו, גם כשעכשיו מוקדם בבוקר
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeOpenMeteo } from '../lib/open-meteo.js';
import { computeDay } from '../lib/day.js';
import { getProtectionRules } from '../lib/uv.js';
import { runWeatherPipeline } from '../lib/pipeline.js';
import { makeOpenMeteoResponse, mockFetch, jsonResponse } from './helpers.js';

const TODAY = '2026-07-15';

// משנה את השעות של היום בלבד: change(שעה) מחזיר ערך חדש, או undefined כדי להשאיר
function withToday(raw, field, change) {
  raw.hourly.time.forEach((time, i) => {
    if (!time.startsWith(TODAY)) return;
    const value = change(Number(time.slice(11, 13)));
    if (value !== undefined) raw.hourly[field][i] = value;
  });
  return raw;
}
const dayOf = (raw) => computeDay(normalizeOpenMeteo(raw), TODAY);

test('07:00 עם UV 0 עכשיו ו-UV 8 בצהריים: day לפי השיא, uv לפי עכשיו', async () => {
  const raw = makeOpenMeteoResponse({ today: TODAY, now: '07:00', uvPeak: 8 });
  raw.current.uv_index = 0;
  const mock = mockFetch(() => jsonResponse(raw));
  try {
    const data = await runWeatherPipeline({ cityKey: 'eilat', skipAi: true }, { env: {}, logger: () => {} });
    assert.equal(data.uv.level_key, 'low');
    assert.equal(data.day.date, TODAY);
    assert.equal(data.day.uv_max, 8);
    assert.equal(data.day.uv_max_hour, '12:00');
    assert.equal(data.day.uv_level_key, 'very_high');
    assert.equal(data.day.uv_level_label, 'גבוה מאוד');
    assert.deepEqual(data.day.protection_rules, getProtectionRules('very_high'));
    // UV לפי שעה: 09:00=3.5, 08:30=2.75 (מתעגל ל-3), 08:00=2
    assert.deepEqual(data.day.protection_windows, [{ from: '08:30', to: '15:30' }]);
    // 11:00=6.5, 10:30=5.75 (מתעגל ל-6), 10:00=5
    assert.deepEqual(data.day.high_uv_windows, [{ from: '10:30', to: '13:30' }]);
    assert.ok(data.day.warnings.some((w) => w.type === 'uv'));
    assert.ok(!data.warnings.some((w) => w.type === 'uv'));
  } finally {
    mock.restore();
  }
});

test('שיא 2.7 הוא "בינוני", ולכן יש גם שעות הגנה', () => {
  const day = dayOf(withToday(makeOpenMeteoResponse(), 'uv_index', (h) => (h === 12 ? 2.7 : 0)));
  assert.equal(day.uv_level_key, 'moderate');
  assert.deepEqual(day.protection_windows, [{ from: '12:00', to: '12:00' }]);
  assert.deepEqual(day.high_uv_windows, []);
});

test('שעה חסרה שוברת את החלון, ולא משלימים אותה בניחוש', () => {
  const day = dayOf(withToday(makeOpenMeteoResponse(), 'uv_index', (h) => (h === 12 ? null : h >= 10 && h <= 14 ? 5 : 0)));
  // 09:30 ו-14:30 הם 2.5, שמתעגל ל-3
  assert.deepEqual(day.protection_windows, [{ from: '09:30', to: '11:00' }, { from: '13:00', to: '14:30' }]);
});

test('rain_hours: מ-50% ומעלה', () => {
  const probs = { 12: 49, 13: 50, 14: 80 };
  const day = dayOf(withToday(makeOpenMeteoResponse(), 'precipitation_probability', (h) => probs[h]));
  assert.deepEqual(day.rain_hours, ['13:00', '14:00']);
});

test('heat לפי המקסימום של היום, גם כשעכשיו קריר', () => {
  const raw = makeOpenMeteoResponse({ temp: 35, feels: 40 });
  raw.current.temperature_2m = 22;
  raw.current.apparent_temperature = 22;
  const day = dayOf(raw);
  assert.equal(day.temp_max_c, 35);
  assert.equal(day.temp_min_c, 27);
  assert.equal(day.feels_like_max_c, 40);
  assert.equal(day.heat.level_key, 'danger');
  assert.deepEqual(Object.keys(day.heat), ['level_key', 'label', 'text']);
});

test('תיאור היום והאזהרה לפי קוד מזג האוויר היומי', () => {
  const raw = makeOpenMeteoResponse({ uvPeak: 2, temp: 15, feels: 14 });
  raw.daily.weather_code = raw.daily.weather_code.map(() => 95);
  const day = dayOf(raw);
  assert.equal(day.weekday, 'יום רביעי');
  assert.equal(day.condition, 'סופת רעמים');
  assert.equal(day.icon, 'thunderstorm');
  assert.deepEqual(day.warnings.map((w) => w.type), ['weather']);
});

test('אין תחזית (מקור הגיבוי): null ורשימות ריקות, בלי להמציא', () => {
  const day = computeDay({ current: { time: `${TODAY}T07:00` }, hourly: [], daily: [] }, TODAY);
  assert.deepEqual(day, {
    date: TODAY, weekday: 'יום רביעי', condition: 'אין נתון', icon: 'unknown',
    temp_min_c: null, temp_max_c: null, feels_like_max_c: null, rain_prob_max: null, rain_hours: [],
    uv_max: null, uv_max_hour: null, uv_level_key: null, uv_level_label: 'אין נתון',
    protection_rules: [], protection_windows: [], high_uv_windows: [],
    heat: { level_key: null, label: 'אין נתון', text: '' }, warnings: []
  });
});
