import { Suspense } from "react";
import { SoParaQuemGere } from "@/components/gestao-manutencao/SoParaQuemGere";
import { TelaUnidades } from "@/components/gestao-manutencao/unidades/TelaUnidades";

export default function UnidadesManutencaoPage() {
  // Suspense exigido pelo App Router: os painéis leem ?unidade= com useSearchParams().
  return (
    <SoParaQuemGere>
      <Suspense fallback={null}>
        <TelaUnidades />
      </Suspense>
    </SoParaQuemGere>
  );
}
