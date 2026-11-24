import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { TentativaRepo, TentativaIn, EstadoAluno } from "@/application/registrarTentativa";
import type { FeedbackRepo } from "@/application/enviarFeedback";

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL!;
const chave = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/** Cliente que age COMO o aluno (JWT do request): as regras de segurança por linha continuam valendo. */
export function clienteDoRequest(req: Request): { cliente: SupabaseClient; token: string } {
  const auth = req.headers.get("authorization") ?? "";
  const cliente = createClient(url(), chave(), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  return { cliente, token: auth.replace(/^Bearer\s+/i, "") };
}

export function clienteAnonimo() {
  return createClient(url(), chave(), { auth: { persistSession: false } });
}

export function repoSupabase(c: SupabaseClient): TentativaRepo {
  return {
    async inserir(alunoId, conceitoId, t: TentativaIn) {
      const { error } = await c.from("tentativas").insert({
        aluno_id: alunoId, conceito_id: conceitoId, exercicio_id: t.exercicioId, tipo: t.tipo, aceito: t.aceito,
        casos_passados: t.casosPassados, casos_total: t.casosTotal, resultado: t.resultado,
        confianca: t.confianca ?? null, dicas_usadas: t.dicasUsadas, tempo_ms: t.tempoMs, codigo: t.codigo.slice(0, 5000),
      });
      if (error) throw error;
    },
    async obterEstado(alunoId, conceitoId) {
      const { data, error } = await c.from("estado_conceito").select("dominio,tentativas,acertos").eq("aluno_id", alunoId).eq("conceito_id", conceitoId).maybeSingle();
      if (error) throw error;
      return (data as EstadoAluno | null) ?? null;
    },
    async salvarEstado(alunoId, conceitoId, e) {
      const { error } = await c.from("estado_conceito").upsert({ aluno_id: alunoId, conceito_id: conceitoId, ...e, atualizado_em: new Date().toISOString() });
      if (error) throw error;
    },
    async marcarAceito(alunoId, exercicioId) {
      const { error } = await c.from("exercicios_aceitos").upsert({ aluno_id: alunoId, exercicio_id: exercicioId }, { onConflict: "aluno_id,exercicio_id", ignoreDuplicates: true });
      if (error) throw error;
    },
  };
}

export function repoFeedback(c: SupabaseClient): FeedbackRepo {
  return {
    async inserir(alunoId, f) {
      const { error } = await c.from("feedback").insert({ aluno_id: alunoId, categoria: f.categoria, nota: f.nota, mensagem: f.mensagem, pagina: f.pagina });
      if (error) throw error;
    },
  };
}
