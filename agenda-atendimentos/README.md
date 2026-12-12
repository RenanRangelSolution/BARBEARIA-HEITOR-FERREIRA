# Agenda de Atendimentos — Next.js + Supabase

Agenda online para salão, barbearia, estética, manicure e clínicas (exemplo: **Studio Bella Forma**). Funciona no celular e no computador, a equipe inteira usa a mesma agenda (atualiza sozinha em todos os aparelhos), **o cliente final marca sozinho pelo link `/agendar`** e os dados ficam na nuvem (Supabase), com hospedagem grátis (Vercel).

**Telas**
- **Hoje** — **pedidos online aguardando** (Confirmar/Recusar com WhatsApp pronto), atendimentos do dia, previsto em R$, confirmados, horários livres, linha do tempo por horário (filtro por profissional), "Próximos: confirmar" (WhatsApp), lembretes de amanhã e aniversariantes do mês.
- **Agenda** — visão **Dia** (uma coluna por profissional; toque num espaço livre para agendar) e **Semana**.
- **Novo/Editar agendamento** — busca de cliente (ou cadastro rápido), vários serviços (duração e valor somados), aviso de conflito com **sugestão do próximo horário livre**.
- **Atendimento** — status (aguardando, agendado, confirmado, concluído, faltou, cancelado), selo **Online**, WhatsApp de confirmação e de lembrete.
- **Agendamento online** — link público com botão copiar, **QR Code em PNG** e "Compartilhar no WhatsApp"; liga/desliga, confirmação manual × automática, antecedência, dias à frente, limite por WhatsApp e quais serviços/profissionais aparecem.
- **`/agendar` (página pública do cliente)** — serviço → profissional (ou "tanto faz") → dia → horário livre → nome + WhatsApp → pronto, com "Avisar pelo WhatsApp" e "Adicionar à agenda do celular".
- **Clientes** — busca, aniversariantes do mês, ficha com histórico, total gasto, faltas, próximo horário e WhatsApp (parabéns no mês do aniversário).
- **Serviços** — nome, duração e preço (e quantas vezes cada um foi feito).
- **Profissionais** — nome, cor na agenda, ordem, ativo/inativo.
- **Relatório do mês** — realizado x previsto, taxa de faltas, ticket médio, serviços mais feitos, realizado por profissional.
- **Configurações** — dados do negócio, **horário de funcionamento, intervalo, dias em que abre**, intervalo da agenda, presente de aniversário e mensagens.
- **Personalização** — logo, cores (8 paletas prontas ou as suas), fonte, nome exibido, subtítulo, tema padrão e cantos, com prévia ao vivo. Sem mexer em código.

**Tabelas:** `configuracoes`, `profissionais`, `servicos`, `clientes`, `agendamentos`, `agendamento_servicos` (+ views `clientes_resumo` e `servicos_resumo`). Funções públicas seguras do agendamento online: `agenda_publica_opcoes`, `agenda_publica_horarios` e `agendar_online`.

**Regras que ficam no banco (valem mesmo com 2 celulares salvando ao mesmo tempo):**
- Um profissional **nunca** tem dois atendimentos no mesmo horário: constraint de exclusão `agendamentos_sem_conflito` (extensão `btree_gist`, faixa `tstzrange` por profissional, ignorando cancelados e faltas — pedidos online "aguardando" também ocupam o horário). O app mostra uma mensagem amigável e sugere o próximo horário livre.
- Salvar um agendamento + serviços + cliente novo é tudo-ou-nada (função `salvar_agendamento`).
- O histórico guarda uma cópia do nome/preço do serviço: mudar o preço ou excluir um serviço não altera atendimentos antigos.

**Rotas públicas:** `/agendar` (agendamento pelo cliente), login, recuperação de senha e o ícone da aba (`/icone`). Tudo o mais exige login. Visitantes **não** leem nenhuma tabela: a página `/agendar` só chama as funções seguras acima.

---

## Mapa de telas (URLs)

Troque `seu-app.vercel.app` pelo endereço do seu projeto na Vercel.

