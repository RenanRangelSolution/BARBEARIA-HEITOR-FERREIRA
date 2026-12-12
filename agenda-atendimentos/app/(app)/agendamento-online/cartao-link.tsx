"use client";

/**
 * Cartão com o LINK público do agendamento: copiar, abrir, compartilhar no WhatsApp
 * e QR Code (gerado no navegador com a biblioteca "qrcode") para baixar em PNG —
 * pronto para imprimir no balcão, no espelho ou no Instagram.
 */
import { Check, Copy, Download, ExternalLink, Globe, Share2 } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Botao, classesBotao } from "@/components/ui/botao";
import { Cartao } from "@/components/ui/cartao";
import { useToast } from "@/components/ui/toast";
import { linkWhatsApp } from "@/lib/whatsapp";

/** Monta o PNG de divulgação: título, nome do negócio, QR Code e o endereço. */
async function gerarCartaz(url: string, nome: string, cor: string) {
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, url, { width: 640, margin: 1, errorCorrectionLevel: "M" });
  const L = 800;
  const A = 1000;
  const c = document.createElement("canvas");
  c.width = L;
  c.height = A;
  const g = c.getContext("2d");
  if (!g) return "";
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, L, A);
  g.fillStyle = cor;
  g.fillRect(0, 0, L, 16);
  g.textAlign = "center";
  g.fillStyle = cor;
  g.font = "bold 54px system-ui, -apple-system, 'Segoe UI', sans-serif";
  g.fillText("Agende seu horário", L / 2, 104);
  g.fillStyle = "#333333";
  g.font = "32px system-ui, -apple-system, 'Segoe UI', sans-serif";
  g.fillText(nome.length > 40 ? `${nome.slice(0, 39)}…` : nome, L / 2, 156);
  g.drawImage(qr, (L - 640) / 2, 196, 640, 640);
  g.fillStyle = "#555555";
  g.font = "26px system-ui, -apple-system, 'Segoe UI', sans-serif";
  g.fillText("Aponte a câmera do celular", L / 2, 890);
  g.font = "22px ui-monospace, 'Cascadia Mono', monospace";
  const semProtocolo = url.replace(/^https?:\/\//, "");
  g.fillText(semProtocolo.length > 56 ? `${semProtocolo.slice(0, 55)}…` : semProtocolo, L / 2, 940);
  return c.toDataURL("image/png");
}

export function CartaoLink({ url, nome, cor, ligado }: { url: string; nome: string; cor: string; ligado: boolean }) {
  const toast = useToast();
  const [cartaz, setCartaz] = useState("");
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    let ativo = true;
    gerarCartaz(url, nome, cor)
      .then((png) => ativo && setCartaz(png))
      .catch(() => ativo && setCartaz(""));
    return () => {
      ativo = false;
    };
  }, [url, nome, cor]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      toast.sucesso("Link copiado! Cole no Instagram, no Google ou mande no WhatsApp.");
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      toast.erro("Não foi possível copiar. Selecione o link e copie manualmente.");
    }
  }

  const convite = `Agora você pode marcar seu horário no ${nome} pela internet, a qualquer hora e sem esperar resposta: ${url}`;

  return (
    <Cartao className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold text-texto">
          <Globe className="size-5 text-marca-forte" aria-hidden /> Seu link de agendamento
        </h2>
        <span
          className={
            ligado
              ? "shrink-0 rounded-full bg-ok-suave px-2.5 py-0.5 text-xs font-semibold text-ok"
              : "shrink-0 rounded-full bg-alerta-suave px-2.5 py-0.5 text-xs font-semibold text-alerta"
          }
        >
          {ligado ? "Ligado" : "Desligado"}
        </span>
      </div>

      <div className="flex min-w-0 items-center gap-2 rounded-xl border border-borda bg-superficie-2 p-1.5 pl-3">
        <code className="min-w-0 flex-1 truncate text-sm text-texto" data-link-publico>
          {url}
        </code>
        <Botao variante="primario" onClick={copiar} aria-label="Copiar link de agendamento" className="shrink-0 px-3">
          {copiado ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copiado ? "Copiado" : "Copiar"}
        </Botao>
      </div>

      <div className="flex flex-wrap gap-2">
        <a
          href={linkWhatsApp("", convite)}
          target="_blank"
          rel="noopener noreferrer"
          className={classesBotao("secundario", "flex-1 basis-56")}
        >
          <Share2 className="size-4" aria-hidden /> Compartilhar no WhatsApp
        </a>
        <a href={url} target="_blank" rel="noopener noreferrer" className={classesBotao("secundario", "flex-1 basis-40")}>
          <ExternalLink className="size-4" aria-hidden /> Abrir página
        </a>
      </div>

      <div className="grid gap-4 border-t border-borda pt-4 sm:grid-cols-[160px_minmax(0,1fr)] sm:items-center">
        <div className="mx-auto grid size-40 place-items-center overflow-hidden rounded-xl border border-borda bg-white p-1">
          {cartaz ? (
            // eslint-disable-next-line @next/next/no-img-element -- imagem gerada no navegador (data URL)
            <img src={cartaz} alt={`QR Code do agendamento online de ${nome}`} className="size-full object-contain" />
          ) : (
            <span className="text-xs text-neutral-500">Gerando QR Code...</span>
          )}
        </div>
        <div className="space-y-2 text-sm text-texto-2">
          <p>
            <strong className="text-texto">QR Code para divulgar.</strong> Imprima no balcão, no espelho, no cartão de visita
            ou poste nos stories: o cliente aponta a câmera e já cai na página de agendamento.
          </p>
          <a
            href={cartaz || undefined}
            download="qrcode-agendamento.png"
            aria-disabled={!cartaz || undefined}
            className={classesBotao("secundario", !cartaz ? "pointer-events-none opacity-60" : undefined)}
          >
            <Download className="size-4" aria-hidden /> Baixar QR Code (PNG)
          </a>
        </div>
      </div>

      {!ligado && (
        <p className="rounded-xl bg-alerta-suave p-3 text-sm text-alerta">
          O agendamento online está desligado. Quem abrir o link verá um aviso com o seu WhatsApp.
        </p>
      )}
    </Cartao>
  );
}
