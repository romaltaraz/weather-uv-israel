// עמוד קרינת UV: מד גדול במרכז, כללי הגנה, הסבר AI, שיא יומי, גרף שעתי, סולם WHO, טיימר קרם הגנה
import { esc, levelSpan, uvColor, windowsText, UV_LABELS } from '../format.js';
import { ruleIcon } from '../icons.js';
import { renderUvGauge } from '../components/uv-gauge.js';
import { aiBlock } from '../components/blocks.js';
import { renderUvChart } from '../components/uv-chart.js';
import { renderSunscreenTimer, bindSunscreenTimer } from '../components/sunscreen-timer.js';

// סולם WHO המלא (טווחים לפי הערך המעוגל)
const SCALE = [
  ['low', '0–2'], ['moderate', '3–5'], ['high', '6–7'], ['very_high', '8–10'], ['extreme', '11+']
];

export function renderUv(data) {
  const { uv, current, ai } = data;
  const color = uvColor(uv.level_key);
  const isNight = current.is_day === false;

  const rules = uv.protection_rules.length
    ? `<ul class="rules">${uv.protection_rules.map((r) => `<li>${ruleIcon(r)}<span>${esc(r)}</span></li>`).join('')}</ul>`
    : '<p class="missing">אין נתון</p>';

  const peak = typeof uv.max_today === 'number'
    ? `<p class="peak-value"><strong style="color:${uvColor(levelKeyOf(uv.max_today))}">${uv.max_today.toFixed(1)}</strong>
         <span class="muted">צפוי בשעה</span> <strong>${esc(uv.max_hour)}</strong></p>`
    : `<p class="missing">${esc(uv.hourly_note || 'אין נתוני תחזית לפי שעות')}</p>`;

  const highHours = uv.high_windows.length
    ? `<p class="high-hours">${windowsText(uv.high_windows)}</p>`
    : '<p class="muted">היום אין שעות שבהן ה-UV מגיע ל-6 ומעלה.</p>';

  return `
    <section class="card uv-hero" style="--level-color:${color}">
      ${renderUvGauge({ value: uv.index, levelKey: uv.level_key, label: uv.level_label }, 'big')}
      <p class="uv-risk-line">רמת הסיכון כרגע: ${levelSpan(uv.level_label, color, uv.level_key === 'extreme' ? 'uv-pulse' : '')}</p>
      ${isNight ? '<p class="muted">עכשיו לילה, ולכן אין קרינת שמש משמעותית. הנתונים למטה הם לשעות היום.</p>' : ''}
    </section>

    <div class="grid-2">
      <section class="card"><h2>איך להתגונן ברמה הזו</h2>${rules}</section>
      <div class="stack">
        ${aiBlock('מה זה אומר', ai.uv_explanation, ai.generated_by.uv)}
        <section class="card"><h2>שיא ה-UV היום</h2>${peak}</section>
        <section class="card high-uv-card"><h2>שעות קרינה גבוהה (UV 6 ומעלה)</h2>${highHours}</section>
      </div>
    </div>

    <section class="card"><h2>מדד UV לפי שעה - היום</h2>${renderUvChart(data.timeline)}</section>

    <section class="card">
      <h2>סולם מדד ה-UV (ארגון הבריאות העולמי)</h2>
      <ul class="uv-scale">
        ${SCALE.map(([key, range]) => `
          <li class="${key === uv.level_key ? 'is-current' : ''}">
            <span class="swatch" style="background:${uvColor(key)}"></span>
            <span class="scale-range">${range}</span>
            <span class="level-text" style="color:${uvColor(key)}">${UV_LABELS[key]}</span>
            ${key === uv.level_key ? '<span class="now-tag">עכשיו</span>' : ''}
          </li>`).join('')}
      </ul>
    </section>

    ${renderSunscreenTimer()}`;
}

// רמה לפי ערך מעוגל - רק לצביעת מספר השיא (הסיווג עצמו נעשה בשרת)
function levelKeyOf(value) {
  const r = Math.round(value);
  if (r <= 2) return 'low';
  if (r <= 5) return 'moderate';
  if (r <= 7) return 'high';
  if (r <= 10) return 'very_high';
  return 'extreme';
}

export function afterRenderUv() {
  bindSunscreenTimer(document.getElementById('app'));
}
