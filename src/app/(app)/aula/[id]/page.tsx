"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import Tracer from "@/components/Tracer";
import { animacoesDoConceito, conceitoPorId, exerciciosDoConceito } from "@/content";
import { useProgresso } from "@/lib/useProgresso";

export default function AulaPage() {
  const { id } = useParams<{ id: string }>();
  const c = conceitoPorId(id);
  const { dados, estados } = useProgresso();
  if (!c) return <p>Aula não encontrada. <Link href="/painel">Voltar</Link></p>;
  if (!dados || !estados) return <p className="mute">Carregando…</p>;
  if (!estados.has(c.id)) return <p>Esta aula ainda está bloqueada. Conclua os pré-requisitos primeiro. <Link href="/painel">Ver a trilha</Link></p>;
  const anims = animacoesDoConceito(c.id), exs = exerciciosDoConceito(c.id);
  return (
    <>
      <p><Link href="/painel">← Trilha</Link></p>
      <h1>{c.nome}</h1>
      <p className="mute">{c.modulo} · {c.resumo}</p>
      {c.pre_requisitos.length > 0 && <p style={{ fontSize: 13 }}>Pré-requisitos: {c.pre_requisitos.map((p) => <Link key={p} href={`/aula/${p}`} className="pill">{conceitoPorId(p)?.nome}</Link>)}</p>}
      {c.secoes.map((s, k) => (
        <section key={k} className="card">
          <h2>{s.titulo}</h2>
          {s.texto.map((t, j) => <p key={j}>{t}</p>)}
          {s.anim !== null && anims[s.anim] && <Tracer codigo={anims[s.anim].codigo} passos={anims[s.anim].passos} fluxo={anims[s.anim].fluxo} titulo={`Veja rodando: ${anims[s.anim].titulo}`} />}
        </section>
      ))}
      {c.erros.length > 0 && <div className="card"><h2>Erros comuns</h2><ul>{c.erros.map((e, k) => <li key={k}>{e}</li>)}</ul></div>}
      <h2>Agora pratique</h2>
      <div className="lista">
        {exs.map((e) => (
          <Link key={e.id} href={`/pratica/${e.id}`}>
            <span>{e.titulo}</span><span className={dados.aceitos.has(e.id) ? "ok" : "mute"}>{dados.aceitos.has(e.id) ? "✓ resolvido" : "pendente"}</span>
          </Link>))}
      </div>
      <p className="mute" style={{ fontSize: 13 }}>Resolva todos os exercícios para dominar esta aula e liberar as próximas no seu grafo.</p>
      <p><Link href={`/notas?conceito=${c.id}`}>📝 Anotar sobre {c.nome}</Link></p>
    </>
  );
}
