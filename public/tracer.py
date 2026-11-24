"""Rastreador didático (estilo from0.dev): fluxograma a partir da AST + execução passo a passo.
O MESMO arquivo roda no build (Python nativo) e no navegador (Pyodide)."""
import ast, sys

LARG, ALT_P, ALT_C, FOLGA, DESV = 176, 34, 50, 28, 190


def _rot(s, n=30):
    s = " ".join(s.split())
    return s if len(s) <= n else s[: n - 1] + "…"


class _G:
    def __init__(self):
        self.nos, self.arestas, self.rets, self.n = [], [], [], 0

    def no(self, tipo, rot, linha, x, topo):
        h = ALT_C if tipo == "cond" else ALT_P
        self.n += 1
        d = {"id": self.n, "t": tipo, "l": _rot(rot), "line": linha, "x": x, "y": topo + h / 2, "w": LARG, "h": h}
        self.nos.append(d)
        return d


def _rota(pts, tx, ty):
    px, py = pts[-1]
    out = list(pts)
    if px == tx and py < ty:
        out.append((tx, ty))
    else:
        ym = max(py, ty - 14)
        out += [(px, ym), (tx, ym), (tx, ty)]
    return out


def _liga(g, pend, no):
    for e in pend:
        g.arestas.append({"pts": _rota(e["pts"], no["x"], no["y"] - no["h"] / 2), "r": e["r"]})


def _tipo_simples(s):
    if isinstance(s, ast.Return):
        return "ret"
    if isinstance(s, ast.Expr) and isinstance(s.value, ast.Call) and getattr(s.value.func, "id", "") == "print":
        return "io"
    return "proc"


def _seq(g, stmts, x, topo, pend):
    minx = maxx = x
    bottom = topo
    first = True
    for s in stmts:
        if isinstance(s, (ast.FunctionDef, ast.Pass)) and not isinstance(s, ast.Pass):
            continue
        pend, bottom, a, b = _stmt(g, s, x, topo if first else bottom + FOLGA, pend)
        first = False
        minx, maxx = min(minx, a), max(maxx, b)
    return pend, bottom, minx, maxx


def _stmt(g, s, x, topo, pend):
    if isinstance(s, ast.If):
        c = g.no("cond", ast.unparse(s.test), s.lineno, x, topo)
        _liga(g, pend, c)
        cy, base = c["y"], topo + ALT_C
        tb = base + FOLGA
        pt, bt, a1, b1 = _seq(g, s.body, x + DESV, tb, [{"pts": [(x + LARG / 2, cy), (x + DESV, cy)], "r": "True"}])
        bottom, minx, maxx = max(base, bt), min(x, a1), max(x, b1)
        if s.orelse:
            pf, bf, a2, b2 = _seq(g, s.orelse, x - DESV, tb, [{"pts": [(x - LARG / 2, cy), (x - DESV, cy)], "r": "False"}])
            bottom, minx, maxx = max(bottom, bf), min(minx, a2), max(maxx, b2)
            pend2 = pt + pf
        else:
            pend2 = pt + [{"pts": [(x, base)], "r": "False"}]
        for e in pend2:
            e["yd"] = bottom
        return pend2, bottom, minx, maxx
    if isinstance(s, (ast.For, ast.While)):
        rot = ("for %s in %s" % (ast.unparse(s.target), ast.unparse(s.iter))) if isinstance(s, ast.For) else ("while " + ast.unparse(s.test))
        c = g.no("cond", rot, s.lineno, x, topo)
        _liga(g, pend, c)
        cy, base = c["y"], topo + ALT_C
        pb, bb, a, b = _seq(g, s.body, x, base + FOLGA, [{"pts": [(x, base)], "r": "True"}])
        bottom = bb + 16
        xl = x - LARG / 2 - 26
        for e in pb:
            yb = max(e.get("yd", e["pts"][-1][1]), e["pts"][-1][1]) + 14
            px = e["pts"][-1][0]
            g.arestas.append({"pts": e["pts"] + [(px, yb), (xl, yb), (xl, cy), (x - LARG / 2, cy)], "r": e["r"]})
        xr = max(x + LARG / 2 + 40, b + LARG / 2 + 28)
        return [{"pts": [(x + LARG / 2, cy), (xr, cy)], "r": "False", "yd": bottom}], bottom, min(a, xl), max(b, xr)
    tipo = _tipo_simples(s)
    n = g.no(tipo, ast.unparse(s), s.lineno, x, topo)
    _liga(g, pend, n)
    if tipo == "ret":
        g.rets.append(n)
        return [], topo + ALT_P, x, x
    return [{"pts": [(x, topo + ALT_P)], "r": ""}], topo + ALT_P, x, x


