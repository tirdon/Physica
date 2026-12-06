/*
 * Cross-origin isolation for static hosting.
 *
 * The WebAssembly build uses threads, so its memory is a SharedArrayBuffer,
 * which browsers only allow on cross-origin isolated pages. GitHub Pages
 * cannot send the required headers, so this service worker adds them:
 *   Cross-Origin-Opener-Policy: same-origin
 *   Cross-Origin-Embedder-Policy: require-corp   (the same as bunserver.js)
 *
 * Loaded as a classic <script> in the page, it registers itself and reloads
 * once when it first takes control. Loaded as a service worker, it rewrites
 * response headers. Local development with bunserver.js already sends the
 * headers, so there the page is isolated and nothing happens.
 */
if (typeof window === "undefined") {
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

  self.addEventListener("fetch", (event) => {
    const request = event.request;
    if (request.cache === "only-if-cached" && request.mode !== "same-origin") return;
    event.respondWith(
      fetch(request).then((response) => {
        if (response.status === 0) return response; // opaque: headers cannot be changed
        const headers = new Headers(response.headers);
        headers.set("Cross-Origin-Embedder-Policy", "require-corp");
        headers.set("Cross-Origin-Opener-Policy", "same-origin");
        if (!headers.has("Cross-Origin-Resource-Policy")) headers.set("Cross-Origin-Resource-Policy", "cross-origin");
        return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
      }),
    );
  });
} else {
  (() => {
    // Reload at most once per tab, so a browser that ignores the headers never loops.
    const key = "coi-reloaded";
    if (window.crossOriginIsolated) {
      try { sessionStorage.removeItem(key); } catch {}
      return;
    }
    if (!window.isSecureContext || !("serviceWorker" in navigator)) return;
    let reloaded = false;
    try { reloaded = sessionStorage.getItem(key) === "1"; } catch {}
    const reload = () => {
      if (reloaded) return;
      reloaded = true;
      try { sessionStorage.setItem(key, "1"); } catch {}
      window.location.reload();
    };
    // First visit: the worker installs, claims this page, and the controller changes.
    navigator.serviceWorker.addEventListener("controllerchange", reload);
    navigator.serviceWorker.register(document.currentScript.src).then((registration) => {
      // A hard reload bypasses an already active worker.
      if (registration.active && !navigator.serviceWorker.controller) reload();
    }, (error) => console.error("Cross-origin isolation service worker failed to register:", error));
  })();
}
