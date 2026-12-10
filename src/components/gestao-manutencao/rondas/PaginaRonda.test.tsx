import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError } from "axios";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import type { InspecaoSala, RondaDetalhe, SalaDaRonda } from "@/types/gestaoManutencao";
import { PaginaRonda } from "./PaginaRonda";

const push = vi.fn();
const usuario = { usuarioId: 9 };
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: usuario }) }));
vi.mock("@/hooks/useMediaQuery", () => ({
  QUERY_MOBILE: "(max-width: 767px)",
  useMediaQuery: vi.fn(() => false),
}));
// A lista das não conformidades tem os próprios testes: aqui, só onde aparece.
vi.mock("./NaoConformidadesDaRonda", () => ({
  NaoConformidadesDaRonda: ({ rondaId }: { rondaId: number }) => (
    <div data-testid="nao-conformidades">{rondaId}</div>
  ),
}));
vi.mock("./ModalEncerrarRonda", () => ({
  ModalEncerrarRonda: ({ ronda }: { ronda: unknown }) =>
    ronda ? <div role="dialog">Encerrar esta ronda</div> : null,
}));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  buscarRonda: vi.fn(),
  iniciarInspecao: vi.fn(),
  liberarSalaSemQr: vi.fn(),
  hojeDasRondas: () => "2026-11-17",
}));

import { buscarRonda, iniciarInspecao, liberarSalaSemQr } from "@/lib/gestaoManutencao";
import { useMediaQuery } from "@/hooks/useMediaQuery";

function sala(id: number, nome: string, dados: Partial<SalaDaRonda> = {}): SalaDaRonda {
  return {
    inspecao: null,
    sala: id,
    nome,
    situacao: "pendente",
    origem: null,
    inicio: null,
    fim: null,
    duracao_suspeita: null,
    ...dados,
  };
}

function ronda(dados: Partial<RondaDetalhe> = {}): RondaDetalhe {
  return {
    id: 3,
    unidade: 1,
    unidade_nome: "Niterói",
    origem: "programada",
    situacao: "em_andamento",
    data_prevista: "2026-11-17",
    data_prevista_original: null,
    remarcada: false,
    responsavel: { tipo: "usuario", id: 9, nome: "Paulo" },
    inicio: "2026-11-17T11:00:00Z",
    fim: null,
    salas_total: 3,
    salas_finalizadas: 1,
    salas_duracao_suspeita: null,
    ocorrencias_abertas: 0,
    ocorrencias_aguardando_validacao: 0,
    validada_por: null,
    validada_em: null,
    itens_divergentes: 0,
    pode_validar: false,
    pode_gerir: false,
    historico: [],
    salas: [
      sala(1, "Recepção", {
        inspecao: 30,
        situacao: "finalizada",
        inicio: "2026-11-17T11:00:00Z",
        fim: "2026-11-17T11:10:00Z",
      }),
      sala(2, "Copa", { inspecao: 31, situacao: "em_inspecao", inicio: "2026-11-17T11:15:00Z" }),
      sala(3, "Expurgo"),
    ],
    card: null,
    ...dados,
  };
}

function renderizar() {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <PaginaRonda id={3} />
    </SWRConfig>,
  );
}

beforeEach(() => {
  push.mockReset();
  usuario.usuarioId = 9;
});

