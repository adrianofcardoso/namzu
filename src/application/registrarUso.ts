export interface UsoRepo { somar(segundos: number): Promise<void> }

/** Soma segundos de uso ativo do dia. Limita cada envio a 2 minutos para que um erro de relógio não infle o tempo. */
export async function registrarUso(repo: UsoRepo, segundos: number): Promise<void> {
  const s = Math.max(0, Math.min(120, Math.floor(segundos)));
  if (s > 0) await repo.somar(s);
}
