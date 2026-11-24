"use client";
import { createContext, useContext } from "react";

export type Papel = "aluno" | "professor" | "admin";
export type Perfil = { nome_completo: string; matricula: string; papel: Papel };
export const SessaoCtx = createContext<{ userId: string; perfil: Perfil } | null>(null);
export const useSessao = () => useContext(SessaoCtx)!;
export const ehStaff = (p: Papel) => p === "professor" || p === "admin";
