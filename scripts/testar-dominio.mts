import assert from "node:assert/strict";
import { conceitos, exercicios, exerciciosDoConceito } from "../src/content";
import { calcularGrafo } from "../src/domain/grafo";
import { acharConceito, caminho, planejar } from "../src/domain/busca";
import { filtrarOrdenar, formatarTempo, resumoGeral, type AlunoAdmin } from "../src/domain/admin";
import { validarFeedback } from "../src/domain/feedback";
import { validarCadastro } from "../src/domain/cadastro";
import { atualizarDominio, PARAMS } from "../src/domain/bkt";
import { continuarLista, exportarMd, formatar, importarMd, nomeDeArquivo, separarFrontmatter, transformarMarcacoes, validarArquivoMd } from "../src/domain/markdown";
import { agruparNotas, extrairTags, ligarConceitos, ligarNota } from "../src/domain/notas";
import { registrarTentativa, type EstadoAluno, type TentativaIn } from "../src/application/registrarTentativa";
import { registrarUso } from "../src/application/registrarUso";
import { enviarFeedback } from "../src/application/enviarFeedback";
import { montarResposta, textoPlano, totalCaracteres } from "../src/domain/resposta";
import { conceitos, exercicios } from "../src/content/index";
import { calcularGrafo } from "../src/domain/grafo";
import { cronograma, MAX_MS, MIN_MS } from "../src/lib/ritmo";
import { comecarConceito, decidir, proximoTopico, sugestoes } from "../src/domain/tutor";
import { aceitosDe, registrarAceito, conversaDoConceito, migrarMensagem, topicosDe, type Mensagem, type Resp } from "../src/domain/conversas";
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
const msg = (q: string, r: Resp): Mensagem => ({ id: q + Math.random(), q, em: 0, r });
await t("tutor: começa o assunto, pede pré-requisitos primeiro e avança passo a passo", () => {
  const nada = new Set<string>();
  assert.deepEqual(decidir("quero aprender vetores", [], nada), { tipo: "intro", c: "v_basico" });
  assert.deepEqual(decidir("quero aprender matrizes", [], nada), { tipo: "intro", c: "v_basico", meta: "m_basico" });
  assert.deepEqual(decidir("quero aprender matrizes", [], new Set(["v_basico"])), { tipo: "intro", c: "m_basico" });
  assert.deepEqual(decidir("blá blá", [], nada), { tipo: "nada" });
  assert.deepEqual(decidir("sim", [], nada), { tipo: "ajuda" });
  // "sim" avança uma seção por vez, sem pular, e depois fecha a aula
  const ms: Mensagem[] = [msg("quero aprender vetores", { tipo: "intro", c: "v_basico" })];
  for (const i of [1, 2, 3]) {
    const r = decidir(i === 1 ? "sim" : "continuar", ms, nada);
    assert.deepEqual(r, { tipo: "secao", c: "v_basico", i });
    ms.push(msg("x", r));
  }
  assert.deepEqual(decidir("pode avançar", ms, nada), { tipo: "fim", c: "v_basico" });
  // pedidos dentro do assunto em foco
  assert.deepEqual(decidir("gere exercícios", ms, nada), { tipo: "exerc", c: "v_basico" });
  assert.equal(decidir("me mostre como funciona um vetor de maneira animada", [], nada).tipo, "anim");
  assert.deepEqual(decidir("próximo tópico", ms, new Set(["v_basico"])), { tipo: "intro", c: "v_percorrer" });
  // assunto trancado: qualquer pedido começa pelo pré-requisito
  assert.deepEqual(decidir("quero exercícios de matrizes", [], nada), { tipo: "intro", c: "v_basico", meta: "m_basico" });
  assert.equal(proximoTopico("v_basico", new Set()), "v_percorrer");
  // quem pediu matrizes e começou por vetores segue para matrizes, não para outro assunto
  const comMeta: Mensagem[] = [msg("quero aprender matrizes", { tipo: "intro", c: "v_basico", meta: "m_basico" })];
  assert.equal(proximoTopico("v_basico", nada, "m_basico"), "m_basico");
  assert.deepEqual(decidir("próximo tópico", comMeta, nada), { tipo: "intro", c: "m_basico" });
  assert.deepEqual(comecarConceito("m_basico", new Set(["v_basico"])), { tipo: "intro", c: "m_basico" });
});
await t("tutor: a animação vem com a seção; atalhos de próximo passo", () => {
  const nada = new Set<string>();
  const ms: Mensagem[] = [msg("a", { tipo: "intro", c: "v_basico" })];
  // a animação 0 já veio junto da introdução; pedir "animado" mostra a seguinte
  const a1 = decidir("mostrar animado", ms, nada);
  assert.deepEqual(a1, { tipo: "anim", c: "v_basico", i: 1 });
  ms.push(msg("b", a1));
  assert.deepEqual(decidir("mostrar animado", ms, nada), { tipo: "anim", c: "v_basico", i: 0 }, "depois de ver todas, recomeça");
  const rotulos = (m: Mensagem[]) => sugestoes(m, nada).map((s) => s.rotulo);
  const inicio = rotulos([msg("a", { tipo: "intro", c: "v_basico" })]);
  assert.ok(inicio.some((r) => r.startsWith("Continuar:")));
  assert.ok(inicio.includes("Fazer exercícios"));
  assert.ok(!inicio.some((r) => /animad|rodando|animação/i.test(r)), "não pede para animar: a caixa já está na resposta");
  assert.ok(rotulos(ms).some((r) => r.startsWith("Próximo tópico:")), "depois de uma animação sugere o próximo tópico");
  assert.equal(sugestoes([], nada).length, 4);
});
await t("resposta do tutor: blocos remontados da aula curada", () => {
  assert.ok(montarResposta({ tipo: "nada" })[0].tipo === "p");
  const intro = montarResposta({ tipo: "intro", c: "m_basico", meta: "m_basico" });
  assert.equal(intro[0].tipo === "p" && intro[0].forte, true);
  const comMeta = montarResposta({ tipo: "intro", c: "v_basico", meta: "m_basico" });
  assert.ok(comMeta[0].tipo === "p" && comMeta[0].texto.includes("O que é uma matriz"));
  const intro0 = montarResposta({ tipo: "intro", c: "v_basico" });
  const posAnim = intro0.findIndex((b) => b.tipo === "anim");
  assert.ok(posAnim > 0 && posAnim < intro0.length - 1, "a animação vem antes da pergunta final");
  assert.ok(!montarResposta({ tipo: "secao", c: "v_basico", i: 1 }).some((b) => b.tipo === "anim"), "seção sem animação não ganha caixa");
  const anim = montarResposta({ tipo: "anim", c: "v_basico", i: 0 });
  assert.ok(anim.some((b) => b.tipo === "anim"));
  const exerc = montarResposta({ tipo: "exerc", c: "v_basico" });
  assert.ok(exerc.some((b) => b.tipo === "botao"));
  assert.equal(totalCaracteres(exerc), exerc.reduce((s, b) => s + (b.tipo === "p" ? b.texto.length : 1), 0));
  assert.ok(textoPlano(anim).includes("Animação"));
  assert.ok(montarResposta({ tipo: "secao", c: "v_basico", i: 99 })[0].tipo === "p");
});
await t("ritmo: cronograma monótono, mais lento que 120 cps e com teto", () => {
  const bs = montarResposta({ tipo: "intro", c: "v_basico" });
  const total = totalCaracteres(bs), cr = cronograma(bs);
  assert.equal(cr.marcas[cr.marcas.length - 1].n, total);
  assert.ok(cr.marcas.every((m, i, a) => i === 0 || (m.t >= a[i - 1].t && m.n >= a[i - 1].n)));
  assert.ok(cr.fim > (total / 120) * 1000 * 1.5, "bem mais devagar que os 120 cps de antes");
  assert.ok(cr.fim <= MAX_MS);
  assert.deepEqual(cronograma(bs), cr, "mesma resposta, mesmo ritmo");
  const longo = cronograma(Array.from({ length: 30 }, () => ({ tipo: "p" as const, texto: "Uma frase comprida para testar o teto de tempo da animação, com vírgulas e pausas." })));
  assert.equal(longo.fim, MAX_MS);
  const curto = cronograma([{ tipo: "p", texto: "Abri os exercícios ao lado." }]);
  assert.ok(curto.fim >= MIN_MS, "respostas curtas não passam voando");
});
await t("progresso pertence à conversa: apagar a conversa apaga os exercícios e o grafo", () => {
  const grafo = (cs: ReturnType<typeof criarConversa>) => calcularGrafo(conceitos, exercicios, aceitosDe(cs), topicosDe(cs));
  let cs = criarConversa(criarConversa([], "a", 1), "b", 2);
  cs = adicionar(cs, "a", msg("quero aprender vetores", { tipo: "intro", c: "v_basico" }), 3);
  assert.equal(grafo(cs).get("v_basico"), "em_progresso", "estudado, mas sem exercícios");
  cs = registrarAceito(registrarAceito(registrarAceito(cs, "a", "V1"), "a", "V9"), "a", "V1");
  assert.deepEqual(cs.find((c) => c.id === "a")!.aceitos, ["V1", "V9"], "sem repetir");
  assert.deepEqual([...aceitosDe(cs)].sort(), ["V1", "V9"]);
  assert.equal(grafo(cs).get("v_basico"), "adquirido");
  assert.ok(grafo(cs).has("m_basico"), "dominar vetores libera matrizes");
  const sem = excluirConversa(cs, "a");
  assert.equal(aceitosDe(sem).size, 0, "exercícios sumiram junto");
  assert.equal(grafo(sem).get("v_basico"), "a_estudar");
  assert.ok(!grafo(sem).has("m_basico"), "o grafo volta ao que era");
  // o mesmo exercício resolvido em outra conversa continua valendo enquanto ela existir
  const dupla = registrarAceito(registrarAceito(cs, "b", "V1"), "b", "V9");
  assert.equal(grafo(excluirConversa(dupla, "a")).get("v_basico"), "adquirido");
  assert.equal(registrarAceito(cs, "inexistente", "V2").flatMap((c) => c.aceitos ?? []).includes("V2"), false);
});
await t("notas: #tag liga ao assunto da conversa, [[ ]] liga a outro, o resto não liga nada", () => {
  // sem tag: guardada, mas sem ligação com o assunto da conversa
  assert.deepEqual(ligarNota("só uma anotação sobre vetores", conceitos, "v_basico").conceitos, []);
  // tag: liga ao assunto da conversa (e ele vem primeiro)
  assert.deepEqual(ligarNota("índices começam em 0 #indices", conceitos, "v_basico").conceitos, ["v_basico"]);
  // tag + [[assunto]]: a nota liga os dois assuntos
  const dupla = ligarNota("parecido com [[matrizes]] #ideia", conceitos, "v_basico");
  assert.deepEqual(dupla.conceitos, ["v_basico", "m_basico"]);
  // [[ ]] sozinho liga só ao citado; nome exato também vale
  assert.deepEqual(ligarNota("ver [[O que é uma matriz]]", conceitos, "v_basico").conceitos, ["m_basico"]);
  // citação desconhecida é avisada, não inventada
  assert.deepEqual(ligarNota("[[culinária]] #x", conceitos, "v_basico"), { conceitos: ["v_basico"], naoEncontrados: ["culinária"], tagSemAssunto: false });
  // tag sem nenhum assunto em conversa
  assert.equal(ligarNota("#x", conceitos, null).tagSemAssunto, true);
  // menção solta ao termo não liga (diferente da regra antiga)
  assert.deepEqual(ligarNota("falei de matrizes hoje", conceitos, null).conceitos, []);
});
await t("notas: agrupadas por tópico e assunto, na ordem do currículo", () => {
  const notas = [{ id: "1", conceitos: ["m_basico"] }, { id: "2", conceitos: ["v_basico", "m_basico"] }, { id: "3", conceitos: [] }, { id: "4", conceitos: ["v_basico"] }];
  const g = agruparNotas(notas, conceitos);
  assert.deepEqual(g.map((x) => x.topico), [conceitos.find((c) => c.id === "v_basico")!.modulo, conceitos.find((c) => c.id === "m_basico")!.modulo, "Sem tópico"]);
  assert.deepEqual(g[0].assuntos[0].notas.map((n) => n.id), ["2", "4"], "fica no primeiro assunto ligado");
  assert.deepEqual(g[1].assuntos[0].notas.map((n) => n.id), ["1"]);
  assert.equal(g[2].assuntos[0].id, null);
});
await t("markdown: #tag e [[ ]] só valem fora de código, e não confundem com títulos, links ou números", () => {
  assert.deepEqual(extrairTags("# Título\n\n## Outro\n#tag1 e #Tag2"), ["tag1", "tag2"], "título com espaço não é tag; tag vale sem espaço");
  assert.deepEqual(extrairTags("veja https://x.com/a#parte e item #1 e #12"), [], "âncora de link e número não são tags");
  assert.deepEqual(extrairTags("`#nao` e\n```\n#tambem-nao\n```\n#sim"), ["sim"], "código não vale");
  assert.deepEqual(extrairTags("- #lista\n> #citacao\nfim #a/b"), ["lista", "citacao", "a/b"]);
  assert.deepEqual(ligarNota("`[[matrizes]]` e depois #x", conceitos, "v_basico").conceitos, ["v_basico"], "[[ ]] em código não liga");
  assert.equal(transformarMarcacoes("ver [[Matrizes]] #ideia `#nao` [a](#ancora)"), "ver [Matrizes](wiki:Matrizes) [#ideia](tag:ideia) `#nao` [a](#ancora)");
});
await t("markdown: formatação por comando (negrito, itálico, listas, título) e desfazer repetindo", () => {
  const f = (txt: string, a: number, b: number, ac: Parameters<typeof formatar>[3]) => formatar(txt, a, b, ac);
  assert.deepEqual(f("um dois três", 3, 7, "negrito"), { texto: "um **dois** três", ini: 5, fim: 9 });
  assert.equal(f("um **dois** três", 5, 9, "negrito").texto, "um dois três", "repetir desfaz");
  assert.deepEqual(f("", 0, 0, "negrito"), { texto: "****", ini: 2, fim: 2 }, "sem seleção: marcadores com o cursor no meio");
  assert.equal(f("a *b* c", 3, 4, "italico").texto, "a b c");
  assert.equal(f("a **b** c", 4, 5, "italico").texto, "a ***b*** c", "itálico sobre negrito soma, não desfaz");
  assert.equal(f("x", 0, 1, "codigo").texto, "`x`");
  assert.equal(f("x", 0, 1, "tachado").texto, "~~x~~");
  assert.equal(f("selecionado", 0, 11, "link").texto, "[selecionado](url)");
  assert.equal(f("a\nb", 0, 3, "lista").texto, "- a\n- b");
  assert.equal(f("- a\n- b", 0, 7, "lista").texto, "a\nb", "tirar a lista");
  assert.equal(f("a\nb", 0, 3, "numerada").texto, "1. a\n2. b");
  assert.equal(f("a", 0, 1, "tarefa").texto, "- [ ] a");
  assert.equal(f("- a", 0, 3, "tarefa").texto, "- [ ] a", "lista vira tarefa");
  assert.equal(f("a", 0, 1, "citacao").texto, "> a");
  let tit = f("Título", 0, 6, "titulo"); assert.equal(tit.texto, "# Título");
  tit = f(tit.texto, 0, tit.texto.length, "titulo"); assert.equal(tit.texto, "## Título");
  tit = f(tit.texto, 0, tit.texto.length, "titulo"); tit = f(tit.texto, 0, tit.texto.length, "titulo"); assert.equal(tit.texto, "Título", "# ## ### e volta ao normal");
  assert.equal(f("código", 0, 6, "bloco").texto, "```\ncódigo\n```\n");
});
await t("markdown: Enter continua listas e tarefas, e sai da lista quando o item está vazio", () => {
  assert.deepEqual(continuarLista("- um", 4), { texto: "- um\n- ", ini: 7, fim: 7 });
  assert.equal(continuarLista("1. um", 5)!.texto, "1. um\n2. ");
  assert.equal(continuarLista("- [x] feito", 11)!.texto, "- [x] feito\n- [ ] ", "tarefa nova vem desmarcada");
  assert.equal(continuarLista("> frase", 7)!.texto, "> frase\n> ");
  assert.equal(continuarLista("  - recuado", 11)!.texto, "  - recuado\n  - ", "mantém o recuo");
  assert.equal(continuarLista("- um\n- ", 7)!.texto, "- um\n", "item vazio sai da lista");
  assert.equal(continuarLista("texto comum", 11), null);
  assert.equal(continuarLista("- um dois", 5), null, "cursor no meio da linha: Enter normal");
});
await t("markdown: baixar e importar .md (frontmatter no formato do Obsidian)", () => {
  const md = exportarMd({ titulo: "Índices: começo", criado_em: "2026-11-28T10:00:00.000Z", tags: ["indices", "ideia"], topicos: ["O que é um vetor"], corpo: "# Corpo\n\ntexto #indices  \n\n" });
  assert.equal(md, '---\ntitle: "Índices: começo"\ncreated: 2026-11-28T10:00:00.000Z\ntags: [indices, ideia]\ntopics: [O que é um vetor]\n---\n\n# Corpo\n\ntexto #indices\n');
  const volta = importarMd(md, "x.md");
  assert.equal(volta.titulo, "Índices: começo", "título com dois-pontos sobrevive");
  assert.equal(volta.corpo, "# Corpo\n\ntexto #indices\n\n#ideia\n", "só acrescenta a tag que faltava");
  assert.deepEqual(separarFrontmatter("---\ntags:\n  - a\n  - b\nautor: 'Ana'\n---\ncorpo").meta, { tags: ["a", "b"], autor: "Ana" });
  assert.deepEqual(separarFrontmatter("sem frontmatter"), { meta: {}, corpo: "sem frontmatter" });
  assert.deepEqual(importarMd("# Meu título\n\ntexto", "arquivo.md"), { titulo: "Meu título", corpo: "texto" }, "usa o # da primeira linha");
  assert.equal(importarMd("só texto", "Minha Nota.md").titulo, "Minha Nota", "senão, o nome do arquivo");
  assert.equal(importarMd("---\ntags: #a, b c\n---\nx", "n.md").corpo, "x\n\n#a #b #c\n");
  assert.equal(nomeDeArquivo('Aula 1/2: "vetores"?'), "Aula 1-2- -vetores--.md", "caracteres proibidos viram -");
  assert.equal(nomeDeArquivo("   "), "nota.md");
  assert.equal(validarArquivoMd("a.md", 100), null);
  assert.ok(validarArquivoMd("a.pdf", 100));
  assert.ok(validarArquivoMd("a.md", 300_000));
});
await t("conversas: migra mensagens antigas e acha a conversa de cada assunto", () => {
  assert.deepEqual(migrarMensagem({ id: "1", q: "vetores", alvo: "v_basico", em: 5 }), { id: "1", q: "vetores", em: 5, r: { tipo: "intro", c: "v_basico" } });
  assert.deepEqual(migrarMensagem({ id: "2", q: "x", alvo: null, em: 5 })?.r, { tipo: "nada" });
  assert.equal(migrarMensagem({ q: "sem id" }), null);
  const cs = [
    { id: "a", titulo: null, criada: 1, atualizada: 5, msgs: [msg("x", { tipo: "anim", c: "v_basico", i: 0 })] },
    { id: "b", titulo: null, criada: 2, atualizada: 3, msgs: [msg("y", { tipo: "intro", c: "v_basico" })] },
  ];
  assert.equal(conversaDoConceito(cs, "v_basico"), "b", "prefere onde o assunto foi introduzido");
  assert.equal(conversaDoConceito(cs, "m_basico"), null);
  assert.deepEqual([...topicosDe(cs)], ["v_basico"], "histórico de estudo vem das conversas, sem repetir");
  assert.equal(topicosDe([]).size, 0);
});
console.log(`${n} grupos de testes de domínio e casos de uso passaram`);
