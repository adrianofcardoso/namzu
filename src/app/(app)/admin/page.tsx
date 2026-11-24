"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { filtrarOrdenar, formatarTempo, resumoGeral, type AlunoAdmin, type Filtro, type Ordem } from "@/domain/admin";
import { CATEGORIAS } from "@/domain/feedback";
import { baixarCsv } from "@/lib/csv";
import { supabase } from "@/infra/supabase/client";
import { ehStaff, useSessao } from "@/lib/sessao";

type Dia = { dia: string; alunos_ativos: number; segundos: number };
type Fb = { id: number; nome_completo: string; email: string; categoria: string; nota: number; mensagem: string; pagina: string; criado_em: string };
const PERIODOS: Record<string, [string, number | null]> = { hoje: ["Hoje", 0], "7": ["Últimos 7 dias", 7], "30": ["Últimos 30 dias", 30], todo: ["Todo o período", null] };
const dataLocal = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export default function Admin() {
  const { perfil } = useSessao();
  const [aba, setAba] = useState<"geral" | "alunos" | "feedback">("alunos");
  const [periodo, setPeriodo] = useState("todo");
  const [alunos, setAlunos] = useState<AlunoAdmin[] | null>(null);
  const [dias, setDias] = useState<Dia[]>([]);
  const [fbs, setFbs] = useState<Fb[]>([]);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [ordem, setOrdem] = useState<Ordem>("mais_tempo");
  const [fbCat, setFbCat] = useState("");
  const [fbNota, setFbNota] = useState(0);
  const staff = ehStaff(perfil.papel);

  const carregar = useCallback(async () => {
    const n = PERIODOS[periodo][1];
    const [a, d, f] = await Promise.all([
      supabase().rpc("admin_alunos", { _desde: n === null ? null : dataLocal(n) }),
      supabase().rpc("admin_uso_por_dia", { _dias: 14 }),
      supabase().rpc("admin_feedback"),
    ]);
    setAlunos((a.data ?? []) as AlunoAdmin[]); setDias((d.data ?? []) as Dia[]); setFbs((f.data ?? []) as Fb[]);
  }, [periodo]);
  useEffect(() => { if (staff) carregar(); }, [staff, carregar]);

  const lista = useMemo(() => filtrarOrdenar(alunos ?? [], { busca, filtro, ordem }), [alunos, busca, filtro, ordem]);
  const resumo = useMemo(() => resumoGeral(alunos ?? []), [alunos]);
  const fbLista = fbs.filter((f) => (!fbCat || f.categoria === fbCat) && f.nota >= fbNota);
  if (!staff) return <p>Acesso restrito ao professor.</p>;
  const fd = (d: string | null) => (d ? new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "nunca");
  const maxSeg = Math.max(1, ...dias.map((d) => d.alunos_ativos));

  return (
    <>
      <h1>Painel do professor</h1>
      <div className="abas">{([["geral", "Visão geral"], ["alunos", "Alunos"], ["feedback", `Feedback (${fbs.length})`]] as const).map(([k, r]) => <button key={k} aria-selected={aba === k} onClick={() => setAba(k)}>{r}</button>)}</div>
      {aba !== "feedback" && (
        <div className="fil"><label>Período de uso <select value={periodo} onChange={(e) => setPeriodo(e.target.value)}>{Object.entries(PERIODOS).map(([k, [r]]) => <option key={k} value={k}>{r}</option>)}</select></label></div>
      )}
      {aba === "geral" && (
        <>
          <div className="stats">
            <div className="stat"><small>Alunos cadastrados</small><b>{resumo.alunos}</b></div>
            <div className="stat"><small>Usaram no período</small><b>{resumo.ativos}</b></div>
            <div className="stat"><small>Tempo médio por aluno ativo</small><b>{formatarTempo(resumo.tempoMedio)}</b></div>
            <div className="stat"><small>Exercícios resolvidos (total)</small><b>{resumo.aceitos}</b></div>
          </div>
          <h2>Alunos ativos por dia (últimos 14 dias)</h2>
          {dias.length === 0 ? <p className="mute">Ainda não há uso registrado.</p> : (
            <div className="barras">{dias.map((d) => (
              <div className="barra" key={d.dia} title={`${d.alunos_ativos} aluno(s), ${formatarTempo(d.segundos)}`}>
                <i style={{ height: `${Math.round((d.alunos_ativos / maxSeg) * 100)}%` }} /><b>{d.alunos_ativos}</b><span>{d.dia.slice(8, 10)}/{d.dia.slice(5, 7)}</span></div>))}</div>)}
        </>
      )}
      {aba === "alunos" && (
        <>
          <div className="fil">
            <input placeholder="Buscar por nome, e-mail ou matrícula" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar aluno" />
            <label>Mostrar <select value={filtro} onChange={(e) => setFiltro(e.target.value as Filtro)}><option value="todos">Todos os alunos</option><option value="ativos">Quem acessou no período</option><option value="sem_acesso">Quem não acessou no período</option></select></label>
            <label>Ordenar por <select value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
              <option value="mais_tempo">Mais tempo de uso</option><option value="menos_tempo">Menos tempo de uso</option><option value="mais_dias">Mais dias de acesso</option><option value="menos_dias">Menos dias de acesso</option>
              <option value="recente">Acesso mais recente</option><option value="antigo">Acesso mais antigo</option><option value="nome">Nome (A a Z)</option></select></label>
            <button className="btn" onClick={() => baixarCsv("namzu-alunos.csv", lista.map((a) => ({ nome: a.nome_completo, email: a.email, matricula: a.matricula, tempo_total_min: Math.round(a.segundos / 60), dias_ativos: a.dias_ativos, ultimo_acesso: a.ultimo_acesso ?? "", exercicios_resolvidos: a.exercicios_aceitos, submits: a.submits, checks: a.runs, cadastro: a.criado_em })))}>Baixar CSV</button>
          </div>
          <p className="mute" style={{ fontSize: 13 }}>{lista.length} de {resumo.alunos} alunos. Tempo e dias contam só o período escolhido; “último acesso” é de todo o período.</p>
          {alunos === null ? <p className="mute">Carregando…</p> : (
            <div style={{ overflowX: "auto" }}><table><thead><tr><th>Aluno</th><th>Matrícula</th><th>Tempo de uso</th><th>Dias ativos</th><th>Último acesso</th><th>Resolvidos</th><th>Submits / Checks</th></tr></thead>
              <tbody>{lista.map((a) => (
                <tr key={a.aluno_id}><td><b>{a.nome_completo}</b><br /><span className="mute">{a.email}</span></td><td>{a.matricula}</td><td>{formatarTempo(a.segundos)}</td><td>{a.dias_ativos}</td><td>{fd(a.ultimo_acesso)}</td><td>{a.exercicios_aceitos}</td><td>{a.submits} / {a.runs}</td></tr>))}</tbody></table></div>)}
        </>
      )}
      {aba === "feedback" && (
        <>
          <div className="fil">
            <label>Categoria <select value={fbCat} onChange={(e) => setFbCat(e.target.value)}><option value="">Todas</option>{CATEGORIAS.map((c) => <option key={c.id} value={c.id}>{c.rotulo}</option>)}</select></label>
            <label>Nota mínima <select value={fbNota} onChange={(e) => setFbNota(Number(e.target.value))}>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n === 0 ? "Qualquer" : `${n}+`}</option>)}</select></label>
            <button className="btn" onClick={() => baixarCsv("namzu-feedback.csv", fbLista.map((f) => ({ aluno: f.nome_completo, email: f.email, categoria: f.categoria, nota: f.nota, parte: f.pagina, mensagem: f.mensagem, data: f.criado_em })))}>Baixar CSV</button>
          </div>
          {fbLista.length === 0 && <p className="mute">Nenhum feedback com esses filtros.</p>}
          {fbLista.map((f) => (
            <div className="card" key={f.id}><b>{"★".repeat(f.nota)}{"☆".repeat(5 - f.nota)}</b> <span className="pill">{CATEGORIAS.find((c) => c.id === f.categoria)?.rotulo ?? f.categoria}</span><span className="pill">{f.pagina}</span>
              <p style={{ whiteSpace: "pre-wrap", margin: "6px 0" }}>{f.mensagem}</p><span className="mute" style={{ fontSize: 12 }}>{f.nome_completo} · {f.email} · {fd(f.criado_em)}</span></div>))}
        </>
      )}
    </>
  );
}
