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
    badge: 'ברוכים הבאים', title: 'מזג אוויר וקרינה', subtitle: 'בכל מקום בישראל', align: 'start',
    text: 'האתר מראה את מזג האוויר ואת רמת קרינת ה-UV במיקום שלכם, ואומר בעברית פשוטה איך להתגונן מהשמש היום.',
    actions: [{ label: 'כניסה לאתר', href: '#/', primary: true }, { label: 'גללו לסיור', target: 'chapter-1' }]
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
    actions: [{ label: 'לתחזית עכשיו', href: '#/', primary: true }, { label: 'לקרינת UV', href: '#/uv' }]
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
  return `<section class="story-chapter align-${c.align}" id="chapter-${i}" data-chapter="${i}" aria-label="${c.badge}">
    <div class="card story-card">
      <span class="story-badge">${c.badge}</span>
      ${i === 0 ? '<h1' : '<h2'} class="story-title">${c.title}${c.subtitle ? `<span>${c.subtitle}</span>` : ''}${i === 0 ? '</h1>' : '</h2>'}
      <p class="story-text">${c.text}</p>
      ${features}${actions}
    </div>
  </section>`;
}

export function renderGlobeStory() {
  const dots = CHAPTERS.map((c, i) =>
    `<li><button type="button" class="story-dot" data-dot="${i}" aria-label="מעבר לפרק: ${c.badge}"><span class="story-dot-label">${c.badge}</span></button></li>`
  ).join('');
  return `<div class="story" data-story>
    <div class="story-progress" aria-hidden="true"><span></span></div>
    <div class="story-globe" aria-hidden="true"><div class="globe"></div></div>
    <nav class="story-nav" aria-label="פרקי הסיור"><ul>${dots}</ul></nav>
    ${CHAPTERS.map(renderChapter).join('')}
  </div>`;
}

// מפעיל את הסיור אחרי שהעמוד צויר. מנקה את עצמו כשעוברים לעמוד אחר
export function initGlobeStory(main) {
  const story = main.querySelector('[data-story]');
  if (!story) return;
  const chapters = [...story.querySelectorAll('[data-chapter]')];
  const dots = [...story.querySelectorAll('[data-dot]')];
  const globe = story.querySelector('.story-globe');
  const bar = story.querySelector('.story-progress span');
  let active = -1;
  let ticking = false;

  function update() {
    ticking = false;
    if (!document.body.contains(story)) return window.removeEventListener('scroll', onScroll);
    const box = story.getBoundingClientRect();
    const center = window.innerHeight / 2;
    // התקדמות: 0 בתחילת הסיור, 1 בסופו
    const progress = Math.min(Math.max(-box.top / (box.height - window.innerHeight), 0), 1);
    bar.style.transform = `scaleX(${progress})`;
    story.classList.toggle('in-view', box.top < center && box.bottom > center);

    // הפרק הפעיל: זה שהמרכז שלו הכי קרוב למרכז המסך
    let best = 0;
    let bestDistance = Infinity;
    chapters.forEach((ch, i) => {
      const r = ch.getBoundingClientRect();
      const distance = Math.abs(r.top + r.height / 2 - center);
      if (distance < bestDistance) { bestDistance = distance; best = i; }
    });
    if (best === active) return;
    active = best;
    const p = (window.innerWidth <= 760 ? MOBILE_POSITIONS : POSITIONS)[best];
    globe.style.transform = `translate3d(${p.left}vw, ${p.top}vh, 0) translate3d(-50%, -50%, 0) scale(${p.scale})`;
    globe.classList.toggle('backdrop', best === POSITIONS.length - 1);
    dots.forEach((d, i) => d.toggleAttribute('aria-current', i === best));
  }

  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { active = -1; onScroll(); }, { passive: true });
  dots.forEach((d) => d.addEventListener('click', () => scrollToElement(chapters[Number(d.dataset.dot)])));
  story.querySelectorAll('[data-story-goto]').forEach((b) =>
    b.addEventListener('click', () => scrollToElement(document.getElementById(b.dataset.storyGoto))));
  update();
}
