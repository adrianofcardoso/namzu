"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { conceitoPorId } from "@/content";
import { adicionar, conversaDoConceito, criar, excluir as excluirDe, type Conversa, type Resp } from "@/domain/conversas";
import { comecarConceito, decidir } from "@/domain/tutor";
import { carregarConversas, salvarConversas } from "@/infra/conversasRepo";
import { supabase } from "@/infra/supabase/client";
import { useProgresso } from "./useProgresso";

export type Modal = null | { tipo: "nova" } | { tipo: "excluir"; id: string };
type Progresso = ReturnType<typeof useProgresso>;

type Ctx = {
  conversas: Conversa[];
  ativa: Conversa | null;
  /** Id da última troca criada nesta sessão: é a única que a tela anima. */
  ultima: string | null;
  abrir: (id: string | null) => void;
  /** Cria uma conversa (opcionalmente já com a primeira pergunta) e a deixa ativa. */
  criar: (o: { titulo?: string; assunto?: string }) => void;
  /** Escreve na conversa ativa (ou cria uma). Sem "r", o tutor interpreta o texto; com "r", o atalho vale como a resposta. */
  enviar: (texto: string, r?: Resp) => void;
  /** Usado pelo grafo: abre a conversa onde o assunto foi explicado ou começa uma. */
  iniciarConceito: (id: string) => void;
  excluir: (id: string) => void;
  progresso: Progresso;
  /** Assuntos que o aluno já domina (todos os exercícios aceitos). */
  adquiridos: Set<string>;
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
  const progresso = useProgresso();
  const { estados } = progresso;

  const adquiridos = useMemo(() => new Set(estados ? [...estados.entries()].filter(([, e]) => e === "adquirido").map(([id]) => id) : []), [estados]);

  useEffect(() => { setConversas(carregarConversas(userId)); setPronto(true); }, [userId]);
  useEffect(() => { if (pronto) salvarConversas(userId, conversas); }, [userId, conversas, pronto]);

  const enviarPara = useCallback((id: string | null, texto: string, r?: Resp) => {
    const q = texto.trim().slice(0, 300);
    if (!q) return;
    const agora = Date.now();
    const alvoId = id ?? novoId();
    const msgs = conversas.find((c) => c.id === alvoId)?.msgs ?? [];
    const resp = r ?? decidir(q, msgs, adquiridos);
    const msgId = novoId();
    // O atualizador cria a conversa se ela ainda não existe (acabou de ser criada neste mesmo instante).
    setConversas((p) => adicionar(p.some((c) => c.id === alvoId) ? p : criar(p, alvoId, agora), alvoId, { id: msgId, q, em: agora, r: resp }, agora));
    setAtivaId(alvoId);
    setUltima(msgId);
    // Mantém o painel do professor alimentado, como antes.
    void supabase().from("consultas").insert({ texto: q, aula_id: "c" in resp ? resp.c : null }).then(() => undefined);
  }, [conversas, adquiridos]);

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
    enviar: (t, r) => enviarPara(ativaId, t, r),
    iniciarConceito: (c) => {
      const existente = conversaDoConceito(conversas, c);
      if (existente) { setAtivaId(existente); return; }
      enviarPara(null, `Quero aprender: ${conceitoPorId(c)?.nome ?? c}`, comecarConceito(c, adquiridos));
    },
    excluir: (id) => { setConversas((p) => excluirDe(p, id)); setAtivaId((a) => (a === id ? null : a)); },
    progresso,
    adquiridos,
    modal,
    pedirNova: () => setModal({ tipo: "nova" }),
    pedirExcluir: (id) => setModal({ tipo: "excluir", id }),
    fecharModal: () => setModal(null),
  }), [conversas, ativaId, ultima, modal, progresso, adquiridos, enviarPara]);

  return <ConversasCtx.Provider value={valor}>{children}</ConversasCtx.Provider>;
}