def fluxograma(codigo):
    tree = ast.parse(codigo)
    corpo, titulo, linha0 = tree.body, "Início", 0
    if tree.body and isinstance(tree.body[0], ast.FunctionDef):
        f = tree.body[0]
        corpo, titulo, linha0 = f.body, "Início: " + f.name + "(" + ", ".join(a.arg for a in f.args.args) + ")", f.lineno
    g = _G()
    ini = g.no("ini", titulo, linha0, 0, 0)
    pend, bottom, minx, maxx = _seq(g, corpo, 0, ALT_P + FOLGA, [{"pts": [(0, ALT_P)], "r": ""}])
    for r in g.rets:
        bottom = max(bottom, r["y"] + r["h"] / 2)
    fim = g.no("ini", "Fim", linha0 + 100000, 0, bottom + FOLGA)
    _liga(g, pend, fim)
    for r in g.rets:
        g.arestas.append({"pts": _rota([(r["x"], r["y"] + r["h"] / 2)], 0, fim["y"] - fim["h"] / 2), "r": ""})
    xs = [n["x"] - n["w"] / 2 for n in g.nos] + [n["x"] + n["w"] / 2 for n in g.nos] + [p[0] for e in g.arestas for p in e["pts"]]
    dx = 24 - min(xs)
    for n in g.nos:
        n["x"] = round(n["x"] + dx, 1)
        n["y"] = round(n["y"] + 12, 1)
    for e in g.arestas:
        e["pts"] = [[round(p[0] + dx, 1), round(p[1] + 12, 1)] for p in e["pts"]]
    return {"nos": g.nos, "arestas": g.arestas, "w": round(max(xs) + dx + 24), "h": round(fim["y"] + fim["h"] / 2 + 14)}


class _Fim(BaseException):
    pass


def _j(x, d=0):
    if x is None or isinstance(x, (bool, int, str)):
        return x
    if isinstance(x, float):
        return x if x == x and abs(x) != float("inf") else repr(x)
    if isinstance(x, (list, tuple)) and d < 3:
        return [_j(i, d + 1) for i in list(x)[:30]]
    if isinstance(x, dict) and d < 3:
        return {str(k): _j(v, d + 1) for k, v in list(x.items())[:20]}
    return repr(x)[:40]


def rastrear(codigo, chamada=None, limite=400):
    arv = ast.parse(codigo)
    conds = {}
    for n in ast.walk(arv):
        if isinstance(n, (ast.If, ast.While)):
            conds[n.lineno] = ("c", compile(ast.Expression(n.test), "<a>", "eval"), None)
        elif isinstance(n, ast.For):
            conds[n.lineno] = ("f", None, (n.body[0].lineno, n.body[-1].end_lineno))
    passos, saida, ns = [], [], {"__name__": "__main__"}
    ns["print"] = lambda *a, **k: saida.append(" ".join(str(i) for i in a) + "\n")

    def snap(fr):
        return {k: _j(v) for k, v in fr.f_locals.items() if not k.startswith("__") and not hasattr(v, "__code__") and k != "print"}

    def tr(fr, ev, arg):
        if fr.f_code.co_filename != "<aula>":
            return None

        def loc(f2, e2, a):
            if e2 == "line":
                if len(passos) >= limite:
                    raise _Fim()
                p = {"l": f2.f_lineno, "v": snap(f2)}
                c = conds.get(f2.f_lineno)
                if c and c[0] == "c":
                    try:
                        p["c"] = bool(eval(c[1], f2.f_globals, f2.f_locals))
                    except Exception:
                        pass
                elif c:
                    p["f"] = c[2]
                if saida:
                    p["o"] = "".join(saida)
                passos.append(p)
            elif e2 == "return" and f2.f_code.co_name != "<module>" and passos:
                passos[-1]["r"] = _j(a)
            return loc

        return loc

    erro, trunc = None, False
    try:
        cod = compile(codigo, "<aula>", "exec")
        if chamada:
            exec(cod, ns)
            expr = compile(chamada, "<aula>", "eval")
            sys.settrace(tr)
            try:
                eval(expr, ns)
            finally:
                sys.settrace(None)
        else:
            sys.settrace(tr)
            try:
                exec(cod, ns)
            finally:
                sys.settrace(None)
    except _Fim:
        trunc = True
    except Exception as e:
        erro = "%s: %s" % (type(e).__name__, e)
    for i, p in enumerate(passos):
        rng = p.pop("f", None)
        if rng:
            prox = passos[i + 1]["l"] if i + 1 < len(passos) else None
            p["c"] = prox is not None and rng[0] <= prox <= rng[1]
    return {"passos": passos, "saida": "".join(saida), "truncado": trunc, "erro": erro}