describe("PaginaRonda", () => {
  it("as salas no roteiro, com a situação, e a iniciada abre a inspeção", async () => {
    vi.mocked(buscarRonda).mockResolvedValue(ronda());
    renderizar();
    expect(await screen.findByRole("heading", { name: "Niterói" })).toBeInTheDocument();
    expect(screen.getByText("1 de 3 salas finalizadas")).toBeInTheDocument();
    const linhas = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(linhas.map((linha) => linha.textContent)).toEqual([
      expect.stringMatching(/^1Recepção.*Finalizada/),
      expect.stringMatching(/^2Copa.*Em inspeção/),
      expect.stringMatching(/^3Expurgo.*Pendente/),
    ]);
    expect(within(linhas[1]).getByRole("link")).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/inspecoes/31",
    );
    // A pendente ainda não tem inspeção para abrir.
    expect(within(linhas[2]).queryByRole("link")).not.toBeInTheDocument();
    // O responsável não encerra: a ronda fecha na última sala (STC-1258).
    expect(screen.queryByRole("button", { name: "Encerrar ronda" })).not.toBeInTheDocument();
  });

  it("quem pode validar vê Validar ronda; a validada mostra quem validou (STC-1227)", async () => {
    vi.mocked(buscarRonda).mockResolvedValue(
      ronda({ situacao: "realizada", pode_gerir: true, pode_validar: true }),
    );
    const { unmount } = renderizar();
    expect(await screen.findByRole("link", { name: "Validar ronda" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/rondas/3/validar",
    );
    unmount();

    vi.mocked(buscarRonda).mockResolvedValue(
      ronda({
        situacao: "realizada",
        pode_gerir: true,
        validada_por: "Carla Souza",
        validada_em: "2026-11-18T13:30:00Z",
        itens_divergentes: 2,
      }),
    );
    renderizar();
    expect(await screen.findByText(/Validada por Carla Souza em .* · 2 divergências/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Validar ronda" })).not.toBeInTheDocument();
  });

  it("com card: o prazo, Alterar prazo para quem pode e o link das ocorrências (STC-1227)", async () => {
    vi.mocked(buscarRonda).mockResolvedValue(
      ronda({
        situacao: "realizada",
        card: { demanda: 1800, prazo: "2026-11-24", pode_alterar_prazo: true, ocorrencias: 2 },
      }),
    );
    const { unmount } = renderizar();
    expect(await screen.findByText("24/11/2026")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Alterar prazo" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver ocorrências da ronda" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/ocorrencias?ronda=3",
    );
    unmount();

    vi.mocked(buscarRonda).mockResolvedValue(
      ronda({
        situacao: "realizada",
        card: { demanda: 1800, prazo: "2026-11-24", pode_alterar_prazo: false, ocorrencias: 0 },
      }),
    );
    renderizar();
    expect(await screen.findByText("24/11/2026")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Alterar prazo" })).not.toBeInTheDocument();
    // Ronda sem não conformidade (STC-1248): o card existe, mas não há ocorrência para ver.
    expect(screen.queryByRole("link", { name: "Ver ocorrências da ronda" })).not.toBeInTheDocument();
  });

  it("as não conformidades aparecem só depois de a ronda começar (STC-1155)", async () => {
    vi.mocked(buscarRonda).mockResolvedValue(ronda());
    const { unmount } = renderizar();
    expect(await screen.findByTestId("nao-conformidades")).toHaveTextContent("3");
    unmount();

    vi.mocked(buscarRonda).mockResolvedValue(ronda({ salas_total: null, situacao: "prevista" }));
    renderizar();
    await screen.findByText(/Salas \(/);
    expect(screen.queryByTestId("nao-conformidades")).not.toBeInTheDocument();
  });

  it("quem faz a ronda vê a próxima sala do roteiro; quem só acompanha, não", async () => {
    vi.mocked(buscarRonda).mockResolvedValue(ronda());
    const { unmount } = renderizar();
    const linhas = within(await screen.findByRole("list")).getAllByRole("listitem");
    // A primeira pendente na ordem (a Copa já está em inspeção).
    expect(within(linhas[2]).getByText("Próxima sala")).toBeInTheDocument();
    expect(screen.getAllByText("Próxima sala")).toHaveLength(1);
    unmount();

    usuario.usuarioId = 77;
    renderizar();
    await screen.findByRole("list");
    expect(screen.queryByText("Próxima sala")).not.toBeInTheDocument();
  });

  it("encerrada com sala faltando, mostra quem encerrou e o motivo (STC-1259)", async () => {
    vi.mocked(buscarRonda).mockResolvedValue(
      ronda({
        situacao: "realizada_parcialmente",
        historico: [
          {
            acao: "ronda_encerrada",
            autor: "Nathalya Almeida",
            valor_anterior: "",
            valor_novo: "Realizada parcialmente",
            justificativa: "Consultório 2 trancado. 1 sala Não inspecionada",
            created_at: "2026-12-08T17:42:00-03:00",
          },
        ],
      }),
    );
    renderizar();
    expect(
      await screen.findByText(/Encerrada por Nathalya Almeida em 08\/12\/2026/),
    ).toHaveTextContent("Consultório 2 trancado. 1 sala Não inspecionada");
  });

  it("encerrada sem justificativa (todas as salas feitas), sem a linha do encerramento", async () => {
    vi.mocked(buscarRonda).mockResolvedValue(
      ronda({
        situacao: "realizada",
        historico: [
          {
            acao: "ronda_encerrada",
            autor: "Paulo",
            valor_anterior: "",
            valor_novo: "Realizada",
            justificativa: "",
            created_at: "2026-12-08T17:42:00-03:00",
          },
        ],
      }),
    );
    renderizar();
    await screen.findByRole("heading", { name: "Niterói" });
    expect(screen.queryByText(/Encerrada/)).not.toBeInTheDocument();
  });

  it("remarcada depois de encerrada, ou refeita até a última sala, não mostra o motivo antigo", async () => {
    const antigo = {
      acao: "ronda_encerrada",
      autor: "Nathalya Almeida",
      valor_anterior: "",
      valor_novo: "Não realizada",
      justificativa: "Unidade fechada. 2 salas Não inspecionadas",
      created_at: "2026-12-07T17:00:00-03:00",
    };
    const remarcada = {
      acao: "ronda_remarcada",
      autor: "Nathalya Almeida",
      valor_anterior: "07/12/2026",
      valor_novo: "08/12/2026",
      justificativa: "",
      created_at: "2026-12-07T17:05:00-03:00",
    };
    // De volta a Prevista.
    vi.mocked(buscarRonda).mockResolvedValue(
      ronda({ situacao: "prevista", historico: [remarcada, antigo] }),
    );
    const { unmount } = renderizar();
    await screen.findByRole("heading", { name: "Niterói" });
    expect(screen.queryByText(/Encerrada/)).not.toBeInTheDocument();
    unmount();

    // Refeita e fechada na última sala, sem motivo.
    const fechada = { ...antigo, autor: "Paulo", valor_novo: "Realizada", justificativa: "" };
    vi.mocked(buscarRonda).mockResolvedValue(
      ronda({ situacao: "realizada", historico: [fechada, remarcada, antigo] }),
    );
    renderizar();
    await screen.findByRole("heading", { name: "Niterói" });
    expect(screen.queryByText(/Encerrada/)).not.toBeInTheDocument();
  });

  it("só quem gere vê Encerrar ronda e abre a confirmação", async () => {
    vi.mocked(buscarRonda).mockResolvedValue(ronda({ pode_gerir: true }));
    renderizar();
    await userEvent.setup().click(await screen.findByRole("button", { name: "Encerrar ronda" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Encerrar esta ronda");
  });

  it("quem gere libera a sala pendente sem QR Code, com justificativa", async () => {
    usuario.usuarioId = 50;
    vi.mocked(buscarRonda).mockResolvedValue(ronda({ pode_gerir: true }));
    vi.mocked(liberarSalaSemQr).mockResolvedValue(ronda());
    renderizar();
    const user = userEvent.setup();
    // Só a sala pendente pode ser liberada, pelo menu da sala.
    const menus = await screen.findAllByRole("button", { name: /^Ações de/ });
    expect(menus).toHaveLength(1);
    expect(menus[0]).toHaveAccessibleName("Ações de Expurgo");
    await user.click(menus[0]);
    await user.click(await screen.findByRole("menuitem", { name: "Liberar sem QR Code" }));
    const modal = await screen.findByRole("dialog");
    expect(within(modal).getByRole("button", { name: "Liberar sala" })).toBeDisabled();
    await user.type(within(modal).getByLabelText("Justificativa"), "Etiqueta arrancada");
    await user.click(within(modal).getByRole("button", { name: "Liberar sala" }));
    expect(liberarSalaSemQr).toHaveBeenCalledWith(3, { sala: 3, justificativa: "Etiqueta arrancada" });
  });

  it("falha ao atualizar a ronda já na tela: avisa que a lista pode estar desatualizada", async () => {
    usuario.usuarioId = 50;
    vi.mocked(buscarRonda)
      .mockResolvedValueOnce(ronda({ pode_gerir: true }))
      .mockRejectedValue(new AxiosError("Network Error", "ERR_NETWORK"));
    vi.mocked(liberarSalaSemQr).mockResolvedValue(ronda());
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Ações de Expurgo" }));
    await user.click(await screen.findByRole("menuitem", { name: "Liberar sem QR Code" }));
    const modal = await screen.findByRole("dialog");
    await user.type(within(modal).getByLabelText("Justificativa"), "Etiqueta arrancada");
    await user.click(within(modal).getByRole("button", { name: "Liberar sala" }));
    // A lista continua na tela, com o aviso.
    expect(
      await screen.findByText(/Não foi possível atualizar a ronda\. A lista pode estar desatualizada\./),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Niterói" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
  });

  it("o responsável inicia a sala liberada por aqui; quem só vê não tem ações", async () => {
    vi.mocked(buscarRonda).mockResolvedValue(
      ronda({
        salas: [sala(3, "Expurgo", { inspecao: 32, origem: "liberada_sem_qr" })],
      }),
    );
    vi.mocked(iniciarInspecao).mockResolvedValue({ id: 32 } as InspecaoSala);
    const { unmount } = renderizar();
    // No HTML para o celular e para o computador (o CSS mostra um deles).
    expect((await screen.findAllByText("Liberada sem QR Code")).length).toBeGreaterThan(0);
    await userEvent.setup().click(screen.getByRole("button", { name: "Iniciar inspeção" }));
    expect(iniciarInspecao).toHaveBeenCalledWith({ ronda: 3, sala: 3 });
    expect(push).toHaveBeenCalledWith("/modulos/gestao-manutencao/inspecoes/32");
    unmount();

    // Outra pessoa, que não gere a unidade: só consulta.
    usuario.usuarioId = 77;
    renderizar();
    await screen.findAllByText("Liberada sem QR Code");
    expect(screen.queryByRole("button", { name: "Iniciar inspeção" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Ações de/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Encerrar ronda" })).not.toBeInTheDocument();
  });

  it("ronda de outro dia não oferece liberar sala", async () => {
    usuario.usuarioId = 50;
    vi.mocked(buscarRonda).mockResolvedValue(
      ronda({ pode_gerir: true, situacao: "prevista", data_prevista: "2026-11-18", inicio: null }),
    );
    renderizar();
    await screen.findByRole("heading", { name: "Niterói" });
    expect(screen.queryByRole("button", { name: /^Ações de/ })).not.toBeInTheDocument();
  });

  describe("no celular (STC-1216)", () => {
    beforeEach(() => {
      vi.mocked(useMediaQuery).mockReturnValue(true);
      onTestFinished(() => void vi.mocked(useMediaQuery).mockReturnValue(false));
    });

    it("progresso no topo, a sala em inspeção em Agora e o roteiro como lista de conferência", async () => {
      // Quem gere: com o Encerrar ronda abaixo do roteiro.
      vi.mocked(buscarRonda).mockResolvedValue(ronda({ pode_gerir: true }));
      renderizar();
      expect(await screen.findByText("1 de 3 salas feitas · faltam 2")).toBeInTheDocument();
      expect(screen.queryByText("1 de 3 salas finalizadas")).not.toBeInTheDocument();

      const agora = screen.getByRole("region", { name: "Agora" });
      expect(agora).toHaveTextContent("2. Copa");
      expect(within(agora).getByRole("link", { name: "Abrir" })).toHaveAttribute(
        "href",
        "/modulos/gestao-manutencao/inspecoes/31",
      );

      const roteiro = screen.getByRole("region", { name: "Roteiro" });
      expect(roteiro).toHaveTextContent("Roteiro · 3 salas");
      const [feita, emInspecao, falta] = within(roteiro).getAllByRole("listitem");
      expect(within(feita).getByText("Feita")).toBeInTheDocument();
      expect(emInspecao).toHaveTextContent("Em inspeção");
      // A que falta: só o número e o nome, sem selo e sem toque.
      expect(falta).toHaveTextContent(/^3ExpurgoPróxima sala$/);
      expect(within(falta).queryByRole("link")).not.toBeInTheDocument();
      expect(falta).toHaveAttribute("data-alvo");

      // Não conformidades e Encerrar logo abaixo do roteiro.
      const encerrar = screen.getByRole("button", { name: "Encerrar ronda" });
      expect(roteiro.compareDocumentPosition(encerrar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(
        roteiro.compareDocumentPosition(screen.getByTestId("nao-conformidades")) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it("antes de começar: 0 de N e o aviso de hoje no lugar de Agora", async () => {
      vi.mocked(buscarRonda).mockResolvedValue(
        ronda({
          situacao: "prevista",
          salas_total: null,
          salas_finalizadas: null,
          salas: [sala(1, "Recepção"), sala(2, "Copa")],
        }),
      );
      renderizar();
      expect(await screen.findByText("0 de 2 salas feitas · faltam 2")).toBeInTheDocument();
      expect(screen.queryByRole("region", { name: "Agora" })).not.toBeInTheDocument();
      expect(screen.getByText(/Para começar, leia o QR Code de qualquer sala/)).toBeInTheDocument();
      expect(screen.queryByText("Pendente")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Ler QR Code" })).toBeInTheDocument();
    });

    it("Ler QR Code pelo Atlas: abaixo de Agora e, sem sala aberta, para a próxima (STC-1217)", async () => {
      vi.mocked(buscarRonda).mockResolvedValue(ronda());
      const { unmount } = renderizar();
      await screen.findByRole("region", { name: "Agora" });
      expect(screen.getByRole("button", { name: "Ler QR Code" })).toBeInTheDocument();
      unmount();

      vi.mocked(buscarRonda).mockResolvedValue(
        ronda({
          salas: [
            sala(1, "Recepção", { inspecao: 30, situacao: "finalizada" }),
            sala(2, "Copa"),
          ],
        }),
      );
      renderizar();
      expect(await screen.findByText(/Para a próxima sala, leia o QR Code da porta/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Ler QR Code" })).toBeInTheDocument();
    });

    it("sem Ler QR Code para quem só acompanha, ronda de outro dia ou sem sala por fazer", async () => {
      usuario.usuarioId = 1;
      vi.mocked(buscarRonda).mockResolvedValue(ronda());
      const { unmount } = renderizar();
      await screen.findByText("1 de 3 salas feitas · faltam 2");
      expect(screen.queryByRole("button", { name: "Ler QR Code" })).not.toBeInTheDocument();
      unmount();

      usuario.usuarioId = 9;
      vi.mocked(buscarRonda).mockResolvedValue(ronda({ data_prevista: "2026-11-16" }));
      const outroDia = renderizar();
      await screen.findByText("1 de 3 salas feitas · faltam 2");
      expect(screen.queryByRole("button", { name: "Ler QR Code" })).not.toBeInTheDocument();
      outroDia.unmount();

      vi.mocked(buscarRonda).mockResolvedValue(
        ronda({
          salas: [
            sala(1, "Recepção", { inspecao: 30, situacao: "finalizada" }),
            sala(2, "Copa", { inspecao: 31, situacao: "em_inspecao" }),
          ],
        }),
      );
      renderizar();
      await screen.findByRole("region", { name: "Agora" });
      expect(screen.queryByRole("button", { name: "Ler QR Code" })).not.toBeInTheDocument();
    });
  });
});
