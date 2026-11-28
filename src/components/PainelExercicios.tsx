"use client";
import { useMemo, useState } from "react";
import { conceitoPorId, exerciciosDoConceito } from "@/content";
import { IcX } from "./Icones";
import Pratica from "./Pratica";

/** Painel à direita da conversa: enunciado, editor e testes do exercício, sem sair da conversa. */
export function PainelExercicios({ c, aceitos, onAceito, onFechar }: { c: string; aceitos: Set<string>; onAceito: (exercicioId: string) => void; onFechar: () => void }) {
  const conceito = conceitoPorId(c)!;
  const lista = useMemo(() => exerciciosDoConceito(c), [c]);
  const [id, setId] = useState(() => (lista.find((e) => !aceitos.has(e.id)) ?? lista[0])?.id);
  const [novos, setNovos] = useState<Set<string>>(new Set());
  const feito = (e: string) => aceitos.has(e) || novos.has(e);
  const k = Math.max(0, lista.findIndex((e) => e.id === id));
  const ex = lista[k];
  const resolvidos = lista.filter((e) => feito(e.id)).length;
  const proximo = lista.slice(k + 1).find((e) => !feito(e.id)) ?? lista.find((e) => !feito(e.id) && e.id !== ex?.id);

  if (!ex) return null;
  return (
    <aside className="painel-ex" aria-label={`Exercícios: ${conceito.nome}`}>
      <header>
        <div><h2>Exercícios</h2><p className="mute" style={{ margin: 0 }}>{conceito.nome} · {resolvidos} de {lista.length} resolvidos</p></div>
        <button type="button" className="ibtn" aria-label="Fechar exercícios" onClick={onFechar}><IcX /></button>
      </header>
      <div className="ex-abas" role="tablist" aria-label="Exercícios desta aula">
        {lista.map((e, n) => <button key={e.id} type="button" role="tab" aria-selected={e.id === ex.id} onClick={() => setId(e.id)}>{n + 1}. {e.titulo}{feito(e.id) ? " ✓" : ""}</button>)}
      </div>
      {resolvidos === lista.length && <div className="msg sucesso">Aula dominada! Volte à conversa: o próximo tópico já está liberado.</div>}
      <Pratica key={ex.id} ex={ex} conceito={conceito} jaAceito={aceitos.has(ex.id)} onAceito={() => { setNovos((s) => new Set(s).add(ex.id)); onAceito(ex.id); }} />
      {feito(ex.id) && proximo && <p><button type="button" className="btn" onClick={() => setId(proximo.id)}>Próximo exercício →</button></p>}
    </aside>
  );
}
