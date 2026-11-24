import { NextResponse } from "next/server";
import { clienteAnonimo } from "@/infra/supabase/server";
import { validarCadastro } from "@/domain/cadastro";

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b) return NextResponse.json({ erro: "Dados inválidos." }, { status: 400 });
  const dados = { nome: String(b.nome ?? ""), email: String(b.email ?? ""), matricula: String(b.matricula ?? ""), senha: String(b.senha ?? "") };
  const erro = validarCadastro(dados);
  if (erro) return NextResponse.json({ erro }, { status: 400 });

  const nome = dados.nome.trim().replace(/\s+/g, " ");
  const email = dados.email.trim().toLowerCase();
  const matricula = dados.matricula.trim();
  const supa = clienteAnonimo();

  const { data: disp } = await supa.rpc("cadastro_disponivel", { _matricula: matricula, _email: email });
  if (disp === "matricula") return NextResponse.json({ erro: "Esta matrícula já está cadastrada. Use “Esqueci a senha” se for sua." }, { status: 409 });
  if (disp === "email") return NextResponse.json({ erro: "Este e-mail já está cadastrado. Use “Esqueci a senha” se for seu." }, { status: 409 });

  const { error } = await supa.auth.signUp({
    email, password: dados.senha,
    options: { data: { nome_completo: nome, matricula, consentimento: b.consentimento === true ? "true" : "false" }, emailRedirectTo: new URL(req.url).origin + "/" },
  });
  if (error) {
    const limite = error.status === 429 || /rate limit/i.test(error.message);
    return NextResponse.json({ erro: limite ? "Muitos cadastros ao mesmo tempo. Tente de novo em alguns minutos." : "Não foi possível concluir o cadastro. Confira os dados." }, { status: limite ? 429 : 400 });
  }
  return NextResponse.json({ ok: true });
}
