import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Modulo } from "@/types";
import { useNavegacao } from "./useNavegacao";

const auth = vi.hoisted(() => ({
  atual: { isAdminOps: false, administraRedePadrao: false },
}));
const modulo = vi.hoisted(() => ({
  alcance: "completo" as string | undefined,
  configuracoes: undefined as string[] | undefined,
  temAcesso: undefined as boolean | undefined,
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
    modulos: [
      {
        codigo: "gestao-manutencao",
        status: "ativo",
        alcance: modulo.alcance,
        configuracoes: modulo.configuracoes,
        tem_acesso: modulo.temAcesso,
      },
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
  modulo.configuracoes = undefined;
  modulo.temAcesso = undefined;
});

describe("Parâmetros de Manutenção no menu (STC-1032)", () => {
  it("Admin da rede própria tem Unidades e Parâmetros", () => {
    auth.atual = { isAdminOps: true, administraRedePadrao: true };
    expect(subitensDaManutencao()).toEqual(["Inspeções", "Unidades", "Parâmetros"]);
  });

  it("Admin só de Operações Especiais não tem Parâmetros", () => {
    auth.atual = { isAdminOps: true, administraRedePadrao: false };
    expect(subitensDaManutencao()).toEqual(["Inspeções", "Unidades"]);
  });

  it("quem não é Admin não tem Parâmetros", () => {
    expect(subitensDaManutencao()).toEqual(["Inspeções", "Unidades"]);
  });

  it("STC-1173: com a permissão do catálogo, quem não é Admin tem o Catálogo", () => {
    modulo.configuracoes = ["catalogo"];
    expect(subitensDaManutencao()).toEqual(["Inspeções", "Unidades", "Catálogo"]);
  });

  it("STC-1173: sem acesso ao módulo, o catálogo leva a Manutenção ao menu só com ele", () => {
    modulo.configuracoes = ["catalogo"];
    modulo.temAcesso = false;
    const { modulos } = renderHook(() => useNavegacao()).result.current;
    const manutencao = modulos.find((m) => m.codigo === "gestao-manutencao");
    expect(manutencao?.subitens.map((s) => s.label)).toEqual(["Catálogo"]);
    expect(manutencao?.rota).toBe("/admin/permissoes/parametros-manutencao");
  });

  it("STC-1173: sem acesso e sem o catálogo, a Manutenção não aparece", () => {
    modulo.temAcesso = false;
    expect(subitensDaManutencao()).toBeUndefined();
  });

  it("STC-1173: sem acesso, uma configuração sem tela no menu não traz a Manutenção", () => {
    modulo.temAcesso = false;
    modulo.configuracoes = ["parametros"];
    expect(subitensDaManutencao()).toBeUndefined();
  });

  it("STC-1173: o Admin com o catálogo continua só com Parâmetros", () => {
    auth.atual = { isAdminOps: true, administraRedePadrao: true };
    modulo.configuracoes = ["catalogo", "parametros"];
    expect(subitensDaManutencao()).toEqual(["Inspeções", "Unidades", "Parâmetros"]);
  });
});

describe("Subitens por alcance (STC-1035)", () => {
  it("quem gere alguma unidade tem Inspeções e Unidades", () => {
    expect(subitensDaManutencao()).toEqual(["Inspeções", "Unidades"]);
  });

  it("o profissional, que não gere nenhuma, tem só Inspeções", () => {
    modulo.alcance = "proprios";
    expect(subitensDaManutencao()).toEqual(["Inspeções"]);
  });

  it("sem o alcance na resposta (backend anterior), o menu inteiro", () => {
    modulo.alcance = undefined;
    expect(subitensDaManutencao()).toEqual(["Inspeções", "Unidades"]);
  });
});