| Endereço | O que é | Acesso |
|---|---|---|
| `seu-app.vercel.app` | Hoje: atendimentos do dia, pedidos online aguardando, lembretes e aniversariantes | 🔒 Login |
| `seu-app.vercel.app/agendar` | Agendamento online: o cliente marca o horário sozinho (divulgue este link) | 🌐 Pública |
| `seu-app.vercel.app/agenda` | Agenda por dia (colunas por profissional) e por semana | 🔒 Login |
| `seu-app.vercel.app/agendamentos/novo` | Novo agendamento | 🔒 Login |
| `seu-app.vercel.app/agendamentos/[id]` | Detalhe do agendamento: status, WhatsApp de confirmação e lembrete | 🔒 Login |
| `seu-app.vercel.app/agendamentos/[id]/editar` | Editar agendamento | 🔒 Login |
| `seu-app.vercel.app/clientes` | Clientes: busca e aniversariantes do mês | 🔒 Login |
| `seu-app.vercel.app/clientes/[id]` | Ficha do cliente: histórico, total gasto e faltas | 🔒 Login |
| `seu-app.vercel.app/servicos` | Serviços: nome, duração, preço e se aparece no agendamento online | 🔒 Login |
| `seu-app.vercel.app/profissionais` | Profissionais: cor na agenda, ativo e se aparece no agendamento online | 🔒 Login |
| `seu-app.vercel.app/relatorio` | Relatório do mês: faturamento, faltas e serviços mais feitos | 🔒 Login |
| `seu-app.vercel.app/agendamento-online` | Link e QR Code do /agendar + regras (confirmação, antecedência, limites) | 🔒 Login |
| `seu-app.vercel.app/login` | Entrar no app (e-mail e senha criados no Supabase) | 🌐 Pública |
| `seu-app.vercel.app/redefinir-senha` | Criar senha nova (aberto pelo link do e-mail "Esqueci minha senha") | 🌐 Pública |
| `seu-app.vercel.app/configuracoes` | Dados do negócio: nome, WhatsApp, endereço e regras do app | 🔒 Login |
| `seu-app.vercel.app/personalizacao` | Logo, cores, fonte, nome exibido e tema — sem código | 🔒 Login |
| `seu-app.vercel.app/configurar-ambiente` | Aparece sozinha quando faltam as variáveis do Supabase na Vercel | 🌐 Pública |

`[id]` e `[código]` são preenchidos pelo próprio app — os links completos saem prontos nos botões "Copiar link" e de WhatsApp. **Pública** = abre sem login (pode mandar para o cliente final); **Login** = só a equipe, depois de entrar.


## Passo a passo (do zero ao ar)

