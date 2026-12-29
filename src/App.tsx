import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import ErrorBoundary from "@/components/ErrorBoundary";
import ClientOnly from "@/components/ClientOnly";
import Index from "./pages/Index.tsx";
import { captureUTM } from "@/lib/utm";
import { track, hasConsent, setConsent } from "@/lib/analytics";

// Lazy-loaded secondary routes — keep the initial bundle lean.
// The landing Index page stays eager since it's the primary entry.
const load = {
  result: () => import("./pages/RunMatchResult.tsx"),
  category: () => import("./pages/CategoryLanding.tsx"),
  brand: () => import("./pages/BrandLanding.tsx"),
  compare: () => import("./pages/ShoeComparison.tsx"),
  shoe: () => import("./pages/ShoeDetail.tsx"),
  methodology: () => import("./pages/Methodology.tsx"),
  notFound: () => import("./pages/NotFound.tsx"),
};
const RunMatchResult = lazy(load.result);
const CategoryLanding = lazy(load.category);
const BrandLanding = lazy(load.brand);
const ShoeComparison = lazy(load.compare);
const ShoeDetail = lazy(load.shoe);
const Methodology = lazy(load.methodology);
const NotFound = lazy(load.notFound);

/** Downloads the code of the page at this path (without the /shoe-finder prefix), so it can be drawn at once. */
export const loadRoute = (path: string): Promise<unknown> => {
  if (path === "/") return Promise.resolve();
  if (/^\/(results|app\/runmatch)\//.test(path)) return load.result();
  if (path.startsWith("/best-running-shoes/brand/")) return load.brand();
  if (path.startsWith("/best-running-shoes/")) return load.category();
  if (path.startsWith("/compare/")) return load.compare();
  if (path.startsWith("/shoes/")) return load.shoe();
  if (path === "/methodology") return load.methodology();
  return load.notFound();
};

// Toasts are only raised after a click (copy link, email sign-up), so the toast
// library loads after the first paint instead of in the entry bundle.
const Toaster = lazy(() => import("@/components/ui/sonner").then((m) => ({ default: m.Toaster })));

if (typeof window !== "undefined") captureUTM();

const RouteFallback = () => (
  <div
    role="status"
    aria-live="polite"
    aria-label="Loading page"
    className="min-h-screen flex items-center justify-center bg-background"
  >
    <div className="flex flex-col items-center gap-3">
      <div className="w-10 h-10 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      <span className="text-sm text-muted-foreground">Loading…</span>
    </div>
  </div>
);

/**
 * Single-page apps change the URL without a page load, so GA4 never sees the
 * navigation on its own. Send one page_view per route change (the personalised
 * ?d= payload is stripped inside track.pageView / safePageLocation).
 */
const RouteTracker = () => {
  const { pathname } = useLocation();
  const [enabled,setEnabled]=useState(hasConsent);
  useEffect(() => {
    // Let the page set its <title> first, then report.
    const id = window.setTimeout(() => {track.pageView(pathname); if(pathname.startsWith('/compare/'))track.comparison()}, 60);
    return () => window.clearTimeout(id);
  }, [pathname]);
  return <div className="mx-auto max-w-3xl px-4 pb-32 text-center text-xs text-muted-foreground"><label className="inline-flex min-h-11 items-center gap-2"><input type="checkbox" checked={enabled} onChange={e=>{setConsent(e.target.checked);setEnabled(hasConsent())}}/> Allow optional Google Analytics for quiz and shopping activity on this browser</label></div>;
};

/** Routes and page chrome, without a router: the browser wraps it in BrowserRouter, the build's pre-renderer in StaticRouter. */
export const AppRoutes = () => (
  <ErrorBoundary>
    <ClientOnly>
      <Suspense fallback={null}>
        <Toaster />
      </Suspense>
    </ClientOnly>

    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<Index />} />
        {/* Canonical result URL (pre-rendered for ~25 profiles). */}
        <Route path="/results/:slug" element={<RunMatchResult />} />
        {/* Legacy alias kept so saved matches and old shared links keep working. */}
        <Route path="/app/runmatch/:slug" element={<RunMatchResult />} />
        <Route path="/methodology" element={<Methodology />} />
        <Route path="/best-running-shoes/brand/:brand" element={<BrandLanding />} />
        <Route path="/best-running-shoes/:slug" element={<CategoryLanding />} />
        <Route path="/compare/:slug" element={<ShoeComparison />} />
        <Route path="/shoes/:id" element={<ShoeDetail />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
    <ClientOnly><RouteTracker /></ClientOnly>
  </ErrorBoundary>
);

const App = () => (
  <BrowserRouter basename={typeof window !== "undefined" && window.location.pathname.startsWith("/shoe-finder") ? "/shoe-finder" : "/"}>
    <AppRoutes />
  </BrowserRouter>
);

export default App;
