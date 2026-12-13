const version = 'learnbefore-v4'
const data = ['en', 'de', 'ru']
  .flatMap((language) => [`/lexicon-${language}.sqlite`, `/stopwords-${language}.txt`, `/pronunciations-${language}.txt`])
  .concat('/frequency-de.txt', '/frequency-ru.txt')

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(version).then((cache) => cache.addAll(['/', '/fonts/inter-latin.woff2', '/fonts/source-serif-latin-normal.woff2'])))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== version).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return
  if (request.mode === 'navigate') event.respondWith(networkFirst(request, '/'))
  else if (url.pathname.startsWith('/assets/')) event.respondWith(cacheFirst(request))
  else if (url.pathname.startsWith('/fonts/') || data.includes(url.pathname)) event.respondWith(staleWhileRevalidate(request))
})

async function cacheFirst(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) (await caches.open(version)).put(request, response.clone())
  return response
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(version)
  const cached = await cache.match(request)
  const fresh = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone())
      return response
    })
    .catch((error) => cached ?? Promise.reject(error))
  return cached ?? fresh
}

async function networkFirst(request, fallback) {
  const cache = await caches.open(version)
  try {
    const response = await fetch(request)
    if (response.ok) cache.put(request, response.clone())
    return response
  } catch {
    return (await cache.match(request)) ?? (await cache.match(fallback)) ?? Response.error()
  }
}
