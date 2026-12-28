// עמוד הרשמה למייל הבוקר: טופס, בדיקה לפני שליחה, ושליחה ל-/api/subscribe (לא ל-n8n ישירות)
import { esc } from '../format.js';
import { uiIcon } from '../icons.js';
import { openPicker } from '../components/city-header.js';
import { CITY_OPTIONS, loadSavedCity } from '../location.js';
import { isValidEmail } from '../email.js';

const SUCCESS = {
  ok: 'נרשמת! המייל הראשון יגיע מחר ב-07:00.',
  updated: 'כבר היית רשום/ה. עדכנו את העיר שלך.',
  reactivated: 'חזרת לרשימה! המייל יגיע מחר ב-07:00.'
};
const GENERAL_ERROR = 'משהו השתבש, נסו שוב בעוד כמה דקות.';
const FIELD_ERRORS = {
  email: 'כתובת המייל לא תקינה. בדקו שהיא כתובה כמו name@example.com',
  city_key: 'צריך לבחור עיר מהרשימה.',
  consent: 'כדי להירשם צריך לאשר קבלת מייל יומי.'
};
const EMPTY_EMAIL = 'צריך למלא כתובת מייל.';

export function renderSubscribe() {
  const saved = loadSavedCity();

  return `<section class="card subscribe">
    <h1>מייל בוקר</h1>
    <p class="subscribe-intro">כל יום ב-07:00 תקבלו למייל סיכום עם הטמפרטורות, מדד ה-UV של היום והמלצות להגנה, לעיר שבחרתם.</p>
    <form id="subscribe-form" novalidate>
      <div class="field">
        <label for="sub-email">כתובת דואר אלקטרוני</label>
        <input id="sub-email" name="email" type="email" dir="ltr" autocomplete="email" maxlength="254" required aria-describedby="sub-email-error">
        ${errorLine('email')}
      </div>
      <div class="field">
        <!-- פותח את אותו חלון בחירת ערים של האתר. הערך שנשלח נשמר בשדה הנסתר -->
        <label id="sub-city-label" for="sub-city_key">עיר</label>
        <button type="button" id="sub-city_key" class="city-field" aria-haspopup="dialog" aria-labelledby="sub-city-label sub-city-name" aria-describedby="sub-city_key-error">
          <span id="sub-city-name">${saved ? esc(cityName(saved)) : 'בחרו עיר'}</span>${uiIcon('chevron', 20)}
        </button>
        <input type="hidden" name="city_key" value="${saved || ''}">
        ${errorLine('city_key')}
      </div>
      <div class="field">
        <label class="consent" for="sub-consent">
          <input id="sub-consent" name="consent" type="checkbox" required aria-describedby="sub-consent-error">
          <span>אני מסכים/ה לקבל מייל יומי.<br>ניתן להסיר את ההרשמה בכל עת דרך הקישור שמופיע בכל מייל.</span>
        </label>
        ${errorLine('consent')}
      </div>
      <!-- שדה נסתר נגד בוטים: אנשים לא רואים אותו ולא מגיעים אליו עם Tab -->
      <div class="visually-hidden" aria-hidden="true">
        <label for="sub-website">אתר</label>
        <input id="sub-website" name="website" type="text" tabindex="-1" autocomplete="off">
      </div>
      <button class="btn" type="submit">הרשמה</button>
    </form>
    <p id="subscribe-result" class="subscribe-result" aria-live="polite" tabindex="-1"></p>
    <p class="small muted">אנחנו שומרים רק את כתובת המייל והעיר שבחרתם, לצורך שליחת המייל היומי בלבד. בכל מייל יש קישור להסרה.</p>
  </section>`;
}

const cityName = (key) => CITY_OPTIONS.find((city) => city.key === key).name;

const errorLine = (field) => `<p class="field-error" id="sub-${field}-error"></p>`;

export function afterRenderSubscribe() {
  const form = document.getElementById('subscribe-form');
  const result = document.getElementById('subscribe-result');
  const button = form.querySelector('button[type="submit"]');

  // מה שרואים ומקבל פוקוס. בעיר זה הכפתור, לא השדה הנסתר
  const fieldElement = (field) => document.getElementById(`sub-${field}`);

  // message ריק = השדה תקין
  function setError(field, message) {
    document.getElementById(`sub-${field}-error`).textContent = message;
    fieldElement(field).setAttribute('aria-invalid', String(Boolean(message)));
  }

  for (const field of Object.keys(FIELD_ERRORS)) {
    form.elements[field].addEventListener('input', () => setError(field, ''));
  }

  // הבחירה כאן היא רק למייל, ולא מחליפה את העיר שמוצגת באתר
  fieldElement('city_key').addEventListener('click', () => openPicker({
    gps: false,
    onChoose: (key) => {
      form.elements.city_key.value = key;
      document.getElementById('sub-city-name').textContent = cityName(key);
      setError('city_key', '');
    }
  }));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    result.textContent = '';
    const input = {
      email: form.elements.email.value.trim(),
      city_key: form.elements.city_key.value,
      consent: form.elements.consent.checked,
      website: form.elements.website.value
    };

    const errors = {
      email: !input.email ? EMPTY_EMAIL : isValidEmail(input.email) ? '' : FIELD_ERRORS.email,
      city_key: input.city_key ? '' : FIELD_ERRORS.city_key,
      consent: input.consent ? '' : FIELD_ERRORS.consent
    };
    for (const [field, message] of Object.entries(errors)) setError(field, message);
    const firstInvalid = Object.keys(errors).find((field) => errors[field]);
    if (firstInvalid) return fieldElement(firstInvalid).focus();

    setLoading(true);
    const reply = await send(input);
    if (!form.isConnected) return; // המשתמש כבר עבר לעמוד אחר
    setLoading(false);

    if (Object.hasOwn(SUCCESS, reply.status)) {
      form.remove();
      result.textContent = SUCCESS[reply.status];
      result.classList.add('is-success');
      result.focus();
    } else if (Object.hasOwn(FIELD_ERRORS, reply.field ?? '')) {
      setError(reply.field, FIELD_ERRORS[reply.field]);
      fieldElement(reply.field).focus();
    } else {
      result.textContent = GENERAL_ERROR; // הטופס נשאר, כדי שאפשר יהיה לנסות שוב
    }
  });

  function setLoading(loading) {
    button.disabled = loading;
    button.textContent = loading ? 'רושמים אותך…' : 'הרשמה';
    form.setAttribute('aria-busy', String(loading));
  }
}

// מחזיר תמיד אובייקט { status, field }. תקלת רשת או תשובה לא מובנת = שגיאה כללית
async function send(input) {
  try {
    const response = await fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input)
    });
    return (await response.json()) || {};
  } catch {
    return {};
  }
}
