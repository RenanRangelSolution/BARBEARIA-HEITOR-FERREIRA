"use client";

/**
 * Formulário de agendamento (novo e edição).
 * - Busca de cliente com cadastro rápido de cliente novo.
 * - Vários serviços: duração e valor somados automaticamente.
 * - Enquanto a pessoa preenche, o servidor confere o horário (funcionamento,
 *   intervalo e conflito) e sugere o próximo horário livre.
 */
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Search, UserPlus, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Botao } from "@/components/ui/botao";
import { AreaTexto, Campo, Entrada, Selecao } from "@/components/ui/campo";
import { Cartao } from "@/components/ui/cartao";
import { useToast } from "@/components/ui/toast";
import { LISTA_STATUS, STATUS, TODOS_STATUS, bloqueia, fmtDuracao, paraHora, paraMin } from "@/lib/agenda";
import { formatarMoeda, formatarTelefone, iniciais, mascaraTelefone, normalizarBusca, somenteDigitos } from "@/lib/formatar";
import type { Servico, StatusAgendamento } from "@/lib/tipos";
import { useAcao } from "@/lib/use-acao";
import { cn } from "@/lib/utils";
import { checarHorario, salvarAgendamento } from "./actions";

export type InicialAgendamento = {
  id?: string;
  cliente_id: string;
  profissional_id: string;
  data: string;
  hora: string;
  servicos: string[];
  valor: number | null;
  status: StatusAgendamento;
  observacoes: string;
};

type ClienteOpcao = { id: string; nome: string; telefone: string | null };

