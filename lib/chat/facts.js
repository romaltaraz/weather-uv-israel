// העובדות לתשובה: כל החישובים וההחלטות של הבוט, בקוד קבוע ובלי AI.
// סיכום היום, רמות ה-UV, שעות ההגנה והגשם מגיעים מהכללים של האתר, ולכן הבוט והאתר מציגים אותם מספרים.
import { computeDay } from '../day.js';
import { getUvLevel, getProtectionRules } from '../uv.js';
import { hoursOfDate } from '../uv-peak.js';
import { isRainLikely } from '../rain.js';
import { weekdayName } from '../date-he.js';
import { hasSea, noSeaNote } from './sea.js';

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const round = (value) => (isNumber(value) ? Math.round(value) : null);
const round1 = (value) => (isNumber(value) ? Math.round(value * 10) / 10 : null);
const maxOf = (values) => { const known = values.filter(isNumber); return known.length ? Math.max(...known) : null; };
const minOf = (values) => { const known = values.filter(isNumber); return known.length ? Math.min(...known) : null; };
const clock = (hour) => `${String(hour).padStart(2, '0')}:00`;
const uvLabel = (uv) => (isNumber(uv) ? getUvLevel(uv).label : null);

const STRONG_GUST_KMH = 50;
const DISCLAIMER = 'ההמלצות כלליות לתכנון ואינן ייעוץ רפואי.';

// [10, 11, 12, 15] → "10:00–13:00, 15:00–16:00"
export function toRanges(hours) {
  const ranges = [];
  for (const hour of hours) {
    const current = ranges.at(-1);
    if (current && current.end === hour) current.end = hour + 1;
    else ranges.push({ start: hour, end: hour + 1 });
  }
  return ranges.length ? ranges.map(({ start, end }) => `${clock(start)}–${clock(end)}`).join(', ') : null;
}

// פרופיל לכל פעילות: טווח "מרגיש כמו" נעים, מתי חם מדי, רגישות ל-UV, וספי גשם ורוח
const PROFILES = {
  running: { name: 'ריצה', feels: [8, 22], hot: 28, sunny: false, rain: 30, wind: 30, gust: 45 },
  outdoor_sport: { name: 'ספורט בחוץ', feels: [10, 24], hot: 29, sunny: false, rain: 30, wind: 30, gust: 45 },
  walking: { name: 'הליכה', feels: [12, 26], hot: 31, sunny: false, rain: 35, wind: 35, gust: 50 },
  cycling: { name: 'רכיבה על אופניים', feels: [10, 25], hot: 30, sunny: false, rain: 25, wind: 22, gust: 38 },
  beach: { name: 'ים', feels: [24, 32], coldStep: 8, hot: 36, sunny: true, rain: 20, wind: 28, gust: 40 },
  picnic: { name: 'פיקניק', feels: [16, 28], hot: 32, sunny: false, rain: 20, wind: 25, gust: 40 },
  general: { name: 'פעילות בחוץ', feels: [14, 27], hot: 31, sunny: false, rain: 30, wind: 30, gust: 45 }
};

// ציון 0–100 לשעה אחת, עם הסיבות להורדה
export function scoreHour(row, profile) {
  let score = 100;
  const reasons = [];
  const lower = (points, reason) => { score -= points; reasons.push(reason); };

  if ([row.feels, row.uv, row.rain_prob, row.wind].some((value) => value === null)) lower(30, 'חסרים נתונים');
  if (row.feels !== null) {
    const [low, high] = profile.feels;
    if (row.feels < low) {
      const step = profile.coldStep ?? 4; // בים קור מפריע יותר
      lower(Math.min(step * 10, (low - row.feels) * step), 'קריר');
    }
    if (row.feels > high) lower(Math.min(60, (row.feels - high) * 6), row.feels >= profile.hot ? 'חם מדי' : 'חם');
  }
  const uv = round(row.uv) ?? 0;
  if (uv >= 8) lower(40, 'UV גבוה מאוד');
  else if (uv >= 6) lower(profile.sunny ? 15 : 25, 'UV גבוה');
  else if (uv >= 3 && !profile.sunny) lower(10, 'UV בינוני');
  if (row.rain_prob !== null && row.rain_prob >= profile.rain) lower(Math.min(50, row.rain_prob - profile.rain + 20), 'סיכוי לגשם');
  if (row.rain_mm !== null && row.rain_mm >= 0.5) lower(15, 'משקעים');
  if (row.wind !== null && row.wind >= profile.wind) lower(20, 'רוח חזקה');
  if (row.gust !== null && row.gust >= profile.gust) lower(15, 'משבי רוח');
  if (!row.is_day) lower(5, 'חשוך');
  return { score: Math.max(0, Math.round(score)), reasons };
}

