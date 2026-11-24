export type AlunoAdmin = {
  aluno_id: string; nome_completo: string; email: string; matricula: string; papel: string; criado_em: string;
  ultimo_acesso: string | null; segundos: number; dias_ativos: number; exercicios_aceitos: number; submits: number; runs: number;
};
export type Ordem = "mais_tempo" | "menos_tempo" | "mais_dias" | "menos_dias" | "recente" | "antigo" | "nome";
export type Filtro = "todos" | "ativos" | "sem_acesso";

export function formatarTempo(seg: number): string {
  if (!seg) return "—";
  const h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}min` : m > 0 ? `${m} min` : "< 1 min";
}

const ts = (d: string | null) => (d ? new Date(d).getTime() : 0);

/** Filtra e ordena a lista inteira de alunos (60 linhas: custo desprezível, feito no navegador). */
export function filtrarOrdenar(lista: AlunoAdmin[], o: { busca: string; filtro: Filtro; ordem: Ordem }): AlunoAdmin[] {
  const q = o.busca.trim().toLowerCase();
  const f = lista.filter((a) => {
    if (q && !`${a.nome_completo} ${a.email} ${a.matricula}`.toLowerCase().includes(q)) return false;
    if (o.filtro === "ativos") return a.segundos > 0;
    if (o.filtro === "sem_acesso") return a.segundos === 0;
    return true;
  });
  const cmp: Record<Ordem, (a: AlunoAdmin, b: AlunoAdmin) => number> = {
    mais_tempo: (a, b) => b.segundos - a.segundos, menos_tempo: (a, b) => a.segundos - b.segundos,
    mais_dias: (a, b) => b.dias_ativos - a.dias_ativos, menos_dias: (a, b) => a.dias_ativos - b.dias_ativos,
    recente: (a, b) => ts(b.ultimo_acesso) - ts(a.ultimo_acesso), antigo: (a, b) => ts(a.ultimo_acesso) - ts(b.ultimo_acesso),
    nome: (a, b) => a.nome_completo.localeCompare(b.nome_completo, "pt-BR"),
  };
  return [...f].sort(cmp[o.ordem]);
}

export function resumoGeral(lista: AlunoAdmin[]) {
  const ativos = lista.filter((a) => a.segundos > 0);
  return {
    alunos: lista.length, ativos: ativos.length,
    tempoMedio: ativos.length ? Math.round(ativos.reduce((s, a) => s + a.segundos, 0) / ativos.length) : 0,
    aceitos: lista.reduce((s, a) => s + a.exercicios_aceitos, 0),
  };
}
