"use client";

/**
 * Passo a passo do agendamento online (celular primeiro):
 *   1. serviço → 2. profissional (ou "tanto faz") → 3. dia → 4. horário → 5. nome + WhatsApp → sucesso
 * Os horários livres são calculados NO SERVIDOR (agenda_publica_horarios) e o pedido é
 * revalidado de novo ao gravar (agendar_online). Se alguém pegar o horário no meio do
 * caminho, a pessoa volta para a grade com um aviso.
 */
import {
  ArrowLeft,
  CalendarPlus,
  CalendarX2,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  MessageCircle,
  Shuffle,
} from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { Botao } from "@/components/ui/botao";
import { AreaTexto, Campo, Entrada } from "@/components/ui/campo";
import {
  addDias,
  capitalizar,
  dataLonga,
  diaDaSemana,
  fmtDuracao,
  mesAno,
  paraMin,
  partesSP,
  primeiroNome,
  somarMes,
} from "@/lib/agenda";
import { formatarMoeda, iniciais, mascaraTelefone } from "@/lib/formatar";
import type { OpcoesAgendaPublica, ResumoAgendamentoOnline } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { linkWhatsApp } from "@/lib/whatsapp";
import { agendar, buscarHorarios } from "./actions";

type Passo = "servico" | "profissional" | "dia" | "horario" | "dados" | "sucesso";
const ORDEM: Passo[] = ["servico", "profissional", "dia", "horario", "dados"];
const TITULOS: Record<Passo, string> = {
  servico: "Qual serviço você quer?",
  profissional: "Com quem?",
  dia: "Escolha o dia",
  horario: "Escolha o horário",
  dados: "Seus dados",
  sucesso: "",
};
const SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];
const SEMANA_EXTENSO = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** Texto seguro para o arquivo .ics (calendário). */
const ics = (t: string) => t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const utcIcs = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

