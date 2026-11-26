import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { InspecaoSala, LeituraDoQr, RespostaGravada, RondaDetalhe } from "@/types/gestaoManutencao";
import { ModoPrestador } from "./ModoPrestador";
import { PaginaDaSala } from "./PaginaDaSala";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, push: vi.fn() }) }));
// O formulário de nova ocorrência tem os próprios testes: aqui só a origem.
vi.mock("../ocorrencias/ModalNovaOcorrencia", () => ({
  ModalNovaOcorrencia: ({ origem }: { origem: unknown }) =>
    origem === null ? null : <div data-testid="nova-ocorrencia">{JSON.stringify(origem)}</div>,
}));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  lerQrDaSala: vi.fn(),
  iniciarInspecao: vi.fn(),
  finalizarInspecao: vi.fn(),
  criarRondaNaoProgramada: vi.fn(),
  responderItem: vi.fn(),
  listarSalas: vi.fn(),
  buscarRonda: vi.fn(),
}));

import {
  buscarRonda,
  criarRondaNaoProgramada,
  finalizarInspecao,
  iniciarInspecao,
  lerQrDaSala,
  listarSalas,
  responderItem,
} from "@/lib/gestaoManutencao";

const SALA = { id: 5, nome: "Consultório 1", unidade: 1, unidade_nome: "Niterói", tipo_sala_nome: "Consultório" };
const RONDA = {
  id: 3,
  origem: "programada" as const,
  situacao: "em_andamento" as const,
  data_prevista: "2026-11-17",
  responsavel: { tipo: "usuario" as const, id: 9, nome: "Paulo" },
};

function leitura(dados: Partial<LeituraDoQr>): LeituraDoQr {
  return { acao: "iniciar", sala: SALA, ronda: RONDA, inspecao: null, ultima_inspecao: null, ...dados };
}

function renderizar() {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <PaginaDaSala codigo="abc-123_X" />
    </SWRConfig>,
  );
}

beforeEach(() => {
  replace.mockReset();
  window.localStorage.clear();
  vi.mocked(responderItem).mockReset();
  vi.mocked(finalizarInspecao).mockReset();
  vi.mocked(listarSalas).mockResolvedValue([{ id: 5, nome: "Consultório 1", ativa: true }] as never);
  vi.mocked(buscarRonda).mockResolvedValue({
    id: 3,
    salas: [
      { sala: 5, nome: "Consultório 1", situacao: "finalizada", origem: null },
      { sala: 6, nome: "Recepção", situacao: "pendente", origem: null },
    ],
  } as unknown as RondaDetalhe);
});

