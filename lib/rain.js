// סף הסתברות הגשם (באחוזים) שממנו נחשב ש"צפוי גשם".
// משותף להמלצת המטרייה (lib/ai/fallback.js) ולשעות הגשם של היום (lib/day.js)
export const RAIN_LIKELY_PROB = 50;

export function isRainLikely(prob) {
  return typeof prob === 'number' && prob >= RAIN_LIKELY_PROB;
}
