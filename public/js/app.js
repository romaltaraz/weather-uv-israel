// נקודת הכניסה של האתר: מצב, ניתוב (hash), טעינת נתונים ומיקום
import { fetchWeather } from './api.js';
import { initialCity, saveCity, requestGps } from './location.js';
import { renderCityHeader, setupCityPicker } from './components/city-header.js';
import { renderNav } from './components/nav.js';
import { initSiteBar } from './components/site-bar.js';
import { initChat } from './components/chat.js';
import { initBotGlobe } from './components/bot-globe.js';
import { initSunscreenTimer } from './components/sunscreen-timer.js';
import { updateBackground } from './background/scene.js';
import { initCardGlow } from './effects.js';
import { animationsOn, animateHeader, animatePage, scrollToTop } from './animations.js';
import { esc } from './format.js';
import { renderHome } from './pages/home.js';
import { renderWeather } from './pages/weather.js';
import { renderUv, afterRenderUv } from './pages/uv.js';
import { renderSubscribe, afterRenderSubscribe } from './pages/subscribe.js';
import { renderAbout } from './pages/about.js';
import { renderWelcome, afterRenderWelcome } from './pages/welcome.js';

const PAGES = {
  // הדף הראשי (דף הנחיתה) הוא עמוד הפתיחה עם הגלובוס
  '/': { render: renderWelcome, after: afterRenderWelcome, title: 'דף ראשי', layout: 'welcome', noData: true },
  '/now': { render: renderHome, title: 'סקירה כללית' },
  '/weather': { render: renderWeather, title: 'מזג אוויר' },
  '/uv': { render: renderUv, after: afterRenderUv, title: 'קרינת UV' },
  // keep: לא לצייר מחדש כשמגיעים נתונים, כדי שלא יימחק מה שכבר הוקלד בטופס
  '/subscribe': { render: renderSubscribe, after: afterRenderSubscribe, title: 'הרשמה למייל הבוקר', layout: 'subscribe', noData: true, keep: true },
  '/about': { render: renderAbout, title: 'אודות', noData: true },
  '/welcome': { render: renderWelcome, after: afterRenderWelcome, title: 'דף ראשי', layout: 'welcome', noData: true } // כתובת ישנה
};

// המצב של האתר
const state = {
  data: null,          // התשובה האחרונה מ-/api/weather
  status: 'loading',   // loading | ready | error
  error: null,
  manualCity: null     // מפתח עיר שהמשתמש בחר, או null
};

// להפעיל אנימציית כניסה ברינדור הבא (מעבר עמוד או עיר חדשה, לא רענון GPS שקט)
let animateNext = true;
// הנתיב של העמוד שמוצג עכשיו
let shownPath = null;

// "#/uv?city=haifa" → { path: '/uv', city: 'haifa' }
function parseHash() {
  const [path, query = ''] = (location.hash.slice(1) || '/').split('?');
  return { path: PAGES[path] ? path : '/', city: new URLSearchParams(query).get('city') };
}

// טוען נתונים. showLoading=false כשכבר מוצגים נתונים (למשל רענון לפי GPS)
async function load(params, { showLoading = true } = {}) {
  if (showLoading || !state.data) {
    animateNext = true;
    state.status = 'loading';
    render();
  }
  const result = await fetchWeather(params);
  if (result.stale) return; // הגיעה בינתיים בקשה חדשה יותר
  if (result.error) {
    // אם יש כבר נתונים ורק רענון ה-GPS נכשל - משאירים את מה שמוצג
    if (state.data && !showLoading) return;
    state.status = 'error';
    state.error = result.error;
  } else {
    state.status = 'ready';
    state.data = result.data;
    state.error = null;
  }
  render();
}

// טעינה ראשונה: עיר ידנית אם יש. אחרת IP מיד, ובמקביל GPS
function startLoading() {
  if (state.manualCity) return load({ city: state.manualCity });
  load({});
  requestGps().then((coords) => {
    if (coords && !state.manualCity) load(coords, { showLoading: false });
  });
}

