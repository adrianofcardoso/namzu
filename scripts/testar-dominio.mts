import assert from "node:assert/strict";
import { conceitos, exercicios, exerciciosDoConceito } from "../src/content";
import { calcularGrafo } from "../src/domain/grafo";
import { acharConceito, caminho, planejar } from "../src/domain/busca";
import { filtrarOrdenar, formatarTempo, resumoGeral, type AlunoAdmin } from "../src/domain/admin";
import { validarFeedback } from "../src/domain/feedback";
import { validarCadastro } from "../src/domain/cadastro";
import { atualizarDominio, PARAMS } from "../src/domain/bkt";
import { extrairTags, ligarConceitos } from "../src/domain/notas";
import { registrarTentativa, type EstadoAluno, type TentativaIn } from "../src/application/registrarTentativa";
import { registrarUso } from "../src/application/registrarUso";
import { enviarFeedback } from "../src/application/enviarFeedback";
import { montarResposta, textoPlano, totalCaracteres } from "../src/domain/resposta";
import { adicionar, agrupar, criar as criarConversa, excluir as excluirConversa, MAX_CONVERSAS, tituloDe, titular } from "../src/domain/conversas";

let n = 0;
const t = (nome: string, f: () => void | Promise<void>) => Promise.resolve(f()).then(() => { n++; }).catch((e) => { console.log("FALHOU:", nome, "\n ", e.message); process.exit(1); });

