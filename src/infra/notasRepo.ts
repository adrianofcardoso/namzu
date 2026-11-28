import { supabase } from "./supabase/client";

export type NotaSalva = { id: string; titulo: string; corpo: string; tags: string[]; conceitos: string[]; criado_em: string };
export type NotaRascunho = { titulo: string; corpo: string; tags: string[]; conceitos: string[] };

const CAMPOS = "id,titulo,corpo,tags,conceitos,criado_em";

export async function listarNotas(): Promise<NotaSalva[]> {
  const { data } = await supabase().from("notas").select(CAMPOS).order("criado_em", { ascending: false }).limit(300);
  return (data ?? []) as NotaSalva[];
}

export async function criarNota(n: NotaRascunho): Promise<NotaSalva | null> {
  const { data, error } = await supabase().from("notas").insert({ ...n, pasta: "Geral" }).select(CAMPOS).single();
  return error ? null : (data as NotaSalva);
}

export async function atualizarNota(id: string, n: NotaRascunho): Promise<boolean> {
  const { error } = await supabase().from("notas").update(n).eq("id", id);
  return !error;
}

export async function apagarNota(id: string): Promise<boolean> {
  const { error } = await supabase().from("notas").delete().eq("id", id);
  return !error;
}