const scoreLabel = (score) => (score >= 80 ? 'מצוין' : score >= 60 ? 'טוב' : score >= 40 ? 'אפשרי עם הסתייגות' : 'לא מומלץ');

// החלון הטוב ביותר, באורך שעתיים רצופות (או שעה אחת אם אין המשך)
function bestWindow(rows, profile) {
  const scored = rows.map((row) => ({ ...row, ...scoreHour(row, profile) }));
  let best = null;
  scored.forEach((row, i) => {
    const next = scored[i + 1];
    const pair = next && next.hour === row.hour + 1 ? [row, next] : [row];
    const score = pair.reduce((sum, { score: points }) => sum + points, 0) / pair.length;
    if (!best || score > best.score) best = { pair, score };
  });
  if (!best) return { best: null, scored };
  const { pair, score } = best;
  return { scored, best: { pair, score: Math.round(score), window: `${clock(pair[0].hour)}–${clock(pair.at(-1).hour + 1)}`, label: scoreLabel(score) } };
}

// השעות של יום אחד. להיום: רק מהשעה הנוכחית והלאה
function hoursOf(weather, daily) {
  const now = weather.current.time;
  return hoursOfDate(weather.hourly, daily.date)
    .filter((row) => row.time.slice(0, 13) >= now.slice(0, 13))
    .map((row) => ({
      hour: Number(row.time.slice(11, 13)),
      temp: round1(row.temperature_c), feels: round1(row.feels_like_c), uv: round1(row.uv_index),
      rain_prob: round(row.rain_prob), rain_mm: round1(row.rain_mm), wind: round(row.wind_kmh), gust: round(row.gust_kmh),
      is_day: Boolean(daily.sunrise && daily.sunset && row.time >= daily.sunrise && row.time <= daily.sunset)
    }));
}

// השעות שבודקים לפעילות: טווח שביקשו, שעות אור לים, ואחרת 06:00–22:00. שעה שכבר התחילה לא נכללת
function activityHours(rows, { activity, time_from: from, time_to: to }, isToday, nowHour) {
  const future = rows.filter((row) => !isToday || row.hour > nowHour);
  if (from !== null || to !== null) return future.filter((row) => row.hour >= (from ?? 0) && row.hour <= (to ?? 23));
  if (activity === 'beach') return future.filter((row) => row.is_day);
  return future.filter((row) => row.hour >= 6 && row.hour <= 21);
}

const dayName = (index, date) => ['היום', 'מחר', 'מחרתיים'][index] || `ב${weekdayName(date)}`;

