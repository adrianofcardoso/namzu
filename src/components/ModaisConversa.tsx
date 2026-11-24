"use client";
import { useRouter, usePathname } from "next/navigation";
import { useState, type FormEvent } from "react";
import { tituloDe } from "@/domain/conversas";
import { useConversas } from "@/lib/conversas";
import { Modal } from "./Modal";

const ASSUNTOS = ["Quero aprender vetores", "Quero aprender matrizes", "Percorrer um vetor", "Quero entender a transposta"];

function FormNova() {
  const { criar, fecharModal } = useConversas();
  const router = useRouter();
  const rota = usePathname();
  const [assunto, setAssunto] = useState("");
  const [titulo, setTitulo] = useState("");

  function enviar(e: FormEvent) {
    e.preventDefault();
    criar({ titulo, assunto });
    fecharModal();
    if (rota !== "/inicio") router.push("/inicio");
  }

  return (
    <form onSubmit={enviar}>
      <p className="mute">Diga o que você quer estudar e o namzu monta o caminho até lá. Se preferir, crie a conversa vazia e pergunte depois.</p>
      <label className="field"><span>Assunto (opcional)</span>
        <input value={assunto} onChange={(e) => setAssunto(e.target.value)} placeholder="Ex.: quero aprender matrizes" autoFocus maxLength={120} />
      </label>
      <div className="chips2" role="group" aria-label="Assuntos disponíveis">
        {ASSUNTOS.map((a) => <button key={a} type="button" className="btn peq" aria-pressed={assunto === a} onClick={() => setAssunto(a)}>{a}</button>)}
      </div>
      <label className="field"><span>Nome da conversa (opcional)</span>
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Se vazio, usamos a primeira pergunta" maxLength={60} />
      </label>
      <div className="modal-acoes">
        <button type="button" className="btn" onClick={fecharModal}>Cancelar</button>
        <button className="btn pri">Criar conversa</button>
      </div>
    </form>
  );
}

export function ModaisConversa() {
  const { modal, conversas, excluir, fecharModal } = useConversas();
  const alvo = modal?.tipo === "excluir" ? conversas.find((c) => c.id === modal.id) : undefined;
  return (
    <>
      <Modal aberto={modal?.tipo === "nova"} onFechar={fecharModal} titulo="Nova conversa"><FormNova /></Modal>
      <Modal aberto={!!alvo} onFechar={fecharModal} titulo="Excluir conversa?">
        {alvo && (
          <>
            <p>“{tituloDe(alvo)}” será apagada deste navegador. Seu progresso e suas notas continuam salvos.</p>
            <div className="modal-acoes">
              <button type="button" className="btn" onClick={fecharModal} autoFocus>Cancelar</button>
              <button type="button" className="btn perigo" onClick={() => { excluir(alvo.id); fecharModal(); }}>Excluir</button>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
