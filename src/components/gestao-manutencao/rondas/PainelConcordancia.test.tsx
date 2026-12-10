import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter, useSearchParams } from "next/navigation";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { ConcordanciaDaValidacao, IndicadoresManutencao } from "@/types/gestaoManutencao";
import { PainelConcordancia } from "./PainelConcordancia";

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
  usePathname: () => "/modulos/gestao-manutencao/concordancia",
  useSearchParams: vi.fn(),
}));
vi.mock("@/hooks/useMediaQuery", () => ({ useMediaQuery: vi.fn(() => false) }));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  buscarIndicadores: vi.fn(),
  listarUnidadesManutencao: vi.fn(),
}));

import { buscarIndicadores, listarUnidadesManutencao } from "@/lib/gestaoManutencao";

const replace = vi.fn();

const CONCORDANCIA: ConcordanciaDaValidacao = {
  rondas_validadas: 3,
  itens_validados: 50,
  itens_divergentes: 4,
  percentual: 92,
  por_responsavel: [
    {
      tipo: "usuario",
      id: 7,
      nome: "Paulo",
      rondas_validadas: 2,
      itens_validados: 20,
      itens_divergentes: 2,
      percentual: 90,
    },
    {
      tipo: "prestador",
      id: 3,
      nome: "Refrigeração Sul",
      rondas_validadas: 1,
      itens_validados: 30,
      itens_divergentes: 2,
      percentual: 93.3,
    },
  ],
  por_unidade: [
    {
      unidade: 1,
      nome: "Niterói",
      rondas_validadas: 3,
      itens_validados: 50,
      itens_divergentes: 4,
      percentual: 92,
    },
  ],
};

function indicadores(rondas: unknown): IndicadoresManutencao {
  return {
    periodo: { data_de: "2026-11-10", data_ate: "2026-12-09" },
    rondas,
    ocorrencias: {},
  } as unknown as IndicadoresManutencao;
}

function renderizar(busca = "") {
  vi.mocked(useSearchParams).mockReturnValue(
    new URLSearchParams(busca) as unknown as ReturnType<typeof useSearchParams>,
  );
  const cache = new Map();
  const arvore = () => (
    <SWRConfig value={{ provider: () => cache, dedupingInterval: 0 }}>
      <PainelConcordancia />
    </SWRConfig>
  );
  const { rerender } = render(arvore());
  return { rerenderizar: () => rerender(arvore()) };
}

