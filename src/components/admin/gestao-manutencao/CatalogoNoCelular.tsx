"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, CircleHelp, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type ItemDoCatalogo = {
  id: number;
  nome: string;
  detalhe: ReactNode;
  ativo: boolean;
};

function Cartao({ item, onAbrir }: { item: ItemDoCatalogo; onAbrir: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onAbrir}
        aria-label={`Abrir ${item.nome}`}
        className="flex w-full items-center gap-3 rounded-lg border border-border bg-card px-3.5 py-3 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-secondary/5"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span
            className={cn(
              "truncate text-[14px] font-semibold",
              item.ativo ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {item.nome}
          </span>
          <span className="truncate text-[12.5px] text-muted-foreground">{item.detalhe}</span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </button>
    </li>
  );
}

/**
 * Lista de um catálogo dos Parâmetros de Manutenção no celular (STC-1275):
 * busca, "?" com a explicação e "+ Novo" numa linha, cartões por nome e os
 * inativos recolhidos no fim. Tocar abre o formulário de hoje. Sem Filtros
 * nem Ordenar: as listas são curtas e vêm por nome.
 */
export function CatalogoNoCelular({
  rotulo,
  busca,
  onBuscar,
  ajuda,
  onNovo,
  fichas,
  itens,
  onAbrir,
  semResultado,
}: {
  /** "Equipamentos", "Tipos de sala": nome da lista para o leitor de tela. */
  rotulo: string;
  busca: string;
  onBuscar: (valor: string) => void;
  ajuda: ReactNode;
  onNovo: () => void;
  /** Fichas que filtram a lista, embaixo da busca. */
  fichas?: ReactNode;
  /** Já filtrados e em ordem de nome. */
  itens: ItemDoCatalogo[];
  onAbrir: (id: number) => void;
  semResultado: string;
}) {
  const [verInativos, setVerInativos] = useState(false);
  const ativos = itens.filter((item) => item.ativo);
  const inativos = itens.filter((item) => !item.ativo);

  return (
    <div className="flex flex-col gap-3 pb-6">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={busca}
            onChange={(evento) => onBuscar(evento.target.value)}
            placeholder="Buscar pelo nome"
            aria-label={`Buscar em ${rotulo}`}
            className="h-9 pl-8 text-[13px]"
          />
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="size-9 shrink-0 p-0"
              aria-label={`O que são ${rotulo}`}
            >
              <CircleHelp aria-hidden className="size-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 text-[12.5px] leading-relaxed">
            {ajuda}
          </PopoverContent>
        </Popover>
        <Button type="button" className="h-9 shrink-0 gap-1 px-3 text-[13px]" onClick={onNovo}>
          <Plus aria-hidden className="size-4" />
          Novo
        </Button>
      </div>

      {fichas}

      {itens.length === 0 ? (
        <p className="py-4 text-center text-[13px] text-muted-foreground">{semResultado}</p>
      ) : (
        <>
          {ativos.length > 0 && (
            <ul aria-label={rotulo} className="flex flex-col gap-2">
              {ativos.map((item) => (
                <Cartao key={item.id} item={item} onAbrir={() => onAbrir(item.id)} />
              ))}
            </ul>
          )}
          {inativos.length > 0 && (
            <>
              <button
                type="button"
                aria-expanded={verInativos}
                onClick={() => setVerInativos((atual) => !atual)}
                className="flex items-center gap-1.5 rounded-lg px-1 py-1.5 text-left text-[13px] text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span>Inativos · {inativos.length}</span>
                <span className="ml-auto flex items-center gap-0.5 font-semibold text-secondary">
                  {verInativos ? "Ocultar" : "Ver"}
                  <ChevronDown
                    aria-hidden
                    className={cn("size-4 transition-transform", verInativos && "rotate-180")}
                  />
                </span>
              </button>
              {verInativos && (
                <ul aria-label={`${rotulo} inativos`} className="flex flex-col gap-2">
                  {inativos.map((item) => (
                    <Cartao key={item.id} item={item} onAbrir={() => onAbrir(item.id)} />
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
