"use server";

/**
 * MUTATIONS dos agendamentos.
 *
 * Antes de salvar, conferimos horário de funcionamento, intervalo e conflitos
 * para mostrar uma mensagem amigável COM sugestão de horário livre.
 * Mesmo que duas pessoas salvem ao mesmo tempo, o banco barra o conflito
 * (constraint agendamentos_sem_conflito → erro 23P01), e tratamos esse erro aqui.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type EstadoAcao, errosDoZod, falha, mensagemErroBanco, sucesso } from "@/lib/acoes";
import {
  STATUS,
  bloqueia,
  dataCurta,
  horarioDe,
  instante,
  ocupacoesDe,
  primeiroNome,
  problemaHorario,
} from "@/lib/agenda";
import { obterConfiguracoes } from "@/lib/configuracoes";
import { agendamentosDoDia } from "@/lib/dados";
import { lerMoeda, somenteDigitos } from "@/lib/formatar";
import { createClient } from "@/lib/supabase/server";
import type { StatusAgendamento } from "@/lib/tipos";

const uuid = z.uuid("Selecione uma opção.");
const statusValido = z.enum(["aguardando", "agendado", "confirmado", "concluido", "faltou", "cancelado"]);

const esquema = z
  .object({
    id: z.union([z.literal(""), z.uuid()]).transform((v) => v || null),
    cliente_id: z.union([z.literal(""), z.uuid()]).transform((v) => v || null),
    novo_nome: z.string().trim().max(120, "Máximo de 120 caracteres."),
    novo_telefone: z
      .string()
      .transform((v) => somenteDigitos(v))
      .refine((v) => v === "" || (v.length >= 10 && v.length <= 11), "Telefone incompleto. Ex.: (11) 90000-0000."),
    profissional_id: uuid,
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
    hora: z.string().regex(/^\d{2}:\d{2}$/, "Escolha o horário."),
    servicos: z.array(z.uuid()).min(1, "Escolha pelo menos um serviço."),
    valor: z
      .string()
      .transform((v) => lerMoeda(v))
      .refine((v) => v >= 0 && v < 1_000_000, "Informe um valor válido."),
    status: statusValido,
    observacoes: z.string().trim().max(500, "Máximo de 500 caracteres."),
  })
  .superRefine((d, ctx) => {
    if (!d.cliente_id && d.novo_nome.length < 2) {
      ctx.addIssue({ code: "custom", path: [d.novo_nome ? "novo_nome" : "cliente_id"], message: d.novo_nome ? "Informe o nome do cliente." : "Escolha um cliente ou cadastre um novo." });
    }
  });

function lerAgendamento(formData: FormData) {
  const texto = (k: string) => String(formData.get(k) ?? "");
  return {
    id: texto("id"),
    cliente_id: texto("cliente_id"),
    novo_nome: texto("novo_nome"),
    novo_telefone: texto("novo_telefone"),
    profissional_id: texto("profissional_id"),
    data: texto("data"),
    hora: texto("hora"),
    servicos: formData.getAll("servicos").map(String),
    valor: texto("valor"),
    status: texto("status") || "agendado",
    observacoes: texto("observacoes"),
  };
}

/** Confere funcionamento/intervalo/conflito. Usado pelo formulário (ao vivo) e antes de salvar. */
export async function checarHorario(entrada: {
  id?: string | null;
  profissional_id: string;
  data: string;
  hora: string;
  duracao: number;
}): Promise<{ msg: string; sugestao?: string } | null> {
  if (!z.uuid().safeParse(entrada.profissional_id).success) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entrada.data) || !/^\d{2}:\d{2}$/.test(entrada.hora) || !(entrada.duracao > 0)) return null;
  const supabase = await createClient();
  const [config, ags, { data: prof }] = await Promise.all([
    obterConfiguracoes(),
    agendamentosDoDia(entrada.data, entrada.profissional_id),
    supabase.from("profissionais").select("nome").eq("id", entrada.profissional_id).maybeSingle(),
  ]);
  return problemaHorario(horarioDe(config), ocupacoesDe(ags), {
    id: entrada.id,
    profissional_id: entrada.profissional_id,
    profissional_nome: prof?.nome ?? "O profissional",
    data: entrada.data,
    hora: entrada.hora,
    duracao: entrada.duracao,
  });
}

