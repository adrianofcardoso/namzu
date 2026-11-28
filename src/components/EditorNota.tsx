"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { conceitoPorId, conceitos } from "@/content";
import { extrairTags, ligarNota } from "@/domain/notas";
import { apagarNota, atualizarNota, criarNota, type NotaSalva } from "@/infra/notasRepo";
import { IcAjuda } from "./Icones";

const TITULO_PADRAO = "Untitled";
type Estado = "vazio" | "pendente" | "salvando" | "salvo" | "erro";
const TEXTO_ESTADO: Record<Estado, string> = {
  vazio: "Comece a escrever: a nota é salva sozinha.", pendente: "Editando…", salvando: "Salvando…", salvo: "Salvo", erro: "Não foi possível salvar. Continue digitando para tentar de novo.",
};

/**
 * Editor de nota no estilo Obsidian: só escrita. O cabeçalho (título, data, tags, referência) se preenche sozinho.
 * #tag liga a nota ao assunto em conversa; [[assunto]] liga a outro assunto. Salva sozinho enquanto a pessoa escreve.
 * atual: o assunto em conversa (o "nó pai") ao qual as tags ligam a nota.
 */
export function EditorNota({ inicial, atual, aoSalvar, aoApagar, autofoco }: {
  inicial?: NotaSalva | null; atual: string | null; aoSalvar?: (n: NotaSalva) => void; aoApagar?: () => void; autofoco?: boolean;
}) {
  const [titulo, setTitulo] = useState(inicial?.titulo ?? TITULO_PADRAO);
  const [corpo, setCorpo] = useState(inicial?.corpo ?? "");
  const [criadaEm, setCriadaEm] = useState(inicial?.criado_em ?? new Date().toISOString());
  const [estado, setEstado] = useState<Estado>(inicial ? "salvo" : "vazio");
  const [ajuda, setAjuda] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  const id = useRef<string | null>(inicial?.id ?? null);
  const ultimo = useRef({ titulo, corpo });
  const salvo = useRef(inicial ? { titulo: inicial.titulo, corpo: inicial.corpo } : { titulo: "", corpo: "" });
  const emVoo = useRef(false), refazer = useRef(false);
  const vivo = useRef({ atual, aoSalvar });
  useEffect(() => { vivo.current = { atual, aoSalvar }; });

  const tags = useMemo(() => extrairTags(corpo), [corpo]);
  const ligacao = useMemo(() => ligarNota(corpo, conceitos, atual), [corpo, atual]);

  async function gravar(): Promise<void> {
    if (emVoo.current) { refazer.current = true; return; }
    const { titulo: t, corpo: c } = ultimo.current;
    if (!c.trim() || (salvo.current.titulo === t && salvo.current.corpo === c)) return;
    emVoo.current = true;
    setEstado("salvando");
    const rascunho = { titulo: t.trim() || TITULO_PADRAO, corpo: c, tags: extrairTags(c), conceitos: ligarNota(c, conceitos, vivo.current.atual).conceitos };
    try {
      if (id.current) {
        if (!(await atualizarNota(id.current, rascunho))) throw new Error("atualizar");
        vivo.current.aoSalvar?.({ id: id.current, ...rascunho, criado_em: criadaEm });
      } else {
        const nova = await criarNota(rascunho);
        if (!nova) throw new Error("criar");
        id.current = nova.id; setCriadaEm(nova.criado_em);
        vivo.current.aoSalvar?.(nova);
      }
      salvo.current = { titulo: t, corpo: c };
      setEstado(ultimo.current.corpo === c && ultimo.current.titulo === t ? "salvo" : "pendente");
    } catch { setEstado("erro"); }
    finally { emVoo.current = false; if (refazer.current) { refazer.current = false; void gravar(); } }
  }
  const gravarRef = useRef(gravar);
  useEffect(() => { gravarRef.current = gravar; });

  useEffect(() => {
    ultimo.current = { titulo, corpo };
    if (!corpo.trim() || (salvo.current.titulo === titulo && salvo.current.corpo === corpo)) return;
    setEstado("pendente");
    const espera = setTimeout(() => void gravarRef.current(), 800);
    return () => clearTimeout(espera);
  }, [titulo, corpo]);

  // Fechar o editor (ou trocar de nota) grava o que faltar.
  useEffect(() => () => { void gravarRef.current(); }, []);

  async function apagar() {
    if (!confirmar) { setConfirmar(true); return; }
    if (id.current) await apagarNota(id.current);
    salvo.current = { titulo: "", corpo: "" }; ultimo.current = { titulo: "", corpo: "" };
    aoApagar?.();
  }

  const nomeAtual = atual ? conceitoPorId(atual)?.nome : null;
  const data = new Date(criadaEm).toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" });
  return (
    <div className="editor-nota">
      <input className="nota-titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={120} aria-label="Título da nota" />
      <dl className="nota-cab">
        <div><dt>Criada</dt><dd>{data}</dd></div>
        <div><dt>Tags</dt><dd>{tags.length ? tags.map((t) => <span className="pill" key={t}>#{t}</span>) : <span className="mute">nenhuma (digite #nome)</span>}</dd></div>
        <div><dt>Referência</dt><dd>
          {ligacao.conceitos.map((c) => <span className="pill ref" key={c}>{conceitoPorId(c)?.nome}{c === atual && tags.length > 0 ? " · nó pai" : ""}</span>)}
          {ligacao.naoEncontrados.map((k) => <span className="pill aviso" key={k}>[[{k}]] não encontrado</span>)}
          {ligacao.conceitos.length === 0 && ligacao.naoEncontrados.length === 0 && (
            <span className="mute">{nomeAtual ? `sem #tag, esta nota não se liga a “${nomeAtual}” no grafo` : "nenhuma"}</span>)}
          {ligacao.tagSemAssunto && <span className="mute"> há #tag, mas nenhum assunto em conversa para ligar</span>}
        </dd></div>
      </dl>
      <textarea className="nota-corpo" value={corpo} onChange={(e) => setCorpo(e.target.value)} maxLength={20000} data-autofoco={autofoco ? "" : undefined}
        placeholder="Comece a escrever…" aria-label="Texto da nota" />
      <div className="nota-pe">
        <button type="button" className="btn peq" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)}><IcAjuda /> Ajuda</button>
        <span className="mute" role="status" aria-live="polite">{TEXTO_ESTADO[estado]}</span>
        {aoApagar && <button type="button" className={`btn peq${confirmar ? " perigo" : ""}`} onClick={apagar} onBlur={() => setConfirmar(false)}>{confirmar ? "Confirmar exclusão" : "Apagar nota"}</button>}
      </div>
      {ajuda && (
        <div className="nota-ajuda">
          <h3>Como escrever notas</h3>
          <dl>
            <dt><code>#nome</code></dt><dd>Cria uma tag e liga esta nota ao assunto da conversa (o nó pai), direto no grafo.</dd>
            <dt><code>[[assunto]]</code></dt><dd>Liga a nota a outro assunto, mesmo que ele tenha sido estudado em outra conversa. Ex.: <code>[[matrizes]]</code>.</dd>
            <dt>Sem tag</dt><dd>A nota fica guardada, mas não aparece ligada ao assunto no grafo.</dd>
            <dt>Cabeçalho</dt><dd>Título, data, tags e referência se preenchem sozinhos. Mude o título quando quiser; a nota começa como “Untitled”.</dd>
            <dt>Salvamento</dt><dd>Automático, enquanto você escreve e ao fechar.</dd>
          </dl>
        </div>
      )}
    </div>
  );
}
