// Guarda el juego en el móvil para que funcione sin conexión.
// Al compilar, vite.config.ts rellena la lista de archivos y la versión.
const FILES = __FILES__;
const PREFIX = 'carreras-costa-';
const CACHE = PREFIX + __VERSION__;

self.addEventListener('install', (event) => {
  // 'reload' evita guardar copias antiguas de la caché del navegador
  const requests = FILES.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)));
});

self.addEventListener('activate', (event) => {
  // Borra solo las versiones anteriores de este juego: en github.io se comparte el dominio
  const clean = async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  };
  event.waitUntil(clean());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(request.mode === 'navigate' ? openPage(request) : findFile(request));
});

/** La página se pide a la red para tener la última versión; sin conexión o si tarda, la guardada. */
async function openPage(request) {
  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(3000) });
    if (response.ok) return response;
  } catch {
    // Sin conexión
  }
  const cache = await caches.open(CACHE);
  return (await cache.match('./index.html')) ?? Response.error();
}

async function findFile(request) {
  const cache = await caches.open(CACHE);
  return (await cache.match(request)) ?? fetch(request);
}
