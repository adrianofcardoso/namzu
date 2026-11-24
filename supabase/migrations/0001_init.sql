-- namzu v0: esquema, segurança por linha (RLS) e funções. Rode no SQL Editor do Supabase.

create table public.dominios_permitidos (dominio text primary key);
insert into public.dominios_permitidos values ('ufma.br') on conflict do nothing;  -- ajuste/adicione o domínio do e-mail acadêmico

create table public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome_completo text not null check (char_length(btrim(nome_completo)) between 5 and 120),
  email text not null unique,
  matricula text not null unique check (matricula ~ '^[0-9]{6,15}$'),
  papel text not null default 'aluno' check (papel in ('aluno', 'professor')),
  consentimento_em timestamptz,
  ultimo_acesso timestamptz,
  criado_em timestamptz not null default now()
);

create function public.dominio_ok(_email text) returns boolean language sql stable as $$
  select exists (select 1 from public.dominios_permitidos d
    where lower(split_part(_email, '@', 2)) = d.dominio or lower(split_part(_email, '@', 2)) like '%.' || d.dominio)
$$;

-- Cria o perfil automaticamente no cadastro e barra e-mails fora do domínio acadêmico.
create function public.novo_usuario() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.dominio_ok(new.email) then raise exception 'E-mail fora do domínio acadêmico permitido'; end if;
  insert into public.perfis (id, nome_completo, email, matricula, consentimento_em)
  values (new.id, btrim(new.raw_user_meta_data->>'nome_completo'), lower(new.email), btrim(new.raw_user_meta_data->>'matricula'),
          case when new.raw_user_meta_data->>'consentimento' = 'true' then now() end);
  return new;
end $$;
create trigger ao_criar_usuario after insert on auth.users for each row execute function public.novo_usuario();

create function public.eh_professor() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'professor')
$$;

create function public.cadastro_disponivel(_matricula text, _email text) returns text language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from public.perfis where matricula = _matricula) then 'matricula'
              when exists (select 1 from public.perfis where email = lower(_email)) then 'email' else 'ok' end
$$;
grant execute on function public.cadastro_disponivel(text, text) to anon, authenticated;

create function public.registrar_acesso() returns void language sql security definer set search_path = public as $$
  update public.perfis set ultimo_acesso = now() where id = auth.uid()
$$;

create table public.tentativas (
  id bigint generated always as identity primary key,
  aluno_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  conceito_id text not null,
  exercicio_id text not null,
  tipo text not null check (tipo in ('run', 'submit')),
  aceito boolean not null default false,
  casos_passados int not null default 0,
  casos_total int not null default 0,
  resultado text not null,
  confianca smallint check (confianca between 1 and 3),
  dicas_usadas smallint not null default 0,
  tempo_ms int not null default 0,
  codigo text not null check (char_length(codigo) <= 5000),
  criado_em timestamptz not null default now()
);
create index tentativas_aluno_idx on public.tentativas (aluno_id, criado_em desc);

-- Tabelas pequenas e agregadas: o app lê só estas para montar o grafo (evita varrer o histórico).
create table public.exercicios_aceitos (
  aluno_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  exercicio_id text not null,
  aceito_em timestamptz not null default now(),
  primary key (aluno_id, exercicio_id)
);
create table public.estado_conceito (
  aluno_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  conceito_id text not null,
  dominio real not null default 0.2,
  tentativas int not null default 0,
  acertos int not null default 0,
  atualizado_em timestamptz not null default now(),
  primary key (aluno_id, conceito_id)
);

create table public.notas (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 120),
  pasta text not null default 'Geral' check (char_length(pasta) <= 60),
  corpo text not null check (char_length(corpo) <= 20000),
  tags text[] not null default '{}',
  conceitos text[] not null default '{}',
  criado_em timestamptz not null default now()
);
create index notas_aluno_idx on public.notas (aluno_id, criado_em desc);

-- Segurança por linha: cada aluno vê e altera só o que é dele; o professor lê dados de progresso (nunca as notas).
alter table public.dominios_permitidos enable row level security;
alter table public.perfis enable row level security;
alter table public.tentativas enable row level security;
alter table public.exercicios_aceitos enable row level security;
alter table public.estado_conceito enable row level security;
alter table public.notas enable row level security;

create policy perfis_ler on public.perfis for select to authenticated using (id = auth.uid() or public.eh_professor());
create policy tent_ler on public.tentativas for select to authenticated using (aluno_id = auth.uid() or public.eh_professor());
create policy tent_inserir on public.tentativas for insert to authenticated with check (aluno_id = auth.uid());
create policy ace_ler on public.exercicios_aceitos for select to authenticated using (aluno_id = auth.uid() or public.eh_professor());
create policy ace_inserir on public.exercicios_aceitos for insert to authenticated with check (aluno_id = auth.uid());
create policy est_ler on public.estado_conceito for select to authenticated using (aluno_id = auth.uid() or public.eh_professor());
create policy est_inserir on public.estado_conceito for insert to authenticated with check (aluno_id = auth.uid());
create policy est_atualizar on public.estado_conceito for update to authenticated using (aluno_id = auth.uid()) with check (aluno_id = auth.uid());
create policy notas_todas on public.notas for all to authenticated using (aluno_id = auth.uid()) with check (aluno_id = auth.uid());

-- Relatórios do professor: uma varredura agregada (O(linhas)), sem consultas por aluno.
create function public.resumo_turma() returns table (
  nome_completo text, matricula text, email text, exercicios_aceitos bigint, submits bigint, runs bigint,
  ultimo_acesso timestamptz, consentimento_em timestamptz
) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_professor() then raise exception 'acesso negado'; end if;
  return query
    select p.nome_completo, p.matricula, p.email, coalesce(a.aceitos, 0), coalesce(t.submits, 0), coalesce(t.runs, 0), p.ultimo_acesso, p.consentimento_em
    from public.perfis p
    left join (select aluno_id, count(*) as aceitos from public.exercicios_aceitos group by aluno_id) a on a.aluno_id = p.id
    left join (select aluno_id, count(*) filter (where tipo = 'submit') as submits, count(*) filter (where tipo = 'run') as runs
               from public.tentativas group by aluno_id) t on t.aluno_id = p.id
    where p.papel = 'aluno' order by p.nome_completo;
end $$;

create function public.exportar_tentativas() returns table (
  matricula text, exercicio_id text, conceito_id text, tipo text, aceito boolean, casos_passados int, casos_total int,
  resultado text, confianca smallint, dicas_usadas smallint, tempo_ms int, criado_em timestamptz
) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_professor() then raise exception 'acesso negado'; end if;
  return query
    select p.matricula, t.exercicio_id, t.conceito_id, t.tipo, t.aceito, t.casos_passados, t.casos_total,
           t.resultado, t.confianca, t.dicas_usadas, t.tempo_ms, t.criado_em
    from public.tentativas t join public.perfis p on p.id = t.aluno_id order by t.criado_em;
end $$;
