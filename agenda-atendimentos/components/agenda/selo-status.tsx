import { Globe } from "lucide-react";
import { Selo } from "@/components/ui/cartao";
import { COR_STATUS, STATUS } from "@/lib/agenda";
import type { StatusAgendamento } from "@/lib/tipos";

export function SeloStatus({ status, className }: { status: StatusAgendamento; className?: string }) {
  return (
    <Selo cor={COR_STATUS[status]} className={className}>
      {STATUS[status]}
    </Selo>
  );
}

/** Classes de fundo/borda de um bloco de agendamento conforme o status. */
export const FUNDO_STATUS: Record<StatusAgendamento, string> = {
  aguardando: "bg-destaque-suave border-dashed",
  agendado: "bg-info-suave",
  confirmado: "bg-ok-suave",
  concluido: "bg-superficie",
  faltou: "bg-alerta-suave opacity-75",
  cancelado: "bg-perigo-suave opacity-70",
};

/** Selo "Online": o cliente marcou sozinho pela página pública /agendar. */
export function SeloOnline({ className, curto }: { className?: string; curto?: boolean }) {
  return (
    <Selo cor="marca" className={className} title="Marcado pelo cliente na página de agendamento online">
      <Globe className="mr-1 size-3" aria-hidden />
      {curto ? "On" : "Online"}
    </Selo>
  );
}
