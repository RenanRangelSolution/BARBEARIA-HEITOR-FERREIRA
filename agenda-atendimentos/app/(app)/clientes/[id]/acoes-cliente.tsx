"use client";

/** Editar (em janela) e excluir (com confirmação) um cliente. */
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Botao } from "@/components/ui/botao";
import { useConfirmar } from "@/components/ui/confirmar";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import type { Cliente } from "@/lib/tipos";
import { excluirCliente } from "../actions";
import { FormCliente } from "../form-cliente";

export function AcoesCliente({
  cliente,
  qtdAgendamentos,
}: {
  cliente: Pick<Cliente, "id" | "nome" | "telefone" | "aniversario" | "observacoes">;
  qtdAgendamentos: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();
  const [editando, setEditando] = useState(false);
  const [pendente, iniciar] = useTransition();

  async function excluir() {
    const ok = await confirmar({
      titulo: `Excluir ${cliente.nome}?`,
      mensagem: qtdAgendamentos
        ? `Os ${qtdAgendamentos} atendimento(s) dessa pessoa também serão apagados. Não dá para desfazer.`
        : "Essa ação não pode ser desfeita.",
      perigo: true,
    });
    if (!ok) return;
    iniciar(async () => {
      const r = await excluirCliente(cliente.id);
      if (r.ok) {
        toast.sucesso(r.mensagem ?? "Excluído.");
        router.push("/clientes");
      } else toast.erro(r.mensagem ?? "Não foi possível excluir.");
    });
  }

  return (
    <>
      <Botao variante="secundario" onClick={() => setEditando(true)}>
        <Pencil className="size-4" aria-hidden /> Editar
      </Botao>
      <Botao variante="fantasma" className="text-perigo" onClick={excluir} carregando={pendente}>
        <Trash2 className="size-4" aria-hidden /> Excluir
      </Botao>
      <Modal aberto={editando} onFechar={() => setEditando(false)} titulo="Editar cliente">
        <FormCliente cliente={cliente} aoCancelar={() => setEditando(false)} aoSalvar={() => setEditando(false)} />
      </Modal>
    </>
  );
}