function arquivoIcs(r: ResumoAgendamentoOnline, negocio: string, endereco: string | null) {
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Tetra//Agenda de Atendimentos//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${utcIcs(r.inicio)}-${Math.random().toString(36).slice(2)}@agenda`,
    `DTSTAMP:${utcIcs(new Date().toISOString())}`,
    `DTSTART:${utcIcs(r.inicio)}`,
    `DTEND:${utcIcs(r.fim)}`,
    `SUMMARY:${ics(`${r.servico} - ${negocio}`)}`,
    `DESCRIPTION:${ics(`Com ${r.profissional}.${r.status === "aguardando" ? " Aguardando confirmação pelo WhatsApp." : ""}`)}`,
    ...(endereco ? [`LOCATION:${ics(endereco)}`] : []),
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${ics(`Lembrete: ${r.servico}`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(linhas.join("\r\n"))}`;
}

export function FluxoAgendar({ opcoes }: { opcoes: OpcoesAgendaPublica }) {
  const umProfissional = opcoes.profissionais.length === 1;
  const passos = umProfissional ? ORDEM.filter((p) => p !== "profissional") : ORDEM;

  const [passo, setPasso] = useState<Passo>("servico");
  const [servicoId, setServicoId] = useState("");
  const [profId, setProfId] = useState(umProfissional ? opcoes.profissionais[0].id : "");
  const [dia, setDia] = useState("");
  const [mes, setMes] = useState(opcoes.hoje.slice(0, 7));
  const [hora, setHora] = useState("");
  const [horas, setHoras] = useState<string[]>([]);
  const [aviso, setAviso] = useState("");
  const [carregando, iniciar] = useTransition();
  const [enviando, iniciarEnvio] = useTransition();
  const [nome, setNome] = useState("");
  const [tel, setTel] = useState("");
  const [obs, setObs] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [resumo, setResumo] = useState<ResumoAgendamentoOnline | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const primeiraVez = useRef(true);

  const servico = opcoes.servicos.find((s) => s.id === servicoId);
  const prof = opcoes.profissionais.find((p) => p.id === profId);
  const ultimoDia = addDias(opcoes.hoje, opcoes.dias_frente);

  // Ao trocar de passo: volta ao topo e leva o foco ao título (leitores de tela anunciam o passo).
  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    titulo.current?.focus({ preventScroll: true });
  }, [passo]);

  function ir(p: Passo) {
    setAviso("");
    setPasso(p);
  }

  function voltar() {
    const i = passos.indexOf(passo);
    if (i > 0) ir(passos[i - 1]);
  }

  function carregarHorarios(d: string, avisoAntes = "") {
    setHora("");
    setHoras([]);
    iniciar(async () => {
      const r = await buscarHorarios(servicoId, profId, d);
      setHoras(r.horas);
      setAviso(r.ok ? avisoAntes : (r.mensagem ?? "Erro ao carregar horários."));
    });
  }

  function escolherDia(d: string) {
    setDia(d);
    ir("horario");
    carregarHorarios(d);
  }

  function confirmar(e: React.FormEvent) {
    e.preventDefault();
    const novos: Record<string, string> = {};
    if (nome.trim().length < 2) novos.nome = "Informe seu nome.";
    const dig = tel.replace(/\D/g, "");
    if (dig.length < 10) novos.telefone = "WhatsApp com DDD. Ex.: (11) 90000-0000.";
    setErros(novos);
    if (Object.keys(novos).length) return;
    iniciarEnvio(async () => {
      const r = await agendar({ servico: servicoId, prof: profId, dia, hora, nome, telefone: tel, observacoes: obs });
      if (r.ok) {
        setResumo(r.resumo);
        ir("sucesso");
      } else if (r.ocupado) {
        setPasso("horario");
        carregarHorarios(dia, r.mensagem);
      } else {
        setErros(r.erros ?? {});
        setAviso(r.mensagem);
      }
    });
  }

  function recomecar() {
    setServicoId("");
    if (!umProfissional) setProfId("");
    setDia("");
    setHora("");
    setObs("");
    setResumo(null);
    ir("servico");
  }

  // ------------------------------------------------------------------ sucesso
  if (passo === "sucesso" && resumo) {
    const i = partesSP(resumo.inicio);
    const f = partesSP(resumo.fim);
    const confirmado = resumo.status === "confirmado";
    const msg = `Olá! Acabei de ${confirmado ? "agendar" : "pedir um horário"} pelo site:\n• ${resumo.servico}\n• ${dataLonga(i.data)} às ${i.hora}\n• Com ${resumo.profissional}\n\nMeu nome é ${resumo.nome}.`;
    return (
      <section aria-labelledby="titulo-passo" className="rounded-2xl border border-borda bg-superficie p-5 text-center shadow-sm sm:p-6">
        <span className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-ok-suave text-ok">
          <Check className="size-8" aria-hidden />
        </span>
        <h1 id="titulo-passo" ref={titulo} tabIndex={-1} className="font-titulo text-2xl font-semibold text-texto outline-none">
          {confirmado ? "Horário confirmado!" : "Pedido enviado!"}
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-texto-2">
          {confirmado
            ? `Tudo certo, ${primeiroNome(resumo.nome)}! Seu horário já está na nossa agenda.`
            : `Obrigado, ${primeiroNome(resumo.nome)}! Seu horário está reservado e vamos confirmar pelo WhatsApp em breve.`}
        </p>
        <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 rounded-xl bg-superficie-2 p-4 text-left text-sm">
          <dt className="text-texto-2">Serviço</dt>
          <dd className="font-medium text-texto">{resumo.servico}</dd>
          <dt className="text-texto-2">Quando</dt>
          <dd className="font-medium text-texto">
            {dataLonga(i.data)}, {i.hora}–{f.hora}
          </dd>
          <dt className="text-texto-2">Com</dt>
          <dd className="font-medium text-texto">{resumo.profissional}</dd>
          <dt className="text-texto-2">Valor</dt>
          <dd className="font-medium text-texto">{formatarMoeda(resumo.preco)}</dd>
          <dt className="text-texto-2">Situação</dt>
          <dd className={cn("font-semibold", confirmado ? "text-ok" : "text-marca-forte")}>
            {confirmado ? "Confirmado" : "Aguardando confirmação"}
          </dd>
        </dl>
        <div className="mt-5 grid gap-2">
          {opcoes.whatsapp && (
            <a
              href={linkWhatsApp(opcoes.whatsapp, msg)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-whats px-4 font-semibold text-white hover:opacity-90 dark:text-black"
            >
              <MessageCircle className="size-5" aria-hidden /> Avisar pelo WhatsApp
            </a>
          )}
          <a
            href={arquivoIcs(resumo, opcoes.nome, opcoes.endereco)}
            download="agendamento.ics"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-borda bg-superficie px-4 font-semibold text-texto hover:bg-superficie-2"
          >
            <CalendarPlus className="size-5" aria-hidden /> Adicionar à agenda do celular
          </a>
          <Botao variante="fantasma" onClick={recomecar}>
            Marcar outro horário
          </Botao>
        </div>
      </section>
    );
  }

  // ------------------------------------------------------------------ passos
  const n = passos.indexOf(passo) + 1;
  return (
    <section aria-labelledby="titulo-passo">
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-texto-2">
          <span>
            Passo {n} de {passos.length}
          </span>
          {passo !== "servico" && (
            <button
              type="button"
              onClick={voltar}
              className="-my-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-marca-forte hover:bg-superficie-2"
            >
              <ArrowLeft className="size-4" aria-hidden /> Voltar
            </button>
          )}
        </div>
        <div className="flex gap-1" aria-hidden>
          {passos.map((p, i) => (
            <span key={p} className={cn("h-1.5 flex-1 rounded-full", i < n ? "bg-marca" : "bg-borda")} />
          ))}
        </div>
        <h1 id="titulo-passo" ref={titulo} tabIndex={-1} className="mt-4 font-titulo text-2xl font-semibold text-texto outline-none">
          {TITULOS[passo]}
        </h1>
        <Resumo servico={servico} prof={passo !== "profissional" && passo !== "servico" ? prof : undefined} tantoFaz={!profId && passos.indexOf(passo) > passos.indexOf("profissional")} dia={passo === "dados" || passo === "horario" ? dia : ""} hora={passo === "dados" ? hora : ""} />
      </div>

      {opcoes.aviso && passo === "servico" && (
        <p className="mb-4 flex gap-2 rounded-xl bg-destaque-suave p-3 text-sm text-destaque-forte">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{opcoes.aviso}</span>
        </p>
      )}
      {aviso && (
        <p role="alert" className="mb-4 rounded-xl bg-alerta-suave p-3 text-sm font-medium text-alerta">
          {aviso}
        </p>
      )}

      {passo === "servico" && (
        <ul className="grid gap-2">
          {opcoes.servicos.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => {
                  setServicoId(s.id);
                  ir(umProfissional ? "dia" : "profissional");
                }}
                className={cn(
                  "flex min-h-16 w-full items-center gap-3 rounded-2xl border bg-superficie p-4 text-left shadow-sm transition-colors hover:border-marca",
                  s.id === servicoId ? "border-marca ring-1 ring-marca" : "border-borda",
                )}
              >
                <span className="min-w-0 flex-1">
                  <strong className="block text-texto">{s.nome}</strong>
                  <span className="flex items-center gap-1 text-sm text-texto-2">
                    <Clock className="size-3.5" aria-hidden /> {fmtDuracao(s.duracao_min)}
                  </span>
                </span>
                <span className="shrink-0 font-semibold text-marca-forte">{formatarMoeda(s.preco)}</span>
                <ChevronRight className="size-5 shrink-0 text-texto-2" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {passo === "profissional" && (
        <ul className="grid gap-2">
          <li>
            <OpcaoProf
              ativo={profId === ""}
              onClick={() => {
                setProfId("");
                ir("dia");
              }}
              icone={<Shuffle className="size-5" aria-hidden />}
              nome="Tanto faz"
              sub="Primeiro profissional disponível (mais horários)"
            />
          </li>
          {opcoes.profissionais.map((p) => (
            <li key={p.id}>
              <OpcaoProf
                ativo={profId === p.id}
                onClick={() => {
                  setProfId(p.id);
                  ir("dia");
                }}
                icone={<span className="text-sm font-bold">{iniciais(p.nome)}</span>}
                cor={p.cor}
                nome={p.nome}
              />
            </li>
          ))}
        </ul>
      )}

      {passo === "dia" && (
        <Calendario
          mes={mes}
          setMes={setMes}
          hoje={opcoes.hoje}
          ultimo={ultimoDia}
          abertos={opcoes.dias_funcionamento}
          escolhido={dia}
          onEscolher={escolherDia}
        />
      )}

      {passo === "horario" && (
        <div>
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-superficie p-3 shadow-sm ring-1 ring-borda">
            <p className="min-w-0 text-sm">
              <span className="block text-xs text-texto-2">Dia escolhido</span>
              <strong className="text-texto">{dataLonga(dia)}</strong>
            </p>
            <Botao variante="secundario" onClick={() => ir("dia")} className="shrink-0 px-3">
              Trocar dia
            </Botao>
          </div>
          {carregando ? (
            <div className="grid grid-cols-3 gap-2 min-[380px]:grid-cols-4" aria-busy="true" aria-label="Carregando horários">
              {Array.from({ length: 12 }, (_, i) => (
                <span key={i} className="h-12 animate-pulse rounded-xl bg-superficie-2" />
              ))}
            </div>
          ) : horas.length ? (
            <GradeHorarios horas={horas} escolhida={hora} onEscolher={(h) => { setHora(h); ir("dados"); }} />
          ) : (
            <div className="rounded-2xl border border-dashed border-borda p-6 text-center">
              <CalendarX2 className="mx-auto mb-2 size-8 text-texto-2" aria-hidden />
              <p className="font-semibold text-texto">Sem horários livres neste dia</p>
              <p className="mt-1 text-sm text-texto-2">
                {profId ? "Tente outro dia ou escolha \"Tanto faz\" para ver mais opções." : "Tente outro dia, por favor."}
              </p>
              <Botao variante="secundario" className="mt-4" onClick={() => ir("dia")}>
                Escolher outro dia
              </Botao>
            </div>
          )}
        </div>
      )}

      {passo === "dados" && (
        <form onSubmit={confirmar} noValidate className="space-y-4 rounded-2xl border border-borda bg-superficie p-4 shadow-sm">
          <Campo rotulo="Seu nome" nome="nome" erro={erros.nome}>
            {(p) => (
              <Entrada {...p} value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" maxLength={120} required />
            )}
          </Campo>
          <Campo rotulo="WhatsApp (com DDD)" nome="telefone" erro={erros.telefone} ajuda="Usamos só para confirmar seu horário.">
            {(p) => (
              <Entrada
                {...p}
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="(11) 90000-0000"
                value={tel}
                onChange={(e) => setTel(mascaraTelefone(e.target.value))}
                required
              />
            )}
          </Campo>
          <Campo rotulo="Observação (opcional)" nome="observacoes" erro={erros.observacoes}>
            {(p) => (
              <AreaTexto {...p} value={obs} onChange={(e) => setObs(e.target.value)} maxLength={500} rows={2} placeholder="Algo que devemos saber?" />
            )}
          </Campo>
          <Botao type="submit" carregando={enviando} className="min-h-12 w-full text-base">
            {enviando ? "Enviando..." : opcoes.confirmacao === "automatica" ? "Confirmar agendamento" : "Pedir este horário"}
          </Botao>
          <p className="text-center text-xs text-texto-2">
            {opcoes.confirmacao === "automatica"
              ? "Seu horário entra direto na agenda."
              : "O horário fica reservado e a equipe confirma pelo WhatsApp."}
          </p>
        </form>
      )}
    </section>
  );
}

function Resumo({
  servico,
  prof,
  tantoFaz,
  dia,
  hora,
}: {
  servico?: { nome: string; duracao_min: number; preco: number };
  prof?: { nome: string; cor: string };
  tantoFaz: boolean;
  dia: string;
  hora: string;
}) {
  if (!servico) return null;
  const itens = [
    `${servico.nome} · ${fmtDuracao(servico.duracao_min)} · ${formatarMoeda(servico.preco)}`,
    prof ? `Com ${prof.nome}` : tantoFaz ? "Com quem estiver livre" : "",
    dia && hora ? `${capitalizar(dataLonga(dia))} às ${hora}` : "",
  ].filter(Boolean);
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Sua escolha até agora">
      {itens.map((t) => (
        <li key={t} className="rounded-full bg-marca-suave px-2.5 py-1 text-xs font-medium text-marca-forte">
          {t}
        </li>
      ))}
    </ul>
  );
}

function OpcaoProf({
  ativo,
  onClick,
  icone,
  cor,
  nome,
  sub,
}: {
  ativo: boolean;
  onClick: () => void;
  icone: React.ReactNode;
  cor?: string;
  nome: string;
  sub?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-16 w-full items-center gap-3 rounded-2xl border bg-superficie p-3 text-left shadow-sm transition-colors hover:border-marca",
        ativo ? "border-marca ring-1 ring-marca" : "border-borda",
      )}
    >
      <span
        className={cn("grid size-11 shrink-0 place-items-center rounded-full", cor ? "text-white" : "bg-marca-suave text-marca-forte")}
        style={cor ? { background: cor } : undefined}
      >
        {icone}
      </span>
      <span className="min-w-0 flex-1">
        <strong className="block text-texto">{nome}</strong>
        {sub && <span className="text-sm text-texto-2">{sub}</span>}
      </span>
      <ChevronRight className="size-5 shrink-0 text-texto-2" aria-hidden />
    </button>
  );
}

function Calendario({
  mes,
  setMes,
  hoje,
  ultimo,
  abertos,
  escolhido,
  onEscolher,
}: {
  mes: string;
  setMes: (m: string) => void;
  hoje: string;
  ultimo: string;
  abertos: number[];
  escolhido: string;
  onEscolher: (d: string) => void;
}) {
  const primeiro = `${mes}-01`;
  const vazios = diaDaSemana(primeiro);
  const qtd = Number(addDias(`${somarMes(mes, 1)}-01`, -1).slice(8));
  const dias = Array.from({ length: qtd }, (_, i) => addDias(primeiro, i));
  const podeVoltar = mes > hoje.slice(0, 7);
  const podeAvancar = mes < ultimo.slice(0, 7);

  return (
    <div className="rounded-2xl border border-borda bg-superficie p-3 shadow-sm sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMes(somarMes(mes, -1))}
          disabled={!podeVoltar}
          aria-label="Mês anterior"
          className="grid size-11 place-items-center rounded-xl text-texto hover:bg-superficie-2 disabled:opacity-30"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <p className="font-semibold text-texto" aria-live="polite">
          {mesAno(mes)}
        </p>
        <button
          type="button"
          onClick={() => setMes(somarMes(mes, 1))}
          disabled={!podeAvancar}
          aria-label="Próximo mês"
          className="grid size-11 place-items-center rounded-xl text-texto hover:bg-superficie-2 disabled:opacity-30"
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center" role="group" aria-label={`Dias de ${mesAno(mes)}`}>
        {SEMANA.map((s, i) => (
          <span key={i} className="pb-1 text-xs font-semibold text-texto-2" aria-hidden>
            {s}
          </span>
        ))}
        {Array.from({ length: vazios }, (_, i) => (
          <span key={`v${i}`} aria-hidden />
        ))}
        {dias.map((d) => {
          const fechado = !abertos.includes(diaDaSemana(d));
          const fora = d < hoje || d > ultimo;
          const desabilitado = fechado || fora;
          const numero = Number(d.slice(8));
          return (
            <button
              key={d}
              type="button"
              disabled={desabilitado}
              onClick={() => onEscolher(d)}
              aria-label={`${capitalizar(SEMANA_EXTENSO[diaDaSemana(d)])}, ${numero}${fechado && !fora ? " (fechado)" : ""}${d === hoje ? " (hoje)" : ""}`}
              aria-pressed={d === escolhido}
              className={cn(
                "relative grid aspect-square min-h-11 place-items-center rounded-xl text-sm font-semibold tabular-nums transition-colors",
                d === escolhido
                  ? "bg-marca text-marca-texto"
                  : desabilitado
                    ? "text-texto-2/40"
                    : "bg-marca-suave text-marca-forte hover:bg-marca hover:text-marca-texto",
                fechado && !fora && "line-through",
              )}
            >
              {numero}
              {d === hoje && (
                <span className={cn("absolute bottom-1.5 size-1 rounded-full", d === escolhido ? "bg-marca-texto" : "bg-marca-forte")} aria-hidden />
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-center text-xs text-texto-2">Dias riscados: fechado. Você pode marcar até {Number(ultimo.slice(8))}/{ultimo.slice(5, 7)}.</p>
    </div>
  );
}

function GradeHorarios({ horas, escolhida, onEscolher }: { horas: string[]; escolhida: string; onEscolher: (h: string) => void }) {
  const grupos = [
    { titulo: "Manhã", lista: horas.filter((h) => paraMin(h) < 12 * 60) },
    { titulo: "Tarde", lista: horas.filter((h) => paraMin(h) >= 12 * 60 && paraMin(h) < 18 * 60) },
    { titulo: "Noite", lista: horas.filter((h) => paraMin(h) >= 18 * 60) },
  ].filter((g) => g.lista.length);
  return (
    <div className="space-y-4">
      {grupos.map((g) => (
        <fieldset key={g.titulo}>
          <legend className="mb-2 text-sm font-semibold text-texto-2">
            {g.titulo} <span className="font-normal">· {g.lista.length} {g.lista.length === 1 ? "horário" : "horários"}</span>
          </legend>
          <div className="grid grid-cols-3 gap-2 min-[380px]:grid-cols-4">
            {g.lista.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => onEscolher(h)}
                aria-pressed={h === escolhida}
                data-hora={h}
                className={cn(
                  "min-h-12 rounded-xl border text-base font-semibold tabular-nums transition-colors",
                  h === escolhida
                    ? "border-marca bg-marca text-marca-texto"
                    : "border-borda bg-superficie text-texto shadow-sm hover:border-marca hover:bg-marca-suave hover:text-marca-forte",
                )}
              >
                {h}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <p className="flex items-center justify-center gap-1.5 text-xs text-texto-2">
        <Check className="size-3.5" aria-hidden />
        Só aparecem horários realmente livres.
      </p>
    </div>
  );
}
