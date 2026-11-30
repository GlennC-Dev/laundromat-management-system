// Minimal service worker: makes the app installable and shows the app shell if the network is
// down when the page is opened. Data and assets always go to the network, so a new deploy is
// picked up on the next load and nothing stale is served.
const SHELL = "shell-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.add("/")));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.mode !== "navigate") return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        void caches.open(SHELL).then((c) => c.put("/", copy));
        return res;
      })
      .catch(() => caches.match("/").then((hit) => hit ?? Response.error())),
  );
});
