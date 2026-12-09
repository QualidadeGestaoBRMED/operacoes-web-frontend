import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter, useSearchParams } from "next/navigation";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UnidadeManutencao } from "@/types/gestaoManutencao";
import { PainelUnidades } from "./PainelUnidades";

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
  usePathname: () => "/modulos/gestao-manutencao/unidades",
  useSearchParams: vi.fn(),
}));
vi.mock("@/hooks/useMediaQuery", () => ({ useMediaQuery: vi.fn(() => false) }));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  listarUnidadesManutencao: vi.fn(),
}));

import { listarUnidadesManutencao } from "@/lib/gestaoManutencao";

const replace = vi.fn();
const push = vi.fn();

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
    pode_gerir: false,
    pode_fazer_surpresa: false,
    pode_cuidar_da_planta: false,
    responsavel_valido: null,
    tem_sala_ativa: true,
    ...dados,
  };
}

const NITEROI = unidade(1, "Niterói", {
  perfil: {
    modelo_atendimento: "fixo",
    responsavel_usuario: 7,
    responsavel_prestador: null,
    tipo_frequencia: "dias_semana",
    dias_semana: [0, 3],
    intervalo_dias: null,
    ativo: true,
  },
  responsavel: { id: 7, nome: "Carlos Souza" },
  ultima_ronda: "2026-11-09",
  proxima_ronda: "2026-11-12",
  ocorrencias_abertas: 2,
});

function renderizar(unidades: UnidadeManutencao[], busca = "") {
  vi.mocked(listarUnidadesManutencao).mockResolvedValue(unidades);
  vi.mocked(useSearchParams).mockReturnValue(
    new URLSearchParams(busca) as unknown as ReturnType<typeof useSearchParams>,
  );
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <PainelUnidades />
    </SWRConfig>,
  );
}

beforeEach(() => {
  replace.mockReset();
  push.mockReset();
  vi.mocked(useRouter).mockReturnValue({ replace, push } as unknown as ReturnType<typeof useRouter>);
});

