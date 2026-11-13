import { Suspense } from "react";
import { PainelRondas } from "@/components/gestao-manutencao/rondas/PainelRondas";

export default function RondasPage() {
  // Suspense exigido pelo App Router: a lista lê ?unidade= com useSearchParams().
  return (
    <Suspense fallback={null}>
      <PainelRondas />
    </Suspense>
  );
}
