"use server";

/** MUTATIONS de serviços. */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type EstadoAcao, errosDoZod, falha, lerFormulario, mensagemErroBanco, sucesso } from "@/lib/acoes";
import { lerMoeda } from "@/lib/formatar";
import { createClient } from "@/lib/supabase/server";

const esquema = z.object({
  id: z.union([z.literal(""), z.uuid()]).transform((v) => v || null),
  nome: z.string().trim().min(2, "Dê um nome ao serviço.").max(80, "Máximo de 80 caracteres."),
  duracao_min: z.coerce.number().int().min(5, "Duração mínima de 5 min.").max(600, "Máximo de 10 horas."),
  preco: z
    .string()
    .refine((v) => v.trim() !== "", "Informe o preço (use 0 se for cortesia).")
    .transform((v) => lerMoeda(v))
    .refine((v) => v >= 0 && v < 1_000_000, "Preço inválido."),
});

export async function salvarServico(_anterior: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const dados = esquema.safeParse({ id: "", preco: "", ...lerFormulario(formData) });
  if (!dados.success) return falha("Confira os campos destacados.", errosDoZod(dados.error));
  const { id, ...campos } = dados.data;
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("servicos").update(campos).eq("id", id)
    : await supabase.from("servicos").insert(campos);
  if (error) return falha(mensagemErroBanco(error));
  revalidatePath("/servicos");
  return sucesso(id ? "Serviço atualizado." : "Serviço cadastrado.");
}

export async function excluirServico(id: string): Promise<EstadoAcao> {
  if (!z.uuid().safeParse(id).success) return falha("Dados inválidos.");
  const supabase = await createClient();
  // O histórico guarda uma cópia do nome/preço (agendamento_servicos), então nada se perde.
  const { error } = await supabase.from("servicos").delete().eq("id", id);
  if (error) return falha(mensagemErroBanco(error));
  revalidatePath("/servicos");
  return sucesso("Serviço excluído.");
}
