// בדיקות ל-/api/chat: בדיקת קלט, העברה ל-n8n, הגבלת קצב, ושום פרט פנימי לא דולף
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { GET, POST } from '../api/chat.js';
import { clearRateLimit } from '../lib/chat.js';
import { mockFetch, jsonResponse } from './helpers.js';

const ENV = { N8N_CHAT_URL: 'https://n8n.test/webhook/secret-path', N8N_SUBSCRIBE_SECRET: 'top-secret' };
const VALID = {
  session_id: '3f2b8c1e-1111-4222-8333-abcdefabcdef', message: 'צריך קרם הגנה היום?',
  place: { name: 'חיפה', lat: 32.79404, lon: 34.98957 }
};

beforeEach(clearRateLimit);

async function post(input, { env = ENV, n8n = () => jsonResponse({ reply: 'כן ☀️' }) } = {}) {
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
    const response = await POST(new Request('http://localhost/api/chat', {
      method: 'POST', body: typeof input === 'string' ? input : JSON.stringify(input)
    }));
    return { status: response.status, body: await response.json(), requests, logs };
  } finally {
    mock.restore();
    console.log = originalLog;
    process.env = saved;
  }
}

test('שאלה תקינה: נשלחת ל-n8n עם הסוד ועם מיקום מעוגל, והתשובה חוזרת', async () => {
  const { status, body, requests } = await post(VALID);
  assert.equal(status, 200);
  assert.deepEqual(body, { reply: 'כן ☀️', ask_city: false });
  assert.equal(requests[0].url, ENV.N8N_CHAT_URL);
  assert.equal(requests[0].headers['X-WW-Secret'], 'top-secret');
  assert.deepEqual(JSON.parse(requests[0].body), {
    session_id: VALID.session_id, message: VALID.message, action: null,
    place: { name: 'חיפה', lat: 32.79, lon: 34.99 }
  });
});

test('כפתור תפריט עובר, פעולה לא מוכרת ומיקום לא תקין מוחלפים ב-null', async () => {
  const menu = await post({ ...VALID, action: 'menu_uv' });
  assert.equal(JSON.parse(menu.requests[0].body).action, 'menu_uv');
  for (const place of [undefined, 'חיפה', { name: 'חיפה' }, { name: '', lat: 1, lon: 1 }, { name: 'א', lat: 120, lon: 1 }]) {
    const { status, requests } = await post({ ...VALID, action: 'delete_all', place });
    assert.equal(status, 200);
    const sent = JSON.parse(requests[0].body);
    assert.equal(sent.action, null);
    assert.equal(sent.place, null);
  }
});

test('n8n מבקש עיר → ask_city עובר לדפדפן', async () => {
  const { body } = await post(VALID, { n8n: () => jsonResponse({ reply: 'באיזו עיר?', ask_city: true }) });
  assert.deepEqual(body, { reply: 'באיזו עיר?', ask_city: true });
});

test('קלט לא תקין → 400 בלי פנייה ל-n8n', async () => {
  const cases = [
    ['not json', 'message'],
    [{ ...VALID, message: '   ' }, 'message'],
    [{ ...VALID, message: 'א'.repeat(301) }, 'message'],
    [{ ...VALID, message: { a: 1 } }, 'message'],
    [{ ...VALID, session_id: undefined }, 'session'],
    [{ ...VALID, session_id: '123456789' }, 'session'] // מזהה בסגנון טלגרם לא מתקבל
  ];
  for (const [input, error] of cases) {
    const { status, body, requests } = await post(input);
    assert.equal(status, 400);
    assert.deepEqual(body, { error });
    assert.equal(requests.length, 0);
  }
});

test('יותר מ-10 שאלות בדקה → 429', async () => {
  for (let i = 0; i < 10; i++) assert.equal((await post(VALID)).status, 200);
  const { status, body, requests } = await post(VALID);
  assert.equal(status, 429);
  assert.deepEqual(body, { error: 'rate' });
  assert.equal(requests.length, 0);
});

test('n8n לא זמין, לא מוגדר או עונה משהו לא מוכר → 502 בלי פרטים פנימיים', async () => {
  const failures = [
    { env: {} },
    { env: { N8N_CHAT_URL: ENV.N8N_CHAT_URL } },
    { n8n: () => { throw new Error(`connect failed ${ENV.N8N_CHAT_URL}`); } },
    { n8n: () => jsonResponse({ message: 'webhook "secret-path" is not registered' }, 404) },
    { n8n: () => new Response('<html>') },
    { n8n: () => jsonResponse({ reply: '' }) }
  ];
  for (const options of failures) {
    const { status, body, logs } = await post(VALID, options);
    assert.equal(status, 502);
    assert.deepEqual(body, { error: 'unavailable' });
    assert.doesNotMatch(logs.join(), /secret|n8n\.test/);
  }
});

test('שורת לוג אחת, בלי תוכן השאלה, המיקום או מזהה השיחה', async () => {
  const { logs } = await post(VALID);
  assert.equal(logs.length, 1);
  assert.equal(JSON.parse(logs[0]).result, 'ok');
  assert.doesNotMatch(logs[0], /קרם|חיפה|3f2b8c1e/);
});

test('GET → 405', () => assert.equal(GET().status, 405));
