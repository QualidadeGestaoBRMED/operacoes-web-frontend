import { Suspense } from "react";
import { SoParaQuemGere } from "@/components/gestao-manutencao/SoParaQuemGere";
import { PainelPlantaDasUnidades } from "@/components/gestao-manutencao/planta/PainelPlantaDasUnidades";

export default function UnidadesManutencaoPage() {
  // Suspense exigido pelo App Router: o painel lê ?unidade= com useSearchParams().
  return (
    <SoParaQuemGere>
      <Suspense fallback={null}>
        <PainelPlantaDasUnidades />
      </Suspense>
    </SoParaQuemGere>
  );
}
