import { render, screen } from "@testing-library/react";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UnidadeManutencao } from "@/types/gestaoManutencao";
import { PainelPlantaDasUnidades } from "./PainelPlantaDasUnidades";

const replace = vi.fn();
const push = vi.fn();
const busca = { atual: "" };
vi.mock("sonner", () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push }),
  useSearchParams: () => new URLSearchParams(busca.atual),
  usePathname: () => "/modulos/gestao-manutencao/unidades",
}));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  listarUnidadesManutencao: vi.fn(),
  buscarUnidadeManutencao: vi.fn(),
  listarPlantas: vi.fn(),
  listarSalas: vi.fn(),
  listarRondasDoDia: vi.fn().mockResolvedValue([]),
}));

import {
  buscarUnidadeManutencao,
  listarPlantas,
  listarSalas,
  listarUnidadesManutencao,
} from "@/lib/gestaoManutencao";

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
    salas_duracao_suspeita: 0,
    pode_gerir: true,
    pode_fazer_surpresa: true,
    pode_cuidar_da_planta: true,
    responsavel_valido: null,
    tem_sala_ativa: true,
    ...dados,
  };
}

const NITEROI = unidade(1, "Niterói");
const MACAE = unidade(2, "Macaé");

function renderizar(unidades: UnidadeManutencao[], url = "", falhaNaUnidade = false) {
  busca.atual = url;
  vi.mocked(listarUnidadesManutencao).mockResolvedValue(unidades);
  vi.mocked(buscarUnidadeManutencao).mockImplementation(async (id) => {
    if (falhaNaUnidade) throw new Error("sem rede");
    return {
      ...unidades.find((item) => item.id === id)!,
      opcoes_de_responsavel: { usuarios: [], prestadores: [] },
    };
  });
  vi.mocked(listarPlantas).mockResolvedValue([
    {
      id: 10,
      unidade: 2,
      nome: "Térreo",
      ordem: 0,
      imagem: "/media/planta.png",
      largura: 100,
      altura: 50,
      created_at: "2026-11-16T10:00:00Z",
    },
  ]);
  vi.mocked(listarSalas).mockResolvedValue([]);
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <PainelPlantaDasUnidades />
    </SWRConfig>,
  );
}

beforeEach(() => {
  replace.mockReset();
  push.mockReset();
  window.localStorage.clear();
});

describe("PainelPlantaDasUnidades", () => {
  it("mostra a planta da unidade da URL, com Lista e Planta no topo", async () => {
    renderizar([NITEROI, MACAE], "unidade=2");
    expect(await screen.findByAltText("Planta: Térreo")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Planta" })).toHaveAttribute("aria-current", "page");
    // A Planta é a visão padrão de Unidades; a Lista tem rota própria.
    expect(screen.getByRole("link", { name: "Lista" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/unidades/lista",
    );
    // A página da unidade inteira abaixo do seletor, sem o "← Unidades" e
    // sem o antigo "Abrir a unidade".
    expect(screen.getByRole("heading", { name: "Macaé" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Perfil de manutenção" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Salas e equipamentos/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Abrir a unidade/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Unidades" })).not.toBeInTheDocument();
    expect(window.localStorage.getItem("atlas.manutencao.planta.unidade")).toBe("2");
  });

  it("sem unidade na URL, abre a última vista ou a primeira em ordem de nome", async () => {
    renderizar([NITEROI, MACAE]);
    await vi.waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/unidades?unidade=2"),
    );
    replace.mockReset();
    window.localStorage.setItem("atlas.manutencao.planta.unidade", "1");
    renderizar([NITEROI, MACAE]);
    await vi.waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/unidades?unidade=1"),
    );
  });

  it("quem vê uma unidade só vai para a página dela", async () => {
    renderizar([NITEROI]);
    await vi.waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/unidades/1"),
    );
  });

  it("falha ao carregar a unidade mostra o erro e tentar de novo, sem esqueleto eterno", async () => {
    renderizar([NITEROI, MACAE], "unidade=2", true);
    expect(await screen.findByText(/Não foi possível carregar a unidade/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument();
  });

  it("unidade do endereço indisponível: avisa que mostra outra (sexta rodada do bot)", async () => {
    const { toast } = await import("sonner");
    renderizar([NITEROI, MACAE], "unidade=999");
    await vi.waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/unidades?unidade=2"),
    );
    expect(toast.info).toHaveBeenCalledWith(
      "A unidade do endereço não está disponível. Mostrando Macaé.",
    );
  });
});
