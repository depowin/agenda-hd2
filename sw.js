// Guarda la app en el móvil para que abra al instante y sin conexión.
// Los datos no pasan por aquí: van a la hoja de Google y se guardan aparte.
const CACHE = 'agenda-hd2-v10';
const SHELL = ['./', 'index.html', 'config.js', 'jspdf.umd.min.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
// Solo se borran versiones anteriores de esta app: otras webs de la misma dirección guardan aquí lo suyo.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('agenda-hd2-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const propio = u.origin === location.origin, fuentes = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!propio && !fuentes) return; // Google (inicio de sesión, Apps Script): siempre a la red
  // Primero la red (para recibir versiones nuevas). Si falla o tarda demasiado, lo guardado.
  const red = fetch(e.request).then(async r => {
    if (r.ok) { const cp = r.clone(); await caches.open(CACHE).then(c => c.put(e.request, cp)).catch(() => {}); }
    return r;
  });
  e.waitUntil(red.catch(() => {}));
  e.respondWith(responde(e.request, red, fuentes));
});
// Con una wifi que no contesta se espera una vez; durante un rato, lo demás sale directamente de lo guardado.
const ESPERA = 2500, RATO = 20000;
let lenta = 0;
async function responde(req, red, fuentes) {
  const guardado = await caches.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await caches.match('index.html') : undefined);
  if (!guardado && !fuentes) return red;
  const plazo = new Promise(ok => setTimeout(ok, Date.now() - lenta < RATO ? 0 : ESPERA));
  const r = await Promise.race([red.catch(() => null), plazo.then(() => 'tarde')]);
  if (r === 'tarde') lenta = Date.now();
  if (r && r !== 'tarde') return r;
  return guardado || Response.error(); // sin las letras de Google se usa la del sistema
}
