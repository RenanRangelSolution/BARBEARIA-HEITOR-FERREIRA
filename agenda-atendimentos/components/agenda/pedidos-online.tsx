"use client";

/**
 * PEDIDOS ONLINE AGUARDANDO — pedidos feitos pelo cliente na página /agendar.
 *
 * - Confirmar: muda para "confirmado" e abre o WhatsApp do cliente com a confirmação pronta.
 * - Recusar: pergunta antes, cancela (o horário fica livre) e oferece uma mensagem
 *   sugerindo outro horário.
 * As mensagens chegam prontas do servidor (lib/agenda.ts → msgPedidoConfirmado / msgPedidoRecusado).
 */
import Link from "next/link";
import { Check, Clock, X } from "lucide-react";
import { useState, useTransition } from "react";
import { responderPedido } from "@/app/(app)/agendamentos/actions";
import { BotaoWhats } from "@/components/agenda/botao-whats";
import { Botao } from "@/components/ui/botao";
import { useConfirmar } from "@/components/ui/confirmar";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { linkWhatsApp } from "@/lib/whatsapp";

export type PedidoOnline = {
  id: string;
  cliente: string;
  telefone: string | null;
  servicos: string;
  /** "Ter, 30/09 · 10:00–10:30" */
  quando: string;
  profissional: string;
  cor: string;
  /** "há 35 min" */
  recebido: string;
  observacoes: string | null;
  msgConfirmar: string;
  msgRecusar: string;
};

export function PedidosOnline({ pedidos, detalhe }: { pedidos: PedidoOnline[]; detalhe?: boolean }) {
  const toast = useToast();
  const confirmar = useConfirmar();
  const [pendente, iniciar] = useTransition();
  const [recusado, setRecusado] = useState<PedidoOnline | null>(null);

  function aceitar(p: PedidoOnline) {
    // O link do WhatsApp abre sozinho (é um <a>); aqui só gravamos o novo status.
    iniciar(async () => {
      const r = await responderPedido(p.id, "confirmar");
      if (r.ok) toast.sucesso(`${r.mensagem} Envie a confirmação no WhatsApp que abriu.`);
      else toast.erro(r.mensagem ?? "Não foi possível confirmar.");
    });
  }

  async function recusar(p: PedidoOnline) {
    const ok = await confirmar({
      titulo: "Recusar este pedido?",
      mensagem: `${p.cliente} · ${p.quando}. O horário volta a ficar livre e, em seguida, você pode mandar uma mensagem sugerindo outro horário.`,
      textoConfirmar: "Recusar pedido",
      perigo: true,
    });
    if (!ok) return;
    iniciar(async () => {
      const r = await responderPedido(p.id, "recusar");
      if (r.ok) {
        toast.sucesso(r.mensagem ?? "Pedido recusado.");
        setRecusado(p);
      } else toast.erro(r.mensagem ?? "Não foi possível recusar.");
    });
  }

  return (
    <>
      {pedidos.length > 0 && (
        <ul className={cn("grid grid-cols-[minmax(0,1fr)] gap-3", !detalhe && "lg:grid-cols-2")}>
          {pedidos.map((p) => (
            <li key={p.id} className="min-w-0 rounded-xl border border-borda bg-superficie p-3">
              {!detalhe && (
                <Link href={`/agendamentos/${p.id}`} className="block min-w-0 rounded-lg hover:underline">
                  <strong className="block truncate text-texto">{p.cliente}</strong>
                </Link>
              )}
              <p className="text-sm font-semibold text-marca-forte">{p.quando}</p>
              <p className="flex min-w-0 items-center gap-1.5 text-sm text-texto-2">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.cor }} aria-hidden />
                <span className="truncate">
                  {p.servicos} · {p.profissional}
                </span>
              </p>
              {p.observacoes && <p className="mt-1 line-clamp-2 text-xs text-texto-2">“{p.observacoes}”</p>}
              <p className="mt-1 flex items-center gap-1 text-xs text-texto-2">
                <Clock className="size-3.5" aria-hidden /> Pedido recebido {p.recebido}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href={linkWhatsApp(p.telefone, p.msgConfirmar)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => aceitar(p)}
                  aria-disabled={pendente || undefined}
                  aria-label={`Confirmar pedido de ${p.cliente} e avisar pelo WhatsApp`}
                  className={cn(
                    "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-ok px-4 text-sm font-semibold whitespace-nowrap text-white hover:opacity-90 dark:text-black",
                    pendente && "pointer-events-none opacity-60",
                  )}
                  data-acao="confirmar-pedido"
                >
                  <Check className="size-5" aria-hidden /> Confirmar
                </a>
                <Botao
                  variante="secundario"
                  className="flex-1 text-perigo"
                  disabled={pendente}
                  onClick={() => recusar(p)}
                  aria-label={`Recusar pedido de ${p.cliente}`}
                  data-acao="recusar-pedido"
                >
                  <X className="size-5" aria-hidden /> Recusar
                </Botao>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal aberto={Boolean(recusado)} onFechar={() => setRecusado(null)} titulo="Sugerir outro horário?">
        {recusado && (
          <div className="space-y-4">
            <p className="text-sm text-texto-2">
              O pedido de <strong className="text-texto">{recusado.cliente}</strong> foi recusado e o horário ficou livre.
              Envie esta mensagem pelo WhatsApp (dá para editar antes de enviar):
            </p>
            <p className="rounded-xl bg-superficie-2 p-3 text-sm whitespace-pre-line text-texto">{recusado.msgRecusar}</p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Botao variante="secundario" onClick={() => setRecusado(null)}>
                Agora não
              </Botao>
              <BotaoWhats telefone={recusado.telefone} mensagem={recusado.msgRecusar}>
                Enviar pelo WhatsApp
              </BotaoWhats>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
