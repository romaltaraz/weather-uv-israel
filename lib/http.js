// עזרים משותפים לנקודות ה-API: תשובת JSON, ותרגום שגיאות לתשובה בעברית
import { LocationError } from './location.js';
import { WeatherUnavailableError } from './weather-source.js';

export function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers
    }
  });
}

// שגיאה ידועה → הודעה ברורה בעברית. שגיאה לא צפויה → 500 בלי פרטים פנימיים
export function errorResponse(error) {
  if (error instanceof LocationError) {
    return jsonResponse({ error: error.message }, error.status);
  }
  if (error instanceof WeatherUnavailableError) {
    return jsonResponse({ error: error.message, source_failures: error.sourceFailures }, 502);
  }
  console.error(JSON.stringify({ type: 'unexpected_error', message: error.message }));
  return jsonResponse({ error: 'אירעה שגיאה לא צפויה. נסו שוב.' }, 500);
}
