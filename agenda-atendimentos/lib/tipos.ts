/**
 * Tipos TypeScript das tabelas do banco (espelham supabase/schema.sql).
 *
 * O formato é o mesmo gerado por `npx supabase gen types typescript`, então
 * dá para substituir este arquivo pelo gerado automaticamente se quiser.
 *
 * Para adicionar uma tabela: copie um bloco, ajuste as colunas em
 * Row/Insert/Update/Relationships e crie um atalho no fim do arquivo.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Tempo = { created_at: string; updated_at: string };
type TempoOpcional = { created_at?: string; updated_at?: string };

type LinhaConfiguracoes = {
  id: string;
  unica: boolean;
  nome_negocio: string;
  whatsapp: string | null;
  cidade: string | null;
  endereco: string | null;
  instagram: string | null;
  cor_primaria: string;
  mensagem_whatsapp: string | null;
  slogan: string | null;
  /** "09:00:00" */
  hora_abertura: string;
  hora_fechamento: string;
  intervalo_inicio: string | null;
  intervalo_fim: string | null;
  /** 0=domingo ... 6=sábado */
  dias_funcionamento: number[];
  /** de quantos em quantos minutos a agenda mostra horários */
  intervalo_agenda: number;
  presente_aniversario: string | null;
  // Personalização (tela /personalizacao)
  nome_exibicao: string | null;
  subtitulo: string | null;
  logo_url: string | null;
  cor_destaque: string;
  fonte: string;
  raio: string;
  tema_padrao: string;
  // Agendamento online (página pública /agendar)
  agendamento_online: boolean;
  /** "manual" = entra como aguardando; "automatica" = já entra confirmado */
  online_confirmacao: "manual" | "automatica";
  online_antecedencia_min: number;
  online_dias_frente: number;
  online_limite_por_telefone_dia: number;
  online_aviso: string | null;
} & Tempo;

type LinhaProfissional = { id: string; nome: string; cor: string; ativo: boolean; ordem: number; visivel_online: boolean } & Tempo;
type LinhaServico = { id: string; nome: string; duracao_min: number; preco: number; visivel_online: boolean } & Tempo;
type LinhaCliente = {
  id: string;
  nome: string;
  telefone: string | null;
  aniversario: string | null;
  observacoes: string | null;
} & Tempo;
type LinhaAgendamento = {
  id: string;
  cliente_id: string;
  profissional_id: string;
  inicio: string;
  fim: string;
  valor: number;
  status: string;
  observacoes: string | null;
  /** "equipe" (marcado no app) ou "online" (cliente marcou em /agendar) */
  origem: string;
} & Tempo;
type LinhaAgendamentoServico = {
  id: string;
  agendamento_id: string;
  servico_id: string | null;
  nome: string;
  duracao_min: number;
  preco: number;
  ordem: number;
} & Tempo;

