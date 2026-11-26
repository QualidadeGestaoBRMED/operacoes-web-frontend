import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Prestador, UnidadeManutencaoDetalhe } from "@/types/gestaoManutencao";
import { AbaPrestadores } from "./AbaPrestadores";

vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  listarPrestadores: vi.fn(),
  criarPrestador: vi.fn(),
  alterarPrestador: vi.fn(),
  gerarSenhaDoPrestador: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import {
  alterarPrestador,
  criarPrestador,
  gerarSenhaDoPrestador,
  listarPrestadores,
} from "@/lib/gestaoManutencao";
import { toast } from "sonner";

const UNIDADE = { id: 1, nome: "Niterói" } as UnidadeManutencaoDetalhe;

function prestador(dados: Partial<Prestador>): Prestador {
  return {
    id: 1,
    nome: "Clima Frio",
    cnpj: "",
    contato: "21 9999",
    codigo_acesso: "ABCD2345",
    ativo: true,
    unidades: [1],
    tem_senha: false,
    termo_aceito_em: null,
    bloqueado: false,
    ...dados,
  };
}

function renderizar() {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <AbaPrestadores unidade={UNIDADE} />
    </SWRConfig>,
  );
}

beforeEach(() => {
  vi.mocked(listarPrestadores).mockResolvedValue([
    prestador({ id: 1, nome: "Clima Frio" }),
    prestador({ id: 2, nome: "Elétrica Sul", unidades: [7], codigo_acesso: "ZZZZ2345" }),
    prestador({ id: 3, nome: "Bloqueado Ltda", tem_senha: true, bloqueado: true }),
  ]);
});

describe("AbaPrestadores (STC-1045)", () => {
  it("lista só os prestadores que atendem a unidade, com a situação da senha", async () => {
    renderizar();
    expect(await screen.findByText("Clima Frio")).toBeInTheDocument();
    expect(screen.queryByText("Elétrica Sul")).not.toBeInTheDocument();
    const linha = screen.getByText("Bloqueado Ltda").closest("tr") as HTMLElement;
    expect(within(linha).getByText("Bloqueada")).toBeInTheDocument();
    expect(within(screen.getByText("Clima Frio").closest("tr") as HTMLElement).getByText("Não gerada"))
      .toBeInTheDocument();
  });

  it("cadastrar leva a unidade e abre a geração da senha", async () => {
    vi.mocked(criarPrestador).mockResolvedValue(prestador({ id: 9, nome: "Nova Ltda" }));
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(await screen.findByRole("button", { name: "Novo prestador" }));
    await usuario.type(screen.getByLabelText("Nome"), "  Nova Ltda ");
    await usuario.click(screen.getByRole("button", { name: "Cadastrar" }));

    expect(criarPrestador).toHaveBeenCalledWith({
      nome: "Nova Ltda",
      cnpj: "",
      contato: "",
      unidades: [1],
    });
    expect(await screen.findByRole("heading", { name: "Gerar senha" })).toBeInTheDocument();
  });

  it("a senha gerada aparece uma vez, com o código", async () => {
    vi.mocked(gerarSenhaDoPrestador).mockResolvedValue("STFF2QWS");
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(await screen.findByRole("button", { name: "Ações de Clima Frio" }));
    await usuario.click(screen.getByRole("menuitem", { name: "Gerar senha" }));
    await usuario.click(screen.getByRole("button", { name: "Gerar senha" }));

    expect(gerarSenhaDoPrestador).toHaveBeenCalledWith(1);
    const modal = await screen.findByRole("dialog");
    expect(within(modal).getByText("STFF2QWS")).toBeInTheDocument();
    expect(within(modal).getByText("ABCD2345")).toBeInTheDocument();
    await usuario.click(within(modal).getByRole("button", { name: "Pronto" }));
    expect(screen.queryByText("STFF2QWS")).not.toBeInTheDocument();
  });

  it("tirar desta unidade manda as outras unidades geridas", async () => {
    vi.mocked(listarPrestadores).mockResolvedValue([prestador({ id: 1, unidades: [1, 4] })]);
    vi.mocked(alterarPrestador).mockResolvedValue(prestador({ id: 1, unidades: [4] }));
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(await screen.findByRole("button", { name: "Ações de Clima Frio" }));
    await usuario.click(screen.getByRole("menuitem", { name: /Tirar desta unidade/ }));
    expect(alterarPrestador).toHaveBeenCalledWith(1, { unidades: [4] });
  });

  it("a recusa do servidor (ex.: prestador de outra coordenação) vira aviso", async () => {
    vi.mocked(alterarPrestador).mockRejectedValue(new Error("Só o Admin o desativa ou reativa."));
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(await screen.findByRole("button", { name: "Ações de Clima Frio" }));
    await usuario.click(screen.getByRole("menuitem", { name: "Desativar" }));
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled());
  });
});
