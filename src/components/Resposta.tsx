"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { animacoesDoConceito, type Animacao } from "@/content";
import type { Resp } from "@/domain/conversas";
import { montarResposta, textoPlano, totalCaracteres, type Bloco } from "@/domain/resposta";
import { cronograma } from "@/lib/ritmo";
import { IcMais, IcX } from "./Icones";
import Tracer from "./Tracer";

type Props = {
  r: Resp;
  animar: boolean;
  /** Chamado a cada quadro da animação, para a tela acompanhar o fim do texto. */
  aoCrescer: () => void;
  /** Chamado quando o texto termina (com o texto completo, para leitores de tela) e também ao final instantâneo. */
  aoConcluir: (texto: string) => void;
  aoAbrirExercicios: (c: string) => void;
};

/** Caixa da animação dentro da resposta: aparece sozinha e pode ser fechada (o estado do passo a passo se mantém ao reabrir). */
function CaixaAnimacao({ a }: { a: Animacao }) {
  const [aberta, setAberta] = useState(true);
  const id = useId();
  return (
    <section className="anim-bloco entra" aria-label={`Animação: ${a.titulo}`}>
      <header className="anim-topo">
        <span className="anim-rot">Animação</span>
        <button type="button" className="ibtn" aria-expanded={aberta} aria-controls={id} aria-label={aberta ? "Fechar animação" : "Mostrar animação"} onClick={() => setAberta(!aberta)}>{aberta ? <IcX /> : <IcMais />}</button>
      </header>
      <div id={id} hidden={!aberta}><Tracer codigo={a.codigo} passos={a.passos} fluxo={a.fluxo} titulo={a.titulo} /></div>
    </section>
  );
}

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
      if (a) out.push(<CaixaAnimacao key={i} a={a} />);
    } else {
      resto -= 1;
      out.push(<div key={i} className="entra"><button type="button" className="btn pri" onClick={() => abrir(b.c)}>{b.rotulo}</button></div>);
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
    const { marcas, fim } = cronograma(blocos);
    let raf = 0, t0 = 0, k = 0, ultimo = -1;
    // Respostas maiores "pensam" um pouco mais, como acontece nos assistentes.
    const espera = setTimeout(() => {
      setPensando(false);
      const passo = (t: number) => {
        if (!t0) t0 = t;
        const decorrido = t - t0;
        while (k + 1 < marcas.length && marcas[k + 1].t <= decorrido) k++;
        const n = decorrido >= fim ? total : marcas[k].n;
        if (n !== ultimo) { ultimo = n; setN(n); cb.current.aoCrescer(); }
        if (n < total) raf = requestAnimationFrame(passo); else cb.current.aoConcluir(texto);
      };
      raf = requestAnimationFrame(passo);
    }, 600 + Math.min(500, total * 0.6));
    return () => { clearTimeout(espera); cancelAnimationFrame(raf); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animar, total, texto]);

  if (pensando) return <Pensando />;
  // Enquanto o texto chega, ele fica oculto para leitores de tela; o texto inteiro é anunciado uma vez, no fim.
  return <div className="resp" aria-hidden={animar ? true : undefined}>{renderizar(blocos, n, animar && n < total, aoAbrirExercicios)}</div>;
}

export function Resposta({ r, animar, aoCrescer, aoConcluir, aoAbrirExercicios }: Props) {
  return <Fluxo blocos={montarResposta(r)} animar={animar} aoCrescer={aoCrescer} aoConcluir={aoConcluir} aoAbrirExercicios={aoAbrirExercicios} />;
}
