"use client";
import { useMemo } from "react";
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, type SimulationLinkDatum, type SimulationNodeDatum } from "d3-force";
import { conceitos } from "@/content";
import type { EstadoConceito } from "@/domain/grafo";

export type NotaNo = { id: string; titulo: string; conceitos: string[] };
type N = SimulationNodeDatum & { id: string; nome: string; estado: EstadoConceito | "nota" };
const COR: Record<EstadoConceito | "nota", string> = { adquirido: "var(--ok)", em_progresso: "var(--warn)", a_estudar: "var(--bg)", nota: "#B58CF0" };
const W = 640, H = 400;

/** Grafo do aluno: só as aulas reveladas e as notas ligadas a elas. Layout calculado uma vez por mudança de estado. */
export default function Grafo({ estados, notas = [], marcados, preRequisitos = false, onAbrir }: { estados: Map<string, EstadoConceito>; notas?: NotaNo[]; /** Desenha também a ordem sugerida entre assuntos (pré-requisitos). Desligado: só ligações feitas por notas. */ preRequisitos?: boolean; /** Assuntos que já têm conversa: ganham um anel. */ marcados?: Set<string>; onAbrir: (id: string) => void }) {
  const { nos, ligs } = useMemo(() => {
    const nos: N[] = conceitos.filter((c) => estados.has(c.id)).map((c, i) => ({
      id: c.id, nome: c.nome, estado: estados.get(c.id)!, x: W / 2 + Math.cos(i * 2.4) * 90, y: H / 2 + Math.sin(i * 2.4) * 90,
    }));
    const ids = new Set(nos.map((n) => n.id));
    const ligs: SimulationLinkDatum<N>[] = !preRequisitos ? [] : conceitos.flatMap((c) =>
      c.pre_requisitos.filter((p) => ids.has(p) && ids.has(c.id)).map((p) => ({ source: p, target: c.id })));
    notas.forEach((nt, i) => {
      const alvos = nt.conceitos.filter((c) => ids.has(c));
      if (alvos.length === 0) return;
      nos.push({ id: nt.id, nome: nt.titulo.length > 18 ? nt.titulo.slice(0, 17) + "…" : nt.titulo, estado: "nota", x: W / 2 + Math.cos(i) * 140, y: H / 2 + Math.sin(i) * 140 });
      alvos.forEach((a) => ligs.push({ source: nt.id, target: a }));
    });
    const sim = forceSimulation<N>(nos)
      .force("link", forceLink<N, SimulationLinkDatum<N>>(ligs).id((d) => d.id).distance(100))
      .force("charge", forceManyBody().strength(-380)).force("center", forceCenter(W / 2, H / 2)).force("colisao", forceCollide(38)).stop();
    for (let i = 0; i < 300; i++) sim.tick();
    return { nos, ligs };
  }, [estados, notas, preRequisitos]);
  const px = (n: N) => Math.max(55, Math.min(W - 55, n.x ?? W / 2));
  const py = (n: N) => Math.max(30, Math.min(H - 40, n.y ?? H / 2));
  return (
    <svg className="grafo" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Grafo de conhecimento">
      {ligs.map((l, i) => {
        const a = l.source as N, b = l.target as N;
        return <line key={i} x1={px(a)} y1={py(a)} x2={px(b)} y2={py(b)} stroke="var(--line)" strokeWidth={2} />;
      })}
      {nos.map((n) => n.estado === "nota" ? (
        <g key={n.id}><rect x={px(n) - 9} y={py(n) - 9} width={18} height={18} rx={3} fill={COR.nota} /><text x={px(n)} y={py(n) + 26}>{n.nome}</text></g>
      ) : (
        <g key={n.id} tabIndex={0} role="button" aria-label={`${n.nome}: ${n.estado}`} onClick={() => onAbrir(n.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onAbrir(n.id); }}>
          {marcados?.has(n.id) && <circle cx={px(n)} cy={py(n)} r={22} fill="none" stroke="var(--acc)" strokeWidth={1.5} />}
          <circle cx={px(n)} cy={py(n)} r={16} fill={COR[n.estado]} stroke={n.estado === "a_estudar" ? "var(--acc)" : COR[n.estado]} strokeWidth={2} strokeDasharray={n.estado === "a_estudar" ? "4 3" : undefined} />
          <text x={px(n)} y={py(n) + 32}>{n.nome}</text>
        </g>
      ))}
    </svg>
  );
}
