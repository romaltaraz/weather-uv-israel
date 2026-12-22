// טקסטים קבועים (בלי AI) לכל שדה, נבנים מהנתונים ומהכללים.
// משמשים כשה-AI לא זמין, או כששדה מסוים נכשל בבדיקה.
// גם הטקסטים האלה עוברים את אותם כללי בדיקה (נבדק בטסטים).
import { isRainLikely } from '../rain.js';

const UV_EXPLANATIONS = {
  low: 'רמת ה-UV נמוכה. הסיכון מהשמש נמוך, ואמצעי זהירות רגילים מספיקים.',
  moderate: 'רמת ה-UV בינונית. מומלץ להגן על העור והעיניים, במיוחד בשעות הצהריים.',
  high: 'רמת ה-UV גבוהה. נדרשת הגנה נוספת מהשמש: קרם הגנה, כובע, משקפי שמש וצל.',
  very_high: 'רמת ה-UV גבוהה מאוד. כדאי לצמצם חשיפה ישירה לשמש ולהקפיד על הגנה מלאה.',
  extreme: 'רמת ה-UV קיצונית. מומלץ להימנע ככל האפשר מחשיפה ישירה לשמש ולחפש צל.'
};

// input = נתוני הקלט של שלב ה-AI (ראו buildAiInput ב-pipeline.js)
export function fallbackSummary(input) {
  const when = input.is_day === false ? 'בשעות הלילה' : 'היום';
  const condition = input.condition && input.condition !== 'אין נתון'
    ? `מזג האוויר ב${input.location_name} ${when}: ${input.condition}.`
    : `אין כרגע תיאור של מזג האוויר ב${input.location_name}.`;
  const uv = input.uv_label ? ` רמת קרינת ה-UV כרגע: ${input.uv_label}.` : '';
  const heat = input.heat_label ? ` אזהרת עומס חום: ${input.heat_label}.` : '';
  return `${condition}${uv}${heat}`;
}

export function fallbackUvExplanation(input) {
  if (!input.uv_level_key) return 'אין כרגע נתון על קרינת ה-UV במיקום הזה.';
  if (input.is_day === false) {
    return 'עכשיו לילה, ולכן קרינת ה-UV מהשמש זניחה ואין צורך בהגנה מהשמש בשעות האלה.';
  }
  return UV_EXPLANATIONS[input.uv_level_key];
}

export function fallbackRecommendation(input) {
  const parts = [];
  const t = input.temperature_c;
  if (typeof t !== 'number') parts.push('כדאי להתלבש בהתאם למזג האוויר.');
  else if (t < 15) parts.push('כדאי להתלבש חם ולהוסיף שכבה עליונה.');
  else if (t < 25) parts.push('מומלץ ביגוד נוח עם שכבה נוספת לשעות הקרירות.');
  else parts.push('מומלץ ביגוד קל ונושם.');

  if (input.is_precipitation || isRainLikely(input.rain_prob)) {
    parts.push('כדאי לקחת מטרייה, כי יורד או צפוי גשם.');
  }

  const moderateOrAbove = input.uv_level_key && input.uv_level_key !== 'low';
  if (input.is_day !== false && moderateOrAbove) {
    parts.push('בחוץ הקפידו על קרם הגנה, כובע ומשקפי שמש, ומרחו שוב בערך כל שעתיים.');
  }

  if (input.heat_label) parts.push('חשוב לשתות מים ולהימנע ממאמץ בשעות הצהריים.');
  return parts.join(' ');
}

// מחזיר את הטקסט הקבוע לשדה לפי שמו
export function fallbackFor(field, input) {
  if (field === 'daily_summary') return fallbackSummary(input);
  if (field === 'uv_explanation') return fallbackUvExplanation(input);
  return fallbackRecommendation(input);
}