await t("currículo coerente: todo conceito tem exercício e pré-requisitos existentes", () => {
  const ids = new Set(conceitos.map((c) => c.id));
  for (const c of conceitos) { assert.ok(exerciciosDoConceito(c.id).length > 0, c.id); c.pre_requisitos.forEach((p) => assert.ok(ids.has(p), p)); }
  assert.equal(exercicios.length, 18);
});
await t("grafo começa só com a primeira aula e cresce conforme os exercícios", () => {
  let g = calcularGrafo(conceitos, exercicios, new Set(), new Set());
  assert.deepEqual([...g.keys()], ["v_basico"]); assert.equal(g.get("v_basico"), "a_estudar");
  g = calcularGrafo(conceitos, exercicios, new Set(["V1"]), new Set());
  assert.equal(g.get("v_basico"), "em_progresso"); assert.equal(g.size, 1);
  g = calcularGrafo(conceitos, exercicios, new Set(["V1", "V9"]), new Set());
  assert.equal(g.get("v_basico"), "adquirido");
  for (const id of ["v_percorrer", "v_erros", "m_basico"]) assert.equal(g.get(id), "a_estudar", id);
  assert.ok(!g.has("m_percorrer") && !g.has("v_acum"));
});
await t("busca guiada encontra a aula certa", () => {
  const casos: [string, string][] = [["quero aprender matrizes", "m_basico"], ["Quero aprender vetores", "v_basico"], ["como achar o maior elemento de um vetor?", "v_extremos"],
    ["quero entender a transposta", "m_transp"], ["percorrer um vetor", "v_percorrer"], ["soma de linhas e colunas", "m_somas"], ["aliasing", "m_criar"], ["diagonal principal", "m_diag"]];
  for (const [q, esperado] of casos) assert.equal(acharConceito(q), esperado, q);
  assert.equal(acharConceito("receita de bolo"), null);
});
await t("caminho até o alvo respeita pré-requisitos e ignora o que já foi dominado", () => {
  assert.deepEqual(caminho("m_basico", new Set()), ["v_basico", "m_basico"]);
  const c = caminho("m_transp", new Set());
  assert.equal(c[c.length - 1], "m_transp");
  for (const id of c) conceitos.find((x) => x.id === id)!.pre_requisitos.forEach((p) => assert.ok(c.indexOf(p) < c.indexOf(id), `${p} antes de ${id}`));
  assert.deepEqual(caminho("m_basico", new Set(["v_basico"])), ["m_basico"]);
  const g = calcularGrafo(conceitos, exercicios, new Set(), new Set());
  assert.equal(planejar("quero aprender matrizes", g)?.primeiro, "v_basico");
});
await t("BKT sobe com acertos e cai com erros", () => {
  const a = atualizarDominio(PARAMS.pInit, true), b = atualizarDominio(PARAMS.pInit, false);
  assert.ok(a > PARAMS.pInit && a > b && b < a);
});
const al = (o: Partial<AlunoAdmin>): AlunoAdmin => ({ aluno_id: "x", nome_completo: "Ana", email: "a@ufma.br", matricula: "1", papel: "aluno", criado_em: "2026-11-01", ultimo_acesso: null, segundos: 0, dias_ativos: 0, exercicios_aceitos: 0, submits: 0, runs: 0, ...o });
await t("painel: filtros, ordenação e resumo", () => {
  const L = [al({ nome_completo: "Bia", segundos: 3600, dias_ativos: 2, ultimo_acesso: "2026-11-18T10:00:00Z" }), al({ nome_completo: "Caio", segundos: 90, dias_ativos: 5, ultimo_acesso: "2026-11-19T10:00:00Z" }), al({ nome_completo: "Ana" })];
  const nomes = (o: Parameters<typeof filtrarOrdenar>[1]) => filtrarOrdenar(L, o).map((a) => a.nome_completo).join(",");
  assert.equal(nomes({ busca: "", filtro: "todos", ordem: "mais_tempo" }), "Bia,Caio,Ana");
  assert.equal(nomes({ busca: "", filtro: "todos", ordem: "menos_tempo" }), "Ana,Caio,Bia");
  assert.equal(nomes({ busca: "", filtro: "todos", ordem: "mais_dias" }), "Caio,Bia,Ana");
  assert.equal(nomes({ busca: "", filtro: "ativos", ordem: "nome" }), "Bia,Caio");
  assert.equal(nomes({ busca: "", filtro: "sem_acesso", ordem: "nome" }), "Ana");
  assert.equal(nomes({ busca: "", filtro: "todos", ordem: "recente" }), "Caio,Bia,Ana");
  assert.equal(nomes({ busca: "bia", filtro: "todos", ordem: "nome" }), "Bia");
  assert.deepEqual(resumoGeral(L), { alunos: 3, ativos: 2, tempoMedio: 1845, aceitos: 0 });
  assert.equal(formatarTempo(0), "—"); assert.equal(formatarTempo(45), "< 1 min"); assert.equal(formatarTempo(600), "10 min"); assert.equal(formatarTempo(3900), "1h 05min");
});
await t("validações de feedback e de cadastro", () => {
  assert.equal(validarFeedback({ categoria: "bug", nota: 4, mensagem: "O botão travou", pagina: "x" }), null);
  assert.ok(validarFeedback({ categoria: "x", nota: 4, mensagem: "ok ok ok", pagina: "" }));
  assert.ok(validarFeedback({ categoria: "bug", nota: 0, mensagem: "ok ok ok", pagina: "" }));
  assert.ok(validarFeedback({ categoria: "bug", nota: 3, mensagem: "oi", pagina: "" }));
  assert.equal(validarCadastro({ nome: "Maria Silva", email: "maria@discente.ufma.br", matricula: "2021012345", senha: "senha1234" }), null);
  assert.ok(validarCadastro({ nome: "Maria Silva", email: "maria@gmail.com", matricula: "2021012345", senha: "senha1234" }));
  assert.ok(validarCadastro({ nome: "Maria", email: "maria@ufma.br", matricula: "2021012345", senha: "senha1234" }));
});
await t("notas: tags e ligação automática com as aulas", () => {
  assert.deepEqual(extrairTags("Revisar #Vetores e #índices"), ["vetores", "índices"]);
  const ids = ligarConceitos("Para a transposta vi [[Percorrer uma matriz]]", conceitos, "m_basico");
  for (const id of ["m_basico", "m_transp", "m_percorrer"]) assert.ok(ids.includes(id), id);
});
await t("casos de uso: tentativa, uso e feedback", async () => {
  const st = new Map<string, EstadoAluno>(), ins: TentativaIn[] = [], aceitos: string[] = [];
  const repo = { async inserir(_a: string, _c: string, x: TentativaIn) { ins.push(x); }, async obterEstado(_a: string, c: string) { return st.get(c) ?? null; },
    async salvarEstado(_a: string, c: string, e: EstadoAluno) { st.set(c, { ...e }); }, async marcarAceito(_a: string, e: string) { aceitos.push(e); } };
  const base = { codigo: "x", casosPassados: 1, casosTotal: 1, resultado: "AC", tempoMs: 1, dicasUsadas: 0 };
  await registrarTentativa(repo, "u", { ...base, exercicioId: "V1", tipo: "run", aceito: true });
  assert.equal(st.get("v_basico")!.tentativas, 0); assert.equal(aceitos.length, 0);
  await registrarTentativa(repo, "u", { ...base, exercicioId: "V1", tipo: "submit", aceito: true });
  assert.equal(st.get("v_basico")!.tentativas, 1); assert.ok(st.get("v_basico")!.dominio > PARAMS.pInit); assert.deepEqual(aceitos, ["V1"]);
  await assert.rejects(registrarTentativa(repo, "u", { ...base, exercicioId: "NAO", tipo: "run", aceito: false }));
  const somados: number[] = [];
  await registrarUso({ somar: async (s) => { somados.push(s); } }, 30); await registrarUso({ somar: async (s) => { somados.push(s); } }, 99999); await registrarUso({ somar: async (s) => { somados.push(s); } }, -5);
  assert.deepEqual(somados, [30, 120]);
  const fb: string[] = [];
  assert.equal(await enviarFeedback({ inserir: async (_a, f) => { fb.push(f.mensagem); } }, "u", { categoria: "elogio", nota: 5, mensagem: "  Gostei muito  ", pagina: "Aulas" }), null);
  assert.deepEqual(fb, ["Gostei muito"]);
  assert.ok(await enviarFeedback({ inserir: async () => { throw new Error("não deveria"); } }, "u", { categoria: "elogio", nota: 9, mensagem: "oi oi oi", pagina: "" }));
});
await t("conversas: título, ordem por recência, exclusão e limite", () => {
  const dia = 86_400_000, agora = new Date(2026, 10, 24, 15, 0).getTime();
  assert.equal(titular("  quero   aprender\nmatrizes "), "quero aprender matrizes");
  assert.equal(titular("x".repeat(80)).length, 48);
  let cs = criarConversa([], "a", agora - 10 * dia);
  assert.equal(tituloDe(cs[0]), "Nova conversa");
  cs = adicionar(cs, "a", { id: "1", q: "Quero aprender vetores", alvo: "v_basico", em: agora - 10 * dia }, agora - 10 * dia);
  assert.equal(tituloDe(cs[0]), "Quero aprender vetores");
  cs = criarConversa(cs, "b", agora - dia, "Revisão da prova");
  cs = criarConversa(cs, "c", agora);
  assert.deepEqual(cs.map((c) => c.id), ["c", "b", "a"]);
  assert.equal(tituloDe(cs[1]), "Revisão da prova");
  assert.deepEqual(agrupar(cs, agora).map((g) => [g.rotulo, g.itens.map((c) => c.id)]), [["Hoje", ["c"]], ["Ontem", ["b"]], ["Mais antigas", ["a"]]]);
  cs = adicionar(cs, "a", { id: "2", q: "matrizes", alvo: "m_basico", em: agora }, agora + 1);
  assert.equal(cs[0].id, "a");
  assert.deepEqual(excluirConversa(cs, "a").map((c) => c.id), ["c", "b"]);
  let muitas = [] as ReturnType<typeof criarConversa>;
  for (let i = 0; i < MAX_CONVERSAS + 5; i++) muitas = criarConversa(muitas, `c${i}`, agora + i);
  assert.equal(muitas.length, MAX_CONVERSAS);
  assert.equal(muitas[0].id, `c${MAX_CONVERSAS + 4}`);
});
await t("resposta do tutor: blocos para streaming", () => {
  const vazio = montarResposta(null, new Set());
  assert.equal(vazio.length, 1);
  assert.ok(vazio[0].tipo === "p" && vazio[0].texto.includes("vetores"));
  const plano = montarResposta("m_basico", new Set());
  const passos = plano.filter((b) => b.tipo === "passo");
  assert.ok(passos.length >= 2);
  assert.deepEqual(passos.map((b) => b.tipo === "passo" && b.alvo), passos.map((_, i) => i === passos.length - 1));
  const acao = plano[plano.length - 1];
  assert.ok(acao.tipo === "acao" && acao.href === `/aula/${(passos[0] as { id: string }).id}`);
  const dominado = montarResposta("v_basico", new Set(["v_basico"]));
  assert.ok(!dominado.some((b) => b.tipo === "passo"));
  const fim = dominado[dominado.length - 1];
  assert.ok(fim.tipo === "acao" && fim.rotulo === "Revisar a aula" && fim.href === "/aula/v_basico");
  assert.equal(totalCaracteres(plano), plano.reduce((s, b) => s + (b.tipo === "p" ? b.texto.length : b.tipo === "passo" ? b.nome.length : 0), 0));
  assert.ok(textoPlano(plano).includes("Plano de estudo"));
});
console.log(`${n} grupos de testes de domínio e casos de uso passaram`);
