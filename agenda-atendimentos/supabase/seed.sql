-- =====================================================================
-- DADOS DE EXEMPLO (OPCIONAL) — Studio Bella Forma
-- Rode DEPOIS do schema.sql. Serve para demonstrar o app.
--
-- Pode rodar de novo: profissionais, serviços e clientes de exemplo são
-- atualizados (ids fixos) e os AGENDAMENTOS DE EXEMPLO são apagados e
-- recriados com datas a partir de hoje (últimas 5 semanas + próximas 2).
-- Agendamentos de clientes reais (cadastrados por você) não são tocados.
--
-- Para o cliente real, simplesmente NÃO rode este arquivo.
-- =====================================================================

-- Configurações do negócio ----------------------------------------------
insert into public.configuracoes
  (unica, nome_negocio, whatsapp, cidade, endereco, instagram, cor_primaria, mensagem_whatsapp,
   hora_abertura, hora_fechamento, intervalo_inicio, intervalo_fim, dias_funcionamento, intervalo_agenda, presente_aniversario,
   nome_exibicao, subtitulo, cor_destaque, fonte, raio, tema_padrao,
   agendamento_online, online_confirmacao, online_antecedencia_min, online_dias_frente, online_limite_por_telefone_dia, online_aviso)
values
  (true, 'Studio Bella Forma', '5511900000000', 'São Paulo - SP',
   'Rua das Magnólias, 120 – Centro', 'studiobellaforma', '#5B2A4E',
   'Olá, {nome}! Aqui é do Studio Bella Forma.',
   '09:00', '19:00', '12:00', '13:00', '{1,2,3,4,5,6}', 30,
   '10% de desconto em qualquer serviço durante o seu mês',
   -- marca (tela Personalização). Sem logo: o app mostra as iniciais "SF" (a logo é enviada pela tela).
   null, 'Beleza & Estética', '#D48C9C', 'app', 'medio', 'sistema',
   -- agendamento online (página /agendar): ligado, a equipe confirma cada pedido
   true, 'manual', 120, 30, 3, 'Chegue 10 minutos antes. Tolerância de 15 minutos de atraso.')
on conflict (unica) do update set
  nome_negocio         = excluded.nome_negocio,
  whatsapp             = excluded.whatsapp,
  cidade               = excluded.cidade,
  endereco             = excluded.endereco,
  instagram            = excluded.instagram,
  cor_primaria         = excluded.cor_primaria,
  mensagem_whatsapp    = excluded.mensagem_whatsapp,
  hora_abertura        = excluded.hora_abertura,
  hora_fechamento      = excluded.hora_fechamento,
  intervalo_inicio     = excluded.intervalo_inicio,
  intervalo_fim        = excluded.intervalo_fim,
  dias_funcionamento   = excluded.dias_funcionamento,
  intervalo_agenda     = excluded.intervalo_agenda,
  presente_aniversario = excluded.presente_aniversario,
  nome_exibicao        = excluded.nome_exibicao,
  subtitulo            = excluded.subtitulo,
  cor_destaque         = excluded.cor_destaque,
  fonte                = excluded.fonte,
  raio                 = excluded.raio,
  tema_padrao          = excluded.tema_padrao,
  agendamento_online   = excluded.agendamento_online,
  online_confirmacao   = excluded.online_confirmacao,
  online_antecedencia_min        = excluded.online_antecedencia_min,
  online_dias_frente             = excluded.online_dias_frente,
  online_limite_por_telefone_dia = excluded.online_limite_por_telefone_dia,
  online_aviso         = excluded.online_aviso;

-- Profissionais ----------------------------------------------------------
insert into public.profissionais (id, nome, cor, ativo, ordem) values
  ('10000000-0000-4000-8000-000000000001', 'Ana Paula', '#B4577A', true, 1),
  ('10000000-0000-4000-8000-000000000002', 'Carla',     '#7B5BB0', true, 2),
  ('10000000-0000-4000-8000-000000000003', 'Rafael',    '#2F8190', true, 3)
on conflict (id) do update set nome = excluded.nome, cor = excluded.cor, ativo = excluded.ativo, ordem = excluded.ordem;
update public.profissionais set visivel_online = true where id::text like '10000000-0000-4000-8000-%';

-- Serviços ---------------------------------------------------------------
insert into public.servicos (id, nome, duracao_min, preco) values
  ('20000000-0000-4000-8000-000000000001', 'Corte feminino',        60,  90.00),
  ('20000000-0000-4000-8000-000000000002', 'Escova modelada',       45,  65.00),
  ('20000000-0000-4000-8000-000000000003', 'Coloração',             120, 220.00),
  ('20000000-0000-4000-8000-000000000004', 'Manicure',              45,  40.00),
  ('20000000-0000-4000-8000-000000000005', 'Pedicure',              45,  45.00),
  ('20000000-0000-4000-8000-000000000006', 'Design de sobrancelha', 30,  50.00),
  ('20000000-0000-4000-8000-000000000007', 'Limpeza de pele',       90,  160.00),
  ('20000000-0000-4000-8000-000000000008', 'Corte masculino',       30,  50.00),
  ('20000000-0000-4000-8000-000000000009', 'Barba completa',        30,  40.00)
