// אזהרות עומס חום, לפי קטגוריות ה-Heat Index של שירות מזג האוויר האמריקאי (NWS).
// מופעל על טמפרטורת "מרגיש כמו", ורק כשטמפרטורת האוויר היא 27 מעלות ומעלה.
// כל רמה מתחילה בערך שלה (כולל) ונגמרת לפני הרמה הבאה.

export const HEAT_MIN_AIR_TEMP = 27;
export const HEAT_SOURCE = 'NWS Heat Index (National Weather Service, ארה"ב)';

const SAFETY = 'מומלץ לשתות מים לעיתים קרובות, לשהות בצל ולהימנע ממאמץ גופני בשעות הצהריים.';

export const HEAT_LEVELS = [
  {
    key: 'caution', label: 'זהירות', min: 27, color: 'var(--heat-caution)', hex: '#e8b923',
    text: `החום עלול לגרום לעייפות בשהייה ממושכת בחוץ או בפעילות גופנית. ${SAFETY}`
  },
  {
    key: 'extreme_caution', label: 'זהירות מוגברת', min: 32, color: 'var(--heat-extreme-caution)', hex: '#f2873a',
    text: `קיים סיכון להתכווצויות שרירים ולתשישות חום בשהייה ממושכת או במאמץ. ${SAFETY}`
  },
  {
    key: 'danger', label: 'סכנה', min: 39, color: 'var(--heat-danger)', hex: '#e04848',
    text: `סביר שיופיעו התכווצויות ותשישות חום, ויש סיכון למכת חום בשהייה ממושכת או במאמץ. ${SAFETY}`
  },
  {
    key: 'extreme_danger', label: 'סכנה חמורה', min: 52, color: 'var(--heat-extreme-danger)', hex: '#b0102b',
    text: `סיכון גבוה מאוד למכת חום. מומלץ להישאר במקום מוצל או ממוזג ככל האפשר. ${SAFETY}`
  }
];

const NO_WARNING = { level_key: null, label: 'אין אזהרת עומס חום', text: '', color: null, hex: null };

// מחזיר { level_key, label, text, color, hex }. level_key = null כשאין אזהרה
export function computeHeat(airTempC, feelsLikeC) {
  if (typeof airTempC !== 'number' || typeof feelsLikeC !== 'number') return { ...NO_WARNING };
  if (airTempC < HEAT_MIN_AIR_TEMP) return { ...NO_WARNING };

  let found = null;
  for (const level of HEAT_LEVELS) {
    if (feelsLikeC >= level.min) found = level; // הרמה הגבוהה ביותר שהגענו אליה
  }
  if (!found) return { ...NO_WARNING };
  return { level_key: found.key, label: found.label, text: found.text, color: found.color, hex: found.hex };
}
