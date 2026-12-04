// בדיקות לרמות UV ולכללי ההגנה
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getUvLevel, getProtectionRules, REAPPLY_RULE, LOW_UV_NOTE, levelRank } from '../lib/uv.js';

test('גבולות רמות UV (על הערך המעוגל)', () => {
  assert.equal(getUvLevel(0).key, 'low');
  assert.equal(getUvLevel(2.4).key, 'low');
  assert.equal(getUvLevel(2.5).key, 'moderate');
  assert.equal(getUvLevel(5).key, 'moderate');
  assert.equal(getUvLevel(6).key, 'high');
  assert.equal(getUvLevel(7.4).key, 'high');
  assert.equal(getUvLevel(8).key, 'very_high');
  assert.equal(getUvLevel(10.4).key, 'very_high');
  assert.equal(getUvLevel(10.5).key, 'extreme');
  assert.equal(getUvLevel(11).key, 'extreme');
  assert.equal(getUvLevel(15).key, 'extreme');
});

test('תוויות בעברית', () => {
  assert.equal(getUvLevel(1).label, 'נמוך');
  assert.equal(getUvLevel(11).label, 'קיצוני');
});

test('ערכים לא תקינים זורקים שגיאה', () => {
  for (const bad of [-1, 21, NaN, Infinity, '5', null, undefined]) {
    assert.throws(() => getUvLevel(bad), RangeError);
  }
});

test('מריחה מחדש רק מרמה בינונית ומעלה', () => {
  const low = getProtectionRules('low');
  assert.ok(!low.includes(REAPPLY_RULE));
  assert.equal(low.at(-1), LOW_UV_NOTE);
  for (const key of ['moderate', 'high', 'very_high', 'extreme']) {
    const rules = getProtectionRules(key);
    assert.ok(rules.length >= 2);
    assert.equal(rules.at(-1), REAPPLY_RULE);
  }
  assert.match(getProtectionRules('moderate').join(' '), /SPF 30/);
  assert.match(getProtectionRules('high').join(' '), /בגדים מגינים/);
  assert.match(getProtectionRules('extreme').join(' '), /להימנע/);
  assert.throws(() => getProtectionRules('unknown'), RangeError);
});

test('סדר הרמות', () => {
  assert.ok(levelRank('extreme') > levelRank('very_high'));
  assert.ok(levelRank('high') > levelRank('moderate'));
});
