"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Grafo, { type NotaNo } from "@/components/Grafo";
import { conceitoPorId, conceitos, exercicios } from "@/content";
import { conversaDoConceito } from "@/domain/conversas";
import { supabase } from "@/infra/supabase/client";
import { useConversas } from "@/lib/conversas";

export default function GrafoPage() {
  const router = useRouter();
  const { conversas, iniciarConceito, progresso, topicos } = useConversas();
  const { aceitos, estados } = progresso;
  const [notas, setNotas] = useState<NotaNo[]>([]);
  const [preReq, setPreReq] = useState(false);
  useEffect(() => {
    supabase().from("notas").select("id,titulo,conceitos").limit(100).then(({ data }) => setNotas((data ?? []) as NotaNo[]));
  }, []);
  // Estudado nas conversas que existem: apagar uma conversa tira o assunto daqui.
  const marcados = useMemo(() => new Set(conceitos.filter((c) => topicos.has(c.id)).map((c) => c.id)), [topicos]);
  // Nós: assuntos estudados em conversas, dominados, ou citados por alguma nota. Ligações: só as que as notas fazem.
  const mapa = useMemo(() => {
    const ids = new Set(topicos);
    estados?.forEach((e, id) => { if (e === "adquirido") ids.add(id); });
    notas.forEach((n) => n.conceitos.forEach((c) => ids.add(c)));
    return new Map([...ids].filter((id) => conceitoPorId(id)).map((id) => [id, estados?.get(id) ?? "a_estudar"] as const));
  }, [topicos, estados, notas]);
  if (!estados) return <p className="mute">Carregando seu progresso…</p>;

  const abrir = (id: string) => { iniciarConceito(id); router.push("/inicio"); };
  const lista = [...estados.entries()].filter(([, e]) => e !== "adquirido");
  const adquiridos = [...estados.values()].filter((e) => e === "adquirido").length;
  return (
    <>
      <h1>Seu grafo</h1>
      <p className="mute">Cada ponto é um assunto estudado numa conversa; clique para voltar a ela. Um assunto só se liga a outro por uma nota: <code>#tag</code> liga a nota ao assunto em conversa e <code>[[assunto]]</code> a outro assunto. O grafo cresce quando você resolve todos os exercícios de um assunto. O progresso pertence às conversas: ao apagar uma, somem também os exercícios resolvidos nela e o que ela trouxe para o grafo.</p>
      <div className="stats">
        <div className="stat"><small>Assuntos dominados</small><b>{adquiridos}</b></div>
        <div className="stat"><small>Exercícios resolvidos</small><b>{aceitos.size} / {exercicios.length}</b></div>
        <div className="stat"><small>Assuntos estudados</small><b>{marcados.size}</b></div>
      </div>
      {mapa.size === 0
        ? <div className="card"><p style={{ margin: 0 }}>Seu grafo está vazio. Cada assunto que você estudar numa conversa vira um nó aqui, e as notas com <code>#tag</code> e <code>[[assunto]]</code> ligam os assuntos entre si.</p></div>
        : <Grafo estados={mapa} notas={notas} marcados={marcados} preRequisitos={preReq} onAbrir={abrir} />}
      <label className="mute" style={{ display: "inline-flex", gap: 8, alignItems: "center", fontSize: 14 }}>
        <input type="checkbox" checked={preReq} onChange={(e) => setPreReq(e.target.checked)} /> Mostrar a ordem sugerida entre assuntos (pré-requisitos)
      </label>
      <p className="mute" style={{ fontSize: 13 }}>
        <span className="dot" style={{ background: "var(--ok)" }} />dominado <span className="dot" style={{ background: "var(--warn)", marginLeft: 12 }} />em progresso <span className="dot" style={{ border: "2px dashed var(--acc)", marginLeft: 12 }} />citado em nota, ainda não estudado <span className="dot" style={{ background: "#B58CF0", borderRadius: 2, marginLeft: 12 }} />nota <span className="dot" style={{ border: "1.5px solid var(--acc)", marginLeft: 12 }} />estudado no chat
      </p>
      <h2 style={{ marginTop: 20 }}>Para estudar agora</h2>
      <div className="lista">
        {lista.length === 0 && <p className="mute">Você concluiu tudo que está liberado. Parabéns!</p>}
        {lista.map(([id, e]) => (
          <button key={id} type="button" onClick={() => abrir(id)}><span>{conceitoPorId(id)?.nome}</span><span className="mute">{conversaDoConceito(conversas, id) ? "continuar conversa" : marcados.has(id) ? "estudado" : e === "em_progresso" ? "em progresso" : "a estudar"}</span></button>
        ))}
      </div>
    </>
  );
}
