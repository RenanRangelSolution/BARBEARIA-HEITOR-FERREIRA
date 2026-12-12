/** Detalhe do cliente: números, aniversário, observações, histórico e WhatsApp. */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarPlus, Gift } from "lucide-react";
import { BotaoWhats } from "@/components/agenda/botao-whats";
import { SeloOnline, SeloStatus } from "@/components/agenda/selo-status";
import { classesBotao } from "@/components/ui/botao";
import { Cartao } from "@/components/ui/cartao";
import { agoraSP, aniversarioNoMes, dataCurta, dataLonga, descServicos, diaMesExtenso, msgParabens, partesSP } from "@/lib/agenda";
import { obterConfiguracoes } from "@/lib/configuracoes";
import { SELECT_AGENDAMENTO } from "@/lib/dados";
import { formatarMoeda, formatarTelefone, iniciais } from "@/lib/formatar";
import { createClient } from "@/lib/supabase/server";
import type { AgendamentoCompleto } from "@/lib/tipos";
import { preencherModelo } from "@/lib/whatsapp";
import { AcoesCliente } from "./acoes-cliente";

export const metadata: Metadata = { title: "Cliente" };

const moedaCurta = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);

export default async function DetalheCliente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: c }, { data: historico }, config] = await Promise.all([
    supabase.from("clientes_resumo").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("agendamentos")
      .select(SELECT_AGENDAMENTO)
      .eq("cliente_id", id)
      .order("inicio", { ascending: false })
      .limit(100)
      .overrideTypes<AgendamentoCompleto[], { merge: false }>(),
    obterConfiguracoes(),
  ]);
  if (!c) notFound();

  const mes = Number(agoraSP().data.slice(5, 7));
  const aniversariante = aniversarioNoMes(c.aniversario, mes);
  const mensagem = aniversariante
    ? msgParabens(c.nome, config)
    : preencherModelo(config.mensagem_whatsapp || `Olá, {nome}! Aqui é do ${config.nome_negocio}.`, {
        nome: c.nome.split(" ")[0],
      });
  const ags = historico ?? [];

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/clientes" className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-marca-forte hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Clientes
      </Link>

      <Cartao className="space-y-5">
        <div className="flex items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-marca-suave text-lg font-bold text-marca-forte">
            {iniciais(c.nome)}
          </span>
          <div className="min-w-0">
            <h1 className="font-titulo text-2xl font-semibold break-words text-texto">{c.nome}</h1>
            <p className="text-sm text-texto-2">
              {formatarTelefone(c.telefone) || "Sem telefone"}
              {c.aniversario && (
                <>
                  {" · "}
                  <span className={aniversariante ? "font-semibold text-marca-forte" : undefined}>
                    {aniversariante && <Gift className="mr-1 inline size-4 align-[-3px]" aria-hidden />}
                    Aniversário: {diaMesExtenso(c.aniversario)}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { v: String(c.atendimentos), t: "atendimentos" },
            { v: moedaCurta(Number(c.total_gasto)), t: "total gasto" },
            { v: String(c.faltas), t: "faltas" },
          ].map((x) => (
            <div key={x.t} className="rounded-xl bg-superficie-2 p-3">
              <strong className="block truncate font-titulo text-xl text-texto">{x.v}</strong>
              <span className="text-xs text-texto-2">{x.t}</span>
            </div>
          ))}
        </div>

        {c.observacoes && (
          <p className="rounded-xl border-l-4 border-destaque bg-destaque-suave p-3 text-sm text-texto">
            <strong>Observações:</strong> {c.observacoes}
          </p>
        )}
        {c.proximo_atendimento && (
          <p className="text-sm text-texto">
            <strong>Próximo horário:</strong> {dataLonga(partesSP(c.proximo_atendimento).data)} às{" "}
            {partesSP(c.proximo_atendimento).hora}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <Link href={`/agendamentos/novo?cliente=${c.id}&volta=/clientes/${c.id}`} className={classesBotao("primario")}>
            <CalendarPlus className="size-5" aria-hidden /> Agendar
          </Link>
          {c.telefone && (
            <BotaoWhats telefone={c.telefone} mensagem={mensagem} icone={aniversariante ? Gift : undefined}>
              {aniversariante ? "Parabéns" : "WhatsApp"}
            </BotaoWhats>
          )}
          <AcoesCliente
            cliente={{ id: c.id, nome: c.nome, telefone: c.telefone, aniversario: c.aniversario, observacoes: c.observacoes }}
            qtdAgendamentos={ags.length}
          />
        </div>
      </Cartao>

      <Cartao className="mt-6">
        <h2 className="mb-2 font-semibold text-texto">Histórico</h2>
        {ags.length ? (
          <ul className="divide-y divide-borda">
            {ags.map((a) => {
              const p = partesSP(a.inicio);
              return (
                <li key={a.id}>
                  <Link href={`/agendamentos/${a.id}`} className="flex min-h-14 items-center gap-3 py-2 hover:bg-superficie-2">
                    <span className="shrink-0 rounded-lg bg-marca-suave px-2 py-1 text-xs font-bold text-marca-forte tabular-nums">
                      {dataCurta(p.data)}
                      <span className="sr-only">/{p.data.slice(0, 4)}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-sm text-texto">{descServicos(a.itens)}</strong>
                      <span className="block truncate text-xs text-texto-2">
                        {p.hora} · {a.profissional?.nome} · {formatarMoeda(a.valor)}
                      </span>
                    </span>
                    {a.origem === "online" && <SeloOnline className="shrink-0 max-sm:hidden" />}
                    <SeloStatus status={a.status} className="shrink-0" />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-texto-2">Nenhum atendimento ainda.</p>
        )}
      </Cartao>
    </div>
  );
}
