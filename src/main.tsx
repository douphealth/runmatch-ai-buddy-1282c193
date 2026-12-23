import { createRoot, hydrateRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";
import { initErrorMonitoring } from "./lib/error-monitoring";
import { initAnalytics } from "./lib/analytics";
import { purgeLegacyHealthData } from "./lib/private-answers";

// First of all: old links and old saved data may hold health answers. Remove them before anything can read the URL.
purgeLegacyHealthData();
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

const rootEl = document.getElementById("root")!;
const app = (
  <HelmetProvider>
    <App />
  </HelmetProvider>
);

// The landing page's HTML is React's own output (scripts/prerender.mts), so React attaches to it in place:
// no flash, no second layout. Only on the landing path: a host that answers unknown URLs with this same file
// must not hydrate another route against it. Every other pre-rendered page is a crawler summary that React
// replaces on mount.
const appPath = window.location.pathname.replace(/^\/shoe-finder(?=\/|$)/, "") || "/";
if (rootEl.dataset.hydrate === "app" && appPath === "/") {
  hydrateRoot(rootEl, app);
} else {
  createRoot(rootEl).render(app);
}
