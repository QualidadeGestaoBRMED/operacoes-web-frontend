import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter, useSearchParams } from "next/navigation";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { IndicadoresManutencao, Ronda, UnidadeManutencao } from "@/types/gestaoManutencao";
import { PainelRondas } from "./PainelRondas";

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
  usePathname: () => "/modulos/gestao-manutencao",
  useSearchParams: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { info: vi.fn(), success: vi.fn() } }));
vi.mock("@/hooks/useMediaQuery", () => ({
  QUERY_MOBILE: "(max-width: 767px)",
  useMediaQuery: vi.fn(() => false),
}));
const alcance = vi.hoisted(() => ({ atual: "completo" }));
vi.mock("@/hooks/useModulosNavegacao", () => ({
  useAlcanceNoModulo: () => alcance.atual,
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { usuarioId: 7 } }) }));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  listarRondas: vi.fn(),
  listarUnidadesManutencao: vi.fn(),
  buscarIndicadores: vi.fn(),
}));
vi.mock("./ModalNovaRonda", () => ({
  ModalNovaRonda: ({ aberto, unidadeInicial }: { aberto: boolean; unidadeInicial: number | null }) =>
    aberto ? <div data-testid="nova">{unidadeInicial ?? "sem unidade"}</div> : null,
}));
vi.mock("./ModalRemarcarRonda", () => ({
  ModalRemarcarRonda: ({ ronda }: { ronda: Ronda | null }) =>
    ronda ? <div data-testid="remarcar">{ronda.id}</div> : null,
}));
vi.mock("./ModalEncerrarRonda", () => ({
  ModalEncerrarRonda: ({ ronda }: { ronda: Ronda | null }) =>
    ronda ? <div data-testid="encerrar">{ronda.id}</div> : null,
}));

import { buscarIndicadores, listarRondas, listarUnidadesManutencao } from "@/lib/gestaoManutencao";

const replace = vi.fn();
const push = vi.fn();

function ronda(id: number, dados: Partial<Ronda> = {}): Ronda {
  return {
    id,
    unidade: 1,
    unidade_nome: "Niterói",
    origem: "programada",
    situacao: "prevista",
    data_prevista: "2026-11-16",
    data_prevista_original: null,
    remarcada: false,
    responsavel: { tipo: "usuario", id: 7, nome: "Carlos Souza" },
    inicio: null,
    fim: null,
    salas_total: null,
    salas_finalizadas: null,
    salas_duracao_suspeita: null,
    ocorrencias_abertas: 0,
    ocorrencias_aguardando_validacao: 0,
    validada_por: null,
    validada_em: null,
    itens_divergentes: 0,
    pode_validar: false,
    pode_gerir: true,
    ...dados,
  };
}

function indicadores(rondas: IndicadoresManutencao["rondas"]): IndicadoresManutencao {
  return {
    periodo: { data_de: "2026-11-06", data_ate: "2026-11-20" },
    rondas,
    ocorrencias: {
      registradas: 0,
      fora_de_rota: 0,
      concluidas: 0,
      canceladas: 0,
      tempo_medio_ate_conclusao_segundos: null,
      em_aberto: {
        total: 0,
        tempo_medio_em_aberto_segundos: null,
        por_status: {
          aberta: 0,
          em_execucao: 0,
          aguardando_orcamento: 0,
          aguardando_material: 0,
          aguardando_terceiro: 0,
          aguardando_validacao: 0,
        },
        por_classificacao: {
          correcao_imediata: 0,
          depende_orcamento: 0,
          depende_material: 0,
          depende_terceiro: 0,
        },
        por_categoria: { infraestrutura: 0, mobiliario: 0, outros: 0, sem_equipamento: 0 },
      },
      equipamentos_mais_recorrentes: [],
    },
  };
}

const DAS_RONDAS: IndicadoresManutencao["rondas"] = {
  previstas: 8,
  realizadas: 7,
  realizadas_parcialmente: 1,
  nao_realizadas: 0,
  nao_programadas: 0,
  percentual_realizadas: 87.5,
  concordancia: {
    rondas_validadas: 0,
    itens_validados: 0,
    itens_divergentes: 0,
    percentual: null,
    por_responsavel: [],
    por_unidade: [],
  },
  salas: {
    total: 40,
    inspecionadas: 37,
    nao_inspecionadas: 3,
    percentual_inspecionadas: 92.5,
    duracao_suspeita: 2,
    duracao_media_segundos: 300,
    duracao_media_por_tipo_sala: [],
  },
};

function unidade(id: number, nome: string, dados: Partial<UnidadeManutencao> = {}): UnidadeManutencao {
  return {
    id,
    nome,
    codigo: nome.slice(0, 3).toUpperCase(),
    ativa: true,
    perfil: null,
    responsavel: null,
    ultima_ronda: null,
    proxima_ronda: null,
    ocorrencias_abertas: 0,
    salas_duracao_suspeita: null,
    pode_gerir: true,
    pode_fazer_surpresa: true,
    pode_cuidar_da_planta: true,
    responsavel_valido: null,
    tem_sala_ativa: true,
    ...dados,
  };
}

function renderizar(
  rondas: Ronda[],
  busca = "",
  unidades: UnidadeManutencao[] | null = [unidade(1, "Niterói"), unidade(2, "Macaé")],
  porPeriodo?: (filtro: { data_de: string; data_ate: string }) => Ronda[],
) {
  if (porPeriodo) vi.mocked(listarRondas).mockImplementation(async (filtro) => porPeriodo(filtro));
  else vi.mocked(listarRondas).mockResolvedValue(rondas);
  // null: o teste já deixou a resposta das unidades configurada.
  if (unidades !== null) vi.mocked(listarUnidadesManutencao).mockResolvedValue(unidades);
  vi.mocked(useSearchParams).mockReturnValue(
    new URLSearchParams(busca) as unknown as ReturnType<typeof useSearchParams>,
  );
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <PainelRondas />
    </SWRConfig>,
  );
}

