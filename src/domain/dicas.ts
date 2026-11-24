import type { Conceito, Exercicio } from "@/content";

/**
 * "RAG guiado" do protótipo: recuperação em um banco curado (a aula e o erro comum do exercício),
 * escolhida pelo nível da dica e pelo tipo de falha. Sem LLM, sem custo.
 */
export function escolherDica(ex: Exercicio, c: Conceito, status: string | null, nivel: number): string {
  if (status === "TLE") return "Seu código não terminou. Algum laço pode estar sem fim: qual variável deveria mudar a cada volta?";
  if (nivel <= 1) return `Releia a aula: ${c.secoes[0].texto[0]}`;
  if (nivel === 2) return `Erro comum neste exercício: ${ex.erro_comum}.`;
  return `Escreva um exemplo pequeno à mão e use "Ver passo a passo" no primeiro teste que falhou. ${c.erros[0] ?? ""}`;
}
