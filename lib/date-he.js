// יום בשבוע, תאריך ושעה בעברית - מתוך מחרוזת זמן מקומי (למשל "2026-12-01T12:16")
// לא משתמשים באזור הזמן של השרת: מחשבים את היום בשבוע רק מהתאריך עצמו (חישוב לוח שנה).

export const WEEKDAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

// "2026-12-01" → "יום שלישי"
export function weekdayName(dateText) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateText || '');
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  // Date.UTC רק כדי לחשב יום בשבוע של תאריך בלוח השנה - בלי קשר לשעון של השרת
  const dayIndex = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `יום ${WEEKDAYS[dayIndex]}`;
}

// "2026-12-01" → "01.12.2026"
export function formatDate(dateText) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateText || '');
  if (!match) return null;
  return `${match[3]}.${match[2]}.${match[1]}`;
}

// "2026-12-01T12:16" → "12:16"
export function formatTime(localIso) {
  const match = /T(\d{2}):(\d{2})/.exec(localIso || '');
  return match ? `${match[1]}:${match[2]}` : null;
}

// כל השלושה יחד: { weekday, date, time }
export function describeLocalTime(localIso) {
  return {
    weekday: weekdayName(localIso),
    date: formatDate(localIso),
    time: formatTime(localIso)
  };
}
