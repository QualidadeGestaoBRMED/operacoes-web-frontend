import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter, useSearchParams } from "next/navigation";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IndicadoresDasOcorrencias, Ocorrencia } from "@/types/gestaoManutencao";
import { PainelOcorrencias } from "./PainelOcorrencias";

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
  usePathname: () => "/modulos/gestao-manutencao/ocorrencias",
  useSearchParams: vi.fn(),
}));
vi.mock("@/hooks/useMediaQuery", () => ({ useMediaQuery: vi.fn(() => false) }));
const alcance = vi.hoisted(() => ({ atual: "completo" }));
vi.mock("@/hooks/useModulosNavegacao", () => ({
  useAlcanceNoModulo: () => alcance.atual,
  veSoOsProprios: (valor: string) => valor !== "completo",
}));
vi.mock("@/lib/ocorrenciasManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/ocorrenciasManutencao")>()),
  listarOcorrencias: vi.fn(),
}));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  buscarIndicadores: vi.fn(),
  buscarRonda: vi.fn(),
  listarUnidadesManutencao: vi.fn(),
}));
vi.mock("./DetalheOcorrencia", () => ({
  DetalheOcorrencia: ({
    ocorrenciaId,
    onCancelar,
  }: {
    ocorrenciaId: number | null;
    onCancelar: (ocorrencia: { id: number }) => void;
  }) =>
    ocorrenciaId === null ? null : (
      <div data-testid="detalhe">
        {ocorrenciaId}
        <button type="button" onClick={() => onCancelar({ id: ocorrenciaId })}>
          Cancelar ocorrência
        </button>
      </div>
    ),
}));
vi.mock("./ModalCancelarOcorrencia", () => ({ ModalCancelarOcorrencia: () => null }));

import { buscarIndicadores, buscarRonda, listarUnidadesManutencao } from "@/lib/gestaoManutencao";
import { listarOcorrencias } from "@/lib/ocorrenciasManutencao";
import { useMediaQuery } from "@/hooks/useMediaQuery";

const replace = vi.fn();
const push = vi.fn();

function indicadoresDasOcorrencias(
  dados: Partial<IndicadoresDasOcorrencias> = {},
): IndicadoresDasOcorrencias {
  return {
    registradas: 10,
    fora_de_rota: 2,
    concluidas: 5,
    canceladas: 1,
    tempo_medio_ate_conclusao_segundos: 5 * 3600 + 120,
    em_aberto: {
      total: 4,
      tempo_medio_em_aberto_segundos: 3 * 86_400 + 600,
      por_status: {
        aberta: 3,
        em_execucao: 0,
        aguardando_orcamento: 0,
        aguardando_material: 0,
        aguardando_terceiro: 1,
        aguardando_validacao: 0,
      },
      por_classificacao: {
        correcao_imediata: 3,
        depende_orcamento: 0,
        depende_material: 0,
        depende_terceiro: 1,
      },
      por_categoria: { infraestrutura: 4, mobiliario: 0, outros: 0, sem_equipamento: 0 },
    },
    equipamentos_mais_recorrentes: [
      {
        equipamento: 5,
        nome: "Ar-condicionado 1",
        categoria: "infraestrutura",
        sala: 10,
        sala_nome: "Recepção",
        unidade: 1,
        unidade_nome: "Niterói",
        quantidade: 3,
      },
    ],
    ...dados,
  };
}

function comIndicadores(dados: Partial<IndicadoresDasOcorrencias> = {}) {
  vi.mocked(buscarIndicadores).mockResolvedValue({
    periodo: { data_de: "2026-10-26", data_ate: "2026-11-24" },
    rondas: null,
    ocorrencias: indicadoresDasOcorrencias(dados),
  });
}

function ocorrencia(id: number, dados: Partial<Ocorrencia> = {}): Ocorrencia {
  return {
    id,
    unidade: { id: 1, nome: "Niterói" },
    sala: { id: 10, nome: "Recepção" },
    equipamento: { id: 5, nome: "Ar-condicionado", identificacao: "", categoria: "infraestrutura" },
    item_verificacao: { id: 3, descricao: "Está funcionando?" },
    inspecao_sala: 40,
    origem: "ronda",
    descricao: `Problema ${id}`,
    classificacao_tratativa: "correcao_imediata",
    prioridade: null,
    status: "aberta",
    responsavel: { id: 7, nome: "Carlos Souza" },
    aberta_por: "Carlos Souza",
    aberta_em: "2026-11-18T10:00:00-03:00",
    prazo_previsto: null,
    constatacoes_vinculadas: 0,
    ronda: null,
    prazo_do_card: null,
    ...dados,
  };
}

/** Os testes da lista são da visão por ocorrência (a de antes da STC-1161);
 * os da visão por ronda pedem `visao=ronda` ou a abrem sem o parâmetro. */
function renderizar(busca = "", visao: "ocorrencia" | "padrao" = "padrao") {
  const params = new URLSearchParams(busca);
  if (visao === "ocorrencia" && !params.has("visao")) params.set("visao", "ocorrencia");
  vi.mocked(useSearchParams).mockReturnValue(
    params as unknown as ReturnType<typeof useSearchParams>,
  );
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <PainelOcorrencias />
    </SWRConfig>,
  );
}

function linhasDaTabela() {
  return within(screen.getByRole("table")).getAllByRole("row").slice(1);
}

beforeEach(() => {
  vi.resetAllMocks();
  alcance.atual = "completo";
  vi.mocked(useRouter).mockReturnValue({ replace, push } as unknown as ReturnType<typeof useRouter>);
  vi.mocked(listarUnidadesManutencao).mockResolvedValue([]);
  comIndicadores();
  vi.mocked(listarOcorrencias).mockResolvedValue([
    ocorrencia(1),
    ocorrencia(2, { status: "concluida", unidade: { id: 2, nome: "Santos" } }),
    ocorrencia(3, { status: "aguardando_terceiro", classificacao_tratativa: "depende_terceiro" }),
  ]);
});

