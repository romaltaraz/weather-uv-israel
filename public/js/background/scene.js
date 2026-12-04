// רקע מונפש מאחורי התוכן. נבחר באופן קבוע (דטרמיניסטי) לפי current.scene ו-is_day.
// הצבעים עצמם מגיעים מ-CSS (base.css) לפי data-scene / data-day / data-uv על ה-body.
// canvas רק לטיפות גשם ופתיתי שלג (particles.js).
import { startParticles, stopParticles } from './particles.js';
import { startCloudscape, stopCloudscape } from './cloudscape.js';

// סצנות שבהן העננים מסתירים את הכוכבים
const HEAVY = ['overcast', 'drizzle', 'rain', 'heavy_rain', 'thunderstorm', 'snow', 'fog'];

// "אקראי" קבוע לפי מספר - כדי שאותה סצנה תיראה תמיד אותו דבר
function seeded(n) {
  const x = Math.sin(n * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function starsHtml() {
  let html = '';
  for (let i = 0; i < 45; i++) {
    const size = 1 + seeded(i + 40) * 1.6;
    html += `<span class="bg-star" style="left:${seeded(i + 50) * 100}%;top:${seeded(i + 60) * 60}%;width:${size}px;height:${size}px;animation-delay:${seeded(i + 70) * 5}s"></span>`;
  }
  return html;
}

let currentKey = null;

// data = התשובה של /api/weather. מצייר מחדש רק אם הסצנה השתנתה
export function updateBackground(data) {
  const sky = document.querySelector('.sky');
  if (!sky || !data) return;
  const scene = data.current.scene || 'clear';
  const isDay = data.current.is_day !== false;
  const key = `${scene}|${isDay}`;
  if (key === currentKey) return;
  currentKey = key;

  // ביום: עננים מונפשים במקום כדורי הצבע. בלילה: כמו קודם
  sky.innerHTML = `
    ${isDay ? '<canvas class="bg-clouds"></canvas>' : '<div class="bg-orb o1"></div><div class="bg-orb o2"></div><div class="bg-orb o3"></div>'}
    ${!isDay && !HEAVY.includes(scene) ? `<div class="bg-stars">${starsHtml()}</div>` : ''}
    ${scene === 'fog' ? '<div class="bg-haze"></div>' : ''}
    ${scene === 'thunderstorm' ? '<div class="bg-lightning"></div>' : ''}
    <canvas class="bg-particles"></canvas>`;

  stopCloudscape();
  if (isDay) startCloudscape(sky.querySelector('.bg-clouds'), { grey: HEAVY.includes(scene) });

  stopParticles();
  const kind = { drizzle: 'drizzle', rain: 'rain', heavy_rain: 'heavy', thunderstorm: 'heavy', snow: 'snow' }[scene];
  if (kind) startParticles(sky.querySelector('.bg-particles'), kind);
}

// עצירת כל האנימציות כשהלשונית מוסתרת (חוסך סוללה)
document.addEventListener('visibilitychange', () => {
  document.body.classList.toggle('bg-paused', document.hidden);
});