describe("PainelUnidades", () => {
  it("mostra o perfil, as rondas e as ocorrências; unidade sem perfil diz que falta cadastrar", async () => {
    renderizar([NITEROI, unidade(2, "Macaé")]);
    const linhaNiteroi = (await screen.findByRole("button", { name: "Niterói" })).closest("tr")!;
    expect(within(linhaNiteroi).getByText("Fixo")).toBeInTheDocument();
    expect(within(linhaNiteroi).getByText("Carlos Souza")).toBeInTheDocument();
    expect(within(linhaNiteroi).getByText("Seg e Qui")).toBeInTheDocument();
    expect(within(linhaNiteroi).getByText("09/11/2026")).toBeInTheDocument();
    expect(within(linhaNiteroi).getByText("12/11/2026")).toBeInTheDocument();
    const linhaMacae = screen.getByRole("button", { name: "Macaé" }).closest("tr")!;
    expect(within(linhaMacae).getByText("Sem perfil")).toBeInTheDocument();
    expect(screen.getByText("2 unidades")).toBeInTheDocument();
  });

  it("perfil desativado aparece marcado", async () => {
    renderizar([{ ...NITEROI, perfil: { ...NITEROI.perfil!, ativo: false } }]);
    const linha = (await screen.findByRole("button", { name: "Niterói" })).closest("tr")!;
    expect(within(linha).getByText("Perfil desativado")).toBeInTheDocument();
  });

  it("a coluna da duração suspeita só aparece para quem gere alguma unidade", async () => {
    const { unmount } = renderizar([NITEROI]);
    await screen.findByRole("button", { name: "Niterói" });
    expect(screen.queryByRole("columnheader", { name: /Duração suspeita/ })).not.toBeInTheDocument();
    unmount();

    renderizar([{ ...NITEROI, pode_gerir: true, salas_duracao_suspeita: 3 }]);
    await screen.findByRole("button", { name: "Niterói" });
    expect(screen.getByRole("columnheader", { name: /Duração suspeita/ })).toBeInTheDocument();
  });

  it("a busca filtra pelo nome da unidade ou do responsável, sem acento", async () => {
    const user = userEvent.setup();
    renderizar([NITEROI, unidade(2, "Macaé")]);
    await screen.findByRole("button", { name: "Niterói" });
    await user.type(screen.getByLabelText("Buscar unidade"), "macae");
    expect(screen.queryByRole("button", { name: "Niterói" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Macaé" })).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Buscar unidade"));
    await user.type(screen.getByLabelText("Buscar unidade"), "carlos");
    expect(screen.getByRole("button", { name: "Niterói" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Macaé" })).not.toBeInTheDocument();
  });

  it("ordena pela coluna clicada", async () => {
    const user = userEvent.setup();
    renderizar([NITEROI, unidade(2, "Macaé", { ocorrencias_abertas: 5 })]);
    await screen.findByRole("button", { name: "Niterói" });
    const cabecalho = within(screen.getByRole("columnheader", { name: /Ocorrências abertas/ }));
    await user.click(cabecalho.getByRole("button"));
    await user.click(cabecalho.getByRole("button"));
    const nomes = screen.getAllByRole("row").slice(1).map((linha) => within(linha).getAllByRole("button")[0].textContent);
    expect(nomes).toEqual(["Macaé", "Niterói"]);
  });

  it("cartões de resumo contam e filtram; clicar de novo volta para todas", async () => {
    const user = userEvent.setup();
    renderizar([
      { ...NITEROI, pode_gerir: true, salas_duracao_suspeita: 1 },
      unidade(2, "Macaé", { pode_gerir: true, salas_duracao_suspeita: 0 }),
      unidade(3, "Angra", { ativa: false }),
    ]);
    const semPerfil = await screen.findByRole("button", { name: /Sem perfil de manutenção/ });
    expect(semPerfil).toHaveTextContent("1");
    expect(semPerfil).toHaveTextContent("de 2 unidades ativas");
    expect(
      screen.getByRole("button", { name: /^Ocorrências abertas\s*2\s*em 1 unidade/ }),
    ).toBeInTheDocument();

    await user.click(semPerfil);
    expect(semPerfil).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Macaé" })).toBeInTheDocument();
    // Desativada não conta como o que falta configurar.
    expect(screen.queryByRole("button", { name: "Angra" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Niterói" })).not.toBeInTheDocument();
    await user.click(semPerfil);
    expect(screen.getByRole("button", { name: "Niterói" })).toBeInTheDocument();
  });

  it("unidade desativada vai para o fim da lista", async () => {
    renderizar([unidade(3, "Angra", { ativa: false }), NITEROI, unidade(2, "Macaé")]);
    await screen.findByRole("button", { name: "Niterói" });
    const nomes = screen
      .getAllByRole("row")
      .slice(1)
      .map((linha) => within(linha).getAllByRole("button")[0].textContent);
    expect(nomes.at(-1)).toBe("Angra");
  });

  it("a linha abre a página da unidade (STC-1098)", async () => {
    const user = userEvent.setup();
    renderizar([NITEROI, unidade(2, "Macaé")]);
    await user.click(await screen.findByRole("button", { name: "Niterói" }));
    expect(push).toHaveBeenCalledWith("/modulos/gestao-manutencao/unidades/1");
    expect(replace).not.toHaveBeenCalled();
  });

  it("link antigo com ?unidade= e quem vê uma unidade só vão para a página dela (STC-1098)", async () => {
    renderizar([NITEROI, unidade(2, "Macaé")], "unidade=2");
    await vi.waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/unidades/2"),
    );
    replace.mockReset();
    cleanup();
    renderizar([NITEROI]);
    await vi.waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/modulos/gestao-manutencao/unidades/1"),
    );
  });

  it("Lista e Planta no topo, como Mapa e Lista da Legalização (STC-1098)", async () => {
    renderizar([NITEROI, unidade(2, "Macaé")]);
    await screen.findByRole("button", { name: "Niterói" });
    expect(screen.getByRole("link", { name: "Lista" })).toHaveAttribute("aria-current", "page");
    // A Planta é a visão padrão de Unidades; a Lista tem rota própria.
    expect(screen.getByRole("link", { name: "Planta" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/unidades",
    );
    expect(screen.getByRole("link", { name: "Lista" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/unidades/lista",
    );
  });

  it("cada linha tem o atalho para as rondas da unidade (STC-1035)", async () => {
    renderizar([NITEROI]);
    const linha = (await screen.findByRole("button", { name: "Niterói" })).closest("tr")!;
    expect(within(linha).getByRole("link", { name: /Rondas/ })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao?unidade=1",
    );
  });

  it("etiquetas Sem responsável e Sem sala ativa, só em unidade ativa com perfil ativo (STC-1089)", async () => {
    renderizar([
      { ...NITEROI, responsavel_valido: false },
      unidade(2, "Macaé", { perfil: NITEROI.perfil, responsavel: NITEROI.responsavel, responsavel_valido: true, tem_sala_ativa: false }),
      // Sem perfil: "Sem perfil" tem prioridade.
      unidade(3, "Santos", { tem_sala_ativa: false }),
      // Perfil desativado: já tem o próprio aviso.
      unidade(4, "Campos", {
        perfil: { ...NITEROI.perfil!, ativo: false },
        responsavel_valido: false,
        tem_sala_ativa: false,
      }),
    ]);
    const linha = async (nome: string) =>
      (await screen.findByRole("button", { name: nome })).closest("tr")!;
    expect(within(await linha("Niterói")).getByText("Sem responsável")).toBeInTheDocument();
    expect(within(await linha("Niterói")).getByText("Carlos Souza")).toBeInTheDocument();
    expect(within(await linha("Macaé")).getByText("Sem sala ativa")).toBeInTheDocument();
    expect(within(await linha("Macaé")).queryByText("Sem responsável")).not.toBeInTheDocument();
    expect(within(await linha("Santos")).queryByText("Sem sala ativa")).not.toBeInTheDocument();
    expect(within(await linha("Santos")).getByText("Sem perfil")).toBeInTheDocument();
    expect(within(await linha("Campos")).queryByText("Sem responsável")).not.toBeInTheDocument();
    expect(within(await linha("Campos")).queryByText("Sem sala ativa")).not.toBeInTheDocument();
  });

  it("cartão Sem rondas conta os dois motivos e filtra; o seletor separa cada um (STC-1089)", async () => {
    renderizar([
      { ...NITEROI, pode_gerir: true, responsavel_valido: false },
      unidade(2, "Macaé", { perfil: NITEROI.perfil, responsavel: NITEROI.responsavel, pode_gerir: true, responsavel_valido: true, tem_sala_ativa: false }),
      unidade(3, "Santos", { perfil: NITEROI.perfil, responsavel: NITEROI.responsavel, pode_gerir: true, responsavel_valido: true }),
    ]);
    const cartao = await screen.findByRole("button", { name: /Sem rondas/ });
    expect(cartao).toHaveTextContent("2");
    expect(cartao).toHaveTextContent("1 sem responsável · 1 sem sala ativa");

    const user = userEvent.setup();
    await user.click(cartao);
    expect(screen.getByText("2 unidades")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Santos" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: "Situação" }));
    await user.click(await screen.findByRole("option", { name: "Sem sala ativa" }));
    expect(screen.getByText("1 unidade")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Macaé" })).toBeInTheDocument();
  });

  it("quem só consulta não vê o cartão Sem rondas nem as situações dele (STC-1089)", async () => {
    renderizar([{ ...NITEROI, responsavel_valido: false }]);
    expect(await screen.findByRole("button", { name: /Sem perfil de manutenção/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sem rondas/ })).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("combobox", { name: "Situação" }));
    expect(await screen.findByRole("option", { name: "Sem perfil" })).toBeInTheDocument();
    for (const nome of ["Sem rondas (responsável ou sala)", "Sem responsável", "Sem sala ativa"]) {
      expect(screen.queryByRole("option", { name: nome })).not.toBeInTheDocument();
    }
  });
});