describe("PainelOcorrencias (STC-1043)", () => {
  it("abre nas Em aberto, com onde e o quê", async () => {
    renderizar("", "ocorrencia");

    expect(await screen.findByText("Problema 1")).toBeInTheDocument();
    expect(linhasDaTabela()).toHaveLength(2);
    expect(screen.queryByText("Problema 2")).not.toBeInTheDocument();
    expect(screen.getAllByText("Recepção · Ar-condicionado")).toHaveLength(2);
    expect(screen.getByText("2 ocorrências")).toBeInTheDocument();
  });

  it("Todos os status pela URL mostra também as encerradas", async () => {
    renderizar("status=todos", "ocorrencia");

    expect(await screen.findByText("Problema 2")).toBeInTheDocument();
    expect(linhasDaTabela()).toHaveLength(3);
  });

  it("escolher Todos os status vai para a URL", async () => {
    const user = userEvent.setup();
    renderizar("", "ocorrencia");
    await screen.findByText("Problema 1");

    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(await screen.findByRole("option", { name: "Todos os status" }));

    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias?visao=ocorrencia&status=todos", {
      scroll: false,
    });
  });

  it("sem ocorrência e sem filtro, o aviso não manda mudar os filtros", async () => {
    vi.mocked(listarOcorrencias).mockResolvedValue([]);
    renderizar();

    expect(await screen.findByText("Nenhuma ocorrência em aberto")).toBeInTheDocument();
    expect(screen.queryByText("Mude o período ou os filtros.")).not.toBeInTheDocument();
  });

  it("com filtro e nada encontrado, sugere mudar os filtros", async () => {
    renderizar("unidade=99");

    expect(await screen.findByText("Nenhuma ocorrência encontrada")).toBeInTheDocument();
    expect(screen.getByText("Mude o período ou os filtros.")).toBeInTheDocument();
  });

  it("abre filtrada pela URL: unidade e só as em aberto (atalho da tela Unidades)", async () => {
    renderizar("unidade=1&status=abertas", "ocorrencia");

    expect(await screen.findByText("Problema 1")).toBeInTheDocument();
    expect(screen.getByText("Problema 3")).toBeInTheDocument();
    expect(screen.queryByText("Problema 2")).not.toBeInTheDocument();
  });

  it("abre o detalhe pela URL (link do card no Gestor de Demandas)", async () => {
    renderizar("ocorrencia=3");

    expect(await screen.findByTestId("detalhe")).toHaveTextContent("3");
  });

  it("cancelar fecha o detalhe na hora, sem esperar a URL mudar", async () => {
    const user = userEvent.setup();
    renderizar("ocorrencia=3");

    await user.click(within(await screen.findByTestId("detalhe")).getByRole("button"));

    expect(screen.queryByTestId("detalhe")).not.toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias", { scroll: false });
  });

  it("clicar na linha põe a ocorrência na URL", async () => {
    const user = userEvent.setup();
    renderizar("", "ocorrencia");

    await user.click(await screen.findByText("Problema 3"));

    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias?visao=ocorrencia&ocorrencia=3", {
      scroll: false,
    });
  });

  it("período invertido avisa e não busca de novo", async () => {
    const user = userEvent.setup();
    renderizar("", "ocorrencia");
    await screen.findByText("Problema 1");

    await user.type(screen.getByLabelText("De"), "2026-11-20");
    await user.type(screen.getByLabelText("Até"), "2026-11-01");

    expect(screen.getByRole("alert")).toHaveTextContent("A data final vem depois da inicial.");
    expect(listarOcorrencias).not.toHaveBeenCalledWith({
      data_de: "2026-11-20",
      data_ate: "2026-11-01",
    });
  });

  it("trocar a unidade pela URL volta a sala para todas", async () => {
    const user = userEvent.setup();
    vi.mocked(useSearchParams).mockReturnValue(
      new URLSearchParams("unidade=1&visao=ocorrencia") as unknown as ReturnType<typeof useSearchParams>,
    );
    const { rerender } = render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <PainelOcorrencias />
      </SWRConfig>,
    );
    await screen.findByText("Problema 1");
    await user.click(screen.getByRole("combobox", { name: "Sala" }));
    await user.click(await screen.findByRole("option", { name: "Recepção" }));
    expect(screen.getByRole("combobox", { name: "Sala" })).toHaveTextContent("Recepção");

    vi.mocked(useSearchParams).mockReturnValue(
      new URLSearchParams("unidade=2&visao=ocorrencia") as unknown as ReturnType<typeof useSearchParams>,
    );
    rerender(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <PainelOcorrencias />
      </SWRConfig>,
    );

    expect(screen.getByRole("combobox", { name: "Sala" })).toHaveTextContent("Todas as salas");
  });
});

