"use server";

/** MUTATION da tela Agendamento online (regras em configuracoes + visibilidade de serviços/profissionais). */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type EstadoAcao, errosDoZod, falha, mensagemErroBanco, sucesso } from "@/lib/acoes";
import { createClient } from "@/lib/supabase/server";

const NENHUM = "00000000-0000-0000-0000-000000000000";

const esquema = z.object({
  agendamento_online: z.boolean(),
  online_confirmacao: z.enum(["manual", "automatica"], "Escolha como confirmar."),
  online_antecedencia_min: z.coerce.number().int().min(0, "Valor inválido.").max(10080, "Máximo de 7 dias."),
  online_dias_frente: z.coerce.number().int().min(1, "Mínimo de 1 dia.").max(180, "Máximo de 180 dias."),
  online_limite_por_telefone_dia: z.coerce.number().int().min(1, "Mínimo de 1.").max(20, "Máximo de 20."),
  online_aviso: z
    .string()
    .trim()
    .max(300, "Máximo de 300 caracteres.")
    .transform((v) => (v === "" ? null : v)),
  servicos: z.array(z.uuid()),
  profissionais: z.array(z.uuid()),
});

export async function salvarAgendamentoOnline(_anterior: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const dados = esquema.safeParse({
    agendamento_online: formData.get("agendamento_online") === "on",
    online_confirmacao: String(formData.get("online_confirmacao") ?? ""),
    online_antecedencia_min: String(formData.get("online_antecedencia_min") ?? ""),
    online_dias_frente: String(formData.get("online_dias_frente") ?? ""),
    online_limite_por_telefone_dia: String(formData.get("online_limite_por_telefone_dia") ?? ""),
    online_aviso: String(formData.get("online_aviso") ?? ""),
    servicos: formData.getAll("servicos").map(String),
    profissionais: formData.getAll("profissionais").map(String),
  });
  if (!dados.success) return falha("Confira os campos destacados.", errosDoZod(dados.error));
  const { servicos, profissionais, ...regras } = dados.data;
  if (regras.agendamento_online && (!servicos.length || !profissionais.length)) {
    const campo = !servicos.length ? "servicos" : "profissionais";
    return falha("Marque pelo menos um serviço e um profissional para o cliente escolher.", {
      [campo]: "Marque pelo menos um.",
    });
  }

  const supabase = await createClient();
  const { error } = await supabase.from("configuracoes").upsert({ unica: true, ...regras }, { onConflict: "unica" });
  if (error) {
    console.error("[agendamento online]", error);
    return falha(mensagemErroBanco(error));
  }

  // Visibilidade: marcados = aparecem na página /agendar; os demais ficam escondidos.
  const lista = (ids: string[]) => `(${(ids.length ? ids : [NENHUM]).join(",")})`;
  const resultados = await Promise.all([
    supabase.from("servicos").update({ visivel_online: true }).in("id", servicos.length ? servicos : [NENHUM]),
    supabase.from("servicos").update({ visivel_online: false }).not("id", "in", lista(servicos)),
    supabase.from("profissionais").update({ visivel_online: true }).in("id", profissionais.length ? profissionais : [NENHUM]),
    // (só entre os ATIVOS: quem está inativo guarda a escolha para quando voltar)
    supabase.from("profissionais").update({ visivel_online: false }).eq("ativo", true).not("id", "in", lista(profissionais)),
  ]);
  const erro = resultados.find((r) => r.error)?.error;
  if (erro) return falha(mensagemErroBanco(erro));

  revalidatePath("/", "layout");
  return sucesso(regras.agendamento_online ? "Agendamento online salvo e ligado." : "Salvo. O agendamento online está desligado.");
}