export function FormAgendamento({
  inicial,
  profissionais,
  servicos,
  clientes,
  horas,
  volta,
}: {
  inicial: InicialAgendamento;
  profissionais: { id: string; nome: string }[];
  servicos: Servico[];
  clientes: ClienteOpcao[];
  horas: string[];
  volta: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const edicao = Boolean(inicial.id);

  const [clienteId, setClienteId] = useState(inicial.cliente_id);
  const [modoNovo, setModoNovo] = useState(false);
  const [busca, setBusca] = useState("");
  const [novoNome, setNovoNome] = useState("");
  const [novoTel, setNovoTel] = useState("");
  const [selecionados, setSelecionados] = useState<string[]>(inicial.servicos);
  const [prof, setProf] = useState(inicial.profissional_id);
  const [status, setStatus] = useState<StatusAgendamento>(inicial.status);
  const [data, setData] = useState(inicial.data);
  const [hora, setHora] = useState(inicial.hora);
  const [valor, setValor] = useState(inicial.valor !== null ? inicial.valor.toFixed(2) : "");
  const [valorManual, setValorManual] = useState(edicao);
  const [problema, setProblema] = useState<{ msg: string; sugestao?: string } | null>(null);
  const pedido = useRef(0);

  const { onSubmit, erros, pendente } = useAcao(salvarAgendamento, {
    aoSucesso: (estado) => {
      if (edicao) router.push(volta);
      else router.push(`/agendamentos/${estado.dados?.id}?novo=1`);
    },
  });

  const escolhidos = useMemo(
    () => selecionados.map((id) => servicos.find((s) => s.id === id)).filter((s): s is Servico => Boolean(s)),
    [selecionados, servicos],
  );
  const duracao = escolhidos.reduce((s, x) => s + x.duracao_min, 0);
  const total = escolhidos.reduce((s, x) => s + x.preco, 0);
  const valorExibido = valorManual ? valor : escolhidos.length ? total.toFixed(2) : "";
  const cliente = clientes.find((c) => c.id === clienteId);

  const listaHoras = horas.includes(hora) ? horas : [...horas, hora].sort();

  // Confere o horário no servidor sempre que algo relevante muda.
  useEffect(() => {
    const deveChecar = escolhidos.length > 0 && Boolean(data) && bloqueia(status);
    const meu = ++pedido.current;
    const t = setTimeout(async () => {
      if (!deveChecar) {
        if (meu === pedido.current) setProblema(null);
        return;
      }
      const r = await checarHorario({ id: inicial.id ?? null, profissional_id: prof, data, hora, duracao });
      if (meu === pedido.current) setProblema(r);
    }, 250);
    return () => clearTimeout(t);
  }, [prof, data, hora, duracao, status, escolhidos.length, inicial.id]);

  const sugestoes = useMemo(() => {
    const q = normalizarBusca(busca);
    const dig = somenteDigitos(busca);
    if (!q) return [];
    return clientes
      .filter((c) => normalizarBusca(c.nome).includes(q) || (dig.length >= 3 && somenteDigitos(c.telefone).includes(dig)))
      .slice(0, 6);
  }, [busca, clientes]);

  function alternarServico(id: string) {
    setSelecionados((lista) => (lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]));
  }

  function usarSugestao(h: string) {
    setHora(h);
    toast.info(`Horário alterado para ${h}.`);
  }

  const fim = duracao ? paraHora(paraMin(hora) + duracao) : null;

  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <input type="hidden" name="id" value={inicial.id ?? ""} />
      <div className="space-y-6">
        {/* CLIENTE */}
        <Cartao className="space-y-3">
          <h2 className="font-semibold text-texto">Cliente</h2>
          {cliente && !modoNovo ? (
            <div className="flex items-center gap-3 rounded-xl border border-borda bg-superficie-2 p-3">
              <input type="hidden" name="cliente_id" value={cliente.id} />
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-marca-suave text-sm font-bold text-marca-forte">
                {iniciais(cliente.nome)}
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-sm text-texto">{cliente.nome}</strong>
                <span className="block text-xs text-texto-2">{formatarTelefone(cliente.telefone) || "Sem telefone"}</span>
              </span>
              <Botao variante="fantasma" onClick={() => setClienteId("")}>
                Trocar
              </Botao>
            </div>
          ) : modoNovo ? (
            <div className="space-y-3 rounded-xl border border-borda bg-superficie-2 p-3">
              <input type="hidden" name="cliente_id" value="" />
              <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
                <Campo rotulo="Nome do novo cliente" nome="novo_nome" erro={erros.novo_nome}>
                  {(p) => <Entrada {...p} value={novoNome} onChange={(e) => setNovoNome(e.target.value)} autoComplete="off" autoFocus />}
                </Campo>
                <Campo rotulo="WhatsApp" nome="novo_telefone" erro={erros.novo_telefone}>
                  {(p) => (
                    <Entrada
                      {...p}
                      type="tel"
                      inputMode="tel"
                      placeholder="(11) 90000-0000"
                      value={novoTel}
                      onChange={(e) => setNovoTel(mascaraTelefone(e.target.value))}
                    />
                  )}
                </Campo>
              </div>
              <button
                type="button"
                onClick={() => setModoNovo(false)}
                className="min-h-11 text-sm font-medium text-marca-forte hover:underline"
              >
                Buscar cliente já cadastrado
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <input type="hidden" name="cliente_id" value="" />
              <Campo rotulo="Buscar cliente" nome="busca_cliente" erro={erros.cliente_id}>
                {(p) => (
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-texto-2" aria-hidden />
                    <Entrada
                      {...p}
                      type="search"
                      value={busca}
                      onChange={(e) => setBusca(e.target.value)}
                      placeholder="Nome ou telefone"
                      autoComplete="off"
                      className="pl-10"
                    />
                  </div>
                )}
              </Campo>
              {busca.trim() && (
                <div aria-live="polite" className="space-y-1">
                  {sugestoes.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setClienteId(c.id);
                        setBusca("");
                      }}
                      className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-superficie-2"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-marca-suave text-xs font-bold text-marca-forte">
                        {iniciais(c.nome)}
                      </span>
                      <span className="min-w-0">
                        <strong className="block truncate text-sm text-texto">{c.nome}</strong>
                        <span className="block text-xs text-texto-2">{formatarTelefone(c.telefone) || "Sem telefone"}</span>
                      </span>
                    </button>
                  ))}
                  {!sugestoes.length && <p className="px-2 text-sm text-texto-2">Ninguém encontrado com esse nome.</p>}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setNovoNome(somenteDigitos(busca) ? "" : busca.trim());
                  setModoNovo(true);
                }}
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-marca-forte hover:underline"
              >
                <UserPlus className="size-4" aria-hidden />
                {busca.trim() && !somenteDigitos(busca) ? `Cadastrar "${busca.trim()}"` : "Cadastrar cliente novo"}
              </button>
            </div>
          )}
        </Cartao>

        {/* SERVIÇOS */}
        <Cartao>
          <fieldset aria-describedby={erros.servicos ? "erro-servicos" : undefined}>
            <legend className="mb-3 font-semibold text-texto">Serviço(s)</legend>
            {servicos.length ? (
              <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
                {servicos.map((s) => {
                  const marcado = selecionados.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className={cn(
                        "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2",
                        marcado ? "border-marca bg-marca-suave" : "border-borda hover:bg-superficie-2",
                      )}
                    >
                      <input
                        type="checkbox"
                        name="servicos"
                        value={s.id}
                        checked={marcado}
                        onChange={() => alternarServico(s.id)}
                        className="size-5 accent-[var(--marca)]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-texto">{s.nome}</span>
                        <span className="block text-xs text-texto-2">
                          {fmtDuracao(s.duracao_min)} · {formatarMoeda(s.preco)}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-texto-2">Cadastre serviços na tela Serviços.</p>
            )}
            {erros.servicos && (
              <p id="erro-servicos" role="alert" className="mt-2 text-sm text-perigo">
                {erros.servicos}
              </p>
            )}
          </fieldset>
        </Cartao>

        {/* QUANDO */}
        <Cartao className="space-y-4">
          <h2 className="font-semibold text-texto">Quando e com quem</h2>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <Campo rotulo="Profissional" nome="profissional_id" erro={erros.profissional_id}>
              {(p) => (
                <Selecao {...p} value={prof} onChange={(e) => setProf(e.target.value)}>
                  {profissionais.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nome}
                    </option>
                  ))}
                </Selecao>
              )}
            </Campo>
            <Campo rotulo="Status" nome="status" erro={erros.status}>
              {(p) => (
                <Selecao {...p} value={status} onChange={(e) => setStatus(e.target.value as StatusAgendamento)}>
                  {(inicial.status === "aguardando" ? TODOS_STATUS : LISTA_STATUS).map((s) => (
                    <option key={s} value={s}>
                      {STATUS[s]}
                    </option>
                  ))}
                </Selecao>
              )}
            </Campo>
            <Campo rotulo="Data" nome="data" erro={erros.data}>
              {(p) => <Entrada {...p} type="date" value={data} onChange={(e) => setData(e.target.value)} required />}
            </Campo>
            <Campo rotulo="Horário" nome="hora" erro={erros.hora}>
              {(p) => (
                <Selecao {...p} value={hora} onChange={(e) => setHora(e.target.value)}>
                  {listaHoras.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </Selecao>
              )}
            </Campo>
          </div>
          {problema && (
            <div role="alert" className="flex flex-col gap-3 rounded-xl bg-alerta-suave p-3 text-sm text-alerta sm:flex-row sm:items-center">
              <AlertTriangle className="size-5 shrink-0" aria-hidden />
              <p className="flex-1">{problema.msg}</p>
              {problema.sugestao && (
                <Botao variante="secundario" onClick={() => usarSugestao(problema.sugestao!)}>
                  Usar {problema.sugestao}, que está livre
                </Botao>
              )}
            </div>
          )}
        </Cartao>

        <Cartao className="space-y-4">
          <Campo rotulo="Observações" nome="observacoes" erro={erros.observacoes}>
            {(p) => (
              <AreaTexto {...p} defaultValue={inicial.observacoes} maxLength={500} rows={3} placeholder="Ex.: trazer foto de referência" />
            )}
          </Campo>
        </Cartao>
      </div>

      {/* RESUMO */}
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <Cartao className="space-y-4">
          <h2 className="font-semibold text-texto">Resumo</h2>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-texto-2">Duração</dt>
              <dd className="font-medium text-texto">{duracao ? `${fmtDuracao(duracao)} · até ${fim}` : "—"}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-texto-2">Tabela de preços</dt>
              <dd className="font-medium text-texto">{formatarMoeda(total)}</dd>
            </div>
          </dl>
          <Campo rotulo="Valor cobrado (R$)" nome="valor" erro={erros.valor}>
            {(p) => (
              <Entrada
                {...p}
                inputMode="decimal"
                value={valorExibido}
                onChange={(e) => {
                  setValorManual(true);
                  setValor(e.target.value);
                }}
                placeholder="0,00"
              />
            )}
          </Campo>
          <div className="flex flex-col gap-2">
            <Botao type="submit" carregando={pendente} className="w-full">
              <Check className="size-5" aria-hidden /> {pendente ? "Salvando..." : "Salvar agendamento"}
            </Botao>
            <Botao variante="secundario" className="w-full" onClick={() => router.push(volta)}>
              <X className="size-5" aria-hidden /> Cancelar
            </Botao>
          </div>
        </Cartao>
      </aside>
    </form>
  );
}
