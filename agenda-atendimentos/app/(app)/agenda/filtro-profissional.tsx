"use client";

/** Seletor de profissional da visão semanal (muda o ?prof= da URL). */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Selecao } from "@/components/ui/campo";
import type { Profissional } from "@/lib/tipos";

export function FiltroProfissional({ profissionais, atual }: { profissionais: Profissional[]; atual: string }) {
  const router = useRouter();
  const caminho = usePathname();
  const busca = useSearchParams();
  return (
    <div className="w-full sm:w-56">
      <label htmlFor="filtro-prof" className="sr-only">
        Profissional
      </label>
      <Selecao
        id="filtro-prof"
        value={atual}
        onChange={(e) => {
          const p = new URLSearchParams(busca.toString());
          if (e.target.value) p.set("prof", e.target.value);
          else p.delete("prof");
          router.push(`${caminho}?${p.toString()}`);
        }}
      >
        <option value="">Todos os profissionais</option>
        {profissionais.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nome}
          </option>
        ))}
      </Selecao>
    </div>
  );
}
