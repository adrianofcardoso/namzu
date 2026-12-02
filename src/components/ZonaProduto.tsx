"use client";
import { useEffect, useRef, type CSSProperties } from "react";
import { IcCheck } from "./Icones";
import { AvatarNamzu } from "./Logo";
import { RedeViva } from "./RedeViva";

const v = (o: Record<string, string | number>) => o as CSSProperties;

/**
 * Zona visual da entrada: o grafo vivo e, por cima, três fragmentos reais do produto (a pergunta, o terminal e a nota),
 * que flutuam devagar e se movem um pouco com o mouse. Fica numa coluna só dela, então nunca passa por trás do texto.
 */
export function ZonaProduto() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const mover = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { el.style.setProperty("--px", String((e.clientX / innerWidth) * 2 - 1)); el.style.setProperty("--py", String((e.clientY / innerHeight) * 2 - 1)); });
    };
    window.addEventListener("pointermove", mover);
    return () => { window.removeEventListener("pointermove", mover); cancelAnimationFrame(raf); };
  }, []);

  return (
    <div className="lg-dir" ref={ref} aria-hidden="true">
      <RedeViva />
      <div className="lg-pos lg-pos-a" style={v({ "--prof": 10 })}>
        <div className="lg-card lg-chat" style={v({ "--atraso": "0.55s" })}>
          <div className="linha-msg"><span className="av av-eu">V</span><div className="msg-corpo"><p className="quem-rot">Você</p><p>Quero aprender vetores</p></div></div>
          <div className="linha-msg"><AvatarNamzu /><div className="msg-corpo"><p className="quem-rot">namzu</p><p><b>O que é um vetor.</b> Uma fileira de caixinhas, cada uma com seu número.</p></div></div>
        </div>
      </div>
      <div className="lg-pos lg-pos-b" style={v({ "--prof": 16 })}>
        <div className="lg-card lg-term" style={v({ "--atraso": "0.75s" })}>
          <p className="lg-rot">Código · Python</p>
          <pre><code>{"def ultimo(v):\n    return v[-1]"}</code></pre>
          <p className="lg-passou"><IcCheck /> 3 de 3 testes</p>
        </div>
      </div>
      <div className="lg-pos lg-pos-c" style={v({ "--prof": 12 })}>
        <div className="lg-card lg-nota" style={v({ "--atraso": "0.95s" })}>
          <p className="lg-nota-t">Índices</p>
          <p>Começam em 0. <span className="md-tag">#indices</span> <span className="md-wiki">matrizes</span></p>
        </div>
      </div>
    </div>
  );
}
