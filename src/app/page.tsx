"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/infra/supabase/client";
import { traduzirErro } from "@/lib/erros";

export default function Entrar() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    supabase().auth.getSession().then(({ data }) => { if (data.session) router.replace("/inicio"); });
  }, [router]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true); setMsg("");
    const { error } = await supabase().auth.signInWithPassword({ email: email.trim().toLowerCase(), password: senha });
    setOcupado(false);
    if (error) return setMsg(traduzirErro(error.message));
    router.replace("/inicio");
  }

  return (
    <main className="narrow">
      <h1>namzu</h1>
      <p className="mute">Aprenda programação praticando. Entre com seu e-mail acadêmico.</p>
      <form className="card" onSubmit={enviar}>
        {msg && <p className="msg erro">{msg}</p>}
        <label className="field"><span>E-mail acadêmico</span><input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field"><span>Senha</span><input type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
        <button className="btn pri" disabled={ocupado} style={{ width: "100%" }}>{ocupado ? "Entrando…" : "Entrar"}</button>
        <p style={{ marginBottom: 0 }}><Link href="/esqueci-senha">Esqueci minha senha</Link> · <Link href="/cadastro">Criar conta</Link></p>
      </form>
    </main>
  );
}
