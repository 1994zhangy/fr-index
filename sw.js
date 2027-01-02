/* global clients */
const version = 'dacfefef03e9a48e'
const assets = ["manifest.webmanifest","apple-touch-icon.png","icon-192.png","icon-512.png","maskable-512.png"]
const base = self.registration.scope
const prefix = 'before-the-sea:' + base + ':'
const cacheName = prefix + version
const files = new Set(assets.map((file) => new URL(file, base).href))
const entry = new URL('index.html', base).href

async function install() {
  // A partially propagated Pages release must never replace the working offline copy.
  const response = await fetch(base + '?release=' + version, { cache: 'no-store' })
  if (!response.ok || response.redirected) throw Error('下载游戏失败')
  const bytes = await response.arrayBuffer()
  const header = new TextDecoder().decode(bytes.slice(0, 4096))
  if (!header.includes('name="sea-release" content="' + version + '"')) throw Error('版本不匹配')
  const cache = await caches.open(cacheName)
  await cache.addAll([...files].map((url) => new Request(url, { cache: 'reload' })))
  await cache.put(base, new Response(bytes, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))
  await self.skipWaiting()
}

self.addEventListener('install', (event) => event.waitUntil(install()))
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await clients.claim()
      for (const name of await caches.keys()) {
        if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
      }
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  url.search = ''
  url.hash = ''
  const game = request.mode === 'navigate' && (url.href === base || url.href === entry)
  if (!game && !files.has(url.href)) return
  event.respondWith(
    (async () => {
      const cached = await caches.match(game ? base : url.href, { cacheName })
      return cached || fetch(request)
    })(),
  )
})
self.addEventListener('message', (event) => {
  if (event.data !== 'sea-offline' || !event.ports[0]) return
  event.waitUntil(
    caches.match(base, { cacheName }).then((page) => {
      event.ports[0].postMessage(page ? version : null)
    }),
  )
})
