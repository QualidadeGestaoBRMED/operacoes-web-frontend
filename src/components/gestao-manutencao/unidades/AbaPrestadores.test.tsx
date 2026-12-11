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
vi.mock("@/hooks/useMediaQuery", () => ({ useMediaQuery: vi.fn(() => false) }));

import {
  alterarPrestador,
  criarPrestador,
  gerarSenhaDoPrestador,
  listarPrestadores,
} from "@/lib/gestaoManutencao";
import { toast } from "sonner";
import { useMediaQuery } from "@/hooks/useMediaQuery";

const UNIDADE = {
  id: 1,
  nome: "Niterói",
  perfil: { responsavel_prestador: null },
} as unknown as UnidadeManutencaoDetalhe;
const abrirPerfil = vi.fn();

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

function renderizar(unidade = UNIDADE) {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <AbaPrestadores unidade={unidade} onAbrirPerfil={abrirPerfil} />
    </SWRConfig>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useMediaQuery).mockReturnValue(false);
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
    expect(
      within(screen.getByText("Clima Frio").closest("tr") as HTMLElement).getByRole("button", {
        name: "Gerar senha",
      }),
    ).toBeInTheDocument();
  });

  it("a senha diz se o prestador já entrou", async () => {
    vi.mocked(listarPrestadores).mockResolvedValue([
      prestador({ id: 1, nome: "Nova", tem_senha: true }),
      prestador({ id: 2, nome: "Antiga", tem_senha: true, termo_aceito_em: "2026-11-20T10:00:00Z" }),
    ]);
    renderizar();
    expect(await screen.findByText("Gerada · ainda não entrou")).toBeInTheDocument();
    expect(screen.getByText("Gerada · já entrou")).toBeInTheDocument();
  });

  it("sem o responsável da ronda na lista, avisa e leva ao perfil", async () => {
    const usuario = userEvent.setup();
    renderizar();
    await screen.findByText("Clima Frio");
    expect(screen.queryByText("Responsável pela ronda")).not.toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: "Abrir o perfil" }));
    expect(abrirPerfil).toHaveBeenCalled();
  });

  it("o responsável da ronda ganha o selo, sem o aviso", async () => {
    renderizar({
      ...UNIDADE,
      perfil: { responsavel_prestador: 1 },
    } as unknown as UnidadeManutencaoDetalhe);
    const linha = (await screen.findByText("Clima Frio")).closest("tr") as HTMLElement;
    expect(within(linha).getByText("Responsável pela ronda")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Abrir o perfil" })).not.toBeInTheDocument();
  });

  it("os desativados ficam escondidos até pedir", async () => {
    vi.mocked(listarPrestadores).mockResolvedValue([
      prestador({ id: 1, nome: "Clima Frio" }),
      prestador({ id: 5, nome: "Inativa Ltda", ativo: false }),
    ]);
    const usuario = userEvent.setup();
    renderizar();
    await screen.findByText("Clima Frio");
    expect(screen.queryByText("Inativa Ltda")).not.toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: "Mostrar desativados (1)" }));
    expect(screen.getByText("Inativa Ltda")).toBeInTheDocument();
  });

  it("lista vazia oferece o cadastro", async () => {
    vi.mocked(listarPrestadores).mockResolvedValue([]);
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(await screen.findByRole("button", { name: "Cadastrar prestador" }));
    expect(screen.getByRole("heading", { name: "Novo prestador" })).toBeInTheDocument();
  });

  it("CNPJ é formatado ao digitar e recusado com dígito errado", async () => {
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(await screen.findByRole("button", { name: "Novo prestador" }));
    await usuario.type(screen.getByLabelText("Nome"), "Nova Ltda");
    await usuario.type(screen.getByLabelText(/CNPJ/), "11222333000182");
    expect(screen.getByLabelText(/CNPJ/)).toHaveValue("11.222.333/0001-82");
    await usuario.click(screen.getByRole("button", { name: "Cadastrar" }));
    expect(criarPrestador).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("CNPJ inválido");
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

  it("durante o cadastro, Esc não fecha o modal e o erro aparece nele (STC-1180)", async () => {
    let falhar: (motivo: Error) => void = () => {};
    vi.mocked(criarPrestador).mockReturnValue(
      new Promise((_, rejeitar) => {
        falhar = rejeitar;
      }),
    );
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(await screen.findByRole("button", { name: "Novo prestador" }));
    await usuario.type(screen.getByLabelText("Nome"), "Nova Ltda");
    await usuario.click(screen.getByRole("button", { name: "Cadastrar" }));

    await usuario.keyboard("{Escape}");
    expect(screen.getByRole("heading", { name: "Novo prestador" })).toBeInTheDocument();

    falhar(new Error("Network Error"));
    expect(await screen.findByText(/Não foi possível completar a operação/)).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveValue("Nova Ltda");
    await usuario.keyboard("{Escape}");
    expect(screen.queryByRole("heading", { name: "Novo prestador" })).not.toBeInTheDocument();
  });

  it("a senha gerada aparece uma vez, com o código", async () => {
    vi.mocked(gerarSenhaDoPrestador).mockResolvedValue("STFF2QWS");
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(await screen.findByRole("button", { name: "Ações de Clima Frio" }));
    await usuario.click(screen.getByRole("menuitem", { name: "Gerar senha" }));
    await usuario.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Gerar senha" }));

    expect(gerarSenhaDoPrestador).toHaveBeenCalledWith(1);
    const modal = await screen.findByRole("dialog");
    expect(within(modal).getByText("STFF2QWS")).toBeInTheDocument();
    expect(within(modal).getByText("ABCD2345")).toBeInTheDocument();
    await usuario.click(within(modal).getByRole("button", { name: "Pronto" }));
    expect(screen.queryByText("STFF2QWS")).not.toBeInTheDocument();
  });

  it("com a senha na tela, o Esc não fecha o modal", async () => {
    vi.mocked(gerarSenhaDoPrestador).mockResolvedValue("STFF2QWS");
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(await screen.findByRole("button", { name: "Ações de Clima Frio" }));
    await usuario.click(screen.getByRole("menuitem", { name: "Gerar senha" }));
    await usuario.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Gerar senha" }));
    const modal = await screen.findByRole("dialog");
    expect(within(modal).queryByRole("button", { name: "Close" })).not.toBeInTheDocument();

    await usuario.keyboard("{Escape}");
    expect(screen.getByText("STFF2QWS")).toBeInTheDocument();
  });

  it("tirar desta unidade manda as outras unidades geridas", async () => {
    vi.mocked(listarPrestadores).mockResolvedValue([prestador({ id: 1, unidades: [1, 4] })]);
    vi.mocked(alterarPrestador).mockResolvedValue(prestador({ id: 1, unidades: [4] }));
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(await screen.findByRole("button", { name: "Ações de Clima Frio" }));
    await usuario.click(screen.getByRole("menuitem", { name: /Tirar desta unidade/ }));
    expect(alterarPrestador).not.toHaveBeenCalled();
    const confirmacao = await screen.findByRole("alertdialog");
    expect(within(confirmacao).queryByText(/desative em vez de tirar/)).not.toBeInTheDocument();
    await usuario.click(within(confirmacao).getByRole("button", { name: "Tirar da unidade" }));
    expect(alterarPrestador).toHaveBeenCalledWith(1, { unidades: [4] });
  });

  it("tirar da última unidade avisa que ele sai da lista", async () => {
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(await screen.findByRole("button", { name: "Ações de Clima Frio" }));
    await usuario.click(screen.getByRole("menuitem", { name: /Tirar desta unidade/ }));
    const confirmacao = await screen.findByRole("alertdialog");
    expect(within(confirmacao).getByText(/desative em vez de tirar/)).toBeInTheDocument();
    await usuario.click(within(confirmacao).getByRole("button", { name: "Cancelar" }));
    expect(alterarPrestador).not.toHaveBeenCalled();
  });

  it("desativar pede confirmação; reativar não", async () => {
    vi.mocked(listarPrestadores).mockResolvedValue([
      prestador({ id: 1, nome: "Clima Frio" }),
      prestador({ id: 5, nome: "Inativa Ltda", ativo: false }),
    ]);
    vi.mocked(alterarPrestador).mockResolvedValue(prestador({ id: 1 }));
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(await screen.findByRole("button", { name: "Ações de Clima Frio" }));
    await usuario.click(screen.getByRole("menuitem", { name: "Desativar" }));
    expect(alterarPrestador).not.toHaveBeenCalled();
    await usuario.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Desativar" }),
    );
    expect(alterarPrestador).toHaveBeenCalledWith(1, { ativo: false });

    await usuario.click(screen.getByRole("button", { name: "Mostrar desativados (1)" }));
    await usuario.click(screen.getByRole("button", { name: "Ações de Inativa Ltda" }));
    await usuario.click(screen.getByRole("menuitem", { name: "Reativar" }));
    expect(alterarPrestador).toHaveBeenCalledWith(5, { ativo: true });
  });

  it("a recusa do servidor (ex.: prestador de outra coordenação) vira aviso", async () => {
    vi.mocked(alterarPrestador).mockRejectedValue(new Error("Só o Admin o desativa ou reativa."));
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(await screen.findByRole("button", { name: "Ações de Clima Frio" }));
    await usuario.click(screen.getByRole("menuitem", { name: "Desativar" }));
    await usuario.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Desativar" }),
    );
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled());
  });
});

