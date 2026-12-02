// עמוד פתיחה: סיור בגלילה עם גלובוס, לפני שנכנסים לנתונים.
// מופיע כשנכנסים לכתובת האתר בלי עמוד מסוים, ואפשר לחזור אליו מעמוד אודות.
import { renderGlobeStory, initGlobeStory } from '../components/globe-story.js';

export function renderWelcome() {
  return renderGlobeStory();
}

export function afterRenderWelcome() {
  initGlobeStory(document.getElementById('app'));
}
