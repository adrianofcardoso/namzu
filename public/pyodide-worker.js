// Worker que executa o código do aluno com Python (Pyodide) no navegador, isolado da página.
import { loadPyodide } from "/pyodide/pyodide.mjs";

let py = null;
const pronto = (async () => {
  py = await loadPyodide({ indexURL: "/pyodide/" });
  py.runPython(await (await fetch("/harness.py")).text());
  py.globals.set("_tsrc", await (await fetch("/tracer.py")).text());
  py.runPython("import types, sys\n_m = types.ModuleType('tracer')\nexec(_tsrc, _m.__dict__)\nsys.modules['tracer'] = _m");
  postMessage({ tipo: "pronto" });
})().catch((e) => postMessage({ tipo: "falha", mensagem: String(e) }));

onmessage = async (e) => {
  if (e.data.tipo !== "julgar" && e.data.tipo !== "tracear") return;
  await pronto;
  try {
    py.globals.set("_entrada", JSON.stringify(e.data.carga));
    const fn = e.data.tipo === "julgar" ? "julgar" : "rastrear_json";
    postMessage({ tipo: "resultado", id: e.data.id, v: JSON.parse(py.runPython(`${fn}(_entrada)`)) });
  } catch (err) {
    postMessage({ tipo: "resultado", id: e.data.id, v: { status: "RE", mensagem: String(err), casos: [], stdout: "", passos: [], fluxo: null, erro: String(err), saida: "", truncado: false } });
  }
};
