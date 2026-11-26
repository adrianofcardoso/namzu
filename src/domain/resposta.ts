import { animacoesDoConceito, conceitoPorId, type Conceito } from "@/content";
import type { Resp } from "./conversas";

/** Resposta do tutor como lista de blocos. Sem LLM: o texto vem da aula curada, então a mesma resposta sai sempre igual. */
export type Bloco =
  | { tipo: "p"; texto: string; forte?: boolean; sub?: boolean }
  | { tipo: "anim"; c: string; i: number }
  | { tipo: "botao"; c: string; rotulo: string };

const SEM_ASSUNTO = "Ainda não tenho esse assunto. Neste primeiro MVP eu cubro vetores e matrizes e seus fundamentos. Tente “vetores”, “percorrer um vetor”, “matrizes” ou “transposta”.";
const AJUDA = "Não consegui ligar isso a um tópico do conteúdo. Posso continuar a explicação, mostrar uma animação, abrir exercícios ou começar outro assunto, como vetores e matrizes.";

const p = (texto: string): Bloco => ({ tipo: "p", texto });
const forte = (texto: string): Bloco => ({ tipo: "p", texto, forte: true });
const sub = (texto: string): Bloco => ({ tipo: "p", texto, sub: true });

/** A animação da seção, quando existe, já vem junto do texto (em uma caixa que pode ser fechada). */
const animDaSecao = (c: string, i: number | null): Bloco[] => (i === null ? [] : [{ tipo: "anim", c, i }]);

function pergunta(c: Conceito, i: number): string {
  const prox = c.secoes[i + 1];
  return prox
    ? `Posso continuar com “${prox.titulo}”? Se preferir, peça para ver isso animado, vá direto aos exercícios ou pergunte o que quiser sobre ${c.nome.toLowerCase()}.`
    : `Essa foi a última parte de “${c.nome}”. Quer ver animado, fazer os exercícios ou fechar esta aula?`;
}

export function montarResposta(r: Resp): Bloco[] {
  if (r.tipo === "nada") return [p(SEM_ASSUNTO)];
  if (r.tipo === "ajuda") return [p(AJUDA)];
  const c = conceitoPorId(r.c);
  if (!c) return [p(AJUDA)];
  switch (r.tipo) {
    case "intro": {
      const s = c.secoes[0], meta = r.meta && r.meta !== r.c ? conceitoPorId(r.meta) : undefined;
      return [
        ...(meta ? [p(`Para chegar em “${meta.nome}”, primeiro vamos entender “${c.nome}”.`)] : []),
        forte(c.nome), sub(s.titulo), ...s.texto.map(p), ...animDaSecao(r.c, s.anim), p(pergunta(c, 0)),
      ];
    }
    case "secao": {
      const s = c.secoes[r.i];
      return s ? [forte(s.titulo), ...s.texto.map(p), ...animDaSecao(r.c, s.anim), p(pergunta(c, r.i))] : [p(AJUDA)];
    }
    case "anim": {
      const a = animacoesDoConceito(r.c)[r.i];
      if (!a) return [p(AJUDA)];
      return [p(`Veja isso rodando: ${a.titulo}.`), { tipo: "anim", c: r.c, i: r.i },
        p("Use os botões para avançar passo a passo e acompanhar o que acontece na memória. Quando quiser, continuo a explicação ou sugiro o próximo tópico.")];
    }
    case "erros":
      return [forte("Erros comuns"), ...c.erros.map((e) => p(`Erro comum: ${e}`))];
    case "exerc":
      return [p(`Abri os exercícios de “${c.nome}” no painel ao lado. Resolva com Check e Submit; quando você dominar todos, o grafo libera os próximos assuntos.`),
        { tipo: "botao", c: r.c, rotulo: "Abrir exercícios" }];
    case "fim":
      return [forte(`Terminamos “${c.nome}”`), ...c.erros.map((e) => p(`Erro comum: ${e}`)), p("Quer praticar agora ou seguir para o próximo tópico?")];
  }
}

/** Caracteres que a animação precisa revelar; blocos sem texto (animação, botão) contam 1 para aparecerem em ordem. */
export const totalCaracteres = (bs: Bloco[]): number => bs.reduce((s, b) => s + (b.tipo === "p" ? b.texto.length : 1), 0);

export const textoPlano = (bs: Bloco[]): string =>
  bs.map((b) => (b.tipo === "p" ? b.texto : b.tipo === "anim" ? "Animação passo a passo." : b.rotulo)).join(" ");
