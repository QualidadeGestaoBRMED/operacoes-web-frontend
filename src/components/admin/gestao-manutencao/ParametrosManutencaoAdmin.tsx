"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { AbaControlesRonda } from "./AbaControlesRonda";
import { TabelaTiposEquipamento } from "./TabelaTiposEquipamento";
import { TabelaTiposSala } from "./TabelaTiposSala";

const CLASSE_ABA = "flex-none rounded-none px-1 text-sm data-[state=active]:shadow-none";

type AbaParametros = "tipos-equipamento" | "tipos-sala" | "controles-ronda";

/**
 * Seção "Parâmetros de Manutenção" da Administração (só o Admin da rede
 * própria, onde o módulo vale). O catálogo: tipos de equipamento, com os
 * itens que a ronda verifica, e tipos de sala, com os equipamentos que uma
 * sala nova sugere; e os Controles da ronda (STC-1039). Abas sublinhadas, como os Parâmetros de Gestão RH; a
 * aba inativa só fica escondida, para não perder um filtro em andamento.
 * soCatalogo: quem tem só a permissão do catálogo (STC-1173) não vê os
 * Controles da ronda.
 */
export function ParametrosManutencaoAdmin({
  hidden,
  soCatalogo = false,
}: {
  hidden?: boolean;
  soCatalogo?: boolean;
}) {
  const [aba, setAba] = useState<AbaParametros>("tipos-equipamento");
  // No celular, nomes curtos que cabem em 360 px sem rolar (STC-1275).
  const ehCelular = useMediaQuery("(max-width: 639px)");

  return (
    <div hidden={hidden} className="flex min-h-0 flex-1 flex-col overflow-y-auto sm:overflow-visible">
      <Tabs
        value={aba}
        onValueChange={(valor) => setAba(valor as AbaParametros)}
        className="min-h-0 min-w-0 flex-1 gap-5"
      >
        <TabsList
          variant="line"
          // Com três abas, no celular a barra rola sozinha, sem levar a página junto.
          className="scrollbar-discreta h-11 w-full max-w-full shrink-0 justify-start gap-5 overflow-x-auto overflow-y-hidden rounded-none border-b border-border bg-transparent"
        >
          <TabsTrigger value="tipos-equipamento" className={CLASSE_ABA}>
            {ehCelular ? "Equipamentos" : "Equipamentos e estrutura"}
          </TabsTrigger>
          <TabsTrigger value="tipos-sala" className={CLASSE_ABA}>
            Tipos de sala
          </TabsTrigger>
          {!soCatalogo && (
            <TabsTrigger value="controles-ronda" className={CLASSE_ABA}>
              {ehCelular ? "Controles" : "Controles da ronda"}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent
          value="tipos-equipamento"
          forceMount
          hidden={aba !== "tipos-equipamento"}
          className="min-h-[26rem] min-w-0 flex-1"
        >
          <TabelaTiposEquipamento />
        </TabsContent>
        <TabsContent
          value="tipos-sala"
          forceMount
          hidden={aba !== "tipos-sala"}
          className="min-h-[26rem] min-w-0 flex-1"
        >
          <TabelaTiposSala />
        </TabsContent>
        {!soCatalogo && (
          <TabsContent
            value="controles-ronda"
            forceMount
            hidden={aba !== "controles-ronda"}
            className="min-h-[26rem] min-w-0 flex-1"
          >
            <AbaControlesRonda />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
