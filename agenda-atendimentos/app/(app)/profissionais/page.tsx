/** PROFISSIONAIS — quem atende (cada um vira uma coluna na agenda). */
import type { Metadata } from "next";
import { obterProfissionais } from "@/lib/dados";
import { ListaProfissionais } from "./lista-profissionais";

export const metadata: Metadata = { title: "Profissionais" };

export default async function PaginaProfissionais() {
  const profissionais = await obterProfissionais(true);
  return <ListaProfissionais profissionais={profissionais} />;
}
