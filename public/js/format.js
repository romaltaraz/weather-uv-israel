// עזרים קטנים לתצוגה: "אין נתון", עיגול, הגנה מפני הזרקת HTML, צבעי רמות

export const MISSING = 'אין נתון';

// מונע הכנסת HTML מתוך טקסט (שמות מקומות, טקסט AI)
export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// מספר עם יחידה, או "אין נתון"
export function num(value, unit = '', digits = 0) {
  if (typeof value !== 'number') return `<span class="missing">${MISSING}</span>`;
  return `${value.toFixed(digits)}${unit}`;
}

export const deg = (v) => num(v, '°');

// ערך UV לתצוגה: ספרה אחת אחרי הנקודה
export const uvText = (v) => num(v, '', 1);

// צבע רמת UV לפי המפתח (משתני CSS מ-base.css)
const UV_VARS = {
  low: 'var(--uv-low)', moderate: 'var(--uv-moderate)', high: 'var(--uv-high)',
  very_high: 'var(--uv-very-high)', extreme: 'var(--uv-extreme)'
};
export const uvColor = (key) => UV_VARS[key] || 'var(--text-soft)';

// התוויות - זהות לאלה שבשרת (lib/uv.js), לשימוש בסולם ובתחזית
export const UV_LABELS = {
  low: 'נמוך', moderate: 'בינוני', high: 'גבוה', very_high: 'גבוה מאוד', extreme: 'קיצוני'
};

// טקסט רמה בצבע הרמה (צבע + מילים, אף פעם לא רק צבע)
export function levelSpan(label, color, extraClass = '') {
  return `<span class="level-text ${extraClass}" style="color:${color}">${esc(label)}</span>`;
}

// טווח שעות "10:00–14:00". עטוף ב-dir="ltr" כדי שהכיוון מימין לשמאל לא יהפוך את הסדר
export function timeRange(from, to) {
  return `<span dir="ltr">${esc(from === to ? from : `${from}–${to}`)}</span>`;
}

// רשימת חלונות זמן כ-HTML: "10:00–14:00, 16:00–17:00"
export function windowsText(list) {
  if (!list || list.length === 0) return 'אין';
  return list.map((w) => timeRange(w.from, w.to)).join(', ');
}
