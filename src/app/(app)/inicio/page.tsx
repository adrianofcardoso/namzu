"use client";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { conceitoPorId } from "@/content";
import { planejar, type Plano } from "@/domain/busca";
import { supabase } from "@/infra/supabase/client";
import { useSessao } from "@/lib/sessao";
import { useProgresso } from "@/lib/useProgresso";

const SUGESTOES = ["Quero aprender vetores", "Quero aprender matrizes", "Como achar o maior elemento de um vetor?", "Quero entender a transposta"];

export default function Inicio() {
  const { perfil } = useSessao();
  const { estados } = useProgresso();
  const [texto, setTexto] = useState("");
  const [plano, setPlano] = useState<Plano | null | "nada">(null);
  const [recentes, setRecentes] = useState<{ id: number; texto: string }[]>([]);

  const carregar = useCallback(async () => {
    const { data } = await supabase().from("consultas").select("id,texto").order("criado_em", { ascending: false }).limit(6);
    setRecentes((data ?? []) as { id: number; texto: string }[]);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  async function enviar(e?: FormEvent, t?: string) {
    e?.preventDefault();
    const q = (t ?? texto).trim();
    if (!estados || !q) return;
    const p = planejar(q, estados);
    setTexto(q); setPlano(p ?? "nada");
    await supabase().from("consultas").insert({ texto: q.slice(0, 300), aula_id: p?.alvo ?? null });
    carregar();
  }

  return (
    <>
      <h1>Olá, {perfil.nome_completo.split(" ")[0]}. O que você quer aprender hoje?</h1>
      <p className="mute">Digite o assunto. O namzu encontra a aula, monta o caminho até ele e você aprende vendo o código rodar e praticando.</p>
      <form className="prompt" onSubmit={(e) => enviar(e)}>
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ex.: quero aprender matrizes" aria-label="O que você quer aprender?" autoFocus />
        <button className="btn pri" disabled={!estados}>Buscar</button>
      </form>
      <div className="chips2">{SUGESTOES.map((s) => <button key={s} className="btn" onClick={() => enviar(undefined, s)}>{s}</button>)}</div>

      {plano === "nada" && (
        <div className="card"><h2>Ainda não tenho esse assunto</h2>
          <p style={{ marginBottom: 0 }}>Neste primeiro MVP eu cubro <b>vetores</b> e <b>matrizes</b> e seus fundamentos. Tente “vetores”, “percorrer um vetor”, “matrizes” ou “transposta”.</p></div>
      )}
      {plano && plano !== "nada" && (
        <div className="card">
          <h2>Plano de estudo: {conceitoPorId(plano.alvo)?.nome}</h2>
          {plano.caminho.length === 0 ? (
            <p>Você já domina este assunto. <Link href={`/aula/${plano.alvo}`}>Revisar a aula</Link></p>
          ) : (
            <>
              <p className="mute">{plano.caminho.length > 1 ? "Para chegar lá, o caminho é:" : "Este é o próximo passo:"}</p>
              <ol className="trilha">{plano.caminho.map((id, k) => (
                <li key={id} className={k === 0 ? "cur" : ""}><Link href={`/aula/${id}`}>{conceitoPorId(id)?.nome}</Link>{id === plano.alvo && <span className="pill">seu alvo</span>}</li>))}</ol>
              <Link className="btn pri" href={`/aula/${plano.primeiro}`} style={{ display: "inline-block", textDecoration: "none" }}>Começar: {conceitoPorId(plano.primeiro!)?.nome}</Link>
            </>
          )}
        </div>
      )}
      {recentes.length > 0 && (<><h2 style={{ marginTop: 20 }}>Suas buscas recentes</h2><div className="chips2">{recentes.map((r) => <button key={r.id} className="btn" onClick={() => enviar(undefined, r.texto)}>{r.texto}</button>)}</div></>)}
    </>
  );
}
