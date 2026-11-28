"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { EditorNota } from "@/components/EditorNota";
import { IcImportar } from "@/components/Icones";
import { conceitos } from "@/content";
import { importarMd, LIMITE_CORPO, validarArquivoMd } from "@/domain/markdown";
import { agruparNotas, extrairTags, ligarNota } from "@/domain/notas";
import { criarNota, listarNotas, type NotaSalva } from "@/infra/notasRepo";

const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

/** Notas: visualizar e editar, por tópico e assunto. Notas novas nascem na conversa, pela caneta ao lado do campo de texto; também dá para importar arquivos .md. */
export default function Notas() {
  const [notas, setNotas] = useState<NotaSalva[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const entrada = useRef<HTMLInputElement>(null);
  useEffect(() => { listarNotas().then(setNotas); }, []);
  const grupos = useMemo(() => agruparNotas(notas ?? [], conceitos), [notas]);
  const aberta = notas?.find((n) => n.id === sel) ?? null;

  async function importar(arquivos: FileList | null) {
    if (!arquivos?.length) return;
    let ok = 0, primeira: string | null = null;
    const erros: string[] = [];
    for (const arq of Array.from(arquivos)) {
      const erro = validarArquivoMd(arq.name, arq.size);
      if (erro) { erros.push(erro); continue; }
      const { titulo, corpo } = importarMd(await arq.text(), arq.name);
      if (corpo.length > LIMITE_CORPO) { erros.push(`“${arq.name}” passa de ${LIMITE_CORPO.toLocaleString("pt-BR")} caracteres`); continue; }
      const nova = await criarNota({ titulo, corpo, tags: extrairTags(corpo), conceitos: ligarNota(corpo, conceitos, null).conceitos });
      if (!nova) { erros.push(`não foi possível salvar “${arq.name}”`); continue; }
      ok++; primeira ??= nova.id;
      setNotas((p) => [nova, ...(p ?? [])]);
    }
    if (primeira) setSel(primeira);
    setAviso([ok ? `${ok} ${ok === 1 ? "nota importada" : "notas importadas"}` : "", ...erros].filter(Boolean).join(". "));
  }

  return (
    <>
      <div className="notas-topo">
        <div>
          <h1>Notas</h1>
          <p className="mute">Suas anotações em Markdown, organizadas por tópico e assunto. Para escrever uma nota nova, use a caneta ao lado do campo de texto, dentro de uma conversa.</p>
        </div>
        <div>
          <input ref={entrada} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" multiple hidden aria-label="Importar arquivos .md" onChange={(e) => { void importar(e.target.files); e.target.value = ""; }} />
          <button type="button" className="btn" onClick={() => entrada.current?.click()}><IcImportar /> Importar .md</button>
        </div>
      </div>
      {aviso && <p className="mute" role="status">{aviso}</p>}
      {notas === null && <p className="mute">Carregando…</p>}
      {notas?.length === 0 && <div className="card"><p style={{ margin: 0 }}>Você ainda não tem notas. Numa conversa, clique na caneta ao lado do campo de texto e escreva a primeira, ou importe um arquivo .md.</p></div>}
      {notas && notas.length > 0 && (
        <div className={`notas-grid${aberta ? " com-sel" : ""}`}>
          <nav className="arvore" aria-label="Suas notas">
            {grupos.map((g) => (
              <section key={g.topico}>
                <h2>{g.topico}</h2>
                {g.assuntos.map((a) => (
                  <div key={a.id ?? "soltas"}>
                    <h3>{a.nome}</h3>
                    <ul>{a.notas.map((n) => (
                      <li key={n.id}><button type="button" aria-current={n.id === sel ? "true" : undefined} onClick={() => setSel(n.id)}><span>{n.titulo}</span><small className="mute">{dia(n.criado_em)}</small></button></li>
                    ))}</ul>
                  </div>
                ))}
              </section>
            ))}
          </nav>
          <div className="nota-painel">
            {aberta ? (
              <>
                <button type="button" className="btn peq voltar-notas" onClick={() => setSel(null)}>← Todas as notas</button>
                <EditorNota key={aberta.id} inicial={aberta} atual={aberta.conceitos[0] ?? null} rotuloPai={false}
                  aoSalvar={(n) => setNotas((p) => (p ?? []).map((x) => (x.id === n.id ? n : x)))}
                  aoApagar={() => { setNotas((p) => (p ?? []).filter((x) => x.id !== aberta.id)); setSel(null); }} />
              </>
            ) : <p className="mute">Escolha uma nota ao lado para ler ou editar.</p>}
          </div>
        </div>
      )}
    </>
  );
}
