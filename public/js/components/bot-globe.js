// כדור הארץ של כפתור הבוט: תמונת לוויין על כדור מסתובב, בצבעי ים בהירים ועם הילת אטמוספרה דקה.
// כשמצביעים על הכפתור הכדור פונה לישראל. Canvas רגיל, בלי ספריות.
const TEXTURE = '/img/earth.jpg'; // Blue Marble של NASA, אותה תמונה שבעמוד הפתיחה
const TEX_W = 720;
const TEX_H = 360;
const TILT = 0.4;              // הטיה אל הצופה, כדי שחצי הכדור הצפוני יהיה במרכז
const TURN_SECONDS = 24;
const START = 20 * Math.PI / 180;
const ISRAEL = 35 * Math.PI / 180;
const LIGHT = [-0.42, 0.5, 0.757]; // אור מלמעלה ומשמאל

export async function initBotGlobe() {
  const button = document.getElementById('bot-open');
  const canvas = button.querySelector('.bot-globe');
  const texture = await loadTexture();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const state = { lon: START, focus: 0 };
  let sphere = null;
  let frame = 0;
  let last = 0;

  const render = () => {
    const pixels = Math.round(canvas.clientWidth * Math.min(Math.max(devicePixelRatio || 1, 2), 3));
    if (!pixels) return;
    if (sphere?.pixels !== pixels) sphere = buildSphere(canvas, pixels);
    draw(sphere, texture, state.lon);
  };
  const loop = (now) => {
    step(state, Math.min((now - last) / 1000, 0.05), button.matches(':hover, :focus-visible'));
    last = now;
    render();
    frame = requestAnimationFrame(loop);
  };
  // לא מציירים כשהצ'אט פתוח (הכפתור מוסתר). מי שביקש להפחית תנועה רואה כדור עומד
  const update = () => {
    cancelAnimationFrame(frame);
    if (still.matches) render();
    else if (!document.body.classList.contains('chat-open')) frame = requestAnimationFrame(loop);
  };
  still.addEventListener('change', update);
  addEventListener('resize', update);
  new MutationObserver(update).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  update();
}

// lon = קו האורך שבמרכז. focus עולה בהדרגה ל-1 כשמצביעים על הכפתור, ולכן המעבר לישראל רך
function step(state, dt, active) {
  state.focus += ((active ? 1 : 0) - state.focus) * (1 - Math.exp(-5 * dt));
  const gap = Math.atan2(Math.sin(ISRAEL - state.lon), Math.cos(ISRAEL - state.lon));
  state.lon += -(Math.PI * 2 / TURN_SECONDS) * dt * (1 - state.focus) + gap * state.focus * (1 - Math.exp(-4 * dt));
}

async function loadTexture() {
  const image = new Image();
  image.src = TEXTURE;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W; canvas.height = TEX_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, TEX_W, TEX_H);
  const { data } = ctx.getImageData(0, 0, TEX_W, TEX_H);
  for (let i = 0; i < data.length; i += 4) grade(data, i);
  return data;
}

// התמונה המקורית כהה מאוד. הים מקבל גוון כחול-טורקיז בהיר, והיבשה מובהרת
function grade(data, i) {
  const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
  const water = smooth((b - r) / (b + 12), 0.25, 0.55);
  const depth = Math.min(1, (r + g + b) / 190);
  const land = (value) => 255 * Math.pow(value / 255, 0.68);
  data[i] = mix(land(r) * 1.02, 22 + 70 * depth, water);
  data[i + 1] = mix(land(g) * 1.02, 98 + 82 * depth, water);
  data[i + 2] = mix(land(b) * 0.94, 158 + 62 * depth, water);
}

// מחשבים פעם אחת לכל פיקסל איפה הוא יושב על הכדור ומה התאורה בו. בכל פריים משתנה רק קו האורך
function buildSphere(canvas, pixels) {
  canvas.width = canvas.height = pixels;
  const ctx = canvas.getContext('2d');
  const radius = pixels / 2 - 1;
  const points = [];
  for (let py = 0; py < pixels; py += 1) {
    for (let px = 0; px < pixels; px += 1) {
      const x = (px + 0.5 - pixels / 2) / radius;
      const y = -(py + 0.5 - pixels / 2) / radius;
      const d = Math.hypot(x, y);
      const alpha = Math.min(1, Math.max(0, (1 - d) * radius + 0.5));
      if (!alpha) continue;
      const z = Math.sqrt(Math.max(0, 1 - d * d));
      const north = y * Math.cos(TILT) + z * Math.sin(TILT);
      const depth = z * Math.cos(TILT) - y * Math.sin(TILT);
      const light = x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2];
      points.push({
        at: (py * pixels + px) * 4,
        alpha: alpha * 255,
        u: Math.atan2(x, depth) / (Math.PI * 2) + 0.5,
        v: Math.min(TEX_H - 1.001, Math.max(0, (0.5 - Math.asin(Math.max(-1, Math.min(1, north))) / Math.PI) * TEX_H - 0.5)),
        shade: 0.62 + 0.5 * Math.max(0, light),
        haze: 0.75 * Math.pow(1 - z, 2.6)
      });
    }
  }
  return { pixels, ctx, points, image: ctx.createImageData(pixels, pixels) };
}

function draw({ ctx, points, image }, texture, lon) {
  const { data } = image;
  const shift = lon / (Math.PI * 2);
  for (const point of points) {
    const u = (((point.u + shift) % 1) + 1) % 1 * TEX_W;
    const x0 = Math.floor(u) % TEX_W;
    const x1 = (x0 + 1) % TEX_W;
    const y0 = Math.floor(point.v);
    const fx = u - Math.floor(u);
    const fy = point.v - y0;
    const a = (y0 * TEX_W + x0) * 4;
    const b = (y0 * TEX_W + x1) * 4;
    const down = TEX_W * 4;
    for (let c = 0; c < 3; c += 1) {
      const top = mix(texture[a + c], texture[b + c], fx);
      const bottom = mix(texture[a + down + c], texture[b + down + c], fx);
      data[point.at + c] = mix(mix(top, bottom, fy) * point.shade, HAZE[c], point.haze);
    }
    data[point.at + 3] = point.alpha;
  }
  ctx.putImageData(image, 0, 0);
}

const HAZE = [186, 226, 250];
const mix = (a, b, t) => a + (b - a) * t;

function smooth(value, from, to) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
