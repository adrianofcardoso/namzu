/** Rastreamento bayesiano de conhecimento (BKT): atualização O(1) por tentativa. */
export const PARAMS = { pInit: 0.2, pLearn: 0.15, pGuess: 0.2, pSlip: 0.1 };

export function atualizarDominio(p: number, acertou: boolean, prm = PARAMS): number {
  const cond = acertou
    ? (p * (1 - prm.pSlip)) / (p * (1 - prm.pSlip) + (1 - p) * prm.pGuess)
    : (p * prm.pSlip) / (p * prm.pSlip + (1 - p) * (1 - prm.pGuess));
  return cond + (1 - cond) * prm.pLearn;
}
