/**
 * HOJE — resumo do dia: números, linha do tempo por horário, confirmações
 * pendentes, lembretes de amanhã e aniversariantes do mês.
 */
import Link from "next/link";
import { Bell, CalendarDays, Clock, Coffee, Gift, Globe, MessageCircle, Plus } from "lucide-react";
import { AoVivo } from "@/components/agenda/ao-vivo";
import { BotaoWhats } from "@/components/agenda/botao-whats";
import { Kpi } from "@/components/agenda/kpi";
import { PedidosOnline } from "@/components/agenda/pedidos-online";
import { FUNDO_STATUS, SeloOnline, SeloStatus } from "@/components/agenda/selo-status";
import { classesBotao } from "@/components/ui/botao";
import { Cartao } from "@/components/ui/cartao";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import {
  abertoNoDia,
  addDias,
  agoraSP,
  aniversarioNoMes,
  bloqueia,
  dataLonga,
  descServicos,
  horarioDe,
  livre,
  msgConfirmar,
  msgLembrete,
  msgParabens,
  noIntervalo,
  ocupacoesDe,
  paraHora,
  partesSP,
  slotsDoDia,
} from "@/lib/agenda";
import { obterConfiguracoes } from "@/lib/configuracoes";
import { agendamentosDoDia, obterProfissionais, pedidosAguardando } from "@/lib/dados";
import { formatarMoeda, iniciais } from "@/lib/formatar";
import { paraPedidoOnline } from "@/lib/pedidos-online";
import { createClient } from "@/lib/supabase/server";
import { urlDoSite } from "@/lib/url-site";
import type { AgendamentoCompleto } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const moedaCurta = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);

function saudacao(min: number) {
  return min < 12 * 60 ? "Bom dia" : min < 18 * 60 ? "Boa tarde" : "Boa noite";
}

