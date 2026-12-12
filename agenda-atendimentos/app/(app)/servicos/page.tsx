/** SERVIÇOS — nome, duração e preço (usados para montar a agenda). */
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { GradeServicos } from "./grade-servicos";

export const metadata: Metadata = { title: "Serviços" };

export default async function PaginaServicos() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("servicos_resumo").select("*").order("nome");
  if (error) console.error("[servicos]", error.message);
  return <GradeServicos servicos={(data ?? []).map((s) => ({ ...s, preco: Number(s.preco) }))} />;
}
