/** De onde vêm os bytes do PDF que a página desenha (PaginasDoPdf): a URL
 * assinada do R2, lida com fetch (liberado na política de CORS do bucket), ou
 * o Blob já baixado pelo proxy (sem R2). */
export type FontePdf = { url: string } | { blob: Blob };

/**
 * Se o navegador desenha um PDF dentro de um <iframe> com o leitor próprio.
 * O Chrome do Android não tem leitor embutido (`pdfViewerEnabled` false) e
 * mostra só o ícone de documento quebrado; o Safari do iPhone desenha só a
 * primeira página, sem rolagem. Nos dois, a página desenha o PDF ela mesma
 * (PaginasDoPdf). Tela de toque como sinal do celular e do tablet: um
 * computador com tela de toque tem o mouse como ponteiro principal.
 */
export function navegadorMostraPdfNoIframe(): boolean {
  if (typeof window === "undefined") return true;
  if (navigator.pdfViewerEnabled === false) return false;
  return !window.matchMedia("(pointer: coarse)").matches;
}
