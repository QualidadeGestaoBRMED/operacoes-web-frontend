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

    vi.mocked(useMediaQuery).mockReturnValue(true);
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

  it("no celular, só o nome e o percentual, com os números embaixo", async () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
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
});
