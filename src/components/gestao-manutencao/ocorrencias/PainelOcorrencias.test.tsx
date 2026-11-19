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
  it("abre nas Em aberto, com onde e o quê", async () => {
    renderizar();

    expect(await screen.findByText("Problema 1")).toBeInTheDocument();
    expect(linhasDaTabela()).toHaveLength(2);
    expect(screen.queryByText("Problema 2")).not.toBeInTheDocument();
    expect(screen.getAllByText("Recepção · Ar-condicionado")).toHaveLength(2);
    expect(screen.getByText("2 ocorrências")).toBeInTheDocument();
  });

  it("Todos os status pela URL mostra também as encerradas", async () => {
    renderizar("status=todos");

    expect(await screen.findByText("Problema 2")).toBeInTheDocument();
    expect(linhasDaTabela()).toHaveLength(3);
  });

  it("escolher Todos os status vai para a URL", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText("Problema 1");

    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(await screen.findByRole("option", { name: "Todos os status" }));

    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias?status=todos", {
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
    renderizar("unidade=1&status=abertas");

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
    renderizar();

    await user.click(await screen.findByText("Problema 3"));

    expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias?ocorrencia=3", {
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

  it("trocar a unidade pela URL volta a sala para todas", async () => {
    const user = userEvent.setup();
    vi.mocked(useSearchParams).mockReturnValue(
      new URLSearchParams("unidade=1") as unknown as ReturnType<typeof useSearchParams>,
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
      new URLSearchParams("unidade=2") as unknown as ReturnType<typeof useSearchParams>,
    );
    rerender(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <PainelOcorrencias />
      </SWRConfig>,
    );

    expect(screen.getByRole("combobox", { name: "Sala" })).toHaveTextContent("Todas as salas");
  });
});
