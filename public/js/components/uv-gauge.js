// מד UV: חצי עיגול צבוע ב-5 קטעי הרמות, ומחוג על הערך הנוכחי (0 עד 11+)
import { uvColor, esc } from '../format.js';

const MAX = 12; // קצה הסקאלה (11+ נמצא בקטע האחרון)
const SEGMENTS = [
  [0, 2.5, 'low'], [2.5, 5.5, 'moderate'], [5.5, 7.5, 'high'],
  [7.5, 10.5, 'very_high'], [10.5, MAX, 'extreme']
];
const TICKS = [[0, '0'], [3, '3'], [6, '6'], [8, '8'], [11, '11+']];

// נקודה על הקשת לפי ערך UV. 0 בצד שמאל, 12 בצד ימין
function point(value, radius) {
  const angle = Math.PI * (1 - Math.min(Math.max(value, 0), MAX) / MAX);
  return [100 + radius * Math.cos(angle), 100 - radius * Math.sin(angle)];
}

function arc(from, to, radius) {
  const [x1, y1] = point(from, radius);
  const [x2, y2] = point(to, radius);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${radius} ${radius} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

// value: ערך UV או null. size: 'big' (עמוד UV) או 'small' (כרטיס בעמוד הבית)
export function renderUvGauge({ value, levelKey, label }, size = 'big') {
  const hasValue = typeof value === 'number';
  const color = uvColor(levelKey);
  const segments = SEGMENTS.map(([from, to, key]) =>
    `<path d="${arc(from + 0.08, to - 0.08, 80)}" stroke="${uvColor(key)}" stroke-width="12" fill="none" stroke-linecap="butt"/>`
  ).join('');
  const ticks = size === 'big'
    ? TICKS.map(([v, text]) => {
      const [x, y] = point(v, 101);
      return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" class="gauge-tick">${text}</text>`;
    }).join('')
    : '';
  let needle = '';
  if (hasValue) {
    const [nx, ny] = point(value, 66);
    needle = `<line x1="100" y1="100" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" style="stroke: var(--text)" stroke-width="2.5" stroke-linecap="round" class="gauge-needle"/>
      <circle cx="100" cy="100" r="5" style="fill: var(--text)"/>`;
  }
  const pulse = levelKey === 'extreme' ? 'uv-pulse' : '';
  const valueText = hasValue ? value.toFixed(1) : 'אין נתון';

  return `<div class="uv-gauge uv-gauge-${size}">
    <svg viewBox="-12 -8 224 118" direction="ltr" role="img"
      aria-label="מד UV: ${esc(valueText)}, רמה ${esc(label)}">${segments}${ticks}${needle}</svg>
    <div class="gauge-readout">
      <div class="gauge-value ${pulse}"${hasValue ? '' : ' style="color:var(--text-soft)"'}>${esc(valueText)}</div>
      <div class="gauge-label level-text" style="--lc:${color}">${esc(label)}</div>
    </div>
  </div>`;
}
