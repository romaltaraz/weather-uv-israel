// בדיקות לקוד מזג האוויר היומי: ערפל בלילה לא הופך את כל היום ל"ערפל"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeOpenMeteo } from '../lib/open-meteo.js';
import { computeDay } from '../lib/day.js';
import { runWeatherPipeline } from '../lib/pipeline.js';
import { makeOpenMeteoResponse, mockFetch, jsonResponse } from './helpers.js';

const TODAY = '2026-12-27';

// יום שבו codeAt(שעה) קובע את הקוד השעתי, והקוד היומי הוא daily
function rawDay(codeAt, daily = 45) {
  const raw = makeOpenMeteoResponse({ today: TODAY });
  raw.hourly.weather_code = raw.hourly.time.map((time) => codeAt(Number(time.slice(11, 13))));
  raw.daily.weather_code = raw.daily.weather_code.map(() => daily);
  raw.daily.sunrise = raw.daily.time.map((day) => `${day}T06:38`);
  raw.daily.sunset = raw.daily.time.map((day) => `${day}T16:42`);
  return raw;
}
const codeOf = (raw) => normalizeOpenMeteo(raw).daily[0].weather_code;

test('ערפל רק לפנות בוקר: היום לפי המצב הנפוץ בשעות האור', () => {
  assert.equal(codeOf(rawDay((h) => (h < 8 ? 45 : h < 11 ? 3 : 1))), 1);
});

test('בתיקו נבחר המצב המעונן יותר', () => {
  // שעות האור: 07:00 עד 16:00, חמש שעות מכל מצב
  assert.equal(codeOf(rawDay((h) => (h < 7 ? 45 : h < 12 ? 0 : 3))), 3);
});

test('ערפל בחצי משעות האור או יותר נשאר ערפל', () => {
  assert.equal(codeOf(rawDay((h) => (h < 12 ? 45 : 0))), 45);
  assert.equal(codeOf(rawDay(() => 48, 48)), 48);
});

test('גשם או סופה ביום נשארים כמו שהם', () => {
  assert.equal(codeOf(rawDay((h) => (h === 3 ? 61 : 0), 61)), 61);
  assert.equal(codeOf(rawDay((h) => (h === 3 ? 95 : 0), 95)), 95);
});

test('חסרים נתונים: נשאר הקוד היומי המקורי', () => {
  assert.equal(codeOf(rawDay(() => null)), 45);
  const raw = rawDay((h) => (h < 5 ? 45 : 0));
  raw.daily.sunrise = [];
  assert.equal(codeOf(raw), 45);
});

test('התחזית ל-7 ימים, day ואתמול מקבלים אותו תיקון', async () => {
  const raw = rawDay((h) => (h < 5 ? 45 : 3));
  assert.equal(computeDay(normalizeOpenMeteo(raw), TODAY).condition, 'מעונן');
  const mock = mockFetch(() => jsonResponse(raw));
  try {
    const data = await runWeatherPipeline({ cityKey: 'eilat', skipAi: true }, { env: {}, logger: () => {} });
    assert.ok(data.daily.every((day) => day.icon === 'cloudy'));
    assert.equal(data.day.icon, 'cloudy');
    assert.equal(data.yesterday.condition, 'מעונן');
  } finally {
    mock.restore();
  }
});
