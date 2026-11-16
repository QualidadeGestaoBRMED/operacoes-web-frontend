import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SWRConfig } from "swr";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlantaUnidade, Sala, UnidadeManutencaoDetalhe } from "@/types/gestaoManutencao";
import { VisaoPlanta } from "./VisaoPlanta";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  listarPlantas: vi.fn(),
  listarSalas: vi.fn(),
  desenharSala: vi.fn(),
  buscarInspecao: vi.fn(),
  listarEquipamentos: vi.fn(),
  enviarPlanta: vi.fn(),
}));

import {
  buscarInspecao,
  desenharSala,
  listarEquipamentos,
  listarPlantas,
  listarSalas,
} from "@/lib/gestaoManutencao";

function unidade(dados: Partial<UnidadeManutencaoDetalhe> = {}): UnidadeManutencaoDetalhe {
  return {
    id: 1,
    nome: "Niterói",
    codigo: "NIT",
    ativa: true,
    perfil: null,
    responsavel: null,
    ultima_ronda: null,
    proxima_ronda: null,
    ocorrencias_abertas: 0,
    salas_duracao_suspeita: 0,
    pode_gerir: true,
    responsavel_valido: null,
    tem_sala_ativa: true,
    opcoes_de_responsavel: { usuarios: [], prestadores: [] },
    ...dados,
  };
}

function planta(id: number, nome: string, ordem: number): PlantaUnidade {
  return {
    id,
    unidade: 1,
    nome,
    ordem,
    imagem: `/media/planta-${id}.png`,
    largura: 1000,
    altura: 500,
    created_at: "2026-11-16T10:00:00Z",
  };
}

function sala(id: number, nome: string, dados: Partial<Sala> = {}): Sala {
  return {
    id,
    unidade: 1,
    tipo_sala: 1,
    tipo_sala_nome: "Consultório",
    nome,
    ativa: true,
    planta: null,
    area: null,
    situacao: "sem_inspecao",
    ultima_inspecao: null,
    ...dados,
  };
}

const TERREO = planta(10, "Térreo", 0);
const PRIMEIRO = planta(11, "1º andar", 1);
const AREA = { x: 0.1, y: 0.1, largura: 0.2, altura: 0.2 };

function renderizar(dados: Partial<UnidadeManutencaoDetalhe> = {}) {
  const onVerNaLista = vi.fn();
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <VisaoPlanta unidade={unidade(dados)} onVerNaLista={onVerNaLista} />
    </SWRConfig>,
  );
  return { onVerNaLista };
}

beforeAll(() => {
  // jsdom não tem PointerEvent: sem ele, o evento perde clientX e clientY.
  if (!("PointerEvent" in window)) {
    Object.defineProperty(window, "PointerEvent", { value: MouseEvent });
  }
});

beforeEach(() => {
  vi.mocked(listarEquipamentos).mockResolvedValue([]);
});

