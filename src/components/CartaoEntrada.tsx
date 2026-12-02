"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { DOMINIOS, emailAcademico, validarCadastro } from "@/domain/cadastro";
import { supabase } from "@/infra/supabase/client";
import { mensagemOAuth, traduzirErro } from "@/lib/erros";
import { IcCheck, IcOlho, IcOlhoRiscado } from "./Icones";
import Link from "next/link";

type Aba = "entrar" | "criar";
type Msg = { texto: string; semCadastro?: boolean };

// "G" do Google, nas cores da marca (exigência das diretrizes do botão de login).
const GoogleG = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

function CampoSenha({ rotulo, valor, aoMudar, autoComplete, id }: { rotulo: string; valor: string; aoMudar: (v: string) => void; autoComplete: string; id: string }) {
  const [ver, setVer] = useState(false);
  return (
    <div className="lg-campo">
      <label htmlFor={id}>{rotulo}</label>
      <div className="lg-senha-caixa">
        <input id={id} type={ver ? "text" : "password"} autoComplete={autoComplete} required value={valor} onChange={(e) => aoMudar(e.target.value)} />
        <button type="button" className="ibtn lg-olho" aria-label={ver ? "Ocultar senha" : "Mostrar senha"} aria-pressed={ver} onClick={() => setVer(!ver)}>{ver ? <IcOlhoRiscado /> : <IcOlho />}</button>
      </div>
    </div>
  );
}

