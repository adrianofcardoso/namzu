import { NextResponse } from "next/server";
import { clienteDoRequest, repoFeedback } from "@/infra/supabase/server";
import { enviarFeedback } from "@/application/enviarFeedback";

export async function POST(req: Request) {
  const { cliente, token } = clienteDoRequest(req);
  const { data } = await cliente.auth.getUser(token);
  if (!data.user) return NextResponse.json({ erro: "Sessão expirada. Entre de novo." }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b) return NextResponse.json({ erro: "Dados inválidos." }, { status: 400 });
  try {
    const erro = await enviarFeedback(repoFeedback(cliente), data.user.id, {
      categoria: String(b.categoria ?? ""), nota: Number(b.nota), mensagem: String(b.mensagem ?? ""), pagina: String(b.pagina ?? ""),
    });
    return erro ? NextResponse.json({ erro }, { status: 400 }) : NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ erro: "Não foi possível enviar agora." }, { status: 500 });
  }
}
