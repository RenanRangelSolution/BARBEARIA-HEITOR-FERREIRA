/** Link de WhatsApp com cara de botão (verde). Funciona em Server Components. */
import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { linkWhatsApp } from "@/lib/whatsapp";

export function BotaoWhats({
  telefone,
  mensagem,
  children,
  icone: Icone = MessageCircle,
  pequeno,
  somenteIcone,
  rotulo,
  className,
}: {
  telefone: string | null | undefined;
  mensagem: string;
  children?: React.ReactNode;
  icone?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  pequeno?: boolean;
  somenteIcone?: boolean;
  /** aria-label (obrigatório quando somenteIcone) */
  rotulo?: string;
  className?: string;
}) {
  return (
    <a
      href={linkWhatsApp(telefone, mensagem)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={rotulo}
      title={rotulo}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap text-white transition-opacity hover:opacity-90 dark:text-black",
        "bg-whats",
        somenteIcone ? "size-11 shrink-0" : pequeno ? "min-h-11 px-3 text-sm" : "min-h-11 px-4 text-sm",
        className,
      )}
    >
      <Icone className="size-5" aria-hidden />
      {!somenteIcone && children}
    </a>
  );
}
