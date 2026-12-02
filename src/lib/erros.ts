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

export type ErroOAuth = { texto: string; semCadastro: boolean };

/**
 * Traduz o erro que o Google/Supabase devolve ao voltar do login (vem na URL, em hash ou query).
 * "Database error saving new user" é o banco recusando criar o perfil: o gatilho exige matrícula e e-mail da instituição,
 * que quem entra pelo Google pela primeira vez ainda não informou.
 */
export function mensagemOAuth(codigo: string | null, descricao: string | null): ErroOAuth {
  const c = (codigo ?? "").toLowerCase(), d = (descricao ?? "").toLowerCase();
  if (d.includes("saving new user") || d.includes("acadêmico") || d.includes("academico"))
    return { texto: "Esta conta do Google ainda não tem cadastro no namzu. Crie sua conta com o e-mail da instituição e depois entre com o Google.", semCadastro: true };
  if (c === "access_denied") return { texto: "Entrada com o Google cancelada.", semCadastro: false };
  if (d.includes("provider is not enabled") || d.includes("unsupported provider")) return { texto: "O login com o Google não está habilitado neste projeto.", semCadastro: false };
  return { texto: "Não foi possível entrar com o Google. Tente de novo ou use e-mail e senha.", semCadastro: false };
}
