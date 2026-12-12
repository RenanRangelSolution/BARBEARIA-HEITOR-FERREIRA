/** RELATÓRIO DO MÊS — realizado x previsto, faltas, ticket médio, serviços e profissionais. */
import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, ChevronLeft, ChevronRight, Scissors, Users } from "lucide-react";
import { Kpi } from "@/components/agenda/kpi";
import { SeloStatus } from "@/components/agenda/selo-status";
import { classesBotao } from "@/components/ui/botao";
import { Cartao } from "@/components/ui/cartao";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { TODOS_STATUS, agoraSP, bloqueia, mesAno, somarMes } from "@/lib/agenda";
import { agendamentosEntre, obterProfissionais } from "@/lib/dados";
import { formatarMoeda } from "@/lib/formatar";

export const metadata: Metadata = { title: "Relatório" };

const moedaCurta = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);

export default async function Relatorio({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes: mesBusca } = await searchParams;
  const esteMes = agoraSP().data.slice(0, 7);
  const mes = mesBusca && /^\d{4}-\d{2}$/.test(mesBusca) ? mesBusca : esteMes;
  const [ags, profissionais] = await Promise.all([
    agendamentosEntre(`${mes}-01`, `${somarMes(mes, 1)}-01`),
    obterProfissionais(true),
  ]);

  const soma = (lista: typeof ags) => lista.reduce((s, a) => s + a.valor, 0);
  const validos = ags.filter((a) => bloqueia(a.status));
  const concl = ags.filter((a) => a.status === "concluido");
  const faltas = ags.filter((a) => a.status === "faltou");
  const previsto = soma(validos);
  const realizado = soma(concl);
  const taxaFaltas = concl.length + faltas.length ? faltas.length / (concl.length + faltas.length) : 0;
  const ticket = concl.length ? realizado / concl.length : 0;
  const pct = previsto ? Math.round((realizado / previsto) * 100) : 0;

  const porServico = new Map<string, { qtd: number; valor: number }>();
  validos.forEach((a) =>
    a.itens.forEach((s) => {
      const atual = porServico.get(s.nome) ?? { qtd: 0, valor: 0 };
      porServico.set(s.nome, { qtd: atual.qtd + 1, valor: atual.valor + s.preco });
    }),
  );
  const topServ = [...porServico.entries()].sort((a, b) => b[1].qtd - a[1].qtd).slice(0, 6);
  const maxServ = topServ[0]?.[1].qtd || 1;
  const porProf = profissionais
    .map((p) => ({ p, v: soma(concl.filter((a) => a.profissional_id === p.id)) }))
    .filter((x) => x.p.ativo || x.v > 0);
  const maxProf = Math.max(1, ...porProf.map((x) => x.v));

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-marca-forte">Relatório do mês</p>
          <h1 className="font-titulo text-3xl font-semibold text-texto">{mesAno(mes)}</h1>
        </div>
        <div className="flex items-center gap-1">
          <Link href={`/relatorio?mes=${somarMes(mes, -1)}`} aria-label="Mês anterior" className={classesBotao("secundario", "w-11 px-0")}>
            <ChevronLeft className="size-5" aria-hidden />
          </Link>
          <Link href="/relatorio" className={classesBotao("secundario")}>
            Este mês
          </Link>
          <Link href={`/relatorio?mes=${somarMes(mes, 1)}`} aria-label="Próximo mês" className={classesBotao("secundario", "w-11 px-0")}>
            <ChevronRight className="size-5" aria-hidden />
          </Link>
        </div>
      </div>

      {!ags.length ? (
        <EstadoVazio
          icone={BarChart3}
          titulo="Sem atendimentos neste mês"
          descricao="Quando houver agendamentos, o faturamento e os serviços mais feitos aparecem aqui."
        />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi destaque rotulo="Faturamento realizado" valor={moedaCurta(realizado)} sub={`${concl.length} concluído(s)`} />
            <Kpi rotulo="Faturamento previsto" valor={moedaCurta(previsto)} sub="inclui agendados" />
            <Kpi rotulo="Taxa de faltas" valor={`${Math.round(taxaFaltas * 100)}%`} sub={`${faltas.length} falta(s)`} />
            <Kpi rotulo="Ticket médio" valor={moedaCurta(ticket)} sub="por atendimento" />
          </div>

          <Cartao className="mb-6">
            <h2 className="mb-3 flex items-center gap-2 font-semibold text-texto">
              <BarChart3 className="size-5 text-marca-forte" aria-hidden /> Realizado x previsto
            </h2>
            <div
              className="h-3.5 overflow-hidden rounded-full bg-superficie-2"
              role="img"
              aria-label={`${pct}% do previsto já realizado`}
            >
              <div className="h-full rounded-full bg-marca" style={{ width: `${Math.min(100, pct)}%` }} />
            </div>
            <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm text-texto-2">
              <span>
                Realizado: <strong className="text-texto">{formatarMoeda(realizado)}</strong>
              </span>
              <span>
                Falta receber: <strong className="text-texto">{formatarMoeda(Math.max(0, previsto - realizado))}</strong>
              </span>
            </div>
          </Cartao>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
            <Cartao>
              <h2 className="mb-3 flex items-center gap-2 font-semibold text-texto">
                <Scissors className="size-5 text-marca-forte" aria-hidden /> Serviços mais feitos
              </h2>
              <div className="space-y-3">
                {topServ.map(([nome, v]) => (
                  <Barra key={nome} rotulo={nome} valor={`${v.qtd}x · ${moedaCurta(v.valor)}`} pct={(v.qtd / maxServ) * 100} />
                ))}
              </div>
            </Cartao>
            <Cartao>
              <h2 className="mb-3 flex items-center gap-2 font-semibold text-texto">
                <Users className="size-5 text-marca-forte" aria-hidden /> Realizado por profissional
              </h2>
              <div className="space-y-3">
                {porProf.map(({ p, v }) => (
                  <Barra key={p.id} rotulo={p.nome} valor={formatarMoeda(v)} pct={(v / maxProf) * 100} cor={p.cor} />
                ))}
              </div>
              <h2 className="mt-6 mb-2 font-semibold text-texto">Status dos agendamentos</h2>
              <ul className="divide-y divide-borda">
                {TODOS_STATUS.map((s) => (
                  <li key={s} className="flex items-center justify-between py-2">
                    <SeloStatus status={s} />
                    <strong className="text-texto tabular-nums">{ags.filter((a) => a.status === s).length}</strong>
                  </li>
                ))}
              </ul>
            </Cartao>
          </div>
        </>
      )}
    </>
  );
}

function Barra({ rotulo, valor, pct, cor }: { rotulo: string; valor: string; pct: number; cor?: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between gap-2 text-sm">
        <span className="min-w-0 truncate font-medium text-texto">{rotulo}</span>
        <span className="shrink-0 text-texto-2">{valor}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-superficie-2">
        <div
          className="h-full rounded-full bg-marca"
          style={{ width: `${Math.max(2, Math.round(pct))}%`, ...(cor ? { background: cor } : {}) }}
        />
      </div>
    </div>
  );
}
