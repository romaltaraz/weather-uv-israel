// בדיקות ל-/api/chat: הבנה, החלטות, עובדות, בדיקת הניסוח, וההקשר בין שאלות
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { GET, POST } from '../api/chat.js';
import { clearRateLimit } from '../lib/chat.js';
import { buildFacts, toRanges } from '../lib/chat/facts.js';
import { decide, cleanContext, understandByWords } from '../lib/chat/understand.js';
import { checkReply, tidyReply } from '../lib/chat/reply-check.js';
import { hasSea, mentionsSea, nearestBeach } from '../lib/chat/sea.js';
import { CITIES } from '../lib/cities.js';
import { normalizeOpenMeteo } from '../lib/open-meteo.js';
import { computeDay } from '../lib/day.js';
import { makeOpenMeteoResponse, mockFetch, jsonResponse } from './helpers.js';

const ENV = { AI_BASE_URL: 'https://ai.test/v1', AI_API_KEY: 'secret-key', AI_MODEL: 'm' };
const HAIFA = { name: 'חיפה', lat: 32.794, lon: 34.9896 };
const EILAT = { name: 'אילת', lat: 29.5577, lon: 34.9519 };

const understood = (value) => JSON.stringify({ intent: 'forecast', day_offset: 0, days: 1, is_followup: false, ...value });
const request = (value) => ({
  question: 'שאלה', intent: 'forecast', activity: null, activity_he: null, day_offset: 0, days: 1, time_from: null, time_to: null, ...value
});
const weatherOf = (options) => normalizeOpenMeteo(makeOpenMeteoResponse(options));

beforeEach(clearRateLimit);

// ai = תשובות המודל לפי הסדר. ערך null = הספק לא זמין
async function post(input, { ai = [], env = ENV, weather = () => jsonResponse(makeOpenMeteoResponse()), places = [] } = {}) {
  const saved = process.env;
  process.env = { ...env };
  const logs = [];
  const originalLog = console.log;
  console.log = (line) => logs.push(line);
  const prompts = [];
  const answers = [...ai];
  const mock = mockFetch((url, options) => {
    if (url.startsWith('https://ai.test')) {
      prompts.push(JSON.parse(options.body));
      const content = answers.shift() ?? null;
      return content === null ? jsonResponse({}, 503) : jsonResponse({ choices: [{ message: { content } }] });
    }
    if (url.includes('geocoding-api')) return jsonResponse({ results: places });
    return weather(url);
  });
  try {
    const response = await POST(new Request('http://localhost/api/chat', {
      method: 'POST', body: typeof input === 'string' ? input : JSON.stringify(input)
    }));
    return { status: response.status, body: await response.json(), prompts, logs, calls: mock.calls };
  } finally {
    mock.restore();
    console.log = originalLog;
    process.env = saved;
  }
}

test('שאלה חופשית: AI מבין, הקוד מחשב, AI מנסח', async () => {
  const { status, body, prompts, logs } = await post({ message: 'צריך קרם הגנה היום?', place: HAIFA },
    { ai: [understood({ intent: 'uv' }), 'כן, כדאי קרם הגנה ☀️\nה-UV המקסימלי בחיפה הוא 9.'] });
  assert.equal(status, 200);
  assert.match(body.reply, /^כן, כדאי קרם הגנה/);
  assert.equal(body.ask_city, false);
  assert.equal(body.context.place.name, 'חיפה');
  assert.equal(prompts.length, 2);
  assert.equal(prompts[0].temperature, 0);
  assert.equal(prompts[1].temperature, 0.2);
  assert.match(prompts[1].messages[1].content, /"sunscreen_needed":true/);
  const log = JSON.parse(logs[0]);
  assert.deepEqual([log.result, log.understood_by, log.phrased_by, log.intent], ['ok', 'primary', 'primary', 'uv']);
});

