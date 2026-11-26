import { NextResponse } from "next/server";
import { COOKIE_NOME_DO_PRESTADOR, COOKIE_TOKEN_DO_PRESTADOR } from "@/lib/sessaoDoPrestador";

/** Sai da sessão do prestador: apaga os dois cookies. */
export async function POST() {
  const saida = NextResponse.json({ ok: true });
  saida.cookies.delete(COOKIE_TOKEN_DO_PRESTADOR);
  saida.cookies.delete(COOKIE_NOME_DO_PRESTADOR);
  return saida;
}
