// עמוד הבית: מזג אוויר עכשיו ו-UV עכשיו זה לצד זה (באותה חשיבות), אזהרות, וטקסטי AI
import { esc, num, levelSpan, uvColor } from '../format.js';
import { weatherIcon, uiIcon } from '../icons.js';
import { renderUvGauge } from '../components/uv-gauge.js';
import { renderWarnings, renderAiTexts, renderSecondary } from '../components/blocks.js';

export function renderHome(data) {
  const { current, uv } = data;
  const color = uvColor(uv.level_key);
  const peak = typeof uv.max_today === 'number'
    ? `שיא היום: <strong>${uv.max_today.toFixed(1)}</strong> בשעה ${esc(uv.max_hour)}`
    : esc(uv.hourly_note || 'אין נתוני תחזית לפי שעות');
  const night = current.is_day === false
    ? '<p class="small muted">עכשיו לילה - אין קרינת שמש משמעותית.</p>'
    : '';

  return `
    ${renderWarnings(data.warnings)}
    <section class="grid-2 home-main">
      <a class="card now-card weather-now" href="#/weather" aria-label="מזג אוויר עכשיו - לפרטים נוספים">
        <h2>מזג אוויר עכשיו</h2>
        <div class="now-body">
          <div>
            <div class="big-number">${num(current.temperature_c, '°')}</div>
            <div class="now-condition">${esc(current.condition)}</div>
          </div>
          <div class="now-icon">${weatherIcon(current.icon, { isDay: current.is_day, size: 132, label: current.condition })}</div>
        </div>
        ${cta('תחזית מלאה')}
      </a>
      <a class="card now-card uv-now-card" href="#/uv" style="--level-color:${color}" aria-label="קרינת UV עכשיו - לפרטים נוספים">
        <h2>קרינת UV עכשיו</h2>
        <div class="now-body">
          ${renderUvGauge({ value: uv.index, levelKey: uv.level_key, label: uv.level_label }, 'small')}
          <div>
            <div class="uv-risk">רמה: ${levelSpan(uv.level_label, color, uv.level_key === 'extreme' ? 'uv-pulse' : '')}</div>
            <div class="small muted">${peak}</div>
            ${night}
          </div>
        </div>
        ${cta('כל פרטי הקרינה')}
      </a>
    </section>
    ${renderSecondary(current)}
    ${renderAiTexts(data.ai)}
    <section class="card subscribe-cta">
      <p><strong>רוצים לקבל את תחזית מזג האוויר והקרינה בכל בוקר?</strong><br><span class="muted">הדוח היומי יישלח לדואר האלקטרוני שלכם בשעה 07:00, בהתאם לעיר שתבחרו.</span></p>
      <a class="btn" href="#/subscribe">${uiIcon('mail', 18)}הרשמה למייל הבוקר</a>
    </section>`;
}

// "גלולה" שחורה עם עיגול חץ בתחתית כרטיס (כל הכרטיס הוא קישור)
function cta(text) {
  return `<span class="card-cta" aria-hidden="true">${text}<span class="cta-arrow">${uiIcon('chevron', 16)}</span></span>`;
}
