import { atualizarDominio, PARAMS } from "@/domain/bkt";
import { exercicioPorId } from "@/content";

export type TentativaIn = {
  exercicioId: string; tipo: "run" | "submit"; codigo: string; aceito: boolean;
  casosPassados: number; casosTotal: number; resultado: string; tempoMs: number; dicasUsadas: number; confianca?: number | null;
};
export type EstadoAluno = { dominio: number; tentativas: number; acertos: number };

/** Porta: o caso de uso não sabe se o banco é Supabase, Postgres puro ou memória (testes). */
export interface TentativaRepo {
  inserir(alunoId: string, conceitoId: string, t: TentativaIn): Promise<void>;
  obterEstado(alunoId: string, conceitoId: string): Promise<EstadoAluno | null>;
  salvarEstado(alunoId: string, conceitoId: string, e: EstadoAluno): Promise<void>;
  marcarAceito(alunoId: string, exercicioId: string): Promise<void>;
}

/** O(1) por tentativa: 1 insert, 1 leitura e 1 upsert. Run só marca "em progresso"; Submit atualiza o BKT. */
export async function registrarTentativa(repo: TentativaRepo, alunoId: string, t: TentativaIn) {
  const ex = exercicioPorId(t.exercicioId);
  if (!ex) throw new Error("exercício inexistente");
  await repo.inserir(alunoId, ex.conceito, t);
  const atual = (await repo.obterEstado(alunoId, ex.conceito)) ?? { dominio: PARAMS.pInit, tentativas: 0, acertos: 0 };
  if (t.tipo === "submit") {
    atual.dominio = atualizarDominio(atual.dominio, t.aceito);
    atual.tentativas += 1;
    atual.acertos += t.aceito ? 1 : 0;
  }
  await repo.salvarEstado(alunoId, ex.conceito, atual);
  if (t.tipo === "submit" && t.aceito) await repo.marcarAceito(alunoId, ex.id);
}
