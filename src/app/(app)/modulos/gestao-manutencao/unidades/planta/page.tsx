import { redirect } from "next/navigation";
import { ROTA_PLANTA_DAS_UNIDADES } from "@/lib/gestaoManutencao";

/** Endereço antigo da Planta (STC-1098): a Planta agora é `/unidades`. */
export default async function PlantaDasUnidadesAntigaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const unidade = (await searchParams).unidade;
  const id = typeof unidade === "string" && /^\d+$/.test(unidade) ? unidade : null;
  redirect(id ? `${ROTA_PLANTA_DAS_UNIDADES}?unidade=${id}` : ROTA_PLANTA_DAS_UNIDADES);
}