// weather = הנתונים של האתר, place = { name }, request = מה ביקשו (מ-understand.js)
// מחזיר { facts, fallback }: העובדות למודל, וטקסט מוכן למקרה שהניסוח נכשל
export function buildFacts({ weather, place, request }) {
  const base = {
    place: place.name, has_sea: hasSea(place), intent: request.intent, city_saved: request.save_city === true, missing: [], notes: [], warnings: []
  };
  const daily = weather?.daily[request.day_offset];
  if (!daily) return noData(base);

  const { notes, warnings, missing } = base;
  if (request.day_out_of_range) notes.push('התחזית זמינה רק ל-7 הימים הקרובים, לכן הוצג היום האחרון בטווח.');
  if (request.day_past) notes.push('אין נתונים על ימים שעברו, אפשר לשאול על היום ועל 6 הימים הבאים. לכן מוצגת התחזית להיום.');

  if (request.activity === 'beach') {
    if (base.has_sea === false) notes.push(noSeaNote(place));
    if (base.has_sea === null) notes.push('לא בדקתי אם יש חוף ים במקום הזה, ההמלצה היא לפי מזג האוויר בלבד.');
    if (place.name === 'טבריה') notes.push('בטבריה הכוונה לכנרת.');
  }

  const isToday = request.day_offset === 0;
  const nowTime = weather.current.time.slice(11, 16);
  const nowHour = Number(nowTime.slice(0, 2));
  const day = computeDay(weather, daily.date);
  const rows = hoursOf(weather, daily);
  const allDay = hoursOfDate(weather.hourly, daily.date);
  if (rows.length === 0) notes.push('אין תחזית לפי שעות ליום הזה.');

  const facts = {
    data_ok: true, ...base,
    date: daily.date, day_label: dayName(request.day_offset, daily.date), weekday: day.weekday, local_time: isToday ? nowTime : null,
    day_summary: {
      condition: day.condition, temp_min: round1(day.temp_min_c), temp_max: round1(day.temp_max_c),
      feels_max: round1(day.feels_like_max_c), rain_prob_max: round(day.rain_prob_max),
      wind_max_kmh: round(maxOf(allDay.map((row) => row.wind_kmh))), gust_max_kmh: round(maxOf(allDay.map((row) => row.gust_kmh))),
      sunrise: daily.sunrise?.slice(11, 16) ?? null, sunset: daily.sunset?.slice(11, 16) ?? null
    }
  };
  const summary = facts.day_summary;
  for (const [key, label] of [['temp_max', 'טמפרטורה'], ['rain_prob_max', 'סיכוי לגשם'], ['wind_max_kmh', 'רוח']]) {
    if (summary[key] === null) missing.push(label);
  }
  if (day.uv_max === null) missing.push('מדד UV');

  facts.uv = uvFacts({ weather, day, rows, isToday, nowTime, notes });

  const known = rows.filter((row) => row.temp !== null);
  if (known.length) {
    const coldest = known.reduce((a, b) => (b.temp < a.temp ? b : a));
    const warmest = known.reduce((a, b) => (b.temp > a.temp ? b : a));
    facts.extremes = {
      scope: isToday ? 'השעות שנשארו היום' : 'כל היום',
      coldest: { hour: clock(coldest.hour), temp: coldest.temp }, warmest: { hour: clock(warmest.hour), temp: warmest.temp }
    };
  }
  facts.rain_hours = toRanges(rows.filter((row) => isRainLikely(row.rain_prob)).map((row) => row.hour));

  warnings.push(...day.warnings.map((warning) => warning.title));
  if (isRainLikely(day.rain_prob_max)) warnings.push(`סיכוי גבוה לגשם (${summary.rain_prob_max}%)`);
  if (summary.gust_max_kmh >= STRONG_GUST_KMH) warnings.push(`משבי רוח חזקים (עד ${summary.gust_max_kmh} קמ"ש)`);

  // שאלה על חלק מהיום, למשל "אחר הצהריים"
  const { time_from: from, time_to: to } = request;
  const inRange = rows.filter((row) => row.hour >= (from ?? 0) && row.hour <= (to ?? 23));
  if ((from !== null || to !== null) && inRange.length) {
    const uvMax = maxOf(inRange.map((row) => row.uv));
    facts.requested_range = {
      hours: `${clock(inRange[0].hour)}–${clock(inRange.at(-1).hour + 1)}`,
      temp_min: minOf(inRange.map((row) => row.temp)), temp_max: maxOf(inRange.map((row) => row.temp)),
      rain_prob_max: maxOf(inRange.map((row) => row.rain_prob)), uv_max: uvMax, uv_category: uvLabel(uvMax)
    };
  }

  if (request.intent === 'activity') facts.activity = activityFacts({ rows, request, isToday, nowHour });
  if (request.days > 1) {
    addDays({ facts, weather, request, nowHour });
    return { facts, fallback: daysText(facts) };
  }

  const step = request.intent === 'forecast' ? 3 : 2;
  facts.hourly_brief = rows
    .filter((row, i) => (request.intent === 'uv' ? row.uv >= 1 : i % step === 0))
    .slice(0, 12)
    .map(({ hour, temp, feels, rain_prob, wind, uv }) => ({ hour: clock(hour), temp, feels, rain_prob, wind, uv }));
  return { facts, fallback: dayText(facts) };
}

