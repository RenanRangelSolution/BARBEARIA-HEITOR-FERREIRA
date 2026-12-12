/**
 * MENU DO APP — sidebar (computador) e barra inferior (celular) são geradas daqui.
 *
 * Para adicionar uma página ao menu:
 *   1. crie app/(app)/minha-pagina/page.tsx
 *   2. adicione um item abaixo (ícones: https://lucide.dev/icons — importe de "lucide-react")
 *
 * No celular aparecem no máximo 4 itens com `celular: true`; o restante vai para o botão "Mais".
 */
import { BarChart3, CalendarDays, Globe, Home, Palette, Scissors, Settings, UserRound, Users, type LucideIcon } from "lucide-react";

export type ItemNavegacao = {
  titulo: string;
  href: string;
  icone: LucideIcon;
  /** Mostrar direto na barra inferior do celular (máx. 4). Padrão: false. */
  celular?: boolean;
};

export const NAVEGACAO: ItemNavegacao[] = [
  { titulo: "Hoje", href: "/", icone: Home, celular: true },
  { titulo: "Agenda", href: "/agenda", icone: CalendarDays, celular: true },
  { titulo: "Clientes", href: "/clientes", icone: Users, celular: true },
  { titulo: "Serviços", href: "/servicos", icone: Scissors, celular: true },
  { titulo: "Profissionais", href: "/profissionais", icone: UserRound },
  { titulo: "Agendamento online", href: "/agendamento-online", icone: Globe },
  { titulo: "Relatório", href: "/relatorio", icone: BarChart3 },
  { titulo: "Configurações", href: "/configuracoes", icone: Settings },
  { titulo: "Personalização", href: "/personalizacao", icone: Palette },
];

/**
 * Nome do produto e descrição PADRÃO. Aparecem enquanto o dono não preencher
 * "Nome exibido" e "Subtítulo" na tela Personalização (e quando o banco está fora).
 */
export const NOME_APP = "Agenda de Atendimentos";
export const DESCRICAO_APP = "Agenda de salão, barbearia, estética e clínicas";

/** Item ativo: "/" só quando exato; demais por prefixo. */
export function itemAtivo(caminho: string, href: string) {
  if (href === "/") return caminho === "/";
  return caminho === href || caminho.startsWith(href + "/");
}
