"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Fluxo, No, Passo } from "@/content";
import { pyRepr } from "@/lib/pyRepr";

type Props = { codigo: string; passos: Passo[]; fluxo: Fluxo | null; titulo?: string; erro?: string | null; truncado?: boolean };
const PTR = ["i", "j", "k", "idx", "pos"];
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function Forma({ n, ativo }: { n: No; ativo: boolean }) {
  const { x, y, w, h } = n;
  const cls = ativo ? "no ativo" : "no";
  if (n.t === "cond") return <polygon className={cls} points={`${x},${y - h / 2} ${x + w / 2},${y} ${x},${y + h / 2} ${x - w / 2},${y}`} />;
  if (n.t === "io") return <polygon className={cls} points={`${x - w / 2 + 10},${y - h / 2} ${x + w / 2 + 10},${y - h / 2} ${x + w / 2 - 10},${y + h / 2} ${x - w / 2 - 10},${y + h / 2}`} />;
  return <rect className={cls} x={x - w / 2} y={y - h / 2} width={w} height={h} rx={n.t === "ini" ? h / 2 : n.t === "ret" ? 8 : 3} />;
}

function Memoria({ v, ant }: { v: Record<string, unknown>; ant: Record<string, unknown> | null }) {
  const ptrs = Object.entries(v).filter(([k, x]) => PTR.includes(k) && Number.isInteger(x)) as [string, number][];
  const listas = Object.entries(v).filter(([, x]) => Array.isArray(x)) as [string, unknown[]][];
  if (listas.length === 0) return <p className="mute" style={{ padding: 12, margin: 0 }}>Neste passo ainda não há vetor ou matriz na memória.</p>;
  const pi = v.i as number | undefined, pj = v.j as number | undefined;
  return (
    <div className="mem">
      {listas.map(([nome, lista]) => {
        const antes = ant?.[nome];
        const mat = lista.length > 0 && lista.every(Array.isArray);
        return (
          <div className="memv" key={nome}>
            <div className="memn">{nome}</div>
            {mat ? (
              <div className="grade">
                <div className="lin"><span className="ix" />{(lista[0] as unknown[]).map((_, c) => <span className="ix" key={c}>{c}</span>)}</div>
                {(lista as unknown[][]).map((linha, r) => (
                  <div className="lin" key={r}><span className="ix">{r}</span>
                    {linha.map((x, c) => {
                      const mud = antes !== undefined && !igual((antes as unknown[][])?.[r]?.[c], x);
                      return <span key={c} className={`cel${mud ? " mud" : ""}${pi === r && pj === c ? " ptr" : ""}`}>{pyRepr(x)}</span>;
                    })}
                  </div>
                ))}
              </div>
            ) : (
              <div className="vet">
                {lista.map((x, c) => {
                  const mud = antes !== undefined && !igual((antes as unknown[])?.[c], x);
                  const marcas = ptrs.filter(([, val]) => val === c).map(([k]) => k).join(",");
                  return (
                    <div className="vc" key={c}>
                      <span className={`cel${mud ? " mud" : ""}${marcas ? " ptr" : ""}`}>{pyRepr(x)}</span>
                      <span className="ix">{c}</span><span className="pt">{marcas}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Tracer no estilo from0.dev: código com linha destacada + fluxograma + tabela de variáveis + memória, passo a passo. */
export default function Tracer({ codigo, passos, fluxo, titulo, erro, truncado }: Props) {
  const mid = "ar" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const [i, setI] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [vel, setVel] = useState(1);
  const [vd, setVd] = useState<"fluxo" | "memoria">("fluxo");
  const [ve, setVe] = useState<"tabela" | "saida">("tabela");
  const [zoom, setZoom] = useState(0.8);
  const N = passos.length;
  const tab = useRef<HTMLDivElement>(null);
  useEffect(() => { setI(0); setTocando(false); }, [passos]);
  useEffect(() => {
    if (!tocando) return;
    const t = setInterval(() => setI((x) => { if (x >= N - 1) { setTocando(false); return x; } return x + 1; }), 900 / vel);
    return () => clearInterval(t);
  }, [tocando, vel, N]);
  useEffect(() => { if (tab.current) tab.current.scrollTop = tab.current.scrollHeight; }, [i, ve]);
  const nomes = useMemo(() => { const s: string[] = []; passos.forEach((q) => Object.keys(q.v).forEach((k) => { if (!s.includes(k)) s.push(k); })); return s; }, [passos]);

  if (N === 0) return <div className="tr"><p className="mute" style={{ margin: 0 }}>{erro ? `Não foi possível rastrear: ${erro}` : "Nada para mostrar."}</p></div>;
  const p = passos[Math.min(i, N - 1)];
  const linhas = codigo.split("\n");
  const saida = passos.slice(0, i + 1).reduce((s, q) => q.o ?? s, "");
  return (
    <div className="tr">
      {titulo && <div className="trt">{titulo}</div>}
      <div className="trctl">
        <button className="btn" onClick={() => { setTocando(false); setI(0); }} aria-label="Ir ao início">⏮</button>
        <button className="btn" onClick={() => { setTocando(false); setI(Math.max(0, i - 1)); }} aria-label="Passo anterior">←</button>
        <button className="btn" onClick={() => { setTocando(false); setI(Math.min(N - 1, i + 1)); }} aria-label="Próximo passo">→</button>
        <button className="btn" onClick={() => { setTocando(false); setI(N - 1); }} aria-label="Ir ao fim">⏭</button>
        <button className="btn pri" onClick={() => { if (i >= N - 1) setI(0); setTocando(!tocando); }}>{tocando ? "❚❚ Pausar" : "▶ Tocar"}</button>
        <input type="range" min={0} max={N - 1} value={i} onChange={(e) => { setTocando(false); setI(Number(e.target.value)); }} aria-label="Passo" />
        <span className="mute">passo {i + 1} / {N}</span>
        <select value={vel} onChange={(e) => setVel(Number(e.target.value))} aria-label="Velocidade"><option value={0.5}>0,5×</option><option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option></select>
      </div>
      <div className="trgrid">
        <div>
          <div className="pnl"><h4>Código</h4>
            <div className="cod">{linhas.map((l, k) => <div key={k} className={k + 1 === p.l ? "on" : ""}><b>{k + 1}</b><span>{l || " "}</span></div>)}</div>
          </div>
          <div className="pnl" style={{ marginTop: 10 }}>
            <h4><span>{ve === "tabela" ? "Tabela" : "Saída"}</span>
              <span className="tabs2"><button aria-pressed={ve === "tabela"} onClick={() => setVe("tabela")}>Tabela</button><button aria-pressed={ve === "saida"} onClick={() => setVe("saida")}>Saída</button></span></h4>
            {ve === "tabela" ? (
              <div className="tbl" ref={tab}>
                <table><thead><tr><th>Passo</th><th>Linha</th><th>Cond.</th>{nomes.map((n) => <th key={n}>{n}</th>)}</tr></thead>
                  <tbody>{passos.slice(0, i + 1).map((q, k) => (
                    <tr key={k} className={k === i ? "atual" : ""}>
                      <td>{k + 1}</td><td>{q.l}</td><td className={q.c === undefined ? "" : q.c ? "okc" : "badc"}>{q.c === undefined ? "" : q.c ? "True" : "False"}</td>
                      {nomes.map((n) => <td key={n} className={k > 0 && n in q.v && !igual(passos[k - 1].v[n], q.v[n]) ? "mud" : ""}>{n in q.v ? pyRepr(q.v[n]) : ""}</td>)}
                    </tr>))}</tbody></table>
              </div>
            ) : <pre className="saida">{saida || "(o programa ainda não imprimiu nada)"}</pre>}
          </div>
        </div>
        <div className="pnl">
          <h4><span>{vd === "fluxo" ? "Fluxograma" : "Memória"}</span>
            <span className="tabs2">
              <button aria-pressed={vd === "fluxo"} onClick={() => setVd("fluxo")}>Fluxograma</button><button aria-pressed={vd === "memoria"} onClick={() => setVd("memoria")}>Memória</button>
              {vd === "fluxo" && <><button onClick={() => setZoom(Math.max(0.4, zoom - 0.1))} aria-label="Diminuir">−</button><span>{Math.round(zoom * 100)}%</span><button onClick={() => setZoom(Math.min(1.6, zoom + 0.1))} aria-label="Aumentar">+</button></>}
            </span></h4>
          {vd === "fluxo" ? (
            fluxo ? (
              <div className="fscroll">
                <svg width={fluxo.w * zoom} height={fluxo.h * zoom} viewBox={`0 0 ${fluxo.w} ${fluxo.h}`} role="img" aria-label="Fluxograma do programa">
                  <defs><marker id={mid} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="var(--mute)" /></marker></defs>
                  {fluxo.arestas.map((a, k) => {
                    const [p0, p1] = [a.pts[0], a.pts[1] ?? a.pts[0]], esq = p1[0] < p0[0];
                    return (<g key={k}><polyline className="ar" fill="none" points={a.pts.map((q) => q.join(",")).join(" ")} markerEnd={`url(#${mid})`} />
                      {a.r && <text className="arl" x={p0[0] + (esq ? -4 : 4)} y={p0[1] === p1[1] ? p0[1] - 4 : p0[1] + 12} textAnchor={esq ? "end" : "start"}>{a.r}</text>}</g>);
                  })}
                  {fluxo.nos.map((n) => (<g key={n.id}><Forma n={n} ativo={n.line === p.l} /><text className="nol" x={n.x} y={n.y + 4} textAnchor="middle">{n.l}</text></g>))}
                </svg>
              </div>
            ) : <p className="mute" style={{ padding: 12, margin: 0 }}>Fluxograma indisponível para este código.</p>
          ) : <Memoria v={p.v} ant={i > 0 ? passos[i - 1].v : null} />}
        </div>
      </div>
      {(p.r !== undefined || erro || truncado) && (
        <p className="trfim">{p.r !== undefined && <>Retorno desta chamada: <b>{pyRepr(p.r)}</b>. </>}{erro && <span className="bad">Erro durante a execução: {erro}. </span>}{truncado && <span className="mute">Mostrando só os primeiros passos.</span>}</p>
      )}
    </div>
  );
}