function noData(base) {
  return {
    facts: { data_ok: false, ...base },
    fallback: `⚠️ אין כרגע תחזית עבור ${base.place}.\nכדי לא לתת מידע לא מדויק אני לא מנחש. נסו שוב בעוד כמה דקות 🙏`
  };
}

function uvFacts({ weather, day, rows, isToday, nowTime, notes }) {
  // להיום ההמלצה היא לפי השעות שנשארו, ולא לפי שיא שאולי כבר עבר
  const rest = isToday ? maxOf([weather.current.uv_index, ...rows.map((row) => row.uv)]) : null;
  const forAdvice = isToday ? rest : day.uv_max;
  const needed = isNumber(forAdvice) ? Math.round(forAdvice) >= 3 : null;
  const windows = day.protection_windows.filter((window) => !isToday || window.to >= nowTime);
  if (isToday && needed === false && Math.round(day.uv_max ?? 0) >= 3) {
    notes.push(`שעות ה-UV הגבוה של היום כבר עברו. בשעות שנשארו ה-UV עד ${round1(rest)} (${uvLabel(rest)}), ואין צורך בהגנה מיוחדת.`);
  }
  return {
    max: round1(day.uv_max), max_hour: day.uv_max_hour, max_category: uvLabel(day.uv_max),
    now: isToday ? round1(weather.current.uv_index) : null, now_category: isToday ? uvLabel(weather.current.uv_index) : null,
    protection_hours: windows.length ? windows.map(({ from, to }) => (from === to ? from : `${from}–${to}`)).join(', ') : null,
    rest_of_day_max: round1(rest), rest_of_day_category: uvLabel(rest),
    sunscreen_needed: needed,
    guidance: isNumber(forAdvice) ? getProtectionRules(getUvLevel(forAdvice).key).join(' ') : null
  };
}

function activityFacts({ rows, request, isToday, nowHour }) {
  const profile = PROFILES[request.activity] || PROFILES.general;
  const name = request.activity_he || profile.name;
  const { best, scored } = bestWindow(activityHours(rows, request, isToday, nowHour), profile);
  if (!best) return { name, best_window: null, label: null, note: 'לא נשארו שעות מתאימות לבדיקה ביום הזה.' };
  const afterDark = best.pair.some((row) => !row.is_day);
  return {
    name, best_window: best.window, best_score: best.score, label: best.label,
    best_window_conditions: best.pair.map(({ hour, feels, uv, rain_prob, wind }) => ({ hour: clock(hour), feels, uv, rain_prob, wind })),
    best_window_issues: [...new Set(best.pair.flatMap((row) => row.reasons))],
    hours_to_avoid: toRanges(scored.filter((row) => row.score < 40).map((row) => row.hour)),
    all_hours_poor: best.score < 40,
    after_dark: afterDark,
    dark_tip: afterDark ? 'חשוך בשעות האלה, כדאי ביגוד זוהר או פנס ומסלול מואר.' : null
  };
}

