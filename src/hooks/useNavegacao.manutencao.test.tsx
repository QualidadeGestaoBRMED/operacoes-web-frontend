import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Modulo } from "@/types";
import { useNavegacao } from "./useNavegacao";

const auth = vi.hoisted(() => ({
  atual: { isAdminOps: false, administraRedePadrao: false },
}));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: {},
    isAdminQG: false,
    isCoordenacaoUnidade: false,
    isSetorLeg: false,
    ...auth.atual,
  }),
}));
vi.mock("@/hooks/useModulos", () => ({
  useModulos: () => ({
    modulos: [{ codigo: "gestao-manutencao", status: "ativo" }] as Partial<Modulo>[],
    isLoading: false,
    error: undefined,
  }),
}));

function subitensDaManutencao() {
  const { modulos } = renderHook(() => useNavegacao()).result.current;
  return modulos.find((m) => m.codigo === "gestao-manutencao")?.subitens.map((s) => s.label);
}

beforeEach(() => {
  auth.atual = { isAdminOps: false, administraRedePadrao: false };
});

describe("Parâmetros de Manutenção no menu (STC-1032)", () => {
  it("Admin da rede própria tem Unidades e Parâmetros", () => {
    auth.atual = { isAdminOps: true, administraRedePadrao: true };
    expect(subitensDaManutencao()).toEqual(["Unidades", "Parâmetros"]);
  });

  it("Admin só de Operações Especiais não tem Parâmetros", () => {
    auth.atual = { isAdminOps: true, administraRedePadrao: false };
    expect(subitensDaManutencao()).toEqual(["Unidades"]);
  });

  it("quem não é Admin não tem Parâmetros", () => {
    expect(subitensDaManutencao()).toEqual(["Unidades"]);
  });
});