export default async function Hoje({ searchParams }: { searchParams: Promise<{ prof?: string; senha?: string }> }) {
  const { prof = "", senha } = await searchParams;
  const agora = agoraSP();
  const hoje = agora.data;
  const amanha = addDias(hoje, 1);

  const supabase = await createClient();
  const [config, profissionais, doDia, deAmanhaTodos, { data: clientesAniv }, aguardando, site] = await Promise.all([
    obterConfiguracoes(),
    obterProfissionais(),
    agendamentosDoDia(hoje),
    agendamentosDoDia(amanha),
    supabase.from("clientes").select("id, nome, telefone, aniversario").not("aniversario", "is", null),
    pedidosAguardando(),
    urlDoSite(),
  ]);
  const pedidos = aguardando.map((a) => paraPedidoOnline(a, config, `${site}/agendar`));

  const h = horarioDe(config);
  const ocupados = ocupacoesDe(doDia);
  const naoCancelados = doDia.filter((a) => a.status !== "cancelado");
  const ativos = doDia.filter((a) => bloqueia(a.status));
  const faltas = doDia.filter((a) => a.status === "faltou").length;
  const previsto = ativos.reduce((s, a) => s + a.valor, 0);
  const confirmados = ativos.filter((a) => a.status !== "agendado" && a.status !== "aguardando").length;
  const proximos = ativos
    .filter((a) => a.status !== "concluido" && a.status !== "aguardando" && partesSP(a.fim).min > agora.min)
    .slice(0, 5);
  // Pedidos online ainda não confirmados ficam no cartão "Pedidos online aguardando".
  const deAmanha = deAmanhaTodos.filter((a) => bloqueia(a.status) && a.status !== "aguardando");
  const abertoHoje = abertoNoDia(h, hoje);
  const livresRestantes = abertoHoje
    ? profissionais.reduce(
        (t, p) => t + slotsDoDia(h).filter((m) => m + h.passo > agora.min && livre(h, ocupados, p.id, m, m + h.passo)).length,
        0,
      )
    : 0;

  const mesAtual = Number(hoje.slice(5, 7));
  const diaHoje = Number(hoje.slice(8, 10));
  const aniversariantes = (clientesAniv ?? [])
    .filter((c) => aniversarioNoMes(c.aniversario, mesAtual))
    .sort((a, b) => a.aniversario!.slice(8).localeCompare(b.aniversario!.slice(8)));

  const profFiltro = profissionais.find((p) => p.id === prof);

  return (
    <>
      <AoVivo />
      {senha === "alterada" && (
        <p role="status" className="mb-6 rounded-xl bg-ok-suave p-3 text-sm text-ok">
          Senha alterada com sucesso.
        </p>
      )}

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-marca-forte">{dataLonga(hoje)}</p>
          <h1 className="font-titulo text-3xl font-semibold tracking-tight text-texto">{saudacao(agora.min)}!</h1>
        </div>
        <Link href="/agendamentos/novo" className={classesBotao("primario")}>
          <Plus className="size-5" aria-hidden /> Novo agendamento
        </Link>
      </div>

      {pedidos.length > 0 && (
        <Cartao className="mb-6 border-marca bg-marca-suave/40 ring-1 ring-marca/20" role="region" aria-labelledby="titulo-pedidos">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="titulo-pedidos" className="flex items-center gap-2 font-semibold text-texto">
              <Globe className="size-5 text-marca-forte" aria-hidden /> Pedidos online aguardando
              <span className="grid min-w-6 place-items-center rounded-full bg-marca px-1.5 text-xs font-bold text-marca-texto">
                {pedidos.length}
              </span>
            </h2>
            <Link href="/agendamento-online" className="text-sm font-medium text-marca-forte hover:underline">
              Link e regras do agendamento online
            </Link>
          </div>
          <p className="mb-3 text-sm text-texto-2">
            Clientes que marcaram pela página de agendamento. O horário já está reservado: confirme (abre o WhatsApp com a
            mensagem pronta) ou recuse para liberar.
          </p>
          <PedidosOnline pedidos={pedidos} />
        </Cartao>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi destaque rotulo="Atendimentos hoje" valor={String(ativos.length)} sub={faltas ? `${faltas} falta(s)` : "na agenda"} />
        <Kpi rotulo="Previsto hoje" valor={moedaCurta(previsto)} sub="em serviços" />
        <Kpi rotulo="Confirmados" valor={`${confirmados}/${ativos.length}`} sub="clientes" />
        <Kpi rotulo="Horários livres" valor={String(livresRestantes)} sub="restantes hoje" />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Cartao>
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-texto">
            <Clock className="size-5 text-marca-forte" aria-hidden /> Linha do tempo
          </h2>
          {profissionais.length > 1 && (
            <div role="group" aria-label="Filtrar por profissional" className="mb-4 flex flex-wrap gap-2">
              <Chip href="/" ativo={!profFiltro}>
                Todos
              </Chip>
              {profissionais.map((p) => (
                <Chip key={p.id} href={`/?prof=${p.id}`} ativo={profFiltro?.id === p.id}>
                  <span className="size-2.5 rounded-full" style={{ background: p.cor }} aria-hidden />
                  {p.nome}
                </Chip>
              ))}
            </div>
          )}
          {!profissionais.length ? (
            <EstadoVazio
              icone={CalendarDays}
              titulo="Cadastre quem atende"
              descricao="A agenda é organizada por profissional. Cadastre pelo menos um para começar."
              acao={
                <Link href="/profissionais" className={classesBotao("primario")}>
                  Cadastrar profissional
                </Link>
              }
            />
          ) : !abertoHoje ? (
            <EstadoVazio
              icone={CalendarDays}
              titulo="Hoje o estabelecimento está fechado"
              descricao="Aproveite o descanso! Veja os próximos dias na Agenda."
              acao={
                <Link href="/agenda" className={classesBotao("secundario")}>
                  Abrir agenda
                </Link>
              }
            />
          ) : (
            <ol className="relative">
              {slotsDoDia(h).map((m) => {
                const f = m + h.passo;
                const profs = profFiltro ? [profFiltro] : profissionais;
                const aqui = naoCancelados.filter((a) => {
                  const ini = partesSP(a.inicio).min;
                  return ini >= m && ini < f && (!profFiltro || a.profissional_id === profFiltro.id);
                });
                const passado = agora.min >= f;
                const ehAgora = agora.min >= m && agora.min < f;
                const livres = profs.filter((p) => livre(h, ocupados, p.id, m, f));
                const linkLivre = `/agendamentos/novo?data=${hoje}&hora=${paraHora(m)}&prof=${livres[0]?.id ?? ""}`;
                const rotuloLivre = profFiltro
                  ? profFiltro.nome
                  : livres.length === 1
                    ? livres[0].nome
                    : `${livres.length} profissionais`;
                return (
                  <li key={m} className="relative grid grid-cols-[52px_minmax(0,1fr)] gap-2.5">
                    <span aria-hidden className="absolute top-0 bottom-0 left-[25px] w-0.5 bg-borda" />
                    <span
                      className={cn(
                        "relative z-[1] mt-2.5 self-start py-0.5 text-center text-xs font-bold",
                        ehAgora ? "rounded-lg bg-marca text-marca-texto" : "bg-superficie text-texto-2",
                        passado && "opacity-60",
                      )}
                    >
                      {paraHora(m)}
                    </span>
                    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 py-1.5">
                      {aqui.map((a) => (
                        <CardAgendamento key={a.id} a={a} />
                      ))}
                      {!aqui.length &&
                        (noIntervalo(h, m, f) ? (
                          <Mudo>
                            <Coffee className="size-4" aria-hidden /> Intervalo
                          </Mudo>
                        ) : !livres.length ? (
                          <Mudo>Ocupado</Mudo>
                        ) : passado ? (
                          <Mudo>Livre (horário já passou)</Mudo>
                        ) : (
                          <Link
                            href={linkLivre}
                            className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-borda px-3 text-sm font-semibold text-marca-forte hover:border-marca hover:bg-marca-suave"
                          >
                            <Plus className="size-4" aria-hidden /> Horário livre
                            <span className="ml-auto truncate text-xs font-medium text-texto-2">{rotuloLivre}</span>
                          </Link>
                        ))}
                      {aqui.length > 0 && livres.length > 0 && !passado && (
                        <Link
                          href={linkLivre}
                          className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-borda px-3 text-xs font-semibold text-marca-forte hover:border-marca hover:bg-marca-suave"
                        >
                          <Plus className="size-4" aria-hidden /> Encaixar
                          <span className="ml-auto truncate font-medium text-texto-2">{rotuloLivre}</span>
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Cartao>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-6">
          <Cartao>
            <h2 className="mb-3 flex items-center gap-2 font-semibold text-texto">
              <MessageCircle className="size-5 text-marca-forte" aria-hidden /> Próximos: confirmar
            </h2>
            {proximos.length ? (
              <ul className="divide-y divide-borda">
                {proximos.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 py-2.5">
                    <HoraPilula>{partesSP(a.inicio).hora}</HoraPilula>
                    <Link href={`/agendamentos/${a.id}`} className="min-w-0 flex-1 hover:underline">
                      <strong className="block truncate text-sm text-texto">{a.cliente?.nome}</strong>
                      <span className="block truncate text-xs text-texto-2">
                        {descServicos(a.itens)} · {a.profissional?.nome}
                      </span>
                    </Link>
                    <BotaoWhats
                      somenteIcone
                      telefone={a.cliente?.telefone}
                      mensagem={msgConfirmar(a, config)}
                      rotulo={`Confirmar horário de ${a.cliente?.nome} pelo WhatsApp`}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-texto-2">Nenhum atendimento pendente para hoje.</p>
            )}
          </Cartao>

          <Cartao>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-semibold text-texto">
                <Bell className="size-5 text-marca-forte" aria-hidden /> Lembretes de amanhã
              </h2>
              <span className="text-xs text-texto-2">{dataLonga(amanha).split(",")[0]}</span>
            </div>
            {deAmanha.length ? (
              <>
                <ul className="divide-y divide-borda">
                  {deAmanha.slice(0, 6).map((a) => (
                    <li key={a.id} className="flex items-center gap-3 py-2.5">
                      <HoraPilula>{partesSP(a.inicio).hora}</HoraPilula>
                      <div className="min-w-0 flex-1">
                        <strong className="block truncate text-sm text-texto">{a.cliente?.nome}</strong>
                        <span className="block truncate text-xs text-texto-2">{descServicos(a.itens)}</span>
                      </div>
                      <BotaoWhats
                        pequeno
                        icone={Bell}
                        telefone={a.cliente?.telefone}
                        mensagem={msgLembrete(a, config, hoje)}
                        rotulo={`Enviar lembrete para ${a.cliente?.nome}`}
                      >
                        Lembrete
                      </BotaoWhats>
                    </li>
                  ))}
                </ul>
                {deAmanha.length > 6 && (
                  <Link href={`/agenda?data=${amanha}`} className={classesBotao("secundario", "mt-3 w-full")}>
                    Ver todos os {deAmanha.length} de amanhã
                  </Link>
                )}
              </>
            ) : (
              <p className="text-sm text-texto-2">
                {abertoNoDia(h, amanha) ? "Nenhum horário marcado para amanhã ainda." : "Amanhã o estabelecimento está fechado."}
              </p>
            )}
          </Cartao>

          <Cartao>
            <h2 className="mb-3 flex items-center gap-2 font-semibold text-texto">
              <Gift className="size-5 text-marca-forte" aria-hidden /> Aniversariantes do mês
            </h2>
            {aniversariantes.length ? (
              <ul className="divide-y divide-borda">
                {aniversariantes.map((c) => {
                  const dia = Number(c.aniversario!.slice(8, 10));
                  return (
                    <li key={c.id} className="flex items-center gap-3 py-2.5">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-destaque-suave text-sm font-bold text-destaque-forte">
                        {iniciais(c.nome)}
                      </span>
                      <Link href={`/clientes/${c.id}`} className="min-w-0 flex-1 hover:underline">
                        <strong className="block truncate text-sm text-texto">{c.nome}</strong>
                        <span className="block text-xs text-texto-2">
                          {dia === diaHoje ? "Faz aniversário hoje!" : `Dia ${dia}${dia < diaHoje ? " (já passou)" : ""}`}
                        </span>
                      </Link>
                      <BotaoWhats
                        somenteIcone
                        icone={Gift}
                        telefone={c.telefone}
                        mensagem={msgParabens(c.nome, config)}
                        rotulo={`Enviar parabéns para ${c.nome}`}
                      />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-texto-2">Nenhum aniversariante neste mês.</p>
            )}
          </Cartao>
        </div>
      </div>
      <p className="mt-6 text-center text-xs text-texto-2">
        Previsto hoje: {formatarMoeda(previsto)} · {naoCancelados.length} na agenda
      </p>
    </>
  );
}

function Chip({ href, ativo, children }: { href: string; ativo: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={ativo ? "true" : undefined}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium",
        ativo ? "border-marca bg-marca-suave text-marca-forte" : "border-borda bg-superficie text-texto-2 hover:bg-superficie-2",
      )}
    >
      {children}
    </Link>
  );
}

function Mudo({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-10 items-center gap-2 rounded-xl bg-superficie-2 px-3 text-sm text-texto-2">{children}</div>
  );
}

function HoraPilula({ children }: { children: React.ReactNode }) {
  return (
    <span className="shrink-0 rounded-lg bg-marca-suave px-2 py-1 text-xs font-bold text-marca-forte tabular-nums">
      {children}
    </span>
  );
}

function CardAgendamento({ a }: { a: AgendamentoCompleto }) {
  const i = partesSP(a.inicio);
  const f = partesSP(a.fim);
  return (
    <Link
      href={`/agendamentos/${a.id}`}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-xl border border-borda border-l-4 p-2.5 pl-3 hover:shadow-sm",
        FUNDO_STATUS[a.status],
      )}
      style={{ borderLeftColor: a.profissional?.cor }}
    >
      <span className="min-w-0 flex-1">
        <strong className="block truncate text-sm text-texto">{a.cliente?.nome}</strong>
        <span className="block truncate text-xs text-texto-2">{descServicos(a.itens)}</span>
        <span className="block truncate text-xs text-texto-2">
          {i.hora}–{f.hora} · {a.profissional?.nome}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <SeloStatus status={a.status} />
        {a.origem === "online" && <SeloOnline />}
      </span>
    </Link>
  );
}
