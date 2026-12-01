// גרף עמודות של UV לפי שעה (היום): כל עמודה בצבע הרמה שלה, השעה הנוכחית מסומנת
import { esc, uvColor, UV_LABELS } from '../format.js';

const BAR = 24;     // רוחב משבצת לשעה
const H = 150;      // גובה אזור העמודות
const TOP = 22;     // מקום לתוויות מעל העמודות

export function renderUvChart(timeline) {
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
    const hourLabel = i % 3 === 0
      ? `<text x="${x + (BAR - 6) / 2}" y="${TOP + H + 16}" text-anchor="middle" class="chart-hour">${esc(h.hour.slice(0, 2))}</text>`
      : '';
    if (typeof h.uv !== 'number') return hourLabel;
    const height = Math.max(scale(h.uv), 2);
    const y = TOP + H - height;
    const title = `${h.hour}: UV ${h.uv.toFixed(1)} (${UV_LABELS[h.uv_level_key] || ''})`;
    const current = h.is_current
      ? `<rect x="${x - 2}" y="${TOP - 4}" width="${BAR - 2}" height="${H + 6}" rx="6" class="chart-now"/>
         <text x="${x + (BAR - 6) / 2}" y="${TOP - 8}" text-anchor="middle" class="chart-now-label">עכשיו</text>`
      : '';
    return `${current}<rect x="${x}" y="${y.toFixed(1)}" width="${BAR - 6}" height="${height.toFixed(1)}" rx="4"
      style="fill:${uvColor(h.uv_level_key)}"><title>${esc(title)}</title></rect>${hourLabel}`;
  }).join('');

  // קו עזר ב-UV=6 (סף "קרינה גבוהה")
  const y6 = TOP + H - scale(6);
  const guide = `<line x1="0" x2="${width}" y1="${y6}" y2="${y6}" class="chart-guide"/>
    <text x="${width - 2}" y="${y6 - 4}" text-anchor="end" class="chart-guide-label">6</text>`;

  return `<div class="uv-chart">
    <svg viewBox="0 0 ${width} ${TOP + H + 22}" direction="ltr" role="img"
      aria-label="גרף מדד UV לפי שעה להיום">${guide}${bars}</svg>
  </div>`;
}