describe("PaginaDaSala", () => {
  it("iniciar: o toque inicia a inspeção com o código lido e abre a Inspeção da Sala", async () => {
    vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "iniciar" }));
    vi.mocked(iniciarInspecao).mockResolvedValue({ id: 70 } as InspecaoSala);
    renderizar();
    expect(await screen.findByRole("heading", { name: "Consultório 1" })).toBeInTheDocument();
    expect(lerQrDaSala).toHaveBeenCalledWith("abc-123_X");
    await userEvent.setup().click(screen.getByRole("button", { name: "Iniciar inspeção da sala" }));
    expect(iniciarInspecao).toHaveBeenCalledWith({ ronda: 3, codigo: "abc-123_X" });
    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/inspecoes/70");
  });

  it("continuar: a leitura leva de volta à inspeção em andamento", async () => {
    vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "continuar", inspecao: 70 }));
    renderizar();
    await vi.waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/inspecoes/70"),
    );
  });

  it("finalizar: a leitura com tudo respondido finaliza com o código", async () => {
    vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "finalizar", inspecao: 70 }));
    vi.mocked(finalizarInspecao).mockResolvedValue({ id: 70 } as InspecaoSala);
    renderizar();
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Finalizar inspeção da sala" }));
    expect(finalizarInspecao).toHaveBeenCalledWith(70, "abc-123_X");
    expect(await screen.findByText("Sala finalizada.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver a ronda" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/rondas/3",
    );
  });

  it("finalizada sem conseguir buscar a ronda: o caminho de sempre, pelo QR Code (code review)", async () => {
    vi.mocked(buscarRonda).mockRejectedValue(new Error("rede"));
    vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "finalizar", inspecao: 70 }));
    vi.mocked(finalizarInspecao).mockResolvedValue({ id: 70 } as InspecaoSala);
    renderizar();
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Finalizar inspeção da sala" }));
    expect(
      await screen.findByText("Leia o QR Code da próxima sala para continuar a ronda."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver a ronda" })).toBeInTheDocument();
  });

  it("finalizar: a resposta trocada sem conexão vai antes do fim", async () => {
    const guardada = { equipamento: 20, item_verificacao: 100, resultado: "nao_conforme" };
    window.localStorage.setItem("atlas.manutencao.respostas.70", JSON.stringify({ "20-100": guardada }));
    vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "finalizar", inspecao: 70 }));
    vi.mocked(responderItem).mockResolvedValue({} as RespostaGravada);
    vi.mocked(finalizarInspecao).mockResolvedValue({ id: 70 } as InspecaoSala);
    renderizar();
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Finalizar inspeção da sala" }));
    expect(responderItem).toHaveBeenCalledWith(70, guardada);
    expect(vi.mocked(responderItem).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(finalizarInspecao).mock.invocationCallOrder[0],
    );
    expect(await screen.findByText("Sala finalizada.")).toBeInTheDocument();
  });

  it("finalizar sem conseguir enviar a resposta guardada: não finaliza e diz por quê", async () => {
    window.localStorage.setItem(
      "atlas.manutencao.respostas.70",
      JSON.stringify({ "20-100": { equipamento: 20, item_verificacao: 100, resultado: "conforme" } }),
    );
    vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "finalizar", inspecao: 70 }));
    vi.mocked(responderItem).mockRejectedValue(new AxiosError("Network Error", "ERR_NETWORK"));
    renderizar();
    const botao = await screen.findByRole("button", { name: "Finalizar inspeção da sala" });
    await userEvent.setup().click(botao);
    expect(await screen.findByRole("alert")).toHaveTextContent(/ainda não chegaram ao servidor/);
    expect(finalizarInspecao).not.toHaveBeenCalled();
    expect(botao).toBeEnabled();
  });

  it("finalizar com resposta guardada recusada pelo servidor: não finaliza e diz o motivo", async () => {
    window.localStorage.setItem(
      "atlas.manutencao.respostas.70",
      JSON.stringify({ "20-100": { equipamento: 20, item_verificacao: 100, resultado: "conforme" } }),
    );
    vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "finalizar", inspecao: 70 }));
    vi.mocked(responderItem).mockRejectedValue(
      new AxiosError("falha", "ERR_BAD_REQUEST", undefined, undefined, {
        status: 400,
        statusText: "",
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { detail: "O item foi desativado." },
      }),
    );
    renderizar();
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Finalizar inspeção da sala" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Uma resposta guardada neste aparelho não foi aceita: O item foi desativado. Reveja as respostas antes de finalizar.",
    );
    expect(finalizarInspecao).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Rever as respostas" })).toBeInTheDocument();
  });

  it("sem ronda de hoje: começa a ronda não programada e já inicia a sala", async () => {
    vi.mocked(lerQrDaSala).mockResolvedValue(
      leitura({ acao: "iniciar_ronda_nao_programada", ronda: null }),
    );
    vi.mocked(criarRondaNaoProgramada).mockResolvedValue({ id: 8 } as RondaDetalhe);
    vi.mocked(iniciarInspecao).mockResolvedValue({ id: 71 } as InspecaoSala);
    renderizar();
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Fazer a inspeção da sala" }));
    expect(criarRondaNaoProgramada).toHaveBeenCalledWith(1);
    expect(iniciarInspecao).toHaveBeenCalledWith({ ronda: 8, codigo: "abc-123_X" });
    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/inspecoes/71");
  });

  it("falha ao iniciar mostra o motivo, sem sair da página", async () => {
    vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "iniciar" }));
    vi.mocked(iniciarInspecao).mockRejectedValue(
      new AxiosError("falha", "ERR_BAD_REQUEST", undefined, undefined, {
        status: 400,
        statusText: "",
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { detail: "A ronda já foi encerrada." },
      }),
    );
    renderizar();
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Iniciar inspeção da sala" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("A ronda já foi encerrada.");
    expect(replace).not.toHaveBeenCalled();
  });

  it("consultar: diz o motivo e oferece a última inspeção e a ronda", async () => {
    vi.mocked(lerQrDaSala).mockResolvedValue(
      leitura({ acao: "consultar", inspecao: 70, ultima_inspecao: 40 }),
    );
    renderizar();
    expect(await screen.findByText("Esta sala já foi feita na ronda de hoje.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver a última inspeção" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/inspecoes/40",
    );
    expect(screen.getByRole("link", { name: "Ver a ronda de hoje" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/rondas/3",
    );
    expect(screen.queryByRole("button", { name: /Iniciar/ })).not.toBeInTheDocument();
  });

  it("consultar sem ronda de hoje e sem inspeção: diz por quê, com o caminho para Rondas", async () => {
    vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "consultar", ronda: null }));
    renderizar();
    expect(await screen.findByText("Você não tem ronda de hoje nesta unidade.")).toBeInTheDocument();
    expect(screen.getByText("Ela ainda não tem inspeção finalizada.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir para Rondas" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao",
    );
  });

  it("consultar com ronda mas sem inspeção da sala: sala desativada", async () => {
    vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "consultar", inspecao: null }));
    renderizar();
    expect(
      await screen.findByText("Esta sala está desativada e não entra na ronda."),
    ).toBeInTheDocument();
  });

  it("sem permissão: nada da sala aparece", async () => {
    vi.mocked(lerQrDaSala).mockResolvedValue({
      acao: "sem_permissao",
      sala: null,
      ronda: null,
      inspecao: null,
      ultima_inspecao: null,
    });
    renderizar();
    expect(
      await screen.findByRole("heading", { name: "Sala de uma unidade que você não acessa" }),
    ).toBeInTheDocument();
  });

  it("código que não existe: QR Code não reconhecido", async () => {
    vi.mocked(lerQrDaSala).mockRejectedValue(
      new AxiosError("falha", "ERR_BAD_REQUEST", undefined, undefined, {
        status: 404,
        statusText: "",
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { detail: "Não encontrado." },
      }),
    );
    renderizar();
    expect(await screen.findByRole("heading", { name: "QR Code não reconhecido" })).toBeInTheDocument();
  });

  describe("Registrar um problema (STC-1152)", () => {
    const ORIGEM_DA_SALA = JSON.stringify({
      tipo: "avulsa",
      unidades: [{ id: 1, nome: "Niterói" }],
      sala: 5,
      salaNome: "Consultório 1",
    });

    it("sem ronda hoje: registrar o problema vem primeiro e abre o formulário com a sala, sem ronda", async () => {
      vi.mocked(lerQrDaSala).mockResolvedValue(
        leitura({ acao: "iniciar_ronda_nao_programada", ronda: null }),
      );
      vi.mocked(criarRondaNaoProgramada).mockReset();
      renderizar();

      expect(await screen.findByText("O que você vai fazer nesta sala?")).toBeInTheDocument();
      const botoes = screen.getAllByRole("button").map((botao) => botao.textContent);
      expect(botoes.indexOf("Registrar um problema")).toBeLessThan(
        botoes.indexOf("Fazer a inspeção da sala"),
      );
      await userEvent.setup().click(screen.getByRole("button", { name: "Registrar um problema" }));

      expect(screen.getByTestId("nova-ocorrencia")).toHaveTextContent(ORIGEM_DA_SALA);
      expect(criarRondaNaoProgramada).not.toHaveBeenCalled();
    });

    it("dia de ronda: a inspeção vem primeiro, e registrar o problema não inicia a sala", async () => {
      vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "iniciar" }));
      vi.mocked(iniciarInspecao).mockReset();
      renderizar();

      await userEvent
        .setup()
        .click(await screen.findByRole("button", { name: "Registrar um problema" }));

      expect(screen.getByRole("button", { name: "Iniciar inspeção da sala" })).toBeInTheDocument();
      expect(screen.getByTestId("nova-ocorrencia")).toHaveTextContent(ORIGEM_DA_SALA);
      expect(iniciarInspecao).not.toHaveBeenCalled();
    });

    it("sala já feita na ronda de hoje: ainda dá para registrar um problema", async () => {
      vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "consultar", inspecao: 40 }));
      renderizar();

      expect(await screen.findByText("Esta sala já foi feita na ronda de hoje.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Registrar um problema" })).toBeInTheDocument();
    });

    it("sem ronda hoje e sala desativada (pela lista de salas): sem registrar (análise de falhas)", async () => {
      vi.mocked(listarSalas).mockResolvedValue([{ id: 5, nome: "Consultório 1", ativa: false }] as never);
      vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "consultar", ronda: null }));
      renderizar();

      expect(
        await screen.findByText("Esta sala está desativada e não entra na ronda."),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Registrar um problema" })).not.toBeInTheDocument();
    });

    it("enquanto a lista de salas não responde: nem a mensagem nem o botão (code review)", async () => {
      let responder!: (salas: unknown) => void;
      vi.mocked(listarSalas).mockReturnValue(
        new Promise((resolver) => {
          responder = resolver;
        }) as never,
      );
      vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "consultar", ronda: null }));
      renderizar();

      expect(await screen.findByLabelText("Carregando a sala")).toBeInTheDocument();
      expect(screen.queryByText("Você não tem ronda de hoje nesta unidade.")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Registrar um problema" })).not.toBeInTheDocument();

      responder([{ id: 5, nome: "Consultório 1", ativa: false }]);
      expect(
        await screen.findByText("Esta sala está desativada e não entra na ronda."),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Registrar um problema" })).not.toBeInTheDocument();
    });

    it("a pergunta dá nome ao grupo dos botões, nos dois casos (code review)", async () => {
      for (const dados of [
        { acao: "iniciar" as const },
        { acao: "iniciar_ronda_nao_programada" as const, ronda: null },
      ]) {
        vi.mocked(lerQrDaSala).mockResolvedValue(leitura(dados));
        const { unmount } = renderizar();
        const grupo = await screen.findByRole("group", { name: "O que você vai fazer nesta sala?" });
        expect(
          await within(grupo).findByRole("button", { name: "Registrar um problema" }),
        ).toBeInTheDocument();
        expect(within(grupo).getByRole("button", { name: /inspeção da sala/ })).toBeInTheDocument();
        unmount();
      }
    });

    it("sem ronda hoje, enquanto a lista de salas carrega: o lugar do botão fica reservado", async () => {
      vi.mocked(listarSalas).mockReturnValue(new Promise(() => {}) as never);
      vi.mocked(lerQrDaSala).mockResolvedValue(
        leitura({ acao: "iniciar_ronda_nao_programada", ronda: null }),
      );
      renderizar();

      expect(await screen.findByLabelText("Carregando a sala")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Fazer a inspeção da sala" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Registrar um problema" })).not.toBeInTheDocument();
    });

    it("sala desativada e sem permissão: sem registrar", async () => {
      vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "consultar", inspecao: null }));
      const { unmount } = renderizar();
      expect(
        await screen.findByText("Esta sala está desativada e não entra na ronda."),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Registrar um problema" })).not.toBeInTheDocument();
      unmount();

      vi.mocked(lerQrDaSala).mockResolvedValue(
        leitura({ acao: "sem_permissao", sala: null, ronda: null }),
      );
      renderizar();
      expect(await screen.findByText("Sala de uma unidade que você não acessa")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Registrar um problema" })).not.toBeInTheDocument();
    });
  });
});

