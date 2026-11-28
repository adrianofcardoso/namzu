import { MAX_CONVERSAS, migrarMensagem, type Conversa, type Mensagem } from "@/domain/conversas";

/** Guarda as conversas no navegador, uma chave por usuário. Trocar por Supabase depois só mexe neste arquivo. */
const chave = (userId: string) => `namzu:conversas:${userId}`;

const valida = (c: unknown): c is Conversa => {
  const x = c as Conversa;
  return !!x && typeof x.id === "string" && typeof x.atualizada === "number" && Array.isArray(x.msgs);
};

export function carregarConversas(userId: string): Conversa[] {
  try {
    const bruto = JSON.parse(localStorage.getItem(chave(userId)) ?? "[]");
    return Array.isArray(bruto)
      ? bruto.filter(valida).slice(0, MAX_CONVERSAS).map((c) => ({ ...c, msgs: (c.msgs as unknown[]).map(migrarMensagem).filter((m): m is Mensagem => m !== null) }))
      : [];
  } catch { return []; }
}

export function salvarConversas(userId: string, cs: Conversa[]): void {
  try { localStorage.setItem(chave(userId), JSON.stringify(cs)); } catch { /* armazenamento cheio ou bloqueado: segue sem salvar */ }
}
