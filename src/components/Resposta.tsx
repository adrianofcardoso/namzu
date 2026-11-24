"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { EstadoConceito } from "@/domain/grafo";
import { montarResposta, textoPlano, totalCaracteres, type Bloco } from "@/domain/resposta";

const CPS = 120;          // caracteres revelados por segundo
const PENSANDO_MS = 650;  // pausa com os pontinhos antes do texto começar

type Props = {
  alvo: string | null;
  estados: Map<string, EstadoConceito> | null;
  animar: boolean;
  /** Chamado a cada quadro da animação, para a tela acompanhar o fim do texto. */
  aoCrescer: () => void;
  /** Chamado quando o texto termina (com o texto completo, para leitores de tela) e também ao final instantâneo. */
  aoConcluir: (texto: string) => void;
};

const Pensando = () => <div className="pensando" aria-hidden="true"><i /><i /><i /></div>;

function renderizar(bs: Bloco[], n: number, total: number, fluindo: boolean): ReactNode[] {
  let resto = n;
  const out: ReactNode[] = [];
  let itens: ReactNode[] = [];
  const cursor = <span className="cursor" aria-hidden="true" />;
  const despejar = (k: number) => { if (itens.length) { out.push(<ol key={`l${k}`} className="trilha">{itens}</ol>); itens = []; } };
  for (let i = 0; i < bs.length; i++) {
    const b = bs[i];
    if (b.tipo === "acao") {
      despejar(i);
      if (n >= total) out.push(<Link key={i} className="btn pri" href={b.href}>{b.rotulo}</Link>);
      continue;
    }
    if (resto <= 0) break;
    const cheio = b.tipo === "p" ? b.texto : b.nome;
    const txt = cheio.slice(0, resto);
    resto -= cheio.length;
    const ultimo = fluindo && resto <= 0;
    if (b.tipo === "p") {
      despejar(i);
      out.push(<p key={i} className={b.forte ? "forte" : undefined}>{txt}{ultimo && cursor}</p>);
    } else {
      itens.push(<li key={i} className={itens.length === 0 ? "cur" : ""}><Link href={`/aula/${b.id}`}>{txt}</Link>{b.alvo && txt.length === cheio.length && <span className="pill">seu alvo</span>}{ultimo && cursor}</li>);
    }
  }
  despejar(bs.length);
  return out;
}

function Fluxo({ blocos, animar, aoCrescer, aoConcluir }: { blocos: Bloco[] } & Pick<Props, "animar" | "aoCrescer" | "aoConcluir">) {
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
  return <div className="resp" aria-hidden={animar ? true : undefined}>{renderizar(blocos, n, total, animar && n < total)}</div>;
}

export function Resposta({ alvo, estados, animar, aoCrescer, aoConcluir }: Props) {
  if (alvo && !estados) return <Pensando />;
  const adq = new Set(estados ? [...estados.entries()].filter(([, e]) => e === "adquirido").map(([id]) => id) : []);
  return <Fluxo blocos={montarResposta(alvo, adq)} animar={animar} aoCrescer={aoCrescer} aoConcluir={aoConcluir} />;
}
