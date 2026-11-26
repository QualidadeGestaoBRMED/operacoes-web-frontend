import { NextRequest, NextResponse } from "next/server";
import { cabecalhosDoCliente } from "@/lib/cabecalhosDoCliente";
import { COOKIE_NOME_DO_PRESTADOR, COOKIE_TOKEN_DO_PRESTADOR } from "@/lib/sessaoDoPrestador";

type ParamsPromise = Promise<{ path: string[] }>;

// Só as rotas do módulo: o backend recusa a sessão do prestador em todo o
// resto, mas o proxy nem encaminha para fora dele.
const PREFIXO_PERMITIDO = ["modulos", "gestao-manutencao"];

/**
 * Proxy das telas do prestador (STC-1045), como /api/backend para o usuário:
 * põe o token do cookie httpOnly no cabeçalho `Authorization: Prestador`. Um
 * 401 do backend (sessão vencida, senha nova, prestador desativado) apaga os
 * cookies, e a tela leva de volta ao login.
 */
async function encaminhar(request: NextRequest, { params }: { params: ParamsPromise }) {
  const token = request.cookies.get(COOKIE_TOKEN_DO_PRESTADOR)?.value;
  if (!token) {
    return NextResponse.json({ detail: "Sessão do prestador expirada." }, { status: 401 });
  }

  const { path } = await params;
  if (path.some((segmento) => segmento.includes("..") || segmento.includes("/"))) {
    return NextResponse.json({ detail: "Caminho inválido." }, { status: 400 });
  }
  if (PREFIXO_PERMITIDO.some((parte, indice) => path[indice] !== parte)) {
    return NextResponse.json({ detail: "Rota fora da ronda." }, { status: 403 });
  }

  // Cada segmento volta codificado: um "?" ou "#" decodificado do endereço
  // não vira query nem fragmento no destino.
  const destino = new URL(
    `/api/${path.map(encodeURIComponent).join("/")}/`,
    process.env.NEXT_PUBLIC_API_URL,
  );
  destino.search = request.nextUrl.search;
  const temCorpo = !["GET", "HEAD"].includes(request.method);
  const contentType = request.headers.get("content-type");
  const resposta = await fetch(destino, {
    method: request.method,
    headers: {
      ...cabecalhosDoCliente(request.headers),
      Authorization: `Prestador ${token}`,
      ...(temCorpo && contentType ? { "Content-Type": contentType } : {}),
    },
    body: temCorpo ? await request.arrayBuffer() : undefined,
  });

  const corpoResposta = await resposta.arrayBuffer();
  const saida = new NextResponse(corpoResposta.byteLength ? corpoResposta : null, {
    status: resposta.status,
    headers: { "Content-Type": resposta.headers.get("Content-Type") ?? "application/json" },
  });
  if (resposta.status === 401) {
    saida.cookies.delete(COOKIE_TOKEN_DO_PRESTADOR);
    saida.cookies.delete(COOKIE_NOME_DO_PRESTADOR);
  }
  return saida;
}

export {
  encaminhar as GET,
  encaminhar as POST,
  encaminhar as PUT,
  encaminhar as PATCH,
  encaminhar as DELETE,
};
