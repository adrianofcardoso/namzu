import { validarFeedback, type FeedbackIn } from "@/domain/feedback";

export interface FeedbackRepo { inserir(alunoId: string, f: FeedbackIn): Promise<void> }

export async function enviarFeedback(repo: FeedbackRepo, alunoId: string, f: FeedbackIn): Promise<string | null> {
  const erro = validarFeedback(f);
  if (erro) return erro;
  await repo.inserir(alunoId, { ...f, mensagem: f.mensagem.trim(), pagina: f.pagina.slice(0, 120) });
  return null;
}
