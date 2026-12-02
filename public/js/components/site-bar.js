// שם העיר נדבק מתחת לפס העליון, ובגלילה מתכווץ לגלולה קטנה (ראו site-bar.css).
// כאן רק מחשבים איפה הפס נגמר, ומדליקים את מצב "מכווץ" כשהעמוד נגלל
export function initSiteBar() {
  const bar = document.querySelector('.site-bar');
  const header = document.getElementById('city-header');
  if (!bar || !header) return;

  // שם העיר נדבק בדיוק מתחת לפס, בלי לעלות עליו
  const placeHeader = () => {
    const barBottom = parseFloat(getComputedStyle(bar).top) + bar.offsetHeight;
    header.style.setProperty('--city-top', `${Math.round(barBottom + 6)}px`);
  };

  let ticking = false;
  function update() {
    ticking = false;
    header.classList.toggle('compact', window.scrollY > 10);
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { placeHeader(); onScroll(); }, { passive: true });
  placeHeader();
  update();
}
