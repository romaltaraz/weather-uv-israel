// רשימת הערים הקבועה באתר: מפתח באנגלית, שם בעברית וקואורדינטות
export const CITIES = [
  { key: 'tel-aviv', name: 'תל אביב-יפו', lat: 32.0853, lon: 34.7818 },
  { key: 'jerusalem', name: 'ירושלים', lat: 31.7683, lon: 35.2137 },
  { key: 'haifa', name: 'חיפה', lat: 32.794, lon: 34.9896 },
  { key: 'beer-sheva', name: 'באר שבע', lat: 31.2518, lon: 34.7913 },
  { key: 'eilat', name: 'אילת', lat: 29.5577, lon: 34.9519 },
  { key: 'tiberias', name: 'טבריה', lat: 32.7922, lon: 35.5312 },
  { key: 'ashdod', name: 'אשדוד', lat: 31.8044, lon: 34.6553 },
  { key: 'netanya', name: 'נתניה', lat: 32.3215, lon: 34.8532 }
];

// עיר ברירת המחדל כשאין שום מידע על המיקום
export const DEFAULT_CITY_KEY = 'tel-aviv';

// מחזיר עיר לפי מפתח, או null אם אין עיר כזו
export function findCity(key) {
  return CITIES.find((city) => city.key === key) || null;
}
