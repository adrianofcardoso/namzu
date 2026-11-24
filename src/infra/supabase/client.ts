import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let instancia: SupabaseClient | null = null;

/** Cliente do navegador. Fluxo implícito: o link do e-mail funciona mesmo se aberto em outro aparelho. */
export function supabase(): SupabaseClient {
  if (!instancia) {
    instancia = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { flowType: "implicit", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return instancia;
}

export async function tokenAtual(): Promise<string> {
  const { data } = await supabase().auth.getSession();
  return data.session?.access_token ?? "";
}
