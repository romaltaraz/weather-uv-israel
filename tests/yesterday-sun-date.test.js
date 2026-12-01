// בדיקות להשוואה לאתמול, שעת זהב ותאריך בעברית
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeYesterday, compareText, previousDate, MISSING } from '../lib/yesterday.js';
import { computeSun } from '../lib/sun.js';
import { describeLocalTime, weekdayName } from '../lib/date-he.js';
import { normalizeOpenMeteo } from '../lib/open-meteo.js';
import { makeOpenMeteoResponse } from './helpers.js';

test('טקסט השוואה', () => {
  assert.equal(compareText(30, 27), 'חם יותר מאתמול ב-3 מעלות');
  assert.equal(compareText(20, 25.4), 'קר יותר מאתמול ב-5 מעלות');
  assert.equal(compareText(20, 19), 'חם יותר מאתמול במעלה אחת');
  assert.equal(compareText(20, 20.6), 'בדומה לאתמול');
  assert.equal(compareText(20, null), MISSING);
});

test('אתמול מחושב מהתאריך המקומי, כולל מעבר חודש ושנה', () => {
  assert.equal(previousDate('2026-07-15'), '2026-07-14');
  assert.equal(previousDate('2026-03-01'), '2026-02-28');
  assert.equal(previousDate('2027-01-01'), '2026-12-31');
});

test('השוואה לאתמול מתוך נתוני past_days', () => {
  const weather = normalizeOpenMeteo(makeOpenMeteoResponse({ temp: 30, yesterdayTempOffset: -3 }));
  const y = computeYesterday(weather);
  assert.equal(y.temp_same_hour, 27); // אותה שעה (12:00) אתמול
  assert.equal(y.max, 27);
  assert.equal(y.condition, 'בהיר');
  assert.equal(y.comparison_text, 'חם יותר מאתמול באותה שעה ב-3 מעלות');
  assert.equal(y.max_comparison_text, 'מקסימום היום: חם יותר מאתמול ב-3 מעלות');
});

test('אתמול חסר → אין נתון', () => {
  const weather = normalizeOpenMeteo(makeOpenMeteoResponse());
  weather.hourly = weather.hourly.filter((r) => !r.time.startsWith('2026-07-14'));
  weather.yesterday_daily = null;
  const y = computeYesterday(weather);
  assert.equal(y.temp_same_hour, null);
  assert.equal(y.max, null);
  assert.equal(y.condition, null);
  assert.equal(y.comparison_text, MISSING);
  assert.equal(y.max_comparison_text, MISSING);
});

test('אתמול לא מתערבב עם התחזית', () => {
  const weather = normalizeOpenMeteo(makeOpenMeteoResponse());
  assert.equal(weather.daily.length, 7);
  assert.equal(weather.daily[0].date, '2026-07-15');
  assert.equal(weather.yesterday_daily.date, '2026-07-14');
});

test('שעת זהב בקירוב', () => {
  const sun = computeSun('2026-07-15T05:45', '2026-07-15T19:48');
  assert.equal(sun.sunrise, '05:45');
  assert.equal(sun.sunset, '19:48');
  assert.deepEqual(sun.golden_morning, { from: '05:45', to: '06:45' });
  assert.deepEqual(sun.golden_evening, { from: '18:48', to: '19:48' });
  const missing = computeSun(null, null);
  assert.equal(missing.sunrise, null);
  assert.equal(missing.golden_evening, null);
});

test('יום בשבוע, תאריך ושעה מזמן מקומי', () => {
  assert.deepEqual(describeLocalTime('2026-12-01T12:16'), {
    weekday: 'יום שלישי', date: '01.12.2026', time: '12:16'
  });
  // שעה מאוחרת בלילה: היום בשבוע נקבע לפי התאריך המקומי, לא לפי UTC
  assert.equal(weekdayName('2026-12-05T23:30'), 'יום שבת');
  assert.equal(weekdayName('2026-12-06T00:30'), 'יום ראשון');
  assert.equal(weekdayName('garbage'), null);
});
