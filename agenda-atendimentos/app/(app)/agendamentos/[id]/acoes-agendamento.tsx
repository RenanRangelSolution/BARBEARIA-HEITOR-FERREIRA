"use client";

/** Botões de status + excluir de um agendamento (ações de 1 clique com toast). */
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useTransition } from "react";
import { Botao } from "@/components/ui/botao";
import { useConfirmar } from "@/components/ui/confirmar";
import { useToast } from "@/components/ui/toast";
import { COR_STATUS, LISTA_STATUS, STATUS } from "@/lib/agenda";
import type { StatusAgendamento } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { excluirAgendamento, mudarStatus } from "../actions";

const ATIVO: Record<string, string> = {
  marca: "border-marca bg-marca-suave text-marca-forte",
  info: "border-info bg-info-suave text-info",
  ok: "border-ok bg-ok-suave text-ok",
  neutro: "border-neutro bg-neutro-suave text-neutro",
  alerta: "border-alerta bg-alerta-suave text-alerta",
  perigo: "border-perigo bg-perigo-suave text-perigo",
};

export function AcoesAgendamento({ id, status, dataDia }: { id: string; status: StatusAgendamento; dataDia: string }) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();
  const [pendente, iniciar] = useTransition();

  function trocar(novo: StatusAgendamento) {
    if (novo === status) return;
    iniciar(async () => {
      const r = await mudarStatus(id, novo);
      if (r.ok) toast.sucesso(r.mensagem ?? "Pronto.");
      else toast.erro(r.mensagem ?? "Não foi possível alterar.");
    });
  }

  async function excluir() {
    const ok = await confirmar({
      titulo: "Excluir agendamento?",
      mensagem: "Não dá para desfazer. Dica: se a pessoa desmarcou, use o status \"Cancelado\" e mantenha o histórico.",
      perigo: true,
    });
    if (!ok) return;
    iniciar(async () => {
      const r = await excluirAgendamento(id);
      if (r.ok) {
        toast.sucesso(r.mensagem ?? "Excluído.");
        router.push(`/agenda?data=${dataDia}`);
      } else toast.erro(r.mensagem ?? "Não foi possível excluir.");
    });
  }

  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-texto-2">Status</h2>
      <div role="group" aria-label="Alterar status" className="flex flex-wrap gap-2">
        {LISTA_STATUS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={pendente}
            aria-pressed={status === s}
            onClick={() => trocar(s)}
            className={cn(
              "min-h-11 rounded-xl border px-3 text-sm font-semibold disabled:opacity-60",
              status === s ? ATIVO[COR_STATUS[s]] : "border-borda bg-superficie text-texto-2 hover:bg-superficie-2",
            )}
          >
            {STATUS[s]}
          </button>
        ))}
        <Botao variante="fantasma" className="text-perigo sm:ml-auto" onClick={excluir} disabled={pendente}>
          <Trash2 className="size-4" aria-hidden /> Excluir
        </Botao>
      </div>
    </section>
  );
}
