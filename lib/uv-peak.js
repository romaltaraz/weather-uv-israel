// שיא ה-UV של היום וחלונות הזמן עם קרינה גבוהה, מתוך התחזית השעתית (זמן מקומי)

export const NO_HOURLY_TEXT = 'אין נתוני תחזית לפי שעות';

// השעות של תאריך מסוים בלבד (date בפורמט YYYY-MM-DD)
export function hoursOfDate(hourly, date) {
  return (hourly || []).filter((row) => row.time && row.time.slice(0, 10) === date);
}

// "2026-12-01T13:00" → "13:00"
export function hourText(time) {
  return time.slice(11, 16);
}

// מוצא רצפים רציפים של שעות שבהן UV >= threshold
// מחזיר [{ from: "10:00", to: "13:00" }] - "to" היא השעה האחרונה ברצף
export function findWindows(todayHours, threshold) {
  const windows = [];
  let current = null;
  for (const row of todayHours) {
    const isAbove = typeof row.uv_index === 'number' && row.uv_index >= threshold;
    if (isAbove && !current) current = { from: hourText(row.time), to: hourText(row.time) };
    else if (isAbove) current.to = hourText(row.time);
    else if (current) {
      windows.push(current);
      current = null;
    }
  }
  if (current) windows.push(current);
  return windows;
}

// מחזיר: { has_data, max_today, max_hour, high_windows (UV≥6), moderate_windows (UV≥3), note }
export function computeUvPeak(hourly, todayDate) {
  const allToday = hoursOfDate(hourly, todayDate);
  const today = allToday.filter((row) => typeof row.uv_index === 'number');
  if (today.length === 0) {
    return {
      has_data: false, max_today: null, max_hour: null,
      high_windows: [], moderate_windows: [], note: NO_HOURLY_TEXT
    };
  }

  let peak = today[0];
  for (const row of today) {
    if (row.uv_index > peak.uv_index) peak = row; // השעה הראשונה שבה מגיעים לשיא
  }

  return {
    has_data: true,
    max_today: peak.uv_index,
    max_hour: hourText(peak.time),
    high_windows: findWindows(allToday, 6), // שעה חסרה שוברת את הרצף
    moderate_windows: findWindows(allToday, 3),
    note: null
  };
}
