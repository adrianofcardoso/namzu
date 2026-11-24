"use client";
import { useEffect } from "react";
import { registrarUso } from "@/application/registrarUso";
import { repoUso } from "@/infra/supabase/usoRepo";
import { supabase } from "@/infra/supabase/client";

/**
 * Mede o tempo de uso ATIVO: conta 1 s por segundo só quando a aba está visível e houve interação nos últimos 2 min.
 * Envia em lotes de 30 s (e ao sair/esconder a aba): ~2 chamadas por minuto por aluno.
 */
export function useUso(ativo: boolean) {
  useEffect(() => {
    if (!ativo) return;
    let acum = 0, ultimo = Date.now(), enviando = false;
    const marca = () => { ultimo = Date.now(); };
    const eventos = ["mousemove", "keydown", "click", "scroll", "touchstart"];
    eventos.forEach((e) => window.addEventListener(e, marca, { passive: true }));
    async function enviar() {
      if (enviando || acum <= 0) return;
      const s = acum; acum = 0; enviando = true;
      try { await registrarUso(repoUso(supabase()), s); } catch { acum += s; } finally { enviando = false; }
    }
    const t = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - ultimo < 120000) acum += 1;
      if (acum >= 30) void enviar();
    }, 1000);
    const oculto = () => { if (document.visibilityState === "hidden") void enviar(); };
    document.addEventListener("visibilitychange", oculto);
    window.addEventListener("pagehide", enviar);
    return () => {
      clearInterval(t);
      eventos.forEach((e) => window.removeEventListener(e, marca));
      document.removeEventListener("visibilitychange", oculto);
      window.removeEventListener("pagehide", enviar);
      void enviar();
    };
  }, [ativo]);
}
