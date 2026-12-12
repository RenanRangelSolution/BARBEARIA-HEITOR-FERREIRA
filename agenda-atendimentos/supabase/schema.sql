-- =====================================================================
-- AGENDA DE ATENDIMENTOS — SCHEMA DO BANCO
-- Cole TUDO no Supabase ▸ SQL Editor ▸ New query ▸ Run
--
-- Pode rodar quantas vezes quiser (é idempotente): não apaga dados.
-- Segurança: RLS ligado em todas as tabelas. Regra "a equipe compartilha tudo":
-- qualquer usuário LOGADO lê e grava; visitantes anônimos não acessam nenhuma tabela
-- (a página pública /agendar usa só as funções seguras da seção AGENDAMENTO ONLINE).
--
-- Regras importantes que ficam NO BANCO (valem mesmo com 2 celulares ao mesmo tempo):
--   * um profissional NUNCA tem 2 atendimentos no mesmo horário
--     (constraint de exclusão "agendamentos_sem_conflito" — ignora cancelados e faltas)
--   * salvar um agendamento + seus serviços + cliente novo é tudo-ou-nada
--     (função salvar_agendamento)
-- =====================================================================

-- Extensões ------------------------------------------------------------
create extension if not exists pgcrypto;   -- gen_random_uuid()
create extension if not exists btree_gist; -- permite "profissional_id WITH =" na constraint de exclusão

-- Função que atualiza a coluna updated_at em todo UPDATE ----------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =====================================================================
-- CONFIGURACOES — linha única com os dados do negócio
-- (a coluna "unica" só aceita TRUE e é UNIQUE, então nunca haverá 2 linhas)
-- =====================================================================
create table if not exists public.configuracoes (
  id                uuid primary key default gen_random_uuid(),
  unica             boolean not null default true unique check (unica),
  nome_negocio      text not null default 'Meu Negócio' check (char_length(nome_negocio) between 1 and 80),
  whatsapp          text check (whatsapp is null or whatsapp ~ '^[0-9]{10,13}$'),
  cidade            text,
  endereco          text,
  instagram         text,
  cor_primaria      text not null default '#5B2A4E' check (cor_primaria ~ '^#[0-9A-Fa-f]{6}$'),
  mensagem_whatsapp text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- Campos específicos da agenda (horário de funcionamento etc.)
alter table public.configuracoes add column if not exists slogan text;
alter table public.configuracoes add column if not exists hora_abertura time not null default '09:00';
alter table public.configuracoes add column if not exists hora_fechamento time not null default '19:00';
alter table public.configuracoes add column if not exists intervalo_inicio time default '12:00'; -- vazio = sem intervalo
alter table public.configuracoes add column if not exists intervalo_fim time default '13:00';
-- dias que abre: 0=domingo, 1=segunda ... 6=sábado
alter table public.configuracoes add column if not exists dias_funcionamento smallint[] not null default '{1,2,3,4,5,6}';
-- de quantos em quantos minutos a agenda mostra horários
alter table public.configuracoes add column if not exists intervalo_agenda smallint not null default 30;
alter table public.configuracoes add column if not exists presente_aniversario text
  default '10% de desconto em qualquer serviço durante o seu mês';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'configuracoes_horario_check') then
    alter table public.configuracoes add constraint configuracoes_horario_check
      check (hora_fechamento > hora_abertura);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'configuracoes_intervalo_check') then
    alter table public.configuracoes add constraint configuracoes_intervalo_check
      check ((intervalo_inicio is null and intervalo_fim is null)
          or (intervalo_inicio is not null and intervalo_fim is not null and intervalo_fim > intervalo_inicio));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'configuracoes_passo_check') then
    alter table public.configuracoes add constraint configuracoes_passo_check
      check (intervalo_agenda in (10, 15, 20, 30, 60));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'configuracoes_dias_check') then
    alter table public.configuracoes add constraint configuracoes_dias_check
      check (dias_funcionamento <@ array[0,1,2,3,4,5,6]::smallint[]);
  end if;
end $$;

drop trigger if exists trg_configuracoes_updated_at on public.configuracoes;
create trigger trg_configuracoes_updated_at
  before update on public.configuracoes
  for each row execute function public.set_updated_at();

