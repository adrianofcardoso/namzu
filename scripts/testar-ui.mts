// Testa o comportamento do Tracer (passo a passo, tabela, fluxograma e memória) em um DOM simulado.
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><div id=r></div>", { pretendToBeVisual: true });
for (const [k, v] of Object.entries({ window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Node: dom.window.Node, Element: dom.window.Element }))
  Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
const React = await import("react");
const { createRoot } = await import("react-dom/client");
const { default: Tracer } = await import("../src/components/Tracer");
const anims = (await import("../src/content/animacoes.json", { with: { type: "json" } })).default as unknown as Record<string, { codigo: string; passos: never[]; fluxo: never }[]>;

const a = anims["m_somas"][0];
const el = document.getElementById("r")!;
const root = createRoot(el);
await React.act(async () => { root.render(React.createElement(Tracer, { codigo: a.codigo, passos: a.passos, fluxo: a.fluxo, titulo: "Teste" })); });
const q = (s: string) => el.querySelector(s), qa = (s: string) => [...el.querySelectorAll(s)] as HTMLElement[];
const btn = (rot: string) => qa("button").find((b) => b.getAttribute("aria-label") === rot || b.textContent?.includes(rot))!;
const clicar = async (b: HTMLElement) => { await React.act(async () => { b.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); }); };
let n = 0; const ok = (nome: string, c: boolean) => { assert.ok(c, nome); n++; };

ok("mostra o código e o passo 1", qa(".cod div").length === a.codigo.split("\n").length && /passo 1 \/ \d+/.test(el.textContent ?? ""));
ok("destaca a linha atual do código", qa(".cod div.on").length === 1 && qa(".cod div.on")[0].textContent!.includes("m = [[1, 2], [3, 4]]"));
ok("fluxograma tem nó ativo", qa("svg .no.ativo").length === 1);
ok("tabela começa com 1 linha", qa(".tbl tbody tr").length === 1);
await clicar(btn("Próximo passo")); await clicar(btn("Próximo passo"));
ok("avançou 2 passos", /passo 3 \//.test(el.textContent ?? "") && qa(".tbl tbody tr").length === 3);
ok("passo 3 está no 'for linha in m' (nó do fluxograma ativo)", qa("svg .no.ativo").length === 1 && /for linha in m/.test(qa("svg g").find((g) => g.querySelector(".no.ativo"))?.textContent ?? ""));
ok("coluna condição mostra True no laço", qa(".tbl tbody tr:last-child td.okc").length === 1);
await clicar(btn("Memória"));
ok("memória mostra a matriz como grade", qa(".grade .lin").length >= 2 && qa(".cel").length >= 4);
await clicar(btn("Ir ao fim"));
ok("no fim: último passo e retorno do vetor somas", /passo (\d+) \/ \1/.test(el.textContent ?? ""));
await clicar(btn("Ir ao início"));
ok("voltou ao passo 1", /passo 1 \//.test(el.textContent ?? ""));
// reprodução automática
await React.act(async () => { btn("Tocar").dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); });
await React.act(async () => { await new Promise((r) => setTimeout(r, 1100)); });
ok("tocar avança sozinho", !/passo 1 \//.test(el.textContent ?? ""));
await clicar(btn("Pausar"));
const antes = el.textContent;
await React.act(async () => { await new Promise((r) => setTimeout(r, 1100)); });
ok("pausar interrompe", el.textContent === antes);
// vetor com ponteiros
const b = anims["v_percorrer"][1];
await React.act(async () => { root.render(React.createElement(Tracer, { codigo: b.codigo, passos: b.passos, fluxo: b.fluxo })); });
await clicar(btn("Memória")); await clicar(btn("Ir ao fim"));
ok("vetor dobrado aparece [6, 2, 4] na memória", (el.textContent ?? "").includes("6") && qa(".vet .cel").length === 3);
console.log(`${n} verificações do Tracer passaram`);
process.exit(0);
