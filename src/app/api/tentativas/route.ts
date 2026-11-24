import { NextResponse } from "next/server";
import { clienteDoRequest, repoSupabase } from "@/infra/supabase/server";
import { registrarTentativa, type TentativaIn } from "@/application/registrarTentativa";

export async function POST(req: Request) {
  const { cliente, token } = clienteDoRequest(req);
  const { data } = await cliente.auth.getUser(token);
  if (!data.user) return NextResponse.json({ erro: "Sessão expirada. Entre de novo." }, { status: 401 });
  const b = (await req.json().catch(() => null)) as TentativaIn | null;
  if (!b || typeof b.exercicioId !== "string" || (b.tipo !== "run" && b.tipo !== "submit") || typeof b.codigo !== "string")
    return NextResponse.json({ erro: "Dados inválidos." }, { status: 400 });
  const t: TentativaIn = {
    ...b, aceito: b.aceito === true,
    casosPassados: Math.max(0, Math.floor(Number(b.casosPassados) || 0)), casosTotal: Math.max(0, Math.floor(Number(b.casosTotal) || 0)),
    resultado: String(b.resultado ?? "").slice(0, 10), tempoMs: Math.max(0, Math.floor(Number(b.tempoMs) || 0)),
    dicasUsadas: Math.min(3, Math.max(0, Math.floor(Number(b.dicasUsadas) || 0))),
    confianca: b.confianca && b.confianca >= 1 && b.confianca <= 3 ? Math.floor(b.confianca) : null,
  };
  try {
    await registrarTentativa(repoSupabase(cliente), data.user.id, t);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ erro: "Não foi possível salvar." }, { status: 500 });
  }
}
