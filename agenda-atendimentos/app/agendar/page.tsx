/**
 * /agendar — PÁGINA PÚBLICA de agendamento online (sem login, liberada em lib/rotas.ts).
 *
 * Fica FORA de app/(app)/ para não mostrar o menu da equipe. A marca (logo, cores,
 * fonte) vem de marca_publica() e as opções (serviços, profissionais, regras) de
 * agenda_publica_opcoes() — funções seguras: as tabelas continuam fechadas para visitantes.
 */
import type { Metadata } from "next";
import { CalendarX2, MapPin, MessageCircle } from "lucide-react";
import { LogoNegocio } from "@/components/logo-negocio";
import { TemaToggle } from "@/components/ui/tema-toggle";
import { obterMarca } from "@/lib/marca-servidor";
import { createClient } from "@/lib/supabase/server";
import { linkWhatsApp } from "@/lib/whatsapp";
import { FluxoAgendar } from "./fluxo-agendar";

export const metadata: Metadata = {
  title: "Agendar horário",
  description: "Escolha o serviço, o profissional e o melhor horário. Leva menos de 1 minuto.",
};

export default async function PaginaAgendar() {
  const supabase = await createClient();
  const [marca, { data: opcoes, error }] = await Promise.all([obterMarca(), supabase.rpc("agenda_publica_opcoes")]);
  if (error) console.error("[agendar/opcoes]", error.message);

  const whats = opcoes?.whatsapp ?? null;
  const disponivel = Boolean(opcoes?.ativo && opcoes.servicos.length && opcoes.profissionais.length);

  return (
    <div className="min-h-dvh bg-fundo">
      <header className="border-b border-borda bg-superficie">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-3">
          <LogoNegocio nome={marca.nome} logoUrl={marca.logoUrl} tamanho="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-titulo text-lg leading-tight font-semibold text-texto">{marca.nome}</p>
            <p className="truncate text-xs text-texto-2">{marca.subtitulo ?? "Agendamento online"}</p>
          </div>
          <TemaToggle />
        </div>
      </header>

      <main id="conteudo" className="mx-auto max-w-xl px-4 pt-5 pb-16">
        {opcoes && disponivel ? (
          <FluxoAgendar opcoes={opcoes} />
        ) : (
          <section className="mt-6 rounded-2xl border border-borda bg-superficie p-6 text-center shadow-sm">
            <span className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-marca-suave text-marca-forte">
              <CalendarX2 className="size-7" aria-hidden />
            </span>
            <h1 className="font-titulo text-2xl font-semibold text-texto">Agendamento online indisponível</h1>
            <p className="mx-auto mt-2 max-w-sm text-sm text-texto-2">
              No momento não estamos recebendo agendamentos pela internet. Chame a gente no WhatsApp que marcamos seu horário
              rapidinho!
            </p>
            {whats && (
              <a
                href={linkWhatsApp(whats, "Olá! Gostaria de agendar um horário.")}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-whats px-5 font-semibold text-white hover:opacity-90 dark:text-black"
              >
                <MessageCircle className="size-5" aria-hidden /> Agendar pelo WhatsApp
              </a>
            )}
          </section>
        )}

        {opcoes?.endereco && (
          <p className="mt-8 flex items-start justify-center gap-1.5 text-center text-xs text-texto-2">
            <MapPin className="mt-px size-3.5 shrink-0" aria-hidden /> {opcoes.endereco}
          </p>
        )}
      </main>
    </div>
  );
}
