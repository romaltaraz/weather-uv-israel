// תחזית ל-7 ימים, השוואה לאתמול, ושמש + שעת זהב
import { esc, num, MISSING, uvColor, UV_LABELS, timeRange } from '../format.js';
import { weatherIcon, uiIcon } from '../icons.js';

export function renderForecast(daily) {
  if (!daily || daily.length === 0) {
    return `<section class="card"><h2>תחזית ל-7 ימים</h2><p class="missing">${MISSING}</p></section>`;
  }
  const cards = daily.map((d, i) => {
    const uv = typeof d.uv_max === 'number'
      ? `<span class="fc-uv" style="color:${uvColor(d.uv_level_key)}">UV ${d.uv_max.toFixed(1)} · ${UV_LABELS[d.uv_level_key]}</span>`
      : `<span class="fc-uv missing">UV ${MISSING}</span>`;
    return `<li class="fc-day">
      <span class="fc-name">${i === 0 ? 'היום' : esc((d.weekday || '').replace('יום ', ''))}</span>
      ${weatherIcon(d.icon, { size: 40 })}
      <span class="fc-temps"><strong>${num(d.max_c, '°')}</strong> <span class="muted">${num(d.min_c, '°')}</span></span>
      ${uv}
      <span class="fc-rain">${uiIcon('drop', 14)} ${num(d.rain_prob, '%')}</span>
    </li>`;
  }).join('');
  return `<section class="card"><h2>תחזית ל-7 ימים</h2><ol class="forecast">${cards}</ol></section>`;
}

export function renderYesterday(y) {
  return `<section class="card yesterday-card">
    <div class="card-title-row"><h2>השוואה לאתמול</h2><span class="past-badge">נתוני אתמול (נתוני עבר)</span></div>
    <p class="compare-main">${esc(y.comparison_text)}</p>
    <p>${esc(y.max_comparison_text)}</p>
    <ul class="facts">
      <li><span class="muted">אתמול באותה שעה</span> ${num(y.temp_same_hour, '°')}</li>
      <li><span class="muted">מקסימום אתמול</span> ${num(y.max, '°')}</li>
      <li><span class="muted">מזג האוויר אתמול</span> ${y.condition ? esc(y.condition) : `<span class="missing">${MISSING}</span>`}</li>
    </ul>
  </section>`;
}

const range = (g) => (g ? timeRange(g.from, g.to) : `<span class="missing">${MISSING}</span>`);

export function renderSun(sun) {
  return `<section class="card sun-card">
    <h2>זריחה, שקיעה ו<span class="gold">שעת זהב</span></h2>
    <ul class="facts">
      <li>${uiIcon('sunrise')} <span class="muted">זריחה</span> <strong>${sun.sunrise ? esc(sun.sunrise) : MISSING}</strong></li>
      <li>${uiIcon('sunset')} <span class="muted">שקיעה</span> <strong>${sun.sunset ? esc(sun.sunset) : MISSING}</strong></li>
      <li><span class="gold">שעת זהב</span> <span class="muted">בבוקר</span> <strong>${range(sun.golden_morning)}</strong></li>
      <li><span class="gold">שעת זהב</span> <span class="muted">בערב</span> <strong>${range(sun.golden_evening)}</strong></li>
    </ul>
    <p class="small muted">שעת הזהב מחושבת בקירוב: השעה הראשונה אחרי הזריחה והשעה האחרונה לפני השקיעה.</p>
  </section>`;
}
