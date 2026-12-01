// אפקט עיצובי בלבד: זוהר עדין על כרטיס הזכוכית שעוקב אחרי העכבר.
// קובע את המשתנים --mx / --my על הכרטיס שמתחת לעכבר (ה-CSS ב-base.css).
export function initCardGlow() {
  if (!window.matchMedia('(hover: hover)').matches) return; // בנייד אין עכבר
  document.addEventListener('pointermove', (event) => {
    const card = event.target.closest?.('.card');
    if (!card) return;
    const box = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${event.clientX - box.left}px`);
    card.style.setProperty('--my', `${event.clientY - box.top}px`);
  }, { passive: true });
}
