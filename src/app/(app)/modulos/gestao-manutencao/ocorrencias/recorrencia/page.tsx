import { Suspense } from "react";
import { AbasInspecoes } from "@/components/gestao-manutencao/AbasInspecoes";
import { SoParaQuemGere } from "@/components/gestao-manutencao/SoParaQuemGere";
import { PainelRecorrencia } from "@/components/gestao-manutencao/ocorrencias/PainelRecorrencia";

export default function RecorrenciaPage() {
  // Só para quem gere alguma unidade, como a aba: o profissional e a
  // Arquitetura, que não têm as abas, voltam às próprias rondas.
  // Suspense exigido pelo App Router: a aba lê ?unidade= com useSearchParams().
  return (
    <SoParaQuemGere>
      <div className="flex h-full min-h-0 flex-col">
        <AbasInspecoes />
        <div className="min-h-0 flex-1">
          <Suspense fallback={null}>
            <PainelRecorrencia />
          </Suspense>
        </div>
      </div>
    </SoParaQuemGere>
  );
}
