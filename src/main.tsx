import { createRoot, hydrateRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App, { loadRoute } from "./App.tsx";
import "./index.css";
import { initErrorMonitoring } from "./lib/error-monitoring";
import { initAnalytics } from "./lib/analytics";
import { getHealthAnswers, purgeLegacyHealthData } from "./lib/private-answers";
import { captureArticleStart } from "./lib/article-start";

// First of all: old links and old saved data may hold health answers. Remove them before anything can read the URL.
purgeLegacyHealthData();
captureArticleStart();
initAnalytics();
initErrorMonitoring();

// No service worker. Earlier builds registered one that served the app's JavaScript from a
// cache first, so returning visitors kept seeing the previous build (or a mix of old and new
// files) after every publish. Remove any worker and cache an earlier visit left behind;
// public/sw.js is a retirement script for browsers that still hold the old registration.
if (typeof window !== "undefined" && "serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .getRegistrations?.()
      .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
      .then(() => (typeof caches !== "undefined" ? caches.keys() : []))
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("runmatch-")).map((key) => caches.delete(key))))
      .catch(() => {
        /* cleanup is best-effort */
      });
  });
}

// The skip link names its page in full (see JumpLink), but this file may stand in for another address, and moving
// about inside the app changes the address too. So move the focus here.
document.addEventListener("click", (event) => {
  const main = (event.target as Element | null)?.closest?.(".skip-to-content") && document.getElementById("main-content");
  if (!main) return;
  event.preventDefault();
  main.tabIndex = -1;
  main.focus();
});

const rootEl = document.getElementById("root")!;
const app = (
  <HelmetProvider>
    <App />
  </HelmetProvider>
);

// Pre-rendered HTML is React's own output (scripts/prerender.mts), so React attaches to it in place: no flash, no
// second layout. Only for the address it was rendered for: unknown URLs and rarer results are answered with the
// landing page's file, and a personal result (?d=...) or a health answer in this tab changes what the page says.
const at = (path: string) => path.replace(/^\/shoe-finder(?=\/|$)/, "").replace(/\/+$/, "") || "/";
const params = new URLSearchParams(window.location.search);
const personal = params.has("d") || params.has("pdf") || getHealthAnswers() !== null;
const path = at(window.location.pathname);
const rendered = rootEl.dataset.hydrate;
if (rendered && at(rendered) === path && !(path.startsWith("/results/") && personal)) {
  hydrateRoot(rootEl, app);
} else {
  // Load the page's code first and only then replace what is on the screen, so nobody sees a loading circle in between.
  loadRoute(path).catch(() => { /* the lazy route tries again and reports the error */ }).finally(() => createRoot(rootEl).render(app));
}
