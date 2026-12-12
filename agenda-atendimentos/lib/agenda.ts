/**
 * REGRAS DA AGENDA (funções puras: rodam no servidor e no navegador).
 *
 * - Horário de funcionamento, intervalo e dias fechados vêm de `configuracoes`.
 * - Tudo é calculado no fuso de São Paulo (FUSO em lib/formatar.ts).
 * - A proteção DEFINITIVA contra dois atendimentos no mesmo horário está no
 *   banco (constraint agendamentos_sem_conflito). As funções daqui servem para
 *   mostrar horários livres e mensagens amigáveis ANTES de salvar.
 */
import { FUSO, formatarMoeda } from "./formatar";
import type { AgendamentoCompleto, Configuracoes, StatusAgendamento } from "./tipos";

// ---------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------
export const STATUS: Record<StatusAgendamento, string> = {
  aguardando: "Aguardando",
  agendado: "Agendado",
  confirmado: "Confirmado",
  concluido: "Concluído",
  faltou: "Faltou",
  cancelado: "Cancelado",
};
/** Todos os status (relatórios). "aguardando" = pedido online esperando a equipe confirmar. */
export const TODOS_STATUS = Object.keys(STATUS) as StatusAgendamento[];
/** Status que a equipe escolhe nos botões/formulários ("aguardando" só vem da página /agendar). */
export const LISTA_STATUS = TODOS_STATUS.filter((s) => s !== "aguardando");

/** Cor do selo de cada status (tokens do tema). */
export const COR_STATUS: Record<StatusAgendamento, "marca" | "info" | "ok" | "neutro" | "alerta" | "perigo"> = {
  aguardando: "marca",
  agendado: "info",
  confirmado: "ok",
  concluido: "neutro",
  faltou: "alerta",
  cancelado: "perigo",
};

/** Cancelados e faltas NÃO ocupam o horário (igual à regra do banco). */
export function bloqueia(status: string) {
  return status !== "cancelado" && status !== "faltou";
}

// ---------------------------------------------------------------------------
// Datas e horas (sempre no fuso de São Paulo)
// ---------------------------------------------------------------------------
export const pad = (n: number) => String(n).padStart(2, "0");

/** "09:30" ou "09:30:00" → 570 */
export function paraMin(hhmm: string | null | undefined) {
  if (!hhmm) return 0;
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** 570 → "09:30" */
export function paraHora(min: number) {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

/** Soma dias a "2025-03-10" (sem problemas de fuso). */
export function addDias(iso: string, n: number) {
  const [a, m, d] = iso.split("-").map(Number);
  const data = new Date(Date.UTC(a, m - 1, d + n));
  return data.toISOString().slice(0, 10);
}

/** 0 = domingo ... 6 = sábado */
export function diaDaSemana(iso: string) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

/** Segunda-feira da semana de `iso`. */
export function inicioSemana(iso: string) {
  return addDias(iso, -((diaDaSemana(iso) + 6) % 7));
}

/** "2025-03" → "2025-04" (passo = +1/-1 mês) */
export function somarMes(mes: string, passo: number) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + passo, 1));
  return d.toISOString().slice(0, 7);
}

/**
 * Data + hora locais (São Paulo) → instante ISO para gravar no banco.
 * O Brasil não tem horário de verão desde 2019, então o fuso é sempre -03:00.
 * (Se isso mudar um dia, ajuste OFFSET.)
 */
const OFFSET = "-03:00";
export function instante(data: string, hora: string) {
  return new Date(`${data}T${hora.slice(0, 5)}:00${OFFSET}`).toISOString();
}

const fmtPartes = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Instante (ISO/Date) → { data: "2025-03-10", hora: "14:30", min: 870 } em São Paulo. */
export function partesSP(valor: string | Date) {
  const d = typeof valor === "string" ? new Date(valor) : valor;
  const p = Object.fromEntries(fmtPartes.formatToParts(d).map((x) => [x.type, x.value]));
  const hora = `${p.hour === "24" ? "00" : p.hour}:${p.minute}`;
  return { data: `${p.year}-${p.month}-${p.day}`, hora, min: paraMin(hora) };
}

