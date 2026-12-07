import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RespostaGravada } from "@/types/gestaoManutencao";
import { AxiosError, AxiosHeaders } from "axios";
import {
  enviarRespostasGuardadas,
  RespostasNaoEnviadas,
  RespostasRecusadas,
  useRespostasDaInspecao,
} from "./useRespostasDaInspecao";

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
    observacao: "",
    fotos: [],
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

  it("inspeção em consulta: o que ficou guardado no aparelho é descartado", () => {
    window.localStorage.setItem(
      "atlas.manutencao.respostas.7",
      JSON.stringify({ "20-100": { equipamento: 20, item_verificacao: 100, resultado: "conforme" } }),
    );
    renderHook(() => useRespostasDaInspecao(7, false, vi.fn()));
    expect(window.localStorage.getItem("atlas.manutencao.respostas.7")).toBeNull();
    expect(responderItem).not.toHaveBeenCalled();
  });
});

describe("enviarRespostasGuardadas", () => {
  const GUARDADA = { "20-100": { equipamento: 20, item_verificacao: 100, resultado: "nao_conforme" } };

  it("envia o que está guardado e esvazia a fila", async () => {
    window.localStorage.setItem("atlas.manutencao.respostas.7", JSON.stringify(GUARDADA));
    vi.mocked(responderItem).mockResolvedValue(gravada(100));
    await enviarRespostasGuardadas(7);
    expect(responderItem).toHaveBeenCalledWith(7, GUARDADA["20-100"]);
    expect(window.localStorage.getItem("atlas.manutencao.respostas.7")).toBeNull();
  });

  it("sem conexão, interrompe e mantém a resposta guardada", async () => {
    window.localStorage.setItem("atlas.manutencao.respostas.7", JSON.stringify(GUARDADA));
    vi.mocked(responderItem).mockRejectedValue(new AxiosError("Network Error", "ERR_NETWORK"));
    await expect(enviarRespostasGuardadas(7)).rejects.toBeInstanceOf(RespostasNaoEnviadas);
    expect(window.localStorage.getItem("atlas.manutencao.respostas.7")).not.toBeNull();
  });

  it("recusa do servidor: tira da fila e interrompe com o motivo", async () => {
    window.localStorage.setItem("atlas.manutencao.respostas.7", JSON.stringify(GUARDADA));
    vi.mocked(responderItem).mockRejectedValue(
      new AxiosError("falha", "ERR_BAD_REQUEST", undefined, undefined, {
        status: 400,
        statusText: "",
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { detail: "O item foi desativado." },
      }),
    );
    const promessa = enviarRespostasGuardadas(7);
    await expect(promessa).rejects.toBeInstanceOf(RespostasRecusadas);
    await expect(promessa).rejects.toThrow(/O item foi desativado\./);
    expect(window.localStorage.getItem("atlas.manutencao.respostas.7")).toBeNull();
  });
});
