import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const pdfjs = vi.hoisted(() => ({
  getDocument: vi.fn(),
  render: vi.fn(),
  destroy: vi.fn(),
}));

vi.mock("pdfjs-dist/legacy/build/pdf.mjs", () => ({
  GlobalWorkerOptions: {},
  getDocument: pdfjs.getDocument,
}));

import PaginasDoPdf from "./PaginasDoPdf";

const opcoesObservadas: IntersectionObserverInit[] = [];

const URL_ASSINADA = "https://conta.r2.cloudflarestorage.com/atlas/a.pdf?X-Amz-Signature=1";

beforeAll(() => {
  // jsdom não tem Worker nem IntersectionObserver: a página "visível" é
  // desenhada assim que observada.
  globalThis.Worker ??= class {} as unknown as typeof Worker;
  globalThis.IntersectionObserver = class {
    constructor(
      private aviso: IntersectionObserverCallback,
      opcoes: IntersectionObserverInit = {},
    ) {
      opcoesObservadas.push(opcoes);
    }
    observe(alvo: Element) {
      this.aviso(
        [{ isIntersecting: true, target: alvo } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      );
    }
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
  globalThis.ResizeObserver = class {
    constructor(private aviso: ResizeObserverCallback) {}
    observe(alvo: Element) {
      this.aviso(
        [{ contentRect: { width: 360 }, target: alvo } as unknown as ResizeObserverEntry],
        this as unknown as ResizeObserver,
      );
    }
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

function pdfDePaginas(quantidade: number) {
  return {
    numPages: quantidade,
    getPage: vi.fn(async () => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
      render: pdfjs.render.mockReturnValue({ promise: Promise.resolve(), cancel: vi.fn() }),
    })),
  };
}

beforeEach(() => {
  pdfjs.getDocument.mockReturnValue({
    promise: Promise.resolve(pdfDePaginas(2)),
    destroy: pdfjs.destroy,
  });
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
  });
});

afterEach(() => {
  vi.clearAllMocks();
  opcoesObservadas.length = 0;
});

describe("PaginasDoPdf (STC-1174)", () => {
  it("busca a URL assinada e desenha cada página, com rolagem", async () => {
    render(<PaginasDoPdf fonte={{ url: URL_ASSINADA }} titulo="Pré-visualização de a.pdf" />);

    expect(await screen.findByRole("img", { name: "Página 1 de 2" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Página 2 de 2" })).toBeInTheDocument();
    expect(screen.getByRole("document", { name: "Pré-visualização de a.pdf" })).toHaveClass(
      "overflow-y-auto",
    );
    expect(global.fetch).toHaveBeenCalledWith(URL_ASSINADA, expect.anything());
    expect(pdfjs.getDocument).toHaveBeenCalledWith(
      expect.objectContaining({ isEvalSupported: false, useWasm: false }),
    );
    await waitFor(() => expect(pdfjs.render).toHaveBeenCalledTimes(2));
  });

  it("cada página olha a distância até o painel que rola, para ficar pronta antes de aparecer", async () => {
    render(<PaginasDoPdf fonte={{ url: URL_ASSINADA }} titulo="Pré-visualização de a.pdf" />);
    const painel = await screen.findByRole("document", { name: "Pré-visualização de a.pdf" });
    await screen.findByRole("img", { name: "Página 2 de 2" });

    expect(opcoesObservadas.length).toBeGreaterThanOrEqual(2);
    for (const opcoes of opcoesObservadas) {
      expect(opcoes.root).toBe(painel);
      expect(opcoes.rootMargin).toBe("100% 0px");
    }
  });

  it("com o Blob do proxy, usa os bytes sem buscar nada", async () => {
    const blob = new Blob(["%PDF-fake"], { type: "application/pdf" });
    render(<PaginasDoPdf fonte={{ blob }} titulo="Pré-visualização de a.pdf" />);

    expect(await screen.findByRole("img", { name: "Página 1 de 2" })).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("falha ao buscar o PDF: avisa e oferece abrir o documento numa aba", async () => {
    vi.mocked(global.fetch).mockResolvedValue({ ok: false, status: 403 } as Response);
    render(<PaginasDoPdf fonte={{ url: URL_ASSINADA }} titulo="Pré-visualização de a.pdf" />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível mostrar o documento aqui.",
    );
    const link = screen.getByRole("link", { name: "Abrir documento" });
    expect(link).toHaveAttribute("href", URL_ASSINADA);
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("ao sair, libera o PDF aberto", async () => {
    const { unmount } = render(
      <PaginasDoPdf fonte={{ url: URL_ASSINADA }} titulo="Pré-visualização de a.pdf" />,
    );
    await screen.findByRole("img", { name: "Página 1 de 2" });

    unmount();

    expect(pdfjs.destroy).toHaveBeenCalled();
  });

  it("trocar de documento antes de o primeiro abrir fecha o primeiro, que não aparece", async () => {
    let abrirPrimeiro: (pdf: unknown) => void = () => {};
    const destroiPrimeiro = vi.fn();
    pdfjs.getDocument
      .mockReturnValueOnce({
        promise: new Promise((resolver) => (abrirPrimeiro = resolver)),
        destroy: destroiPrimeiro,
      })
      .mockReturnValueOnce({ promise: Promise.resolve(pdfDePaginas(1)), destroy: vi.fn() });
    const { rerender } = render(
      <PaginasDoPdf fonte={{ url: URL_ASSINADA }} titulo="Pré-visualização de a.pdf" />,
    );
    await waitFor(() => expect(pdfjs.getDocument).toHaveBeenCalledTimes(1));

    rerender(<PaginasDoPdf fonte={{ url: `${URL_ASSINADA}&b` }} titulo="Pré-visualização de b.pdf" />);
    expect(destroiPrimeiro).toHaveBeenCalled();
    expect(await screen.findByRole("img", { name: "Página 1 de 1" })).toBeInTheDocument();

    // O primeiro termina depois: não volta para a tela.
    await act(async () => abrirPrimeiro(pdfDePaginas(2)));
    expect(screen.queryByRole("img", { name: "Página 1 de 2" })).not.toBeInTheDocument();
  });
});
