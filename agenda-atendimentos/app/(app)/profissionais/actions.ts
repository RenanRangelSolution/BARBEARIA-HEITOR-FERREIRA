"use server";

/** MUTATIONS de profissionais. */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type EstadoAcao, errosDoZod, falha, lerFormulario, mensagemErroBanco, sucesso } from "@/lib/acoes";
import { createClient } from "@/lib/supabase/server";

const esquema = z.object({
  id: z.union([z.literal(""), z.uuid()]).transform((v) => v || null),
  nome: z.string().trim().min(2, "Informe o nome.").max(60, "Máximo de 60 caracteres."),
  cor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida (use o seletor)."),
  ordem: z.coerce.number().int().min(0).max(999).catch(0),
  ativo: z.string().optional().transform((v) => v === "on" || v === "true"),
});

export async function salvarProfissional(_anterior: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const dados = esquema.safeParse({ id: "", ...lerFormulario(formData) });
  if (!dados.success) return falha("Confira os campos destacados.", errosDoZod(dados.error));
  const { id, ...campos } = dados.data;
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("profissionais").update(campos).eq("id", id)
    : await supabase.from("profissionais").insert(campos);
  if (error) return falha(mensagemErroBanco(error));
  revalidatePath("/", "layout");
  return sucesso(id ? "Profissional atualizado." : "Profissional cadastrado.");
}

export async function excluirProfissional(id: string): Promise<EstadoAcao> {
  if (!z.uuid().safeParse(id).success) return falha("Dados inválidos.");
  const supabase = await createClient();
  const { error } = await supabase.from("profissionais").delete().eq("id", id);
  if (error) {
    // on delete restrict: tem agendamentos ligados
    if (error.code === "23503") {
      return falha("Este profissional tem atendimentos no histórico. Desative em vez de excluir (edite e desmarque \"Ativo\").");
    }
    return falha(mensagemErroBanco(error));
  }
  revalidatePath("/", "layout");
  return sucesso("Profissional excluído.");
}
