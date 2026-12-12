"use client";

import { Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { useState, useTransition } from "react";
import { Botao } from "@/components/ui/botao";
import { Campo, Entrada } from "@/components/ui/campo";
import { CabecalhoPagina, Cartao, Selo } from "@/components/ui/cartao";
import { useConfirmar } from "@/components/ui/confirmar";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { iniciais } from "@/lib/formatar";
import type { Profissional } from "@/lib/tipos";
import { useAcao } from "@/lib/use-acao";
import { excluirProfissional, salvarProfissional } from "./actions";

const CORES = ["#B4577A", "#7B5BB0", "#2F8190", "#C0782F", "#4E7F3A", "#5B2A4E"];

export function ListaProfissionais({ profissionais }: { profissionais: Profissional[] }) {
  const [editando, setEditando] = useState<Profissional | "novo" | null>(null);
  const confirmar = useConfirmar();
  const toast = useToast();
  const [, iniciar] = useTransition();

  async function excluir(p: Profissional) {
    const ok = await confirmar({
      titulo: `Excluir ${p.nome}?`,
      mensagem: "Só é possível excluir quem não tem atendimentos. Para quem saiu da equipe, prefira desativar.",
      perigo: true,
    });
    if (!ok) return;
    iniciar(async () => {
      const r = await excluirProfissional(p.id);
      if (r.ok) toast.sucesso(r.mensagem ?? "Excluído.");
      else toast.erro(r.mensagem ?? "Não foi possível excluir.");
    });
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Profissionais"
        descricao="Cada profissional ativo tem sua coluna na agenda."
        acoes={
          <Botao onClick={() => setEditando("novo")}>
            <Plus className="size-5" aria-hidden /> Novo profissional
          </Botao>
        }
      />
      {!profissionais.length ? (
        <EstadoVazio
          icone={UserRound}
          titulo="Nenhum profissional"
          descricao="Cadastre quem atende para começar a montar a agenda."
          acao={
            <Botao onClick={() => setEditando("novo")}>
              <Plus className="size-5" aria-hidden /> Cadastrar profissional
            </Botao>
          }
        />
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {profissionais.map((p) => (
            <li key={p.id}>
              <Cartao className="flex items-center gap-3">
                <span
                  className="grid size-12 shrink-0 place-items-center rounded-full text-sm font-bold text-white"
                  style={{ background: p.cor }}
                >
                  {iniciais(p.nome)}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-semibold text-texto">{p.nome}</h2>
                  {p.ativo ? <Selo cor="ok">Ativo</Selo> : <Selo>Inativo</Selo>}
                </div>
                <Botao variante="fantasma" className="w-11 px-0" onClick={() => setEditando(p)} aria-label={`Editar ${p.nome}`}>
                  <Pencil className="size-4" aria-hidden />
                </Botao>
                <Botao variante="fantasma" className="w-11 px-0 text-perigo" onClick={() => excluir(p)} aria-label={`Excluir ${p.nome}`}>
                  <Trash2 className="size-4" aria-hidden />
                </Botao>
              </Cartao>
            </li>
          ))}
        </ul>
      )}

      <Modal
        aberto={editando !== null}
        onFechar={() => setEditando(null)}
        titulo={editando === "novo" ? "Novo profissional" : "Editar profissional"}
      >
        {editando !== null && (
          <FormProfissional
            profissional={editando === "novo" ? undefined : editando}
            ordemPadrao={profissionais.length + 1}
            aoFechar={() => setEditando(null)}
          />
        )}
      </Modal>
    </>
  );
}

function FormProfissional({
  profissional,
  ordemPadrao,
  aoFechar,
}: {
  profissional?: Profissional;
  ordemPadrao: number;
  aoFechar: () => void;
}) {
  const [cor, setCor] = useState(profissional?.cor ?? CORES[(ordemPadrao - 1) % CORES.length]);
  const { onSubmit, erros: e, pendente } = useAcao(salvarProfissional, { aoSucesso: aoFechar });
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <input type="hidden" name="id" value={profissional?.id ?? ""} />
      <Campo rotulo="Nome" nome="nome" erro={e.nome}>
        {(p) => <Entrada {...p} defaultValue={profissional?.nome ?? ""} maxLength={60} autoFocus />}
      </Campo>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
        <Campo rotulo="Cor na agenda" nome="cor" erro={e.cor}>
          {(p) => (
            <div className="flex items-center gap-3">
              <input
                {...p}
                type="color"
                value={cor}
                onChange={(ev) => setCor(ev.target.value)}
                className="h-11 w-16 cursor-pointer rounded-xl border border-borda bg-superficie p-1"
              />
              <span className="font-mono text-sm text-texto-2">{cor.toUpperCase()}</span>
            </div>
          )}
        </Campo>
        <Campo rotulo="Ordem na agenda" nome="ordem" erro={e.ordem} ajuda="1 = primeira coluna">
          {(p) => <Entrada {...p} type="number" min={0} max={999} inputMode="numeric" defaultValue={profissional?.ordem ?? ordemPadrao} />}
        </Campo>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-texto">
        <input type="checkbox" name="ativo" defaultChecked={profissional?.ativo ?? true} className="size-5 accent-[var(--marca)]" />
        Ativo (aparece na agenda e nos novos agendamentos)
      </label>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Botao variante="secundario" onClick={aoFechar}>
          Cancelar
        </Botao>
        <Botao type="submit" carregando={pendente}>
          Salvar
        </Botao>
      </div>
    </form>
  );
}