describe("Cartões de resumo (STC-1048)", () => {
  function cartao(rotulo: string) {
    return screen.getByText(rotulo, { selector: "div" }).closest(".rounded-xl") as HTMLElement;
  }

  it("em aberto, registradas, concluídas e o equipamento mais recorrente", async () => {
    renderizar("unidade=1");

    expect(await screen.findByText("há 3 dias em média")).toBeInTheDocument();
    expect(cartao("Em aberto")).toHaveTextContent("4");
    expect(cartao("Em aberto")).toHaveAttribute(
      "title",
      "Hoje, de qualquer data. Segue a unidade; os outros filtros, não. Aberta: 3 · Aguardando terceiro: 1.",
    );
    expect(cartao("Registradas")).toHaveTextContent("10");
    expect(cartao("Registradas")).toHaveTextContent("2 fora de rota");
    expect(cartao("Concluídas")).toHaveTextContent("5");
    expect(cartao("Concluídas")).toHaveTextContent("em 5 h em média");
    expect(cartao("Mais recorrente")).toHaveTextContent("3");
    expect(cartao("Mais recorrente")).toHaveTextContent("Ar-condicionado 1 · Recepção");
    // Sem período escolhido, a API usa os últimos 30 dias; a unidade vem da tela.
    expect(buscarIndicadores).toHaveBeenCalledWith({ unidade: 1 });
  });

  it("os cartões seguem o período escolhido", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText("há 3 dias em média");

    await user.type(screen.getByLabelText("De"), "2026-11-01");
    await user.type(screen.getByLabelText("Até"), "2026-11-20");

    expect(buscarIndicadores).toHaveBeenLastCalledWith({
      data_de: "2026-11-01",
      data_ate: "2026-11-20",
      unidade: undefined,
    });
  });

  it("Mais recorrente abre a Recorrência no período e na unidade dos cartões", async () => {
    const user = userEvent.setup();
    renderizar("unidade=1");
    await screen.findByText("há 3 dias em média");

    await user.click(screen.getByRole("button", { name: /Mais recorrente/ }));

    expect(push).toHaveBeenCalledWith(
      "/modulos/gestao-manutencao/ocorrencias/recorrencia?data_de=2026-10-26&data_ate=2026-11-24&unidade=1",
    );
  });

  it("sem nada no período", async () => {
    comIndicadores({
      registradas: 0,
      fora_de_rota: 0,
      concluidas: 0,
      tempo_medio_ate_conclusao_segundos: null,
      em_aberto: { ...indicadoresDasOcorrencias().em_aberto, total: 0, tempo_medio_em_aberto_segundos: null },
      equipamentos_mais_recorrentes: [],
    });
    renderizar();

    expect(await screen.findByText("nenhuma em aberto")).toBeInTheDocument();
    expect(screen.getByText("nenhuma no período")).toBeInTheDocument();
    expect(screen.getByText("nenhum equipamento repetido")).toBeInTheDocument();
  });

  it("só Já corrigi entre as concluídas: a legenda diz que foram corrigidas na hora (UX)", async () => {
    comIndicadores({ concluidas: 2, tempo_medio_ate_conclusao_segundos: null });
    renderizar();

    expect(await screen.findByText("todas corrigidas na hora")).toBeInTheDocument();
    expect(cartao("Concluídas")).toHaveTextContent("2");
    expect(screen.queryByText("nenhuma no período")).not.toBeInTheDocument();
  });

  it("o período e a unidade dos cartões ficam escritos acima deles (UX)", async () => {
    vi.mocked(listarUnidadesManutencao).mockResolvedValue([
      { id: 1, nome: "Niterói" },
    ] as unknown as Awaited<ReturnType<typeof listarUnidadesManutencao>>);
    renderizar("unidade=1");

    expect(await screen.findByText(/Resumo de 26\/10\/2026 a 24\/11\/2026 · Niterói/)).toBeInTheDocument();
  });

  it("sem unidade filtrada, o resumo é de todas as unidades (UX)", async () => {
    renderizar();

    expect(
      await screen.findByText(/Resumo de 26\/10\/2026 a 24\/11\/2026 · todas as unidades/),
    ).toBeInTheDocument();
  });

  it("quem não gere nenhuma unidade fica só com a lista, sem cartões nem busca dos indicadores (code review)", async () => {
    alcance.atual = "proprios";
    renderizar("", "ocorrencia");

    expect(await screen.findByText("Problema 1")).toBeInTheDocument();
    expect(screen.queryByText("Mais recorrente")).not.toBeInTheDocument();
    expect(screen.queryByText(/Resumo de/)).not.toBeInTheDocument();
    expect(buscarIndicadores).not.toHaveBeenCalled();
  });

  it("equipamento com uma ocorrência só não é recorrente (análise de falhas)", async () => {
    comIndicadores({
      equipamentos_mais_recorrentes: [
        { ...indicadoresDasOcorrencias().equipamentos_mais_recorrentes[0], quantidade: 1 },
      ],
    });
    renderizar();

    expect(await screen.findByText("nenhum equipamento repetido")).toBeInTheDocument();
    expect(cartao("Mais recorrente")).toHaveTextContent("—");
    expect(screen.queryByText("Ar-condicionado 1 · Recepção")).not.toBeInTheDocument();
  });

  it("enquanto carregam, os cartões reservam o espaço (code review)", async () => {
    vi.mocked(buscarIndicadores).mockReturnValue(new Promise(() => {}));
    renderizar();

    expect(await screen.findByRole("status")).toHaveTextContent("Carregando o resumo das ocorrências");
    expect(screen.queryByText("Mais recorrente")).not.toBeInTheDocument();
  });

  it("trocando a unidade, os números da anterior não ficam com o nome da nova (code review)", async () => {
    vi.mocked(listarUnidadesManutencao).mockResolvedValue([
      { id: 1, nome: "Niterói" },
      { id: 2, nome: "Macaé" },
    ] as unknown as Awaited<ReturnType<typeof listarUnidadesManutencao>>);
    vi.mocked(useSearchParams).mockReturnValue(
      new URLSearchParams("unidade=1") as unknown as ReturnType<typeof useSearchParams>,
    );
    // Elemento novo a cada render: o mesmo objeto faria o React pular o render.
    const arvore = () => (
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <PainelOcorrencias />
      </SWRConfig>
    );
    const { rerender } = render(arvore());
    expect(await screen.findByText(/Resumo de .* · Niterói/)).toBeInTheDocument();

    vi.mocked(buscarIndicadores).mockReturnValue(new Promise(() => {}));
    vi.mocked(useSearchParams).mockReturnValue(
      new URLSearchParams("unidade=2") as unknown as ReturnType<typeof useSearchParams>,
    );
    rerender(arvore());

    expect(await screen.findByRole("status")).toHaveTextContent("Carregando o resumo das ocorrências");
    expect(screen.queryByText(/Resumo de .* · Macaé/)).not.toBeInTheDocument();
    expect(screen.queryByText("Mais recorrente")).not.toBeInTheDocument();
  });

  it("na falha, Tentar novamente busca o resumo de novo (code review)", async () => {
    const user = userEvent.setup();
    vi.mocked(buscarIndicadores).mockRejectedValueOnce(new Error("falhou"));
    renderizar();

    await screen.findByText(/Não foi possível carregar o resumo das ocorrências/);
    comIndicadores();
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(await screen.findByText("Mais recorrente")).toBeInTheDocument();
  });

  it("na falha, avisa em vez de mostrar números (análise de falhas)", async () => {
    vi.mocked(buscarIndicadores).mockRejectedValue(new Error("falhou"));
    renderizar("", "ocorrencia");

    expect(await screen.findByText(/Não foi possível carregar o resumo das ocorrências/)).toBeInTheDocument();
    expect(screen.queryByText("Mais recorrente")).not.toBeInTheDocument();
    // A lista segue normal.
    expect(await screen.findByText("Problema 1")).toBeInTheDocument();
  });
});

