"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { agrupar, tituloDe } from "@/domain/conversas";
import { supabase } from "@/infra/supabase/client";
import { useConversas } from "@/lib/conversas";
import { ehStaff, useSessao } from "@/lib/sessao";
import { useTema } from "@/lib/tema";
import { LogoMarca } from "./Logo";
import { IcFeedback, IcGrafo, IcLixo, IcLua, IcMais, IcNotas, IcPainel, IcProfessor, IcSair, IcSol, } from "./Icones";

export function Sidebar({ aoNavegar, onFechar }: { aoNavegar: () => void; onFechar: () => void }) {
  const { perfil } = useSessao();
  const { conversas, ativa, abrir, novaConversa, pedirExcluir } = useConversas();
  const { tema, alternar } = useTema();
  const rota = usePathname();
  const router = useRouter();

  const itens = [
    { href: "/grafo", rotulo: "Grafo", Icone: IcGrafo },
    { href: "/notas", rotulo: "Notas", Icone: IcNotas },
    { href: "/feedback", rotulo: "Feedback", Icone: IcFeedback },
    ...(ehStaff(perfil.papel) ? [{ href: "/admin", rotulo: "Painel do professor", Icone: IcProfessor }] : []),
  ];
  const grupos = agrupar(conversas, Date.now());
  const nome = perfil.nome_completo.split(" ")[0];

  return (
    <div className="side-in">
      <div className="side-topo">
        <Link href="/inicio" className="marca" aria-label="namzu, ir para o início" onClick={() => { novaConversa(); aoNavegar(); }}><LogoMarca /><span>namzu</span></Link>
        <button type="button" className="ibtn" aria-label="Recolher menu" onClick={onFechar}><IcPainel /></button>
      </div>

      <button type="button" className="btn novo" onClick={() => { novaConversa(); aoNavegar(); router.push("/inicio"); }}><IcMais /> Nova conversa</button>

      <nav className="navs" aria-label="Seções">
        {itens.map(({ href, rotulo, Icone }) => (
          <Link key={href} href={href} onClick={aoNavegar} aria-current={rota.startsWith(href) ? "page" : undefined}><Icone /> {rotulo}</Link>
        ))}
      </nav>

      <div className="recentes">
        <h2 className="rot">Conversas</h2>
        {grupos.length === 0 && <p className="mute vazio-lado">Suas conversas aparecem aqui.</p>}
        {grupos.map((g) => (
          <section key={g.rotulo} aria-label={g.rotulo}>
            <h3 className="rot">{g.rotulo}</h3>
            <ul>
              {g.itens.map((c) => (
                <li key={c.id} className={`conv${ativa?.id === c.id && rota.startsWith("/inicio") ? " ativa" : ""}`}>
                  <button type="button" className="conv-nome" title={tituloDe(c)} onClick={() => { abrir(c.id); aoNavegar(); if (!rota.startsWith("/inicio")) router.push("/inicio"); }}>{tituloDe(c)}</button>
                  <button type="button" className="ibtn conv-del" aria-label={`Excluir conversa: ${tituloDe(c)}`} onClick={() => pedirExcluir(c.id)}><IcLixo /></button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="side-pe">
        <span className="avatar" aria-hidden="true">{nome.charAt(0).toUpperCase()}</span>
        <span className="quem"><b>{nome}</b><small className="mute">{perfil.papel}</small></span>
        <button type="button" className="ibtn" aria-label={tema === "escuro" ? "Usar tema claro" : "Usar tema escuro"} onClick={alternar}>{tema === "escuro" ? <IcSol /> : <IcLua />}</button>
        <button type="button" className="ibtn" aria-label="Sair" onClick={() => supabase().auth.signOut()}><IcSair /></button>
      </div>
    </div>
  );
}
