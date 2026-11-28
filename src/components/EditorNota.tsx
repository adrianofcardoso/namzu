"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent, type ReactNode } from "react";
import { conceitoPorId, conceitos } from "@/content";
import { continuarLista, exportarMd, formatar, importarMd, LIMITE_CORPO, nomeDeArquivo, validarArquivoMd, type Acao, type Edicao } from "@/domain/markdown";
import { extrairTags, ligarNota } from "@/domain/notas";
import { apagarNota, atualizarNota, criarNota, type NotaSalva } from "@/infra/notasRepo";
import { IcAjuda, IcBaixar, IcImportar } from "./Icones";
import { NotaMarkdown } from "./NotaMarkdown";

const TITULO_PADRAO = "Untitled";
type Estado = "vazio" | "pendente" | "salvando" | "salvo" | "erro";
const TEXTO_ESTADO: Record<Estado, string> = {
  vazio: "Comece a escrever: a nota é salva sozinha.", pendente: "Editando…", salvando: "Salvando…", salvo: "Salvo", erro: "Não foi possível salvar. Continue digitando para tentar de novo.",
};

const BARRA: { acao: Acao; rotulo: ReactNode; dica: string }[] = [
  { acao: "titulo", rotulo: "H", dica: "Título: # ## ### (repita para trocar o nível)" },
  { acao: "negrito", rotulo: <b>B</b>, dica: "Negrito (Ctrl/Cmd+B)" },
  { acao: "italico", rotulo: <i>I</i>, dica: "Itálico (Ctrl/Cmd+I)" },
  { acao: "tachado", rotulo: <s>S</s>, dica: "Tachado (Ctrl/Cmd+Shift+X)" },
  { acao: "codigo", rotulo: "</>", dica: "Código em linha (Ctrl/Cmd+E)" },
  { acao: "bloco", rotulo: "{ }", dica: "Bloco de código" },
  { acao: "lista", rotulo: "•", dica: "Lista" },
  { acao: "numerada", rotulo: "1.", dica: "Lista numerada" },
  { acao: "tarefa", rotulo: "[ ]", dica: "Lista de tarefas" },
  { acao: "citacao", rotulo: ">", dica: "Citação" },
  { acao: "link", rotulo: "Link", dica: "Link (Ctrl/Cmd+K)" },
  { acao: "regua", rotulo: "—", dica: "Linha horizontal" },
];

/**
 * Editor de nota em Markdown, no estilo do Obsidian. O texto é um arquivo .md de verdade: a barra e os atalhos só escrevem Markdown,
 * dá para baixar a nota como .md e importar um .md. O cabeçalho (título, data, tags, referência) se preenche sozinho.
 * #tag liga a nota ao assunto em conversa; [[assunto]] liga a outro assunto. Salva sozinho enquanto a pessoa escreve.
 * atual: o assunto em conversa (o "nó pai") ao qual as tags ligam a nota.
 */