Você vai precisar de contas gratuitas em: [supabase.com](https://supabase.com), [github.com](https://github.com) e [vercel.com](https://vercel.com).

### 1. Criar o projeto no Supabase
1. Entre no Supabase ▸ **New project**.
2. Dê um nome (ex.: `studio-da-ana`), crie uma senha forte para o banco (guarde-a) e escolha a região **South America (São Paulo)**.
3. Aguarde uns 2 minutos até o projeto ficar pronto.

> Dica: crie **um projeto Supabase por cliente**. Assim os dados de cada negócio ficam separados.

### 2. Criar as tabelas (schema.sql)
1. No menu lateral, abra **SQL Editor** ▸ **New query**.
2. Abra o arquivo [`supabase/schema.sql`](supabase/schema.sql) deste projeto, copie **tudo** e cole no editor.
3. Clique em **Run**. Deve aparecer "Success. No rows returned".

Pode rodar de novo sem medo: o script não apaga dados.

### 3. (Opcional) Dados de exemplo (seed.sql)
Para demonstrar o app com dados fictícios: nova query ▸ cole [`supabase/seed.sql`](supabase/seed.sql) ▸ **Run**.
Ele cria o **Studio Bella Forma**: 3 profissionais, 9 serviços, 22 clientes e cerca de 450 agendamentos (últimas 5 semanas e próximas 2), incluindo 3 feitos pelo agendamento online (1 aguardando confirmação). Rodar de novo recria os agendamentos de exemplo com datas a partir de hoje.
Para o cliente real, pule este passo (ou edite tudo depois na tela Configurações).

### 4. Criar o usuário de acesso
1. **Authentication ▸ Users ▸ Add user ▸ Create new user**.
2. Informe e-mail e senha e marque **Auto Confirm User**.
3. Repita para cada pessoa da equipe. Todos os usuários logados veem e editam os mesmos dados.

### 5. Desligar o cadastro público
**Authentication ▸ Sign In / Providers** (ou *Settings*) ▸ desmarque **Allow new users to sign up** ▸ **Save**.
Assim ninguém de fora consegue criar conta — só você, pelo painel.

### 6. Subir o código no GitHub
1. No GitHub, **New repository** (pode ser privado).
2. Envie os arquivos desta pasta (pelo GitHub Desktop, VS Code ou arrastando os arquivos em *uploading an existing file*).
   Não envie a pasta `node_modules` nem o arquivo `.env.local` (o `.gitignore` já cuida disso).

### 7. Importar na Vercel
Vercel ▸ **Add New ▸ Project** ▸ escolha o repositório ▸ ainda **não** clique em Deploy.

### 8. Colar as 2 variáveis de ambiente
Na mesma tela, abra **Environment Variables** e adicione:

| Nome | Onde achar no Supabase |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings ▸ API (ou botão **Connect**) ▸ *Project URL* |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Mesma tela ▸ chave **anon public** (ou **publishable**, `sb_publishable_...`) |

Se o seu projeto só mostrar a chave *publishable*, você pode usar o nome `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` no lugar da anon.
**Nunca** use a chave `service_role` / `secret`.

### 9. Deploy
Clique em **Deploy**. Em 1–2 minutos o app está no ar em `https://seu-projeto.vercel.app`.
Se aparecer a tela "Configure as variáveis de ambiente", confira os nomes/valores e faça **Redeploy**.

**Divulgue o agendamento online:** entre no app ▸ menu **Agendamento online** ▸ copie o link (`https://seu-projeto.vercel.app/agendar`) ou baixe o QR Code. Veja a seção [Agendamento online pelo cliente](#agendamento-online-pelo-cliente).

**Último ajuste (para o "Esqueci minha senha" funcionar):** no Supabase, **Authentication ▸ URL Configuration**:
- **Site URL:** o endereço da Vercel (ex.: `https://seu-projeto.vercel.app`)
- **Redirect URLs:** adicione `https://seu-projeto.vercel.app/**` (e `http://localhost:3000/**` para testes locais).

### 10. Rodar no seu computador (opcional)
Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.
```bash
npm install
cp .env.example .env.local   # no Windows: copy .env.example .env.local
# edite .env.local com a URL e a chave do Supabase
npm run dev
```
Abra http://localhost:3000.

---

## Agendamento online pelo cliente
O cliente marca sozinho, 24 horas por dia, pelo link **`https://seu-projeto.vercel.app/agendar`** (no celular ou no computador, com a logo, as cores e a fonte do negócio).

**Para o cliente:** escolhe o serviço (vê duração e preço) → o profissional ou **"Tanto faz"** → o dia (calendário; dias fechados aparecem riscados) → um horário livre → informa nome e WhatsApp (e uma observação, se quiser) → pronto. Na tela final ele pode **avisar pelo WhatsApp** (abre a conversa com o negócio com a mensagem pronta) e **adicionar à agenda do celular** (arquivo `.ics`).

**Para a equipe:**
- O pedido aparece na hora na tela **Hoje**, no cartão **"Pedidos online aguardando"**, com o aviso "Novo agendamento online" (tempo real) e o selo **Online** na Agenda.
- **Confirmar** muda para "Confirmado" e abre o WhatsApp do cliente com a confirmação pronta.
- **Recusar** cancela (o horário fica livre) e oferece uma mensagem sugerindo outro horário, com o link `/agendar`.
- O horário de um pedido "aguardando" **já fica reservado**: ninguém consegue marcar por cima.

**Como divulgar:** menu **Agendamento online** ▸ **Copiar** o link (bio do Instagram, Google Meu Negócio, status do WhatsApp) ou **Baixar QR Code (PNG)** para imprimir no balcão, no espelho ou no cartão de visita. **Compartilhar no WhatsApp** manda um convite pronto para seus contatos.

**Confirmação manual × automática** (mesma tela):
- **Eu confirmo cada pedido** (padrão, recomendado): entra como "Aguardando" e você confirma pelo WhatsApp. Evita trotes e ajuda a encaixar a agenda.
- **Confirmar automaticamente**: já entra "Confirmado". Bom para quem tem a agenda organizada e muitos pedidos.

**Regras e limites** (todas conferidas NO BANCO, não dá para burlar pelo navegador):
- Só aparecem horários dentro do funcionamento, fora do intervalo e em dias abertos (tela **Configurações**), sem conflito com nenhum atendimento.
- **Antecedência mínima** (padrão 2 horas) e **até quantos dias à frente** (padrão 30).
- **Limite de pedidos por WhatsApp por dia** (padrão 3), para evitar brincadeiras.
- Escolha **quais serviços e profissionais aparecem** (ex.: esconder "Coloração", que precisa de avaliação).
- **Aviso opcional** no topo da página (ex.: "Chegue 10 minutos antes").
- Duas pessoas no mesmo horário ao mesmo tempo: uma consegue e a outra vê "Esse horário acabou de ser ocupado" e escolhe outro.
- Desligou? Quem abrir o link vê um aviso amigável com o botão do seu WhatsApp.
- O cliente é cadastrado (ou reencontrado) pelo número do WhatsApp. O visitante **nunca** vê nomes de outros clientes nem acessa as tabelas.

## Recuperação de senha
Na tela de login, **Esqueci minha senha** envia um e-mail com um link. O link abre `/redefinir-senha`, onde a pessoa cria a nova senha.

- O e-mail padrão do Supabase tem limite de poucos envios por hora. Para uso real, configure um SMTP próprio em **Authentication ▸ Emails ▸ SMTP Settings**.
- O link deve ser aberto **no mesmo navegador** em que foi pedido. Para que funcione em qualquer navegador, edite o template **Authentication ▸ Emails ▸ Reset Password** e troque o link por:
  `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=recovery&next=/redefinir-senha`

## Como funciona

- **Fuso horário:** tudo é mostrado no horário de Brasília (`America/Sao_Paulo`, em `lib/formatar.ts` e `lib/agenda.ts`).
- **Horário de funcionamento:** muda em **Configurações**. Agendamentos fora do horário, no intervalo ou em dia fechado são barrados com mensagem clara.
- **Tempo real:** o `schema.sql` liga o Supabase Realtime na tabela `agendamentos`. Quando alguém marca um horário no celular, a tela Hoje/Agenda de quem está no computador atualiza sozinha. (Para desligar: Supabase ▸ Database ▸ Publications ▸ `supabase_realtime` ▸ remova `agendamentos`.)
- **WhatsApp:** os botões abrem o WhatsApp com a mensagem pronta (`wa.me`), sem API paga. Os textos ficam em `lib/agenda.ts` (`msgConfirmar`, `msgLembrete`, `msgParabens`).
- **Profissional que saiu da equipe:** em vez de excluir, edite e desmarque **Ativo** (o histórico continua).

## Personalizar sem código (logo, cores e fonte)
A marca do cliente se troca **dentro do próprio app**, sem mexer em código: menu ▸ **Personalização**.

1. **Logo:** clique em **Enviar logo** (PNG, JPG, SVG ou WebP até 1 MB; quadrada e com fundo transparente fica melhor). Ela aparece no menu, no topo do celular, na tela de login e no ícone da aba do navegador. Sem logo, o app mostra as iniciais do nome (ex.: "SF").
2. **Cores:** escolha uma das 8 paletas prontas com 1 clique ou monte a sua (cor principal + cor de destaque, pelo seletor ou digitando o código `#RRGGBB`). A primeira, **Berinjela** (berinjela + rosé), é o padrão deste app. O app calcula sozinho a cor do texto (branco ou preto) e avisa se a combinação ficar difícil de ler. A cor de destaque aparece nos aniversariantes e nos detalhes.
3. **Fonte:** **Padrão do app** (Fraunces nos títulos + DM Sans), Moderna, Elegante, Amigável, Clássica, Técnica ou Divertida.
4. **Nome exibido e subtítulo** (ex.: "Studio Bella Forma" / "Beleza & Estética"), **tema padrão** (claro, escuro ou seguir o sistema — cada pessoa ainda pode trocar no botão de sol/lua) e **arredondamento** dos cantos.
5. Confira na **Prévia ao vivo** (app e login, claro e escuro) e clique em **Salvar**. Mudou de ideia? **Restaurar padrão** volta para a identidade original do app (berinjela + rosé, Fraunces + DM Sans) e apaga a logo.

> A logo fica no Supabase ▸ **Storage** ▸ pasta `marca` (criada pelo `schema.sql`). Se aparecer "A pasta de arquivos marca não existe", rode o `schema.sql` de novo.
> Os dados de contato, horários e mensagens continuam em **Configurações**. O antigo campo "Slogan" das Configurações virou o **Subtítulo** da Personalização (o `schema.sql` copia o texto sozinho).

## Personalizar com IA
Abra a pasta no [Claude Code](https://claude.com/claude-code) (ou cole os arquivos no Claude) e peça, por exemplo:

- "Adicione uma paleta pronta 'Verde-sálvia' e uma combinação de fonte com Playfair Display na tela Personalização (`lib/marca.ts`, `app/fontes.ts` e `app/globals.css`)."
- "Mostre a logo do negócio (componente `LogoNegocio` + `obterMarca()`) no topo do Relatório do mês, para imprimir."
- "Adicione um campo 'comissão (%)' em profissionais e mostre no Relatório quanto cada um tem a receber no mês."
- "Na página `/agendar`, mostre uma foto de cada serviço (coluna `foto_url` em `servicos`, devolvida por `agenda_publica_opcoes()`)."
- "Adicione 'forma de pagamento' (Pix, dinheiro, cartão) ao concluir um atendimento e some por forma no Relatório."
- "Crie folgas/férias por profissional: tabela `bloqueios` com período, que aparece como 'Indisponível' na Agenda e impede agendamentos (também no banco)."

O arquivo [`COMO-ESTENDER.md`](COMO-ESTENDER.md) explica a estrutura do projeto e os padrões que a IA deve seguir.

## Tecnologias
Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Supabase (Postgres + Auth) · lucide-react · zod
