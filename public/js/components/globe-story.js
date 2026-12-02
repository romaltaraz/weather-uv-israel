// סיור בגלילה עם גלובוס: הגלובוס זז ומשנה גודל בכל פרק, פס התקדמות למעלה ונקודות ניווט בצד.
// בהשראת רכיב ScrollGlobe (React), כתוב מחדש ב-JS רגיל בלי ספריות.
import { scrollToElement } from '../animations.js';

// מיקום הגלובוס בכל פרק: אחוז מרוחב/גובה המסך, וגודל. בעברית הטקסט מימין, לכן הגלובוס משמאל
const POSITIONS = [
  { left: 24, top: 52, scale: 1.4 },
  { left: 50, top: 26, scale: 0.8 },
  { left: 10, top: 18, scale: 2 },
  { left: 50, top: 50, scale: 2.2 }
];
// בטלפון: הגלובוס למעלה במרכז, והכרטיס בחלק התחתון של המסך
const MOBILE_POSITIONS = [
  { left: 50, top: 24, scale: 1.1 },
  { left: 50, top: 22, scale: 0.9 },
  { left: 50, top: 20, scale: 1.3 },
  { left: 50, top: 50, scale: 2.4 }
];

const CHAPTERS = [
  {
    label: 'פתיחה', title: 'מזג אוויר וקרינה', subtitle: 'בכל מקום בישראל', align: 'start',
    text: 'האתר מראה את מזג האוויר ואת רמת קרינת ה-UV במיקום שלכם, ואומר בעברית פשוטה איך להתגונן מהשמש היום.',
    actions: [{ label: 'לתחזית עכשיו', href: '#/now', primary: true }, { label: 'אודות', href: '#/about' }]
  },
  {
    badge: 'נתונים אמיתיים', title: 'נתונים מכל העולם', align: 'center',
    text: 'הנתונים מגיעים מ-Open-Meteo, שמחבר מודלים של שירותי מזג אוויר לאומיים מכל העולם. כשחסר נתון, כתוב "אין נתון". האתר לא ממציא ערכים.'
  },
  {
    badge: 'איך זה עובד', title: 'חישובים בקוד', subtitle: 'ו-AI רק לניסוח', align: 'start',
    text: 'כל מה שקשור לבטיחות מחושב בקוד קבוע. הבינה המלאכותית רק מנסחת טקסט קצר, וכל טקסט נבדק לפני שהוא מוצג.',
    features: [
      ['רמות UV לפי WHO', 'הצבעים וכללי ההגנה לכל רמה כתובים בקוד ולא נוצרים על ידי AI.'],
      ['אזהרות חום וגשם', 'מחושבות מהנתונים לפי ספים קבועים וידועים.'],
      ['AI שנבדק', 'טקסט שלא עובר את הבדיקה מוחלף בטקסט קבוע, וליד כל טקסט כתוב מאיפה הגיע.']
    ]
  },
  {
    badge: 'הצוות', title: 'פרויקט בקורס', subtitle: 'מערכות מידע', align: 'center',
    text: 'נבנה בהנדסת תעשייה וניהול, אוניברסיטת בן-גוריון: רום אלטרץ, קורל ועקנין, נועה שיפרין ואבישג סבן.',
    actions: [{ label: 'לתחזית עכשיו', href: '#/now', primary: true }, { label: 'לקרינת UV', href: '#/uv' }]
  }
];

function renderAction(a) {
  const cls = a.primary ? 'btn' : 'btn btn-ghost';
  return a.href
    ? `<a class="${cls}" href="${a.href}">${a.label}</a>`
    : `<button type="button" class="${cls}" data-story-goto="${a.target}">${a.label}</button>`;
}

function renderChapter(c, i) {
  const features = c.features
    ? `<ul class="story-features">${c.features.map(([t, d]) => `<li><strong>${t}</strong><span>${d}</span></li>`).join('')}</ul>`
    : '';
  const actions = c.actions ? `<div class="story-actions">${c.actions.map(renderAction).join('')}</div>` : '';
  return `<section class="story-chapter align-${c.align}" id="chapter-${i}" data-chapter="${i}" aria-label="${c.badge || c.label}">
    <div class="card story-card">
      ${c.badge ? `<span class="story-badge">${c.badge}</span>` : ''}
      ${i === 0 ? '<h1' : '<h2'} class="story-title">${c.title}${c.subtitle ? `<span>${c.subtitle}</span>` : ''}${i === 0 ? '</h1>' : '</h2>'}
      <p class="story-text">${c.text}</p>
      ${features}${actions}
    </div>
  </section>`;
}

