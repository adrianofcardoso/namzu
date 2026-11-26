"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** A trilha virou o grafo. Esta rota só redireciona, para links e favoritos antigos continuarem funcionando. */
export default function Painel() {
  const router = useRouter();
  useEffect(() => { router.replace("/grafo"); }, [router]);
  return <p className="mute">Abrindo o grafo…</p>;
}