describe("Atalho da Recorrência (STC-1048, UX)", () => {
  beforeEach(() => {
    vi.mocked(listarOcorrencias).mockResolvedValue([
      ocorrencia(1),
      ocorrencia(3, { status: "concluida" }),
      ocorrencia(4, {
        equipamento: { id: 6, nome: "Maca", identificacao: "", categoria: "mobiliario" },
      }),
      ocorrencia(5, { sala: { id: 11, nome: "Consultório 2" } }),
    ]);
  });

  it("abre com o período, a sala e o equipamento da URL, em todos os status", async () => {
    renderizar(
      "unidade=1&sala=10&equipamento=5&status=todos&data_de=2026-11-01&data_ate=2026-11-20",
    );

    expect(await screen.findByText("Problema 1")).toBeInTheDocument();
    expect(screen.getByText("Problema 3")).toBeInTheDocument();
    expect(screen.queryByText("Problema 4")).not.toBeInTheDocument();
    expect(screen.queryByText("Problema 5")).not.toBeInTheDocument();
    expect(screen.getByLabelText("De")).toHaveValue("2026-11-01");
    expect(screen.getByLabelText("Até")).toHaveValue("2026-11-20");
    expect(listarOcorrencias).toHaveBeenCalledWith(
      expect.objectContaining({ data_de: "2026-11-01", data_ate: "2026-11-20" }),
    );
  });

  it("o filtro do equipamento aparece e sai pela URL", async () => {
    const user = userEvent.setup();
    renderizar("unidade=1&equipamento=5&status=todos");

    await user.click(
      await screen.findByRole("button", { name: "Tirar o filtro do equipamento Ar-condicionado" }),
    );

    expect(replace).toHaveBeenLastCalledWith(
      "/modulos/gestao-manutencao/ocorrencias?unidade=1&status=todos",
      { scroll: false },
    );
  });

  it("chegando pela Recorrência, avisa que a lista mostra as canceladas e abre na categoria", async () => {
    vi.mocked(listarOcorrencias).mockResolvedValue([
      ocorrencia(1),
      ocorrencia(6, {
        equipamento: { id: 6, nome: "Maca", identificacao: "", categoria: "mobiliario" },
      }),
    ]);
    renderizar("unidade=1&status=todos&categoria=infraestrutura&recorrencia=1", "ocorrencia");

    expect(await screen.findByText("Problema 1")).toBeInTheDocument();
    expect(screen.queryByText("Problema 6")).not.toBeInTheDocument();
    expect(screen.getByText("Inclui as canceladas, que a Recorrência não conta.")).toBeInTheDocument();
  });

  it("categoria inválida na URL é ignorada, inclusive nomes herdados de objeto (code review)", async () => {
    renderizar("categoria=toString&status=todos", "ocorrencia");

    expect(await screen.findByText("Problema 1")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Categoria" })).toHaveTextContent("Todas as categorias");
  });

  it("trocar a sala tira a sala e o equipamento da URL (análise de falhas)", async () => {
    const user = userEvent.setup();
    renderizar("unidade=1&sala=10&equipamento=5&status=todos&data_de=2026-11-01");
    await screen.findByText("Problema 1");

    await user.click(screen.getByRole("combobox", { name: "Sala" }));
    await user.click(await screen.findByRole("option", { name: "Todas as salas" }));

    expect(replace).toHaveBeenLastCalledWith(
      "/modulos/gestao-manutencao/ocorrencias?unidade=1&status=todos&data_de=2026-11-01",
      { scroll: false },
    );
  });

  it("trocar a unidade tira a sala e o equipamento da URL (análise de falhas)", async () => {
    const user = userEvent.setup();
    renderizar("unidade=1&sala=10&equipamento=5&status=todos");
    await screen.findByText("Problema 1");

    await user.click(screen.getByRole("combobox", { name: "Unidade" }));
    await user.click(await screen.findByRole("option", { name: "Todas as unidades" }));

    expect(replace).toHaveBeenLastCalledWith(
      "/modulos/gestao-manutencao/ocorrencias?status=todos",
      { scroll: false },
    );
  });

  it("Limpar filtros tira da URL também o que a Recorrência mandou (análise de falhas)", async () => {
    const user = userEvent.setup();
    renderizar(
      "unidade=1&sala=10&equipamento=5&status=todos&categoria=infraestrutura&data_de=2026-11-01&data_ate=2026-11-20&recorrencia=1",
    );
    await screen.findByText("Problema 1");

    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));

    expect(replace).toHaveBeenLastCalledWith("/modulos/gestao-manutencao/ocorrencias", {
      scroll: false,
    });
    expect(screen.getByLabelText("De")).toHaveValue("");
  });

  describe("filtro por ronda, do card no Gestor de Demandas (STC-1147)", () => {
    beforeEach(() => {
      vi.mocked(listarOcorrencias).mockResolvedValue([
        ocorrencia(1),
        ocorrencia(2, { status: "concluida" }),
      ]);
      vi.mocked(buscarRonda).mockResolvedValue({
        id: 3,
        data_prevista: "2026-11-20",
        unidade_nome: "Niterói",
      } as Awaited<ReturnType<typeof buscarRonda>>);
    });

    it("busca as da ronda, em todos os status, com a ronda no lugar do período", async () => {
      renderizar("ronda=3", "ocorrencia");

      expect(
        await screen.findByRole("button", { name: "Tirar o filtro: Ronda de 20/11/2026 em Niterói" }),
      ).toBeInTheDocument();
      expect(listarOcorrencias).toHaveBeenCalledWith({ ronda: 3 });
      expect(screen.queryByLabelText("De")).not.toBeInTheDocument();
      // Concluída aparece: a ronda abre em "Todos os status".
      expect(await screen.findByText("Problema 2")).toBeInTheDocument();
    });

    it("enquanto a ronda carrega, o chip diz Ronda escolhida (análise de falhas)", async () => {
      vi.mocked(buscarRonda).mockReturnValue(new Promise(() => {}));
      renderizar("ronda=3");

      expect(
        await screen.findByRole("button", { name: "Tirar o filtro: Ronda escolhida" }),
      ).toBeInTheDocument();
    });

    it("com a ronda, sem os cartões do período (code review)", async () => {
      renderizar("ronda=3", "ocorrencia");

      expect(await screen.findByText("Problema 2")).toBeInTheDocument();
      expect(buscarIndicadores).not.toHaveBeenCalled();
      expect(screen.queryByText(/^Resumo de/)).not.toBeInTheDocument();
    });

    it("mostra o prazo do card da ronda, com Alterar prazo para quem pode (STC-1159)", async () => {
      vi.mocked(buscarRonda).mockResolvedValue({
        id: 3,
        data_prevista: "2026-11-20",
        unidade_nome: "Niterói",
        card: { demanda: 1800, prazo: "2026-12-01", pode_alterar_prazo: true, ocorrencias: 1 },
      } as Awaited<ReturnType<typeof buscarRonda>>);
      renderizar("ronda=3");

      expect(await screen.findByText("01/12/2026")).toBeInTheDocument();
      expect(screen.getByText(/Prazo do card:/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Alterar prazo" })).toBeInTheDocument();
    });

    it("sem permissão, o prazo do card aparece sem Alterar prazo (STC-1159)", async () => {
      vi.mocked(buscarRonda).mockResolvedValue({
        id: 3,
        data_prevista: "2026-11-20",
        unidade_nome: "Niterói",
        card: { demanda: 1800, prazo: "2026-12-01", pode_alterar_prazo: false, ocorrencias: 1 },
      } as Awaited<ReturnType<typeof buscarRonda>>);
      renderizar("ronda=3");

      expect(await screen.findByText("01/12/2026")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Alterar prazo" })).not.toBeInTheDocument();
    });

    it("tirar a ronda volta ao período e às Em aberto", async () => {
      const user = userEvent.setup();
      renderizar("ronda=3");

      await user.click(
        await screen.findByRole("button", { name: "Tirar o filtro: Ronda de 20/11/2026 em Niterói" }),
      );

      expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias", { scroll: false });
    });

    it("com a ronda, escolher Em aberto fica na URL", async () => {
      const user = userEvent.setup();
      renderizar("ronda=3");

      await user.click(await screen.findByRole("combobox", { name: "Status" }));
      await user.click(await screen.findByRole("option", { name: "Em aberto" }));

      expect(replace).toHaveBeenCalledWith(
        "/modulos/gestao-manutencao/ocorrencias?ronda=3&status=abertas",
        { scroll: false },
      );
    });
  });
});


describe("Por ronda (STC-1161)", () => {
  const daRonda = {
    origem: "ronda" as const,
    ronda: {
      id: 9,
      data_prevista: "2026-11-24",
      responsavel: "Paulo",
      ocorrencias: { total: 3, abertas: 2, aguardando_validacao: 1 },
    },
    prazo_do_card: "2026-12-01",
  };

  beforeEach(() => {
    vi.mocked(listarOcorrencias).mockResolvedValue([
      ocorrencia(1, daRonda),
      ocorrencia(2, { ...daRonda, status: "aguardando_validacao" }),
      ocorrencia(3, { origem: "avulsa", inspecao_sala: null, prazo_do_card: "2026-11-27" }),
    ]);
  });

  it("é o padrão: uma linha por ronda com as contagens da ronda inteira e uma por ocorrência fora dela", async () => {
    renderizar("status=todos", "padrao");

    const daRondaNaTabela = (await screen.findByText("Ronda de Paulo")).closest("tr") as HTMLElement;
    expect(within(daRondaNaTabela).getByText("3 não conformidades")).toBeInTheDocument();
    expect(within(daRondaNaTabela).getByText("1 em aberto")).toBeInTheDocument();
    expect(within(daRondaNaTabela).getByText("1 falta validar")).toBeInTheDocument();
    expect(within(daRondaNaTabela).getByText("01/12/2026")).toBeInTheDocument();
    expect(screen.getByText(/Fora da ronda · Problema 3/)).toBeInTheDocument();
    expect(screen.getByText("1 ronda · 1 fora da ronda")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Por ronda" })).toHaveAttribute("aria-pressed", "true");
  });

  it("abrir a ronda mostra as dela que passaram nos filtros; o clique abre o detalhe", async () => {
    const user = userEvent.setup();
    renderizar("status=todos", "padrao");

    const data = await screen.findByRole("button", { name: "24/11/2026" });
    expect(data).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Problema 1")).not.toBeInTheDocument();
    await user.click(data);
    expect(data).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Mostrando 2 de 3 pelos filtros.")).toBeInTheDocument();

    await user.click(screen.getByText("Problema 1"));
    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias?status=todos&ocorrencia=1", {
      scroll: false,
    });

    await user.click(data);
    expect(screen.queryByText("Problema 1")).not.toBeInTheDocument();
  });

  it("a ocorrência fora da ronda abre o detalhe direto", async () => {
    const user = userEvent.setup();
    renderizar("status=todos", "padrao");
    await user.click(await screen.findByText(/Fora da ronda · Problema 3/));
    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias?status=todos&ocorrencia=3", {
      scroll: false,
    });
  });

  it("o link do card (?ronda=) abre com a ronda já aberta", async () => {
    vi.mocked(buscarRonda).mockResolvedValue({
      id: 9,
      data_prevista: "2026-11-24",
      unidade_nome: "Niterói",
      card: null,
    } as unknown as Awaited<ReturnType<typeof buscarRonda>>);
    renderizar("ronda=9", "padrao");

    expect(await screen.findByText("Problema 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "24/11/2026" })).toHaveAttribute("aria-expanded", "true");
  });

  it("Por ocorrência vai para a URL; o atalho do equipamento abre por ocorrência", async () => {
    const user = userEvent.setup();
    renderizar("", "padrao");
    await user.click(await screen.findByRole("button", { name: "Por ocorrência" }));
    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias?visao=ocorrencia", {
      scroll: false,
    });
  });

  it("com o equipamento na URL, a padrão é por ocorrência e Por ronda fica na URL", async () => {
    const user = userEvent.setup();
    renderizar("equipamento=5", "padrao");
    expect(await screen.findByRole("button", { name: "Por ocorrência" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(screen.getByRole("button", { name: "Por ronda" }));
    expect(replace).toHaveBeenCalledWith(
      "/modulos/gestao-manutencao/ocorrencias?equipamento=5&visao=ronda",
      { scroll: false },
    );
  });

  it("as canceladas ficam à parte do total, sem bagunçar o Mostrando N de M (análise de falhas)", async () => {
    vi.mocked(listarOcorrencias).mockResolvedValue([
      ocorrencia(1, daRonda),
      ocorrencia(2, { ...daRonda, status: "aguardando_validacao" }),
      ocorrencia(4, { ...daRonda, status: "cancelada" }),
    ]);
    const user = userEvent.setup();
    renderizar("status=todos", "padrao");

    expect(await screen.findByText("3 não conformidades · 1 cancelada")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "24/11/2026" }));
    expect(screen.getByText("Mostrando 2 de 3 pelos filtros.")).toBeInTheDocument();
    expect(screen.getByText("Problema 4")).toBeInTheDocument();
  });

  it("prazo vencido com pendência fica em vermelho; sem pendência, não", async () => {
    vi.mocked(listarOcorrencias).mockResolvedValue([
      ocorrencia(1, { ...daRonda, prazo_do_card: "2026-01-05" }),
      ocorrencia(5, {
        origem: "avulsa",
        inspecao_sala: null,
        status: "concluida",
        prazo_do_card: "2026-01-06",
      }),
    ]);
    renderizar("status=todos", "padrao");

    expect(await screen.findByText(/05\/01\/2026/)).toHaveTextContent("05/01/2026 (vencido)");
    expect(screen.getByText("06/01/2026")).not.toHaveClass("text-red-700");
  });

  it("no celular, o cartão traz a unidade no título e abre as ocorrências da ronda (STC-1215)", async () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    const user = userEvent.setup();
    renderizar("status=todos", "padrao");

    const linha = await screen.findByText(/^Ronda de 24\/11\/2026 ter · Paulo · 3 não conformidades$/);
    const cartao = linha.closest("article") as HTMLElement;
    expect(within(cartao).getByText("Niterói")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    await user.click(within(cartao).getByRole("button", { expanded: false }));
    expect(within(cartao).getByText("Problema 1")).toBeInTheDocument();
  });

  it("no celular, o prazo vem em palavras, em vermelho com algo em aberto (STC-1215)", async () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    renderizar("status=todos", "padrao");

    const cartao = (await screen.findByText(/^Ronda de 24\/11\/2026/)).closest("article") as HTMLElement;
    expect(within(cartao).getByText(/^Venceu há \d+ dias$/)).toHaveClass("text-red-700");
    expect(within(cartao).getByText("prazo 01/12/2026")).toBeInTheDocument();
    expect(screen.queryByText(/Prazo do card/)).not.toBeInTheDocument();
  });

  it("no celular, a ordenação vai num seletor ao lado do Filtros", async () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    const user = userEvent.setup();
    renderizar("status=todos", "padrao");
    await screen.findByText(/^Ronda de 24\/11\/2026/);
    const linhas = () =>
      screen
        .getAllByRole("article")
        .map((cartao) => within(cartao).getByText(/^(Ronda de|Fora da ronda)/).textContent);
    // Mais recentes: a fora da ronda (18/11) vem depois da ronda de 24/11.
    expect(linhas()[0]).toMatch(/^Ronda de/);

    await user.click(screen.getByRole("combobox", { name: "Ordenar" }));
    await user.click(await screen.findByRole("option", { name: "Mais antigas" }));
    expect(linhas()[0]).toMatch(/^Fora da ronda · 18\/11\/2026/);
  });

  it("resposta sem o campo ronda não quebra a tela (code review)", async () => {
    const semCampo = { ...ocorrencia(7, { status: "aberta" }) } as Partial<Ocorrencia>;
    delete semCampo.ronda;
    vi.mocked(listarOcorrencias).mockResolvedValue([semCampo as Ocorrencia]);
    renderizar("", "padrao");
    expect(await screen.findByText(/Fora da ronda · Problema 7/)).toBeInTheDocument();
  });
});