/** Caixa de acesso: Entrar (Google ou e-mail e senha) e Criar conta no mesmo lugar, sem trocar de página. */
export function CartaoEntrada() {
  const router = useRouter();
  const [aba, setAba] = useState<Aba>("entrar");
  const [msg, setMsg] = useState<Msg | null>(null);
  const [ocupado, setOcupado] = useState<"" | "google" | "senha" | "criar">("");
  const [e, setE] = useState({ email: "", senha: "" });
  const [c, setC] = useState({ nome: "", email: "", matricula: "", senha: "" });
  const [aceite, setAceite] = useState(false);
  const [criou, setCriou] = useState<string | null>(null);
  const abas = useRef<HTMLDivElement>(null);

  // Ao voltar do Google o resultado vem na URL (erro, ou o token que o cliente do Supabase troca por sessão); ?aba=criar abre o cadastro.
  useEffect(() => {
    const h = new URLSearchParams(location.hash.replace(/^#/, "")), q = new URLSearchParams(location.search);
    const codigo = h.get("error") ?? q.get("error"), desc = h.get("error_description") ?? q.get("error_description");
    if (codigo || desc) { setMsg(mensagemOAuth(codigo, desc)); history.replaceState(null, "", location.pathname); }
    else if (h.get("access_token")) setOcupado("google");
    if (q.get("aba") === "criar") setAba("criar");
  }, []);

  function mudar(a: Aba) { setAba(a); setMsg(null); setCriou(null); }
  function teclarAbas(ev: KeyboardEvent) {
    if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
    ev.preventDefault();
    const nova: Aba = aba === "entrar" ? "criar" : "entrar";
    mudar(nova);
    abas.current?.querySelector<HTMLElement>(`#aba-${nova}`)?.focus();
  }

  async function google() {
    setOcupado("google"); setMsg(null);
    // Sem "hd": o banco aceita subdomínios da instituição (ex.: discente.ufma.br), que o filtro do Google esconderia.
    const { error } = await supabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin, queryParams: { prompt: "select_account" } } });
    if (error) { setOcupado(""); setMsg(mensagemOAuth(error.name, error.message)); }
  }

  async function entrar(ev: FormEvent) {
    ev.preventDefault();
    setOcupado("senha"); setMsg(null);
    const { error } = await supabase().auth.signInWithPassword({ email: e.email.trim().toLowerCase(), password: e.senha });
    setOcupado("");
    if (error) return setMsg({ texto: traduzirErro(error.message) });
    router.replace("/inicio");
  }

  async function criar(ev: FormEvent) {
    ev.preventDefault();
    const erro = validarCadastro(c) ?? (!aceite ? "É preciso aceitar o termo de participação." : null);
    if (erro) return setMsg({ texto: erro });
    setOcupado("criar"); setMsg(null);
    const r = await fetch("/api/cadastro", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...c, consentimento: aceite }) });
    const j = await r.json().catch(() => ({}));
    setOcupado("");
    if (!r.ok) return setMsg({ texto: j.erro ?? "Não foi possível concluir o cadastro." });
    setCriou(c.email.trim());
  }

  const avisoEmail = c.email.includes("@") && !emailAcademico(c.email);
  const dominios = DOMINIOS.map((d) => `@${d}`).join(", ");
  return (
    <section className="lg-cartao" aria-label="Entrar ou criar conta">
      <div className="lg-abas" role="tablist" aria-label="Acesso" ref={abas} onKeyDown={teclarAbas}>
        <span className="lg-abas-marca" aria-hidden="true" style={{ transform: aba === "entrar" ? "none" : "translateX(100%)" }} />
        <button type="button" role="tab" id="aba-entrar" aria-selected={aba === "entrar"} aria-controls="painel-acesso" tabIndex={aba === "entrar" ? 0 : -1} onClick={() => mudar("entrar")}>Entrar</button>
        <button type="button" role="tab" id="aba-criar" aria-selected={aba === "criar"} aria-controls="painel-acesso" tabIndex={aba === "criar" ? 0 : -1} onClick={() => mudar("criar")}>Criar conta</button>
      </div>

      <div id="painel-acesso" role="tabpanel" aria-labelledby={`aba-${aba}`} className="lg-painel" key={`${aba}${criou ? "-ok" : ""}`}>
        {msg && (
          <p className="msg erro" role="alert">
            {msg.texto}{msg.semCadastro && <> <button type="button" className="lg-linkinline" onClick={() => mudar("criar")}>Criar conta</button></>}
          </p>
        )}

        {criou ? (
          <div className="lg-feito" role="status">
            <span className="lg-feito-icone" aria-hidden="true"><IcCheck /></span>
            <h2>Confira seu e-mail</h2>
            <p>Enviamos um link de confirmação para <b>{criou}</b>. Abra-o para ativar a conta (veja também o spam).</p>
            <button type="button" className="lg-enviar" onClick={() => { setE({ email: criou, senha: "" }); mudar("entrar"); }}>Ir para entrar</button>
          </div>
        ) : aba === "entrar" ? (
          <>
            <button type="button" className="lg-google" onClick={google} disabled={ocupado !== ""}>
              {ocupado === "google" ? <span className="lg-giro" aria-hidden="true" /> : <GoogleG />}
              {ocupado === "google" ? "Entrando…" : "Continuar com o Google"}
            </button>
            <p className="lg-dica">Use o e-mail da sua instituição ({dominios}).</p>
            <div className="lg-ou" aria-hidden="true"><span>ou com e-mail</span></div>
            <form className="lg-form" onSubmit={entrar}>
              <div className="lg-campo"><label htmlFor="e-email">E-mail acadêmico</label><input id="e-email" type="email" autoComplete="email" required value={e.email} onChange={(x) => setE({ ...e, email: x.target.value })} /></div>
              <CampoSenha id="e-senha" rotulo="Senha" valor={e.senha} aoMudar={(senha) => setE({ ...e, senha })} autoComplete="current-password" />
              <Link href="/esqueci-senha" className="lg-esqueci">Esqueci minha senha</Link>
              <button className="lg-enviar" disabled={ocupado !== ""}>{ocupado === "senha" ? "Entrando…" : "Entrar com e-mail"}</button>
            </form>
          </>
        ) : (
          <form className="lg-form" onSubmit={criar} noValidate>
            <div className="lg-campo"><label htmlFor="c-nome">Nome completo</label><input id="c-nome" autoComplete="name" required value={c.nome} onChange={(x) => setC({ ...c, nome: x.target.value })} /></div>
            <div className="lg-campo">
              <label htmlFor="c-email">E-mail acadêmico</label>
              <input id="c-email" type="email" autoComplete="email" required aria-describedby="c-email-aviso" value={c.email} onChange={(x) => setC({ ...c, email: x.target.value })} />
              <p id="c-email-aviso" className="lg-aviso" aria-live="polite">{avisoEmail ? `Use o e-mail da instituição (${dominios}).` : ""}</p>
            </div>
            <div className="lg-campo">
              <label htmlFor="c-mat">Matrícula</label>
              <input id="c-mat" inputMode="numeric" pattern="[0-9]*" maxLength={15} autoComplete="off" required aria-describedby="c-mat-dica" value={c.matricula} onChange={(x) => setC({ ...c, matricula: x.target.value.replace(/\D/g, "") })} />
              <p id="c-mat-dica" className="lg-aviso lg-neutro">Somente números, de 6 a 15 dígitos.</p>
            </div>
            <CampoSenha id="c-senha" rotulo="Senha" valor={c.senha} aoMudar={(senha) => setC({ ...c, senha })} autoComplete="new-password" />
            <p className={`lg-req${c.senha.length >= 8 ? " ok" : ""}`}><IcCheck /> Mínimo de 8 caracteres</p>
            <label className="lg-termo"><input type="checkbox" checked={aceite} onChange={(x) => setAceite(x.target.checked)} /><span>Concordo em participar e em ter meus dados de uso (acertos, erros e anotações) registrados para fins acadêmicos, conforme o termo apresentado pelo professor.</span></label>
            <button className="lg-enviar pri" disabled={ocupado !== ""}>{ocupado === "criar" ? "Criando…" : "Criar conta"}</button>
          </form>
        )}
      </div>
    </section>
  );
}
