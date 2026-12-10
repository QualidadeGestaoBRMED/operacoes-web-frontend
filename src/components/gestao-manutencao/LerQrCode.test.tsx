import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { caminhoDaSalaLida, LerQrCode } from "./LerQrCode";

const push = vi.fn();
// Estável como o do Next: um objeto novo a cada render reabriria a câmera.
const roteador = { push };
vi.mock("next/navigation", () => ({ useRouter: () => roteador }));

type AoLer = (resultado: { data: string }) => void;
const leitor = {
  aoLer: null as AoLer | null,
  start: vi.fn<() => Promise<void>>(),
  stop: vi.fn(),
  destroy: vi.fn(),
  criados: 0,
};

vi.mock("qr-scanner", () => ({
  default: class {
    constructor(_video: HTMLVideoElement, aoLer: AoLer) {
      leitor.aoLer = aoLer;
      leitor.criados += 1;
    }
    start() {
      return leitor.start();
    }
    stop() {
      leitor.stop();
    }
    destroy() {
      leitor.destroy();
    }
  },
}));

const SALA = "https://atlas.exemplo.com/modulos/gestao-manutencao/sala/AbC_12-x";

describe("caminhoDaSalaLida", () => {
  it("devolve o caminho interno da sala, qualquer que seja o domínio", () => {
    expect(caminhoDaSalaLida(SALA)).toBe("/modulos/gestao-manutencao/sala/AbC_12-x");
    expect(caminhoDaSalaLida("http://localhost:3000/modulos/gestao-manutencao/sala/abc/")).toBe(
      "/modulos/gestao-manutencao/sala/abc",
    );
  });

  it("recusa o que não for o link de uma sala", () => {
    expect(caminhoDaSalaLida("https://exemplo.com/pagar")).toBeNull();
    expect(caminhoDaSalaLida("texto qualquer")).toBeNull();
    expect(caminhoDaSalaLida("javascript:alert(1)//modulos/gestao-manutencao/sala/a")).toBeNull();
    expect(caminhoDaSalaLida("https://x.com/modulos/gestao-manutencao/sala/a/b")).toBeNull();
    expect(caminhoDaSalaLida(`https://x.com/modulos/gestao-manutencao/sala/${"a".repeat(41)}`)).toBeNull();
  });
});

describe("LerQrCode", () => {
  beforeEach(() => {
    push.mockClear();
    leitor.aoLer = null;
    leitor.criados = 0;
    leitor.start.mockReset().mockResolvedValue(undefined);
    leitor.stop.mockClear();
    leitor.destroy.mockClear();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn() },
    });
  });

  afterEach(() => {
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: undefined });
  });

  it("só carrega a câmera depois do toque", async () => {
    render(<LerQrCode />);
    expect(leitor.criados).toBe(0);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Ler QR Code" }));

    expect(screen.getByRole("dialog", { name: "Ler QR Code" })).toBeInTheDocument();
    expect(await screen.findByText("Aponte para o QR Code da sala")).toBeInTheDocument();
    expect(leitor.criados).toBe(1);
  });

  it("ao ler a etiqueta de uma sala, vai para ela e fecha a câmera", async () => {
    render(<LerQrCode />);
    await userEvent.click(screen.getByRole("button", { name: "Ler QR Code" }));
    await screen.findByText("Aponte para o QR Code da sala");

    act(() => leitor.aoLer?.({ data: SALA }));

    expect(push).toHaveBeenCalledWith("/modulos/gestao-manutencao/sala/AbC_12-x");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(leitor.stop).toHaveBeenCalled();
    expect(leitor.destroy).toHaveBeenCalled();
  });

  it("um QR Code de fora avisa e não abre nada", async () => {
    render(<LerQrCode />);
    await userEvent.click(screen.getByRole("button", { name: "Ler QR Code" }));
    await screen.findByText("Aponte para o QR Code da sala");

    act(() => leitor.aoLer?.({ data: "https://golpe.exemplo.com/pix" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Este QR Code não é de uma sala do Atlas");
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("câmera bloqueada mostra como liberar e lembra da câmera do celular", async () => {
    leitor.start.mockRejectedValue(new DOMException("negado", "NotAllowedError"));
    render(<LerQrCode />);
    await userEvent.click(screen.getByRole("button", { name: "Ler QR Code" }));

    expect(await screen.findByText("A câmera está bloqueada para o Atlas")).toBeInTheDocument();
    expect(screen.getByText(/ler o QR Code com a câmera do próprio celular/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Entendi" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("a biblioteca diz que não achou câmera, mas a permissão foi negada: mostra o bloqueio", async () => {
    leitor.start.mockRejectedValue("Camera not found.");
    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: { query: vi.fn().mockResolvedValue({ state: "denied" }) },
    });
    onTestFinished(() => {
      Object.defineProperty(navigator, "permissions", { configurable: true, value: undefined });
    });
    render(<LerQrCode />);
    await userEvent.click(screen.getByRole("button", { name: "Ler QR Code" }));

    expect(await screen.findByText("A câmera está bloqueada para o Atlas")).toBeInTheDocument();
  });

  it("sem câmera de fato: avisa que não deu para usar a câmera", async () => {
    leitor.start.mockRejectedValue("Camera not found.");
    render(<LerQrCode />);
    await userEvent.click(screen.getByRole("button", { name: "Ler QR Code" }));

    expect(await screen.findByText("Não foi possível usar a câmera por aqui")).toBeInTheDocument();
  });

  it("sem câmera no navegador (fora do https) avisa sem carregar a biblioteca", async () => {
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: undefined });
    render(<LerQrCode />);
    await userEvent.click(screen.getByRole("button", { name: "Ler QR Code" }));

    expect(await screen.findByText("Não foi possível usar a câmera por aqui")).toBeInTheDocument();
    expect(leitor.criados).toBe(0);
  });

  it("Esc e o X fecham a câmera e param a leitura", async () => {
    render(<LerQrCode />);
    await userEvent.click(screen.getByRole("button", { name: "Ler QR Code" }));
    await screen.findByText("Aponte para o QR Code da sala");
    expect(screen.getByRole("button", { name: "Fechar" })).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(leitor.destroy).toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Ler QR Code" }));
    await screen.findByText("Aponte para o QR Code da sala");
    await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("com a câmera aberta, a página de trás sai do alcance; ao fechar, o foco volta ao botão", async () => {
    const { container } = render(<LerQrCode />);
    const botao = screen.getByRole("button", { name: "Ler QR Code" });
    await userEvent.click(botao);
    await screen.findByText("Aponte para o QR Code da sala");

    expect(container).toHaveAttribute("inert");
    expect(container).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("dialog")).not.toHaveAttribute("inert");

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(container).not.toHaveAttribute("inert");
    expect(container).not.toHaveAttribute("aria-hidden");
    expect(botao).toHaveFocus();
  });
});
