import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it } from "vitest";
import { autorizado } from "./auth";

function requisicao(path: string) {
  return new NextRequest(`https://atlas.exemplo.com.br${path}`);
}

describe("autorizado: telas do prestador (STC-1045)", () => {
  it("as telas do prestador abrem sem a sessão do Google, com o CSP", () => {
    for (const caminho of ["/prestador/entrar?sala=abc", "/prestador/sala/abc", "/prestador"]) {
      const resultado = autorizado({ auth: null, request: requisicao(caminho) });
      expect(resultado).toBeInstanceOf(NextResponse);
      expect((resultado as NextResponse).headers.get("Content-Security-Policy")).toContain("nonce-");
    }
  });

  it("o QR Code da sala sem login leva à pergunta, com a sala", () => {
    const resultado = autorizado({
      auth: null,
      request: requisicao("/modulos/gestao-manutencao/sala/H5Z_wW-1"),
    }) as NextResponse;
    expect(resultado.status).toBe(307);
    expect(resultado.headers.get("location")).toBe(
      "https://atlas.exemplo.com.br/prestador/entrar?sala=H5Z_wW-1",
    );
  });

  it("um QR Code com endereço malformado leva à entrada sem a sala", () => {
    const resultado = autorizado({
      auth: null,
      request: requisicao("/modulos/gestao-manutencao/sala/%E0"),
    }) as NextResponse;
    expect(resultado.headers.get("location")).toBe("https://atlas.exemplo.com.br/prestador/entrar");
  });

  it("outra tela do módulo sem login continua indo ao login", () => {
    expect(
      autorizado({ auth: null, request: requisicao("/modulos/gestao-manutencao/inspecoes/3") }),
    ).toBe(false);
  });

  it("um caminho parecido com o do prestador não escapa do login", () => {
    expect(autorizado({ auth: null, request: requisicao("/prestadores-falsos") })).toBe(false);
  });
});
