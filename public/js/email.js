// בדיקת כתובת מייל. משותף לדפדפן (עמוד ההרשמה) ולשרת (lib/subscribe.js), כמו cities-data.js
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LENGTH = 254;

export function isValidEmail(value) {
  return typeof value === 'string' && value.length <= MAX_LENGTH && EMAIL.test(value);
}