/** Agora em São Paulo. */
export function agoraSP() {
  return partesSP(new Date());
}

/** Minutos de duração entre dois instantes. */
export function duracaoMin(inicio: string, fim: string) {
  return Math.round((new Date(fim).getTime() - new Date(inicio).getTime()) / 60000);
}

const fmtDiaMes = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" });
const fmtLonga = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const fmtSemanaCurta = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "short" });
const fmtDiaMesCurto = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "numeric", month: "short" });
const fmtDiaMesAno = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const fmtMesAno = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "long", year: "numeric" });
const fmtAniv = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "numeric", month: "long" });

const utc = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`);
export const capitalizar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "10/03" */
export const dataCurta = (iso: string) => fmtDiaMes.format(utc(iso));
/** "Segunda-feira, 10 de março" */
export const dataLonga = (iso: string) => capitalizar(fmtLonga.format(utc(iso)));
/** "seg" */
export const semanaCurta = (iso: string) => fmtSemanaCurta.format(utc(iso)).replace(".", "");
/** "10 de mar" */
export const diaMesCurto = (iso: string) => fmtDiaMesCurto.format(utc(iso)).replace(/\./g, "");
export const diaMesAno = (iso: string) => fmtDiaMesAno.format(utc(iso)).replace(/\./g, "");
/** "Março de 2025" */
export const mesAno = (mes: string) => capitalizar(fmtMesAno.format(utc(`${mes}-01`)));
/** "10 de março" (aniversário) */
export const diaMesExtenso = (iso: string) => fmtAniv.format(utc(iso));

/** 90 → "1h30" */
export function fmtDuracao(min: number) {
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)}h${min % 60 ? pad(min % 60) : ""}`;
}

export const primeiroNome = (nome: string | null | undefined) => String(nome ?? "").trim().split(/\s+/)[0] ?? "";

// ---------------------------------------------------------------------------
// Horário de funcionamento
// ---------------------------------------------------------------------------
export type Horario = {
  abre: number;
  fecha: number;
  intIni: number;
  intFim: number;
  passo: number;
  dias: number[];
  textoAbre: string;
  textoFecha: string;
};

export function horarioDe(c: Pick<Configuracoes, "hora_abertura" | "hora_fechamento" | "intervalo_inicio" | "intervalo_fim" | "intervalo_agenda" | "dias_funcionamento">): Horario {
  return {
    abre: paraMin(c.hora_abertura),
    fecha: paraMin(c.hora_fechamento),
    intIni: c.intervalo_inicio ? paraMin(c.intervalo_inicio) : 0,
    intFim: c.intervalo_fim ? paraMin(c.intervalo_fim) : 0,
    passo: c.intervalo_agenda || 30,
    dias: c.dias_funcionamento ?? [1, 2, 3, 4, 5, 6],
    textoAbre: (c.hora_abertura ?? "09:00").slice(0, 5),
    textoFecha: (c.hora_fechamento ?? "19:00").slice(0, 5),
  };
}

export const temIntervalo = (h: Horario) => h.intFim > h.intIni;
export const noIntervalo = (h: Horario, ini: number, fim: number) => temIntervalo(h) && ini < h.intFim && fim > h.intIni;
export const abertoNoDia = (h: Horario, iso: string) => h.dias.includes(diaDaSemana(iso));

export function slotsDoDia(h: Horario) {
  const r: number[] = [];
  for (let m = h.abre; m < h.fecha; m += h.passo) r.push(m);
  return r;
}

const NOMES_DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const NOMES_DIAS_CURTOS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

// ---------------------------------------------------------------------------
// Ocupação e conflitos (dentro de UM dia, em minutos)
// ---------------------------------------------------------------------------
export type Ocupacao = {
  id: string;
  profissional_id: string;
  ini: number;
  fim: number;
  status: string;
  cliente?: string;
  servicos?: string;
};

