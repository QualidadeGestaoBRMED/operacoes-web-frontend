"use client";

import { ArrowDown } from "lucide-react";
import { BarraEmTrechos, TRECHO_VAZIO } from "../BarraEmTrechos";
import type { ResultadoDoItem } from "@/types/gestaoManutencao";

const COR_DO_TRECHO: Record<ResultadoDoItem, string> = {
  conforme: "bg-emerald-600",
  nao_conforme: "bg-red-600",
  nao_se_aplica: "bg-slate-500",
};

/** Quanto tempo o item encontrado fica destacado na tela. */
const DESTAQUE_MS = 1600;
/** O arredondamento fica só no destaque: no item parado, curvaria a linha entre os itens. */
const CLASSES_DO_DESTAQUE = ["ring-2", "ring-amber-400", "ring-offset-2", "bg-amber-50", "rounded-md"];

/**
 * Leva a tela até o primeiro item ainda sem resposta (na ordem da página) e
 * o destaca por um instante. Devolve se achou algum.
 */
export function irParaOProximoSemResposta(): boolean {
  const item = document.querySelector<HTMLElement>("[data-sem-resposta]");
  if (!item) return false;
  item.scrollIntoView?.({ behavior: "smooth", block: "center" });
  item.classList.add(...CLASSES_DO_DESTAQUE);
  window.setTimeout(() => item.classList.remove(...CLASSES_DO_DESTAQUE), DESTAQUE_MS);
  return true;
}

/**
 * Um trecho por item, na cor da resposta (vazio sem ela): o andamento da sala
 * se lê sem texto. Com item faltando, a barra inteira é um botão que leva até
 * o próximo.
 */
export function BarraDosItens({
  resultados,
  texto,
}: {
  resultados: (ResultadoDoItem | null)[];
  /** O que falta, em palavras; sem ele, a barra é só o andamento. */
  texto?: string;
}) {
  const trechos = (
    <BarraEmTrechos
      cores={resultados.map((resultado) => (resultado ? COR_DO_TRECHO[resultado] : TRECHO_VAZIO))}
    />
  );

  if (!texto) return trechos;

  return (
    <>
      <button
        type="button"
        data-barra-dos-itens=""
        onClick={() => irParaOProximoSemResposta()}
        className="flex w-full flex-col gap-1.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2"
      >
        {trechos}
        <span className="flex items-center justify-between gap-2 text-[13px]">
          <span className="text-muted-foreground">{texto}</span>
          <span className="inline-flex items-center gap-1 font-semibold text-primary">
            Ir para o próximo
            <ArrowDown aria-hidden className="size-4" />
          </span>
        </span>
      </button>
      {/* O que falta, anunciado pelo leitor de tela quando muda. Fica fora do
          botão: dentro dele, a região viva é ignorada ou lida duas vezes. */}
      <span role="status" className="sr-only">
        {texto}
      </span>
    </>
  );
}
