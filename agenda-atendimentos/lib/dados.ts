/**
 * Consultas usadas por várias telas (rodam no SERVIDOR, respeitando o RLS).
 */
import "server-only";
import { cache } from "react";
import { addDias, instante } from "@/lib/agenda";
import { createClient } from "@/lib/supabase/server";
import type { AgendamentoCompleto, Profissional, Servico } from "@/lib/tipos";

/** Colunas + relações de um agendamento completo (cliente, profissional e serviços). */
export const SELECT_AGENDAMENTO =
  "id, inicio, fim, valor, status, observacoes, origem, created_at, cliente_id, profissional_id, " +
  "cliente:clientes(id, nome, telefone), profissional:profissionais(id, nome, cor), " +
  "itens:agendamento_servicos(nome, preco, duracao_min, ordem, servico_id)";

function normalizar(lista: AgendamentoCompleto[]) {
  return lista.map((a) => ({
    ...a,
    valor: Number(a.valor),
    itens: [...(a.itens ?? [])].sort((x, y) => x.ordem - y.ordem).map((i) => ({ ...i, preco: Number(i.preco) })),
  }));
}

/** Profissionais (por padrão só os ativos), na ordem da agenda. */
export const obterProfissionais = cache(async (todos = false): Promise<Profissional[]> => {
  const supabase = await createClient();
  let q = supabase.from("profissionais").select("*").order("ordem").order("nome");
  if (!todos) q = q.eq("ativo", true);
  const { data, error } = await q;
  if (error) console.error("[profissionais]", error.message);
  return data ?? [];
});

export const obterServicos = cache(async (): Promise<Servico[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("servicos").select("*").order("nome");
  if (error) console.error("[servicos]", error.message);
  return (data ?? []).map((s) => ({ ...s, preco: Number(s.preco) }));
});

/** Agendamentos com início entre as datas (inclusive `de`, exclusive `ate`), no fuso de São Paulo. */
export async function agendamentosEntre(de: string, ate: string, profissionalId?: string): Promise<AgendamentoCompleto[]> {
  const supabase = await createClient();
  let q = supabase
    .from("agendamentos")
    .select(SELECT_AGENDAMENTO)
    .gte("inicio", instante(de, "00:00"))
    .lt("inicio", instante(ate, "00:00"))
    .order("inicio");
  if (profissionalId) q = q.eq("profissional_id", profissionalId);
  const { data, error } = await q.overrideTypes<AgendamentoCompleto[], { merge: false }>();
  if (error) {
    console.error("[agendamentos]", error.message);
    return [];
  }
  return normalizar(data ?? []);
}

/** Agendamentos de UM dia. */
export function agendamentosDoDia(data: string, profissionalId?: string) {
  return agendamentosEntre(data, addDias(data, 1), profissionalId);
}

export async function obterAgendamento(id: string): Promise<AgendamentoCompleto | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("agendamentos")
    .select(SELECT_AGENDAMENTO)
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<AgendamentoCompleto, { merge: false }>();
  if (error || !data) return null;
  return normalizar([data])[0];
}

/** Pedidos feitos pelo cliente na página /agendar que a equipe ainda não confirmou (futuros). */
export async function pedidosAguardando(): Promise<AgendamentoCompleto[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("agendamentos")
    .select(SELECT_AGENDAMENTO)
    .eq("status", "aguardando")
    .gte("fim", new Date().toISOString())
    .order("inicio")
    .limit(30)
    .overrideTypes<AgendamentoCompleto[], { merge: false }>();
  if (error) {
    console.error("[pedidos online]", error.message);
    return [];
  }
  return normalizar(data ?? []);
}
