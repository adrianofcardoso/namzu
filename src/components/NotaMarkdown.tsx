"use client";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import { transformarMarcacoes } from "@/domain/markdown";

// Links internos (#tag e [[assunto]]) chegam como tag: e wiki:; o resto segue a regra de segurança padrão.
const urlSeguro = (url: string) => (url.startsWith("tag:") || url.startsWith("wiki:") ? url : defaultUrlTransform(url));

/**
 * Leitor de Markdown: CommonMark + GFM (tabelas, tarefas, tachado, listas, código, citações, links, imagens).
 * HTML solto dentro da nota é mostrado como texto, nunca executado.
 */
export function NotaMarkdown({ corpo }: { corpo: string }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={urlSeguro}
        components={{
          a: ({ href = "", children }) =>
            href.startsWith("tag:") ? <span className="md-tag">{children}</span>
            : href.startsWith("wiki:") ? <span className="md-wiki">{children}</span>
            : <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
        }}
      >{transformarMarcacoes(corpo)}</ReactMarkdown>
    </div>
  );
}
