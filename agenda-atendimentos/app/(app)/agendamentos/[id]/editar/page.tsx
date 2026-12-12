import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CabecalhoPagina } from "@/components/ui/cartao";
import { partesSP } from "@/lib/agenda";
import { obterAgendamento } from "@/lib/dados";
import { dadosFormulario } from "../../dados-form";
import { FormAgendamento } from "../../form-agendamento";

export const metadata: Metadata = { title: "Editar agendamento" };

export default async function EditarAgendamento({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [ag, { profissionais, servicos, clientes, horas }] = await Promise.all([obterAgendamento(id), dadosFormulario()]);
  if (!ag) notFound();
  const { data, hora } = partesSP(ag.inicio);
  // Profissional desativado continua aparecendo na edição deste agendamento.
  const profs = profissionais.some((p) => p.id === ag.profissional_id) || !ag.profissional
    ? profissionais
    : [...profissionais, { ...ag.profissional }];
  const volta = `/agendamentos/${ag.id}`;

  return (
    <>
      <Link href={volta} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-marca-forte hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Voltar
      </Link>
      <CabecalhoPagina titulo="Editar agendamento" descricao={ag.cliente?.nome ?? undefined} />
      <FormAgendamento
        inicial={{
          id: ag.id,
          cliente_id: ag.cliente_id,
          profissional_id: ag.profissional_id,
          data,
          hora,
          servicos: ag.itens.map((i) => i.servico_id).filter((x): x is string => Boolean(x)),
          valor: ag.valor,
          status: ag.status,
          observacoes: ag.observacoes ?? "",
        }}
        profissionais={profs}
        servicos={servicos}
        clientes={clientes}
        horas={horas}
        volta={volta}
      />
    </>
  );
}
