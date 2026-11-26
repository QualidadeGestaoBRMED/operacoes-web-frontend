import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { EntradaDoPrestador } from "@/components/prestador/EntradaDoPrestador";
import {
  COOKIE_TOKEN_DO_PRESTADOR,
  ROTA_DO_PRESTADOR,
  rotaDaSalaDoPrestador,
} from "@/lib/sessaoDoPrestador";

/**
 * O QR Code aberto sem login cai aqui (STC-1045). Com a sessão do prestador
 * ainda valendo, segue direto para a sala: cada etiqueta da ronda não pede o
 * login de novo. Se ela não valer mais, a sala recebe 401 e volta para cá,
 * já sem o cookie.
 */
export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<{ sala?: string }>;
}) {
  const { sala } = await searchParams;
  const codigo = sala && /^[A-Za-z0-9_-]+$/.test(sala) ? sala : null;
  if ((await cookies()).has(COOKIE_TOKEN_DO_PRESTADOR)) {
    redirect(codigo ? rotaDaSalaDoPrestador(codigo) : ROTA_DO_PRESTADOR);
  }
  return <EntradaDoPrestador sala={codigo} />;
}
