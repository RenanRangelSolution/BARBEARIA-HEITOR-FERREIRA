"use client";

/** Lista de clientes com busca instantânea (no navegador) e cadastro em janela. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Gift, Plus, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { Botao } from "@/components/ui/botao";
import { Entrada } from "@/components/ui/campo";
import { CabecalhoPagina } from "@/components/ui/cartao";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { Modal } from "@/components/ui/modal";
import { aniversarioNoMes } from "@/lib/agenda";
import { formatarTelefone, iniciais, normalizarBusca, somenteDigitos } from "@/lib/formatar";
import type { ClienteResumo } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { FormCliente } from "./form-cliente";

const moedaCurta = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);

export function ListaClientes({ clientes, mesAtual }: { clientes: ClienteResumo[]; mesAtual: number }) {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [soAniversario, setSoAniversario] = useState(false);
  const [novo, setNovo] = useState(false);

  const lista = useMemo(() => {
    const q = normalizarBusca(busca);
    const dig = somenteDigitos(busca);
    return clientes.filter(
      (c) =>
        (!q || normalizarBusca(c.nome).includes(q) || (dig.length >= 3 && somenteDigitos(c.telefone).includes(dig))) &&
        (!soAniversario || aniversarioNoMes(c.aniversario, mesAtual)),
    );
  }, [busca, soAniversario, clientes, mesAtual]);

  return (
    <>
      <CabecalhoPagina
        titulo="Clientes"
        descricao={`${clientes.length} cadastrado(s)`}
        acoes={
          <Botao onClick={() => setNovo(true)}>
            <Plus className="size-5" aria-hidden /> Novo cliente
          </Botao>
        }
      />

      {clientes.length > 0 && (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <label htmlFor="busca-cliente" className="sr-only">
              Buscar cliente
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-texto-2" aria-hidden />
            <Entrada
              id="busca-cliente"
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome ou telefone"
              autoComplete="off"
              className="pl-10"
            />
          </div>
          <div role="group" aria-label="Filtrar clientes" className="flex gap-2">
            {[
              { v: false, t: "Todos" },
              { v: true, t: "Aniversariantes do mês" },
            ].map((f) => (
              <button
                key={f.t}
                type="button"
                aria-pressed={soAniversario === f.v}
                onClick={() => setSoAniversario(f.v)}
                className={cn(
                  "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap",
                  soAniversario === f.v ? "border-marca bg-marca-suave text-marca-forte" : "border-borda bg-superficie text-texto-2 hover:bg-superficie-2",
                )}
              >
                {f.v && <Gift className="size-4" aria-hidden />}
                {f.t}
              </button>
            ))}
          </div>
        </div>
      )}

      {!clientes.length ? (
        <EstadoVazio
          icone={Users}
          titulo="Nenhum cliente ainda"
          descricao="Cadastre seus clientes para ver o histórico e quanto cada um já gastou."
          acao={
            <Botao onClick={() => setNovo(true)}>
              <Plus className="size-5" aria-hidden /> Cadastrar cliente
            </Botao>
          }
        />
      ) : !lista.length ? (
        <EstadoVazio icone={Search} titulo="Nada encontrado" descricao="Nenhum cliente corresponde à busca ou ao filtro escolhido." />
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 md:grid-cols-2">
          {lista.map((c) => (
            <li key={c.id}>
              <Link
                href={`/clientes/${c.id}`}
                className="flex min-h-16 items-center gap-3 rounded-2xl border border-borda bg-superficie p-3 shadow-sm hover:bg-superficie-2"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-marca-suave text-sm font-bold text-marca-forte">
                  {iniciais(c.nome)}
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="flex items-center gap-1.5 text-sm text-texto">
                    <span className="truncate">{c.nome}</span>
                    {aniversarioNoMes(c.aniversario, mesAtual) && (
                      <Gift className="size-4 shrink-0 text-destaque-forte" aria-label="Aniversariante do mês" />
                    )}
                  </strong>
                  <span className="block truncate text-xs text-texto-2">
                    {formatarTelefone(c.telefone) || "Sem telefone"} · {c.atendimentos} atendimento(s)
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <strong className="block font-titulo text-base text-texto">{moedaCurta(c.total_gasto)}</strong>
                  <small className="text-xs text-texto-2">total gasto</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Modal aberto={novo} onFechar={() => setNovo(false)} titulo="Novo cliente">
        <FormCliente
          aoCancelar={() => setNovo(false)}
          aoSalvar={(estado) => {
            setNovo(false);
            if (estado.dados?.id) router.push(`/clientes/${estado.dados.id}`);
          }}
        />
      </Modal>
    </>
  );
}
