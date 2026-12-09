import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SWRConfig } from "swr";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  PlantaUnidade,
  Ronda,
  RondaDetalhe,
  Sala,
  UnidadeManutencaoDetalhe,
} from "@/types/gestaoManutencao";
import { VisaoPlanta, intervaloDasRondasDoDia } from "./VisaoPlanta";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  listarPlantas: vi.fn(),
  listarSalas: vi.fn(),
  desenharSala: vi.fn(),
  marcarSalaNaPlanta: vi.fn(),
  buscarInspecao: vi.fn(),
  listarEquipamentos: vi.fn(),
  enviarPlanta: vi.fn(),
  removerPlanta: vi.fn(),
  listarRondasDoDia: vi.fn(),
  buscarRonda: vi.fn(),
}));

import { toast } from "sonner";
import {
  buscarInspecao,
  buscarRonda,
  desenharSala,
  enviarPlanta,
  listarEquipamentos,
  listarPlantas,
  listarRondasDoDia,
  listarSalas,
  marcarSalaNaPlanta,
  removerPlanta,
} from "@/lib/gestaoManutencao";
import { ladoDoBalao, rotulosDasSalas } from "./ImagemDaPlanta";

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
    pode_fazer_surpresa: true,
    pode_cuidar_da_planta: true,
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
    equipamentos_ativos: 0,
    itens_verificacao: 0,
    ordem: id,
    ...dados,
  };
}

const TERREO = planta(10, "Térreo", 0);
const PRIMEIRO = planta(11, "1º andar", 1);
// Retângulo de 0,1 a 0,3: os 4 cantos.
const AREA = {
  pontos: [
    { x: 0.1, y: 0.1 },
    { x: 0.3, y: 0.1 },
    { x: 0.3, y: 0.3 },
    { x: 0.1, y: 0.3 },
  ],
};
// Nome da sala na planta: centro em (0,25; 0,4).
const ROTULO = { x: 0.25, y: 0.4, largura: 0.06, altura: 0.02 };

// Sala em L: 6 cantos.
const EM_L = [
  { x: 0.1, y: 0.1 },
  { x: 0.3, y: 0.1 },
  { x: 0.3, y: 0.3 },
  { x: 0.5, y: 0.3 },
  { x: 0.5, y: 0.5 },
  { x: 0.1, y: 0.5 },
];

function salaDaRonda(
  id: number,
  nome: string,
  situacao: RondaDetalhe["salas"][number]["situacao"],
): RondaDetalhe["salas"][number] {
  return {
    inspecao: null,
    sala: id,
    nome,
    situacao,
    origem: null,
    inicio: null,
    fim: null,
    duracao_suspeita: null,
  };
}

/** Uma ronda de hoje em andamento na unidade, com estas salas. */
function comRondaEmAndamento(salas: RondaDetalhe["salas"]) {
  const ronda = {
    id: 5,
    unidade: 1,
    unidade_nome: "Niterói",
    origem: "programada",
    situacao: "em_andamento",
    data_prevista: "2026-11-17",
    data_prevista_original: null,
    remarcada: false,
    responsavel: { tipo: "usuario", id: 9, nome: "Técnico" },
    inicio: "2026-11-17T11:12:00Z",
    fim: null,
    salas_total: salas.length,
    salas_finalizadas: 0,
    salas_duracao_suspeita: null,
    ocorrencias_abertas: 0,
    ocorrencias_aguardando_validacao: 0,
    validada_por: null,
    validada_em: null,
    itens_divergentes: 0,
    pode_validar: false,
    pode_gerir: true,
  } satisfies Ronda;
  vi.mocked(listarRondasDoDia).mockResolvedValue([ronda]);
  vi.mocked(buscarRonda).mockResolvedValue({ ...ronda, historico: [], card: null, salas });
}

function deslocada(dx: number) {
  return { pontos: AREA.pontos.map((p) => ({ x: p.x + dx, y: p.y })) };
}

/** A imagem ocupa 1000 x 500 px na tela; devolve como clicar num ponto relativo. */
function naTela(elemento: HTMLElement) {
  vi.spyOn(elemento, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    right: 1000,
    bottom: 500,
    width: 1000,
    height: 500,
  } as DOMRect);
  // `detail: 1`: o clique de um ponteiro (o do teclado vem com 0).
  return (x: number, y: number) => ({
    clientX: x * 1000,
    clientY: y * 500,
    pointerId: 1,
    detail: 1,
  });
}

