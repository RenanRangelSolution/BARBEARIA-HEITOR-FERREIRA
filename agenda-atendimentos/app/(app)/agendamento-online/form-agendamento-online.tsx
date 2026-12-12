"use client";

/** Regras do agendamento online (padrão do projeto: useAcao + Server Action). */
import Link from "next/link";
import { Botao } from "@/components/ui/botao";
import { AreaTexto, Campo, Selecao } from "@/components/ui/campo";
import { Cartao } from "@/components/ui/cartao";
import type { Configuracoes } from "@/lib/tipos";
import { useAcao } from "@/lib/use-acao";
import { salvarAgendamentoOnline } from "./actions";

const ANTECEDENCIAS: [number, string][] = [
  [0, "Sem antecedência mínima"],
  [30, "30 minutos"],
  [60, "1 hora"],
  [120, "2 horas"],
  [180, "3 horas"],
  [240, "4 horas"],
  [720, "12 horas"],
  [1440, "1 dia"],
  [2880, "2 dias"],
];
const DIAS_FRENTE = [7, 14, 21, 30, 45, 60, 90];
const LIMITES = [1, 2, 3, 4, 5, 10];

const MODOS = [
  {
    valor: "manual",
    titulo: "Eu confirmo cada pedido",
    texto: "Recomendado. O horário fica reservado como \"Aguardando\" até você confirmar pelo WhatsApp.",
  },
  {
    valor: "automatica",
    titulo: "Confirmar automaticamente",
    texto: "O horário já entra confirmado na agenda. Bom para quem tem a agenda bem organizada.",
  },
] as const;

type Opcao = { id: string; nome: string; marcado: boolean; detalhe?: string; cor?: string };

/** Garante que o valor salvo apareça na lista mesmo se não for um dos prontos. */
function comAtual(lista: number[], atual: number) {
  return lista.includes(atual) ? lista : [...lista, atual].sort((a, b) => a - b);
}

