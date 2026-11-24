"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { DOMINIOS, validarCadastro } from "@/domain/cadastro";

export default function Cadastro() {
  const [f, setF] = useState({ nome: "", email: "", matricula: "", senha: "", confirmar: "" });
  const [aceite, setAceite] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const erro = validarCadastro(f) ?? (f.senha !== f.confirmar ? "As senhas não são iguais." : !aceite ? "É preciso aceitar o termo de participação." : null);
    if (erro) return setMsg({ tipo: "erro", texto: erro });
    setOcupado(true); setMsg(null);
    const r = await fetch("/api/cadastro", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, consentimento: aceite }) });
    const j = await r.json().catch(() => ({}));
    setOcupado(false);
    if (!r.ok) return setMsg({ tipo: "erro", texto: j.erro ?? "Não foi possível concluir o cadastro." });
    setMsg({ tipo: "sucesso", texto: `Quase lá! Enviamos um link de confirmação para ${f.email.trim()}. Abra-o para ativar a conta (veja também o spam).` });
  }

  return (
    <main className="narrow">
      <h1>Criar conta</h1>
      <p className="mute">Use seu e-mail acadêmico ({DOMINIOS.map((d) => "@" + d).join(", ")}).</p>
      <form className="card" onSubmit={enviar}>
        {msg && <p className={`msg ${msg.tipo}`}>{msg.texto}</p>}
        <label className="field"><span>Nome completo</span><input required autoComplete="name" value={f.nome} onChange={set("nome")} /></label>
        <label className="field"><span>E-mail acadêmico</span><input type="email" required autoComplete="email" value={f.email} onChange={set("email")} /></label>
        <label className="field"><span>Matrícula (somente números)</span><input required inputMode="numeric" value={f.matricula} onChange={set("matricula")} /></label>
        <label className="field"><span>Senha (mínimo 8 caracteres)</span><input type="password" required autoComplete="new-password" value={f.senha} onChange={set("senha")} /></label>
        <label className="field"><span>Confirmar senha</span><input type="password" required autoComplete="new-password" value={f.confirmar} onChange={set("confirmar")} /></label>
        <label style={{ display: "flex", gap: 8, fontSize: 13, marginBottom: 12 }}>
          <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
          <span>Concordo em participar e em ter meus dados de uso (acertos, erros e anotações) registrados para fins acadêmicos, conforme o termo apresentado pelo professor.</span>
        </label>
        <button className="btn pri" disabled={ocupado} style={{ width: "100%" }}>{ocupado ? "Criando…" : "Criar conta"}</button>
        <p style={{ marginBottom: 0 }}>Já tem conta? <Link href="/">Entrar</Link></p>
      </form>
    </main>
  );
}
