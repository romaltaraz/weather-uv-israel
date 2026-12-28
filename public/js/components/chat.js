// חלון הצ'אט עם הבוט, בתוך האתר. נפתח מהכפתור הצף (או מכל כפתור עם data-open-chat) בכל העמודים.
// השאלות נשלחות ל-/api/chat (לא ל-n8n ישירות). השיחה נשמרת רק עד שסוגרים את הלשונית.
import { MAX_MESSAGE_LENGTH } from '../chat-config.js';

const STORAGE_KEY = 'bot-chat';
const MAX_SAVED = 40;
const TIMEOUT_MS = 50000;

const WELCOME = 'שלום! 👋 אני WeatherWise.\nאפשר לשאול אותי על מזג האוויר, על קרינת ה-UV ומתי כדאי לצאת החוצה.';
const MENU = [
  { label: '🌤️ תחזית להיום', message: 'מה התחזית להיום?', action: 'menu_forecast' },
  { label: '☀️ מדד UV', message: 'מה מדד ה-UV היום והאם צריך קרם הגנה?', action: 'menu_uv' },
  { label: '🏃 פעילות בחוץ', message: 'מתי הכי כדאי היום לצאת לפעילות בחוץ?', action: 'menu_activity' }
];
const CITIES = ['תל אביב', 'ירושלים', 'חיפה', 'באר שבע', 'אילת'].map((name) => ({ label: name, message: name }));
const ERRORS = {
  rate: 'נשלחו הרבה שאלות ברצף. נסו שוב בעוד דקה.',
  message: `השאלה ארוכה מדי. אפשר לכתוב עד ${MAX_MESSAGE_LENGTH} תווים.`,
  general: 'הבוט לא זמין כרגע. נסו שוב בעוד כמה דקות.'
};

// getPlace() מחזירה את המיקום שמוצג באתר: { name, lat, lon } או null
export function initChat(getPlace) {
  const panel = document.getElementById('bot-chat');
  const opener = document.getElementById('bot-open');
  const log = panel.querySelector('.chat-log');
  const chips = panel.querySelector('.chat-chips');
  const form = panel.querySelector('form');
  const input = form.elements.message;
  const sendButton = form.querySelector('button');
  const saved = load();
  let busy = false;
  let lastFocus = opener;

  input.maxLength = MAX_MESSAGE_LENGTH;
  addBubble('bot', WELCOME);
  saved.messages.forEach(({ from, text }) => addBubble(from, text));
  showChips(MENU);

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-open-chat]');
    if (!trigger) return;
    lastFocus = trigger;
    open();
  });
  panel.querySelector('.chat-close').addEventListener('click', close);
  panel.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    send({ message: input.value.trim() });
  });

  function open() {
    panel.hidden = false;
    document.body.classList.add('chat-open');
    opener.setAttribute('aria-expanded', 'true');
    log.scrollTop = log.scrollHeight;
    input.focus({ preventScroll: true });
  }

  function close() {
    panel.hidden = true;
    document.body.classList.remove('chat-open');
    opener.setAttribute('aria-expanded', 'false');
    (lastFocus.isConnected ? lastFocus : opener).focus({ preventScroll: true });
  }

  async function send({ message, action }) {
    if (!message || busy) return;
    setBusy(true);
    input.value = '';
    addBubble('user', message);
    const typing = addTyping();
    const result = await ask({ session_id: saved.id, message, action, place: getPlace() });
    typing.remove();
    setBusy(false);

    if (result.reply) {
      const bubble = addBubble('bot', result.reply);
      // תשובה ארוכה: מראים את ההתחלה שלה, לא את הסוף
      log.scrollTop = Math.min(log.scrollHeight, bubble.offsetTop - 12);
      saved.messages = [...saved.messages, { from: 'user', text: message }, { from: 'bot', text: result.reply }].slice(-MAX_SAVED);
      store(saved);
      showChips(result.ask_city ? CITIES : MENU);
    } else {
      addBubble('error', ERRORS[result.error] || ERRORS.general);
      if (!action && !input.value) input.value = message; // כדי שאפשר יהיה לשלוח שוב בלי להקליד
    }
    if (!panel.hidden && (document.activeElement === document.body || panel.contains(document.activeElement))) {
      input.focus({ preventScroll: true });
    }
  }

  function setBusy(value) {
    busy = value;
    sendButton.disabled = value;
    chips.querySelectorAll('button').forEach((button) => { button.disabled = value; });
  }

  // textContent ולא innerHTML: גם השאלה וגם תשובת ה-AI מוצגות כטקסט בלבד
  function addBubble(from, text) {
    const bubble = document.createElement('p');
    bubble.className = `chat-bubble is-${from}`;
    bubble.dir = 'auto';
    // תו נסתר סביב המקף, כדי שטווח שעות (11:00–14:00) לא יישבר בין שתי שורות
    bubble.textContent = text.replace(/(\d°?)–(?=\d)/g, '$1\u2060–\u2060');
    log.append(bubble);
    log.scrollTop = log.scrollHeight;
    return bubble;
  }

  function addTyping() {
    const bubble = addBubble('bot', '');
    bubble.classList.add('is-typing');
    bubble.innerHTML = '<span class="visually-hidden">הבוט בודק…</span><i></i><i></i><i></i>';
    return bubble;
  }

  function showChips(options) {
    chips.replaceChildren(...options.map((option) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option.label;
      button.addEventListener('click', () => send(option));
      return button;
    }));
  }
}

// מחזיר { reply, ask_city } או { error }
async function ask(body) {
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    return (await response.json()) || {};
  } catch {
    return {};
  }
}

// sessionStorage יכול להיות חסום (גלישה פרטית). אז השיחה פשוט לא נשמרת ברענון
function load() {
  try {
    const value = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (typeof value?.id === 'string' && Array.isArray(value.messages)) return value;
  } catch { /* מתחילים שיחה חדשה */ }
  return { id: newId(), messages: [] };
}

function store(value) {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch { /* לא חובה */ }
}

// crypto.randomUUID לא קיים בדפדפנים ישנים
function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const hex = [...crypto.getRandomValues(new Uint8Array(16))].map((n) => n.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}
