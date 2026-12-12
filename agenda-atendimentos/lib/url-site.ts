/**
 * Endereço público do app (ex.: https://studio.vercel.app), descoberto pela própria
 * requisição — funciona na Vercel, em domínio próprio e no localhost sem configurar nada.
 * Usado no link/QR Code da página /agendar e nas mensagens de WhatsApp.
 */
import "server-only";
import { headers } from "next/headers";

export async function urlDoSite() {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000").split(",")[0].trim();
  const local = /^(localhost|127\.|\[::1\])/.test(host);
  const proto = (h.get("x-forwarded-proto") ?? (local ? "http" : "https")).split(",")[0].trim();
  return `${proto}://${host}`;
}
