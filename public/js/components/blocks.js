// רכיבים קטנים שמשותפים לכמה עמודים: באנר אזהרות, טקסטי AI, נתונים משניים, אזהרת חום
import { esc, num, levelSpan } from '../format.js';
import { uiIcon } from '../icons.js';

// באנר אזהרות פעילות, צבוע לפי חומרה
export function renderWarnings(warnings) {
  if (!warnings || warnings.length === 0) return '';
  return `<section class="warnings" aria-label="אזהרות פעילות">
    ${warnings.map((w) => `
      <div class="warning warning-${w.severity}" style="--warn-color:${w.color}" role="alert">
        <span class="warning-icon">${uiIcon('alert', 26)}</span>
        <div><strong>${esc(w.title)}</strong><p>${esc(w.text)}</p></div>
      </div>`).join('')}
  </section>`;
}

const AI_NOTE = {
  ai: `${uiIcon('sparkle', 14)} נוסח בעזרת בינה מלאכותית`,
  fallback: 'טקסט קבוע (ה-AI לא היה זמין)',
  // ה-AI ענה, אבל הטקסט לא עבר את הבדיקה האוטומטית
  rejected: 'טקסט קבוע (הטקסט של ה-AI לא עבר בדיקה)'
};

// טקסט AI אחד עם הערה קטנה על המקור שלו
// provider = הספק שענה ('none' אם אף ספק לא ענה)
export function aiBlock(title, text, generatedBy, provider = 'none') {
  const note = generatedBy === 'ai' ? AI_NOTE.ai : provider && provider !== 'none' ? AI_NOTE.rejected : AI_NOTE.fallback;
  return `<article class="card ai-card">
    <h2>${esc(title)}</h2>
    <p class="ai-text">${esc(text)}</p>
    <p class="ai-note">${note}</p>
  </article>`;
}

// שלושת טקסטי ה-AI
export function renderAiTexts(ai) {
  return `<section class="grid-3 ai-texts" aria-label="סיכום והמלצות">
    ${aiBlock('סיכום היום', ai.daily_summary, ai.generated_by.summary, ai.provider)}
    ${aiBlock('משמעות רמת הקרינה', ai.uv_explanation, ai.generated_by.uv, ai.provider)}
    ${aiBlock('המלצה להיום', ai.daily_recommendation, ai.generated_by.recommendation, ai.provider)}
  </section>`;
}

// נתונים משניים: מרגיש כמו, לחות, רוח
export function renderSecondary(current) {
  return `<div class="secondary">
    <span>${uiIcon('thermo', 18)} מרגיש כמו <strong>${num(current.feels_like_c, '°')}</strong></span>
    <span>${uiIcon('drop', 18)} לחות <strong>${num(current.humidity_pct, '%')}</strong></span>
    <span>${uiIcon('wind', 18)} רוח <strong>${num(current.wind_kmh, ' קמ"ש')}</strong></span>
  </div>`;
}

// אזהרת עומס חום (רק כשפעילה)
export function renderHeat(heat) {
  if (!heat || !heat.level_key) return '';
  return `<section class="card heat-card" style="--warn-color:${heat.color}">
    <h2>עומס חום: ${levelSpan(heat.label, heat.color)}</h2>
    <p>${esc(heat.text)}</p>
  </section>`;
}