describe("Filtros numa folha no celular (STC-1212)", () => {
  const cartoes = () =>
    screen.getAllByRole("article").map((cartao) => within(cartao).getByText(/Problema \d/).textContent);

  beforeEach(() => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
  });

  it("mostra só o botão Filtros e o Ordenar, sem os campos", async () => {
    renderizar();
    await screen.findByText(/Problema 1/);
    expect(screen.getByRole("button", { name: "Filtros" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Ordenar" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Unidade" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("De")).not.toBeInTheDocument();
  });

  it("o botão conta os filtros aplicados; o status fica nos botões do resumo (STC-1211)", async () => {
    renderizar("unidade=1&status=todos&data_de=2026-11-01");
    await screen.findByText(/Problema 1/);
    expect(screen.getByRole("button", { name: "Filtros, 2 ativos" })).toBeInTheDocument();
  });

  it("sem os botões do resumo, o Status fica na folha e conta", async () => {
    alcance.atual = "proprios";
    const user = userEvent.setup();
    renderizar("status=todos");
    await screen.findByText(/Problema 1/);
    await user.click(screen.getByRole("button", { name: "Filtros, 1 ativo" }));
    expect(screen.getByRole("combobox", { name: "Status" })).toBeInTheDocument();
  });

  it("fechar sem Aplicar não muda a lista; Aplicar muda", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText(/Problema 1/);
    expect(cartoes()).toEqual(["Problema 1", "Problema 3"]);

    await user.click(screen.getByRole("button", { name: "Filtros" }));
    await user.click(screen.getByRole("combobox", { name: "Classificação" }));
    await user.click(await screen.findByRole("option", { name: "Depende de terceiro" }));
    await user.click(screen.getByRole("button", { name: "Fechar" }));
    expect(cartoes()).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Filtros" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Filtros" }));
    // O rascunho recomeça dos filtros aplicados.
    expect(screen.getByRole("combobox", { name: "Classificação" })).toHaveTextContent("Todas");
    await user.click(screen.getByRole("combobox", { name: "Classificação" }));
    await user.click(await screen.findByRole("option", { name: "Depende de terceiro" }));
    await user.click(screen.getByRole("button", { name: "Aplicar" }));
    expect(cartoes()).toEqual(["Problema 3"]);
    expect(screen.getByRole("button", { name: "Filtros, 1 ativo" })).toBeInTheDocument();
  });

  it("a unidade aplicada vai para a URL; Limpar volta tudo ao padrão", async () => {
    const user = userEvent.setup();
    renderizar("unidade=1&status=todos");
    await screen.findByText(/Problema 1/);

    await user.click(screen.getByRole("button", { name: /^Filtros/ }));
    await user.click(screen.getByRole("button", { name: "Limpar" }));
    expect(replace).not.toHaveBeenCalled();
    expect(screen.queryByRole("combobox", { name: "Status" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Aplicar" }));
    // O status é do botão do resumo: o Limpar da folha não mexe nele.
    expect(replace).toHaveBeenLastCalledWith("/modulos/gestao-manutencao/ocorrencias?status=todos", {
      scroll: false,
    });
  });

  it("não aplica um período ao contrário", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText(/Problema 1/);

    await user.click(screen.getByRole("button", { name: "Filtros" }));
    await user.type(screen.getByLabelText("De"), "2026-11-20");
    await user.type(screen.getByLabelText("Até"), "2026-11-10");
    expect(screen.getByRole("alert")).toHaveTextContent("A data final vem depois da inicial.");
    expect(screen.getByRole("button", { name: "Aplicar" })).toBeDisabled();
  });
});

