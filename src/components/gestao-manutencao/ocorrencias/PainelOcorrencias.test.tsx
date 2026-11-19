import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter, useSearchParams } from "next/navigation";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Ocorrencia } from "@/types/gestaoManutencao";
import { PainelOcorrencias } from "./PainelOcorrencias";

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
  usePathname: () => "/modulos/gestao-manutencao/ocorrencias",
  useSearchParams: vi.fn(),
}));
vi.mock("@/hooks/useMediaQuery", () => ({ useMediaQuery: vi.fn(() => false) }));
vi.mock("@/lib/ocorrenciasManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/ocorrenciasManutencao")>()),
  listarOcorrencias: vi.fn(),
}));
vi.mock("./DetalheOcorrencia", () => ({
  DetalheOcorrencia: ({ ocorrenciaId }: { ocorrenciaId: number | null }) =>
    ocorrenciaId === null ? null : <div data-testid="detalhe">{ocorrenciaId}</div>,
}));
vi.mock("./ModalCancelarOcorrencia", () => ({ ModalCancelarOcorrencia: () => null }));

import { listarOcorrencias } from "@/lib/ocorrenciasManutencao";

const replace = vi.fn();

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
    ...dados,
  };
}

function renderizar(busca = "") {
  vi.mocked(useSearchParams).mockReturnValue(
    new URLSearchParams(busca) as unknown as ReturnType<typeof useSearchParams>,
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
  vi.mocked(useRouter).mockReturnValue({ replace } as unknown as ReturnType<typeof useRouter>);
  vi.mocked(listarOcorrencias).mockResolvedValue([
    ocorrencia(1),
    ocorrencia(2, { status: "concluida", unidade: { id: 2, nome: "Santos" } }),
    ocorrencia(3, { status: "aguardando_terceiro", classificacao_tratativa: "depende_terceiro" }),
  ]);
});

describe("PainelOcorrencias (STC-1043)", () => {
  it("lista as ocorrências com onde, o quê e o status", async () => {
    renderizar();

    expect(await screen.findByText("Problema 1")).toBeInTheDocument();
    expect(linhasDaTabela()).toHaveLength(3);
    expect(screen.getAllByText("Recepção · Ar-condicionado")).toHaveLength(3);
  });

  it("abre filtrada pela URL: unidade e só as em aberto (atalho da tela Unidades)", async () => {
    renderizar("unidade=1&status=abertas");

    expect(await screen.findByText("Problema 1")).toBeInTheDocument();
    expect(screen.getByText("Problema 3")).toBeInTheDocument();
    expect(screen.queryByText("Problema 2")).not.toBeInTheDocument();
  });

  it("abre o detalhe pela URL (link do card no Gestor de Demandas)", async () => {
    renderizar("ocorrencia=3");

    expect(await screen.findByTestId("detalhe")).toHaveTextContent("3");
  });

  it("clicar na linha põe a ocorrência na URL", async () => {
    const user = userEvent.setup();
    renderizar();

    await user.click(await screen.findByText("Problema 2"));

    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias?ocorrencia=2", {
      scroll: false,
    });
  });

  it("período invertido avisa e não busca de novo", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText("Problema 1");

    await user.type(screen.getByLabelText("De"), "2026-11-20");
    await user.type(screen.getByLabelText("Até"), "2026-11-01");

    expect(screen.getByRole("alert")).toHaveTextContent("A data final vem depois da inicial.");
    expect(listarOcorrencias).not.toHaveBeenCalledWith({
      data_de: "2026-11-20",
      data_ate: "2026-11-01",
    });
  });
});
