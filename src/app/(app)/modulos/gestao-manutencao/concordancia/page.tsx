import { Suspense } from "react";
import { AbasInspecoes } from "@/components/gestao-manutencao/AbasInspecoes";
import { SoParaQuemGere } from "@/components/gestao-manutencao/SoParaQuemGere";
import { PainelConcordancia } from "@/components/gestao-manutencao/rondas/PainelConcordancia";

export default function ConcordanciaPage() {
  // Só para quem gere alguma unidade, como a aba: o profissional e a
  // Arquitetura, que não têm as abas, voltam às próprias rondas.
  // Suspense exigido pelo App Router: a aba lê ?unidade= com useSearchParams().
  return (
    <SoParaQuemGere>
      <div className="flex h-full min-h-0 flex-col">
        <AbasInspecoes />
        <div className="min-h-0 flex-1">
          <Suspense fallback={null}>
            <PainelConcordancia />
          </Suspense>
        </div>
      </div>
    </SoParaQuemGere>
  );
}
