"use client";

import type { ReactNode } from "react";
import { COR_TEXTO, type CorCard } from "@/components/CardIndicador";
import { cn } from "@/lib/utils";

export type OpcaoDoResumo<T extends string> = {
  valor: T;
  rotulo: string;
  quantidade: number;
  cor: CorCard;
};

/**
 * Resumo de uma lista no celular (STC-1211): os indicadores viram botões de
 * contagem que também filtram a lista. Um botão ativo por vez; tocar num já
 * ativo não faz nada, porque a lista sempre mostra um dos recortes. Embaixo,
 * uma linha com o contexto do botão escolhido.
 */
export function ResumoEmBotoes<T extends string>({
  rotulo,
  opcoes,
  selecionado,
  onSelecionar,
  contexto,
  colunas,
}: {
  /** Nome do grupo para o leitor de tela. */
  rotulo: string;
  opcoes: OpcaoDoResumo<T>[];
  /** Nenhum, quando a lista está num recorte que não é de botão. */
  selecionado: T | null;
  onSelecionar: (valor: T) => void;
  contexto?: ReactNode;
  /** Larguras das colunas (`grid-template-columns`), quando um rótulo é mais
   * longo que os outros. Sem ela, colunas iguais. */
  colunas?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="group"
        aria-label={rotulo}
        className="grid gap-1.5"
        style={{ gridTemplateColumns: colunas ?? `repeat(${opcoes.length}, minmax(0, 1fr))` }}
      >
        {opcoes.map((opcao) => {
          const ativo = opcao.valor === selecionado;
          return (
            <button
              key={opcao.valor}
              type="button"
              aria-pressed={ativo}
              aria-label={`${opcao.quantidade} ${opcao.rotulo}`}
              onClick={() => onSelecionar(opcao.valor)}
              className={cn(
                "flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-full border border-input bg-card px-2 text-[12.5px] outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                ativo && "border-primary bg-primary text-primary-foreground",
              )}
            >
              <span className={cn("text-[13.5px] font-bold", !ativo && COR_TEXTO[opcao.cor])}>
                {opcao.quantidade}
              </span>
              <span className="truncate">{opcao.rotulo}</span>
            </button>
          );
        })}
      </div>
      {/* Muda com o botão escolhido: o leitor de tela lê a linha nova. */}
      {contexto && (
        <p aria-live="polite" className="text-[12px] text-muted-foreground">
          {contexto}
        </p>
      )}
    </div>
  );
}

/**
 * Faixa de atalho embaixo do resumo (STC-1211): um destaque, o texto e a
 * ação, numa linha só. O texto longo é cortado com reticências.
 */
export function AtalhoDoResumo({
  destaque,
  texto,
  acao,
  descricao,
  onClick,
}: {
  destaque: string;
  texto: string;
  acao: string;
  /** O texto inteiro para o leitor de tela, já que o visível pode ser cortado. */
  descricao: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={descricao}
      onClick={onClick}
      className="flex min-w-0 items-center gap-1.5 rounded-lg bg-amber-700/8 px-3 py-2 text-left text-[12.5px] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <span className="shrink-0 font-semibold text-amber-700">{destaque}</span>
      <span className="min-w-0 truncate">{texto}</span>
      <span className="ml-auto shrink-0 pl-1 font-semibold text-secondary">{acao} ›</span>
    </button>
  );
}
