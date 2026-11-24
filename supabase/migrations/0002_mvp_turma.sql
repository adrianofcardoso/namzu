-- namzu MVP da turma: papéis (aluno, professor, admin), prompt, feedback, tempo de uso e relatórios do painel.
-- Rode DEPOIS de 0001_init.sql, no SQL Editor do Supabase. Pode ser executado de novo sem problemas.

alter table public.perfis drop constraint if exists perfis_papel_check;
alter table public.perfis add constraint perfis_papel_check check (papel in ('aluno', 'professor', 'admin'));

-- "Equipe" = professor ou admin. Todas as políticas e funções que já usavam eh_professor() passam a valer para os dois.
create or replace function public.eh_professor() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel in ('professor', 'admin'))
$$;
drop function if exists public.resumo_turma();

create table if not exists public.consultas (
  id bigint generated always as identity primary key,
  aluno_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 300),
  aula_id text,
  criado_em timestamptz not null default now()
);
create index if not exists consultas_aluno_idx on public.consultas (aluno_id, criado_em desc);

create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  aluno_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  categoria text not null check (categoria in ('sugestao', 'bug', 'conteudo', 'elogio')),
  nota smallint not null check (nota between 1 and 5),
  mensagem text not null check (char_length(mensagem) between 5 and 2000),
  pagina text not null default '' check (char_length(pagina) <= 120),
  criado_em timestamptz not null default now()
);
create index if not exists feedback_data_idx on public.feedback (criado_em desc);

-- Uma linha por aluno por dia (fuso de São Luís): o relatório lê no máximo 60 alunos x dias de aula, sem varrer eventos.
create table if not exists public.uso_diario (
  aluno_id uuid not null references public.perfis(id) on delete cascade,
  dia date not null,
  segundos int not null default 0,
  atualizado_em timestamptz not null default now(),
  primary key (aluno_id, dia)
);

alter table public.consultas enable row level security;
alter table public.feedback enable row level security;
alter table public.uso_diario enable row level security;

drop policy if exists consultas_ler on public.consultas;
drop policy if exists consultas_inserir on public.consultas;
create policy consultas_ler on public.consultas for select to authenticated using (aluno_id = auth.uid() or public.eh_professor());
create policy consultas_inserir on public.consultas for insert to authenticated with check (aluno_id = auth.uid());
drop policy if exists feedback_ler on public.feedback;
drop policy if exists feedback_inserir on public.feedback;
create policy feedback_ler on public.feedback for select to authenticated using (aluno_id = auth.uid() or public.eh_professor());
create policy feedback_inserir on public.feedback for insert to authenticated with check (aluno_id = auth.uid());
drop policy if exists uso_ler on public.uso_diario;
create policy uso_ler on public.uso_diario for select to authenticated using (aluno_id = auth.uid() or public.eh_professor());

-- O aluno só consegue SOMAR segundos para si mesmo, no máximo 120 por chamada.
create or replace function public.registrar_uso(_segundos int) returns void language plpgsql security definer set search_path = public as $$
declare
  s int := greatest(0, least(coalesce(_segundos, 0), 120));
  d date := (now() at time zone 'America/Fortaleza')::date;
begin
  if auth.uid() is null or s = 0 then return; end if;
  insert into public.uso_diario (aluno_id, dia, segundos) values (auth.uid(), d, s)
  on conflict (aluno_id, dia) do update set segundos = public.uso_diario.segundos + excluded.segundos, atualizado_em = now();
  update public.perfis set ultimo_acesso = now() where id = auth.uid();
end $$;
grant execute on function public.registrar_uso(int) to authenticated;

-- Todos os alunos com tempo, dias, último acesso e progresso. _desde limita tempo, dias e tentativas ao período.
create or replace function public.admin_alunos(_desde date default null) returns table (
  aluno_id uuid, nome_completo text, email text, matricula text, papel text, criado_em timestamptz, ultimo_acesso timestamptz,
  segundos bigint, dias_ativos bigint, exercicios_aceitos bigint, submits bigint, runs bigint
) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_professor() then raise exception 'acesso negado'; end if;
  return query
    select p.id, p.nome_completo, p.email, p.matricula, p.papel, p.criado_em, p.ultimo_acesso,
           coalesce(u.s_seg, 0)::bigint, coalesce(u.s_dias, 0)::bigint, coalesce(a.s_ace, 0)::bigint, coalesce(t.s_sub, 0)::bigint, coalesce(t.s_run, 0)::bigint
    from public.perfis p
    left join (select x.aluno_id as uid, sum(x.segundos) as s_seg, count(*) as s_dias from public.uso_diario x
               where _desde is null or x.dia >= _desde group by x.aluno_id) u on u.uid = p.id
    left join (select y.aluno_id as uid, count(*) as s_ace from public.exercicios_aceitos y group by y.aluno_id) a on a.uid = p.id
    left join (select z.aluno_id as uid, count(*) filter (where z.tipo = 'submit') as s_sub, count(*) filter (where z.tipo = 'run') as s_run
               from public.tentativas z where _desde is null or z.criado_em >= (_desde::timestamp at time zone 'America/Fortaleza')
               group by z.aluno_id) t on t.uid = p.id
    where p.papel = 'aluno'
    order by p.nome_completo;
end $$;

create or replace function public.admin_uso_por_dia(_dias int default 14) returns table (dia date, alunos_ativos bigint, segundos bigint)
language sql stable security definer set search_path = public as $$
  select g::date, count(u.aluno_id), coalesce(sum(u.segundos), 0)::bigint
  from generate_series((now() at time zone 'America/Fortaleza')::date - (greatest(_dias, 1) - 1), (now() at time zone 'America/Fortaleza')::date, interval '1 day') g
  left join public.uso_diario u on u.dia = g::date
  where public.eh_professor()
  group by g order by g
$$;

create or replace function public.admin_feedback() returns table (
  id bigint, nome_completo text, email text, categoria text, nota smallint, mensagem text, pagina text, criado_em timestamptz
) language sql stable security definer set search_path = public as $$
  select f.id, p.nome_completo, p.email, f.categoria, f.nota, f.mensagem, f.pagina, f.criado_em
  from public.feedback f join public.perfis p on p.id = f.aluno_id
  where public.eh_professor()
  order by f.criado_em desc
$$;

grant execute on function public.admin_alunos(date), public.admin_uso_por_dia(int), public.admin_feedback() to authenticated;
