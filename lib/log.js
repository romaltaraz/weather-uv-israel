// לוג ריצה: שורת JSON אחת לכל ריצה. ב-Vercel השורות מופיעות ב-Logs של הפרויקט.
// חשוב: לעולם לא מעבירים לכאן מפתחות API.

export function logRun(type, data, logger = console.log) {
  try {
    logger(JSON.stringify({ type, timestamp: new Date().toISOString(), ...data }));
  } catch {
    // לוג שנכשל לא אמור להפיל את האתר
  }
}

// עיגול ל-2 ספרות (קואורדינטות בלוג ובמפתח ה-cache, בערך 1 ק"מ)
export function round2(value) {
  return typeof value === 'number' ? Math.round(value * 100) / 100 : null;
}

// קיצור טקסט ארוך ללוג
export function truncate(text, max = 1000) {
  if (typeof text !== 'string') return text;
  return text.length > max ? `${text.slice(0, max)}…` : text;
}
