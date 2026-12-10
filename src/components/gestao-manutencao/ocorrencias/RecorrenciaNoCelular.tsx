"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Repeat } from "lucide-react";
import { ResumoEmBotoes } from "@/components/ResumoEmBotoes";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export type AgrupamentoDaRecorrencia = "equipamento" | "sala" | "unidade";

export type ItemDaRecorrencia = {
  id: number;
  nome: string;
  /** Sala e unidade do equipamento, ou a unidade da sala. */
  local?: string;
  quantidade: number;
  rota: string;
};

const AGRUPAMENTOS: {
  valor: AgrupamentoDaRecorrencia;
  rotulo: string;
  singular: string;
  plural: string;
  nenhum: string;
}[] = [
  {
    valor: "equipamento",
    rotulo: "Equipamento",
    singular: "equipamento",
    plural: "equipamentos",
    nenhum: "Nenhum equipamento",
  },
  { valor: "sala", rotulo: "Sala", singular: "sala", plural: "salas", nenhum: "Nenhuma sala" },
  {
    valor: "unidade",
    rotulo: "Unidade",
    singular: "unidade",
    plural: "unidades",
    nenhum: "Nenhuma unidade",
  },
];

function Linha({ item, maior }: { item: ItemDaRecorrencia; maior: number }) {
  return (
    <li>
      <Link
        href={item.rota}
        className="flex items-center gap-3 rounded-lg border border-border bg-card px-3.5 py-3 outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-secondary/5"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-[14px] font-semibold text-foreground">{item.nome}</span>
          {item.local && (
            <span className="truncate text-[12.5px] text-muted-foreground">{item.local}</span>
          )}
          {/* A barra compara com o primeiro da lista, o que mais repetiu. */}
          <span aria-hidden className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-muted">
            <span
              className="block h-full rounded-full bg-secondary/70"
              style={{ width: `${(item.quantidade / maior) * 100}%` }}
            />
          </span>
        </div>
        <span className="flex shrink-0 items-baseline gap-1">
          <span className="text-[17px] font-bold tabular-nums text-foreground">
            {item.quantidade}
          </span>
          <span className="text-[12px] text-muted-foreground">
            {item.quantidade === 1 ? "vez" : "vezes"}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

/**
 * Recorrência no celular (STC-1213): uma lista por vez, com fichas que trocam
 * o agrupamento. Abre em Equipamento, que é o que a pessoa procura. A lista
 * vem da API pela quantidade; o que apareceu uma vez só não é recorrência e
 * fica recolhido no fim. Trocar a ficha só troca a lista, sem nova busca.
 */
export function RecorrenciaNoCelular({
  itens,
  carregando,
  atualizando,
}: {
  itens: Record<AgrupamentoDaRecorrencia, ItemDaRecorrencia[]> | null;
  carregando: boolean;
  /** Buscando de novo, ou com um período inválido: a lista fica apagada. */
  atualizando: boolean;
}) {
  const [agrupamento, setAgrupamento] = useState<AgrupamentoDaRecorrencia>("equipamento");
  const [verUmaVez, setVerUmaVez] = useState(false);

  if (carregando || !itens) {
    return (
      <div className="flex flex-col gap-2 px-4 pb-6" aria-busy>
        <Skeleton className="h-9 w-full rounded-full" />
        {Array.from({ length: 4 }, (_, indice) => (
          <Skeleton key={indice} className="h-[68px] w-full rounded-lg" />
        ))}
      </div>
    );
  }

  const nomes = AGRUPAMENTOS.find((opcao) => opcao.valor === agrupamento)!;
  const lista = itens[agrupamento];
  const repetidos = lista.filter((item) => item.quantidade > 1);
  const umaVez = lista.filter((item) => item.quantidade <= 1);
  const maior = Math.max(1, ...lista.map((item) => item.quantidade));

  const contexto =
    lista.length === 0 ? null : repetidos.length === 0 ? (
      `${nomes.nenhum} teve mais de uma ocorrência`
    ) : (
      <>
        <strong className="font-semibold text-foreground">
          {repetidos.length} {repetidos.length === 1 ? nomes.singular : nomes.plural}
        </strong>{" "}
        {repetidos.length === 1 ? "teve" : "tiveram"} mais de uma ocorrência
      </>
    );

  return (
    <div
      aria-busy={atualizando || undefined}
      className={cn("flex flex-col gap-3 px-4 pb-6 transition-opacity", atualizando && "opacity-60")}
    >
      <ResumoEmBotoes
        rotulo="Agrupar por"
        opcoes={AGRUPAMENTOS.map((opcao) => ({
          valor: opcao.valor,
          rotulo: opcao.rotulo,
          quantidade: itens[opcao.valor].length,
          cor: "neutro",
        }))}
        selecionado={agrupamento}
        onSelecionar={(valor) => {
          setAgrupamento(valor);
          setVerUmaVez(false);
        }}
        contexto={contexto}
        // "Equipamento" é o rótulo longo: com colunas iguais, cortaria.
        colunas="minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr)"
      />

      {lista.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-border bg-card px-4 py-8 text-center text-muted-foreground">
          <Repeat aria-hidden className="size-6" />
          <span className="text-[13px]">Nenhuma ocorrência no período.</span>
        </div>
      ) : (
        <>
          {repetidos.length > 0 && (
            <ul aria-label={`${nomes.rotulo}s que repetiram`} className="flex flex-col gap-2">
              {repetidos.map((item) => (
                <Linha key={item.id} item={item} maior={maior} />
              ))}
            </ul>
          )}
          {umaVez.length > 0 && (
            <>
              <button
                type="button"
                aria-expanded={verUmaVez}
                onClick={() => setVerUmaVez((atual) => !atual)}
                className="flex items-center gap-1.5 rounded-lg px-1 py-1.5 text-left text-[13px] text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span>
                  Uma vez só: {umaVez.length} {umaVez.length === 1 ? nomes.singular : nomes.plural}
                </span>
                <span className="ml-auto flex items-center gap-0.5 font-semibold text-secondary">
                  {verUmaVez ? "Ocultar" : "Ver"}
                  <ChevronDown
                    aria-hidden
                    className={cn("size-4 transition-transform", verUmaVez && "rotate-180")}
                  />
                </span>
              </button>
              {verUmaVez && (
                <ul aria-label={`${nomes.rotulo}s com uma ocorrência`} className="flex flex-col gap-2">
                  {umaVez.map((item) => (
                    <Linha key={item.id} item={item} maior={maior} />
                  ))}
                </ul>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
