"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/infra/supabase/client";
import { ehStaff, SessaoCtx, type Perfil } from "@/lib/sessao";
import { useUso } from "@/lib/useUso";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const rota = usePathname();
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
  const item = (href: string, rotulo: string) => <Link href={href} className={rota.startsWith(href) ? "ativo" : ""}>{rotulo}</Link>;
  return (
    <SessaoCtx.Provider value={s}>
      <nav className="topo">
        <b>✦ namzu</b>
        {item("/inicio", "Início")}{item("/painel", "Trilha")}{item("/notas", "Notas")}{item("/feedback", "Feedback")}
        {ehStaff(s.perfil.papel) && item("/admin", "Painel do professor")}
        <span className="mute">{s.perfil.nome_completo.split(" ")[0]}</span>
        <button onClick={() => supabase().auth.signOut()}>Sair</button>
      </nav>
      <main className="wrap">{children}</main>
    </SessaoCtx.Provider>
  );
}