on conflict (id) do update set nome = excluded.nome, duracao_min = excluded.duracao_min, preco = excluded.preco;
-- Coloração (2 h, precisa de avaliação) fica fora da página pública /agendar; o resto aparece.
update public.servicos set visivel_online = (id <> '20000000-0000-4000-8000-000000000003')
 where id::text like '20000000-0000-4000-8000-%';

-- Clientes (os 4 primeiros fazem aniversário neste mês) --------------------
with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
lista(n, nome, obs) as (values
  (1, 'Mariana Alves',   'Prefere horários pela manhã.'),
  (2, 'Juliana Rocha',   null),
  (3, 'Fernanda Lima',   'Alergia a amônia: usar coloração sem amônia.'),
  (4, 'Patrícia Gomes',  null),
  (5, 'Camila Duarte',   'Cabelo cacheado, finalizar com difusor.'),
  (6, 'Beatriz Nunes',   null),
  (7, 'Larissa Melo',    null),
  (8, 'Renata Castro',   'Gosta de café sem açúcar.'),
  (9, 'Aline Ferreira',  null),
  (10, 'Gabriela Pires', 'Indicada pela Mariana.'),
  (11, 'Sônia Ribeiro',  null),
  (12, 'Thaís Moreira',  null),
  (13, 'Vanessa Prado',  null),
  (14, 'Débora Queiroz', null),
  (15, 'Lucas Martins',  null),
  (16, 'Diego Barros',   'Sempre pede degradê baixo.'),
  (17, 'Rodrigo Teixeira', null),
  (18, 'André Campos',   null),
  (19, 'Felipe Nogueira', null),
  (20, 'Marcos Vieira',  null),
  (21, 'Isabela Freitas', 'Chegou pelo agendamento online.'),
  (22, 'Bruno Almeida',  'Chegou pelo agendamento online.')
)
insert into public.clientes (id, nome, telefone, aniversario, observacoes)
select
  ('30000000-0000-4000-8000-' || lpad(l.n::text, 12, '0'))::uuid,
  l.nome,
  '119000000' || lpad((l.n + 10)::text, 2, '0'),
  case
    when l.n > 20 then null
    when l.n <= 4 then make_date(1980 + l.n * 3, extract(month from h.d)::int,
                                 least(28, greatest(1, extract(day from h.d)::int + (array[0, 5, -7, 12])[l.n])))
    else make_date(1970 + (l.n * 7) % 34, 1 + (l.n * 5) % 12, 1 + (l.n * 11) % 28)
  end,
  l.obs
from lista l cross join hoje h
on conflict (id) do update set
  nome = excluded.nome, telefone = excluded.telefone, aniversario = excluded.aniversario, observacoes = excluded.observacoes;

-- Agendamentos de exemplo (recriados a cada execução) ---------------------
delete from public.agendamentos
 where cliente_id::text like '30000000-0000-4000-8000-%';

do $$
declare
  fuso        constant text := 'America/Sao_Paulo';
  hoje        date := (now() at time zone fuso)::date;
  agora_min   int  := extract(hour from (now() at time zone fuso))::int * 60 + extract(minute from (now() at time zone fuso))::int;
  abre        int := 9 * 60;
  fecha       int := 19 * 60;
  int_ini     int := 12 * 60;
  int_fim     int := 13 * 60;
  passo       int := 30;
  profs       uuid[] := array['10000000-0000-4000-8000-000000000001',
                              '10000000-0000-4000-8000-000000000002',
                              '10000000-0000-4000-8000-000000000003']::uuid[];
  -- especialidade de cada profissional (números dos serviços)
  esp1        int[] := array[1, 2, 3, 2, 1];
  esp2        int[] := array[4, 5, 6, 7, 4];
  esp3        int[] := array[8, 9, 8, 6];
  esp         int[];
  dia         date;
  off         int;
  pi          int;
  m           int;
  s1          int;
  s2          int;
  servs       uuid[];
  dur         int;
  total       numeric(12,2);
  st          text;
  r           float8;
  pular       float8;
  cli         int;
  ag_id       uuid;
