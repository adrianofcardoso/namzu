"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/infra/supabase/client";
import { traduzirErro } from "@/lib/erros";

export default function RedefinirSenha() {
  const router = useRouter();
  const [pronto, setPronto] = useState(false);
  const [expirou, setExpirou] = useState(false);
  const [senha, setSenha] = useState("");
  const [conf, setConf] = useState("");
  const [msg, setMsg] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);

  useEffect(() => {
    const s = supabase();
    const { data: sub } = s.auth.onAuthStateChange((ev) => { if (ev === "PASSWORD_RECOVERY" || ev === "SIGNED_IN") setPronto(true); });
    s.auth.getSession().then(({ data }) => { if (data.session) setPronto(true); });
    const t = setTimeout(() => setExpirou(true), 5000);
    return () => { sub.subscription.unsubscribe(); clearTimeout(t); };
  }, []);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (senha.length < 8) return setMsg({ tipo: "erro", texto: "A senha precisa ter pelo menos 8 caracteres." });
    if (senha !== conf) return setMsg({ tipo: "erro", texto: "As senhas não são iguais." });
    const { error } = await supabase().auth.updateUser({ password: senha });
    if (error) return setMsg({ tipo: "erro", texto: traduzirErro(error.message) });
    setMsg({ tipo: "sucesso", texto: "Senha alterada! Entrando…" });
    setTimeout(() => router.replace("/inicio"), 1200);
  }

  return (
    <main className="narrow">
      <h1>Nova senha</h1>
      {!pronto && expirou && <p className="msg erro">Link inválido ou expirado. Peça um novo em “Esqueci minha senha”.</p>}
      {pronto && (
        <form className="card" onSubmit={enviar}>
          {msg && <p className={`msg ${msg.tipo}`}>{msg.texto}</p>}
          <label className="field"><span>Nova senha</span><input type="password" required autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
          <label className="field"><span>Confirmar nova senha</span><input type="password" required autoComplete="new-password" value={conf} onChange={(e) => setConf(e.target.value)} /></label>
          <button className="btn pri" style={{ width: "100%" }}>Salvar senha</button>
        </form>
      )}
    </main>
  );
}
