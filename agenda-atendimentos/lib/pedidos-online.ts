/**
 * Converte um agendamento "aguardando" (pedido da página /agendar) no formato do
 * componente <PedidosOnline /> — com as mensagens de WhatsApp já prontas.
 */
import { addDias, agoraSP, capitalizar, dataCurta, descServicos, msgPedidoConfirmado, msgPedidoRecusado, partesSP, semanaCurta } from "@/lib/agenda";
import type { PedidoOnline } from "@/components/agenda/pedidos-online";
import type { AgendamentoCompleto, Configuracoes } from "@/lib/tipos";

type ConfigMsg = Pick<Configuracoes, "nome_negocio" | "endereco" | "presente_aniversario">;

/** "há 5 min", "há 3 h", "em 28/09" */
export function haQuantoTempo(iso: string, agora = Date.now()) {
  const min = Math.max(0, Math.round((agora - new Date(iso).getTime()) / 60000));
  if (min < 1) return "agora mesmo";
  if (min < 60) return `há ${min} min`;
  if (min < 24 * 60) return `há ${Math.floor(min / 60)} h`;
  return `em ${dataCurta(partesSP(iso).data)}`;
}

/** "Hoje · 10:00–10:30", "Amanhã · 09:00–10:00", "Qui, 02/10 · 14:00–15:00" */
export function quandoCurto(inicio: string, fim: string) {
  const i = partesSP(inicio);
  const hoje = agoraSP().data;
  const dia = i.data === hoje ? "Hoje" : i.data === addDias(hoje, 1) ? "Amanhã" : `${capitalizar(semanaCurta(i.data))}, ${dataCurta(i.data)}`;
  return `${dia} · ${i.hora}–${partesSP(fim).hora}`;
}

export function paraPedidoOnline(a: AgendamentoCompleto, c: ConfigMsg, linkAgendar: string): PedidoOnline {
  return {
    id: a.id,
    cliente: a.cliente?.nome ?? "Cliente",
    telefone: a.cliente?.telefone ?? null,
    servicos: descServicos(a.itens),
    quando: quandoCurto(a.inicio, a.fim),
    profissional: a.profissional?.nome ?? "",
    cor: a.profissional?.cor ?? "var(--marca)",
    recebido: haQuantoTempo(a.created_at),
    observacoes: a.observacoes,
    msgConfirmar: msgPedidoConfirmado(a, c),
    msgRecusar: msgPedidoRecusado(a, c, linkAgendar),
  };
}
