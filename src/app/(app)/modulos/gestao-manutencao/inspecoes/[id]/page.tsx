import { notFound } from "next/navigation";
import { PaginaInspecao } from "@/components/gestao-manutencao/inspecao/PaginaInspecao";

/** Inspeção da Sala (STC-1038), em execução ou em consulta. */
export default async function InspecaoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  return <PaginaInspecao id={Number(id)} />;
}
