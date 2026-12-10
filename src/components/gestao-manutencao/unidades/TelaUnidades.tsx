"use client";

import { useLayoutEffect, useState } from "react";
import { PainelPlantaDasUnidades } from "../planta/PainelPlantaDasUnidades";
import { PainelUnidades } from "./PainelUnidades";

const QUERY_CELULAR = "(max-width: 639px)";

/**
 * A entrada de Unidades (`/unidades`): no computador, a Planta; no celular
 * (STC-1274), a lista em cartões, sem a Planta nem o seletor "Lista |
 * Planta". Nada aparece antes de medir a tela: a Planta, montada por um
 * instante no celular, trocaria o endereço para uma unidade.
 */
export function TelaUnidades() {
  const [celular, setCelular] = useState<boolean | null>(null);

  useLayoutEffect(() => {
    const consulta = window.matchMedia(QUERY_CELULAR);
    setCelular(consulta.matches);
    const aoMudar = (evento: MediaQueryListEvent) => setCelular(evento.matches);
    consulta.addEventListener("change", aoMudar);
    return () => consulta.removeEventListener("change", aoMudar);
  }, []);

  if (celular === null) return null;
  return celular ? <PainelUnidades /> : <PainelPlantaDasUnidades />;
}
