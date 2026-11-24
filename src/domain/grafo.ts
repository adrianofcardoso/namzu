import type { Conceito, Exercicio } from "@/content";

export type EstadoConceito = "adquirido" | "em_progresso" | "a_estudar";

/**
 * Grafo progressivo: só aparecem conceitos cujos pré-requisitos estão todos adquiridos.
 * Adquirido = todos os exercícios do conceito com Submit aceito. Custo O(conceitos + exercícios).
 */
export function calcularGrafo(
  conceitos: Conceito[], exercicios: Exercicio[], aceitos: Set<string>, tocados: Set<string>,
): Map<string, EstadoConceito> {
  const porConceito = new Map<string, string[]>();
  for (const e of exercicios) porConceito.set(e.conceito, [...(porConceito.get(e.conceito) ?? []), e.id]);
  const adquiridos = new Set<string>();
  for (const c of conceitos) {
    const ids = porConceito.get(c.id) ?? [];
    if (ids.length > 0 && ids.every((i) => aceitos.has(i))) adquiridos.add(c.id);
  }
  const saida = new Map<string, EstadoConceito>();
  for (const c of conceitos) {
    if (adquiridos.has(c.id)) { saida.set(c.id, "adquirido"); continue; }
    if (!c.pre_requisitos.every((p) => adquiridos.has(p))) continue; // ainda escondido
    const ids = porConceito.get(c.id) ?? [];
    saida.set(c.id, ids.some((i) => aceitos.has(i)) || tocados.has(c.id) ? "em_progresso" : "a_estudar");
  }
  return saida;
}
