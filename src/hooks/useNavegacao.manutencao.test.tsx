import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Modulo } from "@/types";
import { useNavegacao } from "./useNavegacao";

const auth = vi.hoisted(() => ({
  atual: { isAdminOps: false, administraRedePadrao: false },
}));
const modulo = vi.hoisted(() => ({ alcance: "completo" as string | undefined }));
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
    modulos: [
      { codigo: "gestao-manutencao", status: "ativo", alcance: modulo.alcance },
    ] as Partial<Modulo>[],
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
  modulo.alcance = "completo";
});

describe("Parâmetros de Manutenção no menu (STC-1032)", () => {
  it("Admin da rede própria tem Unidades e Parâmetros", () => {
    auth.atual = { isAdminOps: true, administraRedePadrao: true };
    expect(subitensDaManutencao()).toEqual(["Rondas", "Ocorrências", "Unidades", "Parâmetros"]);
  });

  it("Admin só de Operações Especiais não tem Parâmetros", () => {
    auth.atual = { isAdminOps: true, administraRedePadrao: false };
    expect(subitensDaManutencao()).toEqual(["Rondas", "Ocorrências", "Unidades"]);
  });

  it("quem não é Admin não tem Parâmetros", () => {
    expect(subitensDaManutencao()).toEqual(["Rondas", "Ocorrências", "Unidades"]);
  });
});

describe("Subitens por alcance (STC-1035)", () => {
  it("quem gere alguma unidade tem Rondas, Ocorrências e Unidades", () => {
    expect(subitensDaManutencao()).toEqual(["Rondas", "Ocorrências", "Unidades"]);
  });

  it("o profissional, que não gere nenhuma, tem Rondas e Ocorrências", () => {
    modulo.alcance = "proprios";
    expect(subitensDaManutencao()).toEqual(["Rondas", "Ocorrências"]);
  });

  it("sem o alcance na resposta (backend anterior), o menu inteiro", () => {
    modulo.alcance = undefined;
    expect(subitensDaManutencao()).toEqual(["Rondas", "Ocorrências", "Unidades"]);
  });
});
