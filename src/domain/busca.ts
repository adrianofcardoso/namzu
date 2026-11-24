import { conceitos, type Conceito } from "@/content";
import type { EstadoConceito } from "./grafo";

const regex = (c: Conceito) => new RegExp(c.aliases.split("~").join("|"), "i");

/** "RAG guiado" do protótipo: recupera a aula do catálogo curado cujo termo casa mais longamente com o texto. Sem LLM. */
export function acharConceito(texto: string): string | null {
  let melhor: string | null = null, tam = 0;
  for (const c of conceitos) {
    const m = texto.match(regex(c));
    if (m && m[0].length > tam) { melhor = c.id; tam = m[0].length; }
  }
  return melhor;
}

/** Aulas que faltam (em ordem de estudo) até o alvo, ignorando as já adquiridas. */
export function caminho(alvo: string, adquiridos: Set<string>): string[] {
  const vistos = new Set<string>(), saida: string[] = [];
  const visita = (id: string) => {
    if (vistos.has(id)) return;
    vistos.add(id);
    const c = conceitos.find((x) => x.id === id);
    c?.pre_requisitos.forEach(visita);
    if (!adquiridos.has(id)) saida.push(id);
  };
  visita(alvo);
  return saida;
}

export type Plano = { alvo: string; caminho: string[]; primeiro: string | null };

export function planejar(texto: string, estados: Map<string, EstadoConceito>): Plano | null {
  const alvo = acharConceito(texto);
  if (!alvo) return null;
  const adq = new Set([...estados.entries()].filter(([, e]) => e === "adquirido").map(([id]) => id));
  const cam = caminho(alvo, adq);
  return { alvo, caminho: cam, primeiro: cam[0] ?? null };
}
