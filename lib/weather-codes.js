// קודי מזג אוויר של WMO (כמו ש-Open-Meteo מחזיר) → תיאור בעברית, אייקון, סצנת רקע, והאם יש משקעים

// כל שורה: [קודים, תיאור, אייקון, סצנה, משקעים?]
const TABLE = [
  [[0], 'בהיר', 'clear', 'clear', false],
  [[1], 'בהיר ברובו', 'partly_cloudy', 'partly_cloudy', false],
  [[2], 'מעונן חלקית', 'partly_cloudy', 'partly_cloudy', false],
  [[3], 'מעונן', 'cloudy', 'overcast', false],
  [[45, 48], 'ערפל', 'fog', 'fog', false],
  [[51, 53, 55], 'טפטוף', 'drizzle', 'drizzle', true],
  [[56, 57], 'טפטוף קפוא', 'drizzle', 'drizzle', true],
  [[61], 'גשם קל', 'rain', 'rain', true],
  [[63], 'גשם', 'rain', 'rain', true],
  [[65], 'גשם חזק', 'heavy_rain', 'heavy_rain', true],
  [[66, 67], 'גשם קפוא', 'rain', 'rain', true],
  [[71], 'שלג קל', 'snow', 'snow', true],
  [[73], 'שלג', 'snow', 'snow', true],
  [[75], 'שלג כבד', 'snow', 'snow', true],
  [[77], 'גרגירי שלג', 'snow', 'snow', true],
  [[80], 'ממטרים קלים', 'rain', 'rain', true],
  [[81], 'ממטרים', 'rain', 'rain', true],
  [[82], 'ממטרים עזים', 'heavy_rain', 'heavy_rain', true],
  [[85, 86], 'ממטרי שלג', 'snow', 'snow', true],
  [[95], 'סופת רעמים', 'thunderstorm', 'thunderstorm', true],
  [[96, 99], 'סופת רעמים עם ברד', 'thunderstorm', 'thunderstorm', true]
];

const UNKNOWN = { description: 'אין נתון', icon: 'unknown', scene: 'clear', isPrecipitation: false };

// מחזיר { description, icon, scene, isPrecipitation }
export function describeWeatherCode(code) {
  const row = TABLE.find(([codes]) => codes.includes(code));
  if (!row) return { ...UNKNOWN };
  const [, description, icon, scene, isPrecipitation] = row;
  return { description, icon, scene, isPrecipitation };
}

// האם הקוד הוא סופת רעמים או גשם חזק (משמש לאזהרות)
export function isSevereWeather(code) {
  const { icon } = describeWeatherCode(code);
  return icon === 'thunderstorm' || icon === 'heavy_rain';
}
