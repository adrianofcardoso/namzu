"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { IcX } from "./Icones";

/** Diálogo nativo (<dialog>): o navegador cuida do foco preso, do Esc e do fundo inerte. O conteúdo só existe enquanto aberto, então o formulário zera a cada abertura. */
export function Modal({ aberto, onFechar, titulo, children }: { aberto: boolean; onFechar: () => void; titulo: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const tid = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (aberto && !d.open) d.showModal();
    if (!aberto && d.open) d.close();
  }, [aberto]);
  return (
    <dialog ref={ref} className="modal" aria-labelledby={tid} onClose={onFechar} onMouseDown={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      {aberto && (
        <div className="modal-in">
          <header><h2 id={tid}>{titulo}</h2><button type="button" className="ibtn" aria-label="Fechar" onClick={onFechar}><IcX /></button></header>
          {children}
        </div>
      )}
    </dialog>
  );
}