describe("VisaoPlanta", () => {
  it("o envio confere andar repetido e formato antes de subir (revisão do modal)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([]);
    renderizar();
    const user = userEvent.setup({ applyAccept: false });
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    await user.click(screen.getByRole("button", { name: "Enviar planta de outro andar" }));
    const andar = screen.getByLabelText("Andar");
    expect(andar).toHaveValue("1º andar");
    await user.clear(andar);
    await user.type(andar, "térreo");
    expect(screen.getByText("Esta unidade já tem a planta térreo.")).toBeInTheDocument();

    await user.clear(andar);
    await user.type(andar, "1º andar");
    await user.upload(
      screen.getByLabelText("Arquivo"),
      new File(["x"], "planta.webp", { type: "image/webp" }),
    );
    expect(screen.getByText("Envie a planta em PDF, PNG ou JPG.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar" })).toBeDisabled();
  });

  it("cada sala aparece pintada pela situação, e clicar abre o painel", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Consultório 1", { planta: 10, area: AREA, situacao: "ocorrencia_aberta" }),
      sala(2, "Recepção", { planta: 10, area: { ...AREA, x: 0.5 }, situacao: "conforme" }),
    ]);
    renderizar({ pode_gerir: false });
    const consultorio = await screen.findByRole("button", {
      name: "Consultório 1: Ocorrência aberta",
    });
    expect(consultorio.className).toContain("bg-red-500/30");
    expect(screen.getByRole("button", { name: "Recepção: Conforme" }).className).toContain(
      "bg-emerald-500/25",
    );
    expect(consultorio).toHaveStyle({ left: "10%", width: "20%" });

    await userEvent.setup().click(consultorio);
    const painel = await screen.findByRole("dialog");
    expect(within(painel).getByText("Consultório 1")).toBeInTheDocument();
    expect(within(painel).getByText("Nenhuma inspeção finalizada.")).toBeInTheDocument();
  });

  it("falha ao carregar as salas avisa e oferece tentar de novo (code review do bot)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockRejectedValue(new Error("sem rede"));
    renderizar();
    expect(await screen.findByText(/Não foi possível carregar as salas/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument();
    // Não afirma que a unidade não tem sala.
    await userEvent.setup().click(screen.getByRole("button", { name: "Editar planta" }));
    expect(screen.queryByText(/Nenhuma sala cadastrada/)).not.toBeInTheDocument();
    // Sem carregando eterno no painel de edição (segunda rodada do bot).
    expect(screen.getByText(/As salas não carregaram/)).toBeInTheDocument();
  });

  it("tentar de novo volta a mostrar a imagem mesmo com a mesma URL (terceira rodada do bot)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([]);
    renderizar({ pode_gerir: false });
    fireEvent.error(await screen.findByAltText("Planta: Térreo"));
    await userEvent.setup().click(screen.getByRole("button", { name: "Tentar novamente" }));
    // Sem R2 a URL é a mesma: a imagem volta a ser pedida, sem o aviso.
    expect(await screen.findByAltText("Planta: Térreo")).toHaveAttribute("src", TERREO.imagem);
    expect(screen.queryByText(/Não foi possível mostrar a imagem/)).not.toBeInTheDocument();
  });

  it("imagem da planta que não carrega avisa e busca as plantas de novo (code review do bot)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([]);
    renderizar({ pode_gerir: false });
    fireEvent.error(await screen.findByAltText("Planta: Térreo"));
    expect(screen.getByText(/Não foi possível mostrar a imagem da planta Térreo/)).toBeInTheDocument();
    // A URL assinada vem com as plantas: tentar de novo as busca.
    vi.mocked(listarPlantas).mockResolvedValue([{ ...TERREO, imagem: "/media/planta-10-nova.png" }]);
    await userEvent.setup().click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByAltText("Planta: Térreo")).toHaveAttribute(
      "src",
      "/media/planta-10-nova.png",
    );
  });

  it("painel da sala sem inspeção avisa quando os equipamentos não carregam (code review do bot)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Consultório 1", { planta: 10, area: AREA }),
    ]);
    vi.mocked(listarEquipamentos).mockRejectedValue(new Error("sem rede"));
    renderizar({ pode_gerir: false });
    await userEvent.setup().click(await screen.findByRole("button", { name: /^Consultório 1/ }));
    const painel = await screen.findByRole("dialog");
    expect(
      await within(painel).findByText(/Não foi possível carregar os equipamentos/),
    ).toBeInTheDocument();
  });

  it("sala com inspeção e ocorrência aberta não afirma origem fora de ronda enquanto carrega ou falha (quinta rodada do bot)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Consultório 1", {
        planta: 10,
        area: AREA,
        situacao: "ocorrencia_aberta",
        ultima_inspecao: { id: 77, fim: "2026-11-16T10:00:00Z" },
      }),
    ]);
    vi.mocked(buscarInspecao).mockRejectedValue(new Error("sem rede"));
    renderizar({ pode_gerir: false });
    await userEvent.setup().click(await screen.findByRole("button", { name: /^Consultório 1/ }));
    const painel = await screen.findByRole("dialog");
    expect(await within(painel).findByText(/Não foi possível carregar a inspeção/)).toBeInTheDocument();
    expect(within(painel).queryByText(/registrada fora de uma ronda/)).not.toBeInTheDocument();
  });

  it("troca de andar mostra a planta e as salas daquele andar", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([PRIMEIRO, TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Consultório 1", { planta: 10, area: AREA }),
      sala(2, "Sala de exames", { planta: 11, area: AREA }),
    ]);
    renderizar({ pode_gerir: false });
    // Em ordem de andar: o Térreo primeiro.
    expect(await screen.findByAltText("Planta: Térreo")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Consultório 1/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Sala de exames/ })).not.toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole("button", { name: "1º andar" }));
    expect(screen.getByAltText("Planta: 1º andar")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Sala de exames/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Consultório 1/ })).not.toBeInTheDocument();
  });

  it("com um andar só, não mostra o seletor de andar", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([]);
    renderizar();
    await screen.findByAltText("Planta: Térreo");
    expect(screen.queryByRole("group", { name: "Andar" })).not.toBeInTheDocument();
  });

  it("quem gere marca a sala arrastando sobre a planta", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    const copa = sala(3, "Copa");
    vi.mocked(listarSalas).mockResolvedValue([copa]);
    vi.mocked(desenharSala).mockResolvedValue({ ...copa, planta: 10, area: AREA });
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    await user.click(screen.getByRole("button", { name: "Marcar Copa" }));
    expect(screen.getByText(/Arraste sobre a planta para marcar/)).toBeInTheDocument();

    const camada = screen.getByTestId("camada-de-desenho");
    // A imagem ocupa 1000 x 500 px na tela.
    vi.spyOn(camada.parentElement!, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 500,
    } as DOMRect);
    fireEvent.pointerDown(camada, { clientX: 100, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(camada, { clientX: 300, clientY: 150, pointerId: 1 });
    fireEvent.pointerUp(camada, { clientX: 300, clientY: 150, pointerId: 1 });

    await vi.waitFor(() =>
      expect(desenharSala).toHaveBeenCalledWith(3, 10, {
        x: 0.1,
        y: 0.1,
        largura: 0.2,
        altura: 0.2,
      }),
    );
  });

  it("editar mostra a instrução, a coluna vazia e o andar com renomear e remover no menu", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([sala(3, "Copa")]);
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    expect(
      screen.getByText("Escolha uma sala e arraste sobre a planta para marcar onde ela fica."),
    ).toBeInTheDocument();
    expect(screen.getByText("Nenhuma sala marcada ainda.")).toBeInTheDocument();
    // Remover não fica na fileira, só no menu do andar.
    expect(screen.queryByRole("button", { name: /Remover/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Andar Térreo: renomear ou remover" }));
    expect(await screen.findByRole("menuitem", { name: "Renomear andar" })).toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Remover planta" }));
    expect(await screen.findByRole("alertdialog")).toHaveTextContent("Remover a planta Térreo?");
  });

  it("unidade sem sala cadastrada: editar diz para cadastrar, sem as colunas", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([]);
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    expect(screen.getByText(/Nenhuma sala cadastrada na unidade/)).toBeInTheDocument();
    expect(screen.queryByText(/Fora da planta/)).not.toBeInTheDocument();
  });

  it("tirar a sala da planta manda planta e área nulas", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    const consultorio = sala(1, "Consultório 1", { planta: 10, area: AREA });
    vi.mocked(listarSalas).mockResolvedValue([consultorio]);
    vi.mocked(desenharSala).mockResolvedValue({ ...consultorio, planta: null, area: null });
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    await user.click(screen.getByRole("button", { name: "Tirar da planta" }));
    expect(desenharSala).toHaveBeenCalledWith(1, null, null);
  });

  it("sem planta: quem gere é convidado a enviar; quem só vê, não", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([]);
    vi.mocked(listarSalas).mockResolvedValue([]);
    renderizar();
    expect(await screen.findByText("A unidade ainda não tem planta.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar planta" })).toBeInTheDocument();
  });

  it("quem só vê a unidade não vê enviar planta nem editar", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([]);
    vi.mocked(listarSalas).mockResolvedValue([]);
    renderizar({ pode_gerir: false });
    expect(await screen.findByText("A unidade ainda não tem planta.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar planta" })).not.toBeInTheDocument();
  });

  it("com planta, quem só vê não tem o botão Editar planta", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([sala(1, "Copa")]);
    renderizar({ pode_gerir: false });
    await screen.findByAltText("Planta: Térreo");
    expect(screen.queryByRole("button", { name: "Editar planta" })).not.toBeInTheDocument();
    expect(screen.getByText(/1 sala ainda não está na planta\./)).toBeInTheDocument();
  });
});
