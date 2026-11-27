const ESTRELA = "M16 6Q17.2 14.8 26 16Q17.2 17.2 16 26Q14.8 17.2 6 16Q14.8 14.8 16 6Z";

/** Marca do namzu: quadrado arredondado com a estrela de quatro pontas. As cores seguem o tema (ver .logo-marca no CSS). */
export function LogoMarca({ tam = 28 }: { tam?: number }) {
  return (
    <svg className="logo-marca" width={tam} height={tam} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="9" /><path d={ESTRELA} />
    </svg>
  );
}

/** Avatar do namzu nas mensagens: círculo escuro com a estrela. */
export function AvatarNamzu() {
  return <span className="av av-ia" aria-hidden="true"><svg viewBox="0 0 32 32"><path d={ESTRELA} /></svg></span>;
}
