// בדיקות לכל כללי הבדיקה של תשובות ה-AI
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAiJson, validateField, validateAll } from '../lib/ai/validate.js';
import { fallbackFor } from '../lib/ai/fallback.js';
import { fillTemplate, USER_TEMPLATE } from '../lib/ai/prompt-template.js';

const GOOD = {
  daily_summary: 'יום שמשי ונעים, עם קרינת שמש חזקה בשעות הצהריים.',
  uv_explanation: 'רמת הקרינה גבוהה, ולכן העור עלול להיפגע מהר. כדאי להשתמש בקרם הגנה ולחפש צל.',
  daily_recommendation: 'מומלץ ללבוש בגדים קלים ולחבוש כובע. הקפידו על קרם הגנה ומשקפי שמש, ומרחו אותו מחדש כל שעתיים.'
};
const dayHigh = { uvLevelKey: 'high', isDay: true, isPrecipitation: false, rainProb: 10 };
const reasonsOf = (field, text, ctx = dayHigh) => validateField(field, text, ctx).reasons.join(' | ');

test('JSON תקין, כולל עטיפת ```json', () => {
  assert.equal(parseAiJson(JSON.stringify(GOOD)).ok, true);
  assert.equal(parseAiJson('```json\n' + JSON.stringify(GOOD) + '\n```').ok, true);
});

test('JSON שבור או שדה חסר', () => {
  assert.equal(parseAiJson('לא JSON').ok, false);
  assert.equal(parseAiJson('[1,2]').ok, false);
  assert.equal(parseAiJson(JSON.stringify({ daily_summary: 'א', uv_explanation: 'ב' })).ok, false);
  assert.equal(parseAiJson(JSON.stringify({ ...GOOD, uv_explanation: 5 })).ok, false);
  assert.equal(parseAiJson(null).ok, false);
});

test('תשובה טובה עוברת את כל הבדיקות', () => {
  const result = validateAll(GOOD, dayHigh);
  for (const field of Object.keys(result)) assert.equal(result[field].ok, true, field);
});

test('ספרות אסורות', () => {
  assert.match(reasonsOf('daily_summary', 'היום יהיה חם מאוד, בערך שלושים ו-2 מעלות בצהריים.'), /ספרות/);
});

test('טקסט שאינו בעברית', () => {
  assert.match(reasonsOf('daily_summary', 'Sunny and warm day with strong sun at noon today.'), /עברית/);
  assert.match(reasonsOf('daily_summary', 'יום שמשי ונעים, great weather for the beach today.'), /עברית/);
});

test('אותיות משפה אחרת בתוך הטקסט נפסלות', () => {
  // הבאג שנמצא: "بلבוש" - אותיות ערביות בתוך מילה עברית
  const bug = 'מומלץ להצטייד במטרייה עקב הגשם היורד ולבחור بلבוש מתאים לעונה הגשומה.';
  const rainy = { uvLevelKey: 'low', isDay: true, isPrecipitation: true, rainProb: 90 };
  assert.match(reasonsOf('daily_recommendation', bug, rainy), /אינן בעברית/);
  assert.equal(validateField('daily_recommendation', bug.replace('بل', 'ל'), rainy).ok, true);
  // רוסית וסינית
  assert.match(reasonsOf('daily_summary', 'יום שמשי ונעים עם קרינה חזקה, привет בצהריים.'), /אינן בעברית/);
  assert.match(reasonsOf('daily_summary', 'יום שמשי ונעים עם קרינה חזקה 晴 בצהריים.'), /אינן בעברית/);
  // ניקוד, סימני פיסוק ו-UV באנגלית מותרים
  assert.doesNotMatch(reasonsOf('daily_summary', 'יוֹם שמשי ונעים – עם UV חזק בצהריים!'), /אינן בעברית/);
});

test('ניסוחים טבעיים של גשם ושל "בלי מטרייה" עוברים', () => {
  const rainy = { uvLevelKey: 'low', isDay: true, isPrecipitation: true, rainProb: 90 };
  const dry = { uvLevelKey: 'low', isDay: true, isPrecipitation: false, rainProb: 5 };
  assert.equal(validateField('daily_recommendation', 'צפויים גשמים לאורך היום, לכן כדאי ללבוש מעיל ולהצטייד בנעליים סגורות.', rainy).ok, true);
  assert.equal(validateField('daily_recommendation', 'מומלץ ביגוד קל ונוח. היום לא תצטרכו מטרייה, ואמצעי זהירות רגילים מספיקים.', dry).ok, true);
});

test('אורך', () => {
  assert.match(reasonsOf('daily_summary', 'יום יפה'), /אורך/);
  assert.match(reasonsOf('daily_recommendation', 'כדאי לצאת עם קרם הגנה. '.repeat(20)), /אורך/);
});

test('UV גבוה ביום: חובה להזכיר הגנה מהשמש', () => {
  const text = 'הקרינה היום חזקה יחסית לעונה, וזה הזמן ליהנות בחוץ בזהירות.';
  assert.match(reasonsOf('uv_explanation', text), /הגנה מהשמש/);
  assert.match(reasonsOf('daily_recommendation', text), /הגנה מהשמש/);
  // בלילה אין דרישה כזו
  assert.equal(validateField('uv_explanation', text, { ...dayHigh, isDay: false }).ok, true);
});