/** Converte agendamentos (de um dia) em ocupações em minutos. */
export function ocupacoesDe(ags: AgendamentoCompleto[]): Ocupacao[] {
  return ags.map((a) => {
    const ini = partesSP(a.inicio).min;
    return {
      id: a.id,
      profissional_id: a.profissional_id,
      ini,
      fim: ini + duracaoMin(a.inicio, a.fim),
      status: a.status,
      cliente: a.cliente?.nome,
      servicos: descServicos(a.itens),
    };
  });
}

export function conflito(ocupados: Ocupacao[], alvo: { id?: string | null; profissional_id: string; ini: number; fim: number }) {
  return ocupados.find(
    (o) =>
      o.id !== alvo.id &&
      o.profissional_id === alvo.profissional_id &&
      bloqueia(o.status) &&
      alvo.ini < o.fim &&
      alvo.fim > o.ini,
  );
}

export function livre(h: Horario, ocupados: Ocupacao[], prof: string, ini: number, fim: number, ignorarId?: string | null) {
  if (ini < h.abre || fim > h.fecha || noIntervalo(h, ini, fim)) return false;
  return !conflito(ocupados, { id: ignorarId, profissional_id: prof, ini, fim });
}

export function proximoLivre(h: Horario, ocupados: Ocupacao[], prof: string, duracao: number, aPartirDe: number, ignorarId?: string | null) {
  for (const m of slotsDoDia(h)) {
    if (m >= aPartirDe && livre(h, ocupados, prof, m, m + duracao, ignorarId)) return m;
  }
  return null;
}

/** Diz se o horário é possível. Devolve { msg, sugestao: "HH:MM" } ou null. */
export function problemaHorario(
  h: Horario,
  ocupados: Ocupacao[],
  a: { id?: string | null; profissional_id: string; profissional_nome: string; data: string; hora: string; duracao: number },
): { msg: string; sugestao?: string } | null {
  const ini = paraMin(a.hora);
  const fim = ini + a.duracao;
  const sug = (m: number | null) => (m === null ? undefined : paraHora(m));
  if (!abertoNoDia(h, a.data)) return { msg: `O estabelecimento não abre ${NOMES_DIAS[diaDaSemana(a.data)]}. Escolha outra data.` };
  if (ini < h.abre) return { msg: `Começa antes da abertura (${h.textoAbre}).`, sugestao: sug(proximoLivre(h, ocupados, a.profissional_id, a.duracao, h.abre, a.id)) };
  if (fim > h.fecha)
    return {
      msg: `Esse atendimento terminaria às ${paraHora(fim)}, depois do fechamento (${h.textoFecha}).`,
      sugestao: sug(proximoLivre(h, ocupados, a.profissional_id, a.duracao, h.abre, a.id)),
    };
  if (noIntervalo(h, ini, fim))
    return {
      msg: `Esse horário invade o intervalo (${paraHora(h.intIni)}–${paraHora(h.intFim)}).`,
      sugestao: sug(proximoLivre(h, ocupados, a.profissional_id, a.duracao, ini, a.id)),
    };
  const choque = conflito(ocupados, { id: a.id, profissional_id: a.profissional_id, ini, fim });
  if (choque)
    return {
      msg: `${a.profissional_nome} já tem ${choque.servicos || "um atendimento"} com ${choque.cliente ?? "outro cliente"} das ${paraHora(choque.ini)} às ${paraHora(choque.fim)}.`,
      sugestao: sug(
        proximoLivre(h, ocupados, a.profissional_id, a.duracao, ini, a.id) ??
          proximoLivre(h, ocupados, a.profissional_id, a.duracao, h.abre, a.id),
      ),
    };
  return null;
}

