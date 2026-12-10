/**
 * Tira do alcance o resto da página (toque, Tab e leitor de tela) enquanto uma
 * camada em portal está aberta, como os modais fazem. `manter` é o filho do
 * body que continua acessível. Devolve como desfazer.
 */
export function isolarDaPagina(manter: Element) {
  const outros = [...document.body.children].filter(
    (elemento) => elemento !== manter && !elemento.hasAttribute("inert"),
  );
  outros.forEach((elemento) => {
    elemento.setAttribute("inert", "");
    elemento.setAttribute("aria-hidden", "true");
  });
  return () =>
    outros.forEach((elemento) => {
      elemento.removeAttribute("inert");
      elemento.removeAttribute("aria-hidden");
    });
}
