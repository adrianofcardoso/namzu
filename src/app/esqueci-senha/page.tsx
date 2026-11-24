"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { supabase } from "@/infra/supabase/client";
import { traduzirErro } from "@/lib/erros";

export default function EsqueciSenha() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true); setMsg(null);
    const { error } = await supabase().auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/redefinir-senha` });
    setOcupado(false);
    if (error && /rate|many/i.test(error.message)) return setMsg({ tipo: "erro", texto: traduzirErro(error.message) });
    setMsg({ tipo: "sucesso", texto: "Se este e-mail tiver cadastro, enviamos um link para criar uma nova senha. Veja também o spam." });
  }

  return (
    <main className="narrow">
      <h1>Esqueci minha senha</h1>
      <form className="card" onSubmit={enviar}>
        {msg && <p className={`msg ${msg.tipo}`}>{msg.texto}</p>}
        <label className="field"><span>E-mail acadêmico</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <button className="btn pri" disabled={ocupado} style={{ width: "100%" }}>{ocupado ? "Enviando…" : "Enviar link"}</button>
        <p style={{ marginBottom: 0 }}><Link href="/">Voltar</Link></p>
      </form>
    </main>
  );
}
