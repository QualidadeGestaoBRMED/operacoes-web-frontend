import { Suspense } from "react";
import { PainelOcorrencias } from "@/components/gestao-manutencao/ocorrencias/PainelOcorrencias";

export default function OcorrenciasPage() {
  return (
    <Suspense fallback={null}>
      <PainelOcorrencias />
    </Suspense>
  );
}
