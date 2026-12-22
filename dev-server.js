// שרת פיתוח מקומי - מריץ את כל האתר במחשב בלי Vercel: npm start
// 1. טוען משתני סביבה מקובץ .env (בלי ספריית dotenv)
// 2. מגיש את הקבצים מתיקיית public
// 3. מפנה כל בקשה ל-/api/<שם> לפונקציה GET או POST בקובץ api/<שם>.js - אותו קוד שרץ ב-Vercel
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT) || 3000;

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

// קורא שורות KEY=VALUE מקובץ .env. משתנה שכבר מוגדר במערכת לא נדרס
function loadEnvFile() {
  const file = path.join(ROOT, '.env');
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!match || line.trim().startsWith('#')) continue;
    const value = match[2].replace(/^["']|["']$/g, '');
    if (process.env[match[1]] === undefined) process.env[match[1]] = value;
  }
}

// מריץ את הפונקציה מ-api/<name>.js ומחזיר את התשובה שלה לדפדפן
async function handleApi(req, res, url) {
  const name = url.pathname.slice('/api/'.length);
  const file = path.join(ROOT, 'api', `${name}.js`);
  if (!/^[a-z0-9-]+$/.test(name) || !existsSync(file)) {
    return sendText(res, 404, 'נקודת API לא קיימת');
  }
  const module = await import(pathToFileURL(file).href);
  const handler = ['GET', 'POST'].includes(req.method) ? module[req.method] : null;
  if (!handler) return sendText(res, 405, 'השיטה לא נתמכת');
  // בונים Request סטנדרטי (כמו ב-Vercel) כולל הכותרות והגוף
  const body = req.method === 'POST' ? Buffer.concat(await req.toArray()) : undefined;
  const request = new Request(url.href, { method: req.method, headers: req.headers, body });
  const response = await handler(request);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

// מגיש קובץ סטטי מתוך public. כתובת לא קיימת → index.html
async function handleStatic(res, url) {
  let filePath = path.normalize(path.join(PUBLIC_DIR, decodeURIComponent(url.pathname)));
  if (!filePath.startsWith(PUBLIC_DIR)) return sendText(res, 403, 'אסור');
  if (url.pathname === '/' || !existsSync(filePath)) filePath = path.join(PUBLIC_DIR, 'index.html');
  if (!existsSync(filePath)) return sendText(res, 404, 'הקובץ לא נמצא');
  const type = CONTENT_TYPES[path.extname(filePath)] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type });
  res.end(await readFile(filePath));
}

function sendText(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text);
}

loadEnvFile();

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else await handleStatic(res, url);
  } catch (error) {
    console.error(error);
    sendText(res, 500, 'שגיאת שרת');
  }
}).listen(PORT, () => {
  console.log(`השרת רץ: http://localhost:${PORT}`);
});
