import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter, useSearchParams } from "next/navigation";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RecorrenciaManutencao } from "@/types/gestaoManutencao";
import { PainelRecorrencia } from "./PainelRecorrencia";

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
  usePathname: () => "/modulos/gestao-manutencao/ocorrencias/recorrencia",
  useSearchParams: vi.fn(),
}));
vi.mock("@/hooks/useMediaQuery", () => ({ useMediaQuery: vi.fn(() => false) }));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  buscarRecorrencia: vi.fn(),
  listarUnidadesManutencao: vi.fn(),
}));

import { buscarRecorrencia, listarUnidadesManutencao } from "@/lib/gestaoManutencao";
import { useMediaQuery } from "@/hooks/useMediaQuery";

const replace = vi.fn();
const push = vi.fn();

const RECORRENCIA: RecorrenciaManutencao = {
  periodo: { data_de: "2026-10-26", data_ate: "2026-11-24" },
  por_unidade: [
    { unidade: 1, nome: "Niterói", quantidade: 5 },
    { unidade: 2, nome: "Macaé", quantidade: 2 },
  ],
  por_sala: [
    { sala: 10, nome: "Recepção", unidade: 1, unidade_nome: "Niterói", quantidade: 4 },
    { sala: 20, nome: "Audiometria", unidade: 2, unidade_nome: "Macaé", quantidade: 2 },
  ],
  por_equipamento: [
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
    {
      equipamento: 6,
      nome: "Cadeira",
      categoria: "mobiliario",
      sala: 20,
      sala_nome: "Audiometria",
      unidade: 2,
      unidade_nome: "Macaé",
      quantidade: 1,
    },
  ],
};

function renderizar(busca = "") {
  vi.mocked(useSearchParams).mockReturnValue(
    new URLSearchParams(busca) as unknown as ReturnType<typeof useSearchParams>,
  );
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <PainelRecorrencia />
    </SWRConfig>,
  );
}

