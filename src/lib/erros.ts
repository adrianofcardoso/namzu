/** Traduz mensagens do Supabase Auth para português claro. */
export function traduzirErro(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "E-mail ou senha incorretos.";
  if (m.includes("not confirmed")) return "Seu e-mail ainda não foi confirmado. Abra o link que enviamos (veja também a caixa de spam).";
  if (m.includes("rate limit") || m.includes("too many")) return "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.";
  if (m.includes("password") && m.includes("characters")) return "A senha precisa ter pelo menos 8 caracteres.";
  if (m.includes("same password")) return "Escolha uma senha diferente da anterior.";
  return "Não foi possível concluir. Tente novamente em instantes.";
}
