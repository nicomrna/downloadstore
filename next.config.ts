import type { NextConfig } from 'next'

/**
 * Nota: en Next.js 16 el modo dinámico no se define globalmente en la config,
 * sino por ruta con `export const dynamic = 'force-dynamic'`
 * (ya incluido en app/page.tsx y app/api/claim-free/route.ts).
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
}

export default nextConfig
