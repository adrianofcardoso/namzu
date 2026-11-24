import type { Fluxo, Passo } from "@/content";

export type Caso = { ok: boolean; saida: string; erro?: string };
export type Veredito = { status: "AC" | "WA" | "RE" | "TLE"; mensagem: string; casos: Caso[]; extra_ok: boolean; stdout: string };
export type Rastro = { passos: Passo[]; fluxo: Fluxo | null; saida: string; erro: string | null; truncado: boolean };
type CargaJulgar = { codigo: string; funcao: string; casos: { args: unknown[]; esperado: unknown }[]; extra: string | null };

let worker: Worker | null = null;
let pronto: Promise<void> | null = null;
let seq = 0;

function iniciar() {
  const w = new Worker("/pyodide-worker.js", { type: "module" });
  worker = w;
  pronto = new Promise<void>((resolve, reject) => {
    const h = (e: MessageEvent) => {
      if (e.data.tipo === "pronto") { w.removeEventListener("message", h); resolve(); }
      else if (e.data.tipo === "falha") reject(new Error(e.data.mensagem));
    };
    w.addEventListener("message", h);
  });
}

/** Começa a baixar o Python em segundo plano (chame ao abrir a página de prática). */
export function aquecer(): Promise<void> {
  if (!worker) iniciar();
  return pronto!;
}

function chamar<T>(tipo: "julgar" | "tracear", carga: unknown, vazio: T): Promise<T> {
  return aquecer().then(() => new Promise<T>((resolve) => {
    const w = worker!, id = ++seq;
    const t = setTimeout(() => { w.terminate(); worker = null; pronto = null; resolve(vazio); }, 15000);
    const h = (e: MessageEvent) => {
      if (e.data.tipo === "resultado" && e.data.id === id) { clearTimeout(t); w.removeEventListener("message", h); resolve(e.data.v as T); }
    };
    w.addEventListener("message", h);
    w.postMessage({ tipo, id, carga });
  }));
}

/** O juiz já corta laços infinitos por contagem de linhas; o timer é a segunda barreira. */
export const julgar = (carga: CargaJulgar) =>
  chamar<Veredito>("julgar", carga, { status: "TLE", mensagem: "Seu código demorou demais e foi interrompido.", casos: [], extra_ok: true, stdout: "" });

export const tracear = (codigo: string, chamada: string | null) =>
  chamar<Rastro>("tracear", { codigo, chamada }, { passos: [], fluxo: null, saida: "", erro: "O rastreamento demorou demais.", truncado: false });
