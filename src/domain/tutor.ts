import { animacoesDoConceito, conceitoPorId, conceitos } from "@/content";
import { acharConceito, caminho } from "./busca";
import type { Mensagem, Resp } from "./conversas";

/**
 * O "tutor" do namzu: decide a próxima resposta a partir do que a pessoa escreveu e do ponto em que a conversa está.
 * Sem LLM: o conteúdo é curado e a conversa avança em passos pequenos, pedidos pela própria pessoa.
 */
export type Sugestao = { rotulo: string; q: string; r: Resp };
type Visto = { secoes: Set<number>; anims: Set<number> };
/** meta: o assunto que a pessoa realmente pediu, quando a conversa começou por um pré-requisito. */
export type Foco = { c: string; visto: Visto; ultima: Resp; meta?: string };

export const SUGESTOES_INICIAIS = ["Quero aprender vetores", "Quero aprender matrizes", "Como achar o maior elemento de um vetor?", "Quero entender a transposta"];

const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const PROX_TOPICO = /(proximo|outro|novo) (topico|assunto|conceito|tema)|pular (para|esse|este|essa|isso)/;
const EXERCICIOS = /(exercicio|praticar|pratica|treinar|questao|questoes|desafio)/;
const ANIMAR = /(animad|animacao|animar|fluxograma|visualiz|rodando|passo a passo|simul|mostr(e|ar|a)\b|demonstr)/;
const ERROS = /(erro comum|erros comuns|armadilha|pegadinha)/;
const CONTINUAR = /^((sim|s|ok|okay|claro|pode|pode ser|vamos|bora|mais)\b|(continu|avanc|proxim|segu|prossig)\w*)/;

const nSecoes = (c: string) => conceitoPorId(c)?.secoes.length ?? 0;

/** Conceito em foco: o da última resposta que tratou de um assunto, e o que já foi mostrado dele. */
export function foco(msgs: Mensagem[]): Foco | null {
  const vistos = new Map<string, Visto>();
  let atual: string | null = null, ultima: Resp | null = null, meta: string | undefined;
  for (const { r } of msgs) {
    if (!("c" in r)) continue;
    atual = r.c; ultima = r;
    const v = vistos.get(r.c) ?? { secoes: new Set<number>(), anims: new Set<number>() };
    vistos.set(r.c, v);
    if (r.tipo === "intro") { v.secoes.add(0); meta = r.meta; }
    if (r.tipo === "secao") v.secoes.add(r.i);
    if (r.tipo === "anim") v.anims.add(r.i);
    // A animação de uma seção aparece junto com ela, então já conta como vista.
    const daSecao = conceitoPorId(r.c)?.secoes[r.tipo === "intro" ? 0 : r.tipo === "secao" ? r.i : -1]?.anim;
    if (typeof daSecao === "number") v.anims.add(daSecao);
  }
  return atual && ultima ? { c: atual, visto: vistos.get(atual)!, ultima, meta } : null;
}

const proxSecao = (f: Foco) => (f.visto.secoes.size === 0 ? 0 : Math.max(...f.visto.secoes) + 1);

/** Próximo assunto liberado depois de c: primeiro o que a pessoa pediu (meta), depois os que dependem de c. */
export function proximoTopico(c: string, adquiridos: Set<string>, meta?: string): string | null {
  const com = new Set(adquiridos).add(c);
  const m = meta && meta !== c && !adquiridos.has(meta) ? conceitoPorId(meta) : undefined;
  if (m && m.pre_requisitos.every((p) => com.has(p))) return m.id;
  const livres = conceitos.filter((x) => x.id !== c && !adquiridos.has(x.id) && x.pre_requisitos.every((p) => com.has(p)));
  return (livres.find((x) => x.pre_requisitos.includes(c)) ?? livres[0])?.id ?? null;
}

/** Começa um assunto; se faltarem pré-requisitos, começa pelo primeiro e guarda o alvo (meta). */
export function comecarConceito(c: string, adquiridos: Set<string>): Resp {
  const primeiro = caminho(c, adquiridos)[0];
  return primeiro && primeiro !== c ? { tipo: "intro", c: primeiro, meta: c } : { tipo: "intro", c };
}

