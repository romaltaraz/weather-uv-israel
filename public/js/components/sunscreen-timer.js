// טיימר למריחה חוזרת של קרם הגנה (ברירת מחדל: שעתיים)
// זמן הסיום נשמר ב-localStorage, כך שרענון הדף לא מאפס אותו.
// כשהזמן נגמר: התראת דפדפן (אם ניתנה הרשאה), אחרת תזכורת בתוך הדף.

const KEY = 'weather-uv:sunscreen-ends-at';
const DURATION_MS = 2 * 60 * 60 * 1000;
const NOTE = 'זו תזכורת כללית ולא חישוב רפואי. ייתכן שצריך למרוח שוב מוקדם יותר אחרי שחייה, הזעה או ניגוב במגבת.';

function readEnd() {
  try {
    const value = Number(localStorage.getItem(KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function writeEnd(value) {
  try {
    if (value) localStorage.setItem(KEY, String(value));
    else localStorage.removeItem(KEY);
  } catch {
    // אין אחסון - הטיימר יעבוד עד רענון הדף
  }
}

let memoryEnd = null; // גיבוי כשאין localStorage
const getEnd = () => readEnd() ?? memoryEnd;

function setEnd(value) {
  memoryEnd = value;
  writeEnd(value);
}

function format(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function renderSunscreenTimer() {
  return `<section class="card timer-card" id="sunscreen-timer">
    <h2>תזכורת למריחה חוזרת של קרם הגנה</h2>
    <p class="muted small">אחרי שמרחתם קרם הגנה, לחצו "התחלה". נזכיר לכם בעוד שעתיים.</p>
    <div class="timer-display" data-timer-display aria-live="off">2:00:00</div>
    <div class="timer-buttons">
      <button class="btn" data-timer-start>התחלה</button>
      <button class="btn btn-ghost" data-timer-reset>איפוס</button>
    </div>
    <p class="small muted">${NOTE}</p>
  </section>`;
}

// מחבר את הכפתורים אחרי שהעמוד צויר
export function bindSunscreenTimer(root) {
  const card = root.querySelector('#sunscreen-timer');
  if (!card) return;
  card.querySelector('[data-timer-start]').addEventListener('click', async () => {
    // מבקשים הרשאה להתראות רק עכשיו, כשהמשתמש לחץ
    if ('Notification' in window && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch { /* לא נתמך */ }
    }
    setEnd(Date.now() + DURATION_MS);
    updateDisplay();
  });
  card.querySelector('[data-timer-reset]').addEventListener('click', () => {
    setEnd(null);
    updateDisplay();
  });
  updateDisplay();
}

function updateDisplay() {
  const display = document.querySelector('[data-timer-display]');
  const start = document.querySelector('[data-timer-start]');
  if (!display) return;
  const end = getEnd();
  display.textContent = end ? format(end - Date.now()) : '2:00:00';
  display.classList.toggle('running', Boolean(end));
  if (start) start.textContent = end ? 'התחלה מחדש' : 'התחלה';
}

function remind() {
  const text = 'הגיע הזמן למרוח שוב קרם הגנה.';
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification('תזכורת קרם הגנה', { body: text });
      return;
    } catch { /* בחלק מהניידים אין התראות מהדף - עוברים לתזכורת בדף */ }
  }
  const toast = document.getElementById('toast');
  toast.textContent = `☀️ ${text}`;
  toast.hidden = false;
  setTimeout(() => { toast.hidden = true; }, 15000);
}

// בדיקה כל שנייה, בכל העמודים (כדי שהתזכורת תגיע גם אם עברתם עמוד)
export function initSunscreenTimer() {
  setInterval(() => {
    const end = getEnd();
    if (end && Date.now() >= end) {
      setEnd(null);
      remind();
    }
    if (!document.hidden) updateDisplay();
  }, 1000);
}
