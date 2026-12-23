import type { NextConfig } from "next";

// Orígenes del WebView de la app: Android (`https`) e iOS (`capacitor`).
const ORIGENES_APP = ["https://localhost", "capacitor://localhost"];

// Desde E.1.5 web/ es landing + API: sin next-pwa. El service worker de la app
// (push y caché de pictogramas) se mudó a mobile/worker y lo decide E.1.6.
const nextConfig: NextConfig = {
  turbopack: {},
  // Sin esto, `next dev` y `next build` corridos por un agente (y el CI de test:auth) terminan con
  // exit 1 cuando la versión tiene avisos de seguridad. Los avisos los vigila `npm audit
  // --omit=dev` como check bloqueante del CI (SEC-19, corrección 14 del plan del Bloque E).
  experimental: { agentUpgrade: false },
  // E.3.3 y E.6: la app llama a /api con Bearer desde otro origen, y cada plataforma tiene el suyo.
  // Allow-Origin admite un único valor, así que hay una regla por origen, condicionada con `has`
  // (Next la compara con el valor entero). Un origen que no está en la lista no recibe permiso.
  // Sin Allow-Credentials: la cookie no viaja cross-origin, el token sí (lo pone la app).
  async headers() {
    return [
      // En todas las respuestas, también las negadas: evita que una caché mezcle orígenes.
      { source: "/api/:path*", headers: [{ key: "Vary", value: "Origin" }] },
      ...ORIGENES_APP.map((origen) => ({
        source: "/api/:path*",
        has: [{ type: "header" as const, key: "origin", value: origen }],
        headers: [
          { key: "Access-Control-Allow-Origin", value: origen },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Authorization, Content-Type" },
        ],
      })),
    ];
  },
};

export default nextConfig;
