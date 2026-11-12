"use client";

import { ClipboardCheck } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { ItemVerificacao } from "@/types/gestaoManutencao";

/**
 * O que a ronda verifica num tipo de equipamento: os itens ativos, com o
 * critério de cada um, num popover. Usado na sala (Detalhe da Unidade) e na
 * tabela do catálogo (Parâmetros de Manutenção).
 */
export function ItensDeVerificacao({
  nome,
  itens,
  curto = false,
  alinhar = "end",
}: {
  nome: string;
  itens: ItemVerificacao[];
  /** "2 itens" em vez de "2 itens de verificação", onde a coluna já diz o que é. */
  curto?: boolean;
  alinhar?: "start" | "end";
}) {
  if (itens.length === 0) {
    return <span className="text-[12px] text-muted-foreground/80">Sem itens de verificação</span>;
  }
  const quantidade = curto
    ? `${itens.length} ${itens.length === 1 ? "item" : "itens"}`
    : `${itens.length} ${itens.length === 1 ? "item de verificação" : "itens de verificação"}`;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`O que é verificado em ${nome}`}
          className="flex items-center gap-1 rounded px-1 text-[12px] text-muted-foreground hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
        >
          <ClipboardCheck aria-hidden className="size-3.5" />
          {quantidade}
        </button>
      </PopoverTrigger>
      <PopoverContent align={alinhar} className="w-72 p-3">
        <p className="text-[12px] font-semibold">Verificado na ronda · {nome}</p>
        <ul className="mt-2 flex flex-col gap-1.5">
          {itens.map((item) => (
            <li key={item.id} className="text-[12.5px] leading-snug">
              {item.descricao}
              {item.criterio_conformidade && (
                <span className="block text-[11.5px] text-muted-foreground">
                  {item.criterio_conformidade}
                </span>
              )}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
