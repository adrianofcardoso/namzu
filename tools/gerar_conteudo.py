"""Gera src/content/curriculo.json (sem gabaritos) e src/content/animacoes.json (rastros + fluxogramas)."""
import json, pathlib, re, sys
RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "public")); sys.path.insert(0, str(RAIZ / "tools"))
import tracer
from aulas import AULAS
banco = json.load(open(RAIZ / "tools" / "banco_completo.json", encoding="utf-8"))
EXS = {e["id"]: e for e in banco["exercicios"]}
usados = {i for a in AULAS for i in a["exercicios"]}
assert usados <= set(EXS), usados - set(EXS)
conceitos, exercicios, anims = [], [], {}
for a in AULAS:
    conceitos.append({"id": a["id"], "nome": a["nome"], "modulo": a["modulo"], "pre_requisitos": a["pre"], "resumo": a["resumo"],
                      "secoes": a["secoes"], "erros": a["erros"], "aliases": a["aliases"], "exercicios": a["exercicios"]})
    lista = []
    for i, s in enumerate(a["snippets"]):
        r = tracer.rastrear(s["codigo"], s.get("chamada"))
        assert not r["erro"] and not r["truncado"], (a["id"], r["erro"])
        lista.append({"id": "%s-%d" % (a["id"], i), "titulo": s["titulo"], "codigo": s["codigo"], "passos": r["passos"], "saida": r["saida"], "fluxo": tracer.fluxograma(s["codigo"])})
    anims[a["id"]] = lista
    for eid in a["exercicios"]:
        e = EXS[eid]
        m = re.match(r"def (\w+)\((.*?)\):", e["solucao_referencia"])
        params = [p.strip() for p in m.group(2).split(",") if p.strip()]
        exercicios.append({"id": eid, "conceito": a["id"], "titulo": e["titulo"], "enunciado": e["enunciado"], "funcao": e["funcao"], "parametros": params,
                           "codigo_inicial": "def %s(%s):\n    # escreva seu código aqui\n    pass" % (m.group(1), ", ".join(params)), "erro_comum": e["erro_comum"],
                           "testes": [{"args": t["args"], "esperado": t["esperado"], "visivel": t["visivel"]} for t in e["testes"]], "extra": e["teste_extra"]})
out = RAIZ / "src" / "content"
json.dump({"conceitos": conceitos, "exercicios": exercicios}, open(out / "curriculo.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump(anims, open(out / "animacoes.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(conceitos), "aulas,", len(exercicios), "exercícios,", sum(len(v) for v in anims.values()), "animações,", (out / "animacoes.json").stat().st_size, "bytes")
