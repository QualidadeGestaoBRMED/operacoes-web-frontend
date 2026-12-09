import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { UnidadeManutencaoDetalhe } from "@/types/gestaoManutencao";
import { AbaPerfilManutencao } from "./AbaPerfilManutencao";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function unidade(dados: Partial<UnidadeManutencaoDetalhe> = {}): UnidadeManutencaoDetalhe {
  return {
    id: 1,
    nome: "Niterói",
    codigo: "NIT",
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
    opcoes_de_responsavel: {
      usuarios: [{ id: 7, nome: "Carlos Souza" }],
      prestadores: [{ id: 3, nome: "Clima Serviços" }],
    },
    ...dados,
  };
}

async function escolher(user: ReturnType<typeof userEvent.setup>, campo: string, opcao: string) {
  if (campo === "Modelo de atendimento") {
    await user.click(screen.getByRole("radio", { name: new RegExp(`^${opcao}`) }));
    return;
  }
  await user.click(screen.getByRole("combobox", { name: campo }));
  await user.click(await screen.findByRole("option", { name: opcao }));
}

describe("AbaPerfilManutencao", () => {
  it("quem não gere a unidade só consulta", () => {
    render(
      <AbaPerfilManutencao
        unidade={unidade({
          pode_gerir: false,
          opcoes_de_responsavel: null,
          perfil: {
            modelo_atendimento: "itinerante",
            responsavel_usuario: 7,
            responsavel_prestador: null,
            tipo_frequencia: "intervalo",
            dias_semana: null,
            intervalo_dias: 2,
            ativo: true,
          },
          responsavel: { id: 7, nome: "Carlos Souza" },
        })}
        onSalvar={vi.fn()}
      />,
    );
    expect(screen.getByText("Itinerante")).toBeInTheDocument();
    expect(screen.getByText("Carlos Souza")).toBeInTheDocument();
    expect(screen.getByText("A cada 2 dias")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /perfil/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("terceirizado escolhe entre os prestadores e envia o prestador, sem usuário", async () => {
    const user = userEvent.setup();
    const onSalvar = vi.fn().mockResolvedValue(undefined);
    render(<AbaPerfilManutencao unidade={unidade()} onSalvar={onSalvar} />);

    await escolher(user, "Modelo de atendimento", "Terceirizado");
    await escolher(user, "Responsável pelas rondas", "Clima Serviços");
    await user.click(screen.getByRole("button", { name: "segunda" }));
    await user.click(screen.getByRole("button", { name: "sexta" }));
    await user.click(screen.getByRole("button", { name: "Cadastrar perfil" }));

    expect(onSalvar).toHaveBeenCalledWith({
      modelo_atendimento: "terceirizado",
      responsavel_usuario: null,
      responsavel_prestador: 3,
      tipo_frequencia: "dias_semana",
      dias_semana: [0, 4],
      intervalo_dias: null,
    });
  });

  it("os três modelos ficam à vista, com a descrição, e um só marcado", async () => {
    const user = userEvent.setup();
    render(<AbaPerfilManutencao unidade={unidade()} onSalvar={vi.fn()} />);
    const grupo = screen.getByRole("radiogroup", { name: "Modelo de atendimento" });
    expect(within(grupo).getAllByRole("radio")).toHaveLength(3);
    expect(within(grupo).getByText("Prestador de serviço contratado.")).toBeInTheDocument();
    await user.click(within(grupo).getByRole("radio", { name: /^Itinerante/ }));
    expect(within(grupo).getByRole("radio", { name: /^Itinerante/ })).toHaveAttribute("aria-checked", "true");
    expect(within(grupo).getByRole("radio", { name: /^Fixo/ })).toHaveAttribute("aria-checked", "false");
  });

  it("sair do terceirizado esvazia o responsável escolhido", async () => {
    const user = userEvent.setup();
    render(<AbaPerfilManutencao unidade={unidade()} onSalvar={vi.fn()} />);
    await escolher(user, "Modelo de atendimento", "Terceirizado");
    await escolher(user, "Responsável pelas rondas", "Clima Serviços");
    await escolher(user, "Modelo de atendimento", "Fixo");
    expect(screen.getByRole("combobox", { name: "Responsável pelas rondas" })).toHaveTextContent(
      "Escolha o profissional",
    );
  });

  it("a cada N dias envia o intervalo, sem dias da semana; sem dia nem intervalo, não salva", async () => {
    const user = userEvent.setup();
    const onSalvar = vi.fn().mockResolvedValue(undefined);
    render(<AbaPerfilManutencao unidade={unidade()} onSalvar={onSalvar} />);
    await escolher(user, "Modelo de atendimento", "Fixo");
    await escolher(user, "Responsável pelas rondas", "Carlos Souza");
    expect(screen.getByRole("button", { name: "Cadastrar perfil" })).toBeDisabled();

    await escolher(user, "Frequência das rondas", "A cada N dias");
    await user.type(screen.getByLabelText("Intervalo em dias"), "3");
    await user.click(screen.getByRole("button", { name: "Cadastrar perfil" }));
    expect(onSalvar).toHaveBeenCalledWith(
      expect.objectContaining({
        responsavel_usuario: 7,
        responsavel_prestador: null,
        tipo_frequencia: "intervalo",
        dias_semana: null,
        intervalo_dias: 3,
      }),
    );
  });

  it("sem prestador que atenda a unidade, explica onde cadastrar", async () => {
    const user = userEvent.setup();
    render(
      <AbaPerfilManutencao
        unidade={unidade({ opcoes_de_responsavel: { usuarios: [], prestadores: [] } })}
        onSalvar={vi.fn()}
      />,
    );
    await escolher(user, "Modelo de atendimento", "Terceirizado");
    expect(screen.getByText(/Nenhum prestador atende esta unidade/)).toBeInTheDocument();
  });

  it("responsável que saiu da unidade: campo vazio e aviso para escolher outro", () => {
    render(
      <AbaPerfilManutencao
        unidade={unidade({
          perfil: {
            modelo_atendimento: "fixo",
            responsavel_usuario: 99,
            responsavel_prestador: null,
            tipo_frequencia: "dias_semana",
            dias_semana: [0],
            intervalo_dias: null,
            ativo: true,
          },
          responsavel: { id: 99, nome: "Paula Lima" },
        })}
        onSalvar={vi.fn()}
      />,
    );
    expect(
      screen.getByText("Paula Lima não está mais vinculado a esta unidade; escolha outro responsável."),
    ).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Responsável pelas rondas" })).toHaveTextContent(
      "Escolha o profissional",
    );
    expect(screen.getByRole("button", { name: "Salvar perfil" })).toBeDisabled();
  });

  it("explica a aba, mostra as próximas rondas e marca os dias úteis num clique", async () => {
    const user = userEvent.setup();
    render(<AbaPerfilManutencao unidade={unidade()} onSalvar={vi.fn()} />);
    expect(screen.getByText(/As rondas são geradas automaticamente a partir daqui/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Dias úteis" }));
    for (const dia of ["segunda", "terça", "quarta", "quinta", "sexta"]) {
      expect(screen.getByRole("button", { name: dia })).toHaveAttribute("aria-pressed", "true");
    }
    expect(screen.getByRole("button", { name: "sábado" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText(/^Próximas rondas: /)).toBeInTheDocument();
  });

  it("salvar só habilita quando o perfil mudou", async () => {
    const user = userEvent.setup();
    render(
      <AbaPerfilManutencao
        unidade={unidade({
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
        })}
        onSalvar={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Salvar perfil" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "sexta" }));
    expect(screen.getByRole("button", { name: "Salvar perfil" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "sexta" }));
    expect(screen.getByRole("button", { name: "Salvar perfil" })).toBeDisabled();
  });

  it("unidade desativada não altera o perfil", () => {
    render(<AbaPerfilManutencao unidade={unidade({ ativa: false })} onSalvar={vi.fn()} />);
    expect(screen.getByText(/Unidade desativada/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /perfil/ })).not.toBeInTheDocument();
  });
});
