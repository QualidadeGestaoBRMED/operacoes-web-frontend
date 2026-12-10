import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SWRConfig } from "swr";
import { describe, expect, it, vi } from "vitest";
import type { UnidadeManutencaoDetalhe } from "@/types/gestaoManutencao";
import { PaginaUnidade } from "./PaginaUnidade";

const busca = { atual: "" };
const { substituir } = vi.hoisted(() => ({ substituir: vi.fn() }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(busca.atual),
  useRouter: () => ({ replace: substituir, push: vi.fn() }),
  usePathname: () => "/modulos/gestao-manutencao/unidades/1",
}));

vi.mock("@/hooks/useMediaQuery", () => ({ useMediaQuery: vi.fn(() => false) }));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  buscarUnidadeManutencao: vi.fn(),
  listarUnidadesManutencao: vi.fn(),
  listarPlantas: vi.fn(),
  listarSalas: vi.fn(),
  listarTiposSala: vi.fn(),
  listarTiposEquipamento: vi.fn(),
}));

import { useMediaQuery } from "@/hooks/useMediaQuery";
import {
  buscarUnidadeManutencao,
  listarPlantas,
  listarSalas,
  listarTiposEquipamento,
  listarTiposSala,
  listarUnidadesManutencao,
} from "@/lib/gestaoManutencao";

const PERFIL = {
  modelo_atendimento: "fixo" as const,
  responsavel_usuario: 7,
  responsavel_prestador: null,
  tipo_frequencia: "dias_semana" as const,
  dias_semana: [0, 3],
  intervalo_dias: null,
  ativo: true,
};

function unidade(dados: Partial<UnidadeManutencaoDetalhe> = {}): UnidadeManutencaoDetalhe {
  return {
    id: 1,
    nome: "Niterói",
    codigo: "NIT",
    ativa: true,
    perfil: PERFIL,
    responsavel: { id: 7, nome: "Carlos" },
    ultima_ronda: null,
    proxima_ronda: "2026-11-19",
    ocorrencias_abertas: 2,
    salas_duracao_suspeita: 0,
    pode_gerir: true,
    pode_fazer_surpresa: true,
    pode_cuidar_da_planta: true,
    responsavel_valido: true,
    tem_sala_ativa: true,
    opcoes_de_responsavel: { usuarios: [], prestadores: [] },
    ...dados,
  };
}

function renderizar(dados: Partial<UnidadeManutencaoDetalhe> = {}, plantas = 0, url = "") {
  busca.atual = url;
  vi.mocked(buscarUnidadeManutencao).mockResolvedValue(unidade(dados));
  vi.mocked(listarUnidadesManutencao).mockResolvedValue([unidade(dados)]);
  vi.mocked(listarPlantas).mockResolvedValue(
    Array.from({ length: plantas }, (_, indice) => ({
      id: 10 + indice,
      unidade: 1,
      nome: indice === 0 ? "Térreo" : `${indice}º andar`,
      ordem: indice,
      imagem: "/media/planta.png",
      largura: 100,
      altura: 50,
      created_at: "2026-11-16T10:00:00Z",
    })),
  );
  vi.mocked(listarSalas).mockResolvedValue([]);
  vi.mocked(listarTiposSala).mockResolvedValue([]);
  vi.mocked(listarTiposEquipamento).mockResolvedValue([]);
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <PaginaUnidade unidadeId={1} />
    </SWRConfig>,
  );
}

