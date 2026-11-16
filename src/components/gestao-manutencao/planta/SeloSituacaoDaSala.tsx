import { ROTULO_SITUACAO_DA_SALA } from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";
import type { SituacaoDaSala } from "@/types/gestaoManutencao";

/** Cores da sala na planta: as mesmas famílias dos selos de situação. */
export const COR_DA_SITUACAO: Record<SituacaoDaSala, { area: string; selo: string }> = {
  ocorrencia_aberta: {
    area: "border-red-600 bg-red-500/30",
    selo: "bg-red-600/10 text-red-700",
  },
  nao_conforme: {
    area: "border-amber-600 bg-amber-400/35",
    selo: "bg-amber-600/15 text-amber-800",
  },
  conforme: {
    area: "border-emerald-600 bg-emerald-500/25",
    selo: "bg-emerald-600/12 text-emerald-800",
  },
  sem_inspecao: {
    area: "border-slate-500 bg-slate-400/25",
    selo: "bg-slate-500/12 text-slate-700",
  },
};

export function SeloSituacaoDaSala({
  situacao,
  className,
}: {
  situacao: SituacaoDaSala;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap",
        COR_DA_SITUACAO[situacao].selo,
        className,
      )}
    >
      {ROTULO_SITUACAO_DA_SALA[situacao]}
    </span>
  );
}