/** Tablet: a tabela encolhida; celular: a lista da STC-1272. */
function tela(largura: "tablet" | "celular") {
  vi.mocked(useMediaQuery).mockImplementation(
    (consulta) => largura === "celular" || consulta === "(max-width: 1023px)",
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
  vi.setSystemTime(new Date(2026, 11, 9, 10, 0));
  vi.mocked(useRouter).mockReturnValue({ replace } as unknown as ReturnType<typeof useRouter>);
  vi.mocked(useMediaQuery).mockReturnValue(false);
  vi.mocked(listarUnidadesManutencao).mockResolvedValue([]);
  vi.mocked(buscarIndicadores).mockResolvedValue(indicadores({ concordancia: CONCORDANCIA }));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("PainelConcordancia (STC-1230)", () => {
  it("abre nos últimos 30 dias, com o resumo e as tabelas por responsável e por unidade", async () => {
    renderizar();

    expect(await screen.findByText("Refrigeração Sul")).toBeInTheDocument();
    expect(buscarIndicadores).toHaveBeenCalledWith({
      data_de: "2026-11-10",
      data_ate: "2026-12-09",
      unidade: undefined,
    });
    expect(screen.getByText("92% de concordância")).toBeInTheDocument();
    expect(screen.getByText(/3 rondas validadas · 50 itens conferidos · 4 divergências/)).toBeInTheDocument();
    expect(nomesDa("Por técnico ou prestador")).toEqual(["Paulo", "Refrigeração Sul"]);
    expect(nomesDa("Por unidade")).toEqual(["Niterói"]);
    const prestador = screen.getByText("Refrigeração Sul").closest("tr")!;
    expect(within(prestador).getByText("Prestador")).toBeInTheDocument();
    expect(within(prestador).getByText("93,3%")).toBeInTheDocument();
  });

  it("o cabeçalho Concordância reordena pelo percentual", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText("Paulo");
    const tabela = screen.getByRole("region", { name: "Por técnico ou prestador" });

    await user.click(within(tabela).getByRole("button", { name: /Concordância/ }));
    await user.click(within(tabela).getByRole("button", { name: /Concordância/ }));

    expect(nomesDa("Por técnico ou prestador")).toEqual(["Refrigeração Sul", "Paulo"]);
  });

  it("sem item conferido, o responsável fica no fim nas duas direções", async () => {
    const user = userEvent.setup();
    vi.mocked(buscarIndicadores).mockResolvedValue(
      indicadores({
        concordancia: {
          ...CONCORDANCIA,
          por_responsavel: [
            { ...CONCORDANCIA.por_responsavel[0], nome: "Sem itens", percentual: null },
            ...CONCORDANCIA.por_responsavel,
          ],
        },
      }),
    );
    renderizar();
    await screen.findByText("Sem itens");
    const tabela = screen.getByRole("region", { name: "Por técnico ou prestador" });

    await user.click(within(tabela).getByRole("button", { name: /Concordância/ }));
    expect(nomesDa("Por técnico ou prestador").at(-1)).toBe("Sem itens");
    await user.click(within(tabela).getByRole("button", { name: /Concordância/ }));
    expect(nomesDa("Por técnico ou prestador").at(-1)).toBe("Sem itens");
  });

  it("ordenado por uma coluna só do computador, passar para o celular não derruba a tabela", async () => {
    const user = userEvent.setup();
    const { rerenderizar } = renderizar();
    await screen.findByText("Paulo");
    const tabela = screen.getByRole("region", { name: "Por técnico ou prestador" });
    await user.click(within(tabela).getByRole("button", { name: /Divergências/ }));

    tela("tablet");
    rerenderizar();

    expect(nomesDa("Por técnico ou prestador")).toEqual(["Paulo", "Refrigeração Sul"]);
  });

  it("sem ronda validada no período, explica em vez de mostrar 0%", async () => {
    vi.mocked(buscarIndicadores).mockResolvedValue(
      indicadores({
        concordancia: {
          rondas_validadas: 0,
          itens_validados: 0,
          itens_divergentes: 0,
          percentual: null,
          por_responsavel: [],
          por_unidade: [],
        },
      }),
    );
    renderizar();

    expect(await screen.findByText("Nenhuma ronda validada no período.")).toBeInTheDocument();
    expect(screen.queryByText(/0%/)).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Por unidade" })).not.toBeInTheDocument();
  });

  it("na unidade que a pessoa não gere, avisa que a concordância é só das geridas", async () => {
    vi.mocked(buscarIndicadores).mockResolvedValue(indicadores(null));
    renderizar("unidade=9");

    expect(await screen.findByText("Sem concordância para esta unidade.")).toBeInTheDocument();
    expect(buscarIndicadores).toHaveBeenCalledWith(expect.objectContaining({ unidade: 9 }));
  });

  it("no tablet, só o nome e o percentual, com os números embaixo", async () => {
    tela("tablet");
    renderizar();
    await screen.findByText("Paulo");
    const tabela = screen.getByRole("region", { name: "Por técnico ou prestador" });

    expect(within(tabela).getAllByRole("columnheader")).toHaveLength(2);
    expect(within(tabela).getByText("2 rondas · 20 itens")).toBeInTheDocument();
    expect(within(tabela).getAllByText("2 divergências")).toHaveLength(2);
  });

  it("período inválido não vai para a API e avisa", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText("Paulo");

    await user.clear(screen.getByLabelText("De"));
    await user.type(screen.getByLabelText("De"), "2026-12-20");

    expect(screen.getByRole("alert")).toHaveTextContent("A data final vem depois da inicial.");
    expect(buscarIndicadores).not.toHaveBeenCalledWith(
      expect.objectContaining({ data_de: "2026-12-20" }),
    );
  });

  describe("no celular (STC-1272)", () => {
    const COM_UM_SEM_DIVERGENCIA: ConcordanciaDaValidacao = {
      ...CONCORDANCIA,
      por_responsavel: [
        { ...CONCORDANCIA.por_responsavel[0], itens_divergentes: 1, percentual: 95 },
        { ...CONCORDANCIA.por_responsavel[1], itens_divergentes: 3, percentual: 90 },
        {
          tipo: "usuario",
          id: 8,
          nome: "Ana",
          rondas_validadas: 1,
          itens_validados: 10,
          itens_divergentes: 0,
          percentual: 100,
        },
      ],
    };

    beforeEach(() => {
      tela("celular");
      vi.mocked(buscarIndicadores).mockResolvedValue(
        indicadores({ concordancia: COM_UM_SEM_DIVERGENCIA }),
      );
    });

    it("percentual em destaque, explicação no ? e sem as tabelas", async () => {
      const user = userEvent.setup();
      renderizar();

      const topo = await screen.findByRole("region", { name: "Concordância no período" });
      expect(within(topo).getByText("92%")).toBeInTheDocument();
      expect(within(topo).getByText("4 divergências")).toBeInTheDocument();
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
      expect(screen.queryByText(/Cada item Conforme/)).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Como a concordância é contada" }));
      expect(await screen.findByText(/Cada item Conforme/)).toBeInTheDocument();
    });

    it("quem mais divergiu primeiro; quem não divergiu, recolhido", async () => {
      const user = userEvent.setup();
      renderizar();

      const lista = await screen.findByRole("list", { name: "técnicos com divergência" });
      const links = within(lista).getAllByRole("link");
      expect(links.map((link) => link.querySelector("span")?.textContent)).toEqual([
        "Refrigeração Sul",
        "Paulo",
      ]);
      expect(within(links[0]).getByText("90% · Prestador · 1 ronda · 30 itens")).toBeInTheDocument();
      expect(screen.getByText("2 de 3 técnicos")).toBeInTheDocument();
      expect(screen.queryByText("Ana")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /Sem divergência: 1 técnico/ }));
      expect(screen.getByText("Ana")).toBeInTheDocument();
    });

    it("tocar abre as rondas do período, só as com divergência quando houve", async () => {
      const user = userEvent.setup();
      renderizar();

      const paulo = (await screen.findByText("Paulo")).closest("a")!;
      expect(paulo).toHaveAttribute(
        "href",
        "/modulos/gestao-manutencao?data_de=2026-11-10&data_ate=2026-12-09&divergencia=1&responsavel=usuario%3A7",
      );
      await user.click(screen.getByRole("button", { name: /Sem divergência/ }));
      expect(screen.getByText("Ana").closest("a")!.getAttribute("href")).not.toContain("divergencia");

      await user.click(screen.getByRole("button", { name: "Por unidade" }));
      expect(screen.getByText("Niterói").closest("a")).toHaveAttribute(
        "href",
        "/modulos/gestao-manutencao?data_de=2026-11-10&data_ate=2026-12-09&divergencia=1&unidade=1",
      );
    });

    it("período rápido no lugar de De e Até, e no título do cartão", async () => {
      const user = userEvent.setup();
      renderizar();
      await screen.findByText("Paulo");
      expect(screen.queryByLabelText("De")).not.toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: "Período" })).toHaveTextContent("Últimos 30 dias");
      expect(screen.getByText("10/11 a 09/12")).toBeInTheDocument();

      await user.click(screen.getByRole("combobox", { name: "Período" }));
      await user.click(await screen.findByRole("option", { name: "Últimos 7 dias" }));
      expect(buscarIndicadores).toHaveBeenCalledWith(
        expect.objectContaining({ data_de: "2026-12-03", data_ate: "2026-12-09" }),
      );

      await user.click(screen.getByRole("combobox", { name: "Período" }));
      await user.click(await screen.findByRole("option", { name: "Escolher datas" }));
      expect(screen.getByLabelText("De")).toBeInTheDocument();
    });

    it("a unidade fica em Filtros e só vale ao aplicar", async () => {
      const user = userEvent.setup();
      vi.mocked(listarUnidadesManutencao).mockResolvedValue([
        { id: 1, nome: "Niterói", pode_gerir: true },
      ] as Awaited<ReturnType<typeof listarUnidadesManutencao>>);
      renderizar();
      await screen.findByText("Paulo");
      expect(screen.queryByRole("combobox", { name: "Unidade" })).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Filtros" }));
      await user.click(await screen.findByRole("combobox", { name: "Unidade" }));
      await user.click(await screen.findByRole("option", { name: "Niterói" }));
      expect(replace).not.toHaveBeenCalled();
      await user.click(screen.getByRole("button", { name: "Aplicar" }));
      expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/concordancia?unidade=1", {
        scroll: false,
      });
    });
  });
});
