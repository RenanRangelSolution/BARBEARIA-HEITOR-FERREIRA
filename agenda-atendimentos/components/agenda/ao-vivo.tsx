"use client";

/**
 * Atualiza a tela sozinha quando alguém cria/edita/cancela um agendamento em
 * OUTRO aparelho (Supabase Realtime). Também atualiza a cada minuto para mover
 * a linha do "agora". Se o Realtime não estiver ligado, simplesmente não faz nada.
 * Quando chega um agendamento feito pelo cliente na página /agendar, mostra o
 * aviso "Novo agendamento online".
 */
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { dataCurta, partesSP } from "@/lib/agenda";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/toast";

type LinhaNova = { origem?: string; inicio?: string; status?: string };

export function AoVivo() {
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    let espera: ReturnType<typeof setTimeout> | undefined;
    const atualizar = () => {
      clearTimeout(espera);
      espera = setTimeout(() => router.refresh(), 400);
    };
    const supabase = createClient();
    let canal: ReturnType<typeof supabase.channel> | null = null;
    let ativo = true;
    // O Realtime respeita o RLS: entra no canal com o token do usuário logado.
    supabase.auth.getSession().then(({ data }) => {
      if (!ativo) return;
      if (data.session) supabase.realtime.setAuth(data.session.access_token);
      canal = supabase
        .channel("agenda-ao-vivo")
        .on("postgres_changes", { event: "*", schema: "public", table: "agendamentos" }, (evento) => {
          const nova = evento.new as LinhaNova;
          if (evento.eventType === "INSERT" && nova?.origem === "online" && nova.inicio) {
            const { data: dia, hora } = partesSP(nova.inicio);
            toast.info(
              `Novo agendamento online: ${dataCurta(dia)} às ${hora}${nova.status === "aguardando" ? " (aguardando confirmação)" : ""}.`,
            );
          }
          atualizar();
        })
        .subscribe();
    });
    const relogio = setInterval(() => {
      if (!document.querySelector("dialog[open]")) router.refresh();
    }, 60_000);
    return () => {
      ativo = false;
      clearTimeout(espera);
      clearInterval(relogio);
      if (canal) supabase.removeChannel(canal);
    };
  }, [router, toast]);

  return null;
}
