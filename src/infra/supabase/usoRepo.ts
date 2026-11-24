import type { SupabaseClient } from "@supabase/supabase-js";
import type { UsoRepo } from "@/application/registrarUso";

export const repoUso = (c: SupabaseClient): UsoRepo => ({
  async somar(segundos) {
    const { error } = await c.rpc("registrar_uso", { _segundos: segundos });
    if (error) throw error;
  },
});
