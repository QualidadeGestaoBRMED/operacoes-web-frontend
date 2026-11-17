import { ROTULO_SITUACAO_SALA } from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";
import type { SituacaoSalaDaRonda } from "@/types/gestaoManutencao";

const COR: Record<SituacaoSalaDaRonda, string> = {
  pendente: "bg-slate-500/12 text-slate-700",
  em_inspecao: "bg-secondary/12 text-secondary",
  finalizada: "bg-emerald-600/12 text-emerald-800",
  interrompida: "bg-amber-600/15 text-amber-800",
  nao_inspecionada: "bg-red-600/10 text-red-700",
};

/** Situação da sala na ronda (Pendente, Em inspeção, Finalizada...). */
export function SeloSituacaoSalaDaRonda({
  situacao,
  className,
}: {
  situacao: SituacaoSalaDaRonda;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap",
        COR[situacao],
        className,
      )}
    >
      {ROTULO_SITUACAO_SALA[situacao]}
    </span>
  );
}
