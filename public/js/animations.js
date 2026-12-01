// אנימציות כותרות וגלילה עם GSAP (נטען מ-/vendor/gsap, בלי npm).
// עיצוב בלבד: אם GSAP לא נטען, או שהמשתמש ביקש "פחות תנועה" - האתר עובד בלי אנימציות.
const gsap = window.gsap;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const animationsOn = Boolean(gsap && window.ScrollTrigger && window.SplitText) && !reduceMotion;

if (animationsOn) gsap.registerPlugin(window.ScrollTrigger, window.SplitText);

// Lenis: גלילה חלקה ורכה. מחובר לשעון של GSAP כדי שאנימציות הגלילה יהיו מסונכרנות
let lenis = null;
if (animationsOn && window.Lenis) {
  lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
  lenis.on('scroll', window.ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  // כשבורר הערים פתוח - עוצרים את גלילת הדף שמאחוריו
  const picker = document.getElementById('city-picker');
  if (picker) {
    new MutationObserver(() => (picker.open ? lenis.stop() : lenis.start()))
      .observe(picker, { attributes: true, attributeFilter: ['open'] });
  }
}

// מעבר עמוד: קפיצה מיידית לראש העמוד (גם כש-Lenis פעיל)
export function scrollToTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true });
  else window.scrollTo({ top: 0 });
}

let lastCityName = null;
let citySplit = null;

// שם העיר: האותיות עולות אחת אחרי השנייה. רק כשהעיר מתחלפת
export function animateHeader(header) {
  if (!animationsOn) return;
  const nameEl = header.querySelector('.city-name-text');
  if (!nameEl || nameEl.textContent === lastCityName) return;
  lastCityName = nameEl.textContent;
  citySplit?.revert();
  citySplit = window.SplitText.create(nameEl, { type: 'chars', mask: 'chars' });
  gsap.from(citySplit.chars, { yPercent: 110, duration: 0.55, ease: 'power3.out', stagger: 0.03 });
  gsap.from(header.querySelector('.city-meta'), { opacity: 0, y: 8, duration: 0.4, delay: 0.2, ease: 'power2.out' });
}

// תוכן העמוד: כרטיסים נכנסים בעדינות כשגוללים אליהם, והכותרת שלהם מחליקה פנימה
export function animatePage(main) {
  if (!animationsOn) return;
  window.ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
  const blocks = main.querySelectorAll('.card, .warning, .weather-hero, :scope > .secondary');
  if (!blocks.length) return;
  gsap.set(blocks, { opacity: 0, y: 24 });
  window.ScrollTrigger.batch(blocks, {
    start: 'top 92%',
    once: true,
    onEnter: (batch) => {
      gsap.to(batch, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.05, clearProps: 'transform' });
      const titles = batch.flatMap((block) => [...block.querySelectorAll(':scope > h2, .card-title-row h2')]);
      gsap.from(titles, { opacity: 0, x: 16, duration: 0.4, delay: 0.1, ease: 'power2.out', stagger: 0.05 });
    }
  });
  window.ScrollTrigger.refresh();
}

// גלילה חלקה לאלמנט (במרכז המסך). עם Lenis אם הוא פעיל, אחרת גלילה רגילה של הדפדפן
export function scrollToElement(el) {
  const offset = -(window.innerHeight - el.offsetHeight) / 2;
  if (lenis) lenis.scrollTo(el, { offset: Math.min(offset, 0), duration: 1.2 });
  else el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
}