test('כפתור תפריט: בלי קריאת הבנה ל-AI', async () => {
  const { body, prompts } = await post({ message: 'מה התחזית להיום?', action: 'menu_forecast', place: HAIFA }, { ai: ['היום בחיפה עד 30 מעלות.'] });
  assert.equal(body.reply, 'היום בחיפה עד 30 מעלות.');
  assert.equal(prompts.length, 1);
});

test('ה-AI לא זמין או לא מוגדר: תשובה מוכנה מהקוד', async () => {
  for (const env of [ENV, {}]) {
    const { status, body, logs } = await post({ message: 'מה ה-UV מחר באילת?', place: HAIFA }, { env });
    assert.equal(status, 200);
    assert.match(body.reply, /^📍 אילת – מחר/);
    assert.match(body.reply, /UV מקסימלי: 9 \(גבוה מאוד\)/);
    assert.equal(JSON.parse(logs[0]).phrased_by, 'fallback');
  }
});

test('ניסוח עם מספר מומצא או כתב זר לא מוצג', async () => {
  for (const bad of ['ה-UV היום הוא 25.', 'מומלץ بلבוש קל', 'All good']) {
    const { body } = await post({ message: 'uv?', action: 'menu_uv', place: HAIFA }, { ai: [bad] });
    assert.match(body.reply, /^📍 חיפה – היום/);
  }
});

test('בלי עיר: שואל, ואז עונה על השאלה שחיכתה', async () => {
  const first = await post({ message: 'מתי הכי כדאי היום לצאת לפעילות בחוץ?', action: 'menu_activity' });
  assert.equal(first.body.ask_city, true);
  assert.match(first.body.reply, /באיזו עיר/);
  const second = await post({ message: 'ירושלים', context: first.body.context }, { ai: [understood({ intent: 'set_city', city: 'ירושלים' })] });
  assert.match(second.body.reply, /^📍 ירושלים[\s\S]*🏃 פעילות בחוץ/);
  assert.equal(second.body.context.place.name, 'ירושלים');
  assert.equal(second.body.context.pending, null);
});

test('הבחירה האחרונה קובעת: עיר מהשיחה נשארת עד שמחליפים עיר באתר', async () => {
  const a = await post({ message: 'העיר שלי היא אילת', place: HAIFA }, { ai: [understood({ intent: 'set_city', city: 'אילת' })] });
  assert.match(a.body.reply, /^📍 אילת/);
  const b = await post({ message: 'מה התחזית?', place: HAIFA, context: a.body.context }, { ai: [understood({})] });
  assert.match(b.body.reply, /^📍 אילת/);
  const c = await post({ message: 'מה התחזית?', place: { name: 'צפת', lat: 32.96, lon: 35.49 }, context: b.body.context }, { ai: [understood({})] });
  assert.match(c.body.reply, /^📍 צפת/);
});

test('שאלת המשך: עיר זמנית נשארת, והעיר של השיחה לא משתנה', async () => {
  const a = await post({ message: 'מה ה-UV באילת?', place: HAIFA }, { ai: [understood({ intent: 'uv', city: 'אילת' })] });
  assert.equal(a.body.context.place.name, 'חיפה');
  const b = await post({ message: 'ומחר?', place: HAIFA, context: a.body.context },
    { ai: [understood({ intent: 'uv', day_offset: 1, is_followup: true })] });
  assert.match(b.body.reply, /^📍 אילת – מחר/);
});

test('עיר מהאתר נלקחת עם הקואורדינטות של האתר, ומקום אחר מחיפוש', async () => {
  const site = await post({ message: 'תחזית בתל אביב', place: HAIFA }, { ai: [understood({ city: 'תל אביב' })] });
  assert.match(site.body.reply, /^📍 תל אביב-יפו/);
  assert.ok(!site.calls.some((url) => url.includes('geocoding')));
  const paris = await post({ message: 'תחזית בפריז', place: HAIFA },
    { ai: [understood({ city: 'פריז', city_en: 'Paris' })], places: [{ name: 'פריז', country: 'צרפת', country_code: 'FR', latitude: 48.85, longitude: 2.35 }] });
  assert.match(paris.body.reply, /^📍 פריז, צרפת/);
  const missing = await post({ message: 'תחזית באטלנטיס', place: HAIFA }, { ai: [understood({ city: 'אטלנטיס' })] });
  assert.match(missing.body.reply, /לא הצלחתי למצוא/);
});

