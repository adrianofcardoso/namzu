// Valida o juiz com Pyodide de verdade: gabaritos devem dar AC e os erros típicos (mutantes) não.
import { loadPyodide } from "pyodide";
import { readFileSync } from "node:fs";
const banco = JSON.parse(readFileSync("tools/banco_completo.json", "utf-8"));
const py = await loadPyodide();
py.runPython(readFileSync("public/harness.py", "utf-8"));
const julgar = (codigo, e) => {
  py.globals.set("_e", JSON.stringify({ codigo, funcao: e.funcao, casos: e.testes.map((t) => ({ args: t.args, esperado: t.esperado })), extra: e.teste_extra }));
  return JSON.parse(py.runPython("julgar(_e)")).status;
};
let falhas = 0, mortos = 0, total = 0;
for (const e of banco.exercicios) {
  if (julgar(e.solucao_referencia, e) !== "AC") { console.log("GABARITO NÃO PASSOU:", e.id); falhas++; }
  for (const b of e.mutantes_de_validacao) { total++; if (julgar(b, e) === "AC") { console.log("MUTANTE SOBREVIVEU:", e.id); falhas++; } else mortos++; }
}
console.log(`exercícios: ${banco.exercicios.length} | mutantes detectados: ${mortos}/${total} | falhas: ${falhas}`);
process.exit(falhas ? 1 : 0);
