/**
 * AGENDAMENTO ONLINE — link público /agendar (copiar, QR Code, WhatsApp) e as regras:
 * ligar/desligar, confirmação manual × automática, antecedência, dias à frente,
 * limite por telefone e o que aparece para o cliente.
 */
import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/ui/cartao";
import { obterConfiguracoes } from "@/lib/configuracoes";
import { obterProfissionais, obterServicos } from "@/lib/dados";
import { obterMarca } from "@/lib/marca-servidor";
import { urlDoSite } from "@/lib/url-site";
import { CartaoLink } from "./cartao-link";
import { FormAgendamentoOnline } from "./form-agendamento-online";

export const metadata: Metadata = { title: "Agendamento online" };

export default async function PaginaAgendamentoOnline() {
  const [config, servicos, profissionais, marca, site] = await Promise.all([
    obterConfiguracoes(),
    obterServicos(),
    obterProfissionais(),
    obterMarca(),
    urlDoSite(),
  ]);
  return (
    <>
      <CabecalhoPagina
        titulo="Agendamento online"
        descricao="Seus clientes marcam horário sozinhos, 24 horas por dia, por um link. Você recebe o pedido aqui no app."
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-start">
        <CartaoLink url={`${site}/agendar`} nome={marca.nome} cor={marca.corPrimaria} ligado={config.agendamento_online} />
        <FormAgendamentoOnline
          key={config.updated_at}
          config={config}
          servicos={servicos.map((s) => ({ id: s.id, nome: s.nome, detalhe: `${s.duracao_min} min`, marcado: s.visivel_online }))}
          profissionais={profissionais.map((p) => ({ id: p.id, nome: p.nome, cor: p.cor, marcado: p.visivel_online }))}
        />
      </div>
    </>
  );
}
