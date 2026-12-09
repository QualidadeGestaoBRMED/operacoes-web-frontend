"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAlcanceNoModulo, veSoOsProprios } from "@/hooks/useModulosNavegacao";
import {
  ROTA_CONCORDANCIA,
  ROTA_OCORRENCIAS,
  ROTA_RECORRENCIA,
} from "@/lib/ocorrenciasManutencao";

const ROTA_RONDAS = "/modulos/gestao-manutencao";

/**
 * Inspeções (item do menu): Rondas, Ocorrências, Recorrência e Concordância em abas, como os Tipos de
 * Gestão no Gestor de Demandas. Cada aba troca a tela inteira e tem a
 * própria rota, para os atalhos (card no Gestor de Demandas, tela Unidades)
 * continuarem abrindo direto. O profissional, que não gere nenhuma unidade,
 * só tem Rondas: sem abas.
 */
export function AbasInspecoes() {
  const pathname = usePathname();
  const router = useRouter();
  const soOsProprios = veSoOsProprios(useAlcanceNoModulo("gestao-manutencao"));
  const faixa = useRef<HTMLDivElement>(null);
  // No celular estreito, as quatro abas passam da largura e a faixa rola de
  // lado: a aba aberta fica sempre à vista.
  useEffect(() => {
    faixa.current
      ?.querySelector<HTMLElement>('[role="tab"][data-state="active"]')
      ?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [pathname]);
  if (soOsProprios) return null;

  // A Recorrência fica dentro do caminho das Ocorrências: confere antes.
  const atual = pathname.startsWith(ROTA_RECORRENCIA)
    ? ROTA_RECORRENCIA
    : pathname.startsWith(ROTA_CONCORDANCIA)
      ? ROTA_CONCORDANCIA
      : pathname.startsWith(ROTA_OCORRENCIAS)
        ? ROTA_OCORRENCIAS
        : ROTA_RONDAS;
  return (
    <div
      ref={faixa}
      className="scrollbar-discreta shrink-0 overflow-x-auto border-b border-border px-4 pt-4 sm:px-7"
    >
      <Tabs value={atual} onValueChange={(rota) => router.push(rota)}>
        <TabsList variant="line">
          <TabsTrigger value={ROTA_RONDAS}>Rondas</TabsTrigger>
          <TabsTrigger value={ROTA_OCORRENCIAS}>Ocorrências</TabsTrigger>
          <TabsTrigger value={ROTA_RECORRENCIA}>Recorrência</TabsTrigger>
          <TabsTrigger value={ROTA_CONCORDANCIA}>Concordância</TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}
