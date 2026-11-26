"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { IcLixo, IcPainel } from "@/components/Icones";
import { ModaisConversa } from "@/components/ModaisConversa";
import { Sidebar } from "@/components/Sidebar";
import { supabase } from "@/infra/supabase/client";
import { tituloDe } from "@/domain/conversas";
import { ConversasProvider, useConversas } from "@/lib/conversas";
import { SessaoCtx, type Perfil } from "@/lib/sessao";
import { useUso } from "@/lib/useUso";

const CHAVE_MENU = "namzu:menu";
const ehTela = () => typeof window !== "undefined" && matchMedia("(min-width: 901px)").matches;

function Casca({ children }: { children: React.ReactNode }) {
  const rota = usePathname();
  const { ativa, pedirExcluir } = useConversas();
  // Telas largas lembram a escolha; no celular o menu começa fechado.
  const [aberto, setAberto] = useState(() => {
    if (!ehTela()) return false;
    try { return localStorage.getItem(CHAVE_MENU) !== "0"; } catch { return true; }
  });
  const mudar = (v: boolean) => {
    setAberto(v);
    if (ehTela()) try { localStorage.setItem(CHAVE_MENU, v ? "1" : "0"); } catch { /* ignora */ }
  };
  const fecharNoCelular = () => { if (!ehTela()) setAberto(false); };
  const noChat = rota.startsWith("/inicio") && !!ativa;

  return (
    <div className={`app${aberto ? "" : " fechada"}`}>
      <aside className="side" id="menu-lateral" aria-label="Menu principal" inert={!aberto}>
        <Sidebar aoNavegar={fecharNoCelular} onFechar={() => mudar(false)} />
      </aside>
      {aberto && <div className="scrim" onClick={() => mudar(false)} aria-hidden="true" />}
      <div className="miolo">
        <header className="topo2">
          {!aberto && <button type="button" className="ibtn" aria-label="Abrir menu" aria-controls="menu-lateral" aria-expanded={false} onClick={() => mudar(true)}><IcPainel /></button>}
          {noChat && <><h2 className="topo-titulo">{tituloDe(ativa!)}</h2><button type="button" className="ibtn" aria-label="Excluir esta conversa" onClick={() => pedirExcluir(ativa!.id)}><IcLixo /></button></>}
        </header>
        <main className={rota.startsWith("/inicio") ? "wrap largo" : "wrap"}>{children}</main>
      </div>
      <ModaisConversa />
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [s, setS] = useState<{ userId: string; perfil: Perfil } | null>(null);
  useUso(!!s);

  useEffect(() => {
    const cli = supabase();
    cli.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/");
      const { data: p } = await cli.from("perfis").select("nome_completo,matricula,papel").eq("id", data.session.user.id).single();
      if (!p) return router.replace("/");
      setS({ userId: data.session.user.id, perfil: p as Perfil });
      cli.rpc("registrar_acesso");
    });
    const { data: sub } = cli.auth.onAuthStateChange((_ev, ses) => { if (!ses) router.replace("/"); });
    return () => sub.subscription.unsubscribe();
  }, [router]);

  if (!s) return <p className="wrap mute">Carregando…</p>;
  return (
    <SessaoCtx.Provider value={s}>
      <ConversasProvider userId={s.userId}><Casca>{children}</Casca></ConversasProvider>
    </SessaoCtx.Provider>
  );
}
