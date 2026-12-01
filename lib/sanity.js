// בדיקת סבירות לנתוני מזג אוויר (אחרי ההמרה למבנה הפנימי)
// ערך חסר (null) מותר - הוא יוצג כ"אין נתון". ערך קיים מחוץ לטווח = נתונים פסולים.

export const RANGES = {
  temperature_c: [-60, 60],
  feels_like_c: [-80, 75],
  humidity_pct: [0, 100],
  wind_kmh: [0, 300],
  uv_index: [0, 20]
};

// זמן מקומי תקין בפורמט YYYY-MM-DDTHH:MM
const LOCAL_TIME = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d$/;

export function isValidLocalTime(text) {
  return typeof text === 'string' && LOCAL_TIME.test(text);
}

// בודק שורה אחת (מצב נוכחי או שעה אחת) ומוסיף בעיות לרשימה
function checkValues(row, label, problems) {
  for (const [field, [min, max]] of Object.entries(RANGES)) {
    const value = row[field];
    if (value === null || value === undefined) continue;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
      problems.push(`${label}.${field}=${value} מחוץ לטווח ${min}..${max}`);
    }
  }
}

// מחזיר { ok, problems[] }
export function checkWeather(weather) {
  const problems = [];
  if (!weather || !weather.current) {
    return { ok: false, problems: ['אין נתוני מצב נוכחי'] };
  }
  const c = weather.current;
  if (!isValidLocalTime(c.time)) problems.push(`current.time לא תקין: ${c.time}`);
  if (c.temperature_c === null || c.temperature_c === undefined) {
    problems.push('חסרה טמפרטורה נוכחית');
  }
  checkValues(c, 'current', problems);

  (weather.hourly || []).forEach((row, i) => {
    if (!isValidLocalTime(row.time)) problems.push(`hourly[${i}].time לא תקין`);
    checkValues(row, `hourly[${i}]`, problems);
  });

  (weather.daily || []).forEach((day, i) => {
    for (const field of ['max_c', 'min_c']) {
      const v = day[field];
      if (v !== null && (typeof v !== 'number' || v < -60 || v > 60)) {
        problems.push(`daily[${i}].${field}=${v} מחוץ לטווח`);
      }
    }
    const uv = day.uv_max;
    if (uv !== null && (typeof uv !== 'number' || uv < 0 || uv > 20)) {
      problems.push(`daily[${i}].uv_max=${uv} מחוץ לטווח`);
    }
  });

  return { ok: problems.length === 0, problems };
}
