"use client";
import { useEffect, useReducer, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { IcEnviar, IcParar } from "@/components/Icones";
import { Resposta } from "@/components/Resposta";
import { useConversas } from "@/lib/conversas";
import { useSessao } from "@/lib/sessao";
import { useProgresso } from "@/lib/useProgresso";

const SUGESTOES = ["Quero aprender vetores", "Quero aprender matrizes", "Como achar o maior elemento de um vetor?", "Quero entender a transposta"];

// Respostas que já terminaram de aparecer (ou foram interrompidas): ao reabrir a conversa, elas não animam de novo.
const JA_ANIMADAS = new Set<string>();

export default function Inicio() {
  const { perfil } = useSessao();
  const { estados } = useProgresso();
  const { ativa, ultima, enviar } = useConversas();
  const [texto, setTexto] = useState("");
  const [anuncio, setAnuncio] = useState("");
  const [, atualizar] = useReducer((x: number) => x + 1, 0);
  const campo = useRef<HTMLTextAreaElement>(null);
  const fim = useRef<HTMLDivElement>(null);
  const nome = perfil.nome_completo.split(" ")[0];
  const total = ativa?.msgs.length ?? 0;

  const animando = ativa && ultima && ativa.msgs.some((m) => m.id === ultima) && !JA_ANIMADAS.has(ultima) ? ultima : null;
  const terminar = (id: string) => { JA_ANIMADAS.add(id); atualizar(); };

  // Acompanha o fim do texto enquanto ele cresce, a menos que a pessoa tenha rolado para cima.
  const seguir = () => {
    const rolagem = fim.current?.closest(".miolo") as HTMLElement | null;
    if (rolagem && rolagem.scrollHeight > rolagem.clientHeight + 1) {
      if (rolagem.scrollHeight - rolagem.scrollTop - rolagem.clientHeight < 220) rolagem.scrollTop = rolagem.scrollHeight;
      return;
    }
    // Celular: quem rola é a página inteira.
    const d = document.documentElement;
    if (d.scrollHeight - window.scrollY - window.innerHeight < 220) window.scrollTo(0, d.scrollHeight);
  };

  // O campo cresce com o texto, até um limite.
  useEffect(() => {
    const c = campo.current;
    if (!c) return;
    c.style.height = "auto";
    c.style.height = `${Math.min(c.scrollHeight, 200)}px`;
  }, [texto]);

  useEffect(() => {
    if (total === 0) return;
    const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
    fim.current?.scrollIntoView({ behavior: reduzir ? "auto" : "smooth", block: "end" });
  }, [total, ativa?.id]);

  useEffect(() => { campo.current?.focus(); }, [ativa?.id]);

  function mandar(e?: FormEvent, t?: string) {
    e?.preventDefault();
    const q = (t ?? texto).trim();
    if (!q) return;
    enviar(q);
    setTexto("");
    campo.current?.focus();
  }
  const teclar = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); mandar(); }
  };

  const parar = !!animando && !texto.trim();
  const composer = (
    <form className="comp" onSubmit={(e) => mandar(e)}>
      <textarea ref={campo} rows={1} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={teclar} maxLength={300}
        placeholder={total ? "Pergunte outra coisa ou aprofunde" : "Ex.: quero aprender matrizes"} aria-label="O que você quer aprender?" />
      {parar
        ? <button type="button" className="enviar" aria-label="Parar resposta" onClick={() => terminar(animando!)}><IcParar /></button>
        : <button className="enviar" aria-label="Enviar" disabled={!texto.trim()}><IcEnviar /></button>}
    </form>
  );

  if (!ativa || total === 0) {
    return (
      <div className="chat vazio">
        <h1>Olá, {nome}.<span>O que vamos estudar hoje?</span></h1>
        {composer}
        <div className="chips2" aria-label="Sugestões">{SUGESTOES.map((s) => <button key={s} type="button" className="btn peq" onClick={() => mandar(undefined, s)}>{s}</button>)}</div>
        <p className="mute nota-mvp">Neste MVP: vetores e matrizes, do básico até somas, diagonais e transposta.</p>
      </div>
    );
  }

  return (
    <div className="chat">
      <div className="fio" aria-label="Conversa">
        {ativa.msgs.map((m) => (
          <article key={m.id} className="troca">
            <p className="eu">{m.q}</p>
            <Resposta alvo={m.alvo} estados={estados} animar={m.id === animando} aoCrescer={seguir} aoConcluir={(t) => { setAnuncio(t); terminar(m.id); }} />
          </article>
        ))}
        <div ref={fim} className="fim" />
      </div>
      <p className="so-leitor" role="status" aria-live="polite">{anuncio}</p>
      <div className="dock">{composer}</div>
    </div>
  );
}