function addDays({ facts, weather, request, nowHour }) {
  const profile = PROFILES[request.activity] || PROFILES.general;
  const days = weather.daily.slice(request.day_offset, request.day_offset + request.days);
  facts.multi_day = days.map((daily, i) => {
    const index = request.day_offset + i;
    const day = computeDay(weather, daily.date);
    const item = {
      day: dayName(index, daily.date), date: daily.date, condition: day.condition,
      temp_min: round1(day.temp_min_c), temp_max: round1(day.temp_max_c), rain_prob_max: round(day.rain_prob_max),
      uv_max: round1(day.uv_max), uv_category: uvLabel(day.uv_max)
    };
    if (request.intent === 'activity') {
      const { best } = bestWindow(activityHours(hoursOf(weather, daily), request, index === 0, nowHour), profile);
      Object.assign(item, { best_window: best?.window ?? null, best_score: best?.score ?? null, label: best?.label ?? null });
    }
    return item;
  });
  if (request.days_cut || days.length < request.days) {
    facts.notes.push(`התחזית זמינה רק עד ${facts.multi_day.at(-1).day} (${days.length} ימים).`);
  }
  if (request.intent !== 'activity') return;
  delete facts.activity; // לא היום הראשון בלבד, אלא היום הטוב ביותר
  const top = facts.multi_day.filter((item) => item.best_score !== null).sort((a, b) => b.best_score - a.best_score)[0];
  facts.best_day = top && top.best_score >= 40 ? { day: top.day, date: top.date, window: top.best_window, label: top.label } : null;
  if (!facts.best_day) facts.notes.push('אין בימים האלה שעות שמתאימות לפעילות.');
}

const show = (value, unit = '') => (value === null || value === undefined ? 'אין נתון' : `${value}${unit}`);

function dayText({ place, day_label: label, weekday, day_summary: day, uv, activity, rain_hours: rain, requested_range: range, missing, notes }) {
  return [
    `📍 ${place} – ${label}${label.includes(weekday) ? '' : ` (${weekday})`}`,
    `🌡️ ${show(day.temp_min, '°')}–${show(day.temp_max, '°')} | תחושה עד ${show(day.feels_max, '°')}`,
    `🌧️ סיכוי לגשם: ${show(day.rain_prob_max, '%')} | 💨 רוח עד ${show(day.wind_max_kmh, ' קמ"ש')}`,
    `🔆 UV מקסימלי: ${show(uv.max)}${uv.max_category ? ` (${uv.max_category})` : ''}`,
    range && `🕒 בשעות ${range.hours}: ${show(range.temp_min, '°')}–${show(range.temp_max, '°')}, UV עד ${show(range.uv_max)}`,
    uv.protection_hours && `🧴 שעות שבהן מומלצת הגנה: ${uv.protection_hours}`,
    activity && (!activity.best_window ? `🏃 ${activity.name}: ${activity.note}`
      : activity.all_hours_poor ? `🏃 ${activity.name}: ${label} פחות מתאים, כדאי לבדוק יום אחר`
        : `🏃 ${activity.name}: החלון המומלץ ${activity.best_window} (${activity.label})${activity.after_dark ? ` 🌙 ${activity.dark_tip}` : ''}`),
    rain && `☔ שעות עם סיכוי לגשם: ${rain}`,
    missing.length > 0 && `⚠️ חסרים נתונים: ${missing.join(', ')}`,
    ...notes.map((note) => `ℹ️ ${note}`),
    DISCLAIMER
  ].filter(Boolean).join('\n');
}

function daysText({ place, multi_day: days, best_day: best, notes }) {
  return [
    `📍 ${place} – תחזית ל-${days.length} ימים`,
    ...days.map((day) => `• ${day.day}: ${show(day.temp_min, '°')}–${show(day.temp_max, '°')} | 🌧️ ${show(day.rain_prob_max, '%')} | 🔆 UV ${show(day.uv_max)}` +
      (day.best_window ? ` | 🏃 ${day.best_window} (${day.label})` : '')),
    best && `✅ היום הכי מתאים: ${best.day}, ${best.window}`,
    ...notes.map((note) => `ℹ️ ${note}`),
    DISCLAIMER
  ].filter(Boolean).join('\n');
}
