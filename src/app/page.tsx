"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CartaoEntrada } from "@/components/CartaoEntrada";
import { IcLua, IcSol } from "@/components/Icones";
import { LogoMarca } from "@/components/Logo";
import { ZonaProduto } from "@/components/ZonaProduto";
import { supabase } from "@/infra/supabase/client";
import { useTema } from "@/lib/tema";

export default function Entrar() {
  const router = useRouter();
  const { tema, alternar } = useTema();
  useEffect(() => {
    supabase().auth.getSession().then(({ data }) => { if (data.session) router.replace("/inicio"); });
  }, [router]);

  return (
    <div className="lg">
      <header className="lg-topo">
        <Link href="/" className="marca" aria-label="namzu"><LogoMarca /><span>namzu</span></Link>
        <button type="button" className="ibtn" aria-label={tema === "escuro" ? "Usar tema claro" : "Usar tema escuro"} onClick={alternar}>{tema === "escuro" ? <IcSol /> : <IcLua />}</button>
      </header>

      <main className="lg-esq">
        <h1 className="lg-titulo">
          <span className="lg-linha"><span style={{ "--i": 0 } as React.CSSProperties}>De estudante</span></span>
          <span className="lg-linha"><span style={{ "--i": 1 } as React.CSSProperties}>para <em>estudante</em>.</span></span>
        </h1>
        <p className="lg-sub">Um jeito diferente de aprender.</p>
        <CartaoEntrada />
      </main>

      <ZonaProduto />
    </div>
  );
}
