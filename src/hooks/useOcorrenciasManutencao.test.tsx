import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CHAVE_EQUIPAMENTOS, CHAVE_PRIORIDADES, CHAVE_RONDA, CHAVE_RONDAS } from "./chavesManutencao";
import { useAcoesDaOcorrencia } from "./useOcorrenciasManutencao";

vi.mock("@/lib/ocorrenciasManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/ocorrenciasManutencao")>()),
  atualizarOcorrencia: vi.fn().mockResolvedValue({}),
}));

const mutate = vi.fn();

function envoltorio({ children }: { children: ReactNode }) {
  return <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>;
}

vi.mock("swr", async (original) => {
  const swr = await original<typeof import("swr")>();
  return { ...swr, useSWRConfig: () => ({ ...swr.useSWRConfig(), mutate }) };
});

beforeEach(() => {
  mutate.mockReset();
  mutate.mockResolvedValue(undefined);
});

describe("useAcoesDaOcorrencia (STC-1147)", () => {
  it("depois de uma ação, atualiza as contagens das rondas e dos equipamentos, não as prioridades", async () => {
    const { result } = renderHook(() => useAcoesDaOcorrencia(), { wrapper: envoltorio });

    await act(() => result.current.atualizar(9, { prioridade: 1 }));

    const filtros = mutate.mock.calls.map(([filtro]) => filtro as (chave: unknown) => boolean);
    const atualiza = (chave: unknown) => filtros.some((filtro) => filtro(chave));
    expect(atualiza([CHAVE_RONDAS, { data_de: "2026-11-20" }])).toBe(true);
    expect(atualiza([CHAVE_RONDA, 88])).toBe(true);
    expect(atualiza([CHAVE_EQUIPAMENTOS, 1])).toBe(true);
    expect(atualiza(CHAVE_PRIORIDADES)).toBe(false);
  });
});
