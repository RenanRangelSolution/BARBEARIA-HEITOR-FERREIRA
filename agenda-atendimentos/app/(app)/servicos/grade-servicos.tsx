"use client";

import { Check, Clock, Pencil, Plus, Scissors, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Botao } from "@/components/ui/botao";
import { Campo, Entrada, Selecao } from "@/components/ui/campo";
import { CabecalhoPagina, Cartao } from "@/components/ui/cartao";
import { useConfirmar } from "@/components/ui/confirmar";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { fmtDuracao } from "@/lib/agenda";
import { formatarMoeda } from "@/lib/formatar";
import type { Servico } from "@/lib/tipos";
import { useAcao } from "@/lib/use-acao";
import { excluirServico, salvarServico } from "./actions";

type ServicoResumo = Servico & { vezes_feito: number };
const DURACOES = [15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240];

export function GradeServicos({ servicos }: { servicos: ServicoResumo[] }) {
  const [editando, setEditando] = useState<ServicoResumo | "novo" | null>(null);
  const confirmar = useConfirmar();
  const toast = useToast();
  const [, iniciar] = useTransition();

  async function excluir(s: ServicoResumo) {
    const ok = await confirmar({
      titulo: `Excluir "${s.nome}"?`,
      mensagem: "Os atendimentos já registrados continuam no histórico. O serviço só deixa de aparecer para novos agendamentos.",
      perigo: true,
    });
    if (!ok) return;
    iniciar(async () => {
      const r = await excluirServico(s.id);
      if (r.ok) toast.sucesso(r.mensagem ?? "Excluído.");
      else toast.erro(r.mensagem ?? "Não foi possível excluir.");
    });
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Serviços"
        descricao="Duração e preço usados para montar a agenda."
        acoes={
          <Botao onClick={() => setEditando("novo")}>
            <Plus className="size-5" aria-hidden /> Novo serviço
          </Botao>
        }
      />
      {!servicos.length ? (
        <EstadoVazio
          icone={Scissors}
          titulo="Nenhum serviço cadastrado"
          descricao="Cadastre o que você oferece, com duração e preço, para começar a agendar."
          acao={
            <Botao onClick={() => setEditando("novo")}>
              <Plus className="size-5" aria-hidden /> Cadastrar serviço
            </Botao>
          }
        />
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {servicos.map((s) => (
            <li key={s.id}>
              <Cartao className="flex h-full flex-col gap-2">
                <h2 className="font-semibold text-texto">{s.nome}</h2>
                <p className="font-titulo text-2xl font-semibold text-marca-forte">{formatarMoeda(s.preco)}</p>
                <div className="flex flex-wrap gap-2 text-xs text-texto-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-superficie-2 px-2.5 py-1">
                    <Clock className="size-3.5" aria-hidden /> {fmtDuracao(s.duracao_min)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-superficie-2 px-2.5 py-1">
                    <Check className="size-3.5" aria-hidden /> {s.vezes_feito} feito(s)
                  </span>
                </div>
                <div className="mt-auto flex gap-1 pt-2">
                  <Botao variante="fantasma" onClick={() => setEditando(s)} aria-label={`Editar ${s.nome}`}>
                    <Pencil className="size-4" aria-hidden /> Editar
                  </Botao>
                  <Botao variante="fantasma" className="text-perigo" onClick={() => excluir(s)} aria-label={`Excluir ${s.nome}`}>
                    <Trash2 className="size-4" aria-hidden /> Excluir
                  </Botao>
                </div>
              </Cartao>
            </li>
          ))}
        </ul>
      )}

      <Modal aberto={editando !== null} onFechar={() => setEditando(null)} titulo={editando === "novo" ? "Novo serviço" : "Editar serviço"}>
        {editando !== null && (
          <FormServico servico={editando === "novo" ? undefined : editando} aoFechar={() => setEditando(null)} />
        )}
      </Modal>
    </>
  );
}

function FormServico({ servico, aoFechar }: { servico?: Servico; aoFechar: () => void }) {
  const { onSubmit, erros: e, pendente } = useAcao(salvarServico, { aoSucesso: aoFechar });
  const duracoes = servico && !DURACOES.includes(servico.duracao_min) ? [...DURACOES, servico.duracao_min].sort((a, b) => a - b) : DURACOES;
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <input type="hidden" name="id" value={servico?.id ?? ""} />
      <Campo rotulo="Nome do serviço" nome="nome" erro={e.nome}>
        {(p) => <Entrada {...p} defaultValue={servico?.nome ?? ""} placeholder="Ex.: Hidratação" maxLength={80} autoFocus />}
      </Campo>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
        <Campo rotulo="Duração" nome="duracao_min" erro={e.duracao_min}>
          {(p) => (
            <Selecao {...p} defaultValue={servico?.duracao_min ?? 60}>
              {duracoes.map((d) => (
                <option key={d} value={d}>
                  {fmtDuracao(d)}
                </option>
              ))}
            </Selecao>
          )}
        </Campo>
        <Campo rotulo="Preço (R$)" nome="preco" erro={e.preco}>
          {(p) => (
            <Entrada
              {...p}
              inputMode="decimal"
              defaultValue={servico ? servico.preco.toFixed(2).replace(".", ",") : ""}
              placeholder="0,00"
            />
          )}
        </Campo>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Botao variante="secundario" onClick={aoFechar}>
          Cancelar
        </Botao>
        <Botao type="submit" carregando={pendente}>
          Salvar serviço
        </Botao>
      </div>
    </form>
  );
}
