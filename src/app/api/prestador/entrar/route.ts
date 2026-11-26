import { NextRequest, NextResponse } from "next/server";
import { cabecalhosDoCliente } from "@/lib/cabecalhosDoCliente";
import { COOKIE_NOME_DO_PRESTADOR, COOKIE_TOKEN_DO_PRESTADOR } from "@/lib/sessaoDoPrestador";

/**
 * Login do prestador terceirizado (STC-1045): repassa código, senha e o aceite
 * do termo ao backend e guarda o token num cookie httpOnly que vence junto
 * com a sessão (fim do dia). A resposta ao navegador traz só o nome.
 */
export async function POST(request: NextRequest) {
  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return NextResponse.json({ detail: "Pedido inválido." }, { status: 400 });
  }
  const resposta = await fetch(
    new URL("/api/modulos/gestao-manutencao/prestadores/acesso/", process.env.NEXT_PUBLIC_API_URL),
    {
      method: "POST",
      headers: { ...cabecalhosDoCliente(request.headers), "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    },
  );
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) {
    return NextResponse.json(dados, { status: resposta.status });
  }
  const expira = new Date(dados.expira_em);
  const saida = NextResponse.json({ prestador: dados.prestador });
  const comum = {
    path: "/",
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    expires: expira,
  };
  saida.cookies.set(COOKIE_TOKEN_DO_PRESTADOR, dados.token, { ...comum, httpOnly: true });
  saida.cookies.set(COOKIE_NOME_DO_PRESTADOR, encodeURIComponent(dados.prestador.nome), comum);
  saida.headers.set("Cache-Control", "no-store");
  return saida;
}
