// עמוד מזג אוויר: מצב נוכחי גדול, ציר זמן יומי, 7 ימים, אתמול, שמש ושעת זהב, עומס חום
import { esc, num } from '../format.js';
import { weatherIcon } from '../icons.js';
import { renderSecondary, renderHeat } from '../components/blocks.js';
import { renderDayTimeline, scrollTimelineToNow } from '../components/day-timeline.js';
import { renderForecast, renderYesterday, renderSun } from '../components/forecast.js';

export function renderWeather(data) {
  const { current } = data;
  // ציר הזמן נגלל לשעה הנוכחית אחרי שהעמוד מוצג
  requestAnimationFrame(() => scrollTimelineToNow(document.getElementById('app')));

  return `
    <section class="card weather-hero">
      ${weatherIcon(current.icon, { isDay: current.is_day, size: 120, label: current.condition })}
      <div>
        <div class="hero-temp">${num(current.temperature_c, '°')}</div>
        <div class="hero-condition">${esc(current.condition)}</div>
      </div>
      ${renderSecondary(current)}
    </section>
    ${renderHeat(data.heat)}
    ${renderDayTimeline(data.timeline, current.is_day)}
    ${renderForecast(data.daily)}
    <div class="grid-2">
      ${renderYesterday(data.yesterday)}
      ${renderSun(data.sun)}
    </div>`;
}