function animacaoSeguinte(c: string, f: Foco | null): number {
  const total = animacoesDoConceito(c).length;
  if (!f || f.c !== c || total === 0) return 0;
  const livre = Array.from({ length: total }, (_, k) => k).find((k) => !f.visto.anims.has(k));
  return livre ?? 0;
}

/** Interpreta o que a pessoa escreveu. Frases soltas sem assunto reconhecido não viram resposta inventada. */
export function decidir(texto: string, msgs: Mensagem[], adquiridos: Set<string>): Resp {
  const t = norm(texto), f = foco(msgs), mencionado = acharConceito(texto);
  // Se faltam pré-requisitos, qualquer pedido sobre o assunto começa pelo primeiro deles.
  const sobre = (c: string, fazer: (c: string) => Resp): Resp => {
    const primeiro = caminho(c, adquiridos)[0];
    return primeiro && primeiro !== c ? { tipo: "intro", c: primeiro, meta: c } : fazer(c);
  };
  if (PROX_TOPICO.test(t)) {
    const n = f ? proximoTopico(f.c, adquiridos, f.meta) : null;
    // Seguir adiante assume que o assunto atual será praticado; o grafo só muda quando os exercícios forem aceitos.
    return n && f ? comecarConceito(n, new Set(adquiridos).add(f.c)) : { tipo: "ajuda" };
  }
  const c = mencionado ?? f?.c ?? null;
  if (EXERCICIOS.test(t)) return c ? sobre(c, (x) => ({ tipo: "exerc", c: x })) : { tipo: "ajuda" };
  if (ANIMAR.test(t)) return c ? sobre(c, (x) => ({ tipo: "anim", c: x, i: animacaoSeguinte(x, f) })) : { tipo: "ajuda" };
  if (ERROS.test(t)) return c ? sobre(c, (x) => ({ tipo: "erros", c: x })) : { tipo: "ajuda" };
  if (CONTINUAR.test(t) && !mencionado) {
    if (!f) return { tipo: "ajuda" };
    const i = proxSecao(f);
    return i < nSecoes(f.c) ? { tipo: "secao", c: f.c, i } : { tipo: "fim", c: f.c };
  }
  if (mencionado) return comecarConceito(mencionado, adquiridos);
  return f ? { tipo: "ajuda" } : { tipo: "nada" };
}

/** Atalhos de próximo passo, mostrados sob a última resposta. Clicar é o mesmo que escrever. */
export function sugestoes(msgs: Mensagem[], adquiridos: Set<string>): Sugestao[] {
  const f = foco(msgs);
  if (!f) return SUGESTOES_INICIAIS.map((q) => ({ rotulo: q, q, r: decidir(q, msgs, adquiridos) }));
  const c = conceitoPorId(f.c)!;
  const i = proxSecao(f), sec = c.secoes[i], out: Sugestao[] = [];
  const u = f.ultima;
  if (sec) out.push({ rotulo: `Continuar: ${sec.titulo}`, q: "Continuar", r: { tipo: "secao", c: f.c, i } });
  else if (u.tipo !== "fim") out.push({ rotulo: "Fechar esta aula", q: "Fechar esta aula", r: { tipo: "fim", c: f.c } });
  // As animações vêm junto de cada seção. Só ao terminar a aula se oferece rever.
  if (!sec && animacoesDoConceito(f.c).length > 0) out.push({ rotulo: "Rever a animação", q: "Mostrar animado", r: { tipo: "anim", c: f.c, i: 0 } });
  out.push({ rotulo: "Fazer exercícios", q: "Fazer exercícios", r: { tipo: "exerc", c: f.c } });
  const prox = !sec || u.tipo === "anim" || u.tipo === "fim" ? proximoTopico(f.c, adquiridos, f.meta) : null;
  if (prox) out.push({ rotulo: `Próximo tópico: ${conceitoPorId(prox)?.nome}`, q: "Próximo tópico", r: comecarConceito(prox, new Set(adquiridos).add(f.c)) });
  return out.slice(0, 4);
}
