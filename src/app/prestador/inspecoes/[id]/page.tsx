import { notFound } from "next/navigation";
import { ModoPrestador } from "@/components/gestao-manutencao/inspecao/ModoPrestador";
import { PaginaInspecao } from "@/components/gestao-manutencao/inspecao/PaginaInspecao";

/** A inspeção da sala, na sessão do prestador (STC-1045). */
export default async function InspecaoDoPrestadorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  return (
    <ModoPrestador>
      <PaginaInspecao id={Number(id)} />
    </ModoPrestador>
  );
}
