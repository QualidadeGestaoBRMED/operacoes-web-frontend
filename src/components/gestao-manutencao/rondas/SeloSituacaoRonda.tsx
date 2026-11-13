import { ROTULO_SITUACAO_RONDA } from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";
import type { SituacaoRonda } from "@/types/gestaoManutencao";

const COR: Record<SituacaoRonda, string> = {
  prevista: "bg-slate-500/12 text-slate-700",
  em_andamento: "bg-cyan-700/12 text-cyan-800",
  realizada: "bg-emerald-600/12 text-emerald-800",
  realizada_parcialmente: "bg-amber-600/15 text-amber-800",
  nao_realizada: "bg-red-600/10 text-red-700",
};

export function SeloSituacaoRonda({
  situacao,
  className,
}: {
  situacao: SituacaoRonda;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap",
        COR[situacao],
        className,
      )}
    >
      {ROTULO_SITUACAO_RONDA[situacao]}
    </span>
  );
}
