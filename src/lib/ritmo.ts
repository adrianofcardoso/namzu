import type { Bloco } from "@/domain/resposta";

/**
 * Ritmo da resposta chegando: em vez de uma velocidade única, um cronograma com palavras de tempo proporcional ao tamanho,
 * variação leve entre elas e pausas em vírgulas, finais de frase, entre parágrafos e antes de caixas (animação, botão).
 * Assim respostas curtas não passam voando (mínimo MIN_MS) e as longas não cansam (máximo MAX_MS).
 */
export type Marca = { t: number; n: number };   // aos t ms, já podem aparecer n caracteres
export type Cronograma = { marcas: Marca[]; fim: number };

export const CPS = 110;            // velocidade base, em caracteres por segundo
const PAUSA_VIRGULA = 70;
const PAUSA_FRASE = 160;
const PAUSA_PARAGRAFO = 280;
const PAUSA_CAIXA = 380;          // antes de aparecer uma animação ou um botão
export const MIN_MS = 1200;       // respostas curtíssimas são esticadas até aqui, para não passarem voando
export const MAX_MS = 16000;

// variação determinística (sem Math.random): a mesma resposta sempre tem o mesmo ritmo
const ruido = (x: number) => { const s = Math.sin(x * 12.9898) * 43758.5453; return s - Math.floor(s); };

export function cronograma(bs: Bloco[], cps = CPS): Cronograma {
  const base = 1000 / cps;
  const marcas: Marca[] = [{ t: 0, n: 0 }];
  let t = 0, n = 0;
  for (const b of bs) {
    if (b.tipo !== "p") { t += PAUSA_CAIXA; n += 1; marcas.push({ t, n }); continue; }
    const ini = n;
    for (const palavra of b.texto.match(/\S+\s*/g) ?? []) {
      t += palavra.length * base * (0.75 + 0.5 * ruido(n + palavra.length));
      n += palavra.length;
      marcas.push({ t, n });
      const fimDaPalavra = palavra.trimEnd().slice(-1);
      if (/[.!?…]/.test(fimDaPalavra)) t += PAUSA_FRASE;
      else if (/[,;:]/.test(fimDaPalavra)) t += PAUSA_VIRGULA;
    }
    n = ini + b.texto.length;
    if (marcas[marcas.length - 1].n !== n) marcas.push({ t, n });
    t += PAUSA_PARAGRAFO;
  }
  const fim = marcas[marcas.length - 1].t;
  if (fim >= MIN_MS && fim <= MAX_MS) return { marcas, fim };
  const alvo = fim < MIN_MS ? MIN_MS : MAX_MS, f = fim > 0 ? alvo / fim : 1;
  return { marcas: marcas.map((m) => ({ ...m, t: m.t * f })), fim: fim > 0 ? alvo : 0 };
}
