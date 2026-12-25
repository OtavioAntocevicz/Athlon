import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import path from "path";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      // Registro via virtual:pwa-register em main.tsx (reload ao ativar SW novo)
      injectRegister: null,
      includeAssets: ["logo.png", "icon-192.png", "icon-512.png", "push-handler.js"],
      workbox: {
        importScripts: ["push-handler.js"],
        // Sentry carrega sob demanda; não entra no download inicial do PWA.
        globIgnores: ["**/node_modules/**/*", "**/sentry-sdk-*.js"],
        navigateFallback: "index.html",
        navigateFallbackDenylist: [/^\/api/, /\/[^/?]+\.[^/]+$/],
      },
      manifest: {
        name: "ATHLON",
        short_name: "ATHLON",
        description: "Gestão esportiva para treinadores e atletas",
        start_url: "/",
        scope: "/",
        theme_color: "#F3F2EF",
        background_color: "#F3F2EF",
        display: "standalone",
        orientation: "portrait",
        icons: [
          {
            src: "/logo.png",
            sizes: "1024x1024",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
    },
  },
});
