import { Suspense } from "react";
import { SoParaQuemGere } from "@/components/gestao-manutencao/SoParaQuemGere";
import { PainelUnidades } from "@/components/gestao-manutencao/unidades/PainelUnidades";

export default function UnidadesManutencaoPage() {
  // Suspense exigido pelo App Router: o painel lê ?unidade= com useSearchParams().
  return (
    <SoParaQuemGere>
      <Suspense fallback={null}>
        <PainelUnidades />
      </Suspense>
    </SoParaQuemGere>
  );
}
