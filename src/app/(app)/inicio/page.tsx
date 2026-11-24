"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { IcEnviar } from "@/components/Icones";
import { conceitoPorId } from "@/content";
import { caminho } from "@/domain/busca";
import type { EstadoConceito } from "@/domain/grafo";
import { useConversas } from "@/lib/conversas";
import { useSessao } from "@/lib/sessao";
import { useProgresso } from "@/lib/useProgresso";

const SUGESTOES = ["Quero aprender vetores", "Quero aprender matrizes", "Como achar o maior elemento de um vetor?", "Quero entender a transposta"];

function Resposta({ alvo, estados, ultima }: { alvo: string | null; estados: Map<string, EstadoConceito> | null; ultima: boolean }) {
  if (!alvo) return <div className="card"><h3>Ainda não tenho esse assunto</h3><p style={{ marginBottom: 0 }}>Neste primeiro MVP eu cubro <b>vetores</b> e <b>matrizes</b> e seus fundamentos. Tente “vetores”, “percorrer um vetor”, “matrizes” ou “transposta”.</p></div>;
  if (!estados) return <p className="mute">Montando o seu caminho…</p>;
  const adq = new Set([...estados.entries()].filter(([, e]) => e === "adquirido").map(([id]) => id));
  const cam = caminho(alvo, adq);
  const nome = conceitoPorId(alvo)?.nome;
  return (
    <div className="card">
      <h3>Plano de estudo: {nome}</h3>
      {cam.length === 0 ? (
        <p style={{ marginBottom: 0 }}>Você já domina este assunto. <Link href={`/aula/${alvo}`}>Revisar a aula</Link></p>
      ) : (
        <>
          <p className="mute">{cam.length > 1 ? "Para chegar lá, o caminho é:" : "Este é o próximo passo:"}</p>
          <ol className="trilha">{cam.map((id, k) => (
            <li key={id} className={k === 0 ? "cur" : ""}><Link href={`/aula/${id}`}>{conceitoPorId(id)?.nome}</Link>{id === alvo && <span className="pill">seu alvo</span>}</li>))}</ol>
          {ultima && <Link className="btn pri" href={`/aula/${cam[0]}`}>Começar: {conceitoPorId(cam[0])?.nome}</Link>}
        </>
      )}
    </div>
  );
}

export default function Inicio() {
  const { perfil } = useSessao();
  const { estados } = useProgresso();
  const { ativa, enviar } = useConversas();
  const [texto, setTexto] = useState("");
  const campo = useRef<HTMLTextAreaElement>(null);
  const fim = useRef<HTMLDivElement>(null);
  const nome = perfil.nome_completo.split(" ")[0];
  const total = ativa?.msgs.length ?? 0;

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

  const composer = (
    <form className="comp" onSubmit={(e) => mandar(e)}>
      <textarea ref={campo} rows={1} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={teclar} maxLength={300}
        placeholder={total ? "Pergunte outra coisa ou aprofunde" : "Ex.: quero aprender matrizes"} aria-label="O que você quer aprender?" />
      <button className="enviar" aria-label="Enviar" disabled={!texto.trim()}><IcEnviar /></button>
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
      <div className="fio" role="log" aria-live="polite" aria-label="Conversa">
        {ativa.msgs.map((m, i) => (
          <article key={m.id} className="troca">
            <p className="eu">{m.q}</p>
            <Resposta alvo={m.alvo} estados={estados} ultima={i === total - 1} />
          </article>
        ))}
        <div ref={fim} />
      </div>
      <div className="dock">{composer}</div>
    </div>
  );
}
