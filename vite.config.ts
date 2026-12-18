import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// The entry bundle and stylesheet keep fixed file names, and their URLs must stay exactly "/assets/index.js" and
// "/assets/index.css": lazy chunks import the entry bundle by that URL, and the browser keys modules by full URL, so a
// "?v=" on the <script> tag loads the entry twice (two copies of React: "Invalid hook call" on every lazy route).
// Freshness after a publish is handled by the Worker (cloudflare/worker.js: revalidation headers and a per-minute
// origin cache key), and scripts/check-dist.mjs fails the build if the entry URLs ever get a query string.

// https://vitejs.dev/config/
// Folder for the build-time renderer bundle (vite build --ssr src/entry-prerender.tsx). It never ships: scripts/prerender.mts
// loads it to render the landing page into dist/index.html. Every dependency is bundled in (ssr.noExternal) because
// some of them (react-helmet-async) cannot be imported by name from plain Node.
export const PRERENDER_OUT_DIR = "node_modules/.cache/runmatch-prerender";

export default defineConfig(({ mode, isSsrBuild }) => ({
  // The app is served at "/" on the Lovable host and at "/shoe-finder/" through the Worker. Preload URLs that
  // the build writes into the JavaScript (lazy chunks and their stylesheets) are therefore relative to the file that
  // asks for them; a root-absolute "/assets/..." would hit the WordPress site and 404 (this broke the PDF download).
  experimental: {
    renderBuiltUrl(_filename, { hostType }) {
      // CSS too: font URLs in index.css must work under /shoe-finder/ (the Worker does not rewrite CSS).
      if (hostType === "js" || hostType === "css") return { relative: true };
      return undefined;
    },
  },
  ssr: isSsrBuild ? { noExternal: true } : undefined,
  build: isSsrBuild ? {
    outDir: PRERENDER_OUT_DIR,
    emptyOutDir: true,
    copyPublicDir: false,
    minify: false,
    // One file: split chunks re-import the entry by URL, and a loader that tags URLs (tsx) then gets two copies of React.
    rollupOptions: { output: { entryFileNames: "entry-prerender.mjs", format: "es", inlineDynamicImports: true } },
  } : {
    rollupOptions: {
      output: {
        entryFileNames: "assets/index.js",
        chunkFileNames: "assets/chunks/[name]-[hash].js",
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === "style.css" || assetInfo.name === "index.css") {
            return "assets/index.css";
          }
          // Stable names: index.html preloads them, and the names carry no build hash to keep in step.
          if (/\.woff2$/.test(assetInfo.name ?? "")) return "assets/fonts/[name][extname]";

          return "assets/[name]-[hash][extname]";
        },
      },
    },
  },
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime"],
  },
}));