function nomesDa(secao: string) {
  const tabela = screen.getByRole("region", { name: secao });
  return within(tabela)
    .getAllByRole("row")
    .slice(1)
    .map((linha) => within(linha).getAllByRole("cell")[0].querySelector("span")?.textContent);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 24, 10, 0));
  vi.mocked(useRouter).mockReturnValue({ replace, push } as unknown as ReturnType<typeof useRouter>);
  vi.mocked(listarUnidadesManutencao).mockResolvedValue([]);
  vi.mocked(buscarRecorrencia).mockResolvedValue(RECORRENCIA);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("PainelRecorrencia (STC-1048)", () => {
  it("abre nos últimos 30 dias, com unidade, sala e equipamento na ordem da quantidade", async () => {
    renderizar();

    expect(await screen.findByText("Ar-condicionado 1")).toBeInTheDocument();
    expect(buscarRecorrencia).toHaveBeenCalledWith({
      data_de: "2026-10-26",
      data_ate: "2026-11-24",
      unidade: undefined,
      categoria: undefined,
    });
    expect(nomesDa("Por unidade")).toEqual(["Niterói", "Macaé"]);
    expect(nomesDa("Por sala")).toEqual(["Recepção", "Audiometria"]);
    expect(nomesDa("Por equipamento")).toEqual(["Ar-condicionado 1", "Cadeira"]);
    expect(screen.getByText("Recepção · Niterói")).toBeInTheDocument();
    // Sem filtro escolhido, sem Limpar filtros.
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument();
  });

  it("o cabeçalho reordena, e o terceiro clique volta à ordem da quantidade", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText("Ar-condicionado 1");
    const porUnidade = screen.getByRole("region", { name: "Por unidade" });
    const cabecalho = within(porUnidade).getByRole("button", { name: /Unidade/ });

    await user.click(cabecalho);
    expect(nomesDa("Por unidade")).toEqual(["Macaé", "Niterói"]);
    await user.click(cabecalho);
    await user.click(cabecalho);
    expect(nomesDa("Por unidade")).toEqual(["Niterói", "Macaé"]);
  });

  it("período e unidade da URL (cartão Mais recorrente) e categoria vão para a busca", async () => {
    const user = userEvent.setup();
    renderizar("data_de=2026-11-01&data_ate=2026-11-20&unidade=1");
    await screen.findByText("Ar-condicionado 1");
    expect(buscarRecorrencia).toHaveBeenCalledWith({
      data_de: "2026-11-01",
      data_ate: "2026-11-20",
      unidade: 1,
      categoria: undefined,
    });

    await user.click(screen.getByRole("combobox", { name: "Categoria" }));
    await user.click(screen.getByRole("option", { name: "Mobiliário" }));
    expect(buscarRecorrencia).toHaveBeenLastCalledWith({
      data_de: "2026-11-01",
      data_ate: "2026-11-20",
      unidade: 1,
      categoria: "mobiliario",
    });

    // Limpar tira a unidade e o período da URL e volta aos 30 dias.
    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias/recorrencia", {
      scroll: false,
    });
    // A URL do teste não muda com o replace: a unidade segue a dela.
    expect(buscarRecorrencia).toHaveBeenLastCalledWith({
      data_de: "2026-10-26",
      data_ate: "2026-11-24",
      unidade: 1,
      categoria: undefined,
    });
  });

  it("período invertido avisa e não vai para a API", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText("Ar-condicionado 1");
    const chamadas = vi.mocked(buscarRecorrencia).mock.calls.length;

    const ate = screen.getByLabelText("Até");
    await user.clear(ate);
    await user.type(ate, "2026-10-01");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "A data final vem depois da inicial. Os números abaixo são do último período válido.",
    );
    expect(buscarRecorrencia).toHaveBeenCalledTimes(chamadas);
  });

  it("cada linha leva à lista de Ocorrências filtrada por ela, no período e em todos os status (UX)", async () => {
    renderizar();
    await screen.findByText("Ar-condicionado 1");
    const lista = "/modulos/gestao-manutencao/ocorrencias?data_de=2026-10-26&data_ate=2026-11-24&status=todos";

    expect(screen.getByRole("link", { name: "Niterói" })).toHaveAttribute(
      "href",
      `${lista}&unidade=1&recorrencia=1`,
    );
    expect(screen.getByRole("link", { name: /^Recepção/ })).toHaveAttribute(
      "href",
      `${lista}&unidade=1&sala=10&recorrencia=1`,
    );
    expect(screen.getByRole("link", { name: /Ar-condicionado 1/ })).toHaveAttribute(
      "href",
      `${lista}&unidade=1&sala=10&equipamento=5&recorrencia=1`,
    );
  });

  it("com uma categoria escolhida, a lista abre na mesma categoria (análise de falhas)", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText("Ar-condicionado 1");

    await user.click(screen.getByRole("combobox", { name: "Categoria" }));
    await user.click(await screen.findByRole("option", { name: "Infraestrutura" }));

    expect(await screen.findByRole("link", { name: "Niterói" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/ocorrencias?data_de=2026-10-26&data_ate=2026-11-24&status=todos&categoria=infraestrutura&unidade=1&recorrencia=1",
    );
  });

  it("clicar fora do nome, na quantidade, também abre a lista (UX)", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText("Ar-condicionado 1");

    const linha = screen.getByRole("link", { name: /Ar-condicionado 1/ }).closest("tr") as HTMLElement;
    await user.click(within(linha).getByText("3"));

    expect(push).toHaveBeenCalledWith(
      "/modulos/gestao-manutencao/ocorrencias?data_de=2026-10-26&data_ate=2026-11-24&status=todos&unidade=1&sala=10&equipamento=5&recorrencia=1",
    );
  });

  it("sem ocorrência no período, cada agrupamento avisa", async () => {
    vi.mocked(buscarRecorrencia).mockResolvedValue({
      ...RECORRENCIA,
      por_unidade: [],
      por_sala: [],
      por_equipamento: [],
    });
    renderizar();

    expect(await screen.findAllByText("Nenhuma ocorrência no período.")).toHaveLength(3);
  });

  it("falha depois de trocar um filtro não deixa os números do filtro anterior (code review)", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText("Ar-condicionado 1");
    vi.mocked(buscarRecorrencia).mockRejectedValue(new Error("falhou"));

    await user.click(screen.getByRole("combobox", { name: "Categoria" }));
    await user.click(await screen.findByRole("option", { name: "Infraestrutura" }));

    expect(await screen.findByText(/Não foi possível carregar a recorrência/)).toBeInTheDocument();
    expect(screen.queryByText("Ar-condicionado 1")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Categoria" })).toBeInTheDocument();
  });

  it("erro ao carregar oferece tentar de novo", async () => {
    vi.mocked(buscarRecorrencia).mockRejectedValue(new Error("falhou"));
    renderizar();

    expect(await screen.findByText(/Não foi possível carregar a recorrência/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument();
    // Os filtros ficam na tela, para mudar o que causou o erro (code review).
    expect(screen.getByLabelText("De")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Unidade" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Por unidade" })).not.toBeInTheDocument();
  });
});

