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
          <p>“{tituloDe(alvo)}” será apagada deste navegador. Os exercícios resolvidos nela e o que ela trouxe para o seu grafo também somem, e você precisaria refazê-los. O registro de tentativas que o professor recebe não é apagado.</p>
          <div className="modal-acoes">
            <button type="button" className="btn" onClick={fecharModal} data-autofoco="">Cancelar</button>
            <button type="button" className="btn perigo" onClick={() => { excluir(alvo.id); fecharModal(); }}>Excluir</button>
          </div>
        </>
      )}
    </Modal>
  );
}
