// Arquivo .mjs (e não .ts): o servidor da Hostinger não roda o compilador nativo
// do Next.js (glibc antiga), e o fallback WASM não consegue carregar next.config.ts.

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Upload da logo (até 1 MB) passa por Server Action: o padrão do Next é 1 MB no total.
    serverActions: { bodySizeLimit: "2mb" },
  },
};

export default nextConfig;
