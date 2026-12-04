// רקע יום: עננים לבנים שזזים לאט על שמיים תכולים (WebGL).
// בהשראת רכיב Cloudscape מ-21st.dev (React), כתוב מחדש ב-JS רגיל בלי ספריות.
// אם אין WebGL בדפדפן, נשאר מעבר הצבע של השמיים מ-base.css.

const VERTEX = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

// אותו shader כמו במקור: רעש (noise) בכמה שכבות שיוצר צורות של עננים
const FRAGMENT = `
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec3 u_colorBottom;
uniform vec3 u_colorMid;
uniform vec3 u_colorTop;
uniform float u_speed;

// hash בלי sin: בכרטיסים גרפיים רבים sin של מספר גדול לא מדויק, וזה יצר "ריבועים" בעננים
float hash(vec2 p) {
  p = mod(p, 289.0); // שומרים על מספרים קטנים גם אחרי הרבה זמן (הרעש חוזר על עצמו כל 289 משבצות)
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(vec2 p, float t) {
  float v = 0.0;
  float a = 0.5;
  float fi = 0.0;
  mat2 rot = mat2(0.86, 0.51, -0.51, 0.86);
  for (int i = 0; i < 6; i++) {
    vec2 morph = vec2(sin(t * 0.5 + fi), cos(t * 0.3 - fi)) * 0.05;
    v += a * noise(p + morph);
    p = rot * p * 2.0;
    a *= 0.5;
    fi += 1.0;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  float t = u_time * u_speed;
  vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
  vec2 p = (uv - 0.5) * aspect;
  vec2 wind = vec2(t * 0.1, t * 0.02);
  float pattern = fbm(p * 2.2 - wind, t);
  float bandLow = smoothstep(0.3, 0.65, pattern);
  float bandHigh = smoothstep(0.7, 0.95, pattern);
  vec3 color = mix(u_colorBottom, u_colorMid, bandLow);
  color = mix(color, u_colorTop, bandHigh);
  gl_FragColor = vec4(color, 1.0);
}`;

// צבעי השמיים: יום בהיר כמו במקור, ושמיים אפורים יותר ביום מעונן או גשום
const COLORS = {
  clear: ['#87ceeb', '#f8f8f8', '#ffffff'],
  grey: ['#9fb3c4', '#e9edf1', '#ffffff']
};

// הציור ברזולוציה מלאה של המסך (בלי פיקסלים כפולים של מסכי רטינה), כדי שלא ייראו קצוות מרובעים
const RESOLUTION = 1;

let stop = null;

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

export function stopCloudscape() {
  if (stop) stop();
  stop = null;
}

// canvas = אלמנט ה-canvas ברקע. grey = שמיים אפורים (מעונן/גשום). מחזיר false אם אין WebGL
export function startCloudscape(canvas, { grey = false } = {}) {
  stopCloudscape();
  const gl = canvas && canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return false;

  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  if (!vertex || !fragment) return false;
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
  gl.useProgram(program);

  // שני משולשים שמכסים את כל המסך
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const u = (name) => gl.getUniformLocation(program, name);
  const [bottom, mid, top] = (grey ? COLORS.grey : COLORS.clear).map(toRgb);
  gl.uniform3f(u('u_colorBottom'), ...bottom);
  gl.uniform3f(u('u_colorMid'), ...mid);
  gl.uniform3f(u('u_colorTop'), ...top);
  // "פחות אנימציות": העננים ממשיכים לזוז, אבל לאט יותר
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  gl.uniform1f(u('u_speed'), reduced ? 0.35 : 1);
  const resolution = u('u_resolution');
  const time = u('u_time');

  function resize() {
    canvas.width = Math.max(1, Math.round(window.innerWidth * RESOLUTION));
    canvas.height = Math.max(1, Math.round(window.innerHeight * RESOLUTION));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(resolution, canvas.width, canvas.height);
  }
  resize();
  window.addEventListener('resize', resize);

  // הזמן נספר רק כשהלשונית גלויה, כדי שהעננים לא "יקפצו" כשחוזרים
  let elapsed = 0;
  let last = performance.now();
  let frameId = null;
  function render(now) {
    elapsed += (now - last) / 1000;
    last = now;
    gl.uniform1f(time, elapsed);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    frameId = requestAnimationFrame(render);
  }
  function onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(frameId);
      frameId = null;
    } else if (!frameId) {
      last = performance.now();
      frameId = requestAnimationFrame(render);
    }
  }
  document.addEventListener('visibilitychange', onVisibility);
  frameId = requestAnimationFrame(render);

  stop = () => {
    cancelAnimationFrame(frameId);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibility);
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
  };
  return true;
}
