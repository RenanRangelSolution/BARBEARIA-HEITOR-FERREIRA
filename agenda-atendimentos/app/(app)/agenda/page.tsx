/**
 * AGENDA — visão do DIA (uma coluna por profissional, toque num espaço livre
 * para agendar) e da SEMANA (cartões por dia). Filtros ficam na URL:
 *   /agenda?data=2025-03-10&modo=dia|semana&prof=<id>
 */
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Globe, Plus } from "lucide-react";
import { AoVivo } from "@/components/agenda/ao-vivo";
import { FUNDO_STATUS } from "@/components/agenda/selo-status";
import { classesBotao } from "@/components/ui/botao";
import { Cartao } from "@/components/ui/cartao";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import {
  STATUS,
  abertoNoDia,
  addDias,
  agoraSP,
  bloqueia,
  dataLonga,
  descServicos,
  diaMesAno,
  diaMesCurto,
  duracaoMin,
  horarioDe,
  inicioSemana,
  livre,
  ocupacoesDe,
  paraHora,
  partesSP,
  primeiroNome,
  semanaCurta,
  slotsDoDia,
  temIntervalo,
} from "@/lib/agenda";
import { obterConfiguracoes } from "@/lib/configuracoes";
import { agendamentosDoDia, agendamentosEntre, obterProfissionais } from "@/lib/dados";
import type { AgendamentoCompleto, Profissional } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { FiltroProfissional } from "./filtro-profissional";

export const metadata: Metadata = { title: "Agenda" };

const PX_POR_MIN = 1.6;
const moedaCurta = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);

type Busca = { data?: string; modo?: string; prof?: string };