test('אין נתוני מזג אוויר: אומרים את זה ולא קוראים ל-AI', async () => {
  const { status, body, prompts } = await post({ message: 'uv?', action: 'menu_uv', place: HAIFA }, { weather: () => jsonResponse({}, 500) });
  assert.equal(status, 200);
  assert.match(body.reply, /אין כרגע תחזית/);
  assert.equal(prompts.length, 0);
});

test('קלט לא תקין → 400, יותר מ-10 שאלות בדקה → 429, GET → 405', async () => {
  for (const input of ['not json', { message: ' ' }, { message: 'א'.repeat(301) }, { message: { a: 1 } }]) {
    const { status, body, calls } = await post(input);
    assert.deepEqual([status, body, calls.length], [400, { error: 'message' }, 0]);
  }
  clearRateLimit();
  for (let i = 0; i < 10; i++) assert.equal((await post({ message: 'שלום', place: HAIFA })).status, 200);
  assert.equal((await post({ message: 'שלום', place: HAIFA })).status, 429);
  assert.equal(GET().status, 405);
});

test('ביומן אין שאלה, מיקום או מפתח', async () => {
  const { logs } = await post({ message: 'סוד בחיפה', place: HAIFA }, { ai: [understood({}), 'תשובה בלי מספרים'] });
  assert.equal(logs.length, 1);
  assert.doesNotMatch(logs[0], /סוד|חיפה|32\.79|secret-key/);
});

test('הקשר שבור או זדוני מהדפדפן מנוקה', () => {
  assert.deepEqual(cleanContext('x').pending, null);
  const context = cleanContext({ intent: 'hack', activity: 'x', day_offset: 99, days: -4, city: { a: 1 }, pending: { question: 5 } });
  assert.deepEqual([context.intent, context.activity, context.day_offset, context.days, context.city, context.pending], [null, null, 6, 1, null, null]);
});

test('ימים: עבר, מעבר לטווח, שבוע וחיתוך', () => {
  const run = (question, ai) => decide({ question, ai: { intent: 'forecast', ...ai }, last: cleanContext(null), place: HAIFA }).request;
  assert.equal(run('מה היה אתמול?', { day_offset: -1 }).day_past, true);
  assert.deepEqual([run('עוד 10 ימים', { day_offset: 10 }).day_offset, run('עוד 10 ימים', { day_offset: 10 }).day_out_of_range], [6, true]);
  assert.equal(run('שבוע באילת', { day_offset: 0, days: 1 }).days, 7);
  const cut = run('שבוע ממחר', { day_offset: 1, days: 7 });
  assert.deepEqual([cut.days, cut.days_cut], [6, true]);
});

test('מילות מפתח: כוונה, עיר מהרשימה ויום', () => {
  assert.deepEqual(understandByWords('כדאי לרוץ מחר בבאר שבע?'), { intent: 'activity', activity: 'running', city: 'באר שבע', day_offset: 1 });
});

test('המספרים של הבוט זהים לסיכום היום של האתר', () => {
  const weather = weatherOf();
  const day = computeDay(weather, '2026-07-15');
  const { facts } = buildFacts({ weather, place: HAIFA, request: request({ intent: 'uv' }) });
  assert.equal(facts.uv.max, day.uv_max);
  assert.equal(facts.uv.max_category, day.uv_level_label);
  assert.equal(facts.day_summary.temp_max, day.temp_max_c);
  assert.equal(facts.uv.protection_hours, day.protection_windows.map(({ from, to }) => `${from}–${to}`).join(', '));
});

