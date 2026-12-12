/**
 * Leitura da linha única de `configuracoes` (nome do negócio, WhatsApp, cor...).
 *
 * `cache()` faz o layout e a página compartilharem a MESMA consulta por requisição.
 * Se a tabela ainda não existir ou estiver vazia, devolve valores padrão
 * (o app continua abrindo e a tela de Configurações cria a linha ao salvar).
 */
import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Configuracoes } from "@/lib/tipos";

export const CONFIG_PADRAO: Configuracoes = {
  id: "",
  unica: true,
  nome_negocio: "Meu Negócio",
  slogan: null,
  whatsapp: null,
  cidade: null,
  endereco: null,
  instagram: null,
  cor_primaria: "#5B2A4E",
  mensagem_whatsapp: null,
  hora_abertura: "09:00:00",
  hora_fechamento: "19:00:00",
  intervalo_inicio: "12:00:00",
  intervalo_fim: "13:00:00",
  dias_funcionamento: [1, 2, 3, 4, 5, 6],
  intervalo_agenda: 30,
  presente_aniversario: "10% de desconto em qualquer serviço durante o seu mês",
  nome_exibicao: null,
  subtitulo: null,
  logo_url: null,
  cor_destaque: "#D48C9C",
  fonte: "app",
  raio: "medio",
  tema_padrao: "sistema",
  agendamento_online: true,
  online_confirmacao: "manual",
  online_antecedencia_min: 120,
  online_dias_frente: 30,
  online_limite_por_telefone_dia: 3,
  online_aviso: null,
  created_at: "",
  updated_at: "",
};

export const obterConfiguracoes = cache(async (): Promise<Configuracoes & { erro?: string }> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("configuracoes").select("*").limit(1).maybeSingle();
  if (error) {
    console.error("[configuracoes]", error.message);
    return { ...CONFIG_PADRAO, erro: error.message };
  }
  return data ?? CONFIG_PADRAO;
});
