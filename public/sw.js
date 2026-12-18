const CACHE = "shieldguard-v1";
const CORE = ["/", "/index.html", "/manifest.webmanifest", "/shield.svg"];
self.addEventListener("install", event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE))));
self.addEventListener("activate", event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))));
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request).then(response => {
    if (response.ok && new URL(event.request.url).origin === self.location.origin) {
      const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(event.request, copy));
    }
    return response;
  }).catch(() => caches.match("/index.html"))));
});
self.addEventListener("message", event => {
  if (event.data?.type === "SCAM_ALERT") self.registration.showNotification("ShieldGuard AI alert", {
    body: event.data.message || "A high-risk message was detected. Do not share OTPs or send money.",
    icon: "/shield.svg", badge: "/shield.svg", tag: "shieldguard-risk"
  });
});