test('בערב: אין המלצה על קרם הגנה, גם אם השיא היה גבוה', () => {
  const raw = makeOpenMeteoResponse({ now: '19:15' });
  raw.current.uv_index = 0;
  const { facts } = buildFacts({ weather: normalizeOpenMeteo(raw), place: HAIFA, request: request({ intent: 'uv' }) });
  assert.equal(facts.uv.sunscreen_needed, false);
  assert.equal(facts.uv.protection_hours, null);
  assert.match(facts.notes.join(), /כבר עברו/);
});

test('חלק מהיום: UV לשעות שביקשו ולא לכל היום', () => {
  const { facts } = buildFacts({ weather: weatherOf(), place: HAIFA, request: request({ intent: 'uv', day_offset: 1, time_from: 15, time_to: 17 }) });
  assert.deepEqual([facts.requested_range.hours, facts.requested_range.uv_max, facts.uv.max], ['15:00–18:00', 4.5, 9]);
});

test('פעילות: חלון מומלץ, ים רק באור, ושעה שהתחילה לא נכללת', () => {
  const run = (activity) => buildFacts({
    weather: weatherOf({ temp: 22, feels: 22, uvPeak: 2 }), place: HAIFA, request: request({ intent: 'activity', activity })
  }).facts.activity;
  assert.ok(Number(run('running').best_window.slice(0, 2)) > 12);
  assert.equal(run('beach').after_dark, false);
  const week = buildFacts({ weather: weatherOf(), place: HAIFA, request: request({ intent: 'activity', activity: 'running', days: 7 }) });
  assert.equal(week.facts.multi_day.length, 7);
  assert.ok(week.facts.best_day);
  assert.match(week.fallback, /תחזית ל-7 ימים/);
});

test('בלי תחזית (מקור הגיבוי): אין נתונים, בלי המצאה', () => {
  const { facts } = buildFacts({ weather: { current: {}, hourly: [], daily: [] }, place: EILAT, request: request() });
  assert.equal(facts.data_ok, false);
});

test('בדיקת הניסוח: עיגול ושעות מותרים, מספר אחר לא', () => {
  const facts = { date: '2026-12-29', day_summary: { temp_max: 18.4 }, uv: { protection_hours: '10:30–13:30', sunscreen_needed: true } };
  assert.equal(checkReply('עד 18 מעלות, הגנה בין 10:30 ל-13:30, SPF 30, מתוך 7 ימים', facts).ok, true);
  assert.equal(checkReply('עד 21 מעלות', facts).reason, 'number_not_in_facts:21');
  assert.equal(checkReply('ה-UV המקסימלי הוא 18', { ...facts, uv: { max: 3.2 } }).reason, 'uv_not_in_facts:18');
  assert.equal(checkReply('על עוד 10 ימים אין תחזית', facts, 'ובעוד 10 ימים?').ok, true);
  assert.equal(checkReply('אין צורך בקרם הגנה', facts).reason, 'contradicts_uv');
  assert.equal(tidyReply('**רוח** 20 קמ״ש'), 'רוח 20 קמ"ש');
  assert.equal(toRanges([10, 11, 15]), '10:00–12:00, 15:00–16:00');
});

const BEER_SHEVA = { name: 'באר שבע', lat: 31.2518, lon: 34.7913 };

test('ים בבאר שבע: אומרים שאין ים ומציעים חוף קרוב, גם אם ה-AI טעה', async () => {
  for (const ai of [understood({ intent: 'activity', activity: 'beach' }), understood({ intent: 'activity', activity: 'walking' }),
    understood({ intent: 'out_of_scope', reply: 'כן, יש שם ים מקסים' }), null]) {
    const { body, prompts, logs } = await post({ message: 'שווה ללכת לים היום בבאר שבע?', place: BEER_SHEVA }, { ai: [ai] });
    assert.match(body.reply, /^בבאר שבע אין חוף ים[\s\S]*באשקלון/);
    assert.equal(prompts.length, 1);
    assert.equal(JSON.parse(logs[0]).result, 'no_sea');
  }
});

