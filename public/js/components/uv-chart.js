// גרף עמודות של UV לפי שעה (היום): כל עמודה בצבע הרמה שלה.
// אפשר ללחוץ על כל עמודה (או לבחור אותה במקלדת) כדי לראות את הקרינה באותה שעה.
import { esc, uvColor, UV_LABELS } from '../format.js';

const BAR = 24;     // רוחב משבצת לשעה
const H = 150;      // גובה אזור העמודות
const TOP = 22;     // מקום לתוויות מעל העמודות

// המיקום של השעה הנוכחית ברשימה (או -1 אם אין)
export function currentHourIndex(timeline) {
  return (timeline || []).findIndex((h) => h.is_current && typeof h.uv === 'number');
}

// selected = מספר השעה שנבחרה ברשימה. ברירת המחדל: השעה הנוכחית
export function renderUvChart(timeline, selected = currentHourIndex(timeline)) {
  const hours = (timeline || []).filter((h) => typeof h.uv === 'number');
  if (hours.length === 0) {
    return '<p class="missing">אין נתוני תחזית לפי שעות</p>';
  }
  const width = timeline.length * BAR;
  const maxValue = Math.max(11, ...hours.map((h) => h.uv));
  const scale = (v) => (v / maxValue) * H;

  // RTL: השעה הראשונה מימין
  const bars = timeline.map((h, i) => {
    const x = width - (i + 1) * BAR + 3;
    const middle = x + (BAR - 6) / 2;
    const hourLabel = i % 3 === 0
      ? `<text x="${middle}" y="${TOP + H + 16}" text-anchor="middle" class="chart-hour">${esc(h.hour.slice(0, 2))}</text>`
      : '';
    if (typeof h.uv !== 'number') return hourLabel;
    const height = Math.max(scale(h.uv), 2);
    const y = TOP + H - height;
    const level = UV_LABELS[h.uv_level_key] || '';

    // העמודה שנבחרה: מסגרת ותווית מעליה ("עכשיו" או השעה)
    let mark = '';
    if (i === selected) {
      mark = `<rect x="${x - 2}" y="${TOP - 4}" width="${BAR - 2}" height="${H + 6}" rx="6" class="chart-now"/>
        <text x="${middle}" y="${TOP - 8}" text-anchor="middle" class="chart-now-label">${h.is_current ? 'עכשיו' : esc(h.hour)}</text>`;
    } else if (h.is_current) {
      // השעה הנוכחית נשארת מסומנת בעדינות גם כשבוחרים שעה אחרת
      mark = `<text x="${middle}" y="${TOP - 8}" text-anchor="middle" class="chart-now-hint">עכשיו</text>`;
    }

    // משטח לחיצה שקוף לכל גובה העמודה, כדי שקל לפגוע בו גם בעמודה נמוכה
    const hit = `<rect x="${x - 3}" y="${TOP - 4}" width="${BAR}" height="${H + 6}" rx="6" class="chart-hit"
      data-i="${i}" tabindex="0" role="button" aria-pressed="${i === selected}"
      aria-label="${esc(`${h.hour}: UV ${h.uv.toFixed(1)}, ${level}`)}"><title>${esc(`${h.hour}: UV ${h.uv.toFixed(1)} (${level})`)}</title></rect>`;

    return `${mark}<rect x="${x}" y="${y.toFixed(1)}" width="${BAR - 6}" height="${height.toFixed(1)}" rx="4"
      style="fill:${uvColor(h.uv_level_key)}"/>${hourLabel}${hit}`;
  }).join('');

  // קו עזר ב-UV=6 (סף "קרינה גבוהה")
  const y6 = TOP + H - scale(6);
  const guide = `<line x1="0" x2="${width}" y1="${y6}" y2="${y6}" class="chart-guide"/>
    <text x="${width - 2}" y="${y6 - 4}" text-anchor="end" class="chart-guide-label">6</text>`;

  return `<div class="uv-chart">
    <svg viewBox="0 0 ${width} ${TOP + H + 22}" direction="ltr" role="group"
      aria-label="גרף מדד UV לפי שעה להיום. לחצו על שעה כדי לראות את הקרינה בה">${guide}${bars}</svg>
  </div>`;
}
