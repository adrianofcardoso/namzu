"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { conceitos, exercicios } from "@/content";
import { calcularGrafo } from "@/domain/grafo";
import { supabase } from "@/infra/supabase/client";

/** Carrega o progresso do aluno com 2 consultas pequenas (no máximo 27 + 20 linhas) e calcula o grafo no cliente. */
export function useProgresso() {
  const [d, setD] = useState<{ aceitos: Set<string>; tocados: Set<string> } | null>(null);
  const carregar = useCallback(async () => {
    const s = supabase();
    const [a, t] = await Promise.all([
      s.from("exercicios_aceitos").select("exercicio_id"),
      s.from("estado_conceito").select("conceito_id"),
    ]);
    setD({
      aceitos: new Set((a.data ?? []).map((r) => r.exercicio_id as string)),
      tocados: new Set((t.data ?? []).map((r) => r.conceito_id as string)),
    });
  }, []);
  useEffect(() => { carregar(); }, [carregar]);
  const estados = useMemo(() => (d ? calcularGrafo(conceitos, exercicios, d.aceitos, d.tocados) : null), [d]);
  return { dados: d, estados, recarregar: carregar };
}