describe("Resumo em botões de contagem no celular (STC-1211)", () => {
  // A linha de contexto começa pelo nome do botão em negrito: o texto fica
  // dividido em elementos, e a busca é pelo parágrafo inteiro.
  const linhaDoResumo = (texto: RegExp) =>
    screen.findByText((_, elemento) => elemento?.tagName === "P" && texto.test(elemento.textContent ?? ""));
  const cartoes = () =>
    screen.getAllByRole("article").map((cartao) => within(cartao).getByText(/Problema \d/).textContent);

  beforeEach(() => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    vi.mocked(listarOcorrencias).mockResolvedValue([
      ocorrencia(1),
      ocorrencia(2, { status: "concluida", unidade: { id: 2, nome: "Santos" } }),
      ocorrencia(3, { status: "aguardando_terceiro", origem: "avulsa" }),
      // Antes do período do resumo (26/10 a 24/11): não é registrada nele.
      ocorrencia(4, { status: "concluida", aberta_em: "2026-09-01T10:00:00-03:00" }),
    ]);
  });

  it("troca os cartões por três botões e abre em Em aberto", async () => {
    renderizar();
    const resumo = await screen.findByRole("group", { name: "Resumo das ocorrências" });
    expect(within(resumo).getByRole("button", { name: "2 Em aberto" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(resumo).getByRole("button", { name: "3 Registradas" })).toBeInTheDocument();
    expect(within(resumo).getByRole("button", { name: "1 Concluídas" })).toBeInTheDocument();
    expect(screen.queryByText("Resumo de 26/10/2026 a 24/11/2026 · todas as unidades")).not.toBeInTheDocument();
    expect(cartoes()).toEqual(["Problema 1", "Problema 3"]);
  });

  it("tocar num botão troca o status na URL", async () => {
    const user = userEvent.setup();
    renderizar();
    await user.click(await screen.findByRole("button", { name: "1 Concluídas" }));
    expect(replace).toHaveBeenLastCalledWith(
      "/modulos/gestao-manutencao/ocorrencias?status=concluida",
      { scroll: false },
    );
  });

  it("Registradas mostra só as abertas no período, como o número do botão", async () => {
    renderizar("status=todos");
    const registradas = await screen.findByRole("button", { name: "3 Registradas" });
    expect(registradas).toHaveAttribute("aria-pressed", "true");
    expect(await linhaDoResumo(/^Registradas nos últimos 30 dias · 1 fora de rota$/)).toBeInTheDocument();
    expect(cartoes()).toHaveLength(3);
    expect(screen.queryByText(/Problema 4/)).not.toBeInTheDocument();
  });

  it("Concluídas também fica no período", async () => {
    renderizar("status=concluida");
    await screen.findByRole("button", { name: "1 Concluídas" });
    expect(cartoes()).toEqual(["Problema 2"]);
  });

  it("os números seguem os filtros da folha", async () => {
    renderizar("unidade=2");
    expect(await screen.findByRole("button", { name: "0 Em aberto" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "1 Registradas" })).toBeInTheDocument();
    expect(await linhaDoResumo(/^Em aberto · nenhuma$/)).toBeInTheDocument();
  });

  it("a faixa do mais recorrente abre a Recorrência", async () => {
    const user = userEvent.setup();
    renderizar();
    await user.click(await screen.findByRole("button", { name: /Mais recorrente:.*Ver recorrência/ }));
    expect(push).toHaveBeenCalledWith(
      "/modulos/gestao-manutencao/ocorrencias/recorrencia?data_de=2026-10-26&data_ate=2026-11-24",
    );
  });

  it("sem equipamento repetido, a faixa não aparece", async () => {
    comIndicadores({ equipamentos_mais_recorrentes: [] });
    renderizar();
    await screen.findByRole("group", { name: "Resumo das ocorrências" });
    expect(screen.queryByRole("button", { name: /Mais recorrente/ })).not.toBeInTheDocument();
  });

  it("abre em Em aberto com o tempo médio", async () => {
    renderizar();
    expect(await linhaDoResumo(/^Em aberto · há .+, em média$/)).toBeInTheDocument();
  });

  it("com período escolhido, a linha traz as datas", async () => {
    renderizar("data_de=2026-11-01&data_ate=2026-11-30");
    expect(
      await linhaDoResumo(/^Em aberto de 26\/10\/2026 a 24\/11\/2026 · há .+, em média$/),
    ).toBeInTheDocument();
  });

  it("Concluídas traz o tempo médio até concluir", async () => {
    renderizar("status=concluida");
    expect(
      await linhaDoResumo(/^Concluídas, das 3 registradas · em 5 h, em média$/),
    ).toBeInTheDocument();
  });

  it("sem o resumo, por erro na busca, o Status volta para a folha", async () => {
    vi.mocked(buscarIndicadores).mockRejectedValue(new Error("falhou"));
    const user = userEvent.setup();
    renderizar();
    await screen.findByText(/Não foi possível carregar o resumo/);
    await user.click(screen.getByRole("button", { name: "Filtros" }));
    expect(screen.getByRole("combobox", { name: "Status" })).toBeInTheDocument();
  });

  it("no computador, continuam os cartões", async () => {
    vi.mocked(useMediaQuery).mockReturnValue(false);
    renderizar();
    expect(await screen.findByText(/Resumo de 26\/10\/2026 a 24\/11\/2026/)).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Resumo das ocorrências" })).not.toBeInTheDocument();
  });
});

describe("Por ocorrência em cartões no celular (STC-1215)", () => {
  beforeEach(() => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
  });

  it("um cartão por ocorrência, com o que a tabela mostra, sem rolar para o lado", async () => {
    renderizar("", "ocorrencia");
    const titulo = (await screen.findAllByText("Ar-condicionado"))[0];
    const cartao = titulo.closest("article") as HTMLElement;
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(within(cartao).getByText("Recepção · Niterói")).toBeInTheDocument();
    expect(within(cartao).getByText("Problema 1")).toBeInTheDocument();
    expect(within(cartao).getByText("Correção imediata · 18/11/2026 · Carlos Souza")).toBeInTheDocument();
    expect(within(cartao).getByText("Aberta")).toBeInTheDocument();
    expect(screen.getByText("2 ocorrências")).toBeInTheDocument();
  });

  it("tocar no cartão abre o detalhe", async () => {
    const user = userEvent.setup();
    renderizar("", "ocorrencia");
    await user.click((await screen.findByText("Problema 3")).closest("button") as HTMLElement);
    expect(replace).toHaveBeenLastCalledWith(
      "/modulos/gestao-manutencao/ocorrencias?visao=ocorrencia&ocorrencia=3",
      { scroll: false },
    );
  });

  it("a ordem tem as colunas da tabela", async () => {
    const user = userEvent.setup();
    renderizar("", "ocorrencia");
    await screen.findByText("Problema 1");
    await user.click(screen.getByRole("combobox", { name: "Ordenar" }));
    for (const nome of ["Mais recentes", "Mais antigas", "Status", "Classificação", "Responsável (A a Z)"]) {
      expect(await screen.findByRole("option", { name: nome })).toBeInTheDocument();
    }
  });

  it("o seletor de visão fica na folha, como Mostrar, e o Limpar não mexe nele", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText("Problema 1");
    expect(screen.queryByRole("button", { name: "Por ocorrência" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Filtros" }));
    const mostrar = screen.getByRole("group", { name: "Mostrar" });
    await user.click(within(mostrar).getByRole("button", { name: "Por ocorrência" }));
    await user.click(screen.getByRole("button", { name: "Limpar" }));
    expect(within(mostrar).getByRole("button", { name: "Por ocorrência" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(screen.getByRole("button", { name: "Aplicar" }));
    expect(replace).toHaveBeenLastCalledWith(
      "/modulos/gestao-manutencao/ocorrencias?visao=ocorrencia",
      { scroll: false },
    );
    // Não é filtro: o botão continua sem contagem.
    expect(screen.getByRole("button", { name: "Filtros" })).toBeInTheDocument();
  });

  it("vindo da Recorrência, trocar a sala na folha mantém a visão Por ocorrência", async () => {
    const user = userEvent.setup();
    vi.mocked(listarOcorrencias).mockResolvedValue([
      ocorrencia(1),
      ocorrencia(5, { sala: { id: 11, nome: "Copa" }, equipamento: null }),
    ]);
    renderizar("equipamento=5&status=todos");
    await screen.findByText("Problema 1");

    await user.click(screen.getByRole("button", { name: /^Filtros/ }));
    expect(
      within(screen.getByRole("group", { name: "Mostrar" })).getByRole("button", { name: "Por ocorrência" }),
    ).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("combobox", { name: "Sala" }));
    await user.click(await screen.findByRole("option", { name: "Copa" }));
    await user.click(screen.getByRole("button", { name: "Aplicar" }));
    // Sem o equipamento, o padrão vira Por ronda: a escolha vai para a URL.
    expect(replace).toHaveBeenLastCalledWith(
      "/modulos/gestao-manutencao/ocorrencias?status=todos&visao=ocorrencia",
      { scroll: false },
    );
  });

  it("o Nova ocorrência fica na barra, ao lado do Ordenar", async () => {
    vi.mocked(listarUnidadesManutencao).mockResolvedValue([
      { id: 1, nome: "Niterói", ativa: true },
    ] as unknown as Awaited<ReturnType<typeof listarUnidadesManutencao>>);
    renderizar();
    const nova = await screen.findByRole("button", { name: "Nova ocorrência" });
    expect(nova).toHaveTextContent("Nova");
    expect(nova.parentElement).toContainElement(screen.getByRole("combobox", { name: "Ordenar" }));
  });
});
