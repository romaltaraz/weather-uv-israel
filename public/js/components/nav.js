// ניווט ראשי. הקישורים שומרים את העיר שנבחרה ב-URL כדי שלא תאבד במעבר בין עמודים
import { uiIcon } from '../icons.js';

const LINKS = [
  { path: '/now', label: 'סקירה כללית', icon: 'home' },
  { path: '/weather', label: 'מזג אוויר', icon: 'weather' },
  { path: '/uv', label: 'קרינת UV', icon: 'uv' },
  { path: '/subscribe', label: 'מייל בוקר', icon: 'mail' }
  // אודות לא בתפריט: מגיעים אליו מעמוד הפתיחה
];

export function renderNav(nav, currentPath, cityKey) {
  const query = cityKey ? `?city=${cityKey}` : '';
  nav.innerHTML = LINKS.map((link) => `
    <a class="nav-link" href="#${link.path}${query}" ${link.path === currentPath ? 'aria-current="page"' : ''}>
      ${uiIcon(link.icon)}<span>${link.label}</span>
    </a>`).join('');
}
