// הפס העליון: מתחבא כשגוללים למטה (כדי לא להסתיר את שם העיר והתוכן), וחוזר כשגוללים למעלה
export function initSiteBar() {
  const bar = document.querySelector('.site-bar');
  if (!bar) return;
  let lastY = window.scrollY;
  let ticking = false;

  function update() {
    ticking = false;
    const y = window.scrollY;
    if (y < 80) bar.classList.remove('bar-hidden');          // ליד ראש העמוד: תמיד מוצג
    else if (y > lastY + 4) bar.classList.add('bar-hidden'); // גלילה למטה: מתחבא
    else if (y < lastY - 4) bar.classList.remove('bar-hidden'); // גלילה למעלה: חוזר
    lastY = y;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  // מקלדת: כשמגיעים בטאב לקישור בפס - מציגים אותו
  bar.addEventListener('focusin', () => bar.classList.remove('bar-hidden'));
}
