"use client";

/** Formulário de cliente (novo/edição) — usado dentro de um Modal. */
import { useState } from "react";
import { Botao } from "@/components/ui/botao";
import { AreaTexto, Campo, Entrada } from "@/components/ui/campo";
import type { EstadoAcao } from "@/lib/acoes";
import { formatarTelefone, mascaraTelefone } from "@/lib/formatar";
import type { Cliente } from "@/lib/tipos";
import { useAcao } from "@/lib/use-acao";
import { salvarCliente } from "./actions";

export function FormCliente({
  cliente,
  aoSalvar,
  aoCancelar,
}: {
  cliente?: Pick<Cliente, "id" | "nome" | "telefone" | "aniversario" | "observacoes">;
  aoSalvar: (estado: EstadoAcao) => void;
  aoCancelar: () => void;
}) {
  const [tel, setTel] = useState(formatarTelefone(cliente?.telefone));
  const { onSubmit, erros: e, pendente } = useAcao(salvarCliente, { aoSucesso: (estado) => aoSalvar(estado) });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <input type="hidden" name="id" value={cliente?.id ?? ""} />
      <Campo rotulo="Nome completo" nome="nome" erro={e.nome}>
        {(p) => <Entrada {...p} defaultValue={cliente?.nome ?? ""} autoComplete="off" required maxLength={120} autoFocus />}
      </Campo>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
        <Campo rotulo="WhatsApp" nome="telefone" erro={e.telefone}>
          {(p) => (
            <Entrada
              {...p}
              type="tel"
              inputMode="tel"
              value={tel}
              onChange={(ev) => setTel(mascaraTelefone(ev.target.value))}
              placeholder="(11) 90000-0000"
            />
          )}
        </Campo>
        <Campo rotulo="Aniversário" nome="aniversario" erro={e.aniversario}>
          {(p) => <Entrada {...p} type="date" defaultValue={cliente?.aniversario ?? ""} />}
        </Campo>
      </div>
      <Campo rotulo="Observações" nome="observacoes" erro={e.observacoes}>
        {(p) => (
          <AreaTexto
            {...p}
            defaultValue={cliente?.observacoes ?? ""}
            rows={3}
            maxLength={1000}
            placeholder="Alergias, preferências, como gosta de ser atendida..."
          />
        )}
      </Campo>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Botao variante="secundario" onClick={aoCancelar}>
          Cancelar
        </Botao>
        <Botao type="submit" carregando={pendente}>
          Salvar cliente
        </Botao>
      </div>
    </form>
  );
}
