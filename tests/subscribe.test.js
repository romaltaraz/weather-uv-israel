// בדיקות ל-/api/subscribe: בדיקת קלט, העברה ל-n8n, ושום פרט פנימי לא דולף
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GET, POST } from '../api/subscribe.js';
import { mockFetch, jsonResponse } from './helpers.js';

const ENV = { N8N_SUBSCRIBE_URL: 'https://n8n.test/webhook/secret-path', N8N_SUBSCRIBE_SECRET: 'top-secret' };
const VALID = { email: 'dana@example.com', city_key: 'haifa', consent: true, website: '' };

async function post(input, { env = ENV, n8n = () => jsonResponse({ status: 'ok' }) } = {}) {
  const saved = process.env;
  process.env = { ...env };
  const logs = [];
  const originalLog = console.log;
  console.log = (line) => logs.push(line);
  const requests = [];
  const mock = mockFetch((url, options) => {
    requests.push({ url, ...options });
    return n8n();
  });
  try {
    const response = await POST(new Request('http://localhost/api/subscribe', {
      method: 'POST', body: typeof input === 'string' ? input : JSON.stringify(input)
    }));
    return { status: response.status, body: await response.json(), requests, logs };
  } finally {
    mock.restore();
    console.log = originalLog;
    process.env = saved;
  }
}

test('הרשמה תקינה: נשלחת ל-n8n עם הסוד, בלי שדה ה-website', async () => {
  const { status, body, requests } = await post({ ...VALID, email: ' dana@example.com ' });
  assert.equal(status, 200);
  assert.deepEqual(body, { status: 'ok' });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, ENV.N8N_SUBSCRIBE_URL);
  assert.equal(requests[0].method, 'POST');
  assert.equal(requests[0].headers['X-WW-Secret'], 'top-secret');
  assert.deepEqual(JSON.parse(requests[0].body), { email: 'dana@example.com', city_key: 'haifa', consent: true });
});

test('התשובות updated ו-reactivated, ושגיאת שדה מ-n8n, עוברות כמו שהן', async () => {
  for (const reply of ['updated', 'reactivated']) {
    const { status, body } = await post(VALID, { n8n: () => jsonResponse({ status: reply }) });
    assert.equal(status, 200);
    assert.deepEqual(body, { status: reply });
  }
  const bad = await post(VALID, { n8n: () => jsonResponse({ status: 'error', field: 'email' }, 400) });
  assert.equal(bad.status, 400);
  assert.deepEqual(bad.body, { status: 'error', field: 'email' });
});

test('קלט לא תקין → 400 עם שם השדה, בלי פנייה ל-n8n', async () => {
  const cases = [
    [{ ...VALID, email: 'dana@' }, 'email'],
    [{ ...VALID, email: undefined }, 'email'],
    [{ ...VALID, city_key: 'atlantis' }, 'city_key'],
    [{ ...VALID, consent: false }, 'consent'],
    [{ ...VALID, consent: 'true' }, 'consent'],
    ['not json', 'email']
  ];
  for (const [input, field] of cases) {
    const { status, body, requests } = await post(input);
    assert.equal(status, 400);
    assert.deepEqual(body, { status: 'error', field });
    assert.equal(requests.length, 0);
  }
});

test('שדה נסתר מלא (בוט) → ok בלי פנייה ל-n8n', async () => {
  const { status, body, requests } = await post({ ...VALID, website: 'spam.example' });
  assert.equal(status, 200);
  assert.deepEqual(body, { status: 'ok' });
  assert.equal(requests.length, 0);
});

test('GET → 405', () => {
  const response = GET();
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'POST');
});

test('n8n לא זמין, לא מוגדר או עונה משהו לא מוכר → 502 בלי פרטים פנימיים', async () => {
  const failures = [
    { env: {} },
    { env: { N8N_SUBSCRIBE_URL: ENV.N8N_SUBSCRIBE_URL } },
    { n8n: () => { throw new Error(`connect failed ${ENV.N8N_SUBSCRIBE_URL}`); } },
    { n8n: () => jsonResponse({ code: 404, message: 'The requested webhook "secret-path" is not registered.' }, 404) },
    { n8n: () => new Response('<html>') },
    { n8n: () => jsonResponse(null) }
  ];
  for (const options of failures) {
    const { status, body, logs } = await post(VALID, options);
    assert.equal(status, 502);
    assert.deepEqual(body, { status: 'error', field: null });
    assert.doesNotMatch(logs.join(), /secret|n8n\.test/);
  }
});

test('שורת לוג אחת לכל בקשה: עיר ותוצאה, בלי כתובת המייל', async () => {
  const { logs } = await post(VALID);
  assert.equal(logs.length, 1);
  const line = JSON.parse(logs[0]);
  assert.equal(line.type, 'subscribe');
  assert.equal(line.city_key, 'haifa');
  assert.equal(line.result, 'ok');
  assert.doesNotMatch(logs[0], /dana|example\.com/);
});

test('תשובה של n8n שאינה JSON: קוד ה-HTTP נרשם ביומן, כדי לדעת מה התקלה', async () => {
  const { status, body, logs } = await post(VALID, {
    n8n: () => new Response('Authorization data is wrong!', { status: 403 })
  });
  assert.equal(status, 502);
  assert.deepEqual(body, { status: 'error', field: null });
  assert.equal(JSON.parse(logs[0]).result, 'n8n_http_403');
});
