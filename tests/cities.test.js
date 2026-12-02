// בדיקות לרשימת הערים: מפתחות ייחודיים, שמות בעברית וקואורדינטות בתוך ישראל
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CITIES, findCity } from '../lib/cities.js';

test('רשימת הערים מלאה (יותר מ-75 ערים)', () => {
  assert.ok(CITIES.length > 75);
});

test('כל מפתח מופיע פעם אחת בלבד', () => {
  const keys = CITIES.map((c) => c.key);
  assert.equal(new Set(keys).size, keys.length);
});

test('כל עיר עם שם בעברית ומיקום בגבולות ישראל', () => {
  for (const city of CITIES) {
    assert.match(city.name, /[א-ת]/, city.key);
    assert.ok(city.lat > 29.4 && city.lat < 33.4, `${city.key} lat`);
    assert.ok(city.lon > 34.2 && city.lon < 35.9, `${city.key} lon`);
  }
});

test('ערים מחוץ לאזור המרכז נמצאות ברשימה', () => {
  assert.equal(findCity('kiryat-shmona').name, 'קריית שמונה');
  assert.equal(findCity('mitzpe-ramon').name, 'מצפה רמון');
  assert.equal(findCity('katzrin').name, 'קצרין');
});
