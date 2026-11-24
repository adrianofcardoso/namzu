/** CSV para Excel em português: separador ';' e BOM para acentos. */
export function baixarCsv(nome: string, linhas: Record<string, unknown>[]) {
  if (linhas.length === 0) return;
  const cols = Object.keys(linhas[0]);
  const cel = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const texto = [cols.join(";"), ...linhas.map((l) => cols.map((c) => cel(l[c])).join(";"))].join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + texto], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = nome; a.click();
  URL.revokeObjectURL(url);
}
