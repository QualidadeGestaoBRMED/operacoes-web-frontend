import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlantaUnidade, SalasLidas } from "@/types/gestaoManutencao";
import { ModalEnviarPlanta } from "./ModalEnviarPlanta";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("@/hooks/useGestaoManutencao", () => ({
  useTiposSalaManutencao: () => ({
    tiposSala: [{ id: 1, nome: "Consultório", ativo: true }],
    isLoading: false,
    mensagemErro: null,
    recarregar: vi.fn(),
  }),
}));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  lerSalasDaPlanta: vi.fn(),
}));

import { lerSalasDaPlanta } from "@/lib/gestaoManutencao";

const PLANTA: PlantaUnidade = {
  id: 7,
  unidade: 1,
  nome: "Térreo",
  ordem: 0,
  imagem: "/media/planta.png",
  svg: "/media/planta.svg",
  le_salas: true,
  largura: 4000,
  altura: 2570,
  created_at: "2026-12-01T10:00:00Z",
};

const LIDAS: SalasLidas = {
  le_salas: true,
  ligadas: [
    {
      linhas: [3],
      texto: "COPA",
      rotulo: { x: 0.3, y: 0.4, largura: 0.02, altura: 0.006 },
      sala: { id: 11, nome: "Copa", marcada: false },
    },
  ],
  novas: [],
  sem_nome: [{ id: 13, nome: "Raio X", marcada: false }],
};

const SALA = {
  id: 11,
  unidade: 1,
  tipo_sala: 1,
  tipo_sala_nome: "Copa",
  nome: "Copa",
  ativa: true,
  planta: null,
  area: null,
  situacao: null,
  ultima_inspecao: null,
  equipamentos_ativos: 0,
  itens_verificacao: 0,
  ordem: 0,
};

function renderizar(planta: PlantaUnidade | Error, plantas: PlantaUnidade[] = []) {
  const props = {
    onFechar: vi.fn(),
    onEnviar: vi.fn(() => (planta instanceof Error ? Promise.reject(planta) : Promise.resolve(planta))),
    onConfirmarSalas: vi.fn().mockResolvedValue({
      ...LIDAS,
      ligadas: [{ ...LIDAS.ligadas[0], sala: { ...LIDAS.ligadas[0].sala, marcada: true } }],
    }),
    onCancelarEnvio: vi.fn().mockResolvedValue(undefined),
    onConcluir: vi.fn(),
  };
  const { rerender } = render(
    <ModalEnviarPlanta aberto plantas={plantas} salas={[SALA]} {...props} />,
  );
  // A tela que abriu o modal põe a planta enviada na lista de plantas.
  const comPlantas = (novas: PlantaUnidade[]) =>
    rerender(<ModalEnviarPlanta aberto plantas={novas} salas={[SALA]} {...props} />);
  return { ...props, comPlantas, user: userEvent.setup() };
}

async function enviar(user: ReturnType<typeof userEvent.setup>, arquivo: string) {
  await user.upload(screen.getByLabelText("Arquivo"), new File(["x"], arquivo));
  await user.click(screen.getByRole("button", { name: "Enviar" }));
}

beforeEach(() => {
  vi.mocked(lerSalasDaPlanta).mockReset().mockResolvedValue(LIDAS);
  vi.mocked(toast.success).mockClear();
});

