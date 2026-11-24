import { Suspense } from "react";
import { AbasInspecoes } from "@/components/gestao-manutencao/AbasInspecoes";
import { PainelRecorrencia } from "@/components/gestao-manutencao/ocorrencias/PainelRecorrencia";

export default function RecorrenciaPage() {
  // Suspense exigido pelo App Router: a aba lê ?unidade= com useSearchParams().
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AbasInspecoes />
      <div className="min-h-0 flex-1">
        <Suspense fallback={null}>
          <PainelRecorrencia />
        </Suspense>
      </div>
    </div>
  );
}
