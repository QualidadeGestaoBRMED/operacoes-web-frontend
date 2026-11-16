import { notFound } from "next/navigation";
import { SoParaQuemGere } from "@/components/gestao-manutencao/SoParaQuemGere";
import { PaginaUnidade } from "@/components/gestao-manutencao/unidade/PaginaUnidade";

export default async function UnidadeManutencaoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  return (
    <SoParaQuemGere>
      <PaginaUnidade unidadeId={Number(id)} />
    </SoParaQuemGere>
  );
}