describe("ModalEnviarPlanta: conferência das salas no envio (STC-1138)", () => {
  it("andar repetido antes de enviar: avisa e não deixa enviar", async () => {
    const { onEnviar, user } = renderizar(PLANTA, [PLANTA]);
    const andar = screen.getByLabelText("Andar");
    await user.clear(andar);
    await user.type(andar, "Térreo");
    expect(screen.getByText("Esta unidade já tem a planta Térreo.")).toBeInTheDocument();
    await user.upload(screen.getByLabelText("Arquivo"), new File(["x"], "planta.pdf"));
    expect(screen.getByRole("button", { name: "Enviar" })).toBeDisabled();
    expect(onEnviar).not.toHaveBeenCalled();
  });

  it("PDF: depois do envio, confere as salas e salva", async () => {
    const { onConfirmarSalas, onConcluir, onFechar, user } = renderizar(PLANTA);
    await enviar(user, "planta.pdf");

    expect(
      await screen.findByRole("heading", { name: "Conferir as salas da planta Térreo" }),
    ).toBeInTheDocument();
    expect(lerSalasDaPlanta).toHaveBeenCalledWith(7);
    await user.click(screen.getByRole("button", { name: "Salvar 1 sala" }));

    expect(onConfirmarSalas).toHaveBeenCalledWith(7, [{ linhas: [3], acao: "ligar", sala: 11 }]);
    expect(toast.success).toHaveBeenCalledWith(
      "1 sala marcada pelo nome na planta. 1 para marcar à mão.",
    );
    expect(onConcluir).toHaveBeenCalledWith(PLANTA, false);
    expect(onFechar).toHaveBeenCalled();
  });

  it("salvar sem escolher nada não grava e avisa que a planta entrou sem salas", async () => {
    const { onConfirmarSalas, onConcluir, user } = renderizar(PLANTA);
    await enviar(user, "planta.pdf");
    await user.click(await screen.findByRole("combobox", { name: "Sala do nome COPA" }));
    await user.click(await screen.findByRole("option", { name: "Ignorar este nome" }));
    await user.click(screen.getByRole("button", { name: "Salvar sem marcar salas" }));

    expect(onConfirmarSalas).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith("Planta enviada sem marcar salas.");
    expect(onConcluir).toHaveBeenCalledWith(PLANTA, false);
  });

  it("cancelar no meio da conferência remove a planta e não salva sala nenhuma", async () => {
    const { onCancelarEnvio, onConfirmarSalas, onFechar, user } = renderizar(PLANTA);
    await enviar(user, "planta.pdf");
    await user.click(await screen.findByRole("button", { name: "Cancelar envio" }));

    expect(onCancelarEnvio).toHaveBeenCalledWith(7);
    expect(onConfirmarSalas).not.toHaveBeenCalled();
    expect(onFechar).toHaveBeenCalled();
  });

  it("na conferência, o Esc não fecha: a planta já está gravada", async () => {
    const { onFechar, user } = renderizar(PLANTA);
    await enviar(user, "planta.pdf");
    await screen.findByRole("heading", { name: "Conferir as salas da planta Térreo" });
    await user.keyboard("{Escape}");
    expect(onFechar).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  });

  it("imagem: as salas são marcadas à mão, agora ou depois", async () => {
    const { onConcluir, user } = renderizar({ ...PLANTA, le_salas: false, svg: null });
    await enviar(user, "planta.png");

    expect(
      await screen.findByText(/não tem nomes de sala para ler \(imagem ou PDF sem texto\)/),
    ).toBeInTheDocument();
    expect(lerSalasDaPlanta).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Marcar as salas" }));
    expect(onConcluir).toHaveBeenCalledWith({ ...PLANTA, le_salas: false, svg: null }, true);
  });

  it("falha ao ler as salas: a planta fica, e as salas são marcadas à mão", async () => {
    vi.mocked(lerSalasDaPlanta).mockRejectedValue(new Error("sem rede"));
    const { user } = renderizar(PLANTA);
    await enviar(user, "planta.pdf");
    expect(await screen.findByText(/não deu para ler as salas/)).toBeInTheDocument();
  });

  it("falha ao cancelar: o erro aparece e a conferência continua", async () => {
    const { onCancelarEnvio, onFechar, user } = renderizar(PLANTA);
    onCancelarEnvio.mockRejectedValue(
      Object.assign(new Error("Sem conexão."), { name: "ErroEnvioArquivo" }),
    );
    await enviar(user, "planta.pdf");
    await user.click(await screen.findByRole("button", { name: "Cancelar envio" }));

    expect(await screen.findByText("Sem conexão.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Conferir as salas da planta Térreo" })).toBeInTheDocument();
    expect(onFechar).not.toHaveBeenCalled();
  });

  it("outro erro no envio do PDF não mostra como preparar a planta", async () => {
    const falha = Object.assign(new Error("Sem conexão com o servidor."), {
      name: "ErroEnvioArquivo",
    });
    const { user } = renderizar(falha);
    await enviar(user, "planta.pdf");
    expect(await screen.findByRole("alert")).toHaveTextContent("Sem conexão com o servidor.");
    expect(screen.queryByText("Como preparar a planta para o Atlas")).not.toBeInTheDocument();
  });

  it("PDF recusado pelo padrão: o motivo e como preparar a planta", async () => {
    // O envio devolve a mensagem do backend pronta (src/lib/uploadDireto.ts).
    const recusa = Object.assign(new Error("O PDF da planta não tem texto."), {
      name: "ErroEnvioArquivo",
    });
    const { user } = renderizar(recusa);
    await enviar(user, "planta.pdf");

    expect(await screen.findByRole("alert")).toHaveTextContent("O PDF da planta não tem texto.");
    await user.click(screen.getByText("Como preparar a planta para o Atlas"));
    expect(screen.getByText("Um PDF por andar, com uma página só.")).toBeVisible();
  });

  // As recusas do padrão como o backend escreve hoje (manutencao/plantas.py:
  // MENSAGEM_VARIAS_PAGINAS, MENSAGEM_SEM_TEXTO e MENSAGEM_DETALHE_DEMAIS).
  it.each([
    "A planta em PDF precisa ter uma página só. Envie cada andar num arquivo.",
    'O PDF da planta não tem texto: os nomes das salas viraram desenho. Exporte a planta direto do programa (AutoCAD ou Revit), sem "Imprimir como PDF", ou envie em PNG ou JPG para marcar as salas à mão.',
    "A planta tem detalhe demais para o Atlas. Exporte só as paredes, as portas e os nomes das salas.",
    "A planta tem imagem demais para o Atlas. Exporte só as paredes, as portas e os nomes das salas.",
  ])("a recusa \"%s\" mostra como preparar a planta", async (mensagem) => {
    const recusa = Object.assign(new Error(mensagem), { name: "ErroEnvioArquivo" });
    const { user } = renderizar(recusa);
    await enviar(user, "planta.pdf");
    expect(await screen.findByText("Como preparar a planta para o Atlas")).toBeInTheDocument();
  });

  it("enquanto lê as salas, o modal avisa e não fecha", async () => {
    let terminarLeitura: (lidas: SalasLidas) => void = () => {};
    vi.mocked(lerSalasDaPlanta).mockReturnValue(
      new Promise((resolver) => (terminarLeitura = resolver)),
    );
    const { comPlantas, onFechar, user } = renderizar(PLANTA);
    await enviar(user, "planta.pdf");

    expect(await screen.findByText("Lendo as salas da planta…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    // A planta enviada entra na lista: não é o andar repetido dela mesma.
    comPlantas([PLANTA]);
    expect(screen.queryByText(/Esta unidade já tem a planta/)).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(onFechar).not.toHaveBeenCalled();

    await act(async () => terminarLeitura(LIDAS));
    expect(
      await screen.findByRole("heading", { name: "Conferir as salas da planta Térreo" }),
    ).toBeInTheDocument();
  });
});
