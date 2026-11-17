import { notFound } from "next/navigation";
import { PaginaRonda } from "@/components/gestao-manutencao/rondas/PaginaRonda";

/** Tela Ronda (STC-1038): as salas da ronda e a situação de cada uma. */
export default async function RondaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  return <PaginaRonda id={Number(id)} />;
}
