"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAlcanceNoModulo, veSoOsProprios } from "@/hooks/useModulosNavegacao";
import { ROTA_RONDAS } from "@/lib/gestaoManutencao";

/**
 * Telas de quem gere a manutenção de alguma unidade (Unidades e a aba
 * Recorrência). O profissional e a Arquitetura, que não gerem nenhuma, vão
 * para as próprias rondas.
 */
export function SoParaQuemGere({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const soOsProprios = veSoOsProprios(useAlcanceNoModulo("gestao-manutencao"));

  useEffect(() => {
    if (soOsProprios) router.replace(ROTA_RONDAS);
  }, [soOsProprios, router]);

  return soOsProprios ? null : children;
}
