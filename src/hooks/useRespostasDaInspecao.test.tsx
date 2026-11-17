import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RespostaGravada } from "@/types/gestaoManutencao";
import { useRespostasDaInspecao } from "./useRespostasDaInspecao";

vi.mock("@/lib/gestaoManutencao", () => ({ responderItem: vi.fn() }));
import { responderItem } from "@/lib/gestaoManutencao";

function gravada(item: number): RespostaGravada {
  return {
    equipamento: 20,
    item_verificacao: item,
    resultado: "conforme",
    ocorrencia: null,
    respondida_em: "2026-11-17T11:00:00Z",
    itens_sem_resposta: 0,
  };
}

beforeEach(() => {
  window.localStorage.clear();
  vi.mocked(responderItem).mockReset();
});

describe("useRespostasDaInspecao", () => {
  it("duas respostas no mesmo instante são as duas enviadas", async () => {
    // Com outra atualização pendente, o React não aplica o estado na hora:
    // o envio precisa ler a resposta sem esperar a renderização.
    vi.mocked(responderItem).mockImplementation(async (_id, payload) => gravada(payload.item_verificacao));
    const onGravada = vi.fn();
    const { result } = renderHook(() => useRespostasDaInspecao(7, true, onGravada));
    await act(async () => {
      result.current.responder(20, 100, "conforme");
      result.current.responder(20, 101, "conforme");
    });
    expect(responderItem).toHaveBeenCalledTimes(2);
    expect(onGravada).toHaveBeenCalledTimes(2);
    expect(result.current.pendentes).toBe(0);
  });
});
