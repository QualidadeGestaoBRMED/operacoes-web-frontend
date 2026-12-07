import { act, render, screen } from "@testing-library/react";
import { AxiosError } from "axios";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { responderConforme } from "@/lib/gestaoManutencao";
import type { RespostaGravada } from "@/types/gestaoManutencao";
import { MENSAGEM_SEM_CONEXAO, ModalConforme, type AlvoDoConforme } from "./ModalConforme";

// O campo tem teste próprio: aqui, um botão que anexa uma foto.
vi.mock("@/components/gestao-manutencao/CampoFotografia", () => ({
  CampoFotografia: ({
    fotos,
    onChange,
    rotulo,
    soCamera,
  }: {
    fotos: File[];
    onChange: (fotos: File[]) => void;
    rotulo: string;
    soCamera?: boolean;
  }) => (
    <button
      type="button"
      data-so-camera={soCamera ? "" : undefined}
      onClick={() => onChange([...fotos, new File(["x"], "foto.jpg", { type: "image/jpeg" })])}
    >
      Anexar: {rotulo}
    </button>
  ),
}));
vi.mock("@/lib/gestaoManutencao", () => ({ responderConforme: vi.fn() }));

const novo: AlvoDoConforme = {
  inspecaoSala: 7,
  equipamento: { id: 20, nome: "Ar-condicionado" },
  item: { id: 100, nome: "Filtro limpo" },
  fotosAtuais: [],
  observacaoAtual: "",
};

const gravada: RespostaGravada = {
  equipamento: 20,
  item_verificacao: 100,
  resultado: "conforme",
  ocorrencia: null,
  respondida_em: "2026-12-07T11:00:00Z",
  itens_sem_resposta: 1,
  observacao: "Maca levada para conserto",
  fotos: ["https://r2/foto.jpg"],
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("ModalConforme (STC-1226)", () => {
  it("sem foto não salva; com a foto, grava a foto e a observação sem espaços nas pontas", async () => {
    vi.mocked(responderConforme).mockResolvedValue(gravada);
    const onGravada = vi.fn();
    const onFechar = vi.fn();
    const user = userEvent.setup();
    render(<ModalConforme alvo={novo} soCamera onFechar={onFechar} onGravada={onGravada} />);

    expect(screen.getByText("Ar-condicionado · Filtro limpo")).toBeInTheDocument();
    expect(screen.getByText(/O Conforme só vale com a foto/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
    // Fotos só pela câmera: o parâmetro chega ao campo.
    expect(screen.getByRole("button", { name: "Anexar: Foto do item Conforme" })).toHaveAttribute(
      "data-so-camera",
    );

    await user.click(screen.getByRole("button", { name: "Anexar: Foto do item Conforme" }));
    await user.type(screen.getByLabelText("Observação (opcional)"), "  Maca levada para conserto ");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(responderConforme).toHaveBeenCalledWith(7, {
      equipamento: 20,
      item_verificacao: 100,
      fotos: [expect.any(File)],
      observacao: "Maca levada para conserto",
    });
    expect(onGravada).toHaveBeenCalledWith(gravada);
    expect(onFechar).toHaveBeenCalled();
  });

  it("item já Conforme com foto: mostra a foto enviada e deixa trocar só a observação", async () => {
    vi.mocked(responderConforme).mockResolvedValue(gravada);
    const user = userEvent.setup();
    render(
      <ModalConforme
        alvo={{ ...novo, fotosAtuais: ["https://r2/antiga.jpg"], observacaoAtual: "Antiga" }}
        soCamera={false}
        onFechar={vi.fn()}
        onGravada={vi.fn()}
      />,
    );

    expect(screen.getByRole("img", { name: "Foto já enviada" })).toHaveAttribute(
      "src",
      "https://r2/antiga.jpg",
    );
    expect(screen.getByText("Já enviada. Uma foto nova substitui esta.")).toBeInTheDocument();
    expect(screen.getByLabelText("Observação (opcional)")).toHaveValue("Antiga");
    expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled();

    await user.clear(screen.getByLabelText("Observação (opcional)"));
    await user.click(screen.getByRole("button", { name: "Salvar" }));
    expect(responderConforme).toHaveBeenCalledWith(7, expect.objectContaining({ fotos: [], observacao: "" }));
  });

  it("sem conexão ou com recusa, o modal fica aberto com o erro e nada é gravado", async () => {
    let falhar: (erro: Error) => void = () => {};
    vi.mocked(responderConforme).mockReturnValue(new Promise((_, rejeitar) => (falhar = rejeitar)));
    const onGravada = vi.fn();
    const onFechar = vi.fn();
    const user = userEvent.setup();
    render(<ModalConforme alvo={novo} soCamera={false} onFechar={onFechar} onGravada={onGravada} />);

    await user.click(screen.getByRole("button", { name: "Anexar: Foto do item Conforme" }));
    await user.click(screen.getByRole("button", { name: "Salvar" }));
    // Durante o envio, Esc não fecha.
    await user.keyboard("{Escape}");
    expect(onFechar).not.toHaveBeenCalled();

    await act(async () =>
      falhar(Object.assign(new Error("Envie a foto do item Conforme."), { name: "ErroEnvioArquivo" })),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Envie a foto do item Conforme.");
    expect(onGravada).not.toHaveBeenCalled();
    expect(onFechar).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled();
  });

  it("sem rede, a mensagem diz o que fazer, em vez do erro do navegador (code review)", async () => {
    vi.mocked(responderConforme).mockRejectedValue(new AxiosError("Network Error", "ERR_NETWORK"));
    const user = userEvent.setup();
    render(<ModalConforme alvo={novo} soCamera={false} onFechar={vi.fn()} onGravada={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Anexar: Foto do item Conforme" }));
    await user.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(MENSAGEM_SEM_CONEXAO);
  });

  it("com mais de uma foto enviada, cada miniatura tem o próprio nome (code review)", () => {
    render(
      <ModalConforme
        alvo={{ ...novo, fotosAtuais: ["https://r2/a.jpg", "https://r2/b.jpg"] }}
        soCamera={false}
        onFechar={vi.fn()}
        onGravada={vi.fn()}
      />,
    );
    expect(screen.getByRole("img", { name: "Foto já enviada 1 de 2" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Foto já enviada 2 de 2" })).toBeInTheDocument();
    expect(screen.getByText("Já enviadas. Uma foto nova substitui estas.")).toBeInTheDocument();
  });
});
