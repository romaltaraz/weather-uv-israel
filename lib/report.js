// בסיס לדו"ח יומי (לאוטומציית מייל עתידית - בלי שליחה כרגע).
// מקבל את תוצאת ה-pipeline ומחזיר { subject, text, html } בעברית. בלי לוגיקה כפולה.
import { UV_LEVELS } from './uv.js';

const MISSING = 'אין נתון';

// מונע הזרקת HTML מטקסט חיצוני (למשל שם מקום או טקסט AI)
function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const deg = (v) => (typeof v === 'number' ? `${Math.round(v)}°` : MISSING);
const windowsText = (list) => (list.length ? list.map((w) => `${w.from}–${w.to}`).join(', ') : 'אין');
const goldenText = (g) => (g ? `${g.from}–${g.to}` : MISSING);

export function buildDailyReport(data) {
  const { location, local, current, uv, sun, ai } = data;
  const level = UV_LEVELS.find((l) => l.key === uv.level_key);
  const uvColor = level ? level.hex : '#777777';
  const uvValue = typeof uv.index === 'number' ? uv.index.toFixed(1) : MISSING;
  const uvMax = typeof uv.max_today === 'number' ? `${uv.max_today.toFixed(1)} (בשעה ${uv.max_hour})` : MISSING;

  const subject = `מזג האוויר ב${location.name} – ${local.weekday} ${local.date}`;

  const lines = [
    subject,
    '',
    `מזג אוויר: ${current.condition}, ${deg(current.temperature_c)} (מרגיש כמו ${deg(current.feels_like_c)})`,
    `קרינת UV עכשיו: ${uvValue} – ${uv.level_label}`,
    `שיא UV היום: ${uvMax}`,
    `שעות קרינה גבוהה (UV 6 ומעלה): ${windowsText(uv.high_windows)}`,
    `שעת זהב (בקירוב): בוקר ${goldenText(sun.golden_morning)}, ערב ${goldenText(sun.golden_evening)}`,
    '',
    `סיכום: ${ai.daily_summary}`,
    `המלצה: ${ai.daily_recommendation}`,
    '',
    data.meta.attribution
  ];
  const text = lines.join('\n');

  const row = (label, value) =>
    `<tr><td style="padding:4px 8px;color:#555">${esc(label)}</td><td style="padding:4px 8px">${value}</td></tr>`;

  const html = `<div dir="rtl" lang="he" style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1d2b3a">
<h2 style="margin:0 0 4px">${esc(location.name)}</h2>
<p style="margin:0 0 16px;color:#555">${esc(local.weekday)} ${esc(local.date)}</p>
<table style="border-collapse:collapse;width:100%">
${row('מזג אוויר', `${esc(current.condition)}, ${esc(deg(current.temperature_c))}`)}
${row('קרינת UV עכשיו', `<strong style="color:${uvColor}">${esc(uvValue)} – ${esc(uv.level_label)}</strong>`)}
${row('שיא UV היום', esc(uvMax))}
${row('שעות קרינה גבוהה', esc(windowsText(uv.high_windows)))}
${row('שעת זהב (בקירוב)', `<span style="color:#b8860b">בוקר ${esc(goldenText(sun.golden_morning))}, ערב ${esc(goldenText(sun.golden_evening))}</span>`)}
</table>
<p style="margin:16px 0 8px">${esc(ai.daily_summary)}</p>
<p style="margin:0 0 16px">${esc(ai.daily_recommendation)}</p>
<p style="font-size:12px;color:#888">${esc(data.meta.attribution)}</p>
</div>`;

  return { subject, text, html };
}
