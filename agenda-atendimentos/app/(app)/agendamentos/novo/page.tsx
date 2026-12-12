import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CabecalhoPagina } from "@/components/ui/cartao";
import { agoraSP, ocupacoesDe, paraHora, proximoLivre } from "@/lib/agenda";
import { agendamentosDoDia } from "@/lib/dados";
import { dadosFormulario, voltaSegura } from "../dados-form";
import { FormAgendamento } from "../form-agendamento";

export const metadata: Metadata = { title: "Novo agendamento" };

type Busca = { data?: string; hora?: string; prof?: string; cliente?: string; volta?: string };

export default async function NovoAgendamento({ searchParams }: { searchParams: Promise<Busca> }) {
  const sp = await searchParams;
  const { h, profissionais, servicos, clientes, horas } = await dadosFormulario();
  const agora = agoraSP();
  const data = sp.data && /^\d{4}-\d{2}-\d{2}$/.test(sp.data) ? sp.data : agora.data;
  const prof = profissionais.find((p) => p.id === sp.prof)?.id ?? profissionais[0]?.id ?? "";

  // Sem horário escolhido: sugere o próximo livre do profissional.
  let hora = sp.hora && /^\d{2}:\d{2}$/.test(sp.hora) ? sp.hora : "";
  if (!hora && prof) {
    const ocupados = ocupacoesDe(await agendamentosDoDia(data, prof));
    const m = proximoLivre(h, ocupados, prof, h.passo, data === agora.data ? agora.min : h.abre);
    hora = paraHora(m ?? h.abre);
  }
  const volta = voltaSegura(sp.volta, `/agenda?data=${data}`);

  return (
    <>
      <Link href={volta} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-marca-forte hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Voltar
      </Link>
      <CabecalhoPagina titulo="Novo agendamento" descricao="Escolha o cliente, os serviços e o horário." />
      <FormAgendamento
        inicial={{
          cliente_id: clientes.find((c) => c.id === sp.cliente)?.id ?? "",
          profissional_id: prof,
          data,
          hora,
          servicos: [],
          valor: null,
          status: "agendado",
          observacoes: "",
        }}
        profissionais={profissionais}
        servicos={servicos}
        clientes={clientes}
        horas={horas}
        volta={volta}
      />
    </>
  );
}