// ---------------------------------------------------------------------------
// Textos e mensagens de WhatsApp
// ---------------------------------------------------------------------------
export function descServicos(itens: { nome: string; ordem?: number }[] | null | undefined) {
  return [...(itens ?? [])]
    .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
    .map((i) => i.nome)
    .join(" + ");
}

type ConfigMsg = Pick<Configuracoes, "nome_negocio" | "endereco" | "presente_aniversario">;

export function msgConfirmar(a: AgendamentoCompleto, c: ConfigMsg) {
  const { data, hora } = partesSP(a.inicio);
  return `Olá, ${primeiroNome(a.cliente?.nome)}! Aqui é do ${c.nome_negocio}.\n\nPassando para confirmar seu horário:\n• ${descServicos(a.itens)}\n• ${dataLonga(data)} às ${hora}\n• Com ${a.profissional?.nome ?? ""}\n\nPodemos confirmar? É só responder SIM.`;
}

export function msgLembrete(a: AgendamentoCompleto, c: ConfigMsg, hojeIso: string) {
  const { data, hora } = partesSP(a.inicio);
  const quando = data === addDias(hojeIso, 1) ? "amanhã" : dataLonga(data).toLowerCase();
  return `Oi, ${primeiroNome(a.cliente?.nome)}! Lembrete do ${c.nome_negocio}: ${quando} (${dataCurta(data)}) às ${hora} você tem ${descServicos(a.itens)} com ${a.profissional?.nome ?? ""}.\n\n${c.endereco ? `Endereço: ${c.endereco}.\n` : ""}Se precisar remarcar, é só responder esta mensagem. Até lá!`;
}

export function msgParabens(nome: string, c: ConfigMsg) {
  return `Feliz aniversário, ${primeiroNome(nome)}! Toda a equipe do ${c.nome_negocio} deseja um novo ciclo lindo pra você.${c.presente_aniversario ? `\n\nPresente pra você: ${c.presente_aniversario}.` : ""} Quer agendar?`;
}

/** Equipe CONFIRMA um pedido feito na página /agendar. */
export function msgPedidoConfirmado(a: AgendamentoCompleto, c: ConfigMsg) {
  const { data, hora } = partesSP(a.inicio);
  return `Olá, ${primeiroNome(a.cliente?.nome)}! Aqui é do ${c.nome_negocio}.

Seu horário está CONFIRMADO:
• ${descServicos(a.itens)}
• ${dataLonga(data)} às ${hora}
• Com ${a.profissional?.nome ?? ""}
${c.endereco ? `• ${c.endereco}
` : ""}
Te esperamos! Se precisar remarcar, é só responder esta mensagem.`;
}

/** Equipe RECUSA um pedido online e sugere outro horário. */
export function msgPedidoRecusado(a: AgendamentoCompleto, c: ConfigMsg, linkAgendar?: string) {
  const { data, hora } = partesSP(a.inicio);
  return `Olá, ${primeiroNome(a.cliente?.nome)}! Aqui é do ${c.nome_negocio}.

Recebemos seu pedido de ${descServicos(a.itens)} para ${dataLonga(data).toLowerCase()} às ${hora}, mas infelizmente não vamos conseguir atender nesse horário.

Podemos marcar em outro horário? Me diga qual fica bom pra você${linkAgendar ? ` ou escolha outro horário livre aqui: ${linkAgendar}` : ""}.`;
}

/** Aniversário ("1990-03-12") cai no mês `mes` (1-12)? */
export function aniversarioNoMes(aniversario: string | null | undefined, mes: number) {
  return Boolean(aniversario) && Number(aniversario!.slice(5, 7)) === mes;
}

/** Resumo curto para listas: "Corte feminino · 10:00–11:00 · R$ 90,00" */
export function resumoAgendamento(a: AgendamentoCompleto) {
  const i = partesSP(a.inicio);
  const f = partesSP(a.fim);
  return `${descServicos(a.itens)} · ${i.hora}–${f.hora} · ${formatarMoeda(a.valor)}`;
}