-- =====================================================================
-- PERSONALIZAÇÃO DA MARCA (tela /personalizacao)
-- Logo, cores, fonte, nome exibido, subtítulo, tema padrão e arredondamento.
-- Padrão deste app: berinjela #5B2A4E + rosé #D48C9C, fonte "app" (Fraunces + DM Sans).
-- Colunas novas em "configuracoes" (add column if not exists = seguro rodar de novo).
-- =====================================================================
alter table public.configuracoes add column if not exists nome_exibicao text;
alter table public.configuracoes add column if not exists subtitulo     text;
alter table public.configuracoes add column if not exists logo_url      text;
alter table public.configuracoes add column if not exists cor_destaque  text not null default '#D48C9C';
alter table public.configuracoes add column if not exists fonte         text not null default 'app';
alter table public.configuracoes add column if not exists raio          text not null default 'medio';
alter table public.configuracoes add column if not exists tema_padrao   text not null default 'sistema';

-- Regras (drop + add = pode rodar de novo)
alter table public.configuracoes drop constraint if exists configuracoes_nome_exibicao_ck;
alter table public.configuracoes add constraint configuracoes_nome_exibicao_ck
  check (nome_exibicao is null or char_length(nome_exibicao) between 1 and 60);
alter table public.configuracoes drop constraint if exists configuracoes_subtitulo_ck;
alter table public.configuracoes add constraint configuracoes_subtitulo_ck
  check (subtitulo is null or char_length(subtitulo) between 1 and 60);
alter table public.configuracoes drop constraint if exists configuracoes_logo_url_ck;
alter table public.configuracoes add constraint configuracoes_logo_url_ck
  check (logo_url is null or (char_length(logo_url) <= 500 and logo_url ~ '^https?://'));
alter table public.configuracoes drop constraint if exists configuracoes_cor_destaque_ck;
alter table public.configuracoes add constraint configuracoes_cor_destaque_ck
  check (cor_destaque ~ '^#[0-9A-Fa-f]{6}$');
alter table public.configuracoes drop constraint if exists configuracoes_fonte_ck;
alter table public.configuracoes add constraint configuracoes_fonte_ck
  check (fonte in ('app', 'moderna', 'elegante', 'amigavel', 'classica', 'tecnica', 'divertida'));
alter table public.configuracoes drop constraint if exists configuracoes_raio_ck;
alter table public.configuracoes add constraint configuracoes_raio_ck
  check (raio in ('reto', 'medio', 'redondo'));
alter table public.configuracoes drop constraint if exists configuracoes_tema_padrao_ck;
alter table public.configuracoes add constraint configuracoes_tema_padrao_ck
  check (tema_padrao in ('claro', 'escuro', 'sistema'));

-- O antigo campo "slogan" (Configurações) virou o SUBTÍTULO da Personalização:
-- copia uma única vez (depois o slogan fica vazio, então rodar de novo não muda nada).
update public.configuracoes
   set subtitulo = left(trim(slogan), 60), slogan = null
 where slogan is not null and trim(slogan) <> '' and subtitulo is null;

-- Leitura PÚBLICA só dos campos de marca (login, redefinir senha e páginas públicas).
-- "security definer" = roda com permissão do dono da função, então o visitante
-- anônimo vê a marca SEM ter acesso à tabela configuracoes (WhatsApp, endereço...).
drop function if exists public.marca_publica();
create function public.marca_publica()
returns table (
  nome_exibido text,
  subtitulo    text,
  logo_url     text,
  cor_primaria text,
  cor_destaque text,
  fonte        text,
  raio         text,
  tema_padrao  text
)
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(nullif(trim(c.nome_exibicao), ''), c.nome_negocio),
         c.subtitulo, c.logo_url, c.cor_primaria, c.cor_destaque, c.fonte, c.raio, c.tema_padrao
  from public.configuracoes c
  where c.unica
  limit 1;
$$;
revoke all on function public.marca_publica() from public;
grant execute on function public.marca_publica() to anon, authenticated;

-- Pasta de arquivos (Storage) "marca" para a logo: pública para LEITURA
-- (a logo aparece no login e no ícone da aba); só usuários logados enviam/trocam/removem.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marca', 'marca', true, 1048576, array['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'])
on conflict (id) do update set
  public             = excluded.public,
  file_size_limit    = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "marca_leitura_publica" on storage.objects;
create policy "marca_leitura_publica" on storage.objects
  for select to anon, authenticated using (bucket_id = 'marca');

drop policy if exists "marca_envio_autenticado" on storage.objects;
create policy "marca_envio_autenticado" on storage.objects
  for insert to authenticated with check (bucket_id = 'marca');

drop policy if exists "marca_atualizacao_autenticado" on storage.objects;
create policy "marca_atualizacao_autenticado" on storage.objects
  for update to authenticated using (bucket_id = 'marca') with check (bucket_id = 'marca');

drop policy if exists "marca_remocao_autenticado" on storage.objects;
create policy "marca_remocao_autenticado" on storage.objects
  for delete to authenticated using (bucket_id = 'marca');

