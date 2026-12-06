// עמוד קרינת UV: מד גדול במרכז, כללי הגנה, הסבר AI, שיא יומי, גרף שעתי, סולם WHO, טיימר קרם הגנה
import { esc, levelSpan, uvColor, windowsText, UV_LABELS } from '../format.js';
import { ruleIcon } from '../icons.js';
import { renderUvGauge } from '../components/uv-gauge.js';
import { aiBlock } from '../components/blocks.js';
import { renderUvChart, currentHourIndex } from '../components/uv-chart.js';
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
    ? `<p class="peak-value"><strong>${uv.max_today.toFixed(1)}</strong>
         <span class="muted">צפוי בשעה</span> <strong>${esc(uv.max_hour)}</strong></p>`
    : `<p class="missing">${esc(uv.hourly_note || 'אין נתוני תחזית לפי שעות')}</p>`;

  const highHours = uv.high_windows.length
    ? `<p class="high-hours">${windowsText(uv.high_windows)}</p>`
    : '<p class="muted">היום אין שעות שבהן ה-UV מגיע ל-6 ומעלה.</p>';

  return `
    <section class="card uv-hero" style="--level-color:${color}">
      <div class="uv-hero-now">${heroNow(uv)}</div>
      ${isNight ? '<p class="muted">עכשיו לילה, ולכן אין קרינת שמש משמעותית. הנתונים למטה הם לשעות היום.</p>' : ''}
    </section>

    <div class="grid-2">
      <section class="card"><h2>הנחיות הגנה מומלצות</h2>${rules}</section>
      <div class="stack">
        ${aiBlock('משמעות רמת הקרינה', ai.uv_explanation, ai.generated_by.uv, ai.provider)}
        <section class="card"><h2>שיא ה-UV היום</h2>${peak}</section>
        <section class="card high-uv-card"><h2>שעות קרינה גבוהה (UV 6 ומעלה)</h2>${highHours}</section>
      </div>
    </div>

    <section class="card uv-chart-card">
      <h2>מדד UV לפי שעה - היום</h2>
      <div class="uv-pick">
        <span class="uv-pick-text muted">לחצו על שעה בגרף כדי לראות את הקרינה בה</span>
        <button type="button" class="btn btn-ghost uv-pick-back" hidden>חזרה לעכשיו</button>
      </div>
      <div class="uv-chart-box">${renderUvChart(data.timeline)}</div>
    </section>

    <section class="card">
      <h2>סולם מדד ה-UV (ארגון הבריאות העולמי)</h2>
      <ul class="uv-scale">
        ${SCALE.map(([key, range]) => `
          <li class="${key === uv.level_key ? 'is-current' : ''}" style="--lc:${uvColor(key)}">
            <span class="swatch" style="background:${uvColor(key)}"></span>
            <span class="scale-range">${range}</span>
            <span class="level-text" style="--lc:${uvColor(key)}">${UV_LABELS[key]}</span>
            ${key === uv.level_key ? '<span class="now-tag">עכשיו</span>' : ''}
          </li>`).join('')}
      </ul>
    </section>

    ${renderSunscreenTimer()}`;
}

// החלק העליון: המד ושורת הסיכון. hour = שעה שנבחרה בגרף, או כלום עבור "עכשיו"
function heroNow(uv, hour = null) {
  const value = hour ? hour.uv : uv.index;
  const key = hour ? hour.uv_level_key : uv.level_key;
  const label = hour ? UV_LABELS[key] || '' : uv.level_label;
  const when = hour ? `בשעה <span dir="ltr">${esc(hour.hour)}</span>` : 'כרגע';
  return `${renderUvGauge({ value, levelKey: key, label }, 'big')}
    <p class="uv-risk-line">רמת הסיכון ${when}: ${levelSpan(label, uvColor(key), key === 'extreme' ? 'uv-pulse' : '')}</p>`;
}

export function afterRenderUv(data) {
  const app = document.getElementById('app');
  bindSunscreenTimer(app);
  bindHourPicker(app, data);
}

// בחירת שעה בגרף: לחיצה (או Enter/רווח במקלדת) מעדכנת את הגרף, את המד ואת רמת הסיכון
function bindHourPicker(app, data) {
  const box = app.querySelector('.uv-chart-box');
  if (!box || !data) return;
  const timeline = data.timeline || [];
  const nowIndex = currentHourIndex(timeline);
  const hero = app.querySelector('.uv-hero-now');
  const heroCard = app.querySelector('.uv-hero');
  const text = app.querySelector('.uv-pick-text');
  const back = app.querySelector('.uv-pick-back');
  const hint = text.textContent;

  function select(i, keepFocus = false) {
    const isNow = i === nowIndex || i < 0;
    const hour = isNow ? null : timeline[i];
    box.innerHTML = renderUvChart(timeline, isNow ? nowIndex : i);
    hero.innerHTML = heroNow(data.uv, hour);
    heroCard.style.setProperty('--level-color', uvColor(hour ? hour.uv_level_key : data.uv.level_key));
    back.hidden = isNow;
    text.classList.toggle('muted', isNow);
    text.innerHTML = isNow
      ? esc(hint)
      : `בשעה <strong dir="ltr">${esc(hour.hour)}</strong>: UV <strong>${hour.uv.toFixed(1)}</strong> · ${levelSpan(UV_LABELS[hour.uv_level_key] || '', uvColor(hour.uv_level_key))}`;
    // אחרי ציור מחדש, הפוקוס חוזר לאותה עמודה (חשוב למי שמשתמש במקלדת)
    if (keepFocus) box.querySelector(`.chart-hit[data-i="${i}"]`)?.focus();
  }

  box.addEventListener('click', (e) => {
    const hit = e.target.closest('.chart-hit');
    if (hit) select(Number(hit.dataset.i));
  });
  box.addEventListener('keydown', (e) => {
    const hit = e.target.closest('.chart-hit');
    if (!hit) return;
    const i = Number(hit.dataset.i);
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      select(i, true);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      // השעות מסודרות מימין לשמאל: חץ שמאלה = השעה הבאה
      e.preventDefault();
      const step = e.key === 'ArrowLeft' ? 1 : -1;
      let next = i + step;
      while (timeline[next] && typeof timeline[next].uv !== 'number') next += step;
      if (timeline[next]) select(next, true);
    }
  });
  back.addEventListener('click', () => select(nowIndex));
}