export async function salvarAgendamento(_anterior: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const dados = esquema.safeParse(lerAgendamento(formData));
  if (!dados.success) return falha("Confira os campos destacados.", errosDoZod(dados.error));
  const d = dados.data;

  const supabase = await createClient();

  // Duração = soma dos serviços escolhidos (o banco calcula de novo ao salvar).
  const { data: servs, error: erroServ } = await supabase.from("servicos").select("id, duracao_min").in("id", d.servicos);
  if (erroServ) return falha(mensagemErroBanco(erroServ));
  const duracao = d.servicos.reduce((s, id) => s + (servs?.find((x) => x.id === id)?.duracao_min ?? 0), 0);

  if (bloqueia(d.status)) {
    const problema = await checarHorario({ id: d.id, profissional_id: d.profissional_id, data: d.data, hora: d.hora, duracao });
    if (problema) {
      return falha(problema.msg, { hora: problema.msg }, problema.sugestao ? { sugestao: problema.sugestao } : undefined);
    }
  }

  const { data: id, error } = await supabase.rpc("salvar_agendamento", {
    p_id: d.id,
    p_cliente_id: d.cliente_id,
    p_novo_cliente_nome: d.cliente_id ? null : d.novo_nome,
    p_novo_cliente_telefone: d.cliente_id ? null : d.novo_telefone || null,
    p_profissional_id: d.profissional_id,
    p_inicio: instante(d.data, d.hora),
    p_servicos: d.servicos,
    p_valor: d.valor,
    p_status: d.status,
    p_observacoes: d.observacoes || null,
  });

  if (error) {
    console.error("[salvarAgendamento]", error);
    if (error.code === "23P01") {
      return falha(
        "Alguém acabou de ocupar esse horário para este profissional. Escolha outro horário.",
        { hora: "Horário ocupado." },
      );
    }
    // Mensagens escritas na função salvar_agendamento (raise exception) chegam com código P0001.
    return falha(error.code === "P0001" ? error.message : mensagemErroBanco(error));
  }

  revalidatePath("/", "layout");
  const nome = d.cliente_id ? "" : ` ${primeiroNome(d.novo_nome)},`;
  return sucesso(d.id ? "Agendamento atualizado." : `Agendado:${nome} ${dataCurta(d.data)} às ${d.hora}.`, { id: String(id) });
}

export async function mudarStatus(id: string, status: StatusAgendamento): Promise<EstadoAcao> {
  if (!z.uuid().safeParse(id).success || !statusValido.safeParse(status).success) return falha("Dados inválidos.");
  const supabase = await createClient();
  const { error } = await supabase.from("agendamentos").update({ status }).eq("id", id);
  if (error) {
    if (error.code === "23P01") {
      return falha("Não dá: o profissional já tem outro cliente nesse horário. Remarque antes de reativar.");
    }
    return falha(mensagemErroBanco(error));
  }
  revalidatePath("/", "layout");
  return sucesso(`Status alterado para "${STATUS[status]}".`);
}

export async function excluirAgendamento(id: string): Promise<EstadoAcao> {
  if (!z.uuid().safeParse(id).success) return falha("Dados inválidos.");
  const supabase = await createClient();
  const { error } = await supabase.from("agendamentos").delete().eq("id", id);
  if (error) return falha(mensagemErroBanco(error));
  revalidatePath("/", "layout");
  return sucesso("Agendamento excluído.");
}

/**
 * Responde um pedido feito pelo cliente na página /agendar (status "aguardando").
 * Confirmar → "confirmado". Recusar → "cancelado" (o horário fica livre de novo).
 * Só muda se o pedido AINDA estiver aguardando (evita responder duas vezes).
 */
export async function responderPedido(id: string, resposta: "confirmar" | "recusar"): Promise<EstadoAcao> {
  if (!z.uuid().safeParse(id).success || !["confirmar", "recusar"].includes(resposta)) return falha("Dados inválidos.");
  const supabase = await createClient();
  const novo: StatusAgendamento = resposta === "confirmar" ? "confirmado" : "cancelado";
  const { data, error } = await supabase
    .from("agendamentos")
    .update({ status: novo })
    .eq("id", id)
    .eq("status", "aguardando")
    .select("id");
  if (error) return falha(mensagemErroBanco(error));
  if (!data?.length) return falha("Este pedido já foi respondido por outra pessoa da equipe.");
  revalidatePath("/", "layout");
  return sucesso(resposta === "confirmar" ? "Pedido confirmado." : "Pedido recusado. O horário ficou livre.");
}
