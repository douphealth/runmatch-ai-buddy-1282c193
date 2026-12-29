/**
 * Build-time React renderer, used only by scripts/prerender.mts (never shipped
 * to the browser). It renders the real app for a URL, waiting for every lazy
 * chunk, so the HTML the visitor first sees is the finished page rather than a
 * plain-text stand-in that React then swaps out. src/main.tsx hydrates this
 * HTML instead of re-rendering it. The landing page, the comparisons, shoes, brands,
 * categories, results and the methodology page all go through here.
 *
 * Paths are rendered root-relative ("/images/...", "/results/..."): that is
 * right on the app's own host, and the gearuptofit.com Worker rewrites them to
 * "/shoe-finder/..." (cloudflare/worker.js, AttrRewriter), the same prefix the
 * browser computes at run time, so hydration sees matching markup.
 */
import { Writable } from 'node:stream';
import { renderToPipeableStream } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { HelmetProvider } from 'react-helmet-async';
import { AppRoutes } from './App';

export function renderAppHtml(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    let html = '';
    let failed = false;
    const sink = new Writable({
      write(chunk, _encoding, done) {
        html += chunk.toString();
        done();
      },
    });
    sink.on('finish', () => (failed ? undefined : resolve(html)));

    const stream = renderToPipeableStream(
      <HelmetProvider context={{}}>
        <StaticRouter location={url}>
          <AppRoutes />
        </StaticRouter>
      </HelmetProvider>,
      {
        // Large lazy pages would otherwise be sent as a "Loading" screen plus a hidden copy that a script swaps in.
        progressiveChunkSize: Number.MAX_SAFE_INTEGER,
        // Wait for every Suspense boundary (lazy sections) so the HTML is complete.
        onAllReady() {
          stream.pipe(sink);
        },
        onShellError(error) {
          failed = true;
          reject(error);
        },
        onError(error) {
          // An error inside a boundary would otherwise be swallowed into a client-side retry.
          failed = true;
          reject(error);
        },
      },
    );
  });
}