describe("AbaPrestadores no celular (STC-1276)", () => {
  beforeEach(() => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
  });

  it("cartões no lugar da tabela, com o telefone tocável e o código para copiar", async () => {
    vi.mocked(listarPrestadores).mockResolvedValue([
      prestador({ id: 1, nome: "Clima Frio", contato: "João (21) 99999-1234" }),
    ]);
    renderizar({ ...UNIDADE, perfil: { responsavel_prestador: 1 } } as unknown as UnidadeManutencaoDetalhe);
    const cartao = (await screen.findByText("Clima Frio")).closest("li")!;
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(within(cartao).getByText("Responsável pela ronda")).toBeInTheDocument();
    expect(within(cartao).getByRole("link", { name: "(21) 99999-1234" })).toHaveAttribute(
      "href",
      "tel:21999991234",
    );
    expect(within(cartao).getByRole("button", { name: "Copiar o código ABCD2345" })).toBeInTheDocument();
    expect(within(cartao).getByRole("button", { name: "Gerar senha" })).toBeInTheDocument();
    expect(within(cartao).getByRole("button", { name: "Ações de Clima Frio" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Novo prestador/ })).toBeInTheDocument();
  });

  it("contato sem telefone fica como texto", async () => {
    vi.mocked(listarPrestadores).mockResolvedValue([
      prestador({ id: 1, nome: "Clima Frio", contato: "falar com a recepção" }),
    ]);
    renderizar();
    const cartao = (await screen.findByText("Clima Frio")).closest("li")!;
    expect(within(cartao).getByText("falar com a recepção")).toBeInTheDocument();
    expect(within(cartao).queryByRole("link")).not.toBeInTheDocument();
  });

  it("data no contato não vira telefone", async () => {
    vi.mocked(listarPrestadores).mockResolvedValue([
      prestador({ id: 1, nome: "Clima Frio", contato: "ramal 10.12.2026" }),
    ]);
    renderizar();
    const cartao = (await screen.findByText("Clima Frio")).closest("li")!;
    expect(within(cartao).getByText("ramal 10.12.2026")).toBeInTheDocument();
    expect(within(cartao).queryByRole("link")).not.toBeInTheDocument();
  });
});
