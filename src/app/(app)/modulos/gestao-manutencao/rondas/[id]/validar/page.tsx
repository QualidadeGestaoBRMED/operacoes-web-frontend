import { notFound } from "next/navigation";
import { PaginaValidarRonda } from "@/components/gestao-manutencao/rondas/PaginaValidarRonda";

/** Validação da ronda pelo coordenador (STC-1227). */
export default async function ValidarRondaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  return <PaginaValidarRonda id={Number(id)} />;
}
