import { Suspense } from "react";
import { PainelUnidades } from "@/components/gestao-manutencao/unidades/PainelUnidades";

export default function UnidadesManutencaoPage() {
  // Suspense exigido pelo App Router: o painel lê ?unidade= com useSearchParams().
  return (
    <Suspense fallback={null}>
      <PainelUnidades />
    </Suspense>
  );
}
