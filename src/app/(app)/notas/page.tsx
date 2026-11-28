"use client";
import { useEffect, useMemo, useState } from "react";
import { EditorNota } from "@/components/EditorNota";
import { conceitos } from "@/content";
import { agruparNotas } from "@/domain/notas";
import { listarNotas, type NotaSalva } from "@/infra/notasRepo";

const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

/** Notas: visualizar e editar, por tópico e assunto. Notas novas nascem na conversa, pela caneta ao lado do campo de texto. */
export default function Notas() {
  const [notas, setNotas] = useState<NotaSalva[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => { listarNotas().then(setNotas); }, []);
  const grupos = useMemo(() => agruparNotas(notas ?? [], conceitos), [notas]);
  const aberta = notas?.find((n) => n.id === sel) ?? null;

  return (
    <>
      <h1>Notas</h1>
      <p className="mute">Suas anotações, organizadas por tópico e assunto. Para escrever uma nota nova, use a caneta ao lado do campo de texto, dentro de uma conversa.</p>
      {notas === null && <p className="mute">Carregando…</p>}
      {notas?.length === 0 && <div className="card"><p style={{ margin: 0 }}>Você ainda não tem notas. Numa conversa, clique na caneta ao lado do campo de texto e escreva a primeira.</p></div>}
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
                <EditorNota key={aberta.id} inicial={aberta} atual={aberta.conceitos[0] ?? null}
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