export function renderGlobeStory() {
  const dots = CHAPTERS.map((c, i) =>
    `<li><button type="button" class="story-dot" data-dot="${i}" aria-label="מעבר לפרק: ${c.badge || c.label}"><span class="story-dot-label">${c.badge || c.label}</span></button></li>`
  ).join('');
  return `<div class="story" data-story>
    <div class="story-progress" aria-hidden="true"><span></span></div>
    <div class="story-globe" aria-hidden="true"><div class="globe"></div></div>
    <nav class="story-nav" aria-label="פרקי הסיור"><ul>${dots}</ul></nav>
    ${CHAPTERS.map(renderChapter).join('')}
  </div>`;
}

// מעבר רך בין שני מספרים (t בין 0 ל-1)
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t); // מאט בהתחלה ובסוף

// מפעיל את הסיור אחרי שהעמוד צויר. מנקה את עצמו כשעוברים לעמוד אחר
export function initGlobeStory(main) {
  const story = main.querySelector('[data-story]');
  if (!story) return;
  const chapters = [...story.querySelectorAll('[data-chapter]')];
  const dots = [...story.querySelectorAll('[data-dot]')];
  const globe = story.querySelector('.story-globe');
  const bar = story.querySelector('.story-progress span');
  const last = chapters.length - 1;
  let active = -1;
  let target = null;   // איפה הגלובוס צריך להיות לפי הגלילה
  let current = null;  // איפה הוא עכשיו (מתקרב ליעד בהדרגה)
  let running = false;

  // מיקום הגלובוס לפי הגלילה: באמצע בין שני פרקים - באמצע הדרך ביניהם
  function readScroll() {
    if (!document.body.contains(story)) { window.removeEventListener('scroll', onScroll); return false; }
    const box = story.getBoundingClientRect();
    const center = window.innerHeight / 2;
    const progress = Math.min(Math.max(-box.top / (box.height - window.innerHeight), 0), 1);
    bar.style.transform = `scaleX(${progress})`;
    story.classList.toggle('in-view', box.top < center && box.bottom > center);

    // מספר פרק "שבור": 1.5 = באמצע בין פרק 1 לפרק 2
    const centers = chapters.map((ch) => { const r = ch.getBoundingClientRect(); return r.top + r.height / 2; });
    let f = 0;
    if (center >= centers[last]) f = last;
    else if (center > centers[0]) {
      const i = centers.findIndex((c, k) => center >= c && center < centers[k + 1]);
      f = i + (center - centers[i]) / (centers[i + 1] - centers[i]);
    }
    const list = window.innerWidth <= 760 ? MOBILE_POSITIONS : POSITIONS;
    const i = Math.min(Math.floor(f), last - 1);
    const t = ease(Math.min(Math.max(f - i, 0), 1));
    const a = list[i];
    const b = list[i + 1];
    target = {
      left: mix(a.left, b.left, t), top: mix(a.top, b.top, t), scale: mix(a.scale, b.scale, t),
      alpha: f > last - 1 ? mix(1, 0.4, t) : 1 // בפרק האחרון הגלובוס נהיה רקע שקוף
    };
    if (!current) current = { ...target };

    const nearest = Math.round(f);
    if (nearest !== active) {
      active = nearest;
      dots.forEach((d, k) => d.toggleAttribute('aria-current', k === nearest));
    }
    return true;
  }

  // כל פריים: הגלובוס מתקרב קצת ליעד, כך שהתנועה רכה גם בגלילה מהירה
  function frame() {
    let moving = false;
    for (const key of Object.keys(target)) {
      const diff = target[key] - current[key];
      current[key] += diff * 0.08;
      if (Math.abs(diff) > 0.001) moving = true;
    }
    globe.style.transform = `translate3d(${current.left}vw, ${current.top}vh, 0) translate3d(-50%, -50%, 0) scale(${current.scale})`;
    globe.style.setProperty('--globe-alpha', current.alpha.toFixed(3));
    running = moving;
    if (moving) requestAnimationFrame(frame);
  }

  function onScroll() {
    if (!readScroll()) return;
    if (!running) { running = true; requestAnimationFrame(frame); }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  dots.forEach((d) => d.addEventListener('click', () => scrollToElement(chapters[Number(d.dataset.dot)])));
  story.querySelectorAll('[data-story-goto]').forEach((b) =>
    b.addEventListener('click', () => scrollToElement(document.getElementById(b.dataset.storyGoto))));
  onScroll();
}
