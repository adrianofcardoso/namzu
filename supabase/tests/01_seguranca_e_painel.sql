\set ON_ERROR_STOP on
-- cadastro via trigger
insert into auth.users (id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-000000000001','prof@ufma.br','{"nome_completo":"Professor Teste","matricula":"100000","consentimento":"true"}'),
 ('00000000-0000-0000-0000-000000000002','ana@discente.ufma.br','{"nome_completo":"Ana Souza","matricula":"2024000001","consentimento":"true"}'),
 ('00000000-0000-0000-0000-000000000003','bia@discente.ufma.br','{"nome_completo":"Bia Lima","matricula":"2024000002","consentimento":"false"}'),
 ('00000000-0000-0000-0000-000000000004','caio@discente.ufma.br','{"nome_completo":"Caio Alves","matricula":"2024000003"}');
select 'T1 perfis criados pelo trigger: ' || count(*) from public.perfis;
do $$ begin begin insert into auth.users (email,raw_user_meta_data) values ('x@gmail.com','{"nome_completo":"Fulano Teste","matricula":"123456"}'); raise exception 'deveria barrar'; exception when others then if sqlerrm like 'deveria%' then raise; end if; raise notice 'T2 e-mail fora do domínio barrado: %', sqlerrm; end; end $$;
do $$ begin begin insert into auth.users (email,raw_user_meta_data) values ('dup@ufma.br','{"nome_completo":"Dup Licado","matricula":"2024000001"}'); raise exception 'deveria barrar'; exception when unique_violation then raise notice 'T3 matrícula duplicada barrada'; end; end $$;
update public.perfis set papel='professor' where matricula='100000';
-- aluno Ana
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
select public.registrar_uso(30); select public.registrar_uso(30); select public.registrar_uso(500); select public.registrar_uso(-9);
select 'T4 uso da Ana (esperado 180s, 1 dia): ' || segundos || 's' from public.uso_diario;
insert into public.tentativas (conceito_id,exercicio_id,tipo,aceito,resultado,codigo) values ('v_basico','V1','submit',true,'AC','x'),('v_basico','V1','run',false,'WA','x');
insert into public.exercicios_aceitos (exercicio_id) values ('V1');
insert into public.feedback (categoria,nota,mensagem,pagina) values ('sugestao',5,'Gostei das animações','Aulas');
insert into public.consultas (texto,aula_id) values ('quero aprender matrizes','m_basico');
select 'T5 Ana vê só os próprios dados: perfis=' || (select count(*) from public.perfis) || ' tentativas=' || (select count(*) from public.tentativas);
do $$ begin begin perform * from public.admin_alunos(null); raise exception 'deveria negar'; exception when others then if sqlerrm like 'deveria%' then raise; end if; raise notice 'T6 aluno negado no painel: %', sqlerrm; end; end $$;
update public.perfis set papel='admin' where id='00000000-0000-0000-0000-000000000002';
reset role; select 'T7 aluno NÃO consegue se promover (papel da Ana): ' || papel from public.perfis where matricula='2024000001';
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$ begin begin insert into public.uso_diario (aluno_id,dia,segundos) values (auth.uid(), current_date, 99999); raise exception 'deveria negar'; exception when others then if sqlerrm like 'deveria%' then raise; end if; raise notice 'T8 escrita direta em uso_diario negada'; end; end $$;
-- aluno Bia (também usa)
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
select public.registrar_uso(60);
select 'T9 Bia não vê dados da Ana: tentativas=' || count(*) from public.tentativas;
-- professor
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select 'T10 admin_alunos: ' || string_agg(nome_completo || '=' || segundos || 's/' || dias_ativos || 'd/' || exercicios_aceitos || 'ex/' || submits || 's/' || runs || 'r', ' | ' order by nome_completo) from public.admin_alunos(null);
select 'T11 período futuro zera uso: ' || sum(segundos) from public.admin_alunos(current_date + 5);
select 'T12 uso por dia: ' || count(*) || ' dias, hoje com ' || (select alunos_ativos from public.admin_uso_por_dia(14) order by dia desc limit 1) || ' alunos' from public.admin_uso_por_dia(14);
select 'T13 feedback do professor: ' || nome_completo || ' <' || email || '> nota ' || nota from public.admin_feedback();
select 'T14 professor lê todas as tentativas: ' || count(*) from public.tentativas;
reset role;
