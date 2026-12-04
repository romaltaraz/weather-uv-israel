// רמות מדד UV לפי ארגון הבריאות העולמי (WHO), וכללי הגנה קבועים לכל רמה.
// הכללים כתובים כאן בקוד, וה-AI רק מקבל אותם ולא קובע אותם.
// הסיווג נעשה על הערך המעוגל (2.4 → 2 נמוך, 2.5 → 3 בינוני).

// משפט על מריחה חוזרת: רק מרמה בינונית (3) ומעלה, כמו בהנחיות WHO
export const REAPPLY_RULE = 'יש למרוח קרם הגנה מחדש בערך כל שעתיים, ומוקדם יותר אחרי שחייה, הזעה או ניגוב במגבת.';

// סדר הרמות חשוב: משתמשים בו כדי להשוות "רמה X ומעלה"
// ברמה נמוכה (כולל בלילה, כשה-UV הוא 0) מופיע במקומו המשפט הזה
export const LOW_UV_NOTE = 'ברמה הזו אין צורך במריחה חוזרת של קרם הגנה.';

export const UV_LEVELS = [
  {
    key: 'low', label: 'נמוך', min: 0, max: 2,
    color: 'var(--uv-low)', hex: '#3dbfa0',
    rules: ['סיכון נמוך. אמצעי זהירות רגילים מספיקים.']
  },
  {
    key: 'moderate', label: 'בינוני', min: 3, max: 5,
    color: 'var(--uv-moderate)', hex: '#e8b923',
    rules: [
      'מומלץ להגן על עצמך מהשמש.',
      'קרם הגנה SPF 30 ומעלה, כובע ומשקפי שמש.',
      'כדאי לחפש צל בשעות הצהריים.'
    ]
  },
  {
    key: 'high', label: 'גבוה', min: 6, max: 7,
    color: 'var(--uv-high)', hex: '#f2873a',
    rules: [
      'נדרשת הגנה נוספת.',
      'קרם הגנה SPF 30 ומעלה, כובע, משקפי שמש וצל בצהריים.',
      'ללבוש בגדים מגינים (שרוולים ארוכים, בד צפוף).',
      'לצמצם שהייה בשמש בשעות הצהריים.'
    ]
  },
  {
    key: 'very_high', label: 'גבוה מאוד', min: 8, max: 10,
    color: 'var(--uv-very-high)', hex: '#e04848',
    rules: [
      'לצמצם ככל האפשר חשיפה ישירה לשמש, במיוחד סביב הצהריים.',
      'הגנה מלאה: קרם הגנה SPF 30 ומעלה, כובע רחב שוליים, משקפי שמש ובגדים מגינים.',
      'לשהות בצל ככל האפשר.'
    ]
  },
  {
    key: 'extreme', label: 'קיצוני', min: 11, max: Infinity,
    color: 'var(--uv-extreme)', hex: '#b0102b',
    rules: [
      'להימנע ככל האפשר מחשיפה ישירה לשמש.',
      'לחפש צל.',
      'הגנה מלאה: קרם הגנה SPF 30 ומעלה, כובע רחב שוליים, משקפי שמש ובגדים מגינים.'
    ]
  }
];

// בודק שהערך הוא מספר תקין בטווח. אחרת זורק שגיאה
function assertValidUv(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 20) {
    throw new RangeError(`ערך UV לא תקין: ${value}`);
  }
}

// מחזיר את הרמה (אובייקט מתוך UV_LEVELS) לפי ערך UV
export function getUvLevel(value) {
  assertValidUv(value);
  const rounded = Math.round(value);
  return UV_LEVELS.find((level) => rounded >= level.min && rounded <= level.max);
}

// כללי ההגנה המלאים לרמה: הכללים של הרמה + משפט המריחה מחדש (או משפט לרמה נמוכה)
export function getProtectionRules(levelKey) {
  const level = UV_LEVELS.find((l) => l.key === levelKey);
  if (!level) throw new RangeError(`רמת UV לא מוכרת: ${levelKey}`);
  return [...level.rules, levelKey === 'low' ? LOW_UV_NOTE : REAPPLY_RULE];
}

// מיקום הרמה בסולם (0 = נמוך ... 4 = קיצוני). שימושי להשוואה "גבוה ומעלה"
export function levelRank(levelKey) {
  return UV_LEVELS.findIndex((l) => l.key === levelKey);
}
