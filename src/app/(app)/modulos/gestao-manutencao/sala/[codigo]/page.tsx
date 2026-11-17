import { PaginaDaSala } from "@/components/gestao-manutencao/inspecao/PaginaDaSala";

/** Aberta pela câmera do celular ao ler a etiqueta da sala (STC-1038). */
export default async function SalaPeloQrPage({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  return <PaginaDaSala codigo={codigo} />;
}
