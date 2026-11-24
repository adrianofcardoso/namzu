"""Valida o banco de exercícios no Python local: gabaritos passam e os erros típicos (mutantes) são detectados."""
import copy, json, pathlib, signal, sys
banco = json.load(open(pathlib.Path(__file__).parent / "banco_completo.json", encoding="utf-8"))
class Tempo(Exception): pass
signal.signal(signal.SIGALRM, lambda *a: (_ for _ in ()).throw(Tempo()))
def passa(src, e):
    ns = {}
    try:
        signal.alarm(2)
        exec(src, ns); f = ns[e["funcao"]]
        for t in e["testes"]:
            if f(*copy.deepcopy(t["args"])) != t["esperado"]: return False
        if e["teste_extra"]:
            n2 = {"f": f}; exec(e["teste_extra"], n2)
            if not n2["ok"]: return False
        return True
    except BaseException: return False
    finally: signal.alarm(0)
erros = 0
for e in banco["exercicios"]:
    if not passa(e["solucao_referencia"], e): print("GABARITO FALHOU:", e["id"]); erros += 1
    for m in e["mutantes_de_validacao"]:
        if passa(m, e): print("MUTANTE SOBREVIVEU:", e["id"]); erros += 1
print("exercícios:", len(banco["exercicios"]), "| problemas:", erros)
sys.exit(1 if erros else 0)
