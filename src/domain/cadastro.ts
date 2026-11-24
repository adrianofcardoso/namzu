export const DOMINIOS = (process.env.NEXT_PUBLIC_DOMINIOS_EMAIL ?? "ufma.br")
  .split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

export type DadosCadastro = { nome: string; email: string; matricula: string; senha: string };

export function emailAcademico(email: string): boolean {
  const d = email.trim().toLowerCase().split("@")[1] ?? "";
  return DOMINIOS.some((x) => d === x || d.endsWith("." + x));
}

/** Devolve a mensagem de erro ou null se estiver tudo certo. */
export function validarCadastro(i: DadosCadastro): string | null {
  const nome = i.nome.trim().replace(/\s+/g, " ");
  if (nome.length < 5 || nome.split(" ").length < 2) return "Informe seu nome completo.";
  if (!/^[0-9]{6,15}$/.test(i.matricula.trim())) return "A matrícula deve ter apenas números (de 6 a 15 dígitos).";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(i.email.trim())) return "Informe um e-mail válido.";
  if (!emailAcademico(i.email)) return `Use seu e-mail acadêmico (${DOMINIOS.map((d) => "@" + d).join(", ")}).`;
  if (i.senha.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  return null;
}
