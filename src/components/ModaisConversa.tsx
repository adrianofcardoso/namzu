"use client";
import { tituloDe } from "@/domain/conversas";
import { useConversas } from "@/lib/conversas";
import { Modal } from "./Modal";

export function ModaisConversa() {
  const { modal, conversas, excluir, fecharModal } = useConversas();
  const alvo = modal?.tipo === "excluir" ? conversas.find((c) => c.id === modal.id) : undefined;
  return (
    <Modal aberto={!!alvo} onFechar={fecharModal} titulo="Excluir conversa?">
      {alvo && (
        <>
          <p>“{tituloDe(alvo)}” será apagada deste navegador. Seu grafo, seu progresso e os exercícios resolvidos não mudam.</p>
          <div className="modal-acoes">
            <button type="button" className="btn" onClick={fecharModal} autoFocus>Cancelar</button>
            <button type="button" className="btn perigo" onClick={() => { excluir(alvo.id); fecharModal(); }}>Excluir</button>
          </div>
        </>
      )}
    </Modal>
  );
}
