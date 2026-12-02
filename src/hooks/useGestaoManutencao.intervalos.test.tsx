import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Só a configuração passada ao SWR pela lista de plantas (STC-1177).
const configuracoes: Array<Record<string, unknown> | undefined> = [];
vi.mock("swr", async (original) => {
  const real = await original<typeof import("swr")>();
  return {
    ...real,
    default: (_chave: unknown, _busca: unknown, configuracao?: Record<string, unknown>) => {
      configuracoes.push(configuracao);
      return { data: undefined, error: undefined, isLoading: true, isValidating: false, mutate: vi.fn() };
    },
  };
});

import { usePlantas } from "./useGestaoManutencao";

describe("lista de plantas (STC-1177)", () => {
  beforeEach(() => {
    configuracoes.length = 0;
  });

  it("não busca de novo na volta à aba nem na volta da conexão", () => {
    renderHook(() => usePlantas(1));

    expect(configuracoes).toHaveLength(1);
    expect(configuracoes[0]).toMatchObject({
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    });
    // Abrir a tela de novo continua buscando: as URLs assinadas vencem.
    expect(configuracoes[0]?.revalidateIfStale).not.toBe(false);
    expect(configuracoes[0]?.revalidateOnMount).not.toBe(false);
  });
});
