"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ORDEM_CATEGORIA, ROTULO_CATEGORIA } from "@/lib/gestaoManutencao";
import type { TipoEquipamento } from "@/types/gestaoManutencao";

/**
 * Um botão só: abre os tipos de equipamento ativos, por categoria, e
 * escolher já inclui. "Ou estrutura": paredes, piso e teto entram no
 * catálogo como tipos de equipamento de Infraestrutura.
 */
export function MenuIncluirEquipamento({
  tipos,
  onEscolher,
  incluindo = false,
}: {
  tipos: TipoEquipamento[] | undefined;
  onEscolher: (tipo: TipoEquipamento) => void;
  incluindo?: boolean;
}) {
  const ativos = (tipos ?? []).filter((tipo) => tipo.ativo);
  const grupos = ORDEM_CATEGORIA.map((categoria) => ({
    categoria,
    tipos: ativos
      .filter((tipo) => tipo.categoria === categoria)
      .toSorted((a, b) => a.nome.localeCompare(b.nome)),
  })).filter((grupo) => grupo.tipos.length > 0);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={incluindo || !tipos || ativos.length === 0}
          title={tipos && ativos.length === 0 ? "Nenhum tipo ativo no catálogo" : undefined}
          className="w-fit"
        >
          <Plus aria-hidden className="size-3.5" />
          {incluindo ? "Incluindo..." : "Incluir equipamento ou estrutura"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        {grupos.map((grupo) => (
          <DropdownMenuGroup key={grupo.categoria}>
            <DropdownMenuLabel className="text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">
              {ROTULO_CATEGORIA[grupo.categoria]}
            </DropdownMenuLabel>
            {grupo.tipos.map((tipo) => (
              <DropdownMenuItem key={tipo.id} onSelect={() => onEscolher(tipo)}>
                {tipo.nome}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