-- =====================================================================
-- PROFISSIONAIS — quem atende (cada um tem sua coluna na agenda)
-- =====================================================================
create table if not exists public.profissionais (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null check (char_length(nome) between 1 and 60),
  cor        text not null default '#B4577A' check (cor ~ '^#[0-9A-Fa-f]{6}$'),
  ativo      boolean not null default true, -- inativo some da agenda, mas o histórico fica
  ordem      smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists profissionais_ordem_idx on public.profissionais (ordem, nome);

drop trigger if exists trg_profissionais_updated_at on public.profissionais;
create trigger trg_profissionais_updated_at before update on public.profissionais
  for each row execute function public.set_updated_at();

-- =====================================================================
-- SERVICOS — o que o negócio oferece (duração define o tamanho na agenda)
-- =====================================================================
create table if not exists public.servicos (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null check (char_length(nome) between 2 and 80),
  duracao_min smallint not null check (duracao_min between 5 and 600),
  preco       numeric(12,2) not null default 0 check (preco >= 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists servicos_nome_idx on public.servicos (nome);

drop trigger if exists trg_servicos_updated_at on public.servicos;
create trigger trg_servicos_updated_at before update on public.servicos
  for each row execute function public.set_updated_at();

-- =====================================================================
-- CLIENTES
-- =====================================================================
create table if not exists public.clientes (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null check (char_length(nome) between 2 and 120),
  telefone    text check (telefone is null or telefone ~ '^[0-9]{10,13}$'), -- só dígitos, com DDD
  aniversario date,
  observacoes text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists clientes_nome_idx on public.clientes (nome);

drop trigger if exists trg_clientes_updated_at on public.clientes;
create trigger trg_clientes_updated_at before update on public.clientes
  for each row execute function public.set_updated_at();

-- =====================================================================
-- AGENDAMENTOS — um horário de um cliente com um profissional
-- =====================================================================
create table if not exists public.agendamentos (
  id              uuid primary key default gen_random_uuid(),
  cliente_id      uuid not null references public.clientes(id) on delete cascade,
  profissional_id uuid not null references public.profissionais(id) on delete restrict,
  inicio          timestamptz not null,
  fim             timestamptz not null,
  valor           numeric(12,2) not null default 0 check (valor >= 0),
  status          text not null default 'agendado'
                  check (status in ('agendado', 'confirmado', 'concluido', 'faltou', 'cancelado')),
  observacoes     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint agendamentos_fim_depois_inicio check (fim > inicio)
);
create index if not exists agendamentos_inicio_idx on public.agendamentos (inicio);
create index if not exists agendamentos_cliente_idx on public.agendamentos (cliente_id, inicio desc);
create index if not exists agendamentos_profissional_idx on public.agendamentos (profissional_id, inicio);

-- REGRA DE OURO: o mesmo profissional não pode ter dois atendimentos que se
-- sobrepõem. Cancelados e faltas não ocupam o horário.
-- '[)' = o fim é aberto: 10:00–11:00 e 11:00–12:00 NÃO conflitam.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'agendamentos_sem_conflito') then
    alter table public.agendamentos add constraint agendamentos_sem_conflito
      exclude using gist (
        profissional_id with =,
        tstzrange(inicio, fim, '[)') with &&
      ) where (status not in ('cancelado', 'faltou'));
  end if;
end $$;

-- AGENDAMENTO ONLINE: de onde veio o agendamento e o status "aguardando"
-- (pedido feito pelo cliente na página pública /agendar, esperando a equipe confirmar).
-- "aguardando" OCUPA o horário: a constraint agendamentos_sem_conflito acima só
-- libera cancelados e faltas, então dois pedidos nunca pegam o mesmo horário.
alter table public.agendamentos add column if not exists origem text not null default 'equipe';
alter table public.agendamentos drop constraint if exists agendamentos_origem_check;
alter table public.agendamentos add constraint agendamentos_origem_check check (origem in ('equipe', 'online'));
alter table public.agendamentos drop constraint if exists agendamentos_status_check;
alter table public.agendamentos add constraint agendamentos_status_check
  check (status in ('aguardando', 'agendado', 'confirmado', 'concluido', 'faltou', 'cancelado'));
create index if not exists agendamentos_aguardando_idx on public.agendamentos (inicio) where status = 'aguardando';

drop trigger if exists trg_agendamentos_updated_at on public.agendamentos;
create trigger trg_agendamentos_updated_at before update on public.agendamentos
  for each row execute function public.set_updated_at();

-- =====================================================================
-- AGENDAMENTO_SERVICOS — serviços de cada agendamento (pode ser mais de um).
-- Guarda uma CÓPIA do nome/preço/duração: se o serviço mudar de preço ou for
-- excluído, o histórico continua certo.
-- =====================================================================
create table if not exists public.agendamento_servicos (
  id             uuid primary key default gen_random_uuid(),
  agendamento_id uuid not null references public.agendamentos(id) on delete cascade,
  servico_id     uuid references public.servicos(id) on delete set null,
  nome           text not null,
  duracao_min    smallint not null check (duracao_min > 0),
  preco          numeric(12,2) not null default 0 check (preco >= 0),
  ordem          smallint not null default 1,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists agendamento_servicos_ag_idx on public.agendamento_servicos (agendamento_id, ordem);
create index if not exists agendamento_servicos_servico_idx on public.agendamento_servicos (servico_id);

drop trigger if exists trg_agendamento_servicos_updated_at on public.agendamento_servicos;
create trigger trg_agendamento_servicos_updated_at before update on public.agendamento_servicos
  for each row execute function public.set_updated_at();

-- =====================================================================
-- RLS — "a equipe compartilha tudo" (só usuários logados)
-- =====================================================================
do $$
declare
  t text;
begin
  foreach t in array array['configuracoes', 'profissionais', 'servicos', 'clientes', 'agendamentos', 'agendamento_servicos']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_select_autenticado', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_select_autenticado', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert_autenticado', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (true)', t || '_insert_autenticado', t);
    execute format('drop policy if exists %I on public.%I', t || '_update_autenticado', t);
    execute format('create policy %I on public.%I for update to authenticated using (true) with check (true)', t || '_update_autenticado', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete_autenticado', t);
    execute format('create policy %I on public.%I for delete to authenticated using (true)', t || '_delete_autenticado', t);
  end loop;
end $$;

-- =====================================================================
-- VIEW clientes_resumo — cada cliente com atendimentos, total gasto, faltas,
-- último e próximo horário. security_invoker: respeita o RLS de quem consulta.
-- =====================================================================
create or replace view public.clientes_resumo
with (security_invoker = true) as
select
  c.id,
  c.nome,
  c.telefone,
  c.aniversario,
  c.observacoes,
  c.created_at,
  c.updated_at,
  count(a.id) filter (where a.status = 'concluido')::int                          as atendimentos,
  coalesce(sum(a.valor) filter (where a.status = 'concluido'), 0)::numeric(12,2)   as total_gasto,
  count(a.id) filter (where a.status = 'faltou')::int                             as faltas,
  max(a.inicio) filter (where a.status = 'concluido')                             as ultimo_atendimento,
  min(a.inicio) filter (where a.status in ('aguardando', 'agendado', 'confirmado') and a.fim >= now()) as proximo_atendimento
from public.clientes c
left join public.agendamentos a on a.cliente_id = c.id
group by c.id;

-- VIEW servicos_resumo — cada serviço com quantas vezes foi feito (concluído).
create or replace view public.servicos_resumo
with (security_invoker = true) as
select
  s.id,
  s.nome,
  s.duracao_min,
  s.preco,
  s.created_at,
  s.updated_at,
  (select count(*)
     from public.agendamento_servicos x
     join public.agendamentos a on a.id = x.agendamento_id
    where x.servico_id = s.id and a.status = 'concluido')::int as vezes_feito
from public.servicos s;

-- =====================================================================
-- FUNÇÃO salvar_agendamento — cria ou edita um agendamento de uma vez só:
--   * cadastra o cliente novo (se veio nome em vez de id)
--   * calcula o fim somando a duração dos serviços
--   * grava a cópia dos serviços
-- Tudo numa transação: se o horário conflitar, NADA é gravado
-- (a constraint agendamentos_sem_conflito dispara o erro 23P01).
-- security invoker = roda com as permissões (RLS) de quem chamou.
-- =====================================================================
create or replace function public.salvar_agendamento(
  p_id                    uuid,
  p_cliente_id            uuid,
  p_novo_cliente_nome     text,
  p_novo_cliente_telefone text,
  p_profissional_id       uuid,
  p_inicio                timestamptz,
  p_servicos              uuid[],
  p_valor                 numeric,
  p_status                text,
  p_observacoes           text
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id       uuid;
  v_cliente  uuid := p_cliente_id;
  v_duracao  int;
  v_qtd      int;
begin
  if coalesce(array_length(p_servicos, 1), 0) = 0 then
    raise exception 'Escolha pelo menos um serviço.';
  end if;

  select count(*), coalesce(sum(s.duracao_min), 0)
    into v_qtd, v_duracao
    from unnest(p_servicos) as x(servico_id)
    join public.servicos s on s.id = x.servico_id;
  if v_qtd <> array_length(p_servicos, 1) then
    raise exception 'Serviço não encontrado (pode ter sido excluído).';
  end if;

  if v_cliente is null then
    if coalesce(trim(p_novo_cliente_nome), '') = '' then
      raise exception 'Informe o cliente.';
    end if;
    insert into public.clientes (nome, telefone)
    values (trim(p_novo_cliente_nome), nullif(regexp_replace(coalesce(p_novo_cliente_telefone, ''), '\D', '', 'g'), ''))
    returning id into v_cliente;
  end if;

  if p_id is null then
    insert into public.agendamentos (cliente_id, profissional_id, inicio, fim, valor, status, observacoes)
    values (v_cliente, p_profissional_id, p_inicio, p_inicio + make_interval(mins => v_duracao),
            round(coalesce(p_valor, 0), 2), coalesce(p_status, 'agendado'), nullif(trim(coalesce(p_observacoes, '')), ''))
    returning id into v_id;
  else
    update public.agendamentos
       set cliente_id      = v_cliente,
           profissional_id = p_profissional_id,
           inicio          = p_inicio,
           fim             = p_inicio + make_interval(mins => v_duracao),
           valor           = round(coalesce(p_valor, 0), 2),
           status          = coalesce(p_status, status),
           observacoes     = nullif(trim(coalesce(p_observacoes, '')), '')
     where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'Agendamento não encontrado.';
    end if;
    delete from public.agendamento_servicos where agendamento_id = v_id;
  end if;

  insert into public.agendamento_servicos (agendamento_id, servico_id, nome, duracao_min, preco, ordem)
  select v_id, s.id, s.nome, s.duracao_min, s.preco, x.ordem
    from unnest(p_servicos) with ordinality as x(servico_id, ordem)
    join public.servicos s on s.id = x.servico_id;

  return v_id;
end;
$$;

revoke all on function public.salvar_agendamento(uuid, uuid, text, text, uuid, timestamptz, uuid[], numeric, text, text) from public;
revoke all on function public.salvar_agendamento(uuid, uuid, text, text, uuid, timestamptz, uuid[], numeric, text, text) from anon;
grant execute on function public.salvar_agendamento(uuid, uuid, text, text, uuid, timestamptz, uuid[], numeric, text, text) to authenticated;

-- =====================================================================
-- AGENDAMENTO ONLINE PELO CLIENTE (página pública /agendar)
--
-- O cliente escolhe serviço → profissional (ou "tanto faz") → dia → horário
-- e informa nome + WhatsApp. SEGURANÇA: as tabelas continuam FECHADAS para
-- visitantes anônimos. A página pública só chama 3 funções "security definer"
-- (rodam com a permissão do dono do banco, mas só fazem o que está escrito nelas):
--   * agenda_publica_opcoes()   → serviços/profissionais visíveis e regras (sem dados de clientes)
--   * agenda_publica_horarios() → horários livres de um dia (só "09:30", nunca nomes)
--   * agendar_online()          → revalida TUDO e grava o pedido
-- =====================================================================
alter table public.configuracoes add column if not exists agendamento_online boolean not null default true;
-- 'manual' = entra como "aguardando" e a equipe confirma; 'automatica' = já entra confirmado
alter table public.configuracoes add column if not exists online_confirmacao text not null default 'manual';
-- antecedência mínima em MINUTOS (120 = o cliente só marca com 2 horas de antecedência)
alter table public.configuracoes add column if not exists online_antecedencia_min integer not null default 120;
-- até quantos dias à frente o cliente pode marcar
alter table public.configuracoes add column if not exists online_dias_frente smallint not null default 30;
-- quantos pedidos online o mesmo WhatsApp pode fazer por dia (evita brincadeiras)
alter table public.configuracoes add column if not exists online_limite_por_telefone_dia smallint not null default 3;
-- aviso opcional no topo da página pública (ex.: "Chegue 10 minutos antes")
alter table public.configuracoes add column if not exists online_aviso text;

alter table public.configuracoes drop constraint if exists configuracoes_online_confirmacao_ck;
alter table public.configuracoes add constraint configuracoes_online_confirmacao_ck
  check (online_confirmacao in ('manual', 'automatica'));
alter table public.configuracoes drop constraint if exists configuracoes_online_antecedencia_ck;
alter table public.configuracoes add constraint configuracoes_online_antecedencia_ck
  check (online_antecedencia_min between 0 and 10080);
alter table public.configuracoes drop constraint if exists configuracoes_online_dias_frente_ck;
alter table public.configuracoes add constraint configuracoes_online_dias_frente_ck
  check (online_dias_frente between 1 and 180);
alter table public.configuracoes drop constraint if exists configuracoes_online_limite_ck;
alter table public.configuracoes add constraint configuracoes_online_limite_ck
  check (online_limite_por_telefone_dia between 1 and 20);
alter table public.configuracoes drop constraint if exists configuracoes_online_aviso_ck;
alter table public.configuracoes add constraint configuracoes_online_aviso_ck
  check (online_aviso is null or char_length(online_aviso) <= 300);

-- O que aparece na página pública (desmarque para esconder um serviço ou profissional)
alter table public.servicos      add column if not exists visivel_online boolean not null default true;
alter table public.profissionais add column if not exists visivel_online boolean not null default true;

-- ---------------------------------------------------------------------
-- agenda_online_vagas — função INTERNA (visitante NÃO pode chamar):
-- cada horário livre do dia + o profissional livre nele, respeitando
-- funcionamento, intervalo, dias fechados, antecedência, dias à frente e conflitos.
-- ---------------------------------------------------------------------
create or replace function public.agenda_online_vagas(p_servico_id uuid, p_profissional_id uuid, p_dia date)
returns table (inicio timestamptz, fim timestamptz, profissional_id uuid)
language sql
stable
set search_path = public
as $$
  with c as (
    select * from public.configuracoes where unica limit 1
  ),
  s as (
    select duracao_min from public.servicos where id = p_servico_id and visivel_online
  ),
  p as (
    select pr.id, pr.ordem, pr.nome
      from public.profissionais pr
     where pr.ativo and pr.visivel_online
       and (p_profissional_id is null or pr.id = p_profissional_id)
  ),
  slots as (
    select m, s.duracao_min as dur
      from c, s,
           generate_series(extract(epoch from c.hora_abertura)::int / 60,
                           extract(epoch from c.hora_fechamento)::int / 60 - s.duracao_min,
                           c.intervalo_agenda::int) as m
     where c.agendamento_online
       and p_dia between (now() at time zone 'America/Sao_Paulo')::date
                     and (now() at time zone 'America/Sao_Paulo')::date + c.online_dias_frente
       and extract(dow from p_dia)::smallint = any (c.dias_funcionamento)
       and not (c.intervalo_inicio is not null and c.intervalo_fim is not null
                and m < extract(epoch from c.intervalo_fim)::int / 60
                and m + s.duracao_min > extract(epoch from c.intervalo_inicio)::int / 60)
  ),
  horarios as (
    select ((p_dia + make_interval(mins => sl.m))::timestamp at time zone 'America/Sao_Paulo') as ini,
           ((p_dia + make_interval(mins => sl.m + sl.dur))::timestamp at time zone 'America/Sao_Paulo') as fi
      from slots sl
  )
  select h.ini, h.fi, p.id
    from horarios h
   cross join p
   cross join c
   where h.ini >= now() + make_interval(mins => c.online_antecedencia_min)
     and not exists (
       select 1 from public.agendamentos a
        where a.profissional_id = p.id
          and a.status not in ('cancelado', 'faltou')
          and tstzrange(a.inicio, a.fim, '[)') && tstzrange(h.ini, h.fi, '[)'))
   order by h.ini, p.ordem, p.nome;
$$;
revoke all on function public.agenda_online_vagas(uuid, uuid, date) from public;
revoke all on function public.agenda_online_vagas(uuid, uuid, date) from anon, authenticated;

-- ---------------------------------------------------------------------
-- agenda_publica_opcoes — o que a página pública precisa para montar os passos.
-- Nada de clientes, valores recebidos ou agenda de ninguém.
-- ---------------------------------------------------------------------
create or replace function public.agenda_publica_opcoes()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'ativo',              c.agendamento_online,
    'nome',               coalesce(nullif(trim(c.nome_exibicao), ''), c.nome_negocio),
    'whatsapp',           c.whatsapp,
    'endereco',           c.endereco,
    'aviso',              c.online_aviso,
    'confirmacao',        c.online_confirmacao,
    'dias_frente',        c.online_dias_frente,
    'hoje',               to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD'),
    'dias_funcionamento', to_jsonb(c.dias_funcionamento),
    'servicos', case when c.agendamento_online then coalesce((
        select jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome, 'duracao_min', s.duracao_min, 'preco', s.preco)
                         order by s.nome)
          from public.servicos s where s.visivel_online), '[]'::jsonb)
      else '[]'::jsonb end,
    'profissionais', case when c.agendamento_online then coalesce((
        select jsonb_agg(jsonb_build_object('id', pr.id, 'nome', pr.nome, 'cor', pr.cor) order by pr.ordem, pr.nome)
          from public.profissionais pr where pr.ativo and pr.visivel_online), '[]'::jsonb)
      else '[]'::jsonb end
  )
  from public.configuracoes c
  where c.unica
  limit 1;
$$;
revoke all on function public.agenda_publica_opcoes() from public;
grant execute on function public.agenda_publica_opcoes() to anon, authenticated;

-- ---------------------------------------------------------------------
-- agenda_publica_horarios — horários livres ("09:00", "09:30"...) de um dia.
-- p_profissional_id vazio (null) = "tanto faz": basta UM profissional livre.
-- ---------------------------------------------------------------------
create or replace function public.agenda_publica_horarios(p_servico_id uuid, p_profissional_id uuid, p_dia date)
returns table (hora text)
language sql
stable
security definer
set search_path = public
as $$
  select distinct to_char(v.inicio at time zone 'America/Sao_Paulo', 'HH24:MI')
    from public.agenda_online_vagas(p_servico_id, p_profissional_id, p_dia) v
   order by 1;
$$;
revoke all on function public.agenda_publica_horarios(uuid, uuid, date) from public;
grant execute on function public.agenda_publica_horarios(uuid, uuid, date) to anon, authenticated;

-- ---------------------------------------------------------------------
-- agendar_online — grava o pedido do cliente. Revalida TUDO no servidor:
-- agendamento ligado, nome, WhatsApp, serviço visível, horário livre (com
-- antecedência e dias à frente) e limite por telefone/dia. Busca o cliente pelo
-- telefone (ou cadastra), escolhe o profissional menos ocupado quando "tanto faz"
-- e grava com origem 'online' e status 'aguardando' ('confirmado' no modo automático).
-- Duas pessoas no MESMO horário ao mesmo tempo: a constraint agendamentos_sem_conflito
-- barra a segunda, que recebe "esse horário acabou de ser ocupado".
-- ---------------------------------------------------------------------
create or replace function public.agendar_online(
  p_servico_id      uuid,
  p_profissional_id uuid,
  p_inicio          timestamptz,
  p_nome            text,
  p_telefone        text,
  p_observacoes     text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c           public.configuracoes%rowtype;
  v_serv      public.servicos%rowtype;
  v_nome      text := regexp_replace(trim(coalesce(p_nome, '')), '\s+', ' ', 'g');
  v_tel       text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  v_obs       text := nullif(trim(coalesce(p_observacoes, '')), '');
  v_hoje      date := (now() at time zone 'America/Sao_Paulo')::date;
  v_dia       date;
  v_qtd       int;
  v_cliente   uuid;
  v_status    text;
  v_prof      record;
  v_nome_prof text;
  v_id        uuid;
  v_fim       timestamptz;
begin
  select * into c from public.configuracoes where unica limit 1;
  if not found or not c.agendamento_online then
    raise exception 'O agendamento online está desligado no momento. Fale com a gente pelo WhatsApp.';
  end if;

  if char_length(v_nome) < 2 or char_length(v_nome) > 120 then
    raise exception 'Informe seu nome (de 2 a 120 letras).';
  end if;
  if v_tel ~ '^55[0-9]{10,11}$' then
    v_tel := substr(v_tel, 3); -- guarda como DDD + número, igual ao cadastro da equipe
  end if;
  if v_tel !~ '^[0-9]{10,11}$' then
    raise exception 'WhatsApp inválido. Use DDD + número, ex.: (11) 90000-0000.';
  end if;
  if char_length(coalesce(v_obs, '')) > 500 then
    raise exception 'A observação pode ter no máximo 500 caracteres.';
  end if;

  select * into v_serv from public.servicos where id = p_servico_id and visivel_online;
  if not found then
    raise exception 'Serviço não encontrado. Recarregue a página e escolha de novo.';
  end if;
  if p_inicio is null then
    raise exception 'Escolha um horário.';
  end if;
  v_dia := (p_inicio at time zone 'America/Sao_Paulo')::date;

  -- Fila por telefone: dois pedidos do mesmo número ao mesmo tempo não furam o limite.
  perform pg_advisory_xact_lock(hashtext('agendar_online:' || v_tel));

  select count(*) into v_qtd
    from public.agendamentos a
    join public.clientes cl on cl.id = a.cliente_id
   where a.origem = 'online'
     and cl.telefone in (v_tel, '55' || v_tel)
     and (a.created_at at time zone 'America/Sao_Paulo')::date = v_hoje;
  if v_qtd >= c.online_limite_por_telefone_dia then
    raise exception 'Este WhatsApp já fez % pedido(s) hoje, que é o limite por dia. Para marcar mais, fale com a gente pelo WhatsApp.', v_qtd;
  end if;

  if not exists (
    select 1 from public.agenda_online_vagas(p_servico_id, p_profissional_id, v_dia) v where v.inicio = p_inicio
  ) then
    raise exception 'Esse horário acabou de ser ocupado (ou não está mais disponível). Escolha outro, por favor.';
  end if;

  -- Cliente: o mesmo WhatsApp = a mesma ficha (não altera o nome de quem já existe).
  select cl.id into v_cliente
    from public.clientes cl
   where cl.telefone in (v_tel, '55' || v_tel)
   order by cl.created_at
   limit 1;
  if v_cliente is null then
    insert into public.clientes (nome, telefone) values (v_nome, v_tel) returning id into v_cliente;
  end if;

  v_status := case when c.online_confirmacao = 'automatica' then 'confirmado' else 'aguardando' end;

  -- "Tanto faz": tenta primeiro quem tem MENOS atendimentos no dia.
  for v_prof in
    select v.profissional_id, pr.nome
      from public.agenda_online_vagas(p_servico_id, p_profissional_id, v_dia) v
      join public.profissionais pr on pr.id = v.profissional_id
     where v.inicio = p_inicio
     order by (select count(*) from public.agendamentos a2
                where a2.profissional_id = v.profissional_id
                  and a2.status not in ('cancelado', 'faltou')
                  and (a2.inicio at time zone 'America/Sao_Paulo')::date = v_dia),
              pr.ordem, pr.nome
  loop
    begin
      insert into public.agendamentos (cliente_id, profissional_id, inicio, fim, valor, status, observacoes, origem)
      values (v_cliente, v_prof.profissional_id, p_inicio, p_inicio + make_interval(mins => v_serv.duracao_min),
              v_serv.preco, v_status, v_obs, 'online')
      returning id, fim into v_id, v_fim;
      v_nome_prof := v_prof.nome;
      exit;
    exception when exclusion_violation then
      v_id := null; -- outra pessoa pegou este profissional no mesmo instante: tenta o próximo
    end;
  end loop;

  if v_id is null then
    raise exception 'Esse horário acabou de ser ocupado. Escolha outro, por favor.';
  end if;

  insert into public.agendamento_servicos (agendamento_id, servico_id, nome, duracao_min, preco, ordem)
  values (v_id, v_serv.id, v_serv.nome, v_serv.duracao_min, v_serv.preco, 1);

  return jsonb_build_object(
    'status',       v_status,
    'nome',         v_nome,
    'servico',      v_serv.nome,
    'duracao_min',  v_serv.duracao_min,
    'preco',        v_serv.preco,
    'profissional', v_nome_prof,
    'inicio',       p_inicio,
    'fim',          v_fim
  );
end;
$$;
revoke all on function public.agendar_online(uuid, uuid, timestamptz, text, text, text) from public;
grant execute on function public.agendar_online(uuid, uuid, timestamptz, text, text, text) to anon, authenticated;

-- =====================================================================
-- REALTIME (opcional): a agenda atualiza sozinha em todos os aparelhos
-- quando alguém marca/desmarca. Só tem efeito no Supabase (que tem a
-- publicação "supabase_realtime"); em outros Postgres é ignorado.
-- =====================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'agendamentos'
     ) then
    alter publication supabase_realtime add table public.agendamentos;
  end if;
end $$;

-- Garante que a linha de configuração exista (não altera se já existir).
insert into public.configuracoes (unica) values (true)
on conflict (unica) do nothing;

-- =====================================================================
-- PERMISSÕES DA API (GRANT)
-- Projetos novos do Supabase NÃO liberam as tabelas do schema "public" para a API automaticamente.
-- Sem estes GRANTs a API bloqueia a leitura antes mesmo de checar o RLS ("não foi possível ler ...").
-- O RLS continua valendo: o GRANT só abre a porta, quem decide o que cada um vê são as políticas.
-- =====================================================================
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Páginas públicas (papel anon): só o que as políticas "to anon" já permitem.
do $grant_anon$
declare r record;
begin
  for r in select distinct schemaname, tablename, cmd from pg_policies
           where schemaname = 'public' and 'anon' = any(roles) loop
    execute format('grant %s on %I.%I to anon',
                   case r.cmd when 'ALL' then 'select, insert, update, delete' else r.cmd end, r.schemaname, r.tablename);
  end loop;
end
$grant_anon$;

-- Tabelas e funções criadas no futuro (ex.: ao acrescentar um cadastro) já nascem liberadas.
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- Recarrega o cache da API para enxergar as permissões na hora.
notify pgrst, 'reload schema';
