export const CATEGORIAS = [
  { id: "sugestao", rotulo: "Sugestão" }, { id: "bug", rotulo: "Algo não funcionou" },
  { id: "conteudo", rotulo: "Conteúdo e explicações" }, { id: "elogio", rotulo: "O que funcionou bem" },
] as const;

export type FeedbackIn = { categoria: string; nota: number; mensagem: string; pagina: string };

export function validarFeedback(i: FeedbackIn): string | null {
  if (!CATEGORIAS.some((c) => c.id === i.categoria)) return "Escolha uma categoria.";
  if (!Number.isInteger(i.nota) || i.nota < 1 || i.nota > 5) return "Dê uma nota de 1 a 5.";
  const m = i.mensagem.trim();
  if (m.length < 5) return "Conte um pouco mais (pelo menos 5 caracteres).";
  if (m.length > 2000) return "A mensagem pode ter no máximo 2000 caracteres.";
  return null;
}
