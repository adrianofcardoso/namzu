"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Grafo, { type NotaNo } from "@/components/Grafo";
import { conceitoPorId, exercicios } from "@/content";
import { supabase } from "@/infra/supabase/client";
import { useProgresso } from "@/lib/useProgresso";

export default function Painel() {
  const router = useRouter();
  const { dados, estados } = useProgresso();
  const [notas, setNotas] = useState<NotaNo[]>([]);
  useEffect(() => {
    supabase().from("notas").select("id,titulo,conceitos").limit(100).then(({ data }) => setNotas((data ?? []) as NotaNo[]));
  }, []);
  if (!dados || !estados) return <p className="mute">Carregando seu progresso…</p>;
  const lista = [...estados.entries()].filter(([, e]) => e !== "adquirido");
  const adquiridos = [...estados.values()].filter((e) => e === "adquirido").length;
  return (
    <>
      <h1>Sua trilha</h1>
      <p className="mute">O grafo cresce quando você resolve todos os exercícios de uma aula. Clique em um ponto para estudar.</p>
      <div className="stats">
        <div className="stat"><small>Aulas dominadas</small><b>{adquiridos}</b></div>
        <div className="stat"><small>Exercícios resolvidos</small><b>{dados.aceitos.size} / {exercicios.length}</b></div>
      </div>
      <Grafo estados={estados} notas={notas} onAbrir={(id) => router.push(`/aula/${id}`)} />
      <p className="mute" style={{ fontSize: 13 }}>
        <span className="dot" style={{ background: "var(--ok)" }} />dominada <span className="dot" style={{ background: "var(--warn)", marginLeft: 12 }} />em progresso <span className="dot" style={{ border: "2px dashed var(--acc)", marginLeft: 12 }} />a estudar <span className="dot" style={{ background: "#B58CF0", borderRadius: 2, marginLeft: 12 }} />nota
      </p>
      <h2 style={{ marginTop: 20 }}>Para estudar agora</h2>
      <div className="lista">
        {lista.length === 0 && <p className="mute">Você concluiu tudo que está liberado. Parabéns!</p>}
        {lista.map(([id, e]) => (
          <Link key={id} href={`/aula/${id}`}><span>{conceitoPorId(id)?.nome}</span><span className="mute">{e === "em_progresso" ? "em progresso" : "a estudar"}</span></Link>
        ))}
      </div>
    </>
  );
}
