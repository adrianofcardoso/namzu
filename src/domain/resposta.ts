import { conceitoPorId } from "@/content";
import { caminho } from "./busca";

/** Resposta do tutor como lista de blocos. Sem LLM: o texto vem da aula curada, então a mesma pergunta dá a mesma resposta. */
export type Bloco =
  | { tipo: "p"; texto: string; forte?: boolean }
  | { tipo: "passo"; id: string; nome: string; alvo: boolean }
  | { tipo: "acao"; href: string; rotulo: string };

const SEM_ASSUNTO = "Ainda não tenho esse assunto. Neste primeiro MVP eu cubro vetores e matrizes e seus fundamentos. Tente “vetores”, “percorrer um vetor”, “matrizes” ou “transposta”.";

export function montarResposta(alvo: string | null, adquiridos: Set<string>): Bloco[] {
  const c = alvo ? conceitoPorId(alvo) : undefined;
  if (!alvo || !c) return [{ tipo: "p", texto: SEM_ASSUNTO }];
  const cam = caminho(alvo, adquiridos);
  const blocos: Bloco[] = [{ tipo: "p", forte: true, texto: `Plano de estudo: ${c.nome}` }];
  const explicacao = c.secoes[0]?.texto[0];
  if (explicacao) blocos.push({ tipo: "p", texto: explicacao });
  if (c.erros[0]) blocos.push({ tipo: "p", texto: `Erro comum: ${c.erros[0]}` });
  if (cam.length === 0) {
    blocos.push({ tipo: "p", texto: "Você já domina este assunto." }, { tipo: "acao", href: `/aula/${alvo}`, rotulo: "Revisar a aula" });
    return blocos;
  }
  blocos.push({ tipo: "p", texto: cam.length > 1 ? "Para chegar lá, o caminho é:" : "Este é o próximo passo:" });
  for (const id of cam) blocos.push({ tipo: "passo", id, nome: conceitoPorId(id)?.nome ?? id, alvo: id === alvo });
  blocos.push({ tipo: "acao", href: `/aula/${cam[0]}`, rotulo: `Começar: ${conceitoPorId(cam[0])?.nome ?? cam[0]}` });
  return blocos;
}

/** Quantos caracteres a animação precisa revelar (a ação final não conta: ela aparece quando o texto termina). */
export const totalCaracteres = (bs: Bloco[]): number => bs.reduce((s, b) => s + (b.tipo === "p" ? b.texto.length : b.tipo === "passo" ? b.nome.length : 0), 0);

export const textoPlano = (bs: Bloco[]): string => bs.map((b) => (b.tipo === "p" ? b.texto : b.tipo === "passo" ? b.nome : b.rotulo)).join(" ");
