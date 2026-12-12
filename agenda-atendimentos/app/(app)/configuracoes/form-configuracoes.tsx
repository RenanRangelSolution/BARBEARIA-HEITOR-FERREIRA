"use client";

/**
 * Formulário padrão do projeto: useAcao(serverAction) + <form onSubmit> + <Botao carregando>.
 * O hook mostra o toast de sucesso/erro e devolve os erros por campo.
 */
import Link from "next/link";
import { Palette } from "lucide-react";
import { Botao } from "@/components/ui/botao";
import { AreaTexto, Campo, Entrada, Selecao } from "@/components/ui/campo";
import { Cartao } from "@/components/ui/cartao";
import { NOMES_DIAS_CURTOS } from "@/lib/agenda";
import { formatarTelefone } from "@/lib/formatar";
import type { Configuracoes } from "@/lib/tipos";
import { useAcao } from "@/lib/use-acao";
import { salvarConfiguracoes } from "./actions";

export function FormConfiguracoes({ config }: { config: Configuracoes }) {
  const { onSubmit, erros: e, pendente } = useAcao(salvarConfiguracoes);

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <Cartao className="space-y-4">
        <h2 className="text-base font-semibold text-texto">Negócio</h2>
        <Campo rotulo="Nome do negócio" nome="nome_negocio" erro={e.nome_negocio}>
          {(p) => <Entrada {...p} defaultValue={config.nome_negocio} required maxLength={80} autoComplete="organization" />}
        </Campo>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
          <Campo rotulo="WhatsApp" nome="whatsapp" erro={e.whatsapp} ajuda="Com DDD. Ex.: (11) 90000-0000">
            {(p) => (
              <Entrada
                {...p}
                type="tel"
                inputMode="tel"
                defaultValue={formatarTelefone(config.whatsapp)}
                placeholder="(11) 90000-0000"
                autoComplete="tel"
              />
            )}
          </Campo>
          <Campo rotulo="Instagram" nome="instagram" erro={e.instagram}>
            {(p) => <Entrada {...p} defaultValue={config.instagram ?? ""} placeholder="@seunegocio" />}
          </Campo>
          <Campo rotulo="Cidade" nome="cidade" erro={e.cidade}>
            {(p) => <Entrada {...p} defaultValue={config.cidade ?? ""} placeholder="São Paulo - SP" />}
          </Campo>
          <Campo rotulo="Endereço" nome="endereco" erro={e.endereco}>
            {(p) => <Entrada {...p} defaultValue={config.endereco ?? ""} placeholder="Rua, número, bairro" />}
          </Campo>
        </div>
      </Cartao>

      <Cartao className="space-y-4">
        <h2 className="text-base font-semibold text-texto">Horário de funcionamento</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Campo rotulo="Abre às" nome="hora_abertura" erro={e.hora_abertura}>
            {(p) => <Entrada {...p} type="time" defaultValue={config.hora_abertura.slice(0, 5)} required />}
          </Campo>
          <Campo rotulo="Fecha às" nome="hora_fechamento" erro={e.hora_fechamento}>
            {(p) => <Entrada {...p} type="time" defaultValue={config.hora_fechamento.slice(0, 5)} required />}
          </Campo>
          <Campo rotulo="Intervalo de" nome="intervalo_inicio" erro={e.intervalo_inicio}>
            {(p) => <Entrada {...p} type="time" defaultValue={config.intervalo_inicio?.slice(0, 5) ?? ""} />}
          </Campo>
          <Campo rotulo="até" nome="intervalo_fim" erro={e.intervalo_fim}>
            {(p) => <Entrada {...p} type="time" defaultValue={config.intervalo_fim?.slice(0, 5) ?? ""} />}
          </Campo>
        </div>
        <p className="text-xs text-texto-2">Sem intervalo de almoço? Deixe os dois campos do intervalo vazios.</p>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-texto">Dias em que abre</legend>
          <div className="flex flex-wrap gap-2">
            {NOMES_DIAS_CURTOS.map((nome, dia) => (
              <label
                key={dia}
                className="flex min-h-11 min-w-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-borda px-3 text-sm font-medium text-texto has-[:checked]:border-marca has-[:checked]:bg-marca-suave has-[:checked]:text-marca-forte"
              >
                <input
                  type="checkbox"
                  name="dias_funcionamento"
                  value={dia}
                  defaultChecked={config.dias_funcionamento.includes(dia)}
                  className="size-4 accent-[var(--marca)]"
                />
                {nome}
              </label>
            ))}
          </div>
          {e.dias_funcionamento && (
            <p role="alert" className="mt-1.5 text-sm text-perigo">
              {e.dias_funcionamento}
            </p>
          )}
        </fieldset>
        <Campo rotulo="A agenda mostra horários de" nome="intervalo_agenda" erro={e.intervalo_agenda}>
          {(p) => (
            <Selecao {...p} defaultValue={String(config.intervalo_agenda)} className="sm:max-w-xs">
              {[10, 15, 20, 30, 60].map((m) => (
                <option key={m} value={m}>
                  {m} em {m} minutos
                </option>
              ))}
            </Selecao>
          )}
        </Campo>
      </Cartao>

      <Cartao className="space-y-4">
        <h2 className="text-base font-semibold text-texto">Mensagens</h2>
        <Campo
          rotulo="Mensagem padrão do WhatsApp"
          nome="mensagem_whatsapp"
          erro={e.mensagem_whatsapp}
          ajuda="Usada no botão WhatsApp da ficha do cliente. Pode usar {nome}."
        >
          {(p) => <AreaTexto {...p} defaultValue={config.mensagem_whatsapp ?? ""} maxLength={500} rows={3} />}
        </Campo>
        <Campo
          rotulo="Presente de aniversário"
          nome="presente_aniversario"
          erro={e.presente_aniversario}
          ajuda="Vai na mensagem de parabéns. Ex.: 10% de desconto em qualquer serviço durante o seu mês"
        >
          {(p) => <Entrada {...p} defaultValue={config.presente_aniversario ?? ""} maxLength={200} />}
        </Campo>
      </Cartao>

      <Link
        href="/personalizacao"
        className="flex min-h-11 items-center gap-3 rounded-2xl border border-dashed border-borda p-4 text-sm text-texto-2 hover:bg-superficie-2"
      >
        <Palette className="size-5 shrink-0 text-marca-forte" aria-hidden />
        <span>
          <strong className="text-texto">Logo, cores, fonte e subtítulo</strong> ficam em{" "}
          <span className="font-medium text-marca-forte underline">Personalização</span>.
        </span>
      </Link>

      <div className="flex justify-end">
        <Botao type="submit" carregando={pendente} className="w-full sm:w-auto">
          {pendente ? "Salvando..." : "Salvar configurações"}
        </Botao>
      </div>
    </form>
  );
}
