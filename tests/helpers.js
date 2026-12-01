// עזרים לבדיקות: תשובת Open-Meteo מדומה (במבנה האמיתי), והחלפת fetch
// הערכים כאן מומצאים - מותר רק בבדיקות, לא באתר עצמו.

// בונה תשובה גולמית של Open-Meteo: אתמול + 7 ימים, 24 שעות לכל יום
export function makeOpenMeteoResponse({
  today = '2026-07-15', now = '12:15', uvPeak = 9, temp = 30, feels = 33,
  weatherCode = 0, isDay = 1, yesterdayTempOffset = -2
} = {}) {
  const days = [];
  const [y, m, d] = today.split('-').map(Number);
  for (let i = -1; i < 7; i++) {
    days.push(new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10));
  }
  const hourly = {
    time: [], temperature_2m: [], apparent_temperature: [], uv_index: [],
    precipitation_probability: [], weather_code: [], wind_speed_10m: [], relative_humidity_2m: []
  };
  days.forEach((day, dayIndex) => {
    const offset = dayIndex === 0 ? yesterdayTempOffset : 0;
    for (let h = 0; h < 24; h++) {
      hourly.time.push(`${day}T${String(h).padStart(2, '0')}:00`);
      hourly.temperature_2m.push(temp - Math.abs(12 - h) * 0.5 + offset);
      hourly.apparent_temperature.push(feels - Math.abs(12 - h) * 0.5 + offset);
      // UV בצורת פעמון: אפס בלילה, שיא ב-12:00
      hourly.uv_index.push(h < 6 || h > 18 ? 0 : Math.max(0, uvPeak - Math.abs(12 - h) * 1.5));
      hourly.precipitation_probability.push(10);
      hourly.weather_code.push(weatherCode);
      hourly.wind_speed_10m.push(12);
      hourly.relative_humidity_2m.push(55);
    }
  });
  return {
    latitude: 32.08, longitude: 34.78, timezone: 'Asia/Jerusalem',
    current: {
      time: `${today}T${now}`, temperature_2m: temp, apparent_temperature: feels,
      relative_humidity_2m: 55, wind_speed_10m: 12, weather_code: weatherCode,
      uv_index: uvPeak - 0.5, is_day: isDay
    },
    hourly,
    daily: {
      time: days,
      temperature_2m_max: days.map((_, i) => (i === 0 ? temp + yesterdayTempOffset : temp)),
      temperature_2m_min: days.map(() => temp - 8),
      uv_index_max: days.map(() => uvPeak),
      sunrise: days.map((day) => `${day}T05:45`),
      sunset: days.map((day) => `${day}T19:48`),
      precipitation_probability_max: days.map(() => 10),
      weather_code: days.map(() => weatherCode)
    }
  };
}

// מחליף את fetch הגלובלי בפונקציה מדומה. handler(url) מחזיר Response או זורק שגיאה
// מחזיר פונקציה שמשחזרת את fetch המקורי, ומערך של כל הכתובות שנקראו
export function mockFetch(handler) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push(String(url));
    return handler(String(url), options);
  };
  return { restore: () => { globalThis.fetch = original; }, calls };
}

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json' }
  });
}
