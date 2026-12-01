// אוסף את האזהרות הפעילות לבאנר בעמוד הבית, בסדר קבוע:
// 1. UV קיצוני או גבוה מאוד  2. עומס חום  3. גשם חזק או סופת רעמים
import { levelRank } from './uv.js';
import { describeWeatherCode, isSevereWeather } from './weather-codes.js';

// severity: 'extreme' | 'high' | 'medium' - קובע את צבע הבאנר
export function collectWarnings({ uvLevel, isDay, heat, weatherCode }) {
  const warnings = [];

  // UV רלוונטי רק ביום
  if (uvLevel && isDay !== false && levelRank(uvLevel.key) >= levelRank('very_high')) {
    warnings.push({
      type: 'uv',
      severity: uvLevel.key === 'extreme' ? 'extreme' : 'high',
      level_key: uvLevel.key,
      color: uvLevel.color,
      title: `קרינת UV ${uvLevel.label}`,
      text: 'מומלץ לצמצם חשיפה ישירה לשמש ולהקפיד על הגנה מלאה.'
    });
  }

  if (heat && heat.level_key) {
    const severe = heat.level_key === 'danger' || heat.level_key === 'extreme_danger';
    warnings.push({
      type: 'heat',
      severity: heat.level_key === 'extreme_danger' ? 'extreme' : severe ? 'high' : 'medium',
      level_key: heat.level_key,
      color: heat.color,
      title: `עומס חום: ${heat.label}`,
      text: heat.text
    });
  }

  if (weatherCode !== null && weatherCode !== undefined && isSevereWeather(weatherCode)) {
    const { description, icon } = describeWeatherCode(weatherCode);
    warnings.push({
      type: 'weather',
      severity: 'high',
      level_key: icon,
      color: 'var(--warn-weather)',
      title: description,
      text: 'מומלץ להתעדכן ולהיזהר בדרכים ובשטחים פתוחים.'
    });
  }

  return warnings;
}
