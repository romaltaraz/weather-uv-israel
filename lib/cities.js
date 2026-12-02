// רשימת הערים באתר: מפתח באנגלית, שם בעברית וקואורדינטות.
// הרשימה עצמה נמצאת ב-public/js/cities-data.js, כי גם הדפדפן משתמש בה
import { CITIES } from '../public/js/cities-data.js';

export { CITIES };

// עיר ברירת המחדל כשאין שום מידע על המיקום
export const DEFAULT_CITY_KEY = 'tel-aviv';

// מחזיר עיר לפי מפתח, או null אם אין עיר כזו
export function findCity(key) {
  return CITIES.find((city) => city.key === key) || null;
}
