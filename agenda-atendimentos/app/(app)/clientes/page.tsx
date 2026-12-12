/** CLIENTES — lista com busca, filtro de aniversariantes, total gasto e atendimentos. */
import type { Metadata } from "next";
import { agoraSP } from "@/lib/agenda";
import { createClient } from "@/lib/supabase/server";
import { ListaClientes } from "./lista-clientes";

export const metadata: Metadata = { title: "Clientes" };

export default async function PaginaClientes() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("clientes_resumo").select("*").order("nome");
  if (error) console.error("[clientes]", error.message);
  const clientes = (data ?? []).map((c) => ({ ...c, total_gasto: Number(c.total_gasto) }));
  return <ListaClientes clientes={clientes} mesAtual={Number(agoraSP().data.slice(5, 7))} />;
}
