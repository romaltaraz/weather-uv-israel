// לקוח כללי ל-Chat Completions בפורמט של OpenAI.
// עובד עם כל ספק שתומך בפורמט הזה (NVIDIA, Gemini). הכתובת, המפתח והמודל מגיעים מבחוץ.

export const AI_TIMEOUT_MS = 10000;

// סוגי שגיאה: network (אין חיבור / עבר הזמן), http (קוד שגיאה מהשרת), format (תשובה לא במבנה הצפוי)
export class AiCallError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

// שולח את ההודעות למודל ומחזיר את הטקסט הגולמי של התשובה
export async function callChatCompletion({ baseUrl, apiKey, model, messages, timeoutMs = AI_TIMEOUT_MS }) {
  const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({ model, messages, temperature: 0.4, max_tokens: 700 }),
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (error) {
    const reason = error.name === 'TimeoutError' ? 'עבר הזמן (timeout)' : error.message;
    throw new AiCallError('network', reason);
  }

  if (!response.ok) {
    throw new AiCallError('http', `HTTP ${response.status}`);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new AiCallError('format', 'התשובה מהספק אינה JSON');
  }
  const content = data && data.choices && data.choices[0] && data.choices[0].message
    ? data.choices[0].message.content
    : null;
  if (typeof content !== 'string' || content.trim() === '') {
    throw new AiCallError('format', 'אין טקסט בתשובה');
  }
  return content;
}
