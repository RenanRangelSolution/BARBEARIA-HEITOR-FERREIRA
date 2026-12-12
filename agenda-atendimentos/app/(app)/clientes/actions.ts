"use server";

/** MUTATIONS de clientes (padrão: zod → Supabase → revalidatePath → EstadoAcao). */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type EstadoAcao, errosDoZod, falha, lerFormulario, mensagemErroBanco, sucesso } from "@/lib/acoes";
import { somenteDigitos } from "@/lib/formatar";
import { createClient } from "@/lib/supabase/server";

const esquema = z.object({
  id: z.union([z.literal(""), z.uuid()]).transform((v) => v || null),
  nome: z.string().trim().min(2, "Informe o nome do cliente.").max(120, "Máximo de 120 caracteres."),
  telefone: z
    .string()
    .transform((v) => somenteDigitos(v))
    .refine((v) => v === "" || (v.length >= 10 && v.length <= 11), "Telefone incompleto. Use DDD + número, ex.: (11) 90000-0000.")
    .transform((v) => (v === "" ? null : v)),
  aniversario: z
    .string()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida.")
    .transform((v) => (v === "" ? null : v)),
  observacoes: z
    .string()
    .trim()
    .max(1000, "Máximo de 1000 caracteres.")
    .transform((v) => (v === "" ? null : v)),
});

export async function salvarCliente(_anterior: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const dados = esquema.safeParse({ id: "", telefone: "", aniversario: "", observacoes: "", ...lerFormulario(formData) });
  if (!dados.success) return falha("Confira os campos destacados.", errosDoZod(dados.error));
  const { id, ...campos } = dados.data;

  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("clientes").update(campos).eq("id", id).select("id").single()
    : await supabase.from("clientes").insert(campos).select("id").single();
  if (error) {
    console.error("[salvarCliente]", error);
    return falha(mensagemErroBanco(error));
  }
  revalidatePath("/", "layout");
  return sucesso(id ? "Cliente atualizado." : "Cliente cadastrado.", { id: data.id });
}

export async function excluirCliente(id: string): Promise<EstadoAcao> {
  if (!z.uuid().safeParse(id).success) return falha("Dados inválidos.");
  const supabase = await createClient();
  // Os agendamentos do cliente são apagados junto (on delete cascade no banco).
  const { error } = await supabase.from("clientes").delete().eq("id", id);
  if (error) return falha(mensagemErroBanco(error));
  revalidatePath("/", "layout");
  return sucesso("Cliente excluído.");
}
