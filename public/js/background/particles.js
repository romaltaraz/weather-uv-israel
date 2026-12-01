// טיפות גשם ופתיתי שלג על canvas. הטיפות נופלות מאזור העננים (החלק העליון של המסך).
// נעצר כשהלשונית מוסתרת, ולא רץ בכלל כשהמשתמש ביקש "פחות תנועה" (אז מצויר פריים סטטי אחד).

const SETTINGS = {
  drizzle: { count: 60, speed: [6, 9], length: [6, 10], width: 0.8, alpha: 0.3 },
  rain: { count: 120, speed: [10, 15], length: [12, 18], width: 1, alpha: 0.45 },
  heavy: { count: 220, speed: [16, 22], length: [18, 26], width: 1.1, alpha: 0.42 },
  snow: { count: 90, speed: [0.6, 1.6], size: [1.2, 3], alpha: 0.8 }
};

let frameId = null;
let resizeHandler = null;

const between = ([a, b]) => a + Math.random() * (b - a);

export function stopParticles() {
  if (frameId) cancelAnimationFrame(frameId);
  frameId = null;
  if (resizeHandler) window.removeEventListener('resize', resizeHandler);
  resizeHandler = null;
}

export function startParticles(canvas, kind) {
  const cfg = SETTINGS[kind];
  if (!canvas || !cfg) return;
  const ctx = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0;
  let height = 0;
  let cloudLine = 0;
  let items = [];

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    cloudLine = Math.min(140, height * 0.16); // הטיפות מתחילות מתחתית העננים
    // פחות חלקיקים במסך קטן (נייד)
    const count = Math.round(cfg.count * Math.min(1, width / 1200) + cfg.count * 0.25);
    items = Array.from({ length: count }, () => newItem(true));
  }

  function newItem(anywhere) {
    return {
      x: Math.random() * width,
      y: anywhere ? cloudLine + Math.random() * (height - cloudLine) : cloudLine - Math.random() * 30,
      speed: between(cfg.speed),
      length: cfg.length ? between(cfg.length) : 0,
      size: cfg.size ? between(cfg.size) : 0,
      drift: Math.random() * Math.PI * 2
    };
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    if (kind === 'snow') {
      ctx.fillStyle = document.body.dataset.day === 'false' ? `rgba(255,255,255,${cfg.alpha})` : `rgba(140,165,210,${cfg.alpha})`;
      for (const p of items) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // טיפות כחלחלות ביום (רקע בהיר), בהירות בלילה
      const rgb = document.body.dataset.day === 'false' ? '200,220,255' : '70,100,150';
      ctx.strokeStyle = `rgba(${rgb},${cfg.alpha})`;
      ctx.lineWidth = cfg.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const p of items) {
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.length * 0.15, p.y + p.length); // נטייה קלה, כמו רוח
      }
      ctx.stroke();
    }
  }

  function step() {
    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      p.y += p.speed;
      if (kind === 'snow') {
        p.drift += 0.02;
        p.x += Math.sin(p.drift) * 0.6;
      } else {
        p.x -= p.speed * 0.15;
      }
      if (p.y > height) items[i] = newItem(false);
    }
    draw();
    frameId = requestAnimationFrame(loop);
  }

  function loop() {
    if (document.hidden) {
      frameId = requestAnimationFrame(loop); // לשונית מוסתרת - הדפדפן ממילא כמעט לא קורא לכאן
      return;
    }
    step();
  }

  resizeHandler = () => {
    resize();
    if (reduced) draw();
  };
  window.addEventListener('resize', resizeHandler);
  resize();
  if (reduced) draw();
  else loop();
}
