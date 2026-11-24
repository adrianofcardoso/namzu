import type { Conceito } from "@/content";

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