test('שאלת המשך אחרי "אין ים": עיר עם חוף מקבלת תשובה רגילה', async () => {
  const a = await post({ message: 'כדאי ללכת לים?', place: BEER_SHEVA }, { ai: [understood({ intent: 'activity', activity: 'beach' })] });
  const b = await post({ message: 'ובאשקלון?', place: BEER_SHEVA, context: a.body.context },
    { ai: [understood({ intent: 'activity', city: 'אשקלון', is_followup: true })] });
  assert.match(b.body.reply, /^📍 אשקלון[\s\S]*🏃 ים/);
});

test('איפה יש ים: ערים, יישובים קטנים, ים המלח וחו"ל', () => {
  const sea = (key) => hasSea(CITIES.find((city) => city.key === key));
  assert.deepEqual(['tel-aviv', 'eilat', 'tiberias', 'rishon-lezion', 'kiryat-yam'].map(sea), [true, true, true, true, true]);
  assert.deepEqual(['jerusalem', 'ramat-gan', 'safed', 'arad', 'maale-adumim'].map(sea), [false, false, false, false, false]);
  assert.equal(hasSea({ name: 'קיסריה', lat: 32.5, lon: 34.9 }), true);
  assert.equal(hasSea({ name: 'שדה בוקר', lat: 30.87, lon: 34.79 }), false);
  assert.equal(hasSea({ name: 'ים המלח', lat: 31.5, lon: 35.48 }), true);
  assert.equal(hasSea({ name: 'פריז, צרפת', lat: 48.85, lon: 2.35 }), null);
  assert.equal(nearestBeach(CITIES.find((city) => city.key === 'arad')), 'עין בוקק');
  assert.deepEqual(['לים?', 'בחוף', 'תחזית בבת ים', 'קריית ים', '7 ימים', 'מים'].map(mentionsSea), [true, true, false, false, false, false]);
});

test('התחזית לבת ים היא תחזית, ובריכה היא לא ים', () => {
  assert.equal(understandByWords('מה התחזית בבת ים?').intent, 'forecast');
  assert.equal(understandByWords('כמה מים לשתות היום?').activity, null);
  const run = (question) => decide({ question, ai: { intent: 'activity', activity: 'beach' }, last: cleanContext(null), place: BEER_SHEVA }).request;
  assert.equal(run('כדאי ללכת לבריכה?').activity, 'general');
});

test('סקי: אין נתוני שלג, ולכן אין המלצה', async () => {
  const { body } = await post({ message: 'כדאי לעשות סקי היום?', place: HAIFA }, { ai: [understood({ intent: 'activity', activity: 'outdoor_sport', activity_he: 'סקי' })] });
  assert.match(body.reply, /אין לי נתונים על שלג/);
});

test('ים ביום קריר: לא מומלץ', () => {
  const { facts } = buildFacts({ weather: weatherOf({ temp: 15.5, feels: 14, uvPeak: 3 }), place: HAIFA, request: request({ intent: 'activity', activity: 'beach' }) });
  assert.equal(facts.activity.all_hours_poor, true);
});

test('בדיקת הניסוח: אין להציע ים במקום בלי ים, ואין מספרים בשיחת חולין', async () => {
  assert.equal(checkReply('יום נעים, כדאי לרדת לים', { has_sea: false, notes: [] }).reason, 'no_sea_here');
  assert.equal(checkReply('יום נעים, כדאי לרדת לים', { has_sea: true, notes: [] }).ok, true);
  const { body } = await post({ message: 'מי אתה?', place: HAIFA }, { ai: [understood({ intent: 'smalltalk', reply: 'אני הבוט, ועכשיו יש 40 מעלות' })] });
  assert.match(body.reply, /^אני WeatherWise/);
});
