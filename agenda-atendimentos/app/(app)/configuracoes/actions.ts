"use server";

/**
 * MUTATIONS de Configurações — exemplo do PADRÃO do projeto (Server Actions):
 *   1. validar com zod
 *   2. gravar com o cliente Supabase do servidor (respeita RLS)
 *   3. revalidatePath() para as telas mostrarem o dado novo
 *   4. devolver EstadoAcao ({ ok, mensagem, erros }) para o formulário
 *
 * Exemplo de ação de 1 clique com confirmação: app/(app)/personalizacao/botao-restaurar.tsx
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type EstadoAcao, errosDoZod, falha, lerFormulario, mensagemErroBanco, sucesso } from "@/lib/acoes";
import { somenteDigitos } from "@/lib/formatar";
import { createClient } from "@/lib/supabase/server";

/** Texto opcional: "" vira null no banco. */
const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

const hora = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Hora inválida.");
const horaOpcional = z
  .string()
  .refine((v) => v === "" || /^\d{2}:\d{2}(:\d{2})?$/.test(v), "Hora inválida.")
  .transform((v) => (v === "" ? null : v));
const minutos = (v: string) => {
  const [h, m] = v.split(":").map(Number);
  return h * 60 + m;
};

const esquema = z
  .object({
  nome_negocio: z.string().trim().min(2, "Informe o nome do negócio.").max(80, "Máximo de 80 caracteres."),
  whatsapp: z
    .string()
    .transform((v) => somenteDigitos(v))
    .refine((v) => v === "" || (v.length >= 10 && v.length <= 13), "WhatsApp com DDD, ex.: (11) 90000-0000.")
    .transform((v) => (v === "" ? null : v)),
  cidade: textoOpcional(80),
  endereco: textoOpcional(160),
  instagram: textoOpcional(60).transform((v) => (v ? v.replace(/^@/, "") : v)),
  mensagem_whatsapp: textoOpcional(500),
  hora_abertura: hora,
  hora_fechamento: hora,
  intervalo_inicio: horaOpcional,
  intervalo_fim: horaOpcional,
  dias_funcionamento: z.array(z.coerce.number().int().min(0).max(6)).min(1, "Marque pelo menos um dia."),
  intervalo_agenda: z.coerce.number().refine((v) => [10, 15, 20, 30, 60].includes(v), "Escolha um intervalo."),
  presente_aniversario: textoOpcional(200),
})
  .superRefine((d, ctx) => {
    if (minutos(d.hora_fechamento) <= minutos(d.hora_abertura)) {
      ctx.addIssue({ code: "custom", path: ["hora_fechamento"], message: "O fechamento precisa ser depois da abertura." });
    }
    if (Boolean(d.intervalo_inicio) !== Boolean(d.intervalo_fim)) {
      ctx.addIssue({ code: "custom", path: ["intervalo_fim"], message: "Preencha início e fim do intervalo (ou deixe os dois vazios)." });
    } else if (d.intervalo_inicio && d.intervalo_fim && minutos(d.intervalo_fim) <= minutos(d.intervalo_inicio)) {
      ctx.addIssue({ code: "custom", path: ["intervalo_fim"], message: "O fim do intervalo precisa ser depois do início." });
    }
  });

export async function salvarConfiguracoes(_anterior: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const dados = esquema.safeParse({
    ...lerFormulario(formData),
    dias_funcionamento: formData.getAll("dias_funcionamento").map(String),
  });
  if (!dados.success) return falha("Confira os campos destacados.", errosDoZod(dados.error));

  const supabase = await createClient();
  // Linha única: "unica = true" + ON CONFLICT garante que sempre exista só uma.
  const { error } = await supabase
    .from("configuracoes")
    .upsert({ unica: true, ...dados.data }, { onConflict: "unica" });

  if (error) {
    console.error("[salvarConfiguracoes]", error);
    return falha(mensagemErroBanco(error));
  }

  // "layout" atualiza também o nome no topo/menu de todas as páginas.
  revalidatePath("/", "layout");
  return sucesso("Configurações salvas.");
}
