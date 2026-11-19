import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useUnidadeManutencao } from "@/hooks/useGestaoManutencao";
import {
  useAcoesDaOcorrencia,
  useHistoricoDaOcorrencia,
  useOcorrencia,
} from "@/hooks/useOcorrenciasManutencao";
import type { OcorrenciaDetalhe } from "@/types/gestaoManutencao";
import { DetalheOcorrencia } from "./DetalheOcorrencia";

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("@/components/gestao-manutencao/CampoFotografia", () => ({ CampoFotografia: () => null }));
vi.mock("@/hooks/useGestaoManutencao", () => ({ useUnidadeManutencao: vi.fn() }));
vi.mock("@/hooks/useOcorrenciasManutencao", () => ({
  useOcorrencia: vi.fn(),
  useHistoricoDaOcorrencia: vi.fn(),
  useAcoesDaOcorrencia: vi.fn(),
}));

const atualizar = vi.fn();

function detalhe(dados: Partial<OcorrenciaDetalhe> = {}): OcorrenciaDetalhe {
  return {
    id: 9,
    unidade: { id: 1, nome: "Niterói" },
    sala: { id: 10, nome: "Recepção" },
    equipamento: null,
    item_verificacao: null,
    inspecao_sala: null,
    origem: "avulsa",
    descricao: "Porta emperrada",
    classificacao_tratativa: "correcao_imediata",
    prioridade: null,
    status: "aberta",
    responsavel: { id: 7, nome: "Carlos Souza" },
    aberta_por: "Carlos Souza",
    aberta_em: "2026-11-18T10:00:00-03:00",
    prazo_previsto: null,
    constatacoes_vinculadas: 0,
    prestador: null,
    data_acionamento: null,
    pedido_f2w: "",
    descricao_servico: "",
    concluida_por: null,
    concluida_em: null,
    validada_por: null,
    validada_em: null,
    justificativa_cancelamento: "",
    evidencias: [],
    pode_atualizar: false,
    pode_definir_prioridade: false,
    pode_concluir: false,
    pode_validar: false,
    pode_cancelar: false,
    pode_remover_foto: false,
    ...dados,
  };
}

function renderizar(ocorrencia: OcorrenciaDetalhe) {
  vi.mocked(useOcorrencia).mockReturnValue({
    ocorrencia,
    carregando: false,
    mensagemErro: null,
    recarregar: vi.fn(),
  });
  render(<DetalheOcorrencia ocorrenciaId={ocorrencia.id} onFechar={vi.fn()} onCancelar={vi.fn()} />);
}

beforeEach(() => {
  vi.resetAllMocks();
  atualizar.mockResolvedValue({});
  vi.mocked(useHistoricoDaOcorrencia).mockReturnValue({ historico: undefined, mensagemErro: null });
  vi.mocked(useAcoesDaOcorrencia).mockReturnValue({
    registrar: vi.fn(),
    atualizar,
    concluir: vi.fn(),
    validar: vi.fn(),
    cancelar: vi.fn(),
  });
  vi.mocked(useUnidadeManutencao).mockReturnValue({
    unidade: { opcoes_de_responsavel: { usuarios: [{ id: 7, nome: "Carlos Souza" }], prestadores: [] } },
  } as unknown as ReturnType<typeof useUnidadeManutencao>);
});

describe("DetalheOcorrencia (STC-1043)", () => {
  it("só mostra as ações que o backend libera", () => {
    renderizar(detalhe({ pode_concluir: true }));

    expect(screen.getByRole("button", { name: /Concluir/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Tratativa/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Validar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Cancelar ocorrência/ })).not.toBeInTheDocument();
  });

  it("sem prioridade definida, não mostra o campo; o prazo é a previsão de conclusão", () => {
    renderizar(detalhe());

    expect(screen.queryByText("Prioridade")).not.toBeInTheDocument();
    expect(screen.getByText("Previsão de conclusão")).toBeInTheDocument();
  });

  it("a tratativa envia só o que mudou", async () => {
    const user = userEvent.setup();
    renderizar(detalhe({ pode_atualizar: true, classificacao_tratativa: "depende_material" }));

    await user.click(screen.getByRole("button", { name: /Tratativa/ }));
    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
    await user.type(screen.getByLabelText("Nº do pedido"), "F2W-123");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(atualizar).toHaveBeenCalledWith(9, { pedido_f2w: "F2W-123" });
  });

  it("na Correção imediata, a tratativa não mostra o bloco Terceiro até mudar a classificação", async () => {
    const user = userEvent.setup();
    renderizar(detalhe({ pode_atualizar: true, classificacao_tratativa: "correcao_imediata" }));

    await user.click(screen.getByRole("button", { name: /Tratativa/ }));
    expect(screen.queryByLabelText("Nº do pedido")).not.toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: "Classificação" }));
    await user.click(await screen.findByRole("option", { name: "Depende de terceiro" }));

    expect(screen.getByLabelText("Nº do pedido")).toBeInTheDocument();
  });

  it("o que foi escolhido no bloco Terceiro não vai no envio se ele for escondido", async () => {
    const user = userEvent.setup();
    vi.mocked(useUnidadeManutencao).mockReturnValue({
      unidade: {
        opcoes_de_responsavel: {
          usuarios: [{ id: 7, nome: "Carlos Souza" }],
          prestadores: [{ id: 30, nome: "Frio Total" }],
        },
      },
    } as unknown as ReturnType<typeof useUnidadeManutencao>);
    renderizar(detalhe({ pode_atualizar: true, classificacao_tratativa: "correcao_imediata" }));
    await user.click(screen.getByRole("button", { name: /Tratativa/ }));

    await user.click(screen.getByRole("combobox", { name: "Classificação" }));
    await user.click(await screen.findByRole("option", { name: "Depende de terceiro" }));
    await user.click(screen.getByRole("combobox", { name: "Prestador" }));
    await user.click(await screen.findByRole("option", { name: "Frio Total" }));
    await user.click(screen.getByRole("combobox", { name: "Classificação" }));
    await user.click(await screen.findByRole("option", { name: "Correção imediata" }));

    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
  });

  it("erro ao carregar oferece tentar de novo", async () => {
    const recarregar = vi.fn();
    vi.mocked(useOcorrencia).mockReturnValue({
      ocorrencia: undefined,
      carregando: false,
      mensagemErro: "Sem conexão",
      recarregar,
    });
    render(<DetalheOcorrencia ocorrenciaId={9} onFechar={vi.fn()} onCancelar={vi.fn()} />);

    await userEvent.setup().click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(recarregar).toHaveBeenCalled();
  });

  it("volta para a aba em que estava depois de uma ação", async () => {
    const user = userEvent.setup();
    renderizar(detalhe({ pode_atualizar: true, classificacao_tratativa: "depende_material" }));

    await user.click(screen.getByRole("tab", { name: "Histórico" }));
    await user.click(screen.getByRole("button", { name: /Tratativa/ }));
    await user.type(screen.getByLabelText("Nº do pedido"), "123");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByRole("tab", { name: "Histórico" })).toHaveAttribute("aria-selected", "true");
  });
});
