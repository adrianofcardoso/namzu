"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { animacoesDoConceito } from "@/content";
import type { Resp } from "@/domain/conversas";
import { montarResposta, textoPlano, totalCaracteres, type Bloco } from "@/domain/resposta";
import Tracer from "./Tracer";

const CPS = 120;          // caracteres revelados por segundo
const PENSANDO_MS = 650;  // pausa com os pontinhos antes do texto começar

type Props = {
  r: Resp;
  animar: boolean;
  /** Chamado a cada quadro da animação, para a tela acompanhar o fim do texto. */
  aoCrescer: () => void;
  /** Chamado quando o texto termina (com o texto completo, para leitores de tela) e também ao final instantâneo. */
  aoConcluir: (texto: string) => void;
  aoAbrirExercicios: (c: string) => void;
};

const Pensando = () => <div className="pensando" aria-hidden="true"><i /><i /><i /></div>;

function renderizar(bs: Bloco[], n: number, fluindo: boolean, abrir: (c: string) => void): ReactNode[] {
  let resto = n;
  const out: ReactNode[] = [];
  const cursor = <span className="cursor" aria-hidden="true" />;
  for (let i = 0; i < bs.length; i++) {
    const b = bs[i];
    if (resto <= 0) break;
    if (b.tipo === "p") {
      const txt = b.texto.slice(0, resto);
      resto -= b.texto.length;
      out.push(<p key={i} className={b.forte ? "forte" : b.sub ? "sub" : undefined}>{txt}{fluindo && resto <= 0 && cursor}</p>);
    } else if (b.tipo === "anim") {
      const a = animacoesDoConceito(b.c)[b.i];
      resto -= 1;
      if (a) out.push(<div key={i} className="anim-bloco"><Tracer codigo={a.codigo} passos={a.passos} fluxo={a.fluxo} titulo={`Veja rodando: ${a.titulo}`} /></div>);
    } else {
      resto -= 1;
      out.push(<div key={i}><button type="button" className="btn pri" onClick={() => abrir(b.c)}>{b.rotulo}</button></div>);
    }
  }
  return out;
}

function Fluxo({ blocos, animar, aoCrescer, aoConcluir, aoAbrirExercicios }: { blocos: Bloco[] } & Pick<Props, "animar" | "aoCrescer" | "aoConcluir" | "aoAbrirExercicios">) {
  const total = totalCaracteres(blocos);
  const texto = textoPlano(blocos);
  const [n, setN] = useState(animar ? 0 : total);
  const [pensando, setPensando] = useState(animar);
  const cb = useRef({ aoCrescer, aoConcluir });
  useEffect(() => { cb.current = { aoCrescer, aoConcluir }; });

  useEffect(() => {
    if (!animar) { setN(total); setPensando(false); return; }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(total); setPensando(false); cb.current.aoConcluir(texto); return; }
    let raf = 0, t0 = 0;
    const espera = setTimeout(() => {
      setPensando(false);
      const passo = (t: number) => {
        if (!t0) t0 = t;
        const k = Math.min(total, Math.floor(((t - t0) * CPS) / 1000));
        setN(k);
        cb.current.aoCrescer();
        if (k < total) raf = requestAnimationFrame(passo); else cb.current.aoConcluir(texto);
      };
      raf = requestAnimationFrame(passo);
    }, PENSANDO_MS);
    return () => { clearTimeout(espera); cancelAnimationFrame(raf); };
  }, [animar, total, texto]);

  if (pensando) return <Pensando />;
  // Enquanto o texto chega, ele fica oculto para leitores de tela; o texto inteiro é anunciado uma vez, no fim.
  return <div className="resp" aria-hidden={animar ? true : undefined}>{renderizar(blocos, n, animar && n < total, aoAbrirExercicios)}</div>;
}

export function Resposta({ r, animar, aoCrescer, aoConcluir, aoAbrirExercicios }: Props) {
  return <Fluxo blocos={montarResposta(r)} animar={animar} aoCrescer={aoCrescer} aoConcluir={aoConcluir} aoAbrirExercicios={aoAbrirExercicios} />;
}
