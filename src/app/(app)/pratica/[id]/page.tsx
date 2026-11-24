"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import Pratica from "@/components/Pratica";
import { conceitoPorId, exercicioPorId, exerciciosDoConceito } from "@/content";
import { useProgresso } from "@/lib/useProgresso";

export default function PraticaPage() {
  const { id } = useParams<{ id: string }>();
  const ex = exercicioPorId(id);
  const { dados, estados, recarregar } = useProgresso();
  const [novo, setNovo] = useState(false);
  if (!ex) return <p>Exercício não encontrado. <Link href="/painel">Voltar</Link></p>;
  const c = conceitoPorId(ex.conceito)!;
  if (!dados || !estados) return <p className="mute">Carregando…</p>;
  if (!estados.has(c.id)) return <p>Este exercício ainda está bloqueado. <Link href="/painel">Ver a trilha</Link></p>;
  const lista = exerciciosDoConceito(c.id), proximo = lista[lista.findIndex((e) => e.id === ex.id) + 1];
  return (
    <>
      <p><Link href={`/aula/${c.id}`}>← Aula: {c.nome}</Link></p>
      {(novo || dados.aceitos.has(ex.id)) && <div className="msg sucesso">Exercício resolvido! {proximo ? <Link href={`/pratica/${proximo.id}`}>Próximo exercício →</Link> : <Link href="/painel">Ver minha trilha →</Link>}</div>}
      <Pratica key={ex.id} ex={ex} conceito={c} jaAceito={dados.aceitos.has(ex.id)} onAceito={() => { setNovo(true); recarregar(); }} />
      <p><Link href={`/notas?conceito=${c.id}`}>📝 Anotar sobre este assunto</Link></p>
    </>
  );
}
