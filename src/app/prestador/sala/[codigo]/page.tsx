import { PaginaDaSala } from "@/components/gestao-manutencao/inspecao/PaginaDaSala";
import { ModoPrestador } from "@/components/gestao-manutencao/inspecao/ModoPrestador";

/** A sala pelo QR Code, na sessão do prestador (STC-1045). */
export default async function SalaDoPrestadorPage({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params;
  return (
    <ModoPrestador>
      <PaginaDaSala codigo={codigo} />
    </ModoPrestador>
  );
}
