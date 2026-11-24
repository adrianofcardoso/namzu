import json, io, sys, copy

_DICAS = {
    "IndentationError": "Confira a indentação: use 4 espaços e mantenha o bloco alinhado.",
    "IndexError": "Você acessou um índice que não existe. Os índices vão de 0 a len(lista) - 1.",
    "NameError": "Algum nome não foi definido. Pode ser erro de digitação.",
    "TypeError": "Há uma operação com tipos incompatíveis.",
    "ZeroDivisionError": "Houve divisão por zero. Trate o caso da lista vazia.",
    "SyntaxError": "Erro de sintaxe: confira ':' no fim das linhas de if, for e while, e os parênteses.",
    "RecursionError": "Recursão sem fim.",
}
_TLE = "Seu código não terminou. Algum laço pode estar sem fim: qual variável deveria mudar a cada volta?"

class _Limite(BaseException):
    pass

_LIMITE_LINHAS = 400000  # orçamento de linhas executadas por julgamento (protege contra laço infinito)

def _msg(e):
    n = type(e).__name__
    base = "%s: %s" % (n, e)
    linha = getattr(e, "lineno", None)
    if linha and n in ("SyntaxError", "IndentationError", "TabError"):
        base = "%s na linha %s" % (n, linha)
    return (base + " " + _DICAS.get(n, "")).strip()

def _com_limite(estado, fn, *args):
    def tr(frame, ev, arg):
        if frame.f_code.co_filename != "<seu_codigo>":
            return None
        def loc(fr, ev2, ar):
            if ev2 == "line":
                estado[0] += 1
                if estado[0] > _LIMITE_LINHAS:
                    raise _Limite()
            return loc
        return loc
    sys.settrace(tr)
    try:
        return fn(*args)
    finally:
        sys.settrace(None)

def julgar(entrada):
    d = json.loads(entrada)
    ns = {"__name__": "__main__"}
    buf = io.StringIO()
    anterior = sys.stdout
    sys.stdout = buf
    estado = [0]
    def saida(status, mensagem="", casos=None, extra_ok=True):
        return json.dumps({"status": status, "mensagem": mensagem, "casos": casos or [], "extra_ok": extra_ok, "stdout": buf.getvalue()[:2000]})
    try:
        try:
            _com_limite(estado, exec, compile(d["codigo"], "<seu_codigo>", "exec"), ns)
        except _Limite:
            return saida("TLE", _TLE)
        except BaseException as e:
            return saida("RE", _msg(e))
        f = ns.get(d["funcao"])
        if not callable(f):
            return saida("RE", "Não encontrei a função %s. Mantenha o nome e os parâmetros." % d["funcao"])
        casos, erro = [], ""
        for c in d["casos"]:
            try:
                r = _com_limite(estado, f, *copy.deepcopy(c["args"]))
                casos.append({"ok": r == c["esperado"], "saida": repr(r)})
            except _Limite:
                return saida("TLE", _TLE, casos)
            except Exception as e:
                casos.append({"ok": False, "saida": "", "erro": _msg(e)})
                erro = erro or _msg(e)
        extra_ok = True
        if d.get("extra"):
            try:
                n2 = {"f": f}
                _com_limite(estado, exec, d["extra"], n2)
                extra_ok = bool(n2.get("ok"))
            except _Limite:
                return saida("TLE", _TLE, casos)
            except Exception:
                extra_ok = False
        if erro:
            return saida("RE", erro, casos, extra_ok)
        return saida("AC" if all(c["ok"] for c in casos) and extra_ok else "WA", "", casos, extra_ok)
    finally:
        sys.stdout = anterior


def rastrear_json(entrada):
    """Executa o rastreador didático (public/tracer.py) e devolve passos + fluxograma em JSON."""
    import tracer
    d = json.loads(entrada)
    try:
        fluxo = tracer.fluxograma(d["codigo"])
    except SyntaxError as e:
        return json.dumps({"erro": "%s na linha %s" % (type(e).__name__, e.lineno), "passos": [], "fluxo": None, "saida": "", "truncado": False})
    r = tracer.rastrear(d["codigo"], d.get("chamada"))
    r["fluxo"] = fluxo
    return json.dumps(r)