export function chooseCity(key) {
  state.manualCity = key;
  saveCity(key);
  const { path } = parseHash();
  history.replaceState(null, '', `#${path}${key ? `?city=${key}` : ''}`);
  if (key) load({ city: key });
  else startLoading(); // "המיקום שלי"
}

function render() {
  const { path } = parseHash();
  const page = PAGES[path];
  // בעמוד הפתיחה ובעמוד ההרשמה מסתירים את כותרת העיר ואת הניווט (ב-CSS)
  document.body.dataset.page = page.layout || 'site';
  document.title = `${page.title} · מזג אוויר וקרינת UV`;
  renderNav(document.getElementById('main-nav'), path, state.manualCity);
  const header = document.getElementById('city-header');
  renderCityHeader(header, state.data, state.status);
  animateHeader(header);

  const main = document.getElementById('app');
  if (state.data) {
    document.body.dataset.scene = state.data.current.scene;
    document.body.dataset.day = String(state.data.current.is_day !== false);
    document.body.dataset.uv = state.data.current.is_day === false ? 'none' : (state.data.uv.level_key || 'none');
    updateBackground(state.data);
  }

  if (page.keep && shownPath === path) return;
  shownPath = path;

  if (page.noData) main.innerHTML = page.render(state.data);
  else if (state.status === 'error' && !state.data) main.innerHTML = errorView(state.error);
  else if (!state.data) main.innerHTML = loadingView();
  else main.innerHTML = page.render(state.data);

  if (page.after && (state.data || page.noData)) page.after(state.data);
  if (animateNext && (page.noData || (state.data && state.status === 'ready'))) {
    animateNext = false;
    animatePage(main);
  }
  main.querySelector('[data-retry]')?.addEventListener('click', startLoading);
}

function loadingView() {
  return `<div class="state-view" role="status">
    <div class="loading-cloud" aria-hidden="true"><span></span><span></span><span></span></div>
    <p>טוען את מזג האוויר…</p></div>`;
}

function errorView(message) {
  return `<div class="state-view card" role="alert">
    <h2>אופס, משהו השתבש</h2><p>${esc(message)}</p>
    <button class="btn" data-retry>לנסות שוב</button></div>`;
}

// מעבר בין עמודים: רינדור מחדש עם אנימציה עדינה
function onRouteChange() {
  const { city } = parseHash();
  if (city && city !== state.manualCity) return chooseCity(city);
  animateNext = true;
  scrollToTop();
  render();
  // קוראי מסך: מעבירים את הפוקוס לתוכן העמוד החדש
  document.getElementById('app').focus({ preventScroll: true });
  if (animationsOn) return; // GSAP כבר מנפיש את הכניסה
  const main = document.getElementById('app');
  main.classList.remove('page-enter');
  void main.offsetWidth; // מאפשר להפעיל את האנימציה מחדש
  main.classList.add('page-enter');
}

window.addEventListener('hashchange', onRouteChange);
// "דלג לתוכן": מעביר פוקוס לתוכן בלי לשנות את הכתובת (הכתובת משמשת לניתוב)
document.querySelector('[data-skip]')?.addEventListener('click', (event) => {
  event.preventDefault();
  document.getElementById('app').focus();
});
setupCityPicker(chooseCity);
initSunscreenTimer();
initCardGlow();
initSiteBar();
// הבוט עונה על העיר שמוצגת באתר, אלא אם שואלים אותו על מקום אחר
initBotGlobe().catch(console.error); // בלי התמונה הכפתור נשאר עיגול תכלת עם כיתוב, ועובד
initChat(() => {
  const place = state.data?.location;
  return place ? { name: place.name, lat: place.latitude, lon: place.longitude } : null;
});
state.manualCity = initialCity(parseHash().city);
startLoading();
