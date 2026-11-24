"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { conceitoPorId, conceitos } from "@/content";
import { extrairTags, ligarConceitos } from "@/domain/notas";
import { supabase } from "@/infra/supabase/client";

type Nota = { id: string; titulo: string; pasta: string; corpo: string; tags: string[]; conceitos: string[]; criado_em: string };

export default function Notas() {
  const [notas, setNotas] = useState<Nota[] | null>(null);
  const [f, setF] = useState({ titulo: "", pasta: "Geral", corpo: "", conceito: "" });
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    const { data } = await supabase().from("notas").select("id,titulo,pasta,corpo,tags,conceitos,criado_em").order("criado_em", { ascending: false }).limit(300);
    setNotas((data ?? []) as Nota[]);
  }, []);
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("conceito");
    if (c && conceitoPorId(c)) setF((x) => ({ ...x, conceito: c }));
    carregar();
  }, [carregar]);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErro("");
    const texto = `${f.titulo}\n${f.corpo}`;
    const { error } = await supabase().from("notas").insert({
      titulo: f.titulo.trim(), pasta: f.pasta.trim() || "Geral", corpo: f.corpo,
      tags: extrairTags(texto), conceitos: ligarConceitos(texto, conceitos, f.conceito || null),
    });
    if (error) return setErro("Não foi possível salvar a nota.");
    setF({ ...f, titulo: "", corpo: "" });
    carregar();
  }
  async function apagar(id: string) { await supabase().from("notas").delete().eq("id", id); carregar(); }

  const pastas = [...new Set((notas ?? []).map((n) => n.pasta))].sort();
  return (
    <>
      <h1>Minhas notas</h1>
      <p className="mute">Use #tags e [[Conceito]] no texto: a nota é ligada automaticamente aos conceitos citados. Suas notas são privadas.</p>
      <form className="card" onSubmit={salvar}>
        {erro && <p className="msg erro">{erro}</p>}
        <div className="grid2">
          <label className="field"><span>Título</span><input required maxLength={120} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></label>
          <label className="field"><span>Pasta</span><input list="pastas" value={f.pasta} onChange={(e) => setF({ ...f, pasta: e.target.value })} /><datalist id="pastas">{pastas.map((p) => <option key={p} value={p} />)}</datalist></label>
        </div>
        <label className="field"><span>Conceito (opcional)</span>
          <select value={f.conceito} onChange={(e) => setF({ ...f, conceito: e.target.value })}><option value="">Detectar automaticamente</option>{conceitos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label className="field"><span>Explique com suas palavras</span><textarea required rows={5} maxLength={20000} value={f.corpo} onChange={(e) => setF({ ...f, corpo: e.target.value })} /></label>
        <button className="btn pri">Salvar nota</button>
      </form>
      {notas === null && <p className="mute">Carregando…</p>}
      {pastas.map((p) => (
        <section key={p}>
          <h2>📁 {p}</h2>
          {notas!.filter((n) => n.pasta === p).map((n) => (
            <div className="card" key={n.id}>
              <b>{n.titulo}</b>
              <p style={{ whiteSpace: "pre-wrap", margin: "6px 0" }}>{n.corpo}</p>
              {n.conceitos.map((c) => <span className="pill" key={c}>🔗 {conceitoPorId(c)?.nome}</span>)}
              {n.tags.map((t) => <span className="pill" key={t}>#{t}</span>)}
              <div><button className="btn" onClick={() => apagar(n.id)}>Apagar</button></div>
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
