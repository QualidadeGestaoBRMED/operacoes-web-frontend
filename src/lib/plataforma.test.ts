import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "./api";
import { listarUnidades } from "./plataforma";

vi.mock("./api", () => ({ default: { get: vi.fn() } }));

beforeEach(() => {
  vi.mocked(api.get).mockReset();
  vi.mocked(api.get).mockResolvedValue({ data: [] });
});

describe("listarUnidades", () => {
  it("sem rede nem módulo, a lista inteira", async () => {
    await listarUnidades();

    expect(api.get).toHaveBeenCalledWith("/plataforma/unidades/", { params: undefined });
  });

  it("só a rede", async () => {
    await listarUnidades("opex");

    expect(api.get).toHaveBeenCalledWith("/plataforma/unidades/", { params: { rede: "opex" } });
  });

  it("a Legalização pede só as unidades do módulo (STC-1080)", async () => {
    await listarUnidades("opex", "legalizacao");

    expect(api.get).toHaveBeenCalledWith("/plataforma/unidades/", {
      params: { rede: "opex", modulo: "legalizacao" },
    });
  });
});
