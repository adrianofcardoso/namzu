/** Markdown das notas: regras puras (sem React, sem navegador). */

// Blocos ``` ou ~~~ (até o fim, se ficarem abertos) e trechos `em linha`.
const CODIGO = /(```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)|`[^`\n]+`)/g;

/** O texto sem código: #tag e [[ ]] escritos dentro de código não valem. */
export const semCodigo = (t: string): string => t.replace(CODIGO, " ");

/** Aplica fn só ao que está fora de código. */
export function foraDoCodigo(t: string, fn: (trecho: string) => string): string {
  return t.split(CODIGO).map((parte, i) => (i % 2 === 1 ? parte : fn(parte))).join("");
}

// #tag: precisa começar o texto ou vir depois de espaço (não pega "link#parte") e ter ao menos uma letra (não pega "#1").
const TAG = /(^|\s)#((?=[\p{L}\d_/-]*\p{L})[\p{L}\d_/-]+)/gmu;

export function extrairTags(texto: string): string[] {
  return [...new Set([...semCodigo(texto).matchAll(TAG)].map((m) => m[2].toLowerCase()))];
}

/** Troca [[assunto]] e #tag por links internos (wiki:/tag:) para o leitor destacá-los. Código fica intacto. */
export function transformarMarcacoes(md: string): string {
  return foraDoCodigo(md, (t) => t
    .replace(/\[\[([^\]\n]+)\]\]/g, (_, x: string) => `[${x.trim()}](wiki:${encodeURIComponent(x.trim())})`)
    .replace(TAG, (_, antes: string, tag: string) => `${antes}[#${tag}](tag:${encodeURIComponent(tag)})`));
}

// ---------- arquivo .md: frontmatter, exportar, importar ----------

export type Meta = Record<string, string | string[]>;
export const LIMITE_CORPO = 20000;
export const LIMITE_ARQUIVO = 200_000;