export function EditorNota({ inicial, atual, rotuloPai = true, aoSalvar, aoApagar, autofoco }: {
  inicial?: NotaSalva | null; atual: string | null; /** Mostra "nó pai" no assunto da conversa. Falso ao editar fora de uma conversa. */ rotuloPai?: boolean;
  aoSalvar?: (n: NotaSalva) => void; aoApagar?: () => void; autofoco?: boolean;
}) {
  const [titulo, setTitulo] = useState(inicial?.titulo ?? TITULO_PADRAO);
  const [corpo, setCorpo] = useState(inicial?.corpo ?? "");
  const [criadaEm, setCriadaEm] = useState(inicial?.criado_em ?? new Date().toISOString());
  const [estado, setEstado] = useState<Estado>(inicial ? "salvo" : "vazio");
  const [modo, setModo] = useState<"editar" | "ler">(inicial ? "ler" : "editar");
  const [ajuda, setAjuda] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [aviso, setAviso] = useState("");

  const area = useRef<HTMLTextAreaElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const pendente = useRef<{ ini: number; fim: number } | null>(null);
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

  // Depois de um comando de formatação, devolve o foco e a seleção ao texto.
  useLayoutEffect(() => {
    const p = pendente.current;
    if (p && area.current) { area.current.focus(); area.current.setSelectionRange(p.ini, p.fim); pendente.current = null; }
  }, [corpo]);

  function aplicarEdicao(e: Edicao) { pendente.current = { ini: e.ini, fim: e.fim }; setAviso(""); setCorpo(e.texto); }
  function aplicar(acao: Acao) {
    const t = area.current;
    if (t) aplicarEdicao(formatar(corpo, t.selectionStart, t.selectionEnd, acao));
  }
  function teclar(e: KeyboardEvent<HTMLTextAreaElement>) {
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (mod && !e.altKey) {
      const acao: Acao | undefined = e.shiftKey ? (k === "x" ? "tachado" : undefined) : ({ b: "negrito", i: "italico", k: "link", e: "codigo" } as Record<string, Acao>)[k];
      if (acao) { e.preventDefault(); aplicar(acao); return; }
    }
    if (e.key === "Enter" && !e.shiftKey && !mod && !e.altKey && !e.nativeEvent.isComposing && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) {
      const r = continuarLista(corpo, e.currentTarget.selectionStart);
      if (r) { e.preventDefault(); aplicarEdicao(r); }
    }
  }

  function baixar() {
    const md = exportarMd({ titulo: titulo.trim() || TITULO_PADRAO, criado_em: criadaEm, tags, topicos: ligacao.conceitos.map((c) => conceitoPorId(c)?.nome ?? c), corpo });
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = nomeDeArquivo(titulo);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importar(e: ChangeEvent<HTMLInputElement>) {
    const arq = e.target.files?.[0];
    e.target.value = "";
    if (!arq) return;
    const erro = validarArquivoMd(arq.name, arq.size);
    if (erro) return setAviso(erro);
    const novo = importarMd(await arq.text(), arq.name);
    const junto = corpo.trim() ? `${corpo.replace(/\s+$/, "")}\n\n${novo.corpo}` : novo.corpo;
    if (junto.length > LIMITE_CORPO) return setAviso(`Passaria do limite de ${LIMITE_CORPO.toLocaleString("pt-BR")} caracteres`);
    if (!corpo.trim() && (titulo.trim() === "" || titulo === TITULO_PADRAO)) setTitulo(novo.titulo);
    setCorpo(junto); setModo("editar"); setAviso(`“${arq.name}” importado`);
  }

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
      <input className="nota-titulo" value={titulo} onChange={(e) => { setTitulo(e.target.value); setAviso(""); }} maxLength={120} aria-label="Título da nota" />
      <dl className="nota-cab">
        <div><dt>Criada</dt><dd>{data}</dd></div>
        <div><dt>Tags</dt><dd>{tags.length ? tags.map((t) => <span className="pill" key={t}>#{t}</span>) : <span className="mute">nenhuma (digite #nome)</span>}</dd></div>
        <div><dt>Referência</dt><dd>
          {ligacao.conceitos.map((c) => <span className="pill ref" key={c}>{conceitoPorId(c)?.nome}{rotuloPai && c === atual && tags.length > 0 ? " · nó pai" : ""}</span>)}
          {ligacao.naoEncontrados.map((k) => <span className="pill aviso" key={k}>[[{k}]] não encontrado</span>)}
          {ligacao.conceitos.length === 0 && ligacao.naoEncontrados.length === 0 && (
            <span className="mute">{nomeAtual ? `sem #tag, esta nota não se liga a “${nomeAtual}” no grafo` : "nenhuma"}</span>)}
          {ligacao.tagSemAssunto && <span className="mute"> há #tag, mas nenhum assunto em conversa para ligar</span>}
        </dd></div>
      </dl>

      <div className="ex-abas" role="tablist" aria-label="Modo da nota">
        <button type="button" role="tab" aria-selected={modo === "editar"} onClick={() => setModo("editar")}>Editar</button>
        <button type="button" role="tab" aria-selected={modo === "ler"} onClick={() => setModo("ler")}>Ler</button>
      </div>

      {modo === "editar" ? (
        <>
          <div className="md-barra" role="toolbar" aria-label="Formatação Markdown">
            {BARRA.map((b) => (
              <button key={b.acao} type="button" className="md-btn" aria-label={b.dica} title={b.dica} onMouseDown={(e) => e.preventDefault()} onClick={() => aplicar(b.acao)}>{b.rotulo}</button>
            ))}
          </div>
          <textarea ref={area} className="nota-corpo" value={corpo} onChange={(e) => { setCorpo(e.target.value); setAviso(""); }} onKeyDown={teclar} maxLength={LIMITE_CORPO}
            data-autofoco={autofoco ? "" : undefined} placeholder="Comece a escrever em Markdown…" aria-label="Texto da nota" spellCheck />
        </>
      ) : (
        <div className="nota-leitura" onDoubleClick={() => setModo("editar")}>
          {corpo.trim() ? <NotaMarkdown corpo={corpo} /> : <p className="mute">Nota vazia. Mude para “Editar” para escrever.</p>}
        </div>
      )}

      <div className="nota-pe">
        <button type="button" className="btn peq" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)}><IcAjuda /> Ajuda</button>
        <span className="mute" role="status" aria-live="polite">{aviso || TEXTO_ESTADO[estado]}</span>
        <input ref={entrada} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" hidden onChange={importar} aria-label="Importar arquivo .md" />
        <button type="button" className="btn peq" onClick={() => entrada.current?.click()}><IcImportar /> Importar .md</button>
        <button type="button" className="btn peq" onClick={baixar} disabled={!corpo.trim()}><IcBaixar /> Baixar .md</button>
        {aoApagar && <button type="button" className={`btn peq${confirmar ? " perigo" : ""}`} onClick={apagar} onBlur={() => setConfirmar(false)}>{confirmar ? "Confirmar exclusão" : "Apagar nota"}</button>}
      </div>

      {ajuda && (
        <div className="nota-ajuda">
          <h3>Ligações da nota</h3>
          <dl>
            <dt><code>#nome</code></dt><dd>Cria uma tag e liga esta nota ao assunto da conversa (o nó pai), direto no grafo. Precisa vir colada ao texto: <code># Título</code>, com espaço, é um título.</dd>
            <dt><code>[[assunto]]</code></dt><dd>Liga a nota a outro assunto, mesmo que ele tenha sido estudado em outra conversa. Ex.: <code>[[matrizes]]</code>.</dd>
            <dt>Sem tag</dt><dd>A nota fica guardada, mas não aparece ligada ao assunto no grafo.</dd>
            <dt>Em código</dt><dd><code>#tag</code> e <code>[[ ]]</code> dentro de código (<code>`assim`</code> ou blocos <code>```</code>) não contam.</dd>
          </dl>
          <h3>Markdown</h3>
          <dl>
            <dt><code># Título</code></dt><dd><code>##</code> e <code>###</code> para subtítulos.</dd>
            <dt><code>**negrito**</code></dt><dd><code>*itálico*</code> e <code>~~tachado~~</code>.</dd>
            <dt><code>- item</code></dt><dd>Lista. Use <code>1. item</code> para numerada e <code>- [ ] tarefa</code> para tarefas. Enter continua a lista; Enter num item vazio sai dela.</dd>
            <dt><code>&gt; citação</code></dt><dd>Bloco de citação.</dd>
            <dt><code>`código`</code></dt><dd>Código em linha. Para um bloco, cerque as linhas com <code>```</code>.</dd>
            <dt><code>[texto](url)</code></dt><dd>Link. <code>![alt](url)</code> insere uma imagem.</dd>
            <dt><code>---</code></dt><dd>Linha horizontal. Tabelas usam <code>| a | b |</code> com uma linha <code>|---|---|</code> embaixo.</dd>
            <dt>Atalhos</dt><dd>Ctrl/Cmd + B negrito, I itálico, K link, E código; Ctrl/Cmd + Shift + X tachado. A barra acima faz o mesmo e repetir o comando desfaz.</dd>
            <dt>Arquivo</dt><dd>“Baixar .md” gera um arquivo Markdown com título, data, tags e assuntos no cabeçalho. “Importar .md” lê um arquivo e o coloca na nota.</dd>
          </dl>
          <p className="mute" style={{ margin: "8px 0 0" }}>A nota é salva sozinha enquanto você escreve e ao fechar. Para ler com a formatação, use a aba “Ler”.</p>
        </div>
      )}
    </div>
  );
}