export type Database = {
  public: {
    Tables: {
      configuracoes: {
        Row: LinhaConfiguracoes;
        Insert: Partial<LinhaConfiguracoes>;
        Update: Partial<LinhaConfiguracoes>;
        Relationships: [];
      };
      profissionais: {
        Row: LinhaProfissional;
        Insert: Omit<Partial<LinhaProfissional>, "nome"> & { nome: string } & TempoOpcional;
        Update: Partial<LinhaProfissional>;
        Relationships: [];
      };
      servicos: {
        Row: LinhaServico;
        Insert: Omit<Partial<LinhaServico>, "nome" | "duracao_min"> & { nome: string; duracao_min: number };
        Update: Partial<LinhaServico>;
        Relationships: [];
      };
      clientes: {
        Row: LinhaCliente;
        Insert: Omit<Partial<LinhaCliente>, "nome"> & { nome: string };
        Update: Partial<LinhaCliente>;
        Relationships: [];
      };
      agendamentos: {
        Row: LinhaAgendamento;
        Insert: Omit<Partial<LinhaAgendamento>, "cliente_id" | "profissional_id" | "inicio" | "fim"> & {
          cliente_id: string;
          profissional_id: string;
          inicio: string;
          fim: string;
        };
        Update: Partial<LinhaAgendamento>;
        Relationships: [
          {
            foreignKeyName: "agendamentos_cliente_id_fkey";
            columns: ["cliente_id"];
            isOneToOne: false;
            referencedRelation: "clientes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "agendamentos_profissional_id_fkey";
            columns: ["profissional_id"];
            isOneToOne: false;
            referencedRelation: "profissionais";
            referencedColumns: ["id"];
          },
        ];
      };
      agendamento_servicos: {
        Row: LinhaAgendamentoServico;
        Insert: Omit<Partial<LinhaAgendamentoServico>, "agendamento_id" | "nome" | "duracao_min"> & {
          agendamento_id: string;
          nome: string;
          duracao_min: number;
        };
        Update: Partial<LinhaAgendamentoServico>;
        Relationships: [
          {
            foreignKeyName: "agendamento_servicos_agendamento_id_fkey";
            columns: ["agendamento_id"];
            isOneToOne: false;
            referencedRelation: "agendamentos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "agendamento_servicos_servico_id_fkey";
            columns: ["servico_id"];
            isOneToOne: false;
            referencedRelation: "servicos";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      servicos_resumo: {
        Row: LinhaServico & { vezes_feito: number };
        Relationships: [];
      };
      clientes_resumo: {
        Row: LinhaCliente & {
          atendimentos: number;
          total_gasto: number;
          faltas: number;
          ultimo_atendimento: string | null;
          proximo_atendimento: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      /** Campos de MARCA para telas sem login (security definer — veja schema.sql). */
      marca_publica: {
        Args: never;
        Returns: {
          nome_exibido: string;
          subtitulo: string | null;
          logo_url: string | null;
          cor_primaria: string;
          cor_destaque: string;
          fonte: string;
          raio: string;
          tema_padrao: string;
        }[];
      };
      /** Página pública /agendar (security definer — veja schema.sql, seção AGENDAMENTO ONLINE). */
      agenda_publica_opcoes: {
        Args: never;
        Returns: OpcoesAgendaPublica | null;
      };
      agenda_publica_horarios: {
        Args: { p_servico_id: string; p_profissional_id: string | null; p_dia: string };
        Returns: { hora: string }[];
      };
      agendar_online: {
        Args: {
          p_servico_id: string;
          p_profissional_id: string | null;
          p_inicio: string;
          p_nome: string;
          p_telefone: string;
          p_observacoes: string | null;
        };
        Returns: ResumoAgendamentoOnline;
      };
      salvar_agendamento: {
        Args: {
          p_id: string | null;
          p_cliente_id: string | null;
          p_novo_cliente_nome: string | null;
          p_novo_cliente_telefone: string | null;
          p_profissional_id: string;
          p_inicio: string;
          p_servicos: string[];
          p_valor: number;
          p_status: string;
          p_observacoes: string | null;
        };
        Returns: string;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

type Tabelas = Database["public"]["Tables"];

/** Linha de uma tabela: Linha<"clientes"> */
export type Linha<T extends keyof Tabelas> = Tabelas[T]["Row"];
/** Dados para inserir: NovaLinha<"clientes"> */
export type NovaLinha<T extends keyof Tabelas> = Tabelas[T]["Insert"];
/** Dados para atualizar: EdicaoLinha<"clientes"> */
export type EdicaoLinha<T extends keyof Tabelas> = Tabelas[T]["Update"];

// Atalhos
export type Configuracoes = Linha<"configuracoes">;
export type Profissional = Linha<"profissionais">;
export type Servico = Linha<"servicos">;
export type Cliente = Linha<"clientes">;
export type ClienteResumo = Database["public"]["Views"]["clientes_resumo"]["Row"];
export type Agendamento = Linha<"agendamentos">;
export type AgendamentoServico = Linha<"agendamento_servicos">;

export type StatusAgendamento = "aguardando" | "agendado" | "confirmado" | "concluido" | "faltou" | "cancelado";
export type OrigemAgendamento = "equipe" | "online";

/** O que agenda_publica_opcoes() devolve (sem nenhum dado de cliente). */
export type OpcoesAgendaPublica = {
  ativo: boolean;
  nome: string;
  whatsapp: string | null;
  endereco: string | null;
  aviso: string | null;
  confirmacao: "manual" | "automatica";
  dias_frente: number;
  /** "2025-03-10" (hoje em São Paulo) */
  hoje: string;
  dias_funcionamento: number[];
  servicos: { id: string; nome: string; duracao_min: number; preco: number }[];
  profissionais: { id: string; nome: string; cor: string }[];
};

/** O que agendar_online() devolve para a tela de sucesso. */
export type ResumoAgendamentoOnline = {
  status: "aguardando" | "confirmado";
  nome: string;
  servico: string;
  duracao_min: number;
  preco: number;
  profissional: string;
  inicio: string;
  fim: string;
};

/** Agendamento com cliente, profissional e serviços (formato usado nas telas). */
export type AgendamentoCompleto = {
  id: string;
  inicio: string;
  fim: string;
  valor: number;
  status: StatusAgendamento;
  observacoes: string | null;
  origem: OrigemAgendamento;
  created_at: string;
  cliente_id: string;
  profissional_id: string;
  cliente: { id: string; nome: string; telefone: string | null } | null;
  profissional: { id: string; nome: string; cor: string } | null;
  itens: { nome: string; preco: number; duracao_min: number; ordem: number; servico_id: string | null }[];
};
