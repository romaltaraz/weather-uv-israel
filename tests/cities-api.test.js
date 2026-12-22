// בדיקה ל-/api/cities
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../api/cities.js';

test('api/cities: אובייקט עם 83 ערים, מפתח ושם בלבד', async () => {
  const response = GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'public, max-age=3600');
  const body = await response.json();
  assert.equal(body.cities.length, 83);
  assert.deepEqual(body.cities.find((c) => c.key === 'beer-sheva'), { key: 'beer-sheva', name: 'באר שבע' });
});
