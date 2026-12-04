"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SituacaoSalaDaRonda } from "@/types/gestaoManutencao";
import { SeloSituacaoSalaDaRonda } from "../inspecao/SeloSituacaoSalaDaRonda";
import { BarraEmTrechos, TRECHO_VAZIO } from "../BarraEmTrechos";

/** "12 de 66 salas feitas · faltam 54". */
export function textoDoProgresso(feitas: number, total: number): string {
  const conta = `${feitas} de ${total} ${total === 1 ? "sala feita" : "salas feitas"}`;
  const faltam = total - feitas;
  if (faltam <= 0) return conta;
  return `${conta} · ${faltam === 1 ? "falta 1" : `faltam ${faltam}`}`;
}

/** Progresso da ronda no celular: o texto e uma barra com um trecho por sala. */
export function ProgressoDaRonda({ feitas, total }: { feitas: number; total: number }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[14px] font-semibold text-foreground">{textoDoProgresso(feitas, total)}</p>
      <BarraEmTrechos
        cores={Array.from({ length: total }, (_, indice) =>
          indice < feitas ? "bg-emerald-600" : TRECHO_VAZIO,
        )}
      />
    </div>
  );
}

/**
 * O roteiro da ronda numa caixa que rola, com ~10 salas à vista. Abre
 * rolada para a linha marcada com `data-alvo` (a próxima sala) ficar em
 * segundo, sem mexer na rolagem da página. Sem `overscroll-behavior`: no fim da caixa, a rolagem
 * passa para a página e não prende o dedo.
 */
export function CaixaDoRoteiro({ total, children }: { total: number; children: ReactNode }) {
  const caixa = useRef<HTMLOListElement>(null);
  const [noFim, setNoFim] = useState(true);

  function conferirFim() {
    const el = caixa.current;
    if (!el) return;
    setNoFim(el.scrollTop + el.clientHeight >= el.scrollHeight - 2);
  }

  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    // A sala anterior no topo e a próxima logo abaixo: em tela baixa, a
    // próxima aparece sem rolar a caixa, com a última feita como referência.
    const alvo = el.querySelector<HTMLElement>("[data-alvo]");
    const topo = (alvo?.previousElementSibling as HTMLElement | null) ?? alvo;
    if (topo) el.scrollTop = topo.offsetTop;
    // Só ao montar: depois, a rolagem é de quem está usando.
  }, []);

  // A cada atualização da ronda a lista pode mudar de altura (uma marca
  // nova embaixo do nome): a sombra do pé acompanha.
  useLayoutEffect(conferirFim);

  return (
    <section aria-label="Roteiro" className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <h2 className="border-b border-border px-3 py-2 text-[12px] font-bold tracking-wide text-muted-foreground uppercase">
        Roteiro · {total} {total === 1 ? "sala" : "salas"}
      </h2>
      <div className="relative">
        <ol
          ref={caixa}
          onScroll={conferirFim}
          className="scrollbar-discreta relative max-h-[45svh] divide-y divide-border overflow-y-auto"
        >
          {children}
        </ol>
        {/* Avisa que tem mais sala abaixo. */}
        {!noFim && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-card to-transparent"
          />
        )}
      </div>
    </section>
  );
}

/**
 * Uma sala no roteiro, como lista de conferência: a que falta só com o
 * número e o nome; a feita com ✓ e o nome riscado (quem marca é o sistema,
 * ao finalizar a inspeção); a em inspeção com a bolinha azul. Selo só para
 * o que informa: em inspeção e, na ronda encerrada, interrompida e não
 * inspecionada.
 */
export function SalaDoRoteiro({
  posicao,
  nome,
  situacao,
  proxima = false,
  detalhe,
}: {
  posicao: number;
  nome: string;
  situacao: SituacaoSalaDaRonda;
  proxima?: boolean;
  detalhe?: ReactNode;
}) {
  const feita = situacao === "finalizada";
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5">
      <span className="flex size-5 shrink-0 items-center justify-center">
        {feita ? (
          <>
            <Check aria-hidden className="size-4 text-emerald-700" strokeWidth={3} />
            {/* O ✓ e o nome riscado não são anunciados: o leitor de tela lê isto. */}
            <span className="sr-only">Feita</span>
          </>
        ) : situacao === "em_inspecao" ? (
          <span aria-hidden className="size-2.5 rounded-full bg-secondary" />
        ) : null}
      </span>
      <span className="w-6 shrink-0 text-center text-[12px] font-semibold text-muted-foreground tabular-nums">
        {posicao}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "truncate text-[14px]",
              feita ? "text-muted-foreground line-through" : "font-medium text-foreground",
            )}
          >
            {nome}
          </span>
          {proxima && (
            <span className="shrink-0 rounded-full bg-secondary px-2 py-px text-[11px] font-semibold text-secondary-foreground">
              Próxima sala
            </span>
          )}
        </span>
        {detalhe}
      </span>
      {situacao !== "pendente" && situacao !== "finalizada" && (
        <SeloSituacaoSalaDaRonda situacao={situacao} />
      )}
    </span>
  );
}

/** A linha da próxima sala fica destacada na caixa. */
export const CLASSE_DA_PROXIMA = "bg-secondary/8";
