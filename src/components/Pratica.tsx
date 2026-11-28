"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { python } from "@codemirror/lang-python";
import { indentUnit } from "@codemirror/language";
import { keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import type { Conceito, Exercicio } from "@/content";
import { aquecer, julgar, tracear, type Rastro, type Veredito } from "@/lib/pyRunner";
import { escolherDica } from "@/domain/dicas";
import { tokenAtual } from "@/infra/supabase/client";
import { pyRepr } from "@/lib/pyRepr";
import Tracer from "./Tracer";

type Modo = "check" | "submit";
type Resultado = { v: Veredito; modo: Modo; casos: Exercicio["testes"] };
const ROTULO = { AC: "Aceito", WA: "Resposta errada", RE: "Erro de execução", TLE: "Tempo esgotado" } as const;

/** Prática no estilo from0.dev: questão à esquerda; editor + Check/Submit + painel de testes à direita. */
export default function Pratica({ ex, conceito, jaAceito, onAceito }: { ex: Exercicio; conceito: Conceito; jaAceito: boolean; onAceito: () => void }) {
  const chave = `namzu:codigo:${ex.id}`;
  const [codigo, setCodigo] = useState(ex.codigo_inicial);
  const [res, setRes] = useState<Resultado | null>(null);
  const [ocupado, setOcupado] = useState<"" | Modo>("");
  const [conf, setConf] = useState<number | null>(null);
  const [dicas, setDicas] = useState<string[]>([]);
  const [aviso, setAviso] = useState("");
  const [aberto, setAberto] = useState<number | null>(null);
  const [rastro, setRastro] = useState<{ n: number; dados: Rastro | null; codigo: string } | null>(null);
  const [escuro, setEscuro] = useState(false);
  const inicio = useRef(Date.now());
  const visiveis = useMemo(() => ex.testes.filter((t) => t.visivel), [ex]);
  const chamada = (t: Exercicio["testes"][number]) => `${ex.funcao}(${t.args.map(pyRepr).join(", ")})`;
  const entrada = (t: Exercicio["testes"][number]) => ex.parametros.map((p, i) => `${p} = ${pyRepr(t.args[i])}`).join("\n");

  useEffect(() => {
    const salvo = localStorage.getItem(chave);
    if (salvo) setCodigo(salvo);
    setEscuro(window.matchMedia("(prefers-color-scheme: dark)").matches);
    aquecer().catch(() => setAviso("Não foi possível carregar o Python. Recarregue a página."));
  }, [chave]);

  function mudar(v: string) { setCodigo(v); localStorage.setItem(chave, v); }
  function reiniciar() { mudar(ex.codigo_inicial); setRes(null); setRastro(null); }
  function pedirDica() {
    if (dicas.length < 3) setDicas([...dicas, escolherDica(ex, conceito, res?.v.status ?? null, dicas.length + 1)]);
  }

  async function executar(modo: Modo) {
    setOcupado(modo); setAviso(""); setRastro(null); setAberto(null);
    const casos = modo === "check" ? visiveis : ex.testes;
    const v = await julgar({ codigo, funcao: ex.funcao, casos: casos.map((t) => ({ args: t.args, esperado: t.esperado })), extra: modo === "submit" ? ex.extra : null });
    setRes({ v, modo, casos });
    const falhou = v.casos.findIndex((c) => !c.ok);
    setAberto(falhou >= 0 ? falhou : null);
    const aceito = v.status === "AC";
    // O progresso do aluno vale na hora; o envio ao professor, abaixo, pode demorar ou falhar sem afetá-lo.
    if (modo === "submit" && aceito) onAceito();
    try {
      const r = await fetch("/api/tentativas", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await tokenAtual()}` },
        body: JSON.stringify({
          exercicioId: ex.id, tipo: modo === "check" ? "run" : "submit", codigo, aceito, casosPassados: v.casos.filter((c) => c.ok).length, casosTotal: casos.length,
          resultado: v.status, tempoMs: Date.now() - inicio.current, dicasUsadas: dicas.length, confianca: modo === "submit" ? conf : null,
        }),
      });
      if (!r.ok) setAviso("Não consegui salvar esta tentativa. Verifique a conexão e tente de novo.");
    } catch { setAviso("Sem conexão: esta tentativa não foi salva."); }
    setOcupado("");
  }

  async function passoAPasso(n: number, t: Exercicio["testes"][number]) {
    setRastro({ n, dados: null, codigo });
    setRastro({ n, dados: await tracear(codigo, chamada(t)), codigo });
  }

  return (
    <div className="prat">
      <div className="pnl qp">
        <h4><span>Questão</span>{(jaAceito || res?.v.status === "AC" && res.modo === "submit") && <span className="okc">✓ Resolvida</span>}</h4>
        <div className="qcorpo">
          <h2>{ex.titulo}</h2>
          <div><span className="pill">{conceito.modulo}</span><span className="pill">{conceito.nome}</span><span className="pill">{ex.testes.length} testes</span></div>
          <p>{ex.enunciado}</p>
          <p className="mute" style={{ fontSize: 13 }}>Mantenha o nome <code>{ex.funcao}</code> e os parâmetros da função.</p>
          <h3>Exemplos</h3>
          {visiveis.map((t, k) => <div key={k}><b>Exemplo {k + 1}</b><pre className="ex">{`${entrada(t)}\nsaída: ${pyRepr(t.esperado)}`}</pre></div>)}
          <details><summary>Como resolver (método)</summary>
            <ol className="metodo"><li>Escolha um exemplo pequeno e resolva à mão.</li><li>Escreva em palavras cada passo que você fez.</li><li>Pense nos casos de borda: vazio, um elemento, negativos.</li><li>Traduza para código e use Check. Se falhar, use “Ver passo a passo”.</li></ol>
          </details>
        </div>
      </div>
      <div>
        <div className="pnl">
          <h4><span>Código · Python</span>
            <span className="acoes">
              <button className="btn" disabled={!!ocupado} onClick={() => executar("check")}>{ocupado === "check" ? "Rodando…" : "Check"}</button>
              <button className="btn pri" disabled={!!ocupado} onClick={() => executar("submit")}>{ocupado === "submit" ? "Enviando…" : "Submit"}</button>
              <button className="btn" onClick={reiniciar}>Reiniciar</button>
            </span></h4>
          <CodeMirror value={codigo} height="250px" theme={escuro ? "dark" : "light"} onChange={mudar}
            basicSetup={{ autocompletion: false, closeBrackets: false }} extensions={[python(), indentUnit.of("    "), keymap.of([indentWithTab])]} />
        </div>
        <div className="pnl" style={{ marginTop: 10 }}>
          <h4><span>Testes</span>
            <span className="acoes"><button className="btn" onClick={pedirDica} disabled={dicas.length >= 3}>Dica ({dicas.length}/3)</button></span></h4>
          <div className="painel">
            {aviso && <p className="bad">{aviso}</p>}
            {!res && <p className="mute" style={{ margin: 0 }}>Rode <b>Check</b> (testes de exemplo) ou <b>Submit</b> (todos os testes, inclusive os ocultos) para ver o resultado.</p>}
            {res && (
              <>
                <div className={`veredito ${res.v.status === "AC" ? "ok" : "bad"}`}>{ROTULO[res.v.status]}</div>
                {res.v.mensagem && <p className="bad" style={{ margin: "4px 0" }}>{res.v.mensagem}</p>}
                {res.v.casos.length > 0 && <div className="mute">{res.v.casos.filter((c) => c.ok).length} de {res.casos.length} testes passaram</div>}
                {res.v.casos.map((c, k) => {
                  const t = res.casos[k], oculto = !t.visivel;
                  return (
                    <div className="trow" key={k}>
                      <button className="tl" onClick={() => setAberto(aberto === k ? null : k)}>
                        <span className={c.ok ? "ok" : "bad"}>{c.ok ? "✓" : "✗"}</span> {oculto ? `Teste oculto ${k + 1 - visiveis.length}` : `Teste ${k + 1}`}
                      </button>
                      {aberto === k && (oculto
                        ? (!c.ok && <p className="bad" style={{ margin: "4px 0 0" }}>Falhou em um caso oculto. Pense em limites: vetor vazio, um só elemento, negativos.</p>)
                        : (<>
                          <div className="k">Entrada</div><pre>{entrada(t)}</pre><div className="k">Sua saída</div><pre>{c.erro ?? c.saida}</pre><div className="k">Esperado</div><pre>{pyRepr(t.esperado)}</pre>
                          <button className="btn" onClick={() => passoAPasso(k, t)}>Ver passo a passo</button>
                        </>))}
                    </div>
                  );
                })}
                {res.v.stdout && <><div className="k">Saída impressa (print)</div><pre>{res.v.stdout}</pre></>}
              </>
            )}
            {dicas.map((d, k) => <div className="dica" key={k}><b>Dica {k + 1}:</b> {d}</div>)}
            <div className="chips" aria-label="Confiança antes do Submit">
              <span className="mute" style={{ fontSize: 12 }}>Confiança no Submit: </span>
              {[[1, "Chutei"], [2, "Acho que sim"], [3, "Tenho certeza"]].map(([n, r]) => (
                <button key={n} aria-pressed={conf === n} onClick={() => setConf(conf === n ? null : (n as number))}>{r}</button>))}
            </div>
          </div>
        </div>
        {rastro && (
          <div style={{ marginTop: 10 }}>
            {rastro.dados === null ? <p className="mute">Rastreando seu código…</p>
              : <Tracer codigo={rastro.codigo} passos={rastro.dados.passos} fluxo={rastro.dados.fluxo} erro={rastro.dados.erro} truncado={rastro.dados.truncado}
                  titulo={`Passo a passo do teste ${rastro.n + 1}: ${chamada(visiveis[rastro.n])}`} />}
          </div>
        )}
      </div>
    </div>
  );
}
