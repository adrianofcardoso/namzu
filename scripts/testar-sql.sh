#!/bin/sh
# Testa as migrações e a segurança por linha em um Postgres LOCAL (não toca no Supabase).
# Pré-requisito: Postgres instalado e rodando. Uso: sh scripts/testar-sql.sh
set -e
psql -q -c 'drop database if exists namzu_teste' -c 'create database namzu_teste' postgres
psql -q -d namzu_teste -v ON_ERROR_STOP=1 -f supabase/tests/00_esquema_auth_simulado.sql
psql -q -d namzu_teste -v ON_ERROR_STOP=1 -f supabase/migrations/0001_init.sql
psql -q -d namzu_teste -v ON_ERROR_STOP=1 -f supabase/migrations/0002_mvp_turma.sql
psql -t -A -d namzu_teste -f supabase/tests/01_seguranca_e_painel.sql
