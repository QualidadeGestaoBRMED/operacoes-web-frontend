import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError } from "axios";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { InspecaoSala, RondaDetalhe, SalaDaRonda } from "@/types/gestaoManutencao";
import { PaginaRonda } from "./PaginaRonda";

const push = vi.fn();
const usuario = { usuarioId: 9 };
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: usuario }) }));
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
    // O responsável encerra a ronda em andamento.
    await userEvent.setup().click(screen.getByRole("button", { name: "Encerrar ronda" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Encerrar esta ronda");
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

  it("com todas as salas finalizadas, Encerrar ronda vira o botão principal", async () => {
    vi.mocked(buscarRonda).mockResolvedValue(
      ronda({ salas: [sala(1, "Recepção", { inspecao: 30, situacao: "finalizada" })] }),
    );
    renderizar();
    const encerrar = await screen.findByRole("button", { name: "Encerrar ronda" });
    expect(encerrar.getAttribute("data-variant") ?? encerrar.className).not.toMatch(/outline/);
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
});
