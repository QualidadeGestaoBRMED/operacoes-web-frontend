import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://backend:8000");
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

function pedido(corpo: unknown) {
  return new NextRequest("http://localhost:3000/api/prestador/entrar", {
    method: "POST",
    body: JSON.stringify(corpo),
  });
}

describe("login do prestador (STC-1045)", () => {
  it("guarda o token num cookie httpOnly e devolve só o nome", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        token: "tok123",
        expira_em: "2026-11-27T03:00:00Z",
        prestador: { id: 2, nome: "Clima Frio" },
      }),
    );
    const resposta = await POST(pedido({ codigo: "ABC", senha: "X", aceite_termo: false }));

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "http://backend:8000/api/modulos/gestao-manutencao/prestadores/acesso/",
    );
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ prestador: { id: 2, nome: "Clima Frio" } });
    const cookie = resposta.cookies.get("atlas_prestador");
    expect(cookie?.value).toBe("tok123");
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.expires).toEqual(new Date("2026-11-27T03:00:00Z"));
    expect(resposta.cookies.get("atlas_prestador_nome")?.httpOnly).toBeFalsy();
  });

  it("repassa a recusa do backend sem gravar cookie", async () => {
    fetchMock.mockResolvedValue(Response.json({ detail: "Código ou senha incorretos." }, { status: 401 }));
    const resposta = await POST(pedido({ codigo: "ABC", senha: "X" }));
    expect(resposta.status).toBe(401);
    expect(await resposta.json()).toEqual({ detail: "Código ou senha incorretos." });
    expect(resposta.cookies.get("atlas_prestador")).toBeUndefined();
  });

  it("backend fora do ar: 502 com a mensagem, sem cookie", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const resposta = await POST(pedido({ codigo: "ABC", senha: "X" }));
    expect(resposta.status).toBe(502);
    expect((await resposta.json()).detail).toMatch(/não respondeu/);
    expect(resposta.cookies.get("atlas_prestador")).toBeUndefined();
  });

  it("200 fora do formato esperado: 502, sem cookie pela metade", async () => {
    fetchMock.mockResolvedValue(Response.json({ token: "tok123" }));
    const resposta = await POST(pedido({ codigo: "ABC", senha: "X" }));
    expect(resposta.status).toBe(502);
    expect(resposta.cookies.get("atlas_prestador")).toBeUndefined();
  });

  it("corpo que não é JSON: 400 sem chamar o backend", async () => {
    const resposta = await POST(
      new NextRequest("http://localhost:3000/api/prestador/entrar", { method: "POST", body: "x" }),
    );
    expect(resposta.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
