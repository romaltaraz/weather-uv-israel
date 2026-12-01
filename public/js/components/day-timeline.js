// ציר הזמן היומי: עמודה לכל שעה (אייקון, טמפרטורה עם קו חלק, UV צבעוני, סיכוי לגשם)
// בנוי ידנית ב-SVG ו-CSS, בלי ספריית גרפים. השעות זורמות מימין לשמאל (RTL).
import { esc, MISSING, uvColor } from '../format.js';
import { weatherIcon } from '../icons.js';

const COL = 68;        // רוחב עמודה בפיקסלים
const LINE_H = 74;     // גובה אזור קו הטמפרטורה
const PAD = 18;        // ריווח עליון/תחתון בתוך אזור הקו

// קו חלק שעובר דרך כל הנקודות (Catmull-Rom → עקומות בזייה)
function smoothPath(points) {
  if (points.length < 2) return '';
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

function temperatureSvg(timeline, isDay) {
  const width = timeline.length * COL;
  const temps = timeline.map((h) => h.temp_c).filter((t) => typeof t === 'number');
  if (temps.length === 0) return '';
  const min = Math.min(...temps);
  const range = Math.max(Math.max(...temps) - min, 1);
  // RTL: השעה הראשונה בצד ימין
  const points = [];
  timeline.forEach((h, i) => {
    if (typeof h.temp_c !== 'number') return;
    const x = width - (i + 0.5) * COL;
    const y = PAD + (1 - (h.temp_c - min) / range) * (LINE_H - 2 * PAD);
    points.push([x, y, h.temp_c]);
  });
  const labels = points.map(([x, y, t]) =>
    `<circle cx="${x}" cy="${y}" r="3.5" class="tl-dot"/>
     <text x="${x}" y="${y - 8}" text-anchor="middle" class="tl-temp">${Math.round(t)}°</text>`).join('');
  return `<svg class="tl-line" width="${width}" height="${LINE_H}" viewBox="0 0 ${width} ${LINE_H}" aria-hidden="true">
    <path d="${smoothPath(points)}" class="tl-path ${isDay === false ? 'night' : ''}"/>${labels}</svg>`;
}

function column(h, isDay) {
  // אייקון יום/לילה לפי השעה (בקירוב). בשעה הנוכחית - לפי הנתון האמיתי
  const hourNum = Number(h.hour.slice(0, 2));
  const iconIsDay = h.is_current ? isDay !== false : hourNum >= 6 && hourNum < 18;
  const uv = typeof h.uv === 'number'
    ? `<span class="tl-uv" style="background:${uvColor(h.uv_level_key)}">${h.uv.toFixed(1)}</span>`
    : `<span class="tl-uv tl-missing">–</span>`;
  const rain = typeof h.rain_prob === 'number'
    ? `<span class="tl-rain-bar" style="height:${Math.max(2, h.rain_prob * 0.3)}px"></span><span class="tl-rain-text">${h.rain_prob}%</span>`
    : `<span class="tl-rain-text tl-missing">–</span>`;
  const label = `${h.hour}: ${typeof h.temp_c === 'number' ? Math.round(h.temp_c) + ' מעלות' : MISSING}, UV ${typeof h.uv === 'number' ? h.uv.toFixed(1) : MISSING}, גשם ${typeof h.rain_prob === 'number' ? h.rain_prob + '%' : MISSING}`;
  const classes = ['tl-col', h.is_current ? 'is-current' : '', h.is_high_uv ? 'is-high-uv' : ''].join(' ');
  return `<li class="${classes}" aria-label="${esc(label)}">
    <span class="tl-hour">${h.is_current ? 'עכשיו' : esc(h.hour)}</span>
    <span class="tl-icon">${weatherIcon(h.icon, { isDay: iconIsDay, size: 32 })}</span>
    <span class="tl-line-space"></span>
    ${uv}
    <span class="tl-rain">${rain}</span>
  </li>`;
}

export function renderDayTimeline(timeline, isDay) {
  if (!timeline || timeline.length === 0) {
    return `<section class="card"><h2>היום שעה אחרי שעה</h2><p class="missing">אין נתוני תחזית לפי שעות</p></section>`;
  }
  return `<section class="card timeline-card">
    <div class="card-title-row"><h2>היום שעה אחרי שעה</h2>
      <span class="tl-legend small muted"><span class="legend-band"></span> UV 6 ומעלה</span></div>
    <div class="tl-scroll" data-lenis-prevent-horizontal tabindex="0" aria-label="ציר זמן שעתי, אפשר לגלול">
      <div class="tl-inner" style="width:${timeline.length * COL}px">
        ${temperatureSvg(timeline, isDay)}
        <ol class="tl-cols">${timeline.map((h) => column(h, isDay)).join('')}</ol>
      </div>
    </div>
    <p class="small muted tl-key">טמפרטורה · מדד UV בצבע הרמה · סיכוי לגשם</p>
  </section>`;
}

// אחרי הרינדור: גלילה אוטומטית לשעה הנוכחית
export function scrollTimelineToNow(root) {
  const current = root.querySelector('.tl-col.is-current');
  const scroller = root.querySelector('.tl-scroll');
  if (!current || !scroller) return;
  // חישוב לפי מיקום על המסך - עובד נכון גם בגלילה מימין לשמאל
  const delta = current.getBoundingClientRect().left - scroller.getBoundingClientRect().left;
  scroller.scrollLeft += delta - scroller.clientWidth / 2 + current.offsetWidth / 2;
}