export function FormAgendamentoOnline({
  config,
  servicos,
  profissionais,
}: {
  config: Configuracoes;
  servicos: Opcao[];
  profissionais: Opcao[];
}) {
  const { onSubmit, erros: e, pendente } = useAcao(salvarAgendamentoOnline);
  const antecedencias = ANTECEDENCIAS.some(([v]) => v === config.online_antecedencia_min)
    ? ANTECEDENCIAS
    : [...ANTECEDENCIAS, [config.online_antecedencia_min, `${config.online_antecedencia_min} minutos`] as [number, string]];

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <Cartao className="space-y-5">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" name="agendamento_online" defaultChecked={config.agendamento_online} className="peer sr-only" />
          <span
            aria-hidden
            className="relative mt-0.5 h-7 w-12 shrink-0 rounded-full bg-borda transition-colors peer-checked:bg-marca peer-focus-visible:ring-2 peer-focus-visible:ring-foco after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"
          />
          <span>
            <strong className="block text-texto">Receber agendamentos pela internet</strong>
            <span className="text-sm text-texto-2">Desligado, quem abrir o link vê um aviso amigável com o seu WhatsApp.</span>
          </span>
        </label>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-texto">Quando o cliente marca</legend>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
            {MODOS.map((m) => (
              <label
                key={m.valor}
                className="flex cursor-pointer gap-3 rounded-xl border border-borda p-3 has-[:checked]:border-marca has-[:checked]:bg-marca-suave"
              >
                <input
                  type="radio"
                  name="online_confirmacao"
                  value={m.valor}
                  defaultChecked={config.online_confirmacao === m.valor}
                  className="mt-1 size-4 shrink-0 accent-[var(--marca)]"
                />
                <span>
                  <strong className="block text-sm text-texto">{m.titulo}</strong>
                  <span className="text-xs text-texto-2">{m.texto}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-3">
          <Campo rotulo="Antecedência mínima" nome="online_antecedencia_min" erro={e.online_antecedencia_min}>
            {(p) => (
              <Selecao {...p} defaultValue={String(config.online_antecedencia_min)}>
                {antecedencias.map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </Selecao>
            )}
          </Campo>
          <Campo rotulo="Dias à frente" nome="online_dias_frente" erro={e.online_dias_frente}>
            {(p) => (
              <Selecao {...p} defaultValue={String(config.online_dias_frente)}>
                {comAtual(DIAS_FRENTE, config.online_dias_frente).map((v) => (
                  <option key={v} value={v}>
                    Até {v} dias
                  </option>
                ))}
              </Selecao>
            )}
          </Campo>
          <Campo rotulo="Pedidos por WhatsApp/dia" nome="online_limite_por_telefone_dia" erro={e.online_limite_por_telefone_dia}>
            {(p) => (
              <Selecao {...p} defaultValue={String(config.online_limite_por_telefone_dia)}>
                {comAtual(LIMITES, config.online_limite_por_telefone_dia).map((v) => (
                  <option key={v} value={v}>
                    Até {v} {v === 1 ? "pedido" : "pedidos"}
                  </option>
                ))}
              </Selecao>
            )}
          </Campo>
        </div>
        <p className="text-xs text-texto-2">
          Os horários seguem o funcionamento, o intervalo e os dias em que abre (em{" "}
          <Link href="/configuracoes" className="font-medium text-marca-forte underline">
            Configurações
          </Link>
          ). Horários ocupados nunca aparecem para o cliente, e ele não vê o nome de ninguém.
        </p>

        <Campo
          rotulo="Aviso na página (opcional)"
          nome="online_aviso"
          erro={e.online_aviso}
          ajuda="Aparece no topo da página de agendamento. Ex.: Chegue 10 minutos antes."
        >
          {(p) => <AreaTexto {...p} defaultValue={config.online_aviso ?? ""} maxLength={300} rows={2} />}
        </Campo>
      </Cartao>

      <Cartao className="space-y-5">
        <ListaVisivel
          titulo="Serviços que o cliente pode escolher"
          nome="servicos"
          opcoes={servicos}
          erro={e.servicos}
          vazio="Cadastre serviços na tela Serviços."
        />
        <ListaVisivel
          titulo="Profissionais que aparecem"
          nome="profissionais"
          opcoes={profissionais}
          erro={e.profissionais}
          vazio="Cadastre profissionais ativos na tela Profissionais."
        />
      </Cartao>

      <div className="flex justify-end">
        <Botao type="submit" carregando={pendente} className="w-full sm:w-auto">
          {pendente ? "Salvando..." : "Salvar agendamento online"}
        </Botao>
      </div>
    </form>
  );
}

function ListaVisivel({
  titulo,
  nome,
  opcoes,
  erro,
  vazio,
}: {
  titulo: string;
  nome: string;
  opcoes: Opcao[];
  erro?: string;
  vazio: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-texto">{titulo}</legend>
      {opcoes.length ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
          {opcoes.map((o) => (
            <label
              key={o.id}
              className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2.5 rounded-xl border border-borda px-3 py-2 text-sm text-texto has-[:checked]:border-marca has-[:checked]:bg-marca-suave"
            >
              <input
                type="checkbox"
                name={nome}
                value={o.id}
                defaultChecked={o.marcado}
                className="size-4 shrink-0 accent-[var(--marca)]"
              />
              {o.cor && <span className="size-2.5 shrink-0 rounded-full" style={{ background: o.cor }} aria-hidden />}
              <span className="min-w-0 flex-1 truncate">{o.nome}</span>
              {o.detalhe && <span className="shrink-0 text-xs text-texto-2">{o.detalhe}</span>}
            </label>
          ))}
        </div>
      ) : (
        <p className="text-sm text-texto-2">{vazio}</p>
      )}
      {erro && (
        <p role="alert" className="mt-1.5 text-sm text-perigo">
          {erro}
        </p>
      )}
    </fieldset>
  );
}
