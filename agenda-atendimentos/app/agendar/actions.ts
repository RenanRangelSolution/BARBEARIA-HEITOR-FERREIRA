"use server";

/**
 * Ações da página PÚBLICA /agendar (visitante sem login).
 * Não lê nem grava tabelas: só chama as funções seguras do banco
 * (agenda_publica_horarios e agendar_online — veja supabase/schema.sql).
 * Tudo é validado de novo lá dentro; o zod aqui só evita chamadas inúteis.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { instante } from "@/lib/agenda";
import { somenteDigitos } from "@/lib/formatar";
import { createClient } from "@/lib/supabase/server";
import type { ResumoAgendamentoOnline } from "@/lib/tipos";

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const profOpcional = z.union([z.literal(""), z.uuid()]).transform((v) => v || null);

export async function buscarHorarios(servicoId: string, profissionalId: string, dia: string): Promise<{ ok: boolean; horas: string[]; mensagem?: string }> {
  const d = z.object({ servico: z.uuid(), prof: profOpcional, dia: data }).safeParse({ servico: servicoId, prof: profissionalId, dia });
  if (!d.success) return { ok: false, horas: [], mensagem: "Escolha o serviço e o dia de novo." };
  const supabase = await createClient();
  const { data: linhas, error } = await supabase.rpc("agenda_publica_horarios", {
    p_servico_id: d.data.servico,
    p_profissional_id: d.data.prof,
    p_dia: d.data.dia,
  });
  if (error) {
    console.error("[agendar/horarios]", error.message);
    return { ok: false, horas: [], mensagem: "Não foi possível carregar os horários. Tente de novo em instantes." };
  }
  return { ok: true, horas: (linhas ?? []).map((l) => l.hora) };
}

const esquema = z.object({
  servico: z.uuid("Escolha o serviço."),
  prof: profOpcional,
  dia: data,
  hora: z.string().regex(/^\d{2}:\d{2}$/, "Escolha o horário."),
  nome: z.string().trim().min(2, "Informe seu nome.").max(120, "Máximo de 120 caracteres."),
  telefone: z
    .string()
    .transform((v) => somenteDigitos(v))
    .refine((v) => v.length === 10 || v.length === 11 || (v.startsWith("55") && (v.length === 12 || v.length === 13)), "WhatsApp com DDD. Ex.: (11) 90000-0000."),
  observacoes: z.string().trim().max(500, "Máximo de 500 caracteres."),
});

export type ResultadoAgendar =
  | { ok: true; resumo: ResumoAgendamentoOnline }
  | { ok: false; mensagem: string; erros?: Record<string, string>; ocupado?: boolean };

export async function agendar(entrada: z.input<typeof esquema>): Promise<ResultadoAgendar> {
  const d = esquema.safeParse(entrada);
  if (!d.success) {
    const erros: Record<string, string> = {};
    for (const i of d.error.issues) erros[String(i.path[0])] ??= i.message;
    return { ok: false, mensagem: "Confira os campos destacados.", erros };
  }
  const v = d.data;
  const supabase = await createClient();
  const { data: resumo, error } = await supabase.rpc("agendar_online", {
    p_servico_id: v.servico,
    p_profissional_id: v.prof,
    p_inicio: instante(v.dia, v.hora),
    p_nome: v.nome,
    p_telefone: v.telefone,
    p_observacoes: v.observacoes || null,
  });
  if (error || !resumo) {
    // Mensagens escritas na função agendar_online (raise exception) chegam com o código P0001.
    if (error?.code === "P0001") return { ok: false, mensagem: error.message, ocupado: /ocupado|disponível/i.test(error.message) };
    console.error("[agendar]", error);
    return { ok: false, mensagem: "Não foi possível concluir o agendamento. Verifique sua conexão e tente de novo." };
  }
  revalidatePath("/", "layout"); // a equipe vê o pedido na próxima atualização
  return { ok: true, resumo };
}