const valor = (s: string): string => {
  const t = s.trim();
  if (t.startsWith('"')) { try { const v = JSON.parse(t); if (typeof v === "string") return v; } catch { /* segue */ } }
  return t.replace(/^(["'])(.*)\1$/, "$2");
};
const itensDeLista = (s: string) => s.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(valor).filter(Boolean);

/** Lê o bloco --- ... --- do início (subconjunto simples de YAML: chave: valor, [a, b] e listas com "- "). */
export function separarFrontmatter(texto: string): { meta: Meta; corpo: string } {
  const limpo = texto.replace(/^\uFEFF/, "");
  const m = limpo.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!m) return { meta: {}, corpo: limpo };
  const meta: Meta = {};
  let chave: string | null = null;
  for (const linha of m[1].split(/\r?\n/)) {
    const item = linha.match(/^\s*-\s+(.*)$/);
    if (item && chave) { const atual = meta[chave]; meta[chave] = [...(Array.isArray(atual) ? atual : []), valor(item[1])]; continue; }
    const kv = linha.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!kv) continue;
    chave = kv[1].toLowerCase();
    const v = kv[2].trim();
    meta[chave] = v === "" ? [] : v.startsWith("[") && v.endsWith("]") ? itensDeLista(v.slice(1, -1)) : valor(v);
  }
  return { meta, corpo: limpo.slice(m[0].length).replace(/^\r?\n/, "") };
}

/** Nome de arquivo seguro, com extensão .md. */
export function nomeDeArquivo(titulo: string): string {
  const base = titulo.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").replace(/\s+/g, " ").trim().replace(/^\.+/, "").slice(0, 80).trim();
  return `${base || "nota"}.md`;
}

const yaml = (s: string) => (/[:#[\]{}",'\n]|^\s|\s$|^[-?!&*|>%@`]/.test(s) ? JSON.stringify(s) : s);

/** .md no formato do Obsidian: frontmatter com título, data, tags e assuntos, seguido do texto. */
export function exportarMd(n: { titulo: string; criado_em: string; tags: string[]; topicos: string[]; corpo: string }): string {
  const linhas = ["---", `title: ${yaml(n.titulo)}`, `created: ${n.criado_em}`];
  if (n.tags.length) linhas.push(`tags: [${n.tags.map(yaml).join(", ")}]`);
  if (n.topicos.length) linhas.push(`topics: [${n.topicos.map(yaml).join(", ")}]`);
  linhas.push("---", "", n.corpo.replace(/\s+$/, ""), "");
  return linhas.join("\n");
}

/** Motivo para recusar o arquivo, ou null se pode importar. */
export function validarArquivoMd(nome: string, tamanho: number): string | null {
  if (!/\.(md|markdown|txt)$/i.test(nome)) return `“${nome}” não é um arquivo .md`;
  if (tamanho > LIMITE_ARQUIVO) return `“${nome}” é grande demais (máximo de 200 KB)`;
  return null;
}

/**
 * Transforma o conteúdo de um .md em nota. Título: "title:" do frontmatter, senão o "# Título" da primeira linha,
 * senão o nome do arquivo. As tags do frontmatter viram #tags no fim do texto, para valerem como no resto do app.
 */
export function importarMd(texto: string, nomeArquivo: string): { titulo: string; corpo: string } {
  const { meta, corpo: bruto } = separarFrontmatter(texto);
  let corpo = bruto.replace(/\r\n/g, "\n").replace(/^\n+/, "");
  let titulo = typeof meta.title === "string" ? meta.title.trim() : "";
  if (!titulo) {
    const h1 = corpo.match(/^# +(.+?)[ \t]*#*[ \t]*(?:\n|$)/);
    if (h1) { titulo = h1[1].trim(); corpo = corpo.slice(h1[0].length).replace(/^\n+/, ""); }
  }
  if (!titulo) titulo = nomeArquivo.replace(/\.(md|markdown|txt)$/i, "").trim();
  const brutas = meta.tags ?? meta.tag ?? [];
  const daMeta = (Array.isArray(brutas) ? brutas : brutas.split(/[,\s]+/))
    .map((t) => t.replace(/^#/, "").trim().replace(/\s+/g, "-")).filter((t) => /\p{L}/u.test(t));
  const jaTem = new Set(extrairTags(corpo));
  const faltam = [...new Set(daMeta.map((t) => t.toLowerCase()))].filter((t) => !jaTem.has(t));
  if (faltam.length) corpo = `${corpo.replace(/\s+$/, "")}\n\n${faltam.map((t) => `#${t}`).join(" ")}\n`;
  return { titulo: titulo.slice(0, 120) || "Untitled", corpo };
}

// ---------- comandos de formatação (barra e atalhos) ----------

export type Acao = "negrito" | "italico" | "tachado" | "codigo" | "titulo" | "lista" | "numerada" | "tarefa" | "citacao" | "link" | "bloco" | "regua";
export type Edicao = { texto: string; ini: number; fim: number };

const ENVOLTORIO: Partial<Record<Acao, string>> = { negrito: "**", italico: "*", tachado: "~~", codigo: "`" };

function alternarEnvoltorio(t: string, ini: number, fim: number, m: string): Edicao {
  const n = m.length;
  // "*" de itálico não pode ser confundido com um dos "**" do negrito.
  const antes = t.slice(ini - n, ini) === m && (m !== "*" || t[ini - 2] !== "*");
  const depois = t.slice(fim, fim + n) === m && (m !== "*" || t[fim + 1] !== "*");
  if (antes && depois) return { texto: t.slice(0, ini - n) + t.slice(ini, fim) + t.slice(fim + n), ini: ini - n, fim: fim - n };
  const sel = t.slice(ini, fim);
  if (sel.length > 2 * n && sel.startsWith(m) && sel.endsWith(m) && (m !== "*" || (sel[1] !== "*" && sel[sel.length - 2] !== "*"))) {
    const dentro = sel.slice(n, sel.length - n);
    return { texto: t.slice(0, ini) + dentro + t.slice(fim), ini, fim: ini + dentro.length };
  }
  return { texto: t.slice(0, ini) + m + sel + m + t.slice(fim), ini: ini + n, fim: fim + n };
}

const PREFIXOS: Record<"lista" | "numerada" | "tarefa" | "citacao", { tem: RegExp; poe: (i: number) => string }> = {
  lista: { tem: /^[-*+] (?!\[[ xX]\] )/, poe: () => "- " },
  numerada: { tem: /^\d+\. /, poe: (i) => `${i + 1}. ` },
  tarefa: { tem: /^[-*+] \[[ xX]\] /, poe: () => "- [ ] " },
  citacao: { tem: /^> /, poe: () => "> " },
};
const QUALQUER_MARCADOR = /^(?:[-*+] \[[ xX]\] |[-*+] |\d+\. |> )/;

function prefixarLinhas(t: string, ini: number, fim: number, acao: "titulo" | "lista" | "numerada" | "tarefa" | "citacao"): Edicao {
  const fimReal = fim > ini && t[fim - 1] === "\n" ? fim - 1 : fim;
  const ci = t.lastIndexOf("\n", ini - 1) + 1;
  const cf = t.indexOf("\n", fimReal) === -1 ? t.length : t.indexOf("\n", fimReal);
  const linhas = t.slice(ci, cf).split("\n");
  let novas: string[];
  if (acao === "titulo") {
    const n = (linhas[0].match(/^(#{1,6}) /)?.[1].length) ?? 0;
    const proximo = n >= 3 ? 0 : n + 1; // sem título, #, ##, ###
    novas = linhas.map((l) => { const sem = l.replace(/^#{1,6} /, ""); return sem && proximo ? `${"#".repeat(proximo)} ${sem}` : sem; });
  } else {
    const { tem, poe } = PREFIXOS[acao];
    const comTexto = linhas.filter((l) => l.trim() !== "");
    const todas = comTexto.length > 0 && comTexto.every((l) => tem.test(l));
    let k = 0;
    novas = linhas.map((l) => {
      if (l.trim() === "" && linhas.length > 1) return l;
      if (todas) return l.replace(tem, "");
      return poe(k++) + l.replace(QUALQUER_MARCADOR, "");
    });
  }
  const bloco = novas.join("\n");
  const texto = t.slice(0, ci) + bloco + t.slice(cf);
  return ini === fim ? { texto, ini: ci + bloco.length, fim: ci + bloco.length } : { texto, ini: ci, fim: ci + bloco.length };
}

/** Aplica um comando de formatação Markdown ao trecho selecionado (ini..fim). Repetir o comando desfaz. */
export function formatar(t: string, ini: number, fim: number, acao: Acao): Edicao {
  const env = ENVOLTORIO[acao];
  if (env) return alternarEnvoltorio(t, ini, fim, env);
  if (acao === "link") {
    const sel = t.slice(ini, fim) || "texto";
    const a = ini + sel.length + 3;
    return { texto: `${t.slice(0, ini)}[${sel}](url)${t.slice(fim)}`, ini: a, fim: a + 3 };
  }
  if (acao === "regua") {
    const p = ini + 7;
    return { texto: `${t.slice(0, ini)}\n\n---\n\n${t.slice(fim)}`, ini: p, fim: p };
  }
  if (acao === "bloco") {
    const sel = t.slice(ini, fim);
    const nova = (ini > 0 && t[ini - 1] !== "\n" ? "\n" : "") + "```\n" + sel + "\n```\n";
    const pos = ini + nova.indexOf("```\n") + 4;
    return { texto: t.slice(0, ini) + nova + t.slice(fim), ini: pos, fim: pos + sel.length };
  }
  return prefixarLinhas(t, ini, fim, acao as Parameters<typeof prefixarLinhas>[3]);
}

/** Enter no fim de um item de lista, tarefa ou citação continua o marcador; Enter num item vazio sai da lista. */
export function continuarLista(t: string, pos: number): Edicao | null {
  const fimLinha = t.indexOf("\n", pos) === -1 ? t.length : t.indexOf("\n", pos);
  if (fimLinha !== pos) return null;
  const ci = t.lastIndexOf("\n", pos - 1) + 1;
  const m = t.slice(ci, pos).match(/^(\s*)([-*+] \[[ xX]\] |[-*+] |\d+\. |> )(.*)$/);
  if (!m) return null;
  const [, recuo, marcador, resto] = m;
  if (resto.trim() === "") return { texto: t.slice(0, ci) + t.slice(pos), ini: ci, fim: ci };
  const proximo = /^\d+\. $/.test(marcador) ? `${parseInt(marcador, 10) + 1}. ` : marcador.replace(/\[[xX]\]/, "[ ]");
  const ins = `\n${recuo}${proximo}`;
  return { texto: t.slice(0, pos) + ins + t.slice(pos), ini: pos + ins.length, fim: pos + ins.length };
}
