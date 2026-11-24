"use client";
import { useState, type FormEvent } from "react";
import { CATEGORIAS, validarFeedback } from "@/domain/feedback";
import { tokenAtual } from "@/infra/supabase/client";

const PARTES = ["Início (busca)", "Aulas e animações", "Prática (Check e Submit)", "Trilha e grafo", "Notas", "Cadastro e login", "Outra parte"];

export default function Feedback() {
  const [categoria, setCategoria] = useState("");
  const [nota, setNota] = useState(0);
  const [pagina, setPagina] = useState(PARTES[1]);
  const [mensagem, setMensagem] = useState("");
  const [msg, setMsg] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const erro = validarFeedback({ categoria, nota, mensagem, pagina });
    if (erro) return setMsg({ tipo: "erro", texto: erro });
    setOcupado(true); setMsg(null);
    const r = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await tokenAtual()}` }, body: JSON.stringify({ categoria, nota, mensagem, pagina }) });
    const j = await r.json().catch(() => ({}));
    setOcupado(false);
    if (!r.ok) return setMsg({ tipo: "erro", texto: j.erro ?? "Não foi possível enviar agora." });
    setMsg({ tipo: "sucesso", texto: "Obrigado! Sua opinião chegou ao professor e vai ajudar a melhorar o namzu." });
    setMensagem(""); setNota(0); setCategoria("");
  }

  return (
    <div style={{ maxWidth: 620 }}>
      <h1>Sua opinião melhora o namzu</h1>
      <p className="mute">Conte o que funcionou, o que travou ou o que você gostaria de ver. Leva um minuto.</p>
      <form className="card" onSubmit={enviar}>
        {msg && <p className={`msg ${msg.tipo}`}>{msg.texto}</p>}
        <div className="field"><span>Sobre o quê?</span>
          <div className="chips">{CATEGORIAS.map((c) => <button type="button" key={c.id} aria-pressed={categoria === c.id} onClick={() => setCategoria(c.id)}>{c.rotulo}</button>)}</div></div>
        <label className="field"><span>Em qual parte do sistema?</span><select value={pagina} onChange={(e) => setPagina(e.target.value)}>{PARTES.map((p) => <option key={p}>{p}</option>)}</select></label>
        <div className="field"><span>Como foi sua experiência? (1 = ruim, 5 = ótima)</span>
          <div className="estrelas" role="radiogroup" aria-label="Nota">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} role="radio" aria-checked={nota === n} aria-label={`${n} de 5`} className={n <= nota ? "on" : ""} onClick={() => setNota(n)}>★</button>)}</div></div>
        <label className="field"><span>Sua mensagem</span><textarea rows={5} maxLength={2000} value={mensagem} onChange={(e) => setMensagem(e.target.value)} placeholder="O que você mudaria? O que não ficou claro?" /></label>
        <p className="mute" style={{ fontSize: 12, marginTop: -6 }}>{mensagem.length}/2000</p>
        <button className="btn pri" disabled={ocupado}>{ocupado ? "Enviando…" : "Enviar feedback"}</button>
      </form>
    </div>
  );
}
