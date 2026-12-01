// בדיקות לשיא UV, חלונות קרינה גבוהה וציר הזמן
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeUvPeak, findWindows, NO_HOURLY_TEXT } from '../lib/uv-peak.js';
import { buildTimeline } from '../lib/timeline.js';
import { normalizeOpenMeteo } from '../lib/open-meteo.js';
import { makeOpenMeteoResponse } from './helpers.js';

const weather = normalizeOpenMeteo(makeOpenMeteoResponse({ uvPeak: 9 }));

test('שיא UV ושעת השיא של היום בלבד', () => {
  const peak = computeUvPeak(weather.hourly, '2026-07-15');
  assert.equal(peak.has_data, true);
  assert.equal(peak.max_today, 9);
  assert.equal(peak.max_hour, '12:00');
});

test('חלונות UV≥6 ו-UV≥3', () => {
  const peak = computeUvPeak(weather.hourly, '2026-07-15');
  // 9 - 1.5*|12-h| >= 6  →  h בין 10 ל-14
  assert.deepEqual(peak.high_windows, [{ from: '10:00', to: '14:00' }]);
  assert.deepEqual(peak.moderate_windows, [{ from: '08:00', to: '16:00' }]);
});

test('כמה חלונות נפרדים, ושעה חסרה שוברת רצף', () => {
  const rows = [7, 7, 2, 7, null, 7].map((uv, i) => ({ time: `2026-07-15T1${i}:00`, uv_index: uv }));
  assert.deepEqual(findWindows(rows, 6), [
    { from: '10:00', to: '11:00' }, { from: '13:00', to: '13:00' }, { from: '15:00', to: '15:00' }
  ]);
});

test('אין נתונים שעתיים', () => {
  const peak = computeUvPeak([], '2026-07-15');
  assert.equal(peak.has_data, false);
  assert.equal(peak.note, NO_HOURLY_TEXT);
  assert.equal(peak.max_today, null);
});

test('ציר זמן: 24 שעות של היום, שעה נוכחית ושעות UV גבוה', () => {
  const timeline = buildTimeline(weather.hourly, '2026-07-15T12:15');
  assert.equal(timeline.length, 24);
  assert.equal(timeline[0].hour, '00:00');
  assert.equal(timeline.filter((h) => h.is_current).length, 1);
  assert.equal(timeline[12].is_current, true);
  assert.equal(timeline[12].uv_level_key, 'very_high');
  assert.equal(timeline[12].uv_color, 'var(--uv-very-high)');
  assert.equal(timeline[12].is_high_uv, true);
  assert.equal(timeline[3].is_high_uv, false);
  assert.equal(timeline[3].icon, 'clear');
});

test('ציר זמן: UV חסר בשעה מסוימת → null ולא קורס', () => {
  const rows = [{ time: '2026-07-15T10:00', temperature_c: 25, uv_index: null, rain_prob: null, weather_code: null }];
  const [hour] = buildTimeline(rows, '2026-07-15T10:30');
  assert.equal(hour.uv, null);
  assert.equal(hour.uv_color, null);
  assert.equal(hour.icon, 'unknown');
  assert.equal(hour.is_high_uv, false);
});
