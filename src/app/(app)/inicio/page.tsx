"use client";
import { useEffect, useMemo, useReducer, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { IcEnviar, IcParar } from "@/components/Icones";
import { PainelExercicios } from "@/components/PainelExercicios";
import { Resposta } from "@/components/Resposta";
import { SUGESTOES_INICIAIS, sugestoes } from "@/domain/tutor";
import { useConversas } from "@/lib/conversas";
import { useSessao } from "@/lib/sessao";

// Respostas que já terminaram de aparecer (ou foram interrompidas) e painéis que já abriram sozinhos:
// ao reabrir a conversa, nada disso se repete.
const JA_ANIMADAS = new Set<string>();
const JA_ABERTOS = new Set<string>();

export default function Inicio() {
  const { perfil } = useSessao();
  const { ativa, ultima, enviar, adquiridos, progresso } = useConversas();
  const { dados, estados, recarregar } = progresso;
  const [texto, setTexto] = useState("");
  const [anuncio, setAnuncio] = useState("");
  const [exAberto, setExAberto] = useState<string | null>(null);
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
  const atalhos = useMemo(() => (pronto && total > 0 ? sugestoes(msgs, adquiridos) : []), [pronto, total, msgs, adquiridos]);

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

  useEffect(() => { campo.current?.focus(); }, [ativa?.id]);

  function mandar(e?: FormEvent, t?: string) {
    e?.preventDefault();
    const q = (t ?? texto).trim();
    if (!q || !pronto) return;
    enviar(q);
    setTexto("");
    campo.current?.focus();
  }
  const teclar = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); mandar(); }
  };

  const parar = !!animando && !texto.trim();
  const composer = (
    <form className="comp" onSubmit={(e) => mandar(e)}>
      <textarea ref={campo} rows={1} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={teclar} maxLength={300}
        placeholder={total ? "Responda, pergunte ou peça uma animação" : "Ex.: quero aprender matrizes"} aria-label="O que você quer aprender?" />
      {parar
        ? <button type="button" className="enviar" aria-label="Parar resposta" onClick={() => terminar(animando!)}><IcParar /></button>
        : <button className="enviar" aria-label="Enviar" disabled={!texto.trim() || !pronto}><IcEnviar /></button>}
    </form>
  );

  if (!ativa || total === 0) {
    return (
      <div className="chat vazio">
        <h1>Olá, {nome}.<span>O que vamos estudar hoje?</span></h1>
        {composer}
        <div className="chips2" aria-label="Sugestões">{SUGESTOES_INICIAIS.map((s) => <button key={s} type="button" className="btn peq" disabled={!pronto} onClick={() => mandar(undefined, s)}>{s}</button>)}</div>
        <p className="mute nota-mvp">Neste MVP: vetores e matrizes, do básico até somas, diagonais e transposta.</p>
      </div>
    );
  }

  return (
    <div className="split">
      <div className="chat">
        <div className="fio" aria-label="Conversa">
          {msgs.map((m) => (
            <article key={m.id} className="troca">
              <p className="eu">{m.q}</p>
              <Resposta r={m.r} animar={m.id === animando} aoCrescer={seguir} aoAbrirExercicios={setExAberto} aoConcluir={(t) => { setAnuncio(t); terminar(m.id); }} />
            </article>
          ))}
          {!animando && atalhos.length > 0 && (
            <div className="sugestoes" role="group" aria-label="Próximos passos">
              {atalhos.map((s) => <button key={s.rotulo} type="button" className="btn peq" onClick={() => enviar(s.q, s.r)}>{s.rotulo}</button>)}
            </div>
          )}
          <div ref={fim} className="fim" />
        </div>
        <p className="so-leitor" role="status" aria-live="polite">{anuncio}</p>
        <div className="dock">{composer}</div>
      </div>
      {exAberto && <PainelExercicios key={exAberto} c={exAberto} aceitos={dados?.aceitos ?? new Set<string>()} onAceito={recarregar} onFechar={() => setExAberto(null)} />}
    </div>
  );
}