beforeEach(() => {
  // Só o relógio: os timers seguem reais para o SWR e o userEvent.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 13, 10, 0));
  alcance.atual = "completo";
  replace.mockReset();
  vi.mocked(listarRondas).mockReset();
  vi.mocked(buscarIndicadores).mockReset();
  vi.mocked(buscarIndicadores).mockResolvedValue(indicadores(DAS_RONDAS));
  push.mockReset();
  vi.mocked(useRouter).mockReturnValue({ replace, push } as unknown as ReturnType<typeof useRouter>);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Rondas de quem gere", () => {
  it("busca a semana passada e a próxima e mostra data, unidade, responsável e situação", async () => {
    renderizar([
      ronda(1, { data_prevista: "2026-11-13", situacao: "em_andamento", salas_total: 5, salas_finalizadas: 2 }),
      ronda(2, {
        unidade: 2,
        unidade_nome: "Macaé",
        data_prevista: "2026-11-18",
        data_prevista_original: "2026-11-16",
        remarcada: true,
      }),
    ]);
    const linha = (await screen.findByText("13/11/2026")).closest("tr")!;
    expect(listarRondas).toHaveBeenCalledWith({ data_de: "2026-11-06", data_ate: "2026-11-20" });
    expect(within(linha).getByText("hoje")).toBeInTheDocument();
    expect(within(linha).getByText("Em andamento")).toBeInTheDocument();
    expect(within(linha).getByText("2 de 5")).toBeInTheDocument();
    // A linha de hoje fica marcada (fundo leve).
    expect(linha).toHaveAttribute("data-hoje");
    expect(screen.getByText("18/11/2026").closest("tr")).not.toHaveAttribute("data-hoje");
    const remarcada = screen.getByText("18/11/2026").closest("tr")!;
    expect(within(remarcada).getByText("Remarcada")).toHaveAttribute(
      "title",
      "Data original: 16/11/2026",
    );
    expect(screen.getByText("2 rondas")).toBeInTheDocument();
  });

  it("a linha abre a tela Ronda; o menu de ações não (STC-1038)", async () => {
    renderizar([ronda(4, { data_prevista: "2026-11-13", situacao: "prevista" })]);
    const link = await screen.findByRole("link", { name: /^Abrir a ronda de 13\/11\/2026 em/ });
    expect(link).toHaveAttribute("href", "/modulos/gestao-manutencao/rondas/4");
    const user = userEvent.setup();
    await user.click(screen.getByRole("cell", { name: "Niterói" }));
    expect(push).toHaveBeenCalledWith("/modulos/gestao-manutencao/rondas/4");
    push.mockReset();
    await user.click(screen.getByRole("button", { name: /Ações/ }));
    expect(push).not.toHaveBeenCalled();
  });

  it("ações no menu ⋯: Remarcar na Prevista e na Não realizada, Encerrar na Em andamento", async () => {
    renderizar([
      ronda(1, { data_prevista: "2026-11-16" }),
      ronda(2, { data_prevista: "2026-11-10", situacao: "nao_realizada" }),
      ronda(3, { data_prevista: "2026-11-13", situacao: "em_andamento" }),
      ronda(4, { data_prevista: "2026-11-11", situacao: "realizada" }),
      ronda(5, { data_prevista: "2026-11-17", pode_gerir: false, responsavel: { tipo: "usuario", id: 9, nome: "Ana" } }),
    ]);
    const linhaDe = async (data: string) => (await screen.findByText(data)).closest("tr")!;
    const user = userEvent.setup();
    async function acoes(data: string) {
      const menu = within(await linhaDe(data)).queryByRole("button", { name: /Ações da ronda/ });
      if (!menu) return null;
      await user.click(menu);
      const itens = (await screen.findAllByRole("menuitem")).map((item) => item.textContent);
      await user.keyboard("{Escape}");
      return itens;
    }
    expect(await acoes("16/11/2026")).toEqual(["Remarcar"]);
    expect(await acoes("10/11/2026")).toEqual(["Remarcar"]);
    expect(await acoes("13/11/2026")).toEqual(["Encerrar ronda"]);
    expect(await acoes("11/11/2026")).toBeNull();
    expect(await acoes("17/11/2026")).toBeNull();

    await user.click(within(await linhaDe("13/11/2026")).getByRole("button", { name: /Ações da ronda/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Encerrar ronda" }));
    expect(screen.getByTestId("encerrar")).toHaveTextContent("3");
    await user.click(within(await linhaDe("16/11/2026")).getByRole("button", { name: /Ações da ronda/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Remarcar" }));
    expect(screen.getByTestId("remarcar")).toHaveTextContent("1");
  });

  it("o toque na Concordância abre as validadas com divergência do responsável (STC-1272)", async () => {
    const validada = { validada_em: "2026-11-05T10:00:00Z", situacao: "realizada" as const };
    renderizar(
      [
        ronda(1, { ...validada, data_prevista: "2026-11-02", itens_divergentes: 2 }),
        ronda(2, { ...validada, data_prevista: "2026-11-03" }),
        ronda(3, { data_prevista: "2026-11-04", itens_divergentes: 1 }),
        ronda(4, {
          ...validada,
          data_prevista: "2026-11-01",
          itens_divergentes: 1,
          responsavel: { tipo: "prestador", id: 3, nome: "Refrigeração Sul" },
        }),
      ],
      "data_de=2026-10-15&data_ate=2026-11-13&divergencia=1&responsavel=usuario%3A7",
    );
    expect(await screen.findByText("02/11/2026")).toBeInTheDocument();
    expect(listarRondas).toHaveBeenCalledWith({ data_de: "2026-10-15", data_ate: "2026-11-13" });
    expect(screen.queryByText("03/11/2026")).not.toBeInTheDocument();
    expect(screen.queryByText("04/11/2026")).not.toBeInTheDocument();
    expect(screen.queryByText("01/11/2026")).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Ver todas" }));
    expect(screen.getByText("03/11/2026")).toBeInTheDocument();
    expect(screen.getByText("04/11/2026")).toBeInTheDocument();
  });

  it("a unidade vem da URL (atalho da tela Unidades)", async () => {
    renderizar([ronda(1), ronda(2, { unidade: 2, unidade_nome: "Macaé", data_prevista: "2026-11-17" })], "unidade=2");
    expect(await screen.findByText("17/11/2026")).toBeInTheDocument();
    expect(screen.queryByText("16/11/2026")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Unidade" })).toHaveTextContent("Macaé");
    // Nova ronda escondida (semanal de 18/11): as rondas seguem os dias fixos
    // de cada unidade; a corretiva pontual é a ocorrência avulsa.
    expect(screen.queryByRole("button", { name: "Nova ronda" })).not.toBeInTheDocument();
    // A ronda surpresa fica para quem gere a unidade (STC-1228).
    expect(screen.getByRole("button", { name: "Ronda surpresa" })).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("combobox", { name: "Unidade" }));
    await user.click(await screen.findByRole("option", { name: "Todas as unidades" }));
    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao", { scroll: false });
  });

  it("filtra pela situação e pelo responsável", async () => {
    renderizar([
      ronda(1),
      ronda(2, { data_prevista: "2026-11-10", situacao: "nao_realizada", responsavel: { tipo: "prestador", id: 3, nome: "Refrigeração Rio" } }),
    ]);
    await screen.findByText("16/11/2026");
    const user = userEvent.setup();
    await user.click(screen.getByRole("combobox", { name: "Situação" }));
    await user.click(await screen.findByRole("option", { name: "Não realizada" }));
    expect(screen.queryByText("16/11/2026")).not.toBeInTheDocument();
    expect(screen.getByText("10/11/2026")).toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: "Situação" }));
    await user.click(await screen.findByRole("option", { name: "Todas as situações" }));
    await user.click(screen.getByRole("combobox", { name: "Responsável" }));
    await user.click(await screen.findByRole("option", { name: "Carlos Souza" }));
    expect(screen.getByText("16/11/2026")).toBeInTheDocument();
    expect(screen.queryByText("10/11/2026")).not.toBeInTheDocument();
  });

  it("período invertido avisa e não vai para a API", async () => {
    renderizar([ronda(1)]);
    await screen.findByText("16/11/2026");
    const user = userEvent.setup();
    const ate = screen.getByLabelText("Até");
    await user.clear(ate);
    await user.type(ate, "2026-11-01");
    expect(screen.getByRole("alert")).toHaveTextContent("A data final vem depois da inicial.");
    // A outra busca é a fila de validação, que não depende do período.
    const doPeriodo = vi.mocked(listarRondas).mock.calls.filter(([filtro]) => !filtro.validacao);
    expect(doPeriodo).toHaveLength(1);
  });

  it("cartões contam hoje, Não realizadas e parciais, e filtram ao clicar", async () => {
    renderizar([
      ronda(1, { data_prevista: "2026-11-13", situacao: "em_andamento", inicio: "2026-11-13T11:12:00Z" }),
      ronda(2, { data_prevista: "2026-11-13" }),
      ronda(3, { data_prevista: "2026-11-10", situacao: "nao_realizada" }),
      ronda(4, {
        data_prevista: "2026-11-11",
        situacao: "realizada_parcialmente",
        inicio: "2026-11-11T11:00:00Z",
        fim: "2026-11-11T12:05:00Z",
      }),
      ronda(5, { data_prevista: "2026-11-16" }),
    ]);
    const hoje = await screen.findByRole("button", { name: /Rondas de hoje/ });
    expect(hoje).toHaveTextContent("2");
    expect(hoje).toHaveTextContent("1 em andamento · 1 prevista");
    expect(screen.getByRole("button", { name: /Não realizadas/ })).toHaveTextContent("1");
    expect(screen.getByRole("button", { name: /Realizadas parcialmente/ })).toHaveTextContent("1");
    // Horário da ronda embaixo da situação, no fuso de São Paulo.
    expect(screen.getByText("desde 08:12")).toBeInTheDocument();
    expect(screen.getByText("08:00 às 09:05")).toBeInTheDocument();

    const user = userEvent.setup();
    expect(hoje).toHaveAttribute("aria-pressed", "false");
    await user.click(hoje);
    // O cartão diz ao leitor de tela que o filtro está ligado.
    expect(hoje).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("2 rondas")).toBeInTheDocument();
    expect(screen.queryByText("16/11/2026")).not.toBeInTheDocument();
    await user.click(hoje);
    await user.click(screen.getByRole("button", { name: /Não realizadas/ }));
    expect(screen.getByText("1 ronda")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Situação" })).toHaveTextContent("Não realizada");
  });

  it("Limpar filtros aparece com filtro escolhido e volta tudo ao padrão", async () => {
    renderizar([ronda(1), ronda(2, { data_prevista: "2026-11-10", situacao: "nao_realizada" })], "unidade=1");
    await screen.findByText("16/11/2026");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /Não realizadas/ }));
    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(screen.getByRole("combobox", { name: "Situação" })).toHaveTextContent("Todas as situações");
    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao", { scroll: false });
  });

  it("sem filtro nenhum, sem Limpar filtros", async () => {
    renderizar([ronda(1)]);
    await screen.findByText("16/11/2026");
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument();
  });

  it("unidade da URL com a lista de unidades ainda carregando mostra o nome que vem nas rondas (code review)", async () => {
    vi.mocked(listarRondas).mockResolvedValue([ronda(1, { unidade: 2, unidade_nome: "Macaé" })]);
    // A lista de unidades nunca chega.
    vi.mocked(listarUnidadesManutencao).mockReturnValue(new Promise(() => {}));
    vi.mocked(useSearchParams).mockReturnValue(
      new URLSearchParams("unidade=2") as unknown as ReturnType<typeof useSearchParams>,
    );
    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <PainelRondas />
      </SWRConfig>,
    );
    await screen.findByText("16/11/2026");
    expect(screen.getByRole("combobox", { name: "Unidade" })).toHaveTextContent("Macaé");
  });

  it("unidade da URL fora das unidades da pessoa sai do filtro, com aviso (code review)", async () => {
    renderizar([ronda(1)], "unidade=99");
    await vi.waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao", { scroll: false }),
    );
    const { toast } = await import("sonner");
    expect(toast.info).toHaveBeenCalledWith(
      "A unidade do link não está entre as suas: mostrando todas.",
    );
  });

  it("sem unidade ativa que gere, sem o botão Nova ronda", async () => {
    renderizar([ronda(1)], "", [unidade(1, "Niterói", { pode_gerir: false, pode_fazer_surpresa: false })]);
    await screen.findByText("16/11/2026");
    expect(screen.queryByRole("button", { name: "Nova ronda" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ronda surpresa" })).not.toBeInTheDocument();
  });

  it("a Arquitetura, que não gere, vê o botão Ronda surpresa (STC-1266)", async () => {
    renderizar([ronda(1)], "", [
      unidade(1, "Niterói", { pode_gerir: false, pode_fazer_surpresa: true }),
    ]);
    await screen.findByText("16/11/2026");
    expect(screen.getByRole("button", { name: "Ronda surpresa" })).toBeInTheDocument();
  });
});

describe("Ocorrências da ronda (STC-1147)", () => {
  it("mostra as abertas e as que esperam validação, levando às ocorrências da ronda", async () => {
    renderizar([
      ronda(1, { ocorrencias_abertas: 3, ocorrencias_aguardando_validacao: 1 }),
      ronda(2, { unidade: 2, unidade_nome: "Macaé" }),
    ]);

    const link = await screen.findByRole("link", {
      name: "Ver as 3 ocorrências abertas da ronda de 16/11/2026 em Niterói",
    });
    expect(link).toHaveAttribute("href", "/modulos/gestao-manutencao/ocorrencias?ronda=1");
    expect(within(link).getByText("1 a validar")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /^Ver as .* ocorrências/ })).toHaveLength(1);
  });

  it("ordena pela quantidade de ocorrências abertas", async () => {
    const user = userEvent.setup();
    renderizar([
      ronda(1, { ocorrencias_abertas: 1 }),
      ronda(2, { unidade: 2, unidade_nome: "Macaé", ocorrencias_abertas: 4 }),
    ]);

    await user.click(await screen.findByRole("button", { name: /Ocorrências/ }));
    await user.click(screen.getByRole("button", { name: /Ocorrências/ }));

    const linhas = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(within(linhas[0]).getByText("Macaé")).toBeInTheDocument();
  });
});

