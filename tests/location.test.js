// בדיקות ללוגיקת המיקום: סדר עדיפויות, קואורדינטות לא תקינות, עיר קרובה, Nominatim
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveLocation, parseCoordinates, nearestCity, locationFromIpHeaders, LocationError
} from '../lib/location.js';
import { reverseGeocode, GEOCODE_FALLBACK_NAME } from '../lib/geocode.js';
import { mockFetch, jsonResponse } from './helpers.js';

const ipHeaders = new Headers({
  'x-vercel-ip-latitude': '32.7940', 'x-vercel-ip-longitude': '34.9896', 'x-vercel-ip-city': 'Haifa'
});

test('בחירה ידנית של עיר גוברת על הכל', () => {
  const loc = resolveLocation({ cityKey: 'eilat', lat: '32', lon: '34.8', headers: ipHeaders });
  assert.equal(loc.source, 'manual');
  assert.equal(loc.city_key, 'eilat');
  assert.equal(loc.name, 'אילת');
});

test('GPS גובר על IP', () => {
  const loc = resolveLocation({ lat: '31.25181234', lon: '34.79131234', headers: ipHeaders });
  assert.equal(loc.source, 'gps');
  assert.equal(loc.latitude, 31.2518); // מעוגל ל-4 ספרות
  assert.equal(loc.longitude, 34.7913);
  assert.equal(loc.city_key, 'beer-sheva');
  assert.equal(loc.needsGeocode, true);
});

test('IP כשאין GPS, ושם עברי לעיר קרובה', () => {
  const loc = resolveLocation({ headers: ipHeaders });
  assert.equal(loc.source, 'ip');
  assert.equal(loc.city_key, 'haifa');
  assert.equal(loc.name, 'חיפה');
});

test('IP רחוק מכל עיר ברשימה: שם מפוענח מהכותרת, בלי city_key', () => {
  const headers = new Headers({
    'x-vercel-ip-latitude': '51.5072', 'x-vercel-ip-longitude': '-0.1276', 'x-vercel-ip-city': 'London%20City'
  });
  const loc = resolveLocation({ headers });
  assert.equal(loc.name, 'London City');
  assert.equal(loc.city_key, null);
});

test('ברירת מחדל: תל אביב', () => {
  const loc = resolveLocation({});
  assert.equal(loc.source, 'default');
  assert.equal(loc.city_key, 'tel-aviv');
});

test('קואורדינטות לא תקינות', () => {
  assert.equal(parseCoordinates('abc', '34'), null);
  assert.equal(parseCoordinates('91', '34'), null);
  assert.equal(parseCoordinates('32', '-181'), null);
  assert.equal(parseCoordinates('32', ''), null);
  assert.throws(() => resolveLocation({ lat: '999', lon: '34' }), LocationError);
  assert.throws(() => resolveLocation({ lat: '32' }), LocationError);
  assert.throws(() => resolveLocation({ cityKey: 'paris' }), LocationError);
});

test('עיר קרובה רק בתוך 15 ק"מ', () => {
  assert.equal(nearestCity(32.08, 34.78).key, 'tel-aviv');
  assert.equal(nearestCity(32.1, 34.8).key, 'ramat-gan'); // עכשיו כל הערים ברשימה, גם רמת גן
  assert.equal(nearestCity(30.2, 34.9), null); // באמצע הנגב - רחוק מכל העיירות
});

test('כותרות IP חסרות או שבורות', () => {
  assert.equal(locationFromIpHeaders(new Headers()), null);
  const broken = new Headers({
    'x-vercel-ip-latitude': '32.08', 'x-vercel-ip-longitude': '34.78', 'x-vercel-ip-city': '%E0%A4%A'
  });
  assert.equal(locationFromIpHeaders(broken).city, null);
});

test('Nominatim מחזיר שם בעברית', async () => {
  const mock = mockFetch(() => jsonResponse({ address: { city: 'באר שבע' } }));
  try {
    const result = await reverseGeocode(31.25, 34.79);
    assert.deepEqual(result, { name: 'באר שבע', ok: true });
    assert.match(mock.calls[0], /accept-language=he/);
    assert.match(mock.calls[0], /zoom=10/);
  } finally {
    mock.restore();
  }
});

test('Nominatim נכשל → "המיקום שלך"', async () => {
  const mock = mockFetch(() => { throw new Error('network down'); });
  try {
    assert.equal((await reverseGeocode(31.25, 34.79)).name, GEOCODE_FALLBACK_NAME);
  } finally {
    mock.restore();
  }
});
