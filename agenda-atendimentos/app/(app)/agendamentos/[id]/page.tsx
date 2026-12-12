/** Detalhe de um atendimento: status, WhatsApp (confirmar / lembrete), editar e excluir. */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bell, Globe, Pencil, UserRound } from "lucide-react";
import { BotaoWhats } from "@/components/agenda/botao-whats";
import { PedidosOnline } from "@/components/agenda/pedidos-online";
import { SeloOnline, SeloStatus } from "@/components/agenda/selo-status";
import { classesBotao } from "@/components/ui/botao";
import { Cartao } from "@/components/ui/cartao";
import { agoraSP, bloqueia, dataLonga, descServicos, duracaoMin, fmtDuracao, msgConfirmar, msgLembrete, partesSP } from "@/lib/agenda";
import { obterConfiguracoes } from "@/lib/configuracoes";
import { obterAgendamento } from "@/lib/dados";
import { formatarMoeda, formatarTelefone, iniciais } from "@/lib/formatar";
import { haQuantoTempo, paraPedidoOnline } from "@/lib/pedidos-online";
import { urlDoSite } from "@/lib/url-site";
import { linkWhatsApp } from "@/lib/whatsapp";
import { AcoesAgendamento } from "./acoes-agendamento";

export const metadata: Metadata = { title: "Atendimento" };

export default async function DetalheAgendamento({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ novo?: string }>;
}) {
  const [{ id }, { novo }] = await Promise.all([params, searchParams]);
  const [a, config, site] = await Promise.all([obterAgendamento(id), obterConfiguracoes(), urlDoSite()]);
  if (!a) notFound();
  const i = partesSP(a.inicio);
  const f = partesSP(a.fim);
  const hoje = agoraSP().data;
  const futuro = i.data >= hoje && bloqueia(a.status) && a.status !== "concluido";
  const aguardando = a.status === "aguardando";

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href={`/agenda?data=${i.data}`}
        className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-marca-forte hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> Agenda do dia
      </Link>

      {a.origem === "online" && (
        <section
          aria-label="Pedido online"
          className={
            aguardando
              ? "mb-4 rounded-2xl border border-marca bg-marca-suave/40 p-4"
              : "mb-4 flex items-center gap-2 rounded-2xl bg-superficie-2 p-3 text-sm text-texto-2"
          }
        >
          {aguardando ? (
            <>
              <p className="mb-1 flex items-center gap-2 font-semibold text-texto">
                <Globe className="size-5 text-marca-forte" aria-hidden /> Pedido online aguardando confirmação
              </p>
              <p className="mb-3 text-sm text-texto-2">
                {a.cliente?.nome} marcou pela página de agendamento ({haQuantoTempo(a.created_at)}). O horário já está
                reservado.
              </p>
            </>
          ) : (
            <>
              <Globe className="size-4 shrink-0 text-marca-forte" aria-hidden />
              Marcado pelo cliente na página de agendamento online ({haQuantoTempo(a.created_at)}).
            </>
          )}
          {/* Fica sempre montado: depois de recusar, a janela "Sugerir outro horário" continua aberta. */}
          <PedidosOnline detalhe pedidos={aguardando ? [paraPedidoOnline(a, config, `${site}/agendar`)] : []} />
        </section>
      )}

      {novo && a.cliente?.telefone && futuro && !aguardando && (
        <div role="status" className="mb-4 flex flex-col gap-3 rounded-2xl bg-ok-suave p-4 text-ok sm:flex-row sm:items-center">
          <p className="flex-1 text-sm font-medium">Agendamento salvo! Quer enviar a confirmação pelo WhatsApp agora?</p>
          <BotaoWhats telefone={a.cliente.telefone} mensagem={msgConfirmar(a, config)}>
            Enviar confirmação
          </BotaoWhats>
        </div>
      )}

      <Cartao className="space-y-5">
        <div className="flex items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-marca-suave text-lg font-bold text-marca-forte">
            {iniciais(a.cliente?.nome)}
          </span>
          <div className="min-w-0">
            <span className="flex flex-wrap gap-1.5">
              <SeloStatus status={a.status} />
              {a.origem === "online" && <SeloOnline />}
            </span>
            <h1 className="mt-1 font-titulo text-2xl font-semibold break-words text-texto">{a.cliente?.nome ?? "Cliente removido"}</h1>
            <p className="text-sm text-texto-2">{descServicos(a.itens)}</p>
          </div>
        </div>

        <dl className="grid grid-cols-[100px_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
          <dt className="text-texto-2">Data</dt>
          <dd className="text-texto">{dataLonga(i.data)}</dd>
          <dt className="text-texto-2">Horário</dt>
          <dd className="text-texto">
            {i.hora} às {f.hora} ({fmtDuracao(duracaoMin(a.inicio, a.fim))})
          </dd>
          <dt className="text-texto-2">Profissional</dt>
          <dd className="flex items-center gap-2 text-texto">
            <span className="size-2.5 rounded-full" style={{ background: a.profissional?.cor }} aria-hidden />
            {a.profissional?.nome}
          </dd>
          <dt className="text-texto-2">Serviços</dt>
          <dd className="text-texto">
            <ul>
              {a.itens.map((s, n) => (
                <li key={n} className="flex justify-between gap-2">
                  <span className="min-w-0">{s.nome}</span>
                  <span className="shrink-0 text-texto-2">{formatarMoeda(s.preco)}</span>
                </li>
              ))}
            </ul>
          </dd>
          <dt className="text-texto-2">Valor</dt>
          <dd className="font-semibold text-texto">{formatarMoeda(a.valor)}</dd>
          {a.cliente?.telefone && (
            <>
              <dt className="text-texto-2">WhatsApp</dt>
              <dd className="text-texto">{formatarTelefone(a.cliente.telefone)}</dd>
            </>
          )}
          {a.observacoes && (
            <>
              <dt className="text-texto-2">Obs.</dt>
              <dd className="whitespace-pre-line text-texto">{a.observacoes}</dd>
            </>
          )}
        </dl>

        <AcoesAgendamento id={a.id} status={a.status} dataDia={i.data} />

        {futuro && !aguardando && a.cliente && (
          <section>
            <h2 className="mb-2 text-sm font-semibold text-texto-2">WhatsApp</h2>
            <div className="flex flex-wrap gap-2">
              <BotaoWhats telefone={a.cliente.telefone} mensagem={msgConfirmar(a, config)}>
                Confirmar horário
              </BotaoWhats>
              <a
                href={linkWhatsApp(a.cliente.telefone, msgLembrete(a, config, hoje))}
                target="_blank"
                rel="noopener noreferrer"
                className={classesBotao("secundario")}
              >
                <Bell className="size-5" aria-hidden /> Lembrete
              </a>
            </div>
          </section>
        )}

        <div className="flex flex-wrap gap-2 border-t border-borda pt-4">
          <Link href={`/agendamentos/${a.id}/editar`} className={classesBotao("primario")}>
            <Pencil className="size-4" aria-hidden /> Editar
          </Link>
          {a.cliente && (
            <Link href={`/clientes/${a.cliente.id}`} className={classesBotao("secundario")}>
              <UserRound className="size-4" aria-hidden /> Ver cliente
            </Link>
          )}
        </div>
      </Cartao>
    </div>
  );
}