test('UV נמוך: בלי מילות אזהרה מפחידות', () => {
  const ctx = { uvLevelKey: 'low', isDay: true, isPrecipitation: false, rainProb: 0 };
  assert.match(reasonsOf('uv_explanation', 'רמת הקרינה נמוכה אבל עדיין יש סכנה ממשית לעור.', ctx), /אזהרה/);
  assert.equal(validateField('uv_explanation', 'רמת הקרינה נמוכה, ואמצעי זהירות רגילים מספיקים.', ctx).ok, true);
});

test('מטרייה כשלא צפוי גשם / גשם שלא הוזכר', () => {
  // שלילה ("אין צורך במטרייה") אינה המלצה על מטרייה
  assert.doesNotMatch(reasonsOf('daily_recommendation', 'התלבשו בבגדים קלים, ואין צורך במטרייה היום. הקפידו על קרם הגנה כל שעתיים וכובע.'), /מטרייה/);
  assert.match(reasonsOf('daily_recommendation', 'כדאי לקחת מטרייה ליתר ביטחון, וגם קרם הגנה וכובע.'), /מטרייה/);
  const raining = { ...dayHigh, isPrecipitation: true, rainProb: 90 };
  assert.match(reasonsOf('daily_recommendation', 'מומלץ ללבוש שכבות ולמרוח קרם הגנה לפני היציאה מהבית.', raining), /גשם/);
  assert.equal(validateField('daily_recommendation', 'קחו מטרייה ומעיל, ואל תשכחו לחדש קרם הגנה כל שעתיים בהפוגות.', raining).ok, true);
});

test('קרם הגנה: "כל שעתיים" מעל רמה נמוכה, בלי "מדי פעם"', () => {
  // הבאג שרום מצאה: "למרוח קרם הגנה מדי פעם"
  const vague = 'מומלץ ביגוד קל וכובע. כדאי למרוח קרם הגנה מדי פעם ולשתות מים.';
  assert.match(reasonsOf('daily_recommendation', vague), /עמום/);
  assert.match(reasonsOf('daily_recommendation', vague), /כל שעתיים/);
  assert.match(reasonsOf('uv_explanation', 'הקרינה גבוהה, ולכן כדאי לחדש קרם הגנה לפעמים במהלך היום.'), /עמום/);
  // ניסוח נכון עובר ברמה בינונית ומעלה
  const good = 'מומלץ ביגוד קל וכובע. מרחו קרם הגנה ומרחו אותו מחדש כל שעתיים.';
  for (const uvLevelKey of ['moderate', 'high', 'very_high', 'extreme']) {
    assert.equal(validateField('daily_recommendation', good, { ...dayHigh, uvLevelKey }).ok, true, uvLevelKey);
  }
  // UV נמוך: אין צורך במריחה חוזרת, לכן "כל שעתיים" נפסל
  const low = { uvLevelKey: 'low', isDay: true, isPrecipitation: false, rainProb: 0 };
  assert.match(reasonsOf('daily_recommendation', good, low), /נמוך/);
  assert.equal(validateField('daily_recommendation', 'מומלץ ביגוד נוח. הקרינה נמוכה ואמצעי זהירות רגילים מספיקים.', low).ok, true);
  // "מדי פעם" בלי קשר לקרם (למשל גשם) מותר
  assert.equal(validateField('daily_summary', 'יום מעונן עם טפטוף מדי פעם, וקרינה נמוכה.', low).ok, true);
});

test('"בטוח לחלוטין" אסור ב-UV בינוני ומעלה ביום', () => {
  const ctx = { uvLevelKey: 'moderate', isDay: true, isPrecipitation: false, rainProb: 0 };
  assert.match(reasonsOf('daily_summary', 'השמש היום בטוח לחלוטין לשהייה ממושכת בחוץ.', ctx), /מסוכנת/);
  assert.match(reasonsOf('daily_recommendation', 'אין צורך בקרם היום, אפשר לצאת בחופשיות לכל היום.', ctx), /מסוכנת/);
});

test('הטקסטים הקבועים עוברים את אותן בדיקות בכל מצב', () => {
  const levels = [null, 'low', 'moderate', 'high', 'very_high', 'extreme'];
  for (const uv_level_key of levels) {
    for (const is_day of [true, false]) {
      for (const [is_precipitation, rain_prob] of [[false, 0], [false, 60], [true, 90]]) {
        for (const temperature_c of [5, 20, 35, null]) {
          const input = {
            location_name: 'חיפה', condition: is_precipitation ? 'גשם' : 'בהיר', uv_level_key,
            uv_label: uv_level_key ? 'כלשהו' : null, heat_label: temperature_c === 35 ? 'זהירות' : null,
            is_day, is_precipitation, rain_prob, temperature_c
          };
          const ctx = { uvLevelKey: uv_level_key, isDay: is_day, isPrecipitation: is_precipitation, rainProb: rain_prob };
          for (const field of ['daily_summary', 'uv_explanation', 'daily_recommendation']) {
            const r = validateField(field, fallbackFor(field, input), ctx);
            assert.equal(r.ok, true, `${field} ${JSON.stringify(input)}: ${r.reasons}`);
          }
        }
      }
    }
  }
});

test('fillTemplate זורק כשחסר פרמטר', () => {
  assert.equal(fillTemplate('שלום {{name}}', { name: 'רום' }), 'שלום רום');
  assert.throws(() => fillTemplate('שלום {{name}}', {}), /name/);
  assert.throws(() => fillTemplate(USER_TEMPLATE, { location: 'חיפה' }), /חסר פרמטר/);
});
