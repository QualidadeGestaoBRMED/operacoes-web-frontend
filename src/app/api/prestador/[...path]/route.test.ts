import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://backend:8000");
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(Response.json({ ok: true }));
  global.fetch = fetchMock as unknown as typeof fetch;
});

function contexto(...path: string[]) {
  return { params: Promise.resolve({ path }) };
}

function pedido(caminho: string, opcoes: { cookie?: string; method?: string } = {}) {
  return new NextRequest(`http://localhost:3000/api/prestador/${caminho}`, {
    method: opcoes.method ?? "GET",
    headers: opcoes.cookie ? { cookie: opcoes.cookie } : undefined,
  });
}

describe("proxy /api/prestador (STC-1045)", () => {
  it("sem o cookie da sessão, 401 sem chamar o backend", async () => {
    const resposta = await GET(
      pedido("modulos/gestao-manutencao/salas/qr/x"),
      contexto("modulos", "gestao-manutencao", "salas", "qr", "x"),
    );
    expect(resposta.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("encaminha ao módulo com o token no cabeçalho Prestador", async () => {
    const resposta = await GET(
      pedido("modulos/gestao-manutencao/salas/qr/x", { cookie: "atlas_prestador=tok123" }),
      contexto("modulos", "gestao-manutencao", "salas", "qr", "x"),
    );
    expect(resposta.status).toBe(200);
    const [destino, opcoes] = fetchMock.mock.calls[0];
    expect(String(destino)).toBe("http://backend:8000/api/modulos/gestao-manutencao/salas/qr/x/");
    expect(opcoes.headers.Authorization).toBe("Prestador tok123");
  });

  it("um ? decodificado no segmento não vira query no destino", async () => {
    await GET(
      pedido("modulos/gestao-manutencao/salas/qr/x%3Fy", { cookie: "atlas_prestador=tok123" }),
      contexto("modulos", "gestao-manutencao", "salas", "qr", "x?y"),
    );
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "http://backend:8000/api/modulos/gestao-manutencao/salas/qr/x%3Fy/",
    );
  });

  it("não encaminha para fora do módulo", async () => {
    const resposta = await GET(
      pedido("modulos/gestao-demandas/demandas", { cookie: "atlas_prestador=tok123" }),
      contexto("modulos", "gestao-demandas", "demandas"),
    );
    expect(resposta.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("recusa caminho com ..", async () => {
    const resposta = await GET(
      pedido("x", { cookie: "atlas_prestador=tok123" }),
      contexto("modulos", "gestao-manutencao", "..", "auth"),
    );
    expect(resposta.status).toBe(400);
  });

  it("401 do backend apaga os cookies da sessão", async () => {
    fetchMock.mockResolvedValue(Response.json({ detail: "x" }, { status: 401 }));
    const resposta = await POST(
      pedido("modulos/gestao-manutencao/inspecoes-sala", {
        cookie: "atlas_prestador=tok123",
        method: "POST",
      }),
      contexto("modulos", "gestao-manutencao", "inspecoes-sala"),
    );
    expect(resposta.status).toBe(401);
    expect(resposta.cookies.get("atlas_prestador")?.value).toBe("");
    expect(resposta.cookies.get("atlas_prestador_nome")?.value).toBe("");
  });
});
