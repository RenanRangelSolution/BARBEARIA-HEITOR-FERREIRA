import { cn } from "@/lib/utils";

/** Cartão de número-resumo (KPI). `destaque` usa a cor da marca. */
export function Kpi({ rotulo, valor, sub, destaque }: { rotulo: string; valor: string; sub?: string; destaque?: boolean }) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-2xl border p-4 shadow-sm",
        destaque ? "border-transparent bg-marca text-marca-texto" : "border-borda bg-superficie",
      )}
    >
      <span className={cn("block text-xs font-semibold", destaque ? "opacity-85" : "text-texto-2")}>{rotulo}</span>
      <strong className="mt-0.5 block truncate font-titulo text-2xl font-semibold">{valor}</strong>
      {sub && <span className={cn("block text-xs", destaque ? "opacity-85" : "text-texto-2")}>{sub}</span>}
    </div>
  );
}
