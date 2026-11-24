"use client";
import { useCallback, useEffect, useState } from "react";

export type Tema = "claro" | "escuro";
const CHAVE = "namzu:tema";

/** Tema efetivo: a escolha salva, senão a do sistema. O atributo data-tema é posto antes da pintura por um script em app/layout.tsx. */
export function useTema() {
  const [tema, setTema] = useState<Tema>("claro");
  useEffect(() => {
    const salvo = document.documentElement.dataset.tema as Tema | undefined;
    setTema(salvo ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro"));
  }, []);
  const alternar = useCallback(() => {
    const novo: Tema = tema === "escuro" ? "claro" : "escuro";
    document.documentElement.dataset.tema = novo;
    try { localStorage.setItem(CHAVE, novo); } catch { /* sem armazenamento: vale só nesta sessão */ }
    setTema(novo);
  }, [tema]);
  return { tema, alternar };
}