export default async function PaginaAgenda({ searchParams }: { searchParams: Promise<Busca> }) {
  const sp = await searchParams;
  const hoje = agoraSP().data;
  const data = sp.data && /^\d{4}-\d{2}-\d{2}$/.test(sp.data) ? sp.data : hoje;
  const modo = sp.modo === "semana" ? "semana" : "dia";
  const [config, profissionais] = await Promise.all([obterConfiguracoes(), obterProfissionais()]);
  const prof = profissionais.find((p) => p.id === sp.prof)?.id ?? "";
  const h = horarioDe(config);

  const url = (mudar: Partial<Busca>) => {
    const p = new URLSearchParams();
    const v = { data, modo, prof, ...mudar };
    if (v.data && v.data !== hoje) p.set("data", v.data);
    if (v.modo === "semana") p.set("modo", "semana");
    if (v.prof) p.set("prof", v.prof);
    const q = p.toString();
    return q ? `/agenda?${q}` : "/agenda";
  };

  const passo = modo === "dia" ? 1 : 7;
  const ini = inicioSemana(data);
  const titulo = modo === "dia" ? dataLonga(data) : `${diaMesCurto(ini)} – ${diaMesAno(addDias(ini, 6))}`;

  return (
    <>
      <AoVivo />
      <h1 className="sr-only">Agenda</h1>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="min-w-0 flex-1 basis-full font-titulo text-2xl font-semibold text-texto sm:basis-auto" aria-live="polite">
          {titulo}
        </h2>
        <div role="group" aria-label="Tipo de visualização" className="inline-flex rounded-xl border border-borda bg-superficie p-1">
          {(["dia", "semana"] as const).map((m) => (
            <Link
              key={m}
              href={url({ modo: m })}
              aria-current={modo === m ? "true" : undefined}
              className={cn(
                "grid min-h-9 min-w-20 place-items-center rounded-lg px-3 text-sm font-semibold",
                modo === m ? "bg-marca text-marca-texto" : "text-texto-2 hover:bg-superficie-2",
              )}
            >
              {m === "dia" ? "Dia" : "Semana"}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Link
            href={url({ data: addDias(data, -passo) })}
            aria-label={modo === "dia" ? "Dia anterior" : "Semana anterior"}
            className={classesBotao("secundario", "w-11 px-0")}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Link>
          <Link href={url({ data: hoje })} className={classesBotao("secundario")}>
            Hoje
          </Link>
          <Link
            href={url({ data: addDias(data, passo) })}
            aria-label={modo === "dia" ? "Próximo dia" : "Próxima semana"}
            className={classesBotao("secundario", "w-11 px-0")}
          >
            <ChevronRight className="size-5" aria-hidden />
          </Link>
        </div>
        {modo === "semana" && profissionais.length > 1 && <FiltroProfissional profissionais={profissionais} atual={prof} />}
        <Link href={`/agendamentos/novo?data=${data}${prof ? `&prof=${prof}` : ""}`} className={classesBotao("primario", "sm:ml-auto")}>
          <Plus className="size-5" aria-hidden /> Novo
        </Link>
      </div>

      {!profissionais.length ? (
        <EstadoVazio
          icone={CalendarDays}
          titulo="Nenhum profissional ativo"
          descricao="Cadastre quem atende para montar a agenda."
          acao={
            <Link href="/profissionais" className={classesBotao("primario")}>
              Cadastrar profissional
            </Link>
          }
        />
      ) : modo === "dia" ? (
        <GradeDia data={data} hoje={hoje} profissionais={profissionais} h={h} />
      ) : (
        <Semana inicio={ini} hoje={hoje} profissionais={profissionais} prof={prof} h={h} />
      )}
    </>
  );
}

async function GradeDia({
  data,
  hoje,
  profissionais,
  h,
}: {
  data: string;
  hoje: string;
  profissionais: Profissional[];
  h: ReturnType<typeof horarioDe>;
}) {
  if (!abertoNoDia(h, data)) {
    return (
      <EstadoVazio
        icone={CalendarDays}
        titulo="Fechado neste dia"
        descricao="O estabelecimento não atende neste dia da semana. Use as setas para ir para outra data."
      />
    );
  }
  const ags = (await agendamentosDoDia(data)).filter((a) => a.status !== "cancelado");
  const ocupados = ocupacoesDe(ags);
  const agora = agoraSP();
  const limite = data < hoje ? Infinity : data === hoje ? agora.min : -Infinity; // antes disso já passou
  const y = (m: number) => (m - h.abre) * PX_POR_MIN;
  const altura = (h.fecha - h.abre) * PX_POR_MIN;
  const colunas = `44px repeat(${profissionais.length}, minmax(84px, 1fr))`;

  return (
    <Cartao className="p-2 sm:p-3">
      <div className="overflow-x-auto">
        <div style={{ minWidth: 44 + profissionais.length * 88 }}>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-1 pb-2" style={{ gridTemplateColumns: colunas }}>
            <span />
            {profissionais.map((p) => (
              <span key={p.id} className="flex min-w-0 items-center justify-center gap-1.5 text-sm font-bold text-texto">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.cor }} aria-hidden />
                <span className="truncate">{primeiroNome(p.nome)}</span>
              </span>
            ))}
          </div>
          <div className="relative grid gap-1" style={{ gridTemplateColumns: colunas, height: altura }}>
            <div className="relative" aria-hidden>
              {slotsDoDia(h).map((m) => (
                <span
                  key={m}
                  className={cn("absolute right-1 text-[11px] text-texto-2 tabular-nums", m % 60 !== 0 && "opacity-55")}
                  style={{ top: y(m) - 1 }}
                >
                  {paraHora(m)}
                </span>
              ))}
            </div>
            {profissionais.map((p) => (
              <div
                key={p.id}
                role="group"
                aria-label={`Agenda de ${p.nome}`}
                className="relative rounded-lg bg-superficie-2/60"
                style={{
                  backgroundImage: `repeating-linear-gradient(to bottom, var(--borda) 0 1px, transparent 1px ${h.passo * PX_POR_MIN}px)`,
                }}
              >
                {temIntervalo(h) && (
                  <div
                    className="absolute inset-x-0 grid place-items-center rounded-md bg-superficie-2 text-xs text-texto-2"
                    style={{ top: y(h.intIni), height: (h.intFim - h.intIni) * PX_POR_MIN }}
                  >
                    Intervalo
                  </div>
                )}
                {slotsDoDia(h)
                  .filter((m) => m + h.passo > limite && livre(h, ocupados, p.id, m, m + h.passo))
                  .map((m) => (
                    <Link
                      key={m}
                      href={`/agendamentos/novo?data=${data}&hora=${paraHora(m)}&prof=${p.id}`}
                      aria-label={`Agendar com ${p.nome} às ${paraHora(m)}`}
                      className="group absolute inset-x-0.5 flex items-center justify-center rounded-md text-xs font-semibold text-transparent [@media(hover:none)]:text-texto-2/40 hover:bg-marca-suave hover:text-marca-forte focus-visible:bg-marca-suave focus-visible:text-marca-forte"
                      style={{ top: y(m), height: h.passo * PX_POR_MIN }}
                    >
                      <Plus className="size-3.5" aria-hidden />
                      {paraHora(m)}
                    </Link>
                  ))}
                {ags
                  .filter((a) => a.profissional_id === p.id)
                  .map((a) => (
                    <BlocoAgendamento key={a.id} a={a} top={y(partesSP(a.inicio).min)} altura={duracaoMin(a.inicio, a.fim) * PX_POR_MIN - 3} />
                  ))}
              </div>
            ))}
            {data === hoje && agora.min >= h.abre && agora.min <= h.fecha && (
              <div
                aria-hidden
                className="pointer-events-none absolute right-0 left-11 z-[4] h-0.5 bg-perigo"
                style={{ top: y(agora.min) }}
              >
                <span className="absolute -top-1 -left-1.5 size-2.5 rounded-full bg-perigo" />
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-texto-2">
        <Legenda cor="var(--marca)">Aguardando (online)</Legenda>
        <Legenda cor="var(--info)">Agendado</Legenda>
        <Legenda cor="var(--ok)">Confirmado</Legenda>
        <Legenda cor="var(--alerta)">Faltou</Legenda>
        <span>Toque num espaço livre para agendar</span>
      </div>
    </Cartao>
  );
}

function BlocoAgendamento({ a, top, altura }: { a: AgendamentoCompleto; top: number; altura: number }) {
  const hora = partesSP(a.inicio).hora;
  return (
    <Link
      href={`/agendamentos/${a.id}`}
      aria-label={`${a.cliente?.nome}, ${hora}, ${descServicos(a.itens)}, ${STATUS[a.status]}${a.origem === "online" ? ", marcado online" : ""}`}
      className={cn(
        "absolute inset-x-0.5 z-[2] flex flex-col overflow-hidden rounded-md border border-borda border-l-4 px-1.5 py-1 text-[11px] leading-tight shadow-sm hover:z-[3] hover:shadow-md",
        FUNDO_STATUS[a.status],
      )}
      style={{ top, height: Math.max(altura, 22), borderLeftColor: a.profissional?.cor }}
    >
      <strong className="flex min-w-0 items-center gap-1 text-xs text-texto">
        {a.origem === "online" && <Globe className="size-3 shrink-0 text-marca-forte" aria-hidden />}
        <span className="truncate">{a.cliente?.nome}</span>
      </strong>
      <span className="truncate text-texto-2">
        {hora} · {descServicos(a.itens)}
      </span>
    </Link>
  );
}

function Legenda({ cor, children }: { cor: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-2.5 rounded-full" style={{ background: cor }} aria-hidden />
      {children}
    </span>
  );
}

async function Semana({
  inicio,
  hoje,
  profissionais,
  prof,
  h,
}: {
  inicio: string;
  hoje: string;
  profissionais: Profissional[];
  prof: string;
  h: ReturnType<typeof horarioDe>;
}) {
  const todos = await agendamentosEntre(inicio, addDias(inicio, 7), prof || undefined);
  const dias = Array.from({ length: 7 }, (_, i) => addDias(inicio, i));
  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-7 2xl:gap-2">
        {dias.map((d) => {
          const aberto = abertoNoDia(h, d);
          const ags = todos.filter((a) => partesSP(a.inicio).data === d && a.status !== "cancelado");
          const validos = ags.filter((a) => bloqueia(a.status));
          const total = validos.reduce((s, a) => s + a.valor, 0);
          return (
            <article
              key={d}
              className={cn(
                "min-w-0 rounded-2xl border bg-superficie p-2.5",
                d === hoje ? "border-marca ring-1 ring-marca" : "border-borda",
                !aberto && "bg-superficie-2",
              )}
            >
              <header className="mb-1 flex items-center justify-between gap-2">
                <Link
                  href={`/agenda?data=${d}`}
                  aria-label={`Ver ${dataLonga(d)} em detalhe`}
                  className="flex min-h-11 items-baseline gap-1.5 rounded-lg px-1 hover:bg-superficie-2"
                >
                  <span className="text-xs font-semibold text-texto-2 uppercase">{semanaCurta(d)}</span>
                  <strong className="font-titulo text-xl text-texto">{Number(d.slice(8))}</strong>
                </Link>
                {aberto && (
                  <Link
                    href={`/agendamentos/novo?data=${d}${prof ? `&prof=${prof}` : ""}`}
                    aria-label={`Novo agendamento em ${dataLonga(d)}`}
                    className="grid size-11 place-items-center rounded-xl text-texto-2 hover:bg-superficie-2 hover:text-texto"
                  >
                    <Plus className="size-5" aria-hidden />
                  </Link>
                )}
              </header>
              {!aberto ? (
                <p className="px-1 pb-1 text-sm text-texto-2">Fechado</p>
              ) : (
                <>
                  <p className="mb-2 px-1 text-xs text-texto-2">
                    <b className="text-texto">{validos.length}</b> atend. · {moedaCurta(total)}
                  </p>
                  {ags.length ? (
                    <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">
                      {ags.map((a) => (
                        <li key={a.id}>
                          <Link
                            href={`/agendamentos/${a.id}`}
                            className={cn(
                              "flex min-h-11 items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-superficie-2",
                              a.status === "faltou" && "opacity-60",
                            )}
                          >
                            <span className="text-xs font-bold text-marca-forte tabular-nums">{partesSP(a.inicio).hora}</span>
                            <span className="min-w-0 flex-1">
                              <strong className="flex min-w-0 items-center gap-1 text-xs text-texto">
                                {a.origem === "online" && (
                                  <Globe className="size-3 shrink-0 text-marca-forte" aria-label="Online" />
                                )}
                                <span className="truncate">{a.cliente?.nome}</span>
                              </strong>
                              <span className="block truncate text-[11px] text-texto-2">{descServicos(a.itens)}</span>
                            </span>
                            <span
                              className="size-2.5 shrink-0 rounded-full"
                              style={{ background: a.profissional?.cor }}
                              title={a.profissional?.nome}
                              aria-hidden
                            />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="px-1 pb-1 text-sm text-texto-2">Nenhum atendimento.</p>
                  )}
                </>
              )}
            </article>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-texto-2">
        {profissionais.map((p) => (
          <Legenda key={p.id} cor={p.cor}>
            {p.nome}
          </Legenda>
        ))}
      </div>
    </>
  );
}
