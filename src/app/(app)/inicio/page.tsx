"use client";
import { useEffect, useMemo, useReducer, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { EditorNota } from "@/components/EditorNota";
import { IcCaneta, IcEnviar, IcParar } from "@/components/Icones";
import { Modal } from "@/components/Modal";
import { AvatarNamzu } from "@/components/Logo";
import { PainelExercicios } from "@/components/PainelExercicios";
import { Resposta } from "@/components/Resposta";
import { SUGESTOES_INICIAIS, foco, sugestoes } from "@/domain/tutor";
import { useConversas } from "@/lib/conversas";
import { useSessao } from "@/lib/sessao";

// Respostas que já terminaram de aparecer (ou foram interrompidas) e painéis que já abriram sozinhos:
// ao reabrir a conversa, nada disso se repete.
const JA_ANIMADAS = new Set<string>();
const JA_ABERTOS = new Set<string>();

/** Uma mensagem: avatar, nome e conteúdo. */
function Linha({ ia, children }: { ia?: boolean; children: ReactNode }) {
  return (
    <div className="linha-msg">
      {ia ? <AvatarNamzu /> : <span className="av av-eu" aria-hidden="true">V</span>}
      <div className="msg-corpo"><p className="quem-rot">{ia ? "namzu" : "Você"}</p>{children}</div>
    </div>
  );
}

export default function Inicio() {
  const { perfil } = useSessao();
  const { ativa, ultima, nonce, enviar, adquiridos, progresso, registrarAceito } = useConversas();
  const { aceitos, estados } = progresso;
  const [texto, setTexto] = useState("");
  const [anuncio, setAnuncio] = useState("");
  const [exAberto, setExAberto] = useState<string | null>(null);
  const [notaAberta, setNotaAberta] = useState(false);
  const [, atualizar] = useReducer((x: number) => x + 1, 0);
  const campo = useRef<HTMLTextAreaElement>(null);
  const fim = useRef<HTMLDivElement>(null);
  const convAnterior = useRef<string | null>(null);
  const nome = perfil.nome_completo.split(" ")[0];
  const msgs = useMemo(() => ativa?.msgs ?? [], [ativa]);
  const total = msgs.length;
  const pronto = !!estados;

  const animando = ultima && msgs.some((m) => m.id === ultima) && !JA_ANIMADAS.has(ultima) ? ultima : null;
  const terminar = (id: string) => { JA_ANIMADAS.add(id); atualizar(); };
  // O assunto em conversa agora: se a pessoa trocar de vetores para matrizes, as próximas notas já ligam a matrizes.
  const assuntoAtual = useMemo(() => foco(msgs)?.c ?? null, [msgs]);
  const atalhos = useMemo(() => (pronto ? sugestoes(msgs, adquiridos) : []), [pronto, msgs, adquiridos]);

  // Acompanha o fim do texto enquanto ele cresce, a menos que a pessoa tenha rolado para cima.
  const seguir = () => {
    const rolagem = fim.current?.closest(".miolo") as HTMLElement | null;
    if (rolagem && rolagem.scrollHeight > rolagem.clientHeight + 1) {
      if (rolagem.scrollHeight - rolagem.scrollTop - rolagem.clientHeight < 220) rolagem.scrollTop = rolagem.scrollHeight;
      return;
    }
    // Celular: quem rola é a página inteira.
    const d = document.documentElement;
    if (d.scrollHeight - window.scrollY - window.innerHeight < 220) window.scrollTo(0, d.scrollHeight);
  };

  // O painel de exercícios abre sozinho quando o namzu responde "exercícios"; trocar de conversa o fecha.
  useEffect(() => {
    const m = msgs.find((x) => x.id === ultima);
    if (m && m.r.tipo === "exerc" && !JA_ABERTOS.has(m.id)) { JA_ABERTOS.add(m.id); setExAberto(m.r.c); }
    else if (convAnterior.current !== (ativa?.id ?? null)) setExAberto(null);
    convAnterior.current = ativa?.id ?? null;
  }, [ativa?.id, ultima, msgs]);

  // O campo cresce com o texto, até um limite.
  useEffect(() => {
    const c = campo.current;
    if (!c) return;
    c.style.height = "auto";
    c.style.height = `${Math.min(c.scrollHeight, 200)}px`;
  }, [texto]);

  useEffect(() => {
    if (total === 0) return;
    const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
    fim.current?.scrollIntoView({ behavior: reduzir ? "auto" : "smooth", block: "end" });
  }, [total, ativa?.id]);

  // Conversa nova ou trocada: o cursor já fica no campo.
  useEffect(() => { campo.current?.focus(); }, [ativa?.id, nonce]);

  // A primeira mensagem tira a tela do centro para o chat. A View Transition faz o campo deslizar até embaixo e o resto
  // aparecer em fusão, em vez de trocar de uma vez. Sem suporte, ou com "reduzir movimento", troca direto.
  const comTransicao = (fn: () => void) => {
    const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (total === 0 && d.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) d.startViewTransition(() => flushSync(fn));
    else fn();
  };

  function mandar(e?: FormEvent, t?: string) {
    e?.preventDefault();
    const q = (t ?? texto).trim();
    if (!q || !pronto) return;
    comTransicao(() => { enviar(q); setTexto(""); });
    campo.current?.focus();
  }
  const teclar = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); mandar(); }
  };

  const parar = !!animando && !texto.trim();
  const composer = (
    <form className="comp" onSubmit={(e) => mandar(e)}>
      <textarea ref={campo} rows={1} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={teclar} maxLength={300}
        placeholder={total === 0 ? "Ex.: quero aprender matrizes" : "Escreva uma mensagem…"} aria-label="Escreva uma mensagem" />
      <button type="button" className="ibtn caneta" aria-label="Escrever uma nota" title="Escrever uma nota" onClick={() => setNotaAberta(true)}><IcCaneta /></button>
      {parar
        ? <button type="button" className="enviar" aria-label="Parar resposta" onClick={() => terminar(animando!)}><IcParar /></button>
        : <button className="enviar" aria-label="Enviar" disabled={!texto.trim() || !pronto}><IcEnviar /></button>}
    </form>
  );

  return (
    <div className="split">
      <div className={`chat${total === 0 ? " vazio" : ""}`}>
        {total === 0 ? (
          <h1 className="hero">Olá, {nome}.<span>O que vamos estudar hoje?</span></h1>
        ) : (
          <div className="fio" aria-label="Conversa">
            {msgs.map((m) => (
              <article key={m.id} className={`troca${m.id === ultima ? " nova" : ""}`}>
                <Linha><p className="msg-texto">{m.q}</p></Linha>
                <Linha ia>
                  <Resposta r={m.r} animar={m.id === animando} aoCrescer={seguir} aoAbrirExercicios={setExAberto} aoConcluir={(t) => { setAnuncio(t); terminar(m.id); }} />
                </Linha>
              </article>
            ))}
            {!animando && atalhos.length > 0 && (
              <div className="sugestoes" role="group" aria-label="Próximos passos">
                {atalhos.map((s) => <button key={s.rotulo} type="button" className="btn peq" onClick={() => enviar(s.q, s.r)}>{s.rotulo}</button>)}
              </div>
            )}
            <div ref={fim} className="fim" />
          </div>
        )}
        <p className="so-leitor" role="status" aria-live="polite">{anuncio}</p>
        <div className="dock">{composer}</div>
        {total === 0 && (
          <>
            <div className="sugestoes centro" role="group" aria-label="Sugestões para começar">
              {SUGESTOES_INICIAIS.map((s) => <button key={s} type="button" className="btn peq" disabled={!pronto} onClick={() => mandar(undefined, s)}>{s}</button>)}
            </div>
            <p className="mute nota-mvp centro-txt">Neste MVP: vetores e matrizes, do básico até somas, diagonais e transposta.</p>
          </>
        )}
      </div>
      {exAberto && <PainelExercicios key={exAberto} c={exAberto} aceitos={aceitos} onAceito={registrarAceito} onFechar={() => setExAberto(null)} />}
      <Modal aberto={notaAberta} onFechar={() => setNotaAberta(false)} titulo="Nova nota" classe="modal-nota">
        <EditorNota atual={assuntoAtual} autofoco />
      </Modal>
    </div>
  );
}
