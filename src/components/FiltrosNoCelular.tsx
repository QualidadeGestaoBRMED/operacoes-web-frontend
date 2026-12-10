"use client";

import { useState, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

/**
 * Filtros de uma lista no celular (STC-1212): um botão "Filtros", com a
 * quantidade de filtros ativos, abre uma folha que sobe de baixo. Os campos
 * da folha são um rascunho da tela: só valem em "Aplicar", e fechar a folha
 * sem aplicar não muda a lista.
 *
 * A tela guarda o rascunho: `onAbrir` copia os filtros aplicados para ele,
 * `onLimpar` volta o rascunho ao padrão e `onAplicar` passa o rascunho para
 * a lista. Ao lado do botão vai o que fica a um toque, como o "Ordenar".
 */
export function FiltrosNoCelular({
  ativos,
  onAbrir,
  onLimpar,
  onAplicar,
  podeAplicar = true,
  aoLado,
  children,
}: {
  /** Filtros aplicados que mudam a lista; o rascunho não conta. */
  ativos: number;
  onAbrir: () => void;
  onLimpar: () => void;
  onAplicar: () => void;
  /** Falso com um campo inválido no rascunho, como um período ao contrário. */
  podeAplicar?: boolean;
  aoLado?: ReactNode;
  children: ReactNode;
}) {
  const [aberta, setAberta] = useState(false);

  return (
    <>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-9 shrink-0 gap-1.5 text-[13px]"
          aria-label={ativos > 0 ? `Filtros, ${ativos} ${ativos === 1 ? "ativo" : "ativos"}` : "Filtros"}
          onClick={() => {
            onAbrir();
            setAberta(true);
          }}
        >
          <SlidersHorizontal aria-hidden className="size-4" />
          Filtros
          {ativos > 0 && (
            <span
              aria-hidden
              className="flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 text-[11px] font-semibold text-white"
            >
              {ativos}
            </span>
          )}
        </Button>
        {aoLado && <div className="min-w-0 flex-1">{aoLado}</div>}
      </div>

      <Sheet open={aberta} onOpenChange={setAberta}>
        {/* Sem foco no primeiro campo: no celular, abriria o calendário ou o
            teclado antes de a pessoa escolher o que quer mudar. */}
        <SheetContent
          onOpenAutoFocus={(evento) => {
            evento.preventDefault();
            (evento.currentTarget as HTMLElement | null)?.focus();
          }}
        >
          <div className="px-4 pt-4 pb-2">
            <SheetTitle className="text-[17px] font-semibold">Filtros</SheetTitle>
            <SheetDescription className="sr-only">
              Escolha os filtros e toque em Aplicar.
            </SheetDescription>
          </div>
          <div className="flex min-h-0 flex-1 flex-wrap content-start gap-3 overflow-y-auto px-4 py-2">
            {children}
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-border px-4 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]">
            <Button type="button" variant="outline" onClick={onLimpar}>
              Limpar
            </Button>
            <Button
              type="button"
              disabled={!podeAplicar}
              onClick={() => {
                onAplicar();
                setAberta(false);
              }}
            >
              Aplicar
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
