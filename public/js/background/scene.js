// רקע מונפש מאחורי התוכן. נבחר באופן קבוע (דטרמיניסטי) לפי current.scene, is_day ורמת ה-UV.
// CSS + SVG לשמש, עננים, ירח, כוכבים וערפל. canvas רק לטיפות גשם ופתיתי שלג (particles.js).
import { startParticles, stopParticles } from './particles.js';
import { showLandmark } from './landmarks.js';

// כמה עננים ובאיזה גוון בכל סצנה
const CLOUDS = {
  clear: { count: 2, tone: 'light' },
  partly_cloudy: { count: 4, tone: 'light' },
  overcast: { count: 7, tone: 'grey' },
  fog: { count: 3, tone: 'grey' },
  drizzle: { count: 6, tone: 'grey' },
  rain: { count: 7, tone: 'dark' },
  heavy_rain: { count: 8, tone: 'dark' },
  thunderstorm: { count: 8, tone: 'storm' },
  snow: { count: 6, tone: 'grey' }
};

// סצנות שבהן העננים מסתירים את הירח והכוכבים / את השמש
const HEAVY = ['overcast', 'drizzle', 'rain', 'heavy_rain', 'thunderstorm', 'snow', 'fog'];

const CLOUD_SVG = `<svg viewBox="0 0 200 90" aria-hidden="true"><path d="M40 80h120a30 30 0 0 0 2-60 42 42 0 0 0-80 6 28 28 0 0 0-42 54z"/></svg>`;

// "אקראי" קבוע לפי מספר - כדי שאותה סצנה תיראה תמיד אותו דבר
function seeded(n) {
  const x = Math.sin(n * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function cloudsHtml(scene) {
  const { count, tone } = CLOUDS[scene] || CLOUDS.clear;
  let html = '';
  for (let i = 0; i < count; i++) {
    const top = HEAVY.includes(scene) ? -4 + seeded(i) * 16 : 4 + seeded(i) * 26; // עננים כבדים נמוכים ולמעלה
    const size = 180 + seeded(i + 10) * 220;
    const duration = (scene === 'overcast' ? 160 : 90) + seeded(i + 20) * 80;
    const delay = -seeded(i + 30) * duration; // מתחילים באמצע הדרך כדי שלא יהיה מסך ריק
    html += `<div class="bg-cloud tone-${tone}" style="top:${top}%;width:${size}px;--static-x:${Math.round(seeded(i + 80) * 100)}vw;animation-duration:${duration}s;animation-delay:${delay}s">${CLOUD_SVG}</div>`;
  }
  return html;
}

function starsHtml() {
  let html = '';
  for (let i = 0; i < 70; i++) {
    const size = 1 + seeded(i + 40) * 2;
    html += `<span class="bg-star" style="left:${seeded(i + 50) * 100}%;top:${seeded(i + 60) * 55}%;width:${size}px;height:${size}px;animation-delay:${seeded(i + 70) * 4}s"></span>`;
  }
  return html;
}

const SUN_SVG = `<svg viewBox="0 0 200 200" aria-hidden="true">
  <g class="bg-sun-rays">${Array.from({ length: 12 }, (_, i) =>
    `<rect x="96" y="6" width="8" height="34" rx="4" transform="rotate(${i * 30} 100 100)"/>`).join('')}</g>
  <circle cx="100" cy="100" r="44" class="bg-sun-core"/></svg>`;

const MOON_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="34" fill="#f6efc9"/><circle cx="38" cy="42" r="6" fill="#e6dcae"/>
  <circle cx="60" cy="62" r="4" fill="#e6dcae"/><circle cx="62" cy="36" r="3" fill="#e6dcae"/></svg>`;

let currentKey = null;

// data = התשובה של /api/weather. מצייר מחדש רק אם הסצנה השתנתה
export function updateBackground(data) {
  const sky = document.querySelector('.sky');
  if (!sky || !data) return;
  const scene = data.current.scene || 'clear';
  const isDay = data.current.is_day !== false;
  const key = `${scene}|${isDay}|${data.uv.level_key}|${data.location.city_key}`;
  if (key === currentKey) return;
  currentKey = key;

  const heavy = HEAVY.includes(scene);
  sky.innerHTML = `
    ${isDay ? '<div class="bg-uv-glow"></div><div class="bg-uv-edge"></div>' : ''}
    ${isDay && !heavy ? `<div class="bg-sun">${SUN_SVG}</div>` : ''}
    ${isDay && scene === 'overcast' ? `<div class="bg-sun bg-sun-dim">${SUN_SVG}</div>` : ''}
    ${!isDay && !heavy ? `<div class="bg-stars">${starsHtml()}</div><div class="bg-moon">${MOON_SVG}</div>` : ''}
    <div class="bg-clouds">${cloudsHtml(scene)}</div>
    ${scene === 'fog' ? '<div class="bg-fog f1"></div><div class="bg-fog f2"></div><div class="bg-fog f3"></div>' : ''}
    ${scene === 'thunderstorm' ? '<div class="bg-lightning"></div>' : ''}
    <canvas class="bg-particles"></canvas>
    <div class="bg-horizon" data-landmark></div>`;

  stopParticles();
  const kind = { drizzle: 'drizzle', rain: 'rain', heavy_rain: 'heavy', thunderstorm: 'heavy', snow: 'snow' }[scene];
  if (kind) startParticles(sky.querySelector('.bg-particles'), kind);

  showLandmark(sky.querySelector('[data-landmark]'), data.location.city_key);
}

// עצירת כל האנימציות כשהלשונית מוסתרת (חוסך סוללה)
document.addEventListener('visibilitychange', () => {
  document.body.classList.toggle('bg-paused', document.hidden);
});