describe("PaginaDaSala na sessão do prestador (STC-1045)", () => {
  function comoPrestador() {
    return render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <ModoPrestador>
          <PaginaDaSala codigo="abc-123_X" />
        </ModoPrestador>
      </SWRConfig>,
    );
  }

  it("iniciar abre a inspeção nas telas do prestador, sem registrar fora da ronda", async () => {
    vi.mocked(listarSalas).mockClear();
    vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "iniciar" }));
    vi.mocked(iniciarInspecao).mockResolvedValue({ id: 70 } as InspecaoSala);
    comoPrestador();
    await userEvent.setup().click(await screen.findByRole("button", { name: "Iniciar inspeção da sala" }));
    expect(replace).toHaveBeenCalledWith("/prestador/inspecoes/70");
    expect(screen.queryByRole("button", { name: "Registrar um problema" })).not.toBeInTheDocument();
    // A lista de salas é de quem gere: o prestador não a pede.
    expect(listarSalas).not.toHaveBeenCalled();
  });

  it("consulta: sem os caminhos para a ronda e as rondas", async () => {
    vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "consultar", inspecao: 70 }));
    comoPrestador();
    expect(await screen.findByText("Esta sala já foi feita na ronda de hoje.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /ronda/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Registrar um problema" })).not.toBeInTheDocument();
  });

  it("finalizada: mostra a próxima sala, sem o link da ronda", async () => {
    vi.mocked(lerQrDaSala).mockResolvedValue(leitura({ acao: "finalizar", inspecao: 70 }));
    vi.mocked(finalizarInspecao).mockResolvedValue({} as InspecaoSala);
    comoPrestador();
    await userEvent.setup().click(await screen.findByRole("button", { name: "Finalizar inspeção da sala" }));
    expect(await screen.findByText("Falta 1 sala nesta ronda")).toBeInTheDocument();
    expect(screen.getByText(/Vá até Recepção e leia o QR Code da porta/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ver a ronda" })).not.toBeInTheDocument();
  });
});
