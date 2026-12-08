import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { useParametrosManutencao, useUnidadeManutencao } from "@/hooks/useGestaoManutencao";
import {
  useAcoesDaOcorrencia,
  useHistoricoDaOcorrencia,
  useOcorrencia,
  usePrioridades,
} from "@/hooks/useOcorrenciasManutencao";
import type { OcorrenciaDetalhe } from "@/types/gestaoManutencao";
import { DetalheOcorrencia } from "./DetalheOcorrencia";

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("@/components/gestao-manutencao/CampoFotografia", () => ({
  CampoFotografia: ({ soCamera }: { soCamera?: boolean }) => (
    <span data-testid="campo-foto" data-so-camera={soCamera ? "sim" : "nao"} />
  ),
}));
vi.mock("@/hooks/useGestaoManutencao", () => ({
  useUnidadeManutencao: vi.fn(),
  useParametrosManutencao: vi.fn(),
}));
vi.mock("@/hooks/useOcorrenciasManutencao", () => ({
  useOcorrencia: vi.fn(),
  useHistoricoDaOcorrencia: vi.fn(),
  useAcoesDaOcorrencia: vi.fn(),
  usePrioridades: vi.fn(),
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
    ronda: null,
    prazo_do_card: null,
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
    card: null,
    ...dados,
  };
}

function parametros(
  dados: { foto_conclusao_obrigatoria?: boolean; fotos_so_camera?: boolean } | "carregando",
) {
  vi.mocked(useParametrosManutencao).mockReturnValue({
    parametros: dados === "carregando" ? undefined : dados,
    isLoading: dados === "carregando",
  } as unknown as ReturnType<typeof useParametrosManutencao>);
}

function renderizar(ocorrencia: OcorrenciaDetalhe) {
  vi.mocked(useOcorrencia).mockReturnValue({
    ocorrencia,
    carregando: false,
    mensagemErro: null,
    recarregar: vi.fn(),
  });
  const onFechar = vi.fn();
  render(<DetalheOcorrencia ocorrenciaId={ocorrencia.id} onFechar={onFechar} onCancelar={vi.fn()} />);
  return { onFechar };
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
  vi.mocked(usePrioridades).mockReturnValue({
    prioridades: [
      { id: 1, nome: "Alta", ordem: 1 },
      { id: 2, nome: "Média", ordem: 2 },
    ],
    mensagemErro: null,
  });
  parametros({ foto_conclusao_obrigatoria: false });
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

  it("sem prioridade definida, o campo aparece vazio; o prazo é a previsão de conclusão", () => {
    renderizar(detalhe());

    expect(screen.getByText("Prioridade")).toBeInTheDocument();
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

  it("no Histórico, as abas ficam com a altura de Dados, sem o modal mudar de tamanho (STC-1210)", async () => {
    const user = userEvent.setup();
    const altura = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(480);
    onTestFinished(() => altura.mockRestore());
    renderizar(detalhe());
    const corpo = screen.getByTestId("corpo-das-abas");
    expect(corpo).not.toHaveStyle({ height: "480px" });

    await user.click(screen.getByRole("tab", { name: "Histórico" }));
    expect(corpo).toHaveStyle({ height: "480px" });

    await user.click(screen.getByRole("tab", { name: "Dados" }));
    expect(corpo).not.toHaveStyle({ height: "480px" });
  });

  it("o histórico mostra o Já corrigi e o vínculo de constatação pelo nome", async () => {
    const user = userEvent.setup();
    const evento = { autor: "Ana", valor_anterior: "", justificativa: "", created_at: "2026-11-24T09:43:00-03:00" };
    vi.mocked(useHistoricoDaOcorrencia).mockReturnValue({
      historico: {
        eventos: [
          { ...evento, acao: "ja_corrigi", valor_anterior: "Aberta", valor_novo: "Concluída" },
          { ...evento, acao: "constatacao_vinculada", valor_novo: "Consultório 1" },
        ],
        constatacoes: [],
      },
      mensagemErro: null,
    });
    renderizar(detalhe());

    await user.click(screen.getByRole("tab", { name: "Histórico" }));

    expect(await screen.findByText("Corrigiu na hora")).toBeInTheDocument();
    expect(screen.getByText("Vinculou uma constatação")).toBeInTheDocument();
    expect(screen.queryByText(/ja_corrigi|constatacao_vinculada/)).not.toBeInTheDocument();
  });

  describe("prioridade e foto obrigatória (STC-1147)", () => {
    it("quem gere a unidade escolhe a prioridade na tratativa", async () => {
      const user = userEvent.setup();
      renderizar(detalhe({ pode_atualizar: true, pode_definir_prioridade: true }));

      await user.click(screen.getByRole("button", { name: /Tratativa/ }));
      expect(usePrioridades).toHaveBeenLastCalledWith(true);
      await user.click(screen.getByRole("combobox", { name: "Prioridade" }));
      await user.click(await screen.findByRole("option", { name: "Alta" }));
      await user.click(screen.getByRole("button", { name: "Salvar" }));

      expect(atualizar).toHaveBeenCalledWith(9, { prioridade: 1 });
    });

    it("tirar a prioridade manda vazio, e a desativada continua na lista", async () => {
      const user = userEvent.setup();
      renderizar(
        detalhe({
          pode_atualizar: true,
          pode_definir_prioridade: true,
          prioridade: { id: 9, nome: "Antiga" },
        }),
      );

      await user.click(screen.getByRole("button", { name: /Tratativa/ }));
      await user.click(screen.getByRole("combobox", { name: "Prioridade" }));
      expect(await screen.findByRole("option", { name: "Antiga" })).toBeInTheDocument();
      await user.click(screen.getByRole("option", { name: "Sem prioridade" }));
      await user.click(screen.getByRole("button", { name: "Salvar" }));

      expect(atualizar).toHaveBeenCalledWith(9, { prioridade: null });
    });

    it("quem não define a prioridade não vê o seletor nem busca a lista", async () => {
      const user = userEvent.setup();
      renderizar(detalhe({ pode_atualizar: true, pode_definir_prioridade: false }));

      await user.click(screen.getByRole("button", { name: /Tratativa/ }));

      expect(screen.queryByRole("combobox", { name: "Prioridade" })).not.toBeInTheDocument();
      expect(usePrioridades).toHaveBeenLastCalledWith(false);
    });

    it("com a foto obrigatória, concluir espera a foto e diz por quê", async () => {
      const user = userEvent.setup();
      parametros({ foto_conclusao_obrigatoria: true });
      renderizar(detalhe({ pode_concluir: true }));

      await user.click(screen.getByRole("button", { name: /Concluir/ }));
      await user.type(screen.getByLabelText("O que foi feito?"), "Troquei a dobradiça");

      expect(screen.getByText("Foto do serviço feito (obrigatória)")).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("Tire a foto do serviço feito para concluir.");
      expect(screen.getAllByRole("button", { name: "Concluir" }).at(-1)).toBeDisabled();
    });

    it("com Fotos só pela câmera, a foto do serviço não oferece a galeria", async () => {
      const user = userEvent.setup();
      parametros({ fotos_so_camera: true });
      renderizar(detalhe({ pode_concluir: true }));

      await user.click(screen.getByRole("button", { name: /Concluir/ }));

      expect(screen.getByTestId("campo-foto")).toHaveAttribute("data-so-camera", "sim");
    });

    it("enquanto os Parâmetros carregam, a foto do serviço esconde a galeria", async () => {
      const user = userEvent.setup();
      parametros("carregando");
      renderizar(detalhe({ pode_concluir: true }));

      await user.click(screen.getByRole("button", { name: /Concluir/ }));

      expect(screen.getByTestId("campo-foto")).toHaveAttribute("data-so-camera", "sim");
    });

    it("durante a conclusão o modal não fecha; se falhar, o erro aparece com o texto preenchido (STC-1180)", async () => {
      const user = userEvent.setup();
      let falhar: (erro: Error) => void = () => {};
      const concluir = vi.fn(() => new Promise((_, rejeitar) => (falhar = rejeitar)));
      vi.mocked(useAcoesDaOcorrencia).mockReturnValue({
        registrar: vi.fn(),
        atualizar,
        concluir,
        validar: vi.fn(),
        cancelar: vi.fn(),
      } as unknown as ReturnType<typeof useAcoesDaOcorrencia>);
      const { onFechar } = renderizar(detalhe({ pode_concluir: true }));

      await user.click(screen.getByRole("button", { name: /Concluir/ }));
      await user.type(screen.getByLabelText("O que foi feito?"), "Troquei a dobradiça");
      await user.click(screen.getAllByRole("button", { name: "Concluir" }).at(-1)!);
      expect(concluir).toHaveBeenCalled();

      await user.keyboard("{Escape}");
      await user.click(screen.getByRole("button", { name: "Close" }));
      expect(onFechar).not.toHaveBeenCalled();

      await act(async () => falhar(Object.assign(new Error("Sem conexão."), { name: "ErroEnvioArquivo" })));
      expect(await screen.findByText(/Sem conexão/)).toBeInTheDocument();
      expect(screen.getByLabelText("O que foi feito?")).toHaveValue("Troquei a dobradiça");
      await user.keyboard("{Escape}");
      expect(onFechar).toHaveBeenCalled();
    });

    it("enquanto os parâmetros carregam, concluir espera (code review)", async () => {
      const user = userEvent.setup();
      parametros("carregando");
      renderizar(detalhe({ pode_concluir: true }));

      await user.click(screen.getByRole("button", { name: /Concluir/ }));
      await user.type(screen.getByLabelText("O que foi feito?"), "Troquei a dobradiça");

      expect(screen.getAllByRole("button", { name: "Concluir" }).at(-1)).toBeDisabled();
      expect(screen.getByRole("status")).toHaveTextContent("Carregando as regras da foto…");
    });

    it("falha ao carregar as prioridades aparece na tratativa (code review)", async () => {
      const user = userEvent.setup();
      vi.mocked(usePrioridades).mockReturnValue({ prioridades: undefined, mensagemErro: "Falha de rede" });
      renderizar(detalhe({ pode_atualizar: true, pode_definir_prioridade: true }));

      await user.click(screen.getByRole("button", { name: /Tratativa/ }));

      expect(screen.getByRole("alert")).toHaveTextContent(
        "Não foi possível carregar as prioridades: Falha de rede",
      );
    });

    it("com a foto do serviço já enviada, concluir não espera outra", async () => {
      const user = userEvent.setup();
      parametros({ foto_conclusao_obrigatoria: true });
      renderizar(
        detalhe({
          pode_concluir: true,
          evidencias: [
            {
              id: 1,
              tipo: "conclusao",
              url: "https://storage/foto.jpg",
              enviada_por: "Carlos Souza",
              created_at: "2026-11-18T11:00:00-03:00",
            },
          ] as OcorrenciaDetalhe["evidencias"],
        }),
      );

      await user.click(screen.getByRole("button", { name: /Concluir/ }));
      await user.type(screen.getByLabelText("O que foi feito?"), "Troquei a dobradiça");

      expect(screen.queryByText("Tire a foto do serviço feito para concluir.")).not.toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: "Concluir" }).at(-1)).toBeEnabled();
    });
  });

  describe("prazo do card (STC-1159)", () => {
    const card = { demanda: 1800, prazo: "2026-12-01", pode_alterar_prazo: true, ocorrencias: 1 };

    it("mostra o prazo do card da ronda, com Alterar prazo para quem pode", () => {
      renderizar(detalhe({ origem: "ronda", card }));

      expect(screen.getByText("Prazo do card da ronda")).toBeInTheDocument();
      expect(screen.getByText("01/12/2026")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Alterar prazo" })).toBeInTheDocument();
    });

    it("na corretiva, o prazo do próprio card; sem permissão, só a data", () => {
      renderizar(detalhe({ origem: "avulsa", card: { ...card, pode_alterar_prazo: false } }));

      expect(screen.getByText("Prazo do card")).toBeInTheDocument();
      expect(screen.getByText("01/12/2026")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Alterar prazo" })).not.toBeInTheDocument();
    });

    it("sem card, sem o campo", () => {
      renderizar(detalhe({ card: null }));

      expect(screen.queryByText(/Prazo do card/)).not.toBeInTheDocument();
    });
  });
});