describe("Indicadores e duração suspeita (STC-1048)", () => {
  it("cumprimento e salas vêm dos indicadores, do período e da unidade da tela", async () => {
    renderizar([ronda(1)], "unidade=2");

    const cumprimento = await screen.findByText("87,5%");
    expect(cumprimento.closest("div.rounded-xl")).toHaveTextContent("7 de 8 previstas realizadas");
    const salas = screen.getByText("Salas não inspecionadas").closest("div.rounded-xl")!;
    expect(salas).toHaveTextContent("3");
    expect(salas).toHaveTextContent("92,5% inspecionadas");
    expect(buscarIndicadores).toHaveBeenCalledWith({
      data_de: "2026-11-06",
      data_ate: "2026-11-20",
      unidade: 2,
    });
  });

  it("sem ronda prevista encerrada, o cumprimento fica sem número", async () => {
    vi.mocked(buscarIndicadores).mockResolvedValue(
      indicadores({
        ...DAS_RONDAS!,
        previstas: 0,
        realizadas: 0,
        percentual_realizadas: null,
        salas: { ...DAS_RONDAS!.salas, total: 0, inspecionadas: 0, nao_inspecionadas: 0, percentual_inspecionadas: null },
      }),
    );
    renderizar([ronda(1)]);

    expect(await screen.findByText("nenhuma prevista encerrada")).toBeInTheDocument();
    expect(screen.getByText("nenhuma sala em ronda encerrada")).toBeInTheDocument();
  });

  it("a duração suspeita conta as salas das rondas da lista e marca a linha", async () => {
    renderizar([
      ronda(1, { data_prevista: "2026-11-12", situacao: "realizada", salas_total: 5, salas_finalizadas: 5, salas_duracao_suspeita: 2 }),
      ronda(2, { data_prevista: "2026-11-13", situacao: "em_andamento", salas_total: 4, salas_finalizadas: 1, salas_duracao_suspeita: 1 }),
      ronda(3, { data_prevista: "2026-11-11", situacao: "realizada", salas_total: 3, salas_finalizadas: 3, salas_duracao_suspeita: 0 }),
    ]);

    const cartao = await screen.findByRole("button", { name: /Duração suspeita/ });
    expect(cartao).toHaveTextContent("3");
    expect(cartao).toHaveTextContent("salas em 2 rondas");
    expect(within(screen.getByText("12/11/2026").closest("tr")!).getByText("2 com duração suspeita")).toBeInTheDocument();
    expect(within(screen.getByText("11/11/2026").closest("tr")!).queryByText(/duração suspeita/)).not.toBeInTheDocument();
  });

  it("o cartão e a caixa filtram as rondas com duração suspeita; Limpar filtros desliga", async () => {
    const user = userEvent.setup();
    renderizar([
      ronda(1, { data_prevista: "2026-11-12", situacao: "realizada", salas_total: 5, salas_finalizadas: 5, salas_duracao_suspeita: 2 }),
      ronda(2, { data_prevista: "2026-11-11", situacao: "realizada", salas_total: 3, salas_finalizadas: 3, salas_duracao_suspeita: 0 }),
    ]);
    const cartao = await screen.findByRole("button", { name: /Duração suspeita/ });
    const caixa = screen.getByRole("checkbox", { name: "Só com duração suspeita" });

    await user.click(cartao);
    expect(cartao).toHaveAttribute("aria-pressed", "true");
    expect(caixa).toBeChecked();
    expect(screen.getByText("1 ronda")).toBeInTheDocument();
    expect(screen.queryByText("11/11/2026")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(caixa).not.toBeChecked();
    expect(screen.getByText("2 rondas")).toBeInTheDocument();

    await user.click(caixa);
    expect(cartao).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("1 ronda")).toBeInTheDocument();
  });

  it("a caixa mostra só as rondas aguardando validação, marcadas na lista (STC-1227)", async () => {
    const user = userEvent.setup();
    const aValidar = ronda(1, { data_prevista: "2026-11-12", situacao: "realizada", salas_total: 5, salas_finalizadas: 5, pode_validar: true });
    // Fora do período da tela, mas ainda sem validar: entra na fila.
    const antiga = ronda(3, { data_prevista: "2026-09-02", situacao: "realizada", salas_total: 4, salas_finalizadas: 4, pode_validar: true });
    renderizar([], "", undefined, (filtro) =>
      (filtro as { validacao?: string }).validacao === "pendente"
        ? [antiga, aValidar]
        : [aValidar, ronda(2, { data_prevista: "2026-11-11", situacao: "realizada", salas_total: 3, salas_finalizadas: 3 })],
    );
    const caixa = await screen.findByRole("checkbox", { name: "Só aguardando validação (2)" });
    expect(within(screen.getByText("12/11/2026").closest("tr")!).getByText("Aguardando validação")).toBeInTheDocument();
    expect(within(screen.getByText("11/11/2026").closest("tr")!).queryByText("Aguardando validação")).not.toBeInTheDocument();
    expect(screen.queryByText("02/09/2026")).not.toBeInTheDocument();

    await user.click(caixa);
    expect(screen.getByText("2 rondas")).toBeInTheDocument();
    expect(screen.getByText("02/09/2026")).toBeInTheDocument();
    expect(screen.queryByText("11/11/2026")).not.toBeInTheDocument();
    expect(listarRondas).toHaveBeenCalledWith(expect.objectContaining({ validacao: "pendente" }));

    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(caixa).not.toBeChecked();
    expect(screen.getByText("2 rondas")).toBeInTheDocument();
    expect(screen.queryByText("02/09/2026")).not.toBeInTheDocument();
  });

  it("fila de validação que falha avisa com Tentar novamente, sem mostrar 0 (code review)", async () => {
    const user = userEvent.setup();
    renderizar([], "", undefined, (filtro) => {
      if ((filtro as { validacao?: string }).validacao === "pendente") throw new Error("falhou");
      return [ronda(1, { data_prevista: "2026-11-12", situacao: "realizada" })];
    });
    const caixa = await screen.findByRole("checkbox", { name: "Só aguardando validação" });
    await user.click(caixa);
    expect(await screen.findByText(/Não foi possível carregar as rondas aguardando validação/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument();
  });

  it("unidade escolhida que a pessoa não gere: sem Cumprimento, Salas e Duração suspeita, nada preso em carregando (análise de falhas e code review)", async () => {
    vi.mocked(buscarIndicadores).mockResolvedValue(indicadores(null));
    renderizar([ronda(1, { unidade: 2, unidade_nome: "Macaé", pode_gerir: false })], "unidade=2", [
      unidade(1, "Niterói"),
      unidade(2, "Macaé", { pode_gerir: false }),
    ]);

    expect(await screen.findByRole("button", { name: /Rondas de hoje/ })).toBeInTheDocument();
    // A API não manda a marca para a unidade que a pessoa não gere: um 0
    // diria que não houve nada.
    expect(screen.queryByRole("button", { name: /Duração suspeita/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Só com duração suspeita")).not.toBeInTheDocument();
    expect(screen.queryByText(/Só aguardando validação/)).not.toBeInTheDocument();
    expect(screen.queryByText("Cumprimento")).not.toBeInTheDocument();
    expect(screen.queryByText("Salas não inspecionadas")).not.toBeInTheDocument();
    expect(screen.queryByText("carregando...")).not.toBeInTheDocument();
    expect(buscarIndicadores).not.toHaveBeenCalled();
  });

  it("indicadores que falham avisam no cartão em vez de ficar carregando (análise de falhas)", async () => {
    vi.mocked(buscarIndicadores).mockRejectedValue(new Error("falhou"));
    renderizar([ronda(1)]);

    expect(await screen.findAllByText("não foi possível carregar")).toHaveLength(2);
    expect(screen.getByText("Cumprimento").closest("div.rounded-xl")).toHaveTextContent("—");
  });

  it("quem só consulta (não gere unidade nenhuma) fica sem os cartões, a caixa e a busca dos indicadores", async () => {
    renderizar(
      [ronda(1, { situacao: "realizada", salas_total: 5, salas_finalizadas: 5, pode_gerir: false })],
      "",
      [unidade(1, "Niterói", { pode_gerir: false })],
    );

    expect(await screen.findByText("16/11/2026")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Não realizadas/ })).toBeInTheDocument();
    expect(screen.queryByText("Cumprimento")).not.toBeInTheDocument();
    expect(screen.queryByText(/duração suspeita/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(buscarIndicadores).not.toHaveBeenCalled();
  });
});

describe("Rondas do profissional", () => {
  beforeEach(() => {
    alcance.atual = "proprios";
  });

  it("Registrar um problema abre o formulário nas unidades dele, para o que não tem QR Code (STC-1152)", async () => {
    renderizar([ronda(1)], "", [unidade(2, "Macaé"), unidade(1, "Niterói"), unidade(3, "Fechada", { ativa: false })]);

    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Registrar um problema" }));

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/corredor, área externa/)).toBeInTheDocument();
  });

  it("Rondas realizadas: as dos últimos 30 dias, com as pendências em vermelho (STC-1155)", async () => {
    const anteriores = [
      ronda(1, { data_prevista: "2026-11-10", situacao: "realizada", ocorrencias_abertas: 3, ocorrencias_aguardando_validacao: 1 }),
      ronda(2, { data_prevista: "2026-11-12", situacao: "realizada_parcialmente", unidade_nome: "Macaé" }),
      ronda(3, { data_prevista: "2026-11-11", situacao: "nao_realizada", unidade_nome: "Fechada" }),
      ronda(4, { data_prevista: "2026-11-09", situacao: "realizada", ocorrencias_abertas: 1, ocorrencias_aguardando_validacao: 1, unidade_nome: "Campos" }),
    ];
    renderizar([], "", [unidade(1, "Niterói")], (filtro) =>
      filtro.data_ate === "2026-11-12" ? anteriores : [],
    );

    const secao = (await screen.findByRole("heading", { name: /Rondas realizadas/ })).closest(
      "section",
    ) as HTMLElement;
    expect(listarRondas).toHaveBeenCalledWith({ data_de: "2026-10-14", data_ate: "2026-11-12" });
    const cartoes = within(secao).getAllByRole("listitem");
    // Da mais recente para a mais antiga; a não realizada fica de fora.
    expect(cartoes.map((cartao) => within(cartao).getByRole("link").textContent)).toEqual([
      "Macaé",
      "Niterói",
      "Campos",
    ]);
    expect(within(cartoes[0]).getByText("Nada pendente")).toBeInTheDocument();
    expect(within(cartoes[1]).getByText("2 não conformidades para resolver")).toBeInTheDocument();
    expect(within(cartoes[1]).getByRole("link")).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/rondas/1",
    );
    expect(within(cartoes[2]).getByText("1 esperando a validação")).toBeInTheDocument();
  });

  it("só com ronda passada pendente, o vazio da semana fica discreto; e a seção tem o espaço enquanto carrega (code review)", async () => {
    let liberar: (rondas: Ronda[]) => void = () => {};
    renderizar([], "", [unidade(1, "Niterói")], (filtro) =>
      filtro.data_ate === "2026-11-12"
        ? (new Promise<Ronda[]>((resolve) => {
            liberar = resolve;
          }) as unknown as Ronda[])
        : [],
    );
    expect(await screen.findByLabelText("Carregando as rondas realizadas")).toBeInTheDocument();
    liberar([ronda(1, { data_prevista: "2026-11-10", situacao: "realizada", ocorrencias_abertas: 1 })]);
    expect(await screen.findByText("1 não conformidade para resolver")).toBeInTheDocument();
    expect(screen.queryByLabelText("Carregando as rondas realizadas")).not.toBeInTheDocument();
    // O aviso da semana vazia vira a linha discreta, sem o bloco central.
    expect(screen.getByText("Nenhuma ronda para você nos próximos 7 dias.")).toBeInTheDocument();
    expect(screen.queryByText("Nenhuma ronda para você nos próximos 7 dias")).not.toBeInTheDocument();
  });

  it("Rondas realizadas que não carregam: avisa, em vez de parecer que nada está pendente (STC-1155)", async () => {
    let falhar = true;
    renderizar([], "", [unidade(1, "Niterói")], (filtro) => {
      if (filtro.data_ate === "2026-11-12" && falhar) throw new Error("rede");
      return filtro.data_ate === "2026-11-12"
        ? [ronda(1, { data_prevista: "2026-11-10", situacao: "realizada", ocorrencias_abertas: 1 })]
        : [];
    });
    expect(await screen.findByText("Não foi possível carregar as rondas realizadas.")).toBeInTheDocument();
    falhar = false;
    const aviso = screen.getByText("Não foi possível carregar as rondas realizadas.").closest(
      "[role=alert]",
    ) as HTMLElement;
    await userEvent.setup().click(within(aviso).getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("1 não conformidade para resolver")).toBeInTheDocument();
  });

  it("unidades que não carregam: o motivo e Tentar novamente no lugar do botão (code review)", async () => {
    vi.mocked(listarUnidadesManutencao)
      .mockRejectedValueOnce(new Error("fora do ar"))
      .mockResolvedValue([unidade(1, "Niterói")]);
    renderizar([ronda(1)], "", null);

    expect(
      await screen.findByText("Não foi possível carregar as suas unidades para registrar um problema."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Registrar um problema" })).not.toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByRole("button", { name: "Registrar um problema" })).toBeInTheDocument();
  });

  it("enquanto as unidades carregam: o espaço do botão, sem ele", async () => {
    vi.mocked(listarUnidadesManutencao).mockReturnValue(new Promise(() => {}));
    renderizar([ronda(1)], "", null);

    expect(await screen.findByLabelText("Carregando as suas unidades")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Registrar um problema" })).not.toBeInTheDocument();
  });

  it("mostra as de hoje e as dos próximos dias em cartões, só a semana", async () => {
    renderizar([
      ronda(1, { data_prevista: "2026-11-13", situacao: "em_andamento", salas_total: 4, salas_finalizadas: 1 }),
      ronda(2, { unidade_nome: "Macaé", data_prevista: "2026-11-16" }),
    ]);
    expect(await screen.findByRole("heading", { name: "Hoje" })).toBeInTheDocument();
    expect(listarRondas).toHaveBeenCalledWith({ data_de: "2026-11-13", data_ate: "2026-11-19" });
    expect(screen.getByText("1 de 4 salas finalizadas")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Próximos dias" })).toBeInTheDocument();
    expect(screen.getByText("seg 16/11")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    // O nome da unidade leva à tela Ronda (STC-1038).
    expect(screen.getByRole("link", { name: "Niterói" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/rondas/1",
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Encerrar ronda" }));
    expect(screen.getByTestId("encerrar")).toHaveTextContent("1");
  });

  it("no celular, a ronda em andamento com salas faltando mostra Continuar ronda (STC-1216)", async () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    onTestFinished(() => void vi.mocked(useMediaQuery).mockReturnValue(false));
    renderizar([
      ronda(1, { data_prevista: "2026-11-13", situacao: "em_andamento", salas_total: 4, salas_finalizadas: 1 }),
      ronda(2, {
        unidade_nome: "Macaé",
        data_prevista: "2026-11-13",
        situacao: "em_andamento",
        salas_total: 2,
        salas_finalizadas: 2,
      }),
    ]);
    expect(await screen.findByText("1 de 4 salas feitas · faltam 3")).toBeInTheDocument();
    const continuar = screen.getAllByRole("link", { name: "Continuar ronda" });
    expect(continuar).toHaveLength(1);
    expect(continuar[0]).toHaveAttribute("href", "/modulos/gestao-manutencao/rondas/1");
    // Com todas as salas feitas, o Encerrar volta ao cartão, em destaque.
    expect(screen.getByText("2 de 2 salas feitas")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Encerrar ronda" })).toHaveLength(1);
  });

  it("não vê duração suspeita: nem cartão, nem filtro, nem busca dos indicadores (STC-1048)", async () => {
    // A API manda a contagem nula ao profissional.
    renderizar([
      ronda(1, { data_prevista: "2026-11-13", situacao: "em_andamento", salas_total: 4, salas_finalizadas: 1 }),
    ]);

    expect(await screen.findByRole("heading", { name: "Hoje" })).toBeInTheDocument();
    expect(screen.queryByText(/duração suspeita/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Cumprimento")).not.toBeInTheDocument();
    expect(buscarIndicadores).not.toHaveBeenCalled();
  });

  it("sem ronda hoje, avisa e mostra as próximas", async () => {
    renderizar([ronda(2, { data_prevista: "2026-11-16" })]);
    expect(await screen.findByText("Nenhuma ronda para você hoje.")).toBeInTheDocument();
    expect(screen.getByText("seg 16/11")).toBeInTheDocument();
  });

  it("a semana acompanha a virada do dia com a tela aberta (code review)", async () => {
    renderizar([]);
    await screen.findByText("Nenhuma ronda para você nos próximos 7 dias");
    expect(listarRondas).toHaveBeenCalledWith({ data_de: "2026-11-13", data_ate: "2026-11-19" });
    vi.setSystemTime(new Date(2026, 10, 14, 0, 10));
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await vi.waitFor(() =>
      expect(listarRondas).toHaveBeenCalledWith({ data_de: "2026-11-14", data_ate: "2026-11-20" }),
    );
  });

  it("atualização que falha avisa que as rondas podem estar desatualizadas (code review)", async () => {
    renderizar([ronda(1, { data_prevista: "2026-11-16" })]);
    expect(await screen.findByText("seg 16/11")).toBeInTheDocument();
    // A busca seguinte (aqui, a da virada do dia) falha com a lista na tela.
    vi.mocked(listarRondas).mockRejectedValue(new Error("rede"));
    vi.setSystemTime(new Date(2026, 10, 14, 0, 10));
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível atualizar as suas rondas; as abaixo podem estar desatualizadas.",
    );
    // A lista que já estava na tela continua.
    expect(screen.getByText("seg 16/11")).toBeInTheDocument();
  });

  it("sem nenhuma ronda na semana", async () => {
    renderizar([]);
    expect(
      await screen.findByText("Nenhuma ronda para você nos próximos 7 dias"),
    ).toBeInTheDocument();
  });
});

describe("Rondas no celular (STC-1214)", () => {
  beforeEach(() => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
  });

  // Hoje é 13/11/2026.
  const ENCERRADAS = [
    ronda(1, { data_prevista: "2026-11-10", situacao: "realizada", salas_total: 5, salas_finalizadas: 5 }),
    ronda(2, { data_prevista: "2026-11-11", situacao: "realizada_parcialmente", salas_total: 5, salas_finalizadas: 3 }),
    ronda(3, { data_prevista: "2026-11-12", origem: "manual", situacao: "nao_realizada" }),
    // Fora do painel, como no Cumprimento: surpresa e não programada.
    ronda(4, { data_prevista: "2026-11-12", origem: "surpresa", situacao: "realizada_parcialmente", salas_total: 4, salas_finalizadas: 1 }),
    ronda(5, { data_prevista: "2026-11-09", origem: "nao_programada", situacao: "realizada_parcialmente", salas_total: 6, salas_finalizadas: 1 }),
    ronda(6, { data_prevista: "2026-11-13", situacao: "em_andamento", salas_total: 4, salas_finalizadas: 1, inicio: "2026-11-13T11:12:00Z" }),
    ronda(7, { data_prevista: "2026-11-13" }),
  ];

  it("o painel conta só as programadas e manuais, e o quadro mostra exatamente essas rondas", async () => {
    const user = userEvent.setup();
    renderizar(ENCERRADAS);
    const painel = await screen.findByRole("region", { name: "Rondas encerradas" });
    expect(painel).toHaveTextContent("33,3%cumpridas · 1 de 3 realizada por completo");
    expect(painel).toHaveTextContent("2 salas ficaram sem inspeção nas parciais");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByText("7 rondas")).toBeInTheDocument();

    const parcial = within(painel).getByRole("button", { name: "1 parcial" });
    await user.click(parcial);
    expect(parcial).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("1 ronda")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /11\/11\/2026/ })).toBeInTheDocument();
    expect(painel).toHaveTextContent("Com sala que ficou para trás");
    // O quadro não conta como filtro da folha.
    expect(screen.getByRole("button", { name: "Filtros" })).toBeInTheDocument();

    await user.click(parcial);
    expect(screen.getByText("7 rondas")).toBeInTheDocument();
  });

  it("um filtro rápido por vez, entre os quadros e os botões", async () => {
    const user = userEvent.setup();
    const aValidar = ronda(8, { data_prevista: "2026-11-10", situacao: "realizada", salas_total: 2, salas_finalizadas: 2, pode_validar: true });
    renderizar([], "", undefined, (filtro) =>
      (filtro as { validacao?: string }).validacao === "pendente"
        ? [aValidar]
        : [...ENCERRADAS, ronda(9, { data_prevista: "2026-11-11", situacao: "realizada", salas_total: 3, salas_finalizadas: 3, salas_duracao_suspeita: 2 })],
    );
    const hoje = await screen.findByRole("button", { name: "Hoje: 2, 1 em andamento" });
    const suspeitas = screen.getByRole("button", { name: "Duração suspeita: 2, salas em 1 ronda" });
    const validar = await screen.findByRole("button", { name: "A validar: 1, ronda" });

    await user.click(hoje);
    expect(screen.getByText("2 rondas")).toBeInTheDocument();
    await user.click(suspeitas);
    expect(hoje).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("1 ronda")).toBeInTheDocument();
    await user.click(validar);
    expect(suspeitas).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("link", { name: /10\/11\/2026/ })).toBeInTheDocument();

    // Sem semáforo: só o número de não realizadas em vermelho (STC-1277).
    const naoRealizadas = screen.getByRole("button", { name: "1 não realizada" });
    expect(within(naoRealizadas).getByText("1")).toHaveClass("text-red-600");
    const quadros = within(screen.getByRole("group", { name: "Filtrar pela situação" })).getAllByRole("button");
    for (const quadro of quadros) expect(quadro.innerHTML).not.toMatch(/emerald|amber/);
    await user.click(screen.getByRole("button", { name: "1 não realizada" }));
    expect(validar).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("1 ronda")).toBeInTheDocument();
    expect(screen.getByText("Só voltam a valer se remarcadas")).toBeInTheDocument();
  });

  it("cartões com data completa, hoje primeiro, e Remarcar direto na não realizada", async () => {
    const user = userEvent.setup();
    renderizar(ENCERRADAS);
    const lista = await screen.findByRole("list", { name: "Rondas" });
    const titulos = within(lista)
      .getAllByRole("link", { name: /^Abrir a ronda/ })
      .map((link) => link.getAttribute("aria-label")?.match(/\d\d\/\d\d\/\d{4}/)?.[0]);
    // Hoje, depois as que passaram da mais recente para trás.
    expect(titulos).toEqual(["13/11/2026", "13/11/2026", "12/11/2026", "12/11/2026", "11/11/2026", "10/11/2026", "09/11/2026"]);

    const emAndamento = screen.getByRole("progressbar", { name: "Salas finalizadas" }).closest("li")!;
    expect(emAndamento).toHaveTextContent("hoje · Carlos Souza");
    // Sem horário e sem a barra lateral no cartão (STC-1277).
    expect(emAndamento).not.toHaveTextContent("desde");
    expect(emAndamento.className).not.toMatch(/border-l-4/);
    expect(emAndamento).toHaveTextContent("1 de 4 salas");
    // Só a não realizada que pode ser remarcada tem o botão no cartão.
    const remarcar = screen.getByRole("button", { name: "Remarcar" });
    const manual = remarcar.closest("li")!;
    expect(manual).toHaveTextContent("ontem · Carlos Souza · Fora da programação");
    await user.click(remarcar);
    expect(screen.getByTestId("remarcar")).toHaveTextContent("3");
    expect(push).not.toHaveBeenCalled();

    await user.click(manual);
    expect(push).toHaveBeenCalledWith("/modulos/gestao-manutencao/rondas/3");
  });

  it("a folha tem período, unidade, responsável e situação, e só vale ao aplicar", async () => {
    const user = userEvent.setup();
    renderizar(ENCERRADAS);
    await screen.findByRole("region", { name: "Rondas encerradas" });

    await user.click(screen.getByRole("button", { name: "Filtros" }));
    expect(screen.getByLabelText("De")).toHaveValue("2026-11-06");
    await user.click(screen.getByRole("combobox", { name: "Situação" }));
    await user.click(await screen.findByRole("option", { name: "Prevista" }));
    expect(screen.getByText("7 rondas")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Aplicar" }));
    expect(screen.getByText("1 ronda")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filtros, 1 ativo" })).toBeInTheDocument();
  });

  it("período invertido na folha não deixa aplicar", async () => {
    const user = userEvent.setup();
    renderizar(ENCERRADAS);
    await screen.findByRole("region", { name: "Rondas encerradas" });

    await user.click(screen.getByRole("button", { name: "Filtros" }));
    const ate = screen.getByLabelText("Até");
    await user.clear(ate);
    await user.type(ate, "2026-11-01");

    expect(screen.getByRole("alert")).toHaveTextContent("A data final vem depois da inicial.");
    expect(screen.getByRole("button", { name: "Aplicar" })).toBeDisabled();
  });

  it("unidade escolhida que a pessoa não gere: o painel fica só com os quadros", async () => {
    renderizar(
      [ronda(1, { unidade: 2, unidade_nome: "Macaé", data_prevista: "2026-11-10", situacao: "nao_realizada", pode_gerir: false })],
      "unidade=2",
      [unidade(1, "Niterói"), unidade(2, "Macaé", { pode_gerir: false })],
    );
    const painel = await screen.findByRole("region", { name: "Rondas encerradas" });
    expect(within(painel).getByRole("button", { name: "1 não realizada" })).toBeInTheDocument();
    expect(painel).not.toHaveTextContent("cumpridas");
    expect(painel).not.toHaveTextContent("sem inspeção");
  });

  it("+ Surpresa na barra para quem faz ronda surpresa", async () => {
    renderizar(ENCERRADAS);
    expect(await screen.findByRole("button", { name: "Ronda surpresa" })).toHaveTextContent("Surpresa");
  });
});
