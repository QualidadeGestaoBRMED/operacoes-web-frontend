import { ROTULO_STATUS_OCORRENCIA } from "@/lib/ocorrenciasManutencao";
import { cn } from "@/lib/utils";
import type { StatusOcorrencia } from "@/types/gestaoManutencao";

// Mesmas cores do selo da situação da ronda.
const COR: Record<StatusOcorrencia, string> = {
  aberta: "bg-red-600/10 text-red-700",
  em_execucao: "bg-cyan-700/12 text-cyan-800",
  aguardando_orcamento: "bg-amber-600/15 text-amber-800",
  aguardando_material: "bg-amber-600/15 text-amber-800",
  aguardando_terceiro: "bg-amber-600/15 text-amber-800",
  aguardando_validacao: "bg-violet-600/12 text-violet-800",
  concluida: "bg-emerald-600/12 text-emerald-800",
  cancelada: "bg-slate-500/12 text-slate-700",
};

export function SeloStatusOcorrencia({
  status,
  className,
}: {
  status: StatusOcorrencia;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap",
        COR[status],
        className,
      )}
    >
      {ROTULO_STATUS_OCORRENCIA[status]}
    </span>
  );
}