function renderizar(dados: Partial<UnidadeManutencaoDetalhe> = {}, salaParaMarcar: Sala | null = null) {
  const onVerNaLista = vi.fn();
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <VisaoPlanta
        unidade={unidade(dados)}
        onVerNaLista={onVerNaLista}
        salaParaMarcar={salaParaMarcar}
      />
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
  vi.mocked(desenharSala).mockClear();
  vi.mocked(marcarSalaNaPlanta).mockReset();
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
  vi.mocked(buscarRonda).mockClear();
  vi.mocked(listarEquipamentos).mockResolvedValue([]);
  vi.mocked(listarRondasDoDia).mockResolvedValue([]);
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
      sala(2, "Recepção", { planta: 10, area: deslocada(0.4), situacao: "conforme" }),
    ]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    const consultorio = await screen.findByRole("button", {
      name: "Consultório 1: Ocorrência aberta",
    });
    expect(consultorio.getAttribute("class")).toContain("fill-red-500/30");
    expect(
      screen.getByRole("button", { name: "Recepção: Conforme" }).getAttribute("class"),
    ).toContain("fill-emerald-500/25");
    // Os cantos em pixels da imagem (1000 x 500).
    expect(consultorio).toHaveAttribute("points", "100,50 300,50 300,150 100,150");

    await userEvent.setup().click(consultorio);
    const painel = await screen.findByRole("dialog");
    expect(within(painel).getByText("Consultório 1")).toBeInTheDocument();
    expect(within(painel).getByText("Nenhuma inspeção finalizada.")).toBeInTheDocument();
  });

  it("cada sala leva o número dela no roteiro da ronda, contando as de outros andares (STC-1111)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Consultório 1", { planta: 10, area: AREA, ordem: 2 }),
      sala(2, "Recepção", { planta: 10, area: deslocada(0.4), ordem: 0 }),
      // Fora da planta, mas no roteiro: conta na numeração.
      sala(3, "Copa", { ordem: 1 }),
      sala(4, "Arquivo", { planta: 10, area: deslocada(0.2), ordem: 3, ativa: false }),
    ]);
    // O número aparece com a ronda em andamento (STC-1140).
    comRondaEmAndamento([
      salaDaRonda(1, "Consultório 1", "pendente"),
      salaDaRonda(2, "Recepção", "pendente"),
    ]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    await vi.waitFor(() => expect(screen.getByTestId("posicao-2")).toHaveTextContent("1"));
    expect(screen.getByTestId("posicao-1")).toHaveTextContent("3");
    expect(screen.queryByTestId("posicao-4")).not.toBeInTheDocument();
  });

  it("sem ronda em andamento, a planta não mostra o número no roteiro (STC-1140)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Consultório 1", { planta: 10, area: AREA, ordem: 0 }),
      sala(2, "Copa", { planta: 10, rotulo: ROTULO, ordem: 1 }),
    ]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    await screen.findByRole("button", { name: "Copa: Sem inspeção há 30 dias" });
    expect(screen.queryByTestId("posicao-1")).not.toBeInTheDocument();
    expect(screen.queryByTestId("posicao-2")).not.toBeInTheDocument();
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

  // A primeira falha busca as URLs de novo sozinha (a assinatura vence em
  // 1 hora, STC-1177); a segunda seguida mostra o aviso.
  const buscasDasPlantas = () => vi.mocked(listarPlantas).mock.calls.length;

  async function falharDuasVezes() {
    const imagem = await screen.findByAltText("Planta: Térreo");
    const antes = buscasDasPlantas();
    fireEvent.error(imagem);
    await vi.waitFor(() => expect(buscasDasPlantas()).toBe(antes + 1));
    // A imagem é montada de novo e falha outra vez.
    await vi.waitFor(() => {
      fireEvent.error(screen.getByAltText("Planta: Térreo"));
      expect(screen.getByText(/Não foi possível mostrar a imagem/)).toBeInTheDocument();
    });
  }

  it("URL vencida: a primeira falha busca as plantas de novo sozinha, sem aviso (STC-1177)", async () => {
    vi.mocked(listarPlantas)
      .mockResolvedValueOnce([TERREO])
      .mockResolvedValue([{ ...TERREO, imagem: "/media/planta-10-nova.png" }]);
    vi.mocked(listarSalas).mockResolvedValue([]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    fireEvent.error(await screen.findByAltText("Planta: Térreo"));

    expect(screen.queryByText(/Não foi possível mostrar a imagem/)).not.toBeInTheDocument();
    await vi.waitFor(() =>
      expect(screen.getByAltText("Planta: Térreo")).toHaveAttribute(
        "src",
        "/media/planta-10-nova.png",
      ),
    );
    expect(screen.queryByText(/Não foi possível mostrar a imagem/)).not.toBeInTheDocument();
  });

  it("depois de carregar, uma falha nova volta a renovar sozinha (STC-1177)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    const imagem = await screen.findByAltText("Planta: Térreo");
    const antes = buscasDasPlantas();
    fireEvent.error(imagem);
    await vi.waitFor(() => expect(buscasDasPlantas()).toBe(antes + 1));
    fireEvent.load(screen.getByAltText("Planta: Térreo"));

    fireEvent.error(screen.getByAltText("Planta: Térreo"));
    await vi.waitFor(() => expect(buscasDasPlantas()).toBe(antes + 2));
    expect(screen.queryByText(/Não foi possível mostrar a imagem/)).not.toBeInTheDocument();
  });

  it("trocar de andar e voltar dá à planta uma nova renovação (STC-1177)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO, PRIMEIRO]);
    vi.mocked(listarSalas).mockResolvedValue([]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    const user = userEvent.setup();
    // Térreo: a primeira falha renova, e a imagem não chega a carregar.
    const antes = buscasDasPlantas();
    fireEvent.error(await screen.findByAltText("Planta: Térreo"));
    await vi.waitFor(() => expect(buscasDasPlantas()).toBe(antes + 1));
    // 1º andar também sem carregar (nenhuma imagem limpa a marca), e volta.
    await user.click(screen.getByRole("button", { name: "1º andar" }));
    await screen.findByAltText("Planta: 1º andar");
    await user.click(screen.getByRole("button", { name: "Térreo" }));

    fireEvent.error(await screen.findByAltText("Planta: Térreo"));
    await vi.waitFor(() => expect(buscasDasPlantas()).toBe(antes + 2));
    expect(screen.queryByText(/Não foi possível mostrar a imagem/)).not.toBeInTheDocument();
  });

  it("tentar de novo volta a mostrar a imagem mesmo com a mesma URL (terceira rodada do bot)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    await falharDuasVezes();
    await userEvent.setup().click(screen.getByRole("button", { name: "Tentar novamente" }));
    // Sem R2 a URL é a mesma: a imagem volta a ser pedida, sem o aviso.
    expect(await screen.findByAltText("Planta: Térreo")).toHaveAttribute("src", TERREO.imagem);
    expect(screen.queryByText(/Não foi possível mostrar a imagem/)).not.toBeInTheDocument();
  });

  it("imagem da planta que não carrega avisa e busca as plantas de novo (code review do bot)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    await falharDuasVezes();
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
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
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
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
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
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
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

  it("quem gere marca a sala com um toque no nome dela na planta (STC-1140)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    const copa = sala(3, "Copa");
    vi.mocked(listarSalas).mockResolvedValue([copa]);
    vi.mocked(marcarSalaNaPlanta).mockResolvedValue({ ...copa, planta: 10, rotulo: ROTULO });
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    await user.click(screen.getByRole("button", { name: "Marcar Copa" }));
    expect(screen.getByText(/Toque no nome de/)).toHaveTextContent("Copa");

    const camada = screen.getByTestId("camada-do-toque");
    const em = naTela(camada.parentElement!);
    fireEvent.click(camada, em(0.25, 0.4));

    await vi.waitFor(() =>
      expect(marcarSalaNaPlanta).toHaveBeenCalledWith(3, 10, { x: 0.25, y: 0.4 }),
    );
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith("Copa marcada na planta."));
    expect(screen.queryByTestId("camada-do-toque")).not.toBeInTheDocument();
  });

  it("marcação que falha: avisa e continua marcando a mesma sala", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    const copa = sala(3, "Copa");
    vi.mocked(listarSalas).mockResolvedValue([copa]);
    vi.mocked(marcarSalaNaPlanta).mockRejectedValue(new Error("Nenhum nome perto do toque."));
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    await user.click(screen.getByRole("button", { name: "Marcar Copa" }));
    const camada = screen.getByTestId("camada-do-toque");
    fireEvent.click(camada, naTela(camada.parentElement!)(0.25, 0.4));

    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(await screen.findByTestId("camada-do-toque")).toBeInTheDocument();
    expect(screen.getByText(/Toque no nome de/)).toHaveTextContent("Copa");
  });

  it("marcação que falha depois de concluir a edição não reabre a marcação", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    const copa = sala(3, "Copa");
    vi.mocked(listarSalas).mockResolvedValue([copa]);
    let falhar: (erro: Error) => void = () => {};
    vi.mocked(marcarSalaNaPlanta).mockReturnValue(new Promise((_, rejeitar) => (falhar = rejeitar)));
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    await user.click(screen.getByRole("button", { name: "Marcar Copa" }));
    const camada = screen.getByTestId("camada-do-toque");
    fireEvent.click(camada, naTela(camada.parentElement!)(0.25, 0.4));
    await user.click(screen.getByRole("button", { name: "Concluir edição" }));

    await act(async () => falhar(new Error("Nenhum nome perto do toque.")));
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.queryByTestId("camada-do-toque")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Editar planta" })).toBeInTheDocument();
  });

  it("acionada sem posição (leitor de tela): mostra a mira, anuncia onde está e o seguinte marca nela", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    const copa = sala(3, "Copa");
    vi.mocked(listarSalas).mockResolvedValue([copa]);
    vi.mocked(marcarSalaNaPlanta).mockResolvedValue({ ...copa, planta: 10, rotulo: ROTULO });
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    await user.click(screen.getByRole("button", { name: "Marcar Copa" }));
    const camada = screen.getByTestId("camada-do-toque");
    naTela(camada.parentElement!);
    naTela(screen.getByTestId("moldura-da-planta"));

    fireEvent.click(camada, { detail: 0 });
    expect(marcarSalaNaPlanta).not.toHaveBeenCalled();
    expect(screen.getByTestId("mira-do-teclado").style.left).toBe("50%");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Mira a 50% da largura e 50% da altura da planta. Enter marca Copa aí.",
    );

    fireEvent.click(camada, { detail: 0 });
    await vi.waitFor(() =>
      expect(marcarSalaNaPlanta).toHaveBeenCalledWith(3, 10, { x: 0.5, y: 0.5 }),
    );
  });

  it("sala marcada pelo nome com área antiga: só a pílula, sem o polígono", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Copa", { planta: 10, rotulo: ROTULO, area: AREA }),
    ]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    expect(await screen.findByTestId("sala-pelo-nome-1")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Copa:/ })).toHaveLength(1);
    expect(screen.queryByTestId("rotulo-1")).not.toBeInTheDocument();
  });

  it("pelo teclado: a mira começa no meio, as setas a movem e Enter marca", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    const copa = sala(3, "Copa");
    vi.mocked(listarSalas).mockResolvedValue([copa]);
    vi.mocked(marcarSalaNaPlanta).mockResolvedValue({ ...copa, planta: 10, rotulo: ROTULO });
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    await user.click(screen.getByRole("button", { name: "Marcar Copa" }));
    const camada = screen.getByTestId("camada-do-toque");
    naTela(camada.parentElement!);
    // A moldura mostra a planta inteira: a mira começa no meio dela.
    naTela(screen.getByTestId("moldura-da-planta"));
    // O foco veio do teclado (Tab): o jsdom não marca `:focus-visible`.
    const matches = camada.matches.bind(camada);
    vi.spyOn(camada, "matches").mockImplementation((seletor) =>
      seletor === ":focus-visible" ? true : matches(seletor),
    );

    act(() => camada.focus());
    const mira = screen.getByTestId("mira-do-teclado");
    expect(mira.style.left).toBe("50%");
    await user.keyboard("{ArrowRight}{ArrowRight}{Shift>}{ArrowDown}{/Shift}");
    const movida = screen.getByTestId("mira-do-teclado");
    expect(parseFloat(movida.style.left)).toBeCloseTo(52);
    expect(parseFloat(movida.style.top)).toBeCloseTo(55);
    await user.keyboard("{Enter}");

    await vi.waitFor(() =>
      expect(marcarSalaNaPlanta).toHaveBeenCalledWith(3, 10, { x: 0.52, y: 0.55 }),
    );
    expect(marcarSalaNaPlanta).toHaveBeenCalledTimes(1);
  });

  it("o clique do mouse não mostra a mira do teclado, e ela recomeça a cada sala", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    const copa = sala(3, "Copa");
    vi.mocked(listarSalas).mockResolvedValue([copa, sala(4, "DML")]);
    vi.mocked(marcarSalaNaPlanta).mockResolvedValue({ ...copa, planta: 10, rotulo: ROTULO });
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    await user.click(screen.getByRole("button", { name: "Marcar Copa" }));
    const camada = screen.getByTestId("camada-do-toque");
    // Foco do clique (não do teclado).
    act(() => camada.focus());
    expect(screen.queryByTestId("mira-do-teclado")).not.toBeInTheDocument();
    fireEvent.click(camada, naTela(camada.parentElement!)(0.25, 0.4));
    await vi.waitFor(() => expect(marcarSalaNaPlanta).toHaveBeenCalled());
    await user.click(await screen.findByRole("button", { name: "Marcar DML" }));
    expect(screen.queryByTestId("mira-do-teclado")).not.toBeInTheDocument();
  });

  it("toque na borda da planta vai dentro dela", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    const copa = sala(3, "Copa");
    vi.mocked(listarSalas).mockResolvedValue([copa]);
    vi.mocked(marcarSalaNaPlanta).mockResolvedValue({ ...copa, planta: 10, rotulo: ROTULO });
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    await user.click(screen.getByRole("button", { name: "Marcar Copa" }));
    const camada = screen.getByTestId("camada-do-toque");
    fireEvent.click(camada, naTela(camada.parentElement!)(1.002, -0.001));
    await vi.waitFor(() =>
      expect(marcarSalaNaPlanta).toHaveBeenCalledWith(3, 10, { x: 1, y: 0 }),
    );
  });

  it("toque que o backend recusa avisa, e a sala segue fora da planta", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([sala(3, "Copa")]);
    vi.mocked(marcarSalaNaPlanta).mockRejectedValue(new Error("falhou"));
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    await user.click(screen.getByRole("button", { name: "Marcar Copa" }));
    const camada = screen.getByTestId("camada-do-toque");
    fireEvent.click(camada, naTela(camada.parentElement!)(0.5, 0.5));
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled());
  });

  it("Esc cancela a marcação sem enviar nada", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([sala(3, "Copa")]);
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    await user.click(screen.getByRole("button", { name: "Marcar Copa" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("camada-do-toque")).not.toBeInTheDocument();
    expect(marcarSalaNaPlanta).not.toHaveBeenCalled();
  });

  it("Marcar na planta da sala nova abre o Editar planta já marcando ela (STC-1113)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    const nova = sala(6, "Consultório 2");
    vi.mocked(listarSalas).mockResolvedValue([nova]);
    vi.mocked(marcarSalaNaPlanta).mockResolvedValue({ ...nova, planta: 10, rotulo: ROTULO });
    renderizar({}, nova);

    expect(await screen.findByRole("button", { name: "Concluir edição" })).toBeInTheDocument();
    expect(screen.getByText(/Toque no nome de/)).toHaveTextContent("Consultório 2");
    const camada = screen.getByTestId("camada-do-toque");
    fireEvent.click(camada, naTela(camada.parentElement!)(0.25, 0.4));
    await vi.waitFor(() =>
      expect(marcarSalaNaPlanta).toHaveBeenCalledWith(6, 10, { x: 0.25, y: 0.4 }),
    );
  });

  it("quem só vê a unidade não entra em edição pelo atalho", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    const nova = sala(6, "Consultório 2");
    vi.mocked(listarSalas).mockResolvedValue([nova]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false }, nova);
    await screen.findByTestId("camada-do-toque").catch(() => null);
    expect(screen.queryByRole("button", { name: "Concluir edição" })).not.toBeInTheDocument();
  });

  it("sala marcada pelo nome: destaque sobre o nome, na cor da situação, e clicar abre o painel", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Copa", { planta: 10, rotulo: ROTULO, situacao: "ocorrencia_aberta" }),
      // Marcada antes por área: continua no polígono.
      sala(2, "Recepção", { planta: 10, area: deslocada(0.4), situacao: "conforme" }),
    ]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });

    const copa = await screen.findByRole("button", { name: "Copa: Ocorrência aberta" });
    expect(copa.tagName).toBe("BUTTON");
    expect(copa.getAttribute("class")).toContain("bg-red-300");
    // O nome da sala escrito na pílula.
    expect(copa).toHaveTextContent("Copa");
    // No centro do nome, do tamanho dele, com a área mínima de toque.
    expect(copa.style.left).toBe("25%");
    expect(copa.style.top).toBe("40%");
    // A área de toque, invisível e numa camada abaixo dos destaques: no
    // mínimo 24 px com o mouse e 40 px no toque; tocar nela abre a sala.
    const toque = screen.getByTestId("toque-1");
    expect(toque.getAttribute("class")).toContain("min-w-6");
    expect(toque.getAttribute("class")).toContain("pointer-coarse:min-w-10");
    expect(toque.compareDocumentPosition(copa) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("button", { name: "Recepção: Conforme" }).tagName).toBe("polygon");

    await userEvent.setup().click(copa);
    const painel = await screen.findByRole("dialog");
    expect(within(painel).getByText("Copa")).toBeInTheDocument();
  });

  it("sala só com o ponto colorido: sem máscara, o nome escrito na planta continua à vista", async () => {
    // Com a medida da tela, as salas coladas ficam sem espaço para o nome.
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private aviso: () => void) {}
        observe(elemento: HTMLElement) {
          Object.defineProperty(elemento, "offsetWidth", { value: 800, configurable: true });
          Object.defineProperty(elemento, "offsetHeight", { value: 600, configurable: true });
          this.aviso();
        }
        disconnect() {}
      },
    );
    try {
      const colado = { y: 0.4, largura: 0.01, altura: 0.01 };
      vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
      vi.mocked(listarSalas).mockResolvedValue([
        sala(1, "Exame clínico 1", { planta: 10, rotulo: { x: 0.5, ...colado } }),
        sala(2, "Exame clínico 2", { planta: 10, rotulo: { x: 0.505, ...colado } }),
        sala(3, "Copa", { planta: 10, rotulo: ROTULO }),
      ]);
      renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });

      // Antes da medida, todas levam o nome: espera as coladas virarem ponto.
      await vi.waitFor(() =>
        expect(screen.getByTestId("sala-pelo-nome-1")).not.toHaveAttribute("data-com-nome"),
      );
      // A sala com espaço continua com o nome e a máscara.
      expect(screen.getByTestId("mascara-3")).toBeInTheDocument();
      for (const id of [1, 2]) {
        expect(screen.getByTestId(`sala-pelo-nome-${id}`)).not.toHaveAttribute("data-com-nome");
        expect(screen.queryByTestId(`mascara-${id}`)).not.toBeInTheDocument();
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("com o rótulo inteiro, a máscara cobre o nome, o número e a área escritos", async () => {
    const inteiro = { x: 0.24, y: 0.41, largura: 0.1, altura: 0.05 };
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Copa", { planta: 10, rotulo: ROTULO, rotulo_inteiro: inteiro }),
    ]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });

    const mascara = await screen.findByTestId("mascara-1");
    expect(mascara.style).toMatchObject({
      left: `${inteiro.x * 100}%`,
      top: `${inteiro.y * 100}%`,
      width: `${inteiro.largura * 100}%`,
      height: `${inteiro.altura * 100}%`,
    });
    // A pílula continua no centro do nome.
    expect(screen.getByTestId("sala-pelo-nome-1").style.left).toBe(`${ROTULO.x * 100}%`);
  });

  it("sala com o nome na pílula: o nome escrito na planta fica coberto; área desenhada, não", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Copa", { planta: 10, rotulo: ROTULO }),
      sala(2, "Recepção", { planta: 10, area: deslocada(0.4) }),
    ]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });

    const copa = await screen.findByTestId("sala-pelo-nome-1");
    expect(copa).toHaveAttribute("data-com-nome");
    const mascara = screen.getByTestId("mascara-1");
    // Do tamanho do nome escrito, em % da planta: acompanha o zoom.
    expect(mascara.style).toMatchObject({
      left: `${ROTULO.x * 100}%`,
      top: `${ROTULO.y * 100}%`,
      width: `${ROTULO.largura * 100}%`,
      height: `${ROTULO.altura * 100}%`,
    });
    expect(mascara.getAttribute("class")).toContain("bg-white");
    // Abaixo da pílula e do desenho da sala marcada por área ao lado.
    expect(mascara.compareDocumentPosition(copa) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const recepcao = screen.getByRole("button", { name: /^Recepção:/ });
    expect(mascara.compareDocumentPosition(recepcao) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      mascara.compareDocumentPosition(screen.getByTestId("rotulo-2")) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByTestId("mascara-2")).not.toBeInTheDocument();
  });

  it("salas lado a lado: a folga do toque abre a sala do nome mais perto, não a de cima", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    // Duas salas de exame coladas: as áreas de toque se sobrepõem.
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Exame 1", { planta: 10, rotulo: { x: 0.5, y: 0.4, largura: 0.01, altura: 0.01 } }),
      sala(2, "Exame 2", { planta: 10, rotulo: { x: 0.52, y: 0.4, largura: 0.01, altura: 0.01 } }),
    ]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    // O toque cai na área da Exame 2 (desenhada por último), mais perto da 1.
    const toque = await screen.findByTestId("toque-2");
    const em = naTela(toque.parentElement!);
    fireEvent.click(toque, em(0.505, 0.4));
    expect(within(await screen.findByRole("dialog")).getByText("Exame 1")).toBeInTheDocument();
  });

  it("tocar na folga em volta do nome pequeno também abre a sala", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([sala(1, "DML", { planta: 10, rotulo: ROTULO })]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    await userEvent.setup().click(await screen.findByTestId("toque-1"));
    expect(within(await screen.findByRole("dialog")).getByText("DML")).toBeInTheDocument();
  });

  it("sala marcada pelo nome leva o número no roteiro e o selo da ronda", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Copa", { planta: 10, rotulo: ROTULO, ordem: 0 }),
    ]);
    const emAndamento = {
      id: 5,
      unidade: 1,
      unidade_nome: "Niterói",
      origem: "programada",
      situacao: "em_andamento",
      data_prevista: "2026-11-17",
      data_prevista_original: null,
      remarcada: false,
      responsavel: { tipo: "usuario", id: 9, nome: "Técnico" },
      inicio: "2026-11-17T11:12:00Z",
      fim: null,
      salas_total: 1,
      salas_finalizadas: 0,
      salas_duracao_suspeita: null,
      ocorrencias_abertas: 0,
      ocorrencias_aguardando_validacao: 0,
      validada_por: null,
      validada_em: null,
      itens_divergentes: 0,
      pode_validar: false,
      pode_gerir: true,
    } satisfies Ronda;
    vi.mocked(listarRondasDoDia).mockResolvedValue([emAndamento]);
    vi.mocked(buscarRonda).mockResolvedValue({
      ...emAndamento,
      historico: [],
      card: null,
      salas: [salaDaRonda(1, "Copa", "em_inspecao")],
    });
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });

    expect(
      await screen.findByRole("button", {
        name: "Copa: Sem inspeção há 30 dias; ronda de hoje: Em inspeção",
      }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("posicao-1")).toHaveTextContent("1");
    expect(screen.getByText("Em inspeção")).toBeInTheDocument();
  });

  it("editando, a sala pelo nome fica tracejada e sem clique; marcando de novo, ela some do caminho", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([sala(1, "Copa", { planta: 10, rotulo: ROTULO })]);
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    const destaque = screen.getByTestId("sala-pelo-nome-1");
    expect(destaque.getAttribute("class")).toContain("pointer-events-none");
    // Fora do foco e do Tab da planta expandida.
    expect(destaque).toBeDisabled();
    // Sem a área de toque: o toque é para marcar.
    expect(screen.queryByTestId("toque-1")).not.toBeInTheDocument();
    expect(destaque.getAttribute("class")).toContain("border-dashed");

    await user.click(screen.getByRole("button", { name: "Ações de Copa" }));
    await user.click(await screen.findByRole("menuitem", { name: "Marcar de novo" }));
    expect(screen.getByTestId("sala-pelo-nome-1").getAttribute("class")).toContain("opacity-20");
    expect(screen.getByTestId("camada-do-toque")).toBeInTheDocument();
    // Marcando de novo, o nome escrito na planta volta a aparecer, para o toque.
    expect(screen.queryByTestId("mascara-1")).not.toBeInTheDocument();
  });

  it("o foco do teclado na sala pelo nome mostra o nome sob ela", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([sala(1, "Copa", { planta: 10, rotulo: ROTULO })]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    const copa = await screen.findByRole("button", { name: "Copa: Sem inspeção há 30 dias" });
    act(() => copa.focus());
    const balao = screen.getByTestId("nome-da-sala-apontada");
    expect(balao).toHaveTextContent("Copa");
    expect(balao.style.left).toBe("25%");
  });

  it("o mouse sobre a sala pelo nome: cresce, fica por cima e ganha o halo na cor da situação", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([sala(1, "Copa", { planta: 10, rotulo: ROTULO })]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    const copa = await screen.findByRole("button", { name: "Copa: Sem inspeção há 30 dias" });
    expect(copa).not.toHaveClass("ring-slate-600/40");
    act(() => copa.focus());
    expect(copa).toHaveClass("z-10", "ring-3", "ring-slate-600/40");
    expect(copa).not.toHaveClass("ring-white");
    expect(copa.className).toMatch(/scale-1(05|15)/);
  });

  it("o nome da sala fica translúcido na planta e sólido quando apontado (STC-1180)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([sala(1, "Copa", { planta: 10, rotulo: ROTULO })]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    const copa = await screen.findByRole("button", { name: "Copa: Sem inspeção há 30 dias" });
    expect(copa).toHaveClass("bg-white/45", "border-slate-400/40");
    act(() => copa.focus());
    expect(copa).toHaveClass("bg-white", "border-slate-400");
    expect(copa).not.toHaveClass("bg-white/45");
  });

    it("sala dentro de outra fica por cima, mesmo vindo antes no nome", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    const suite = {
      pontos: [
        { x: 0.1, y: 0.1 },
        { x: 0.6, y: 0.1 },
        { x: 0.6, y: 0.6 },
        { x: 0.1, y: 0.6 },
      ],
    };
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Banheiro", { planta: 10, area: AREA }),
      sala(2, "Consultório 1", { planta: 10, area: suite }),
    ]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    await screen.findByRole("button", { name: /^Banheiro/ });
    // No SVG, o que vem depois fica por cima: a maior primeiro.
    const ordem = [...document.querySelectorAll("polygon")].map((area) =>
      area.getAttribute("aria-label"),
    );
    expect(ordem).toEqual([
      "Consultório 1: Sem inspeção há 30 dias",
      "Banheiro: Sem inspeção há 30 dias",
    ]);
  });

  it("sala em L aparece com o formato exato", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Expurgo", { planta: 10, area: { pontos: EM_L } }),
    ]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    // O clique vale só dentro do polígono (o navegador acerta pela forma).
    expect(await screen.findByRole("button", { name: /^Expurgo/ })).toHaveAttribute(
      "points",
      "100,50 300,50 300,150 500,150 500,250 100,250",
    );
  });

  it("editar mostra a instrução, a coluna vazia e o andar com renomear e remover à vista", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([sala(3, "Copa")]);
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    expect(
      screen.getByText(/Escolha uma sala e toque no nome dela na planta\./),
    ).toBeInTheDocument();
    expect(screen.getByText("Nenhuma sala marcada ainda.")).toBeInTheDocument();
    // Renomear e remover à vista, ao lado do nome do andar; remover confirma.
    await user.click(screen.getByRole("button", { name: "Renomear o andar Térreo" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("Renomear andar");
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await user.click(screen.getByRole("button", { name: "Remover a planta do Térreo" }));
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
    // Marcar de novo e Tirar da planta ficam no menu da sala.
    await user.click(screen.getByRole("button", { name: "Ações de Consultório 1" }));
    await user.click(await screen.findByRole("menuitem", { name: "Tirar da planta" }));
    expect(desenharSala).toHaveBeenCalledWith(1, null, null);
  });

  it("com muitas salas, a lista ao lado da planta tem busca, sem acento", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    const nomes = ["Copa", "Recepção", "Expurgo", "Almoxarifado", "Raio X", "Ultrassom", "DML"];
    vi.mocked(listarSalas).mockResolvedValue([
      ...nomes.map((nome, indice) => sala(indice + 1, nome)),
      sala(20, "Consultório 1", { planta: 10, area: AREA }),
    ]);
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    const lista = screen.getByRole("complementary", { name: "Salas da planta" });

    await user.type(within(lista).getByRole("searchbox", { name: "Buscar sala" }), "recepcao");
    expect(within(lista).getByRole("button", { name: "Marcar Recepção" })).toBeInTheDocument();
    expect(within(lista).queryByRole("button", { name: "Marcar Copa" })).not.toBeInTheDocument();
    // Nenhuma marcada com esse nome: a seção diz, sem sumir.
    expect(within(lista).getByText("Nenhuma sala com esse nome.")).toBeInTheDocument();
  });

  it("poucas salas: sem busca; apontar a sala marcada destaca a área dela na planta", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Consultório 1", { planta: 10, area: AREA }),
    ]);
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Editar planta" }));
    expect(screen.queryByRole("searchbox", { name: "Buscar sala" })).not.toBeInTheDocument();

    const area = document.querySelector("polygon")!;
    expect(area.classList.contains("stroke-secondary")).toBe(false);
    await user.hover(screen.getByText("Consultório 1", { selector: "span[title]" }));
    expect(area.classList.contains("stroke-secondary")).toBe(true);
    const lista = screen.getByRole("complementary", { name: "Salas da planta" });
    await user.unhover(lista.querySelector("ul")!);
    expect(area.classList.contains("stroke-secondary")).toBe(false);

    // Redesenhar pelo menu tira a linha da lista sem avisar que o foco saiu:
    // a sala não volta destacada depois de marcada de novo.
    act(() => screen.getByRole("button", { name: "Ações de Consultório 1" }).focus());
    expect(area.classList.contains("stroke-secondary")).toBe(true);
    await user.click(screen.getByRole("button", { name: "Ações de Consultório 1" }));
    await user.click(await screen.findByRole("menuitem", { name: "Marcar de novo" }));
    await user.keyboard("{Escape}");
    expect(document.querySelector("polygon")!.classList.contains("stroke-secondary")).toBe(false);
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
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    expect(await screen.findByText("A unidade ainda não tem planta.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar planta" })).not.toBeInTheDocument();
  });

  it("a Arquitetura, que não gere, é convidada a enviar a planta (STC-1270)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([]);
    vi.mocked(listarSalas).mockResolvedValue([]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: true });
    expect(await screen.findByRole("button", { name: "Enviar planta" })).toBeInTheDocument();
  });

  it("a Arquitetura, que não gere, edita a planta que existe (STC-1270)", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: true });
    expect(await screen.findByRole("button", { name: "Editar planta" })).toBeInTheDocument();
  });

  it("em 100% a planta cabe inteira na moldura, pela largura ou pela altura", async () => {
    // A moldura livre mede 800 x 600 px; a planta deixa 8 px de folga de
    // cada lado para as bolinhas dos cantos (784 x 584).
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private aviso: () => void) {}
        observe(elemento: HTMLElement) {
          Object.defineProperty(elemento, "offsetWidth", { value: 800, configurable: true });
          Object.defineProperty(elemento, "offsetHeight", { value: 600, configurable: true });
          // A barra de rolagem (do zoom) ocupa espaço dentro da moldura, mas
          // não muda a medida da planta.
          Object.defineProperty(elemento, "clientWidth", { value: 785, configurable: true });
          Object.defineProperty(elemento, "clientHeight", { value: 585, configurable: true });
          this.aviso();
        }
        disconnect() {}
      },
    );
    try {
      const alta = { ...planta(12, "Anexo", 2), largura: 500, altura: 1000 };
      vi.mocked(listarPlantas).mockResolvedValue([TERREO, alta]);
      vi.mocked(listarSalas).mockResolvedValue([]);
      renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
      const user = userEvent.setup();

      // Mais larga que alta (1000 x 500): a largura manda.
      const larga = await screen.findByAltText("Planta: Térreo");
      await vi.waitFor(() =>
        expect(larga.parentElement).toHaveStyle({ width: "784px", height: "392px" }),
      );
      // O zoom cresce de 10 em 10% a partir do tamanho que cabe.
      await user.click(screen.getByRole("button", { name: "Aumentar o zoom" }));
      expect(screen.getByText("110%")).toBeInTheDocument();
      expect(larga.parentElement).toHaveStyle({ width: "862px", height: "431px" });
      await user.click(screen.getByRole("button", { name: "Aumentar o zoom" }));
      expect(screen.getByText("120%")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Diminuir o zoom" }));
      await user.click(screen.getByRole("button", { name: "Diminuir o zoom" }));
      expect(screen.getByText("100%")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Diminuir o zoom" })).toBeDisabled();

      // Mais alta que larga (500 x 1000): a altura manda.
      await user.click(screen.getByRole("button", { name: "Anexo" }));
      expect(screen.getByAltText("Planta: Anexo").parentElement).toHaveStyle({
        width: "292px",
        height: "584px",
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("sala âmbar (não conforme sem ocorrência aberta) leva o \"!\"", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Copa", { planta: 10, area: AREA, situacao: "nao_conforme" }),
      sala(2, "Recepção", { planta: 10, area: deslocada(0.4), situacao: "conforme" }),
    ]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    await screen.findByRole("button", { name: /^Copa/ });
    // O "!" é um ícone (SVG) no nome da sala.
    expect(screen.getByTestId("rotulo-1").querySelector("svg")).not.toBeNull();
    expect(screen.getByTestId("rotulo-2").querySelector("svg")).toBeNull();
  });

  it("ronda em andamento: a faixa com o andamento e o selo de cada sala", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([
      sala(1, "Copa", { planta: 10, area: AREA }),
      sala(2, "Recepção", { planta: 10, area: deslocada(0.4) }),
      sala(3, "Expurgo", { planta: 10, area: deslocada(0.6) }),
    ]);
    const emAndamento: Ronda = {
      id: 5,
      unidade: 1,
      unidade_nome: "Niterói",
      origem: "programada",
      situacao: "em_andamento",
      data_prevista: "2026-11-17",
      data_prevista_original: null,
      remarcada: false,
      responsavel: { tipo: "usuario", id: 9, nome: "Técnico" },
      inicio: "2026-11-17T11:12:00Z",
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
      pode_gerir: true,
    };
    const detalhe: RondaDetalhe = {
      ...emAndamento,
      historico: [],
      card: null,
      salas: [
        salaDaRonda(1, "Copa", "finalizada"),
        salaDaRonda(2, "Recepção", "em_inspecao"),
        salaDaRonda(3, "Expurgo", "pendente"),
      ],
    };
    vi.mocked(listarRondasDoDia).mockResolvedValue([emAndamento]);
    vi.mocked(buscarRonda).mockResolvedValue(detalhe);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });

    const faixa = await screen.findByRole("status");
    expect(faixa).toHaveTextContent(/Ronda em andamento/);
    expect(faixa).toHaveTextContent(/1 de 3 salas/);
    expect(faixa).toHaveTextContent(/desde \d{2}:\d{2}/);
    await vi.waitFor(() =>
      expect(within(screen.getByTestId("rotulo-1")).getByText("Finalizada")).toBeInTheDocument(),
    );
    expect(within(screen.getByTestId("rotulo-2")).getByText("Em inspeção")).toBeInTheDocument();
    expect(within(screen.getByTestId("rotulo-3")).getByText("Pendente")).toBeInTheDocument();
    // A cor da situação geral continua: o selo vai junto no nome acessível.
    expect(
      screen.getByRole("button", {
        name: "Recepção: Sem inspeção há 30 dias; ronda de hoje: Em inspeção",
      }),
    ).toBeInTheDocument();
  });

  it("sem ronda em andamento, nem faixa nem selos", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([sala(1, "Copa", { planta: 10, area: AREA })]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    await screen.findByRole("button", { name: "Copa: Sem inspeção há 30 dias" });
    expect(screen.queryByText(/Ronda em andamento/)).not.toBeInTheDocument();
    expect(buscarRonda).not.toHaveBeenCalled();
  });

  it("a dica de clicar na sala aparece com salas na planta e some no Editar planta", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([sala(1, "Copa", { planta: 10, area: AREA })]);
    renderizar();
    expect(await screen.findByText("Clique numa sala para ver os detalhes.")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Editar planta" }));
    expect(screen.queryByText("Clique numa sala para ver os detalhes.")).not.toBeInTheDocument();
  });

  it("com planta, quem só vê não tem o botão Editar planta", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
    vi.mocked(listarSalas).mockResolvedValue([sala(1, "Copa")]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    await screen.findByAltText("Planta: Térreo");
    expect(screen.queryByRole("button", { name: "Editar planta" })).not.toBeInTheDocument();
    expect(screen.getByText(/1 sala ainda não está na planta\./)).toBeInTheDocument();
  });

  describe("STC-1124", () => {
    async function comDuasSalas() {
      vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
      vi.mocked(listarSalas).mockResolvedValue([
        sala(1, "Consultório 1", { planta: 10, area: AREA, situacao: "ocorrencia_aberta" }),
        sala(2, "Recepção", { planta: 10, area: deslocada(0.4), situacao: "conforme" }),
      ]);
      renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
      return screen.findByRole("button", { name: "Consultório 1: Ocorrência aberta" });
    }

    it("passar o mouse destaca a sala e mostra o nome junto do ponteiro; sair tira", async () => {
      const consultorio = await comDuasSalas();
      const em = naTela(consultorio.closest("svg")!.parentElement!);
      fireEvent.pointerMove(consultorio, { ...em(0.2, 0.2), pointerType: "mouse" });
      expect(consultorio.getAttribute("class")).toContain("fill-red-500/55");
      const nome = screen.getByTestId("nome-da-sala-apontada");
      expect(nome).toHaveTextContent("Consultório 1");
      expect(nome).toHaveTextContent("Ocorrência aberta");
      expect(nome).toHaveTextContent("Clique para ver os detalhes");
      expect(nome).toHaveStyle({ left: "20%", top: "20%" });
      // Andando dentro da mesma sala, o balão acompanha o mouse.
      fireEvent.pointerMove(consultorio, { ...em(0.3, 0.25), pointerType: "mouse" });
      expect(screen.getByTestId("nome-da-sala-apontada")).toHaveStyle({ left: "30%", top: "25%" });
      // A outra sala continua normal.
      expect(
        screen.getByRole("button", { name: "Recepção: Conforme" }).getAttribute("class"),
      ).not.toContain("fill-emerald-500/50");

      fireEvent.pointerLeave(consultorio);
      expect(screen.queryByTestId("nome-da-sala-apontada")).not.toBeInTheDocument();
      expect(consultorio.getAttribute("class")).not.toContain("fill-red-500/55");

      // No toque não há "passar por cima": o toque abre a sala direto.
      fireEvent.pointerMove(consultorio, { ...em(0.2, 0.2), pointerType: "touch" });
      expect(screen.queryByTestId("nome-da-sala-apontada")).not.toBeInTheDocument();
    });

    it("o foco que vem do toque não liga o balão (code review do bot)", async () => {
      const consultorio = await comDuasSalas();
      // Toque real: pointerdown e pointerup, depois o foco e o clique.
      fireEvent.pointerDown(consultorio, { pointerType: "touch" });
      fireEvent.pointerUp(consultorio, { pointerType: "touch" });
      act(() => consultorio.focus());
      expect(screen.queryByTestId("nome-da-sala-apontada")).not.toBeInTheDocument();
      expect(consultorio.getAttribute("class")).not.toContain("fill-red-500/55");
      // Depois do clique, o foco pelo teclado volta a mostrar o balão.
      fireEvent.click(consultorio);
      fireEvent.keyDown(document.activeElement!, { key: "Escape" });
      act(() => consultorio.blur());
      act(() => consultorio.focus());
      expect(screen.getByTestId("nome-da-sala-apontada")).toHaveTextContent(
        "Enter para ver os detalhes",
      );
    });

    it("o foco do teclado destaca do mesmo jeito, com o nome sob o rótulo", async () => {
      const consultorio = await comDuasSalas();
      act(() => consultorio.focus());
      expect(consultorio.getAttribute("class")).toContain("fill-red-500/55");
      expect(screen.getByTestId("nome-da-sala-apontada")).toHaveTextContent(
        "Enter para ver os detalhes",
      );
      act(() => consultorio.blur());
      expect(screen.queryByTestId("nome-da-sala-apontada")).not.toBeInTheDocument();
    });

    it("editando a planta, passar o mouse não destaca nem mostra o nome", async () => {
      vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
      vi.mocked(listarSalas).mockResolvedValue([sala(1, "Copa", { planta: 10, area: AREA })]);
      renderizar();
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: "Editar planta" }));
      const poligono = document.querySelector("polygon")!;
      fireEvent.pointerMove(poligono, { clientX: 200, clientY: 100, pointerType: "mouse" });
      expect(screen.queryByTestId("nome-da-sala-apontada")).not.toBeInTheDocument();
    });

    it("Expandir cobre a janela; Esc com o painel da sala aberto fecha só o painel", async () => {
      const consultorio = await comDuasSalas();
      const user = userEvent.setup();
      await user.click(screen.getByRole("button", { name: "Expandir a planta" }));
      const expandida = screen.getByRole("dialog", { name: "Planta expandida: Térreo" });
      expect(expandida).toHaveClass("fixed", "inset-0");
      expect(screen.getByRole("button", { name: "Recolher a planta" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      // A sala abre por cima da planta expandida, e o Esc fecha só ela.
      await user.click(consultorio);
      const painel = () =>
        screen.queryAllByRole("dialog").find((dialogo) => !dialogo.getAttribute("aria-label")?.startsWith("Planta expandida"));
      await vi.waitFor(() => expect(painel()).toHaveTextContent("Consultório 1"));
      await user.keyboard("{Escape}");
      await vi.waitFor(() => expect(painel()).toBeUndefined());
      expect(screen.getByRole("dialog", { name: "Planta expandida: Térreo" })).toBeInTheDocument();

      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog", { name: /Planta expandida/ })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Expandir a planta" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    });

    it("Recolher pelo botão volta ao tamanho da página", async () => {
      await comDuasSalas();
      const user = userEvent.setup();
      await user.click(screen.getByRole("button", { name: "Expandir a planta" }));
      await user.click(screen.getByRole("button", { name: "Recolher a planta" }));
      expect(screen.queryByRole("dialog", { name: /Planta expandida/ })).not.toBeInTheDocument();
    });

    it("planta com vetor: o SVG fica por cima da imagem; se não carregar, fica a imagem", async () => {
      vi.mocked(listarPlantas).mockResolvedValue([{ ...TERREO, svg: "/media/planta-10.svg" }]);
      vi.mocked(listarSalas).mockResolvedValue([]);
      renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
      const vetor = await screen.findByTestId("planta-em-vetor");
      expect(vetor).toHaveAttribute("src", "/media/planta-10.svg");
      expect(screen.getByAltText("Planta: Térreo")).toBeInTheDocument();
      fireEvent.error(vetor);
      expect(screen.queryByTestId("planta-em-vetor")).not.toBeInTheDocument();
      expect(screen.getByAltText("Planta: Térreo")).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("SVG com URL vencida: busca as URLs de novo e carrega o novo; a falha seguida não busca mais (STC-1177)", async () => {
      vi.mocked(listarPlantas)
        .mockResolvedValueOnce([{ ...TERREO, svg: "/media/planta-10.svg" }])
        .mockResolvedValue([{ ...TERREO, svg: "/media/planta-10-nova.svg" }]);
      vi.mocked(listarSalas).mockResolvedValue([]);
      renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
      const vetor = await screen.findByTestId("planta-em-vetor");
      const antes = vi.mocked(listarPlantas).mock.calls.length;
      fireEvent.error(vetor);

      const novo = await screen.findByTestId("planta-em-vetor");
      expect(novo).toHaveAttribute("src", "/media/planta-10-nova.svg");
      expect(vi.mocked(listarPlantas).mock.calls.length).toBe(antes + 1);
      fireEvent.error(novo);
      expect(screen.queryByTestId("planta-em-vetor")).not.toBeInTheDocument();
      expect(vi.mocked(listarPlantas).mock.calls.length).toBe(antes + 1);
      expect(screen.getByAltText("Planta: Térreo")).toBeInTheDocument();
    });

    it("renovação sem rede: sem erro solto, e a falha seguida mostra o aviso (STC-1177)", async () => {
      vi.mocked(listarPlantas)
        .mockResolvedValueOnce([TERREO])
        .mockRejectedValue(new Error("sem rede"));
      vi.mocked(listarSalas).mockResolvedValue([]);
      renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
      const antes = vi.mocked(listarPlantas).mock.calls.length;
      fireEvent.error(await screen.findByAltText("Planta: Térreo"));
      await vi.waitFor(() => expect(vi.mocked(listarPlantas).mock.calls.length).toBe(antes + 1));
      // A imagem é montada de novo depois da busca que falhou, e falha outra vez.
      await vi.waitFor(() => {
        fireEvent.error(screen.getByAltText("Planta: Térreo"));
        expect(screen.getByText(/Não foi possível mostrar a imagem/)).toBeInTheDocument();
      });
    });

    it("planta sem vetor: só a imagem", async () => {
      vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
      vi.mocked(listarSalas).mockResolvedValue([]);
      renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
      await screen.findByAltText("Planta: Térreo");
      expect(screen.queryByTestId("planta-em-vetor")).not.toBeInTheDocument();
    });

    it("planta pequena enviada: o aviso do servidor aparece", async () => {
      vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
      vi.mocked(listarSalas).mockResolvedValue([]);
      const aviso = "A planta é pequena e vai ficar borrada no zoom. Se puder, envie o PDF.";
      vi.mocked(enviarPlanta).mockResolvedValue({ ...PRIMEIRO, aviso });
      renderizar();
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: "Editar planta" }));
      await user.click(screen.getByRole("button", { name: "Enviar planta de outro andar" }));
      await user.upload(
        screen.getByLabelText("Arquivo"),
        new File(["x"], "planta.png", { type: "image/png" }),
      );
      await user.click(screen.getByRole("button", { name: "Enviar" }));
      await vi.waitFor(() =>
        expect(toast.warning).toHaveBeenCalledWith(aviso, expect.objectContaining({ duration: 10_000 })),
      );
    });

    it("expandida, o Tab circula dentro da planta e não vai para o que fica atrás", async () => {
      await comDuasSalas();
      const user = userEvent.setup();
      await user.click(screen.getByRole("button", { name: "Expandir a planta" }));
      const expandida = screen.getByRole("dialog", { name: "Planta expandida: Térreo" });
      expect(expandida).toHaveAttribute("aria-modal", "true");
      const recolher = screen.getByRole("button", { name: "Recolher a planta" });
      expect(recolher).toHaveFocus();
      // Do primeiro, Shift+Tab vai para o último de dentro; do último, Tab volta ao primeiro.
      await user.tab({ shift: true });
      expect(expandida).toContainElement(document.activeElement as HTMLElement);
      expect(document.activeElement).not.toBe(recolher);
      await user.tab();
      expect(recolher).toHaveFocus();
    });

    it("o clique numa sala não troca o balão do mouse pelo do teclado", async () => {
      const consultorio = await comDuasSalas();
      const em = naTela(consultorio.closest("svg")!.parentElement!);
      fireEvent.pointerMove(consultorio, { ...em(0.2, 0.2), pointerType: "mouse" });
      act(() => consultorio.focus());
      expect(screen.getByTestId("nome-da-sala-apontada")).toHaveTextContent(
        "Clique para ver os detalhes",
      );
    });

    it("o vetor só aparece depois de carregado: até lá, a imagem", async () => {
      vi.mocked(listarPlantas).mockResolvedValue([{ ...TERREO, svg: "/media/planta-10.svg" }]);
      vi.mocked(listarSalas).mockResolvedValue([]);
      renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
      const vetor = await screen.findByTestId("planta-em-vetor");
      expect(vetor).toHaveClass("opacity-0");
      fireEvent.load(vetor);
      expect(vetor).not.toHaveClass("opacity-0");
    });

    it("remover a última planta com a tela expandida recolhe", async () => {
      vi.mocked(listarPlantas).mockResolvedValue([TERREO]);
      vi.mocked(listarSalas).mockResolvedValue([]);
      vi.mocked(removerPlanta).mockImplementation(async () => {
        vi.mocked(listarPlantas).mockResolvedValue([]);
      });
      renderizar();
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: "Expandir a planta" }));
      await user.click(screen.getByRole("button", { name: "Editar planta" }));
      await user.click(screen.getByRole("button", { name: "Remover a planta do Térreo" }));
      await user.click(await screen.findByRole("button", { name: "Remover" }));
      expect(await screen.findByText("A unidade ainda não tem planta.")).toBeInTheDocument();

      // A planta nova aparece no tamanho da página.
      vi.mocked(listarPlantas).mockResolvedValue([PRIMEIRO]);
      vi.mocked(enviarPlanta).mockResolvedValue(PRIMEIRO);
      await user.click(screen.getByRole("button", { name: "Enviar planta" }));
      await user.upload(
        screen.getByLabelText("Arquivo"),
        new File(["x"], "planta.png", { type: "image/png" }),
      );
      await user.click(screen.getByRole("button", { name: "Enviar" }));
      // Planta em imagem: as salas são marcadas à mão, agora ou depois (STC-1138).
      await user.click(await screen.findByRole("button", { name: "Depois" }));
      expect(await screen.findByRole("button", { name: "Expandir a planta" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      expect(screen.queryByRole("dialog", { name: /Planta expandida/ })).not.toBeInTheDocument();
    });
  });

  describe("nome na pílula da sala marcada pelo nome (STC-1140)", () => {
    const rotulo = (x: number, y: number) => ({ x, y, largura: 0.01, altura: 0.005 });
    // Duas salas lado a lado numa fileira (3% da largura entre elas) e uma
    // isolada.
    const fileira = [
      sala(1, "EXAME CLÍNICO 01", { planta: 10, rotulo: rotulo(0.3, 0.2) }),
      sala(2, "EXAMES COMPLEMENTARES 01", { planta: 10, rotulo: rotulo(0.33, 0.2) }),
      sala(3, "COPA", { planta: 10, rotulo: rotulo(0.8, 0.8) }),
      // Marcada por área: fica de fora.
      sala(4, "Recepção", { planta: 10, area: AREA }),
    ];
    const tela = (largura: number) => ({ largura, altura: largura * 0.6 });

    it("planta pequena na tela: na fileira, ponto; a isolada, o nome numa linha", () => {
      const rotulos = rotulosDasSalas(fileira, {}, tela(1000));
      expect([...rotulos.entries()]).toEqual([[3, ["COPA"]]]);
    });

    it("fileira estreita: o nome quebra nas palavras, até 3 linhas, e a palavra longa abrevia", () => {
      // 72 px entre as duas: cada uma com a sua metade.
      const rotulos = rotulosDasSalas(fileira, {}, tela(2400));
      expect(rotulos.get(1)).toEqual(["EXAME", "CLÍNICO", "01"]);
      expect(rotulos.get(2)).toEqual(["EXAMES", "COMPLEM.", "01"]);
    });

    it("abreviação com menos de 4 letras não vale: fica o ponto", () => {
      // 48 px entre as duas: só 4 letras por linha ("EXA.", "CLÍ.").
      expect(rotulosDasSalas(fileira, {}, tela(1600)).has(1)).toBe(false);
      expect(rotulosDasSalas(fileira, {}, tela(1600)).has(2)).toBe(false);
    });

    it("com mais espaço, menos linhas; com bastante, uma linha só", () => {
      expect(rotulosDasSalas(fileira, {}, tela(4000)).get(1)).toEqual(["EXAME CLÍNICO", "01"]);
      expect(rotulosDasSalas(fileira, {}, tela(6000)).get(1)).toEqual(["EXAME CLÍNICO 01"]);
    });

    it("o número no roteiro (com a ronda) conta na largura", () => {
      expect(rotulosDasSalas(fileira, {}, tela(4400)).get(1)).toEqual(["EXAME CLÍNICO 01"]);
      expect(rotulosDasSalas(fileira, { 1: 1, 2: 2 }, tela(4400)).get(1)).toEqual([
        "EXAME CLÍNICO",
        "01",
      ]);
    });

    it("pílulas vizinhas nunca se tocam, nem na diagonal", () => {
      const densas = Array.from({ length: 30 }, (_, indice) =>
        sala(10 + indice, `SALA DE EXAME NÚMERO ${indice}`, {
          planta: 10,
          rotulo: rotulo(0.1 + (indice % 10) * 0.05, 0.2 + Math.floor(indice / 10) * 0.04),
        }),
      );
      for (const largura of [1000, 1800, 2600, 4000]) {
        const medida = tela(largura);
        const rotulos = rotulosDasSalas(densas, {}, medida);
        const caixas = [...rotulos.entries()].map(([id, linhas]) => {
          const sala = densas.find((item) => item.id === id)!;
          return {
            x: sala.rotulo!.x * medida.largura,
            y: sala.rotulo!.y * medida.altura,
            largura: Math.max(...linhas.map((linha) => linha.length * 6.4)) + 16,
            altura: linhas.length * 13 + 10,
          };
        });
        for (const a of caixas) {
          for (const b of caixas) {
            if (a === b) continue;
            const tocam =
              Math.abs(a.x - b.x) < (a.largura + b.largura) / 2 &&
              Math.abs(a.y - b.y) < (a.altura + b.altura) / 2;
            expect(tocam).toBe(false);
          }
        }
      }
    });

    it("sem a medida da tela, todas com o nome numa linha", () => {
      expect([...rotulosDasSalas(fileira, {}, null).keys()].sort()).toEqual([1, 2, 3]);
    });
  });

  describe("lado do balão com o nome da sala (STC-1124)", () => {
    it("abre para a esquerda ou para cima quando não cabe até a borda, em px", () => {
      const larga = { largura: 1200, altura: 600 };
      expect(ladoDoBalao({ x: 0.7, y: 0.5 }, larga)).toEqual({ esquerda: false, acima: false });
      expect(ladoDoBalao({ x: 0.85, y: 0.9 }, larga)).toEqual({ esquerda: true, acima: true });
      // Planta estreita: a 60% já não cabe (40% de 500 px = 200 px).
      expect(ladoDoBalao({ x: 0.6, y: 0.5 }, { largura: 500, altura: 300 }).esquerda).toBe(true);
      // Sem medida, pela posição.
      expect(ladoDoBalao({ x: 0.75, y: 0.5 }, null)).toEqual({ esquerda: true, acima: false });
    });
  });
});


describe("intervalo da lista de rondas do dia na planta (STC-1180)", () => {
  const ronda = (situacao: Ronda["situacao"]) => ({ situacao }) as Ronda;

  it("20 s com ronda em andamento; 2 minutos sem ela", () => {
    expect(intervaloDasRondasDoDia([ronda("prevista"), ronda("em_andamento")])).toBe(20_000);
    expect(intervaloDasRondasDoDia([ronda("prevista"), ronda("realizada")])).toBe(120_000);
    expect(intervaloDasRondasDoDia([])).toBe(120_000);
    expect(intervaloDasRondasDoDia(undefined)).toBe(120_000);
  });
});
