// כותרת העיר (הטקסט הגדול ביותר בעמוד) + בורר הערים
import { esc } from '../format.js';
import { uiIcon } from '../icons.js';
import { CITY_OPTIONS } from '../location.js';

export function renderCityHeader(header, data, status) {
  if (!data) {
    header.innerHTML = `<button class="city-name-btn" data-open-picker>${status === 'error' ? 'בחירת עיר' : '…'}
      <span class="chevron">${uiIcon('chevron', 28)}</span></button>`;
  } else {
    const { location, local } = data;
    header.innerHTML = `
      <button class="city-name-btn" data-open-picker aria-label="${esc(location.name)} - לחצו לבחירת מיקום אחר">
        <span class="city-name-text">${esc(location.name)}</span><span class="chevron">${uiIcon('chevron', 28)}</span>
      </button>
      <div class="city-meta">${esc(location.source_label)} · ${esc(local.weekday)}, ${esc(local.date)} · ${esc(local.time)}</div>`;
  }
  header.querySelector('[data-open-picker]').addEventListener('click', () => openPicker());
}

// מי מקבל את הבחירה הנוכחית. null = ברירת המחדל: החלפת העיר של האתר
let customChoose = null;

// בלי פרמטרים: בחירת העיר של האתר. עמוד ההרשמה מעביר onChoose משלו,
// ו-gps=false מסתיר את "המיקום שלי" (המייל היומי צריך עיר מהרשימה)
export function openPicker({ onChoose = null, gps = true } = {}) {
  const dialog = document.getElementById('city-picker');
  customChoose = onChoose;
  dialog.querySelector('.city-option-gps').hidden = !gps;
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

// לחיפוש: בלי רווחים, מקפים וגרשיים, ו"יי"/"וו" כפולים נחשבים כאחד (קרית = קריית)
const normalize = (text) => text.replace(/[\s\-'"׳״]/g, '').replace(/יי/g, 'י').replace(/וו/g, 'ו');

// בונה את רשימת הערים פעם אחת. onChoose(key) - key=null פירושו "המיקום שלי"
export function setupCityPicker(onChoose) {
  const dialog = document.getElementById('city-picker');
  const list = document.getElementById('city-picker-list');
  list.innerHTML = `
    <button type="button" class="city-option city-option-gps" data-city="">
      ${uiIcon('pin')}<span>המיקום שלי</span>
    </button>
    <input type="search" class="city-search" placeholder="חיפוש עיר…" aria-label="חיפוש עיר" autocomplete="off">
    <div class="city-picker-cities">
      ${CITY_OPTIONS.map((c) => `
        <button type="button" class="city-option" data-city="${c.key}" data-search="${esc(normalize(c.name))}">${esc(c.name)}</button>`).join('')}
    </div>
    <p class="city-search-empty" hidden>לא נמצאה עיר בשם הזה</p>`;

  // סינון הרשימה בזמן ההקלדה
  const search = list.querySelector('.city-search');
  const buttons = [...list.querySelectorAll('.city-picker-cities [data-city]')];
  const empty = list.querySelector('.city-search-empty');
  function filter() {
    const query = normalize(search.value);
    let shown = 0;
    for (const button of buttons) {
      const match = button.dataset.search.includes(query);
      button.hidden = !match;
      if (match) shown += 1;
    }
    empty.hidden = shown > 0;
  }
  search.addEventListener('input', filter);
  // Enter בחיפוש בוחר את העיר הראשונה שנמצאה
  search.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const first = buttons.find((b) => !b.hidden);
    if (first) first.click();
  });

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-city]');
    if (!button) return;
    dialog.close();
    (customChoose || onChoose)(button.dataset.city || null);
  });
  // בכל סגירה מנקים את החיפוש, כדי שבפעם הבאה תוצג הרשימה המלאה
  dialog.addEventListener('close', () => { search.value = ''; filter(); });
  // לחיצה מחוץ לחלון סוגרת אותו
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}
