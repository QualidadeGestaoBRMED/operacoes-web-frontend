"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Ordenacao } from "@/lib/ordenacao";

export type OrdemNoCelular<C extends string> = {
  valor: string;
  rotulo: string;
  /** Nula: a ordem padrão da lista. */
  ordenacao: Ordenacao<C> | null;
};

/**
 * No celular, sem cabeçalho de coluna, a ordenação vai num seletor ao lado do
 * botão "Filtros" (STC-1212). A primeira opção é a padrão.
 */
export function OrdenarNoCelular<C extends string>({
  opcoes,
  ordenacao,
  onOrdenar,
}: {
  opcoes: OrdemNoCelular<C>[];
  ordenacao: Ordenacao<C> | null;
  onOrdenar: (ordenacao: Ordenacao<C> | null) => void;
}) {
  const atual =
    opcoes.find(
      (opcao) =>
        opcao.ordenacao?.campo === ordenacao?.campo &&
        opcao.ordenacao?.direcao === ordenacao?.direcao,
    ) ?? opcoes[0];
  return (
    <Select
      value={atual.valor}
      onValueChange={(valor) =>
        onOrdenar(opcoes.find((opcao) => opcao.valor === valor)?.ordenacao ?? null)
      }
    >
      <SelectTrigger aria-label="Ordenar" className="h-9 w-full text-[13px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {opcoes.map((opcao) => (
          <SelectItem key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
