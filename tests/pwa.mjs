import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'

const directory = process.env.PWA_DIR || 'dist/pwa'
const files = new Map()
for (const name of [
  'index.html',
  'manifest.webmanifest',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'maskable-512.png',
  'sw.js',
]) {
  files.set(name, await readFile(directory + '/' + name))
}
const manifest = JSON.parse(files.get('manifest.webmanifest'))
assert.equal(manifest.scope, './')
assert.equal(manifest.start_url, './')
assert.equal(manifest.display, 'standalone')
assert.equal(manifest.orientation, 'landscape')
const version = files
  .get('index.html')
  .toString()
  .match(/name="sea-release" content="(\w+)"/)[1]
const next = '1111222233334444'
const folder = '/fr-index/'
let upgrade = false
let unavailable = false
const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost')
  const key = url.pathname.slice(folder.length) || 'index.html'
  if (!url.pathname.startsWith(folder) || !files.has(key) || unavailable) {
    response.writeHead(503).end()
    return
  }
  const type = key.endsWith('.png')
    ? 'image/png'
    : key.endsWith('.js')
      ? 'text/javascript'
      : key.endsWith('.webmanifest')
        ? 'application/manifest+json'
        : 'text/html; charset=utf-8'
  response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' })
  const file = files.get(key)
  response.end(
    upgrade && (key === 'index.html' || key === 'sw.js') ? file.toString().replace(version, next) : file,
  )
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const url = 'http://127.0.0.1:' + server.address().port + folder
const engine = process.env.PWA_ENGINE === 'webkit' ? webkit : chromium
let browser
try {
  browser = await engine.launch(engine === chromium ? { channel: 'chrome' } : {})
  const ctx = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 667, height: 375 },
    reducedMotion: 'reduce',
  })
  const errors = []
  ctx.on('page', (p) => {
    p.on('pageerror', (error) => errors.push(error.message))
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 170))
    })
  })
  ctx.setDefaultTimeout(20000)
  let page = await ctx.newPage()
  const ready = () => page.locator('.install-game[data-offline=ready]').waitFor()
  const tap = (name) => page.getByRole('button', { name, exact: true }).tap()
  await page.goto(url + '?v=install')
  await ready()
  assert.equal(await page.evaluate(() => navigator.serviceWorker.controller.scriptURL), url + 'sw.js')
  assert.equal(await page.evaluate(async () => (await caches.keys()).length), 1)
  const cacheAssets = await page.evaluate(async () =>
    (await (await caches.open((await caches.keys())[0])).keys()).map((r) => r.url),
  )
  assert.equal(cacheAssets.length, 6)
  for (const size of [
    { width: 568, height: 260 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size)
    const rect = await page.locator('.install-game').boundingBox()
    const menu = await page.locator('.start').boundingBox()
    assert.ok(
      rect.x >= menu.x + menu.width && rect.y + rect.height <= size.height + 1 && rect.height >= 44,
    )
  }
  console.log('PASS install, active scope, cache, touch layout')
  await tap('新的旅程')
  await page.locator('.world').waitFor()
  await page.waitForFunction(async () => {
    const db = await new Promise((resolve) => {
      const r = indexedDB.open('before-the-sea')
      r.onsuccess = () => resolve(r.result)
    })
    const keys = await new Promise((resolve) => {
      const r = db.transaction('journeys').objectStore('journeys').getAllKeys()
      r.onsuccess = () => resolve(r.result)
    })
    db.close()
    return keys.some((k) => k.endsWith('/auto'))
  })
  await page.close()
  unavailable = true
  await ctx.setOffline(true)
  page = await ctx.newPage()
  await page.goto(url + 'index.html?offline')
  await ready()
  await tap('章节列表')
  assert.equal(await page.locator('button.lib-card').count(), 5)
  await tap('返回标题')
  await tap('继续游戏')
  await page.locator('.world').waitFor()
  console.log('PASS offline cold start, five chapters, resume save')
  await ctx.setOffline(false)
  unavailable = false
  upgrade = true
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update().then(() => true))
  await page.waitForFunction(async (v) => (await caches.keys()).some((k) => k.endsWith(v)), next)
  await page.locator('.world').waitFor()
  await tap('系统')
  await tap('返回标题')
  await tap('返回标题')
  await page.locator('.install-game[data-offline=update]').waitFor()
  await page.locator('.install-game').tap()
  await page.waitForFunction(
    (v) => document.querySelector('meta[name=sea-release]')?.content === v,
    next,
  )
  await ready()
  unavailable = true
  await ctx.setOffline(true)
  await page.goto(url)
  await ready()
  await tap('继续游戏')
  await page.locator('.world').waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS explicit update, offline start from home screen URL, save retained')
} finally {
  await browser?.close()
  server.close()
}
