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
  header.querySelector('[data-open-picker]').addEventListener('click', openPicker);
}

export function openPicker() {
  const dialog = document.getElementById('city-picker');
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

// בונה את רשימת הערים פעם אחת. onChoose(key) - key=null פירושו "המיקום שלי"
export function setupCityPicker(onChoose) {
  const dialog = document.getElementById('city-picker');
  const list = document.getElementById('city-picker-list');
  list.innerHTML = `
    <button type="button" class="city-option city-option-gps" data-city="">
      ${uiIcon('pin')}<span>המיקום שלי</span>
    </button>
    ${CITY_OPTIONS.map((c) => `
      <button type="button" class="city-option" data-city="${c.key}">${esc(c.name)}</button>`).join('')}`;

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-city]');
    if (!button) return;
    dialog.close();
    onChoose(button.dataset.city || null);
  });
  // לחיצה מחוץ לחלון סוגרת אותו
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}
