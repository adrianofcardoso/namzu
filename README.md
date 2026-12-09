# namzu (MVP da turma).

Tutor de programação por **prompt + aprendizado ativo**: o aluno digita o que quer aprender, o namzu monta o caminho, explica com
animações (código, fluxograma, tabela de variáveis e memória, passo a passo) e o aluno pratica escrevendo código
(Check e Submit). Conteúdo do MVP: **vetores e matrizes** e seus fundamentos (12 aulas, 18 exercícios validados).

Inclui: cadastro (nome, e-mail acadêmico, matrícula), login com sessão salva, recuperação de senha, trilha em grafo que cresce conforme o
aluno resolve os exercícios, notas ligadas ao grafo, feedback, **tempo de uso por aluno** e painel do professor/admin.
Stacks: Next.js (Deploy: Vercel) + Supabase + Python (Pyodide). Sem LLM apenas RAG.

## Rodar localmente
```bash
cp .env.example .env.local   # preencha as chaves do Supabase
npm install                  # também copia o Pyodide para public/pyodide
npm run dev                  # http://localhost:3000
```

## Banco (Supabase > SQL Editor)
Rode `supabase/migrations/0001_init.sql` e depois `0002_mvp_turma.sql`.

## Conteúdo
Edite `tools/aulas.py` (textos, trechos animados) e `tools/banco_completo.json` (exercícios, gabaritos, testes). Depois `npm run conteudo`
regera `src/content/*.json`. **Mantenha o repositório privado** (os gabaritos ficam em tools/).

## Qualidade
`npm test` roda: validação do banco (gabaritos e erros típicos), juiz Python real (Pyodide), rastreador (build x navegador), regras de
domínio/casos de uso e o comportamento do Tracer. `sh scripts/testar-sql.sh` testa migrações e segurança em um Postgres local.

## Arquitetura (Clean Architecture)
`src/domain` (regras puras: BKT, grafo, busca guiada, painel, feedback) → `src/application` (casos de uso e portas) →
`src/infra` (Supabase) → `src/app` e `src/components` (Next.js). A busca "guiada" é recuperação em conteúdo curado; trocar por uma LLM
no futuro só mexe em `domain/busca.ts` e na tela Início.
