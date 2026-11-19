import { Suspense } from "react";
import { AbasInspecoes } from "@/components/gestao-manutencao/AbasInspecoes";
import { PainelOcorrencias } from "@/components/gestao-manutencao/ocorrencias/PainelOcorrencias";

export default function OcorrenciasPage() {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AbasInspecoes />
      <div className="min-h-0 flex-1">
        <Suspense fallback={null}>
          <PainelOcorrencias />
        </Suspense>
      </div>
    </div>
  );
}
