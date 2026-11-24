// Garante que o rastreador do navegador (Pyodide) produz EXATAMENTE o que foi gerado no build (Python nativo).
import { loadPyodide } from "pyodide";
import { readFileSync } from "node:fs";
const anims = JSON.parse(readFileSync("src/content/animacoes.json", "utf-8"));
const py = await loadPyodide();
py.runPython(readFileSync("public/harness.py", "utf-8"));
py.globals.set("_tsrc", readFileSync("public/tracer.py", "utf-8"));
py.runPython("import types, sys\n_m = types.ModuleType('tracer')\nexec(_tsrc, _m.__dict__)\nsys.modules['tracer'] = _m");
const rodar = (carga) => { py.globals.set("_e", JSON.stringify(carga)); return JSON.parse(py.runPython("rastrear_json(_e)")); };
let ok = 0, falhas = 0;
for (const lista of Object.values(anims)) for (const a of lista) {
  const r = rodar({ codigo: a.codigo, chamada: null });
  const igual = JSON.stringify(r.passos) === JSON.stringify(a.passos) && JSON.stringify(r.fluxo) === JSON.stringify(a.fluxo) && r.saida === a.saida;
  if (igual) ok++; else { falhas++; console.log("DIFERENTE:", a.id); }
}
// rastreio de uma função do aluno (usado no botão "Ver passo a passo")
const f = rodar({ codigo: "def soma_vetor(v):\n    total = 0\n    for x in v:\n        total += x\n    return total", chamada: "soma_vetor([3, 1, 2])" });
const ultimo = f.passos[f.passos.length - 1];
if (!(f.passos.length === 10 && f.passos[0].l === 1 && ultimo.r === 6 && f.fluxo && !f.erro)) { falhas++; console.log("RASTREIO DE FUNÇÃO INESPERADO", f.passos.length, ultimo); }
// erro de sintaxe e erro de execução não podem quebrar
const s = rodar({ codigo: "def f(v)\n    return v", chamada: "f([1])" });
const e = rodar({ codigo: "def f(v):\n    return v[5]", chamada: "f([1])" });
if (!s.erro || s.passos.length !== 0 || !e.erro || !/IndexError/.test(e.erro)) { falhas++; console.log("ERROS NÃO TRATADOS", s.erro, e.erro); }
// laço infinito é cortado no limite de passos
const inf = rodar({ codigo: "def f():\n    while True:\n        pass\n", chamada: "f()" });
if (!inf.truncado) { falhas++; console.log("LAÇO INFINITO NÃO CORTADO"); }
console.log(`animações idênticas ao build: ${ok}/${Object.values(anims).flat().length} | falhas: ${falhas}`);
process.exit(falhas ? 1 : 0);
