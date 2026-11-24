import curr from "./curriculo.json";
import anims from "./animacoes.json";

export type Teste = { args: unknown[]; esperado: unknown; visivel: boolean };
export type Exercicio = {
  id: string; conceito: string; titulo: string; enunciado: string; funcao: string;
  parametros: string[]; codigo_inicial: string; erro_comum: string; testes: Teste[]; extra: string | null;
};
export type Secao = { titulo: string; texto: string[]; anim: number | null };
/** Um "conceito" é uma aula do currículo (vetores e matrizes). */
export type Conceito = {
  id: string; nome: string; modulo: string; pre_requisitos: string[]; resumo: string;
  secoes: Secao[]; erros: string[]; aliases: string; exercicios: string[];
};
export type Passo = { l: number; v: Record<string, unknown>; c?: boolean; o?: string; r?: unknown };
export type No = { id: number; t: "ini" | "proc" | "cond" | "io" | "ret"; l: string; line: number; x: number; y: number; w: number; h: number };
export type Aresta = { pts: number[][]; r: string };
export type Fluxo = { nos: No[]; arestas: Aresta[]; w: number; h: number };
export type Animacao = { id: string; titulo: string; codigo: string; passos: Passo[]; saida: string; fluxo: Fluxo };

export const conceitos = curr.conceitos as unknown as Conceito[];
export const exercicios = curr.exercicios as unknown as Exercicio[];
export const conceitoPorId = (id: string) => conceitos.find((c) => c.id === id);
export const exercicioPorId = (id: string) => exercicios.find((e) => e.id === id);
export const exerciciosDoConceito = (id: string) => exercicios.filter((e) => e.conceito === id);
export const animacoesDoConceito = (id: string): Animacao[] => (anims as unknown as Record<string, Animacao[]>)[id] ?? [];
