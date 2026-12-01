// ציור העיר באופק: נבחר לפי city_key (העיר מהרשימה, או העיר הקרובה ברדיוס 15 ק"מ).
// מחוץ לרדיוס → אופק כללי. כל ציור הוא קובץ SVG נפרד בתיקייה public/landmarks.
// ה-SVG מוכנס לתוך הדף (ולא כתמונה) כדי ש-CSS יוכל לשנות לו צבעים ביום/לילה/גשם.

const KNOWN = ['tel-aviv', 'jerusalem', 'haifa', 'beer-sheva', 'eilat', 'tiberias', 'ashdod', 'netanya'];
const cache = new Map();

export async function showLandmark(container, cityKey) {
  if (!container) return;
  const name = KNOWN.includes(cityKey) ? cityKey : 'generic';
  container.dataset.city = name;
  try {
    if (!cache.has(name)) {
      const response = await fetch(`/landmarks/${name}.svg`);
      if (!response.ok) throw new Error(String(response.status));
      cache.set(name, await response.text());
    }
    // ייתכן שבינתיים נבחרה עיר אחרת - לא דורסים
    if (container.dataset.city === name) container.innerHTML = cache.get(name);
  } catch {
    container.innerHTML = ''; // בלי ציור - הרקע עדיין עובד
  }
}