describe("PainelRecorrencia no celular (STC-1213)", () => {
  const LISTA =
    "/modulos/gestao-manutencao/ocorrencias?data_de=2026-10-26&data_ate=2026-11-24&status=todos";

  beforeEach(() => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
  });

  it("abre em Equipamento, uma lista só, e o que apareceu uma vez fica recolhido", async () => {
    const user = userEvent.setup();
    renderizar();

    const ar = await screen.findByRole("link", { name: /Ar-condicionado 1/ });
    expect(ar).toHaveAttribute("href", `${LISTA}&unidade=1&sala=10&equipamento=5&recorrencia=1`);
    expect(ar).toHaveTextContent("Recepção · Niterói");
    expect(ar).toHaveTextContent("3vezes");
    const fichas = screen.getByRole("group", { name: "Agrupar por" });
    expect(within(fichas).getByRole("button", { name: "2 Equipamento" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText(/teve mais de uma ocorrência/)).toHaveTextContent(
      "1 equipamento teve mais de uma ocorrência",
    );
    // Sem as três tabelas do computador.
    expect(screen.queryByRole("region", { name: "Por unidade" })).not.toBeInTheDocument();

    expect(screen.queryByRole("link", { name: /Cadeira/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Uma vez só: 1 equipamento/ }));
    expect(screen.getByRole("link", { name: /Cadeira/ })).toHaveTextContent("1vez");
  });

  it("trocar a ficha troca a lista sem refazer a busca", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByRole("link", { name: /Ar-condicionado 1/ });
    const chamadas = vi.mocked(buscarRecorrencia).mock.calls.length;

    await user.click(screen.getByRole("button", { name: "2 Unidade" }));

    expect(screen.getByRole("link", { name: /Niterói/ })).toHaveAttribute(
      "href",
      `${LISTA}&unidade=1&recorrencia=1`,
    );
    expect(screen.getByRole("link", { name: /Macaé/ })).toBeInTheDocument();
    expect(screen.getByText(/tiveram mais de uma ocorrência/)).toHaveTextContent(
      "2 unidades tiveram mais de uma ocorrência",
    );
    expect(screen.queryByRole("button", { name: /Uma vez só/ })).not.toBeInTheDocument();
    expect(buscarRecorrencia).toHaveBeenCalledTimes(chamadas);
  });

  it("a folha tem Unidade e Categoria em pílulas, e só vale ao aplicar", async () => {
    const user = userEvent.setup();
    renderizar("unidade=1");
    await screen.findByRole("link", { name: /Ar-condicionado 1/ });
    expect(screen.getByRole("button", { name: "Filtros, 1 ativo" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Filtros, 1 ativo" }));
    const categoria = await screen.findByRole("group", { name: "Categoria" });
    await user.click(within(categoria).getByRole("button", { name: "Mobiliário" }));
    expect(buscarRecorrencia).not.toHaveBeenCalledWith(
      expect.objectContaining({ categoria: "mobiliario" }),
    );

    await user.click(screen.getByRole("button", { name: "Aplicar" }));
    expect(buscarRecorrencia).toHaveBeenLastCalledWith(
      expect.objectContaining({ unidade: 1, categoria: "mobiliario" }),
    );
    expect(replace).not.toHaveBeenCalled();

    // Limpar tira a unidade da URL ao aplicar.
    await user.click(screen.getByRole("button", { name: "Filtros, 2 ativos" }));
    await user.click(await screen.findByRole("button", { name: "Limpar" }));
    await user.click(screen.getByRole("button", { name: "Aplicar" }));
    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias/recorrencia", {
      scroll: false,
    });
    await waitFor(() =>
      expect(buscarRecorrencia).toHaveBeenLastCalledWith(
        expect.objectContaining({ categoria: undefined }),
      ),
    );
  });

  it("o período fica ao lado dos Filtros, com opções de um toque", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByRole("link", { name: /Ar-condicionado 1/ });
    const periodo = screen.getByRole("combobox", { name: "Período" });
    expect(periodo).toHaveTextContent("Últimos 30 dias");
    expect(screen.queryByLabelText("De")).not.toBeInTheDocument();

    await user.click(periodo);
    await user.click(await screen.findByRole("option", { name: "Últimos 7 dias" }));
    expect(buscarRecorrencia).toHaveBeenLastCalledWith(
      expect.objectContaining({ data_de: "2026-11-18", data_ate: "2026-11-24" }),
    );

    await user.click(screen.getByRole("combobox", { name: "Período" }));
    await user.click(await screen.findByRole("option", { name: "Escolher datas" }));
    expect(screen.getByLabelText("De")).toHaveValue("2026-11-18");
    expect(screen.getByRole("combobox", { name: "Período" })).toHaveTextContent("18/11 a 24/11");
  });

  it("vindo do Mais recorrente, um período que não é de um toque aparece em datas", async () => {
    renderizar("data_de=2026-11-01&data_ate=2026-11-20");
    await screen.findByRole("link", { name: /Ar-condicionado 1/ });

    expect(screen.getByRole("combobox", { name: "Período" })).toHaveTextContent("01/11 a 20/11");
    expect(screen.getByLabelText("De")).toHaveValue("2026-11-01");
    expect(screen.getByLabelText("Até")).toHaveValue("2026-11-20");
  });

  it("a explicação da conta sai da tela e vai para o ?", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByRole("link", { name: /Ar-condicionado 1/ });
    expect(screen.queryByText(/Não contam as canceladas/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Como a recorrência é contada" }));
    expect(await screen.findByText(/Não contam as canceladas/)).toBeInTheDocument();
  });

  it("abrir o período fecha a dica, que não fica por baixo das opções", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByRole("link", { name: /Ar-condicionado 1/ });
    await user.click(screen.getByRole("button", { name: "Como a recorrência é contada" }));
    expect(await screen.findByText(/Não contam as canceladas/)).toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: "Período" }));

    expect(await screen.findByRole("option", { name: "Últimos 7 dias" })).toBeInTheDocument();
    expect(screen.queryByText(/Não contam as canceladas/)).not.toBeInTheDocument();
  });

  it("sem ocorrência no período, a lista avisa uma vez", async () => {
    vi.mocked(buscarRecorrencia).mockResolvedValue({
      ...RECORRENCIA,
      por_unidade: [],
      por_sala: [],
      por_equipamento: [],
    });
    renderizar();

    expect(await screen.findAllByText("Nenhuma ocorrência no período.")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "0 Equipamento" })).toBeInTheDocument();
  });
});
