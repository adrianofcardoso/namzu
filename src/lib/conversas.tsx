"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { acharConceito } from "@/domain/busca";
import { adicionar, criar, excluir as excluirDe, type Conversa } from "@/domain/conversas";
import { supabase } from "@/infra/supabase/client";
import { carregarConversas, salvarConversas } from "@/infra/conversasRepo";

export type Modal = null | { tipo: "nova" } | { tipo: "excluir"; id: string };

type Ctx = {
  conversas: Conversa[];
  ativa: Conversa | null;
  /** Id da última pergunta enviada nesta sessão: é a única que a tela anima. */
  ultima: string | null;
  abrir: (id: string | null) => void;
  /** Cria uma conversa (opcionalmente já com a primeira pergunta) e a deixa ativa. */
  criar: (o: { titulo?: string; assunto?: string }) => void;
  /** Envia uma pergunta para a conversa ativa; sem conversa ativa, cria uma. */
  enviar: (texto: string) => void;
  excluir: (id: string) => void;
  modal: Modal;
  pedirNova: () => void;
  pedirExcluir: (id: string) => void;
  fecharModal: () => void;
};

const ConversasCtx = createContext<Ctx | null>(null);
export const useConversas = () => useContext(ConversasCtx)!;

const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function ConversasProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [conversas, setConversas] = useState<Conversa[]>([]);
  const [ativaId, setAtivaId] = useState<string | null>(null);
  const [ultima, setUltima] = useState<string | null>(null);
  const [pronto, setPronto] = useState(false);
  const [modal, setModal] = useState<Modal>(null);

  useEffect(() => { setConversas(carregarConversas(userId)); setPronto(true); }, [userId]);
  useEffect(() => { if (pronto) salvarConversas(userId, conversas); }, [userId, conversas, pronto]);

  const registrar = (q: string, alvo: string | null) => {
    // Mantém o painel do professor alimentado, como antes.
    void supabase().from("consultas").insert({ texto: q, aula_id: alvo }).then(() => undefined);
  };

  const enviarPara = useCallback((id: string | null, texto: string) => {
    const q = texto.trim().slice(0, 300);
    if (!q) return;
    const agora = Date.now();
    const alvo = acharConceito(q);
    const alvoId = id && conversas.some((c) => c.id === id) ? id : novoId();
    const msgId = novoId();
    setConversas((p) => adicionar(p.some((c) => c.id === alvoId) ? p : criar(p, alvoId, agora), alvoId, { id: msgId, q, alvo, em: agora }, agora));
    setAtivaId(alvoId);
    setUltima(msgId);
    registrar(q, alvo);
  }, [conversas]);

  const valor = useMemo<Ctx>(() => ({
    conversas,
    ativa: conversas.find((c) => c.id === ativaId) ?? null,
    ultima,
    abrir: setAtivaId,
    criar: ({ titulo, assunto }) => {
      const id = novoId();
      setConversas((p) => criar(p, id, Date.now(), titulo ?? null));
      setAtivaId(id);
      if (assunto?.trim()) enviarPara(id, assunto);
    },
    enviar: (t) => enviarPara(ativaId, t),
    excluir: (id) => { setConversas((p) => excluirDe(p, id)); setAtivaId((a) => (a === id ? null : a)); },
    modal,
    pedirNova: () => setModal({ tipo: "nova" }),
    pedirExcluir: (id) => setModal({ tipo: "excluir", id }),
    fecharModal: () => setModal(null),
  }), [conversas, ativaId, ultima, modal, enviarPara]);

  return <ConversasCtx.Provider value={valor}>{children}</ConversasCtx.Provider>;
}
