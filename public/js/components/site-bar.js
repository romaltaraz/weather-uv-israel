// הפס העליון נשאר תמיד במקום. כששם העיר הגדול נגלל אל מתחת לפס,
// שם העיר מופיע בתוך הפס (במקום שם האתר) - כך הוא אף פעם לא מוסתר
import { openPicker } from './city-header.js';

export function initSiteBar() {
  const bar = document.querySelector('.site-bar');
  const header = document.getElementById('city-header');
  if (!bar || !header) return;
  const cityButton = bar.querySelector('.bar-city');
  const cityName = bar.querySelector('.bar-city-name');

  // שם העיר בפס מתעדכן בכל פעם שכותרת העיר מצוירת מחדש
  const syncName = () => {
    cityName.textContent = header.querySelector('.city-name-text')?.textContent || '';
  };
  new MutationObserver(syncName).observe(header, { childList: true, subtree: true });
  syncName();

  // בודקים אם שם העיר הגדול כבר מוסתר מאחורי הפס
  let ticking = false;
  function update() {
    ticking = false;
    const name = header.querySelector('.city-name-btn');
    const hidden = Boolean(name) && name.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom + 4;
    const show = hidden && cityName.textContent !== '' && document.body.dataset.page !== 'welcome';
    bar.classList.toggle('show-city', show);
    // קוראי מסך ומקלדת: הכפתור בפס פעיל רק כשהוא מוצג
    cityButton.tabIndex = show ? 0 : -1;
    cityButton.setAttribute('aria-hidden', String(!show));
    cityButton.setAttribute('aria-label', `${cityName.textContent} - לחצו לבחירת מיקום אחר`);
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  window.addEventListener('hashchange', onScroll);
  cityButton.addEventListener('click', openPicker);
  update();
}
