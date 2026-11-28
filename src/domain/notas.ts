import type { Conceito } from "@/content";
import { acharConceito } from "./busca";

export function extrairTags(texto: string): string[] {
  const tags = (texto.match(/#[\p{L}\d_-]+/gu) ?? []).map((t) => t.slice(1).toLowerCase());
  return [...new Set(tags)];
}

const regex = (c: Conceito) => new RegExp(c.aliases.split("~").join("|"), "i");

/** Liga a nota às aulas: aula atual, [[wikilinks]] e menções a termos do catálogo. */
export function ligarConceitos(texto: string, conceitos: Conceito[], atual?: string | null): string[] {
  const ids = new Set<string>();
  if (atual) ids.add(atual);
  for (const w of texto.matchAll(/\[\[([^\]]+)\]\]/g)) {
    const k = w[1].trim().toLowerCase();
    for (const c of conceitos) if (c.nome.toLowerCase() === k || regex(c).test(k)) ids.add(c.id);
  }
  for (const c of conceitos) if (regex(c).test(texto)) ids.add(c.id);
  return [...ids];
}

export type LigacaoNota = {
  /** Assuntos a que a nota fica ligada no grafo. O primeiro é o assunto da conversa (quando há tag). */
  conceitos: string[];
  /** Textos entre [[ ]] que não correspondem a nenhum assunto. */
  naoEncontrados: string[];
  /** Há #tag mas não há assunto em conversa para ligar. */
  tagSemAssunto: boolean;
};

/**
 * Regra de ligação da nota ao grafo:
 * - #tag liga a nota ao assunto que está em conversa (o "nó pai");
 * - [[assunto]] liga a nota também a esse outro assunto, estudado ou não;
 * - sem tag e sem [[ ]], a nota fica guardada, mas não aparece ligada a nada.
 * Menções soltas a termos não ligam nada: só o que a pessoa marca.
 */
export function ligarNota(texto: string, conceitos: Conceito[], atual: string | null): LigacaoNota {
  const tags = extrairTags(texto);
  const ids = new Set<string>();
  if (atual && tags.length > 0) ids.add(atual);
  const naoEncontrados: string[] = [];
  for (const w of texto.matchAll(/\[\[([^\]]+)\]\]/g)) {
    const k = w[1].trim();
    if (!k) continue;
    const exato = conceitos.find((c) => c.nome.toLowerCase() === k.toLowerCase())?.id;
    const id = exato ?? acharConceito(k);
    if (id) ids.add(id); else naoEncontrados.push(k);
  }
  return { conceitos: [...ids], naoEncontrados, tagSemAssunto: tags.length > 0 && !atual };
}

export type GrupoNotas<T> = { topico: string; assuntos: { id: string | null; nome: string; notas: T[] }[] };

/** Agrupa notas por tópico (módulo) e assunto (conceito), na ordem do currículo. A nota fica no primeiro assunto a que está ligada. */
export function agruparNotas<T extends { conceitos: string[] }>(notas: T[], conceitos: Conceito[]): GrupoNotas<T>[] {
  const porAssunto = new Map<string | null, T[]>();
  for (const n of notas) {
    const id = n.conceitos.find((c) => conceitos.some((x) => x.id === c)) ?? null;
    porAssunto.set(id, [...(porAssunto.get(id) ?? []), n]);
  }
  const grupos: GrupoNotas<T>[] = [];
  for (const c of conceitos) {
    const lista = porAssunto.get(c.id);
    if (!lista) continue;
    let g = grupos.find((x) => x.topico === c.modulo);
    if (!g) { g = { topico: c.modulo, assuntos: [] }; grupos.push(g); }
    g.assuntos.push({ id: c.id, nome: c.nome, notas: lista });
  }
  const soltas = porAssunto.get(null);
  if (soltas) grupos.push({ topico: "Sem tópico", assuntos: [{ id: null, nome: "Notas soltas", notas: soltas }] });
  return grupos;
}
