// בדיקות למקורות הנתונים: Open-Meteo, גיבוי WeatherAPI, ובדיקת סבירות
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getWeather, WeatherUnavailableError } from '../lib/weather-source.js';
import { checkWeather } from '../lib/sanity.js';
import { normalizeOpenMeteo, buildOpenMeteoUrl } from '../lib/open-meteo.js';
import { normalizeWeatherApi } from '../lib/weatherapi.js';
import { makeOpenMeteoResponse, mockFetch, jsonResponse } from './helpers.js';

const weatherApiResponse = {
  location: { tz_id: 'Asia/Jerusalem', localtime: '2026-07-15 9:05' },
  current: { temp_c: 29, feelslike_c: 31, humidity: 50, wind_kph: 10, uv: 7, is_day: 1, condition: { code: 1003 } }
};

test('כתובת Open-Meteo כוללת את כל הפרמטרים הנדרשים', () => {
  const url = buildOpenMeteoUrl(32.08, 34.78);
  for (const part of ['timezone=auto', 'wind_speed_unit=kmh', 'past_days=1', 'forecast_days=7', 'uv_index_max', 'is_day']) {
    assert.ok(url.includes(part), part);
  }
});

test('Open-Meteo תקין → משתמשים בו', async () => {
  const mock = mockFetch(() => jsonResponse(makeOpenMeteoResponse()));
  try {
    const { weather, source_failures } = await getWeather(32.08, 34.78, {});
    assert.equal(weather.source, 'open-meteo');
    assert.equal(weather.current.is_day, true);
    assert.deepEqual(source_failures, []);
  } finally {
    mock.restore();
  }
});

test('Open-Meteo נפל → WeatherAPI, מומר לאותו מבנה', async () => {
  const mock = mockFetch((url) => url.includes('open-meteo')
    ? new Response('down', { status: 503 })
    : jsonResponse(weatherApiResponse));
  try {
    const { weather, source_failures } = await getWeather(32.08, 34.78, { WEATHERAPI_KEY: 'test' });
    assert.equal(weather.source, 'weatherapi');
    assert.equal(weather.current.time, '2026-07-15T09:05');
    assert.equal(weather.current.weather_code, 2);
    assert.deepEqual(weather.hourly, []); // אין תחזית שעתית → האתר יציג "אין נתון"
    assert.equal(source_failures[0].source, 'open-meteo');
  } finally {
    mock.restore();
  }
});

test('נתונים לא סבירים → גיבוי; אם אין גיבוי → שגיאה', async () => {
  const bad = makeOpenMeteoResponse();
  bad.current.temperature_2m = 99;
  const mock = mockFetch(() => jsonResponse(bad));
  try {
    await assert.rejects(getWeather(32.08, 34.78, {}), (error) => {
      assert.ok(error instanceof WeatherUnavailableError);
      assert.equal(error.sourceFailures[0].reason, 'נתונים לא סבירים');
      return true;
    });
  } finally {
    mock.restore();
  }
});

test('בדיקת סבירות: טווחים וזמן מקומי', () => {
  const good = normalizeOpenMeteo(makeOpenMeteoResponse());
  assert.equal(checkWeather(good).ok, true);

  const cases = [
    ['temperature_c', -61], ['feels_like_c', 76], ['humidity_pct', 101],
    ['wind_kmh', -1], ['uv_index', 21]
  ];
  for (const [field, value] of cases) {
    const w = normalizeOpenMeteo(makeOpenMeteoResponse());
    w.current[field] = value;
    assert.equal(checkWeather(w).ok, false, field);
  }
  const badTime = normalizeOpenMeteo(makeOpenMeteoResponse());
  badTime.current.time = '2026-13-01T25:00';
  assert.equal(checkWeather(badTime).ok, false);

  // ערך חסר מותר (יוצג "אין נתון"), אבל טמפרטורה נוכחית חובה
  const missingUv = normalizeOpenMeteo(makeOpenMeteoResponse());
  missingUv.current.uv_index = null;
  assert.equal(checkWeather(missingUv).ok, true);
  missingUv.current.temperature_c = null;
  assert.equal(checkWeather(missingUv).ok, false);
});

test('WeatherAPI עם זמן לא תקין נכשל בבדיקת הסבירות', () => {
  const w = normalizeWeatherApi({ ...weatherApiResponse, location: { localtime: 'bad' } });
  assert.equal(checkWeather(w).ok, false);
});
