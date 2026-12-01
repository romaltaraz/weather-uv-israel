// בדיקות לספי עומס חום (NWS)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeHeat } from '../lib/heat.js';

test('אין אזהרה כשטמפרטורת האוויר מתחת ל-27', () => {
  assert.equal(computeHeat(26.9, 40).level_key, null);
  assert.equal(computeHeat(20, 20).level_key, null);
});

test('גבולות הרמות (הגבול התחתון כלול)', () => {
  assert.equal(computeHeat(27, 26.9).level_key, null);
  assert.equal(computeHeat(27, 27).level_key, 'caution');
  assert.equal(computeHeat(30, 31.9).level_key, 'caution');
  assert.equal(computeHeat(30, 32).level_key, 'extreme_caution');
  assert.equal(computeHeat(30, 38.9).level_key, 'extreme_caution');
  assert.equal(computeHeat(35, 39).level_key, 'danger');
  assert.equal(computeHeat(35, 51.5).level_key, 'danger');
  assert.equal(computeHeat(40, 52).level_key, 'extreme_danger');
});

test('תווית וטקסט בעברית עם עצות בטיחות', () => {
  const heat = computeHeat(35, 40);
  assert.equal(heat.label, 'סכנה');
  assert.match(heat.text, /מים/);
  assert.match(heat.text, /צל/);
});

test('נתון חסר = אין אזהרה (לא ממציאים)', () => {
  assert.equal(computeHeat(null, 35).level_key, null);
  assert.equal(computeHeat(30, null).level_key, null);
});