begin
  perform setseed(0.2026);
  for off in -34..12 loop
    dia := hoje + off;
    continue when extract(dow from dia)::int = 0; -- domingo fechado
    for pi in 1..3 loop
      esp := case pi when 1 then esp1 when 2 then esp2 else esp3 end;
      pular := case when off < 0 then 0.72 when off = 0 then 0.52 when off <= 3 then 0.62 else 0.8 end;
      m := abre;
      while m < fecha loop
        if random() < pular then
          m := m + passo;
          continue;
        end if;
        s1 := esp[1 + floor(random() * array_length(esp, 1))::int];
        s2 := null;
        if random() < 0.18 then
          s2 := esp[1 + floor(random() * array_length(esp, 1))::int];
          if s2 = s1 then s2 := null; end if;
        end if;
        servs := array[('20000000-0000-4000-8000-' || lpad(s1::text, 12, '0'))::uuid];
        if s2 is not null then
          servs := servs || ('20000000-0000-4000-8000-' || lpad(s2::text, 12, '0'))::uuid;
        end if;
        select sum(duracao_min), sum(preco) into dur, total from public.servicos where id = any(servs);
        if m < int_fim and m + dur > int_ini then m := int_fim; continue; end if; -- invade o almoço
        exit when m + dur > fecha;

        r := random();
        if off < 0 then
          st := case when r < 0.08 then 'faltou' when r < 0.15 then 'cancelado' else 'concluido' end;
        elsif off = 0 then
          st := case when m + dur <= agora_min then (case when r < 0.1 then 'faltou' else 'concluido' end)
                     else (case when r < 0.6 then 'confirmado' else 'agendado' end) end;
        else
          st := case when off <= 2 and r < 0.45 then 'confirmado' else 'agendado' end;
        end if;

        -- mulheres (1..14) com Ana Paula e Carla; homens (15..20) com Rafael
        cli := case when pi = 3 then 15 + floor(random() * 6)::int else 1 + floor(random() * 14)::int end;

        insert into public.agendamentos (cliente_id, profissional_id, inicio, fim, valor, status, created_at)
        values (
          ('30000000-0000-4000-8000-' || lpad(cli::text, 12, '0'))::uuid,
          profs[pi],
          ((dia + make_interval(mins => m))::timestamp at time zone fuso),
          ((dia + make_interval(mins => m + dur))::timestamp at time zone fuso),
          total, st,
          ((dia - 3)::timestamp at time zone fuso)
        )
        returning id into ag_id;

        insert into public.agendamento_servicos (agendamento_id, servico_id, nome, duracao_min, preco, ordem)
        select ag_id, s.id, s.nome, s.duracao_min, s.preco, x.ordem
          from unnest(servs) with ordinality as x(servico_id, ordem)
          join public.servicos s on s.id = x.servico_id;

        m := m + ceil(dur::numeric / passo)::int * passo;
      end loop;
    end loop;
  end loop;
end $$;

-- Agendamentos ONLINE de exemplo (como se o cliente tivesse marcado pela página /agendar) --
-- 1 pedido AGUARDANDO a confirmação da equipe + 2 já confirmados.
-- Cada um procura o primeiro horário livre a partir do dia indicado (sem conflito).
do $$
declare
  fuso    constant text := 'America/Sao_Paulo';
  hoje    date := (now() at time zone fuso)::date;
  ex      record;
  d       date;
  m       int;
  v_serv  uuid;
  v_prof  uuid;
  v_dur   int;
  v_preco numeric(12,2);
  v_nome  text;
  ini     timestamptz;
  ag_id   uuid;
  feito   boolean;
begin
  for ex in
    select * from (values
      (21, 6, 2, 'aguardando', 1, 'Primeira vez! Vi vocês no Instagram.', 35),
      (22, 8, 3, 'confirmado', 1, null, 180),
      (7,  4, 2, 'confirmado', 2, 'Esmalte vermelho, se possível.', 26 * 60)
    ) as t(cli, serv, prof, st, desde, obs, criado_ha_min)
  loop
    v_serv := ('20000000-0000-4000-8000-' || lpad(ex.serv::text, 12, '0'))::uuid;
    v_prof := ('10000000-0000-4000-8000-' || lpad(ex.prof::text, 12, '0'))::uuid;
    select s.duracao_min, s.preco, s.nome into v_dur, v_preco, v_nome from public.servicos s where s.id = v_serv;
    feito := false;
    for d in select generate_series(hoje + ex.desde, hoje + ex.desde + 7, interval '1 day')::date loop
      continue when extract(dow from d)::int = 0; -- domingo fechado
      for m in select generate_series(10 * 60, 18 * 60 - v_dur, 30) loop
        continue when m < 13 * 60 and m + v_dur > 12 * 60; -- almoço
        ini := (d + make_interval(mins => m))::timestamp at time zone fuso;
        continue when exists (
          select 1 from public.agendamentos a
           where a.profissional_id = v_prof and a.status not in ('cancelado', 'faltou')
             and tstzrange(a.inicio, a.fim, '[)') && tstzrange(ini, ini + make_interval(mins => v_dur), '[)'));
        insert into public.agendamentos (cliente_id, profissional_id, inicio, fim, valor, status, observacoes, origem, created_at)
        values (('30000000-0000-4000-8000-' || lpad(ex.cli::text, 12, '0'))::uuid, v_prof, ini,
                ini + make_interval(mins => v_dur), v_preco, ex.st, ex.obs, 'online',
                now() - make_interval(mins => ex.criado_ha_min))
        returning id into ag_id;
        insert into public.agendamento_servicos (agendamento_id, servico_id, nome, duracao_min, preco, ordem)
        values (ag_id, v_serv, v_nome, v_dur, v_preco, 1);
        feito := true;
        exit;
      end loop;
      exit when feito;
    end loop;
  end loop;
end $$;
