import { Suspense } from "react";
import { AbasInspecoes } from "@/components/gestao-manutencao/AbasInspecoes";
import { PainelRondas } from "@/components/gestao-manutencao/rondas/PainelRondas";

export default function RondasPage() {
  // Suspense exigido pelo App Router: a lista lê ?unidade= com useSearchParams().
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AbasInspecoes />
      <div className="min-h-0 flex-1">
        <Suspense fallback={null}>
          <PainelRondas />
        </Suspense>
      </div>
    </div>
  );
}
