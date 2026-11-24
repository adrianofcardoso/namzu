// Copia o Pyodide do pacote npm para public/pyodide (hospedado no próprio site: sem CDN, sem custo extra).
import { cpSync, existsSync, mkdirSync } from "node:fs";
const origem = "node_modules/pyodide";
if (!existsSync(origem)) process.exit(0);
mkdirSync("public/pyodide", { recursive: true });
for (const f of ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"]) {
  if (existsSync(`${origem}/${f}`)) cpSync(`${origem}/${f}`, `public/pyodide/${f}`);
}
