import { afterEach, describe, expect, it, vi } from "vitest";
import { navegadorMostraPdfNoIframe } from "./leitorDePdf";

function simularNavegador({ leitor, toque }: { leitor: boolean | undefined; toque: boolean }) {
  // jsdom não tem pdfViewerEnabled.
  Object.defineProperty(navigator, "pdfViewerEnabled", { value: leitor, configurable: true });
  vi.spyOn(window, "matchMedia").mockImplementation(
    (consulta: string) => ({ matches: toque && consulta === "(pointer: coarse)" }) as MediaQueryList,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "pdfViewerEnabled");
});

describe("navegadorMostraPdfNoIframe (STC-1174)", () => {
  it("computador com leitor de PDF: usa o <iframe>", () => {
    simularNavegador({ leitor: true, toque: false });
    expect(navegadorMostraPdfNoIframe()).toBe(true);
  });

  it("Chrome do Android, sem leitor de PDF: a página desenha", () => {
    simularNavegador({ leitor: false, toque: true });
    expect(navegadorMostraPdfNoIframe()).toBe(false);
  });

  it("navegador sem leitor de PDF, mesmo no computador: a página desenha", () => {
    simularNavegador({ leitor: false, toque: false });
    expect(navegadorMostraPdfNoIframe()).toBe(false);
  });

  it("iPhone (diz que tem leitor, mas o <iframe> mostra uma página só): a página desenha", () => {
    simularNavegador({ leitor: true, toque: true });
    expect(navegadorMostraPdfNoIframe()).toBe(false);
  });
});
