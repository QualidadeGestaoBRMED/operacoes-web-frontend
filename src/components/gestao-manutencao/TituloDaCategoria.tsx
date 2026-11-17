import { Armchair, Package, Stethoscope, Wrench, type LucideIcon } from "lucide-react";
import { ROTULO_CATEGORIA } from "@/lib/gestaoManutencao";
import type { CategoriaEquipamento } from "@/types/gestaoManutencao";

const ICONE_CATEGORIA: Record<CategoriaEquipamento, LucideIcon> = {
  infraestrutura: Wrench,
  equipamento_clinico: Stethoscope,
  mobiliario: Armchair,
  outros: Package,
};

/** Título do grupo de equipamentos da sala, com o ícone da categoria. */
export function TituloDaCategoria({
  categoria,
  quantidade,
}: {
  categoria: CategoriaEquipamento;
  quantidade: number;
}) {
  const Icone = ICONE_CATEGORIA[categoria];
  return (
    <h4 className="flex items-center gap-1.5 text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">
      <Icone aria-hidden className="size-3.5" />
      {ROTULO_CATEGORIA[categoria]}
      <span className="font-semibold text-muted-foreground/70">· {quantidade}</span>
    </h4>
  );
}
