/** Dados que o formulário de agendamento precisa (lidos no servidor). */
import "server-only";
import { horarioDe, noIntervalo, paraHora, slotsDoDia } from "@/lib/agenda";
import { obterConfiguracoes } from "@/lib/configuracoes";
import { obterProfissionais, obterServicos } from "@/lib/dados";
import { createClient } from "@/lib/supabase/server";
import { destinoSeguro } from "@/lib/rotas";

export async function dadosFormulario() {
  const supabase = await createClient();
  const [config, profissionais, servicos, { data: clientes }] = await Promise.all([
    obterConfiguracoes(),
    obterProfissionais(),
    obterServicos(),
    supabase.from("clientes").select("id, nome, telefone").order("nome"),
  ]);
  const h = horarioDe(config);
  const horas = slotsDoDia(h)
    .filter((m) => !noIntervalo(h, m, m + 1))
    .map(paraHora);
  return { h, profissionais, servicos, clientes: clientes ?? [], horas };
}

/** Só aceita voltar para páginas internas do app. */
export function voltaSegura(v: string | undefined, padrao: string) {
  return destinoSeguro(v, padrao);
}
