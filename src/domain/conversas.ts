/** Conversas do tutor: regras puras (sem React, sem navegador). O armazenamento fica em infra/conversasRepo.ts. */

/** O que o namzu responde, em forma compacta. O texto e as animações são remontados a partir da aula curada, então a resposta é sempre consistente com o conteúdo. */
export type Resp =
  | { tipo: "nada" }
  | { tipo: "ajuda" }
  | { tipo: "intro"; c: string; meta?: string }
  | { tipo: "secao"; c: string; i: number }
  | { tipo: "anim"; c: string; i: number }
  | { tipo: "erros"; c: string }
  | { tipo: "exerc"; c: string }
  | { tipo: "fim"; c: string };
/** Uma troca: o que a pessoa disse (q) e o que o namzu respondeu (r). */
export type Mensagem = { id: string; q: string; em: number; r: Resp };
/** aceitos: exercícios resolvidos (Submit aceito) dentro desta conversa. O progresso do aluno é a soma das conversas que existem: apagar uma conversa apaga o que foi resolvido nela. */
export type Conversa = { id: string; titulo: string | null; criada: number; atualizada: number; msgs: Mensagem[]; aceitos?: string[] };
export type Grupo = { rotulo: string; itens: Conversa[] };

export const TITULO_PADRAO = "Nova conversa";
export const MAX_CONVERSAS = 50;

export function titular(q: string): string {
  const t = q.replace(/\s+/g, " ").trim();
  if (!t) return TITULO_PADRAO;
  return t.length > 48 ? `${t.slice(0, 47).trimEnd()}…` : t;
}

/** Título mostrado: o que a pessoa escolheu, senão o da primeira pergunta, senão o padrão. */
export const tituloDe = (c: Conversa): string => c.titulo?.trim() || (c.msgs[0] ? titular(c.msgs[0].q) : TITULO_PADRAO);

export const ordenar = (cs: Conversa[]): Conversa[] => [...cs].sort((a, b) => b.atualizada - a.atualizada);

/** Cria uma conversa vazia. Mantém no máximo MAX_CONVERSAS, descartando as mais antigas. */
export function criar(cs: Conversa[], id: string, agora: number, titulo: string | null = null): Conversa[] {
  const nova: Conversa = { id, titulo: titulo?.trim() || null, criada: agora, atualizada: agora, msgs: [] };
  return ordenar([nova, ...cs]).slice(0, MAX_CONVERSAS);
}

export function adicionar(cs: Conversa[], id: string, m: Mensagem, agora: number): Conversa[] {
  return ordenar(cs.map((c) => (c.id === id ? { ...c, atualizada: agora, msgs: [...c.msgs, m] } : c)));
}

export const excluir = (cs: Conversa[], id: string): Conversa[] => cs.filter((c) => c.id !== id);

const inicioDoDia = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const DIA = 86_400_000;

/** Agrupa por recência (dia local): Hoje, Ontem, Últimos 7 dias, Mais antigas. Grupos vazios não aparecem. */
export function agrupar(cs: Conversa[], agora: number): Grupo[] {
  const hoje = inicioDoDia(agora);
  const faixas: { rotulo: string; ok: (t: number) => boolean }[] = [
    { rotulo: "Hoje", ok: (t) => t >= hoje },
    { rotulo: "Ontem", ok: (t) => t >= hoje - DIA && t < hoje },
    { rotulo: "Últimos 7 dias", ok: (t) => t >= hoje - 7 * DIA && t < hoje - DIA },
    { rotulo: "Mais antigas", ok: (t) => t < hoje - 7 * DIA },
  ];
  const ord = ordenar(cs);
  return faixas.map((f) => ({ rotulo: f.rotulo, itens: ord.filter((c) => f.ok(c.atualizada)) })).filter((g) => g.itens.length > 0);
}

/** Aceita mensagens salvas por versões anteriores ({ q, alvo }) e descarta o que não tem forma de mensagem. */
export function migrarMensagem(m: unknown): Mensagem | null {
  const x = m as { id?: unknown; q?: unknown; em?: unknown; r?: Resp; alvo?: string | null } | null;
  if (!x || typeof x.id !== "string" || typeof x.q !== "string") return null;
  const em = typeof x.em === "number" ? x.em : 0;
  if (x.r && typeof x.r === "object" && "tipo" in x.r) return { id: x.id, q: x.q, em, r: x.r };
  return { id: x.id, q: x.q, em, r: x.alvo ? { tipo: "intro", c: x.alvo } : { tipo: "nada" } };
}

/** Conversa onde o assunto foi explicado: prefere onde ele foi introduzido; entre iguais, a mais recente. */
export function conversaDoConceito(cs: Conversa[], id: string): string | null {
  let melhor: Conversa | null = null, melhorIntro = false;
  for (const c of ordenar(cs)) {
    if (!c.msgs.some((m) => "c" in m.r && m.r.c === id)) continue;
    const intro = c.msgs.some((m) => m.r.tipo === "intro" && m.r.c === id);
    if (!melhor || (intro && !melhorIntro)) { melhor = c; melhorIntro = intro; }
  }
  return melhor?.id ?? null;
}

/** Assuntos que apareceram em alguma conversa. Serve para recuperar o histórico de estudo de conversas antigas. */
export const topicosDe = (cs: Conversa[]): Set<string> => new Set(cs.flatMap((c) => c.msgs.flatMap((m) => ("c" in m.r ? [m.r.c] : []))));

/** Exercícios resolvidos em qualquer conversa que ainda exista. */
export const aceitosDe = (cs: Conversa[]): Set<string> => new Set(cs.flatMap((c) => c.aceitos ?? []));

/** Marca um exercício como resolvido dentro de uma conversa (sem repetir). */
export const registrarAceito = (cs: Conversa[], convId: string, exercicioId: string): Conversa[] =>
  cs.map((c) => (c.id === convId && !(c.aceitos ?? []).includes(exercicioId) ? { ...c, aceitos: [...(c.aceitos ?? []), exercicioId] } : c));