describe("PaginaUnidade", () => {
  it("mostra o resumo e, sem planta, abre em Salas e equipamentos", async () => {
    renderizar();
    expect(await screen.findByRole("heading", { name: "Niterói" })).toBeInTheDocument();
    expect(screen.getByText("Carlos")).toBeInTheDocument();
    expect(await screen.findByRole("tab", { name: /Salas e equipamentos/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("link", { name: /Ver as rondas/ })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao?unidade=1",
    );
  });

  it("com planta, abre na Planta", async () => {
    renderizar({}, 1);
    expect(await screen.findByAltText("Planta: Térreo")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Planta/ })).toHaveAttribute("aria-selected", "true");
  });

  it("?aba=salas abre em Salas mesmo com planta (vindo da Planta das unidades)", async () => {
    renderizar({}, 1, "aba=salas");
    expect(await screen.findByRole("tab", { name: /Salas e equipamentos/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("trocar de aba mantém o andar e o zoom da planta (análise de falhas)", async () => {
    renderizar({}, 2);
    const user = userEvent.setup();
    await screen.findByAltText("Planta: Térreo");
    await user.click(screen.getByRole("button", { name: "1º andar" }));
    await user.click(screen.getByRole("button", { name: "Aumentar o zoom" }));
    await user.click(screen.getByRole("tab", { name: /Salas e equipamentos/ }));
    await user.click(screen.getByRole("tab", { name: /Planta/ }));
    expect(screen.getByAltText("Planta: 1º andar")).toBeInTheDocument();
    expect(screen.getByText("110%")).toBeInTheDocument();
  });

  it("quem gere é avisado quando falta o perfil ou o responsável não vale mais", async () => {
    renderizar({ perfil: null, responsavel: null });
    // Uma vez só: no cabeçalho, não repetido na aba Salas.
    expect(await screen.findByText(/ainda não tem perfil de manutenção/)).toBeInTheDocument();
    await screen.findByRole("tab", { name: /Salas e equipamentos/, selected: true });
    expect(screen.getAllByText(/ainda não tem perfil de manutenção/)).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Abrir o perfil" })).toBeInTheDocument();
  });

  it("responsável que não vale mais também avisa; quem só vê não recebe o aviso", async () => {
    const { unmount } = renderizar({ responsavel_valido: false });
    expect(await screen.findByText(/responsável pelas rondas não vale mais/)).toBeInTheDocument();
    unmount();
    renderizar({ responsavel_valido: false, pode_gerir: false });
    await screen.findByRole("heading", { name: "Niterói" });
    expect(screen.queryByText(/não vale mais/)).not.toBeInTheDocument();
  });

  it("?perfil=abrir já abre o perfil; fechar tira o parâmetro e mantém os outros", async () => {
    substituir.mockClear();
    renderizar({ perfil: null, responsavel: null }, 0, "perfil=abrir&aba=salas");
    expect(await screen.findByRole("dialog", { name: "Perfil de manutenção" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(substituir).toHaveBeenCalledWith("/modulos/gestao-manutencao/unidades/1?aba=salas", {
      scroll: false,
    });
  });

  it("?perfil=abrir não abre o perfil para quem só consulta nem em unidade desativada", async () => {
    const { unmount } = renderizar({ perfil: null, pode_gerir: false }, 0, "perfil=abrir");
    await screen.findByRole("heading", { name: "Niterói" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    unmount();
    renderizar({ perfil: null, ativa: false }, 0, "perfil=abrir");
    await screen.findByRole("heading", { name: "Niterói" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("PaginaUnidade no celular (STC-1276)", () => {
  it("sem a planta: as linhas do cartão, o ⋯ e as abas Salas e Prestadores", async () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    vi.mocked(listarPlantas).mockClear();
    const user = userEvent.setup();
    renderizar({ perfil: { ...PERFIL, ativo: false } }, 1);
    expect(await screen.findByRole("heading", { name: "Niterói" })).toBeInTheDocument();
    expect(screen.getByText("Fixo · Seg e Qui · Carlos")).toBeInTheDocument();
    expect(screen.getByText(/^Última ronda — · próxima/)).toBeInTheDocument();
    expect(screen.getByText(/sem rondas programadas/)).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Planta/ })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Salas e equipamentos/, selected: true })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Prestadores/ })).toBeInTheDocument();
    expect(listarPlantas).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Mais opções de Niterói" }));
    expect(await screen.findByRole("menuitem", { name: "Ver as rondas" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Ver as ocorrências" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/ocorrencias?unidade=1",
    );
    await user.click(screen.getByRole("menuitem", { name: "Perfil de manutenção" }));
    expect(await screen.findByRole("dialog", { name: "Perfil de manutenção" })).toBeInTheDocument();
    vi.mocked(useMediaQuery).mockReturnValue(false);
  });
});
