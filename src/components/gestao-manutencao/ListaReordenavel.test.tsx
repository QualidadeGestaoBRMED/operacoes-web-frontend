import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ListaReordenavel } from "./ListaReordenavel";

const SALAS = [
  { id: 1, nome: "Recepção" },
  { id: 2, nome: "Copa" },
  { id: 3, nome: "Expurgo" },
];
const ALTURA = 40;

beforeAll(() => {
  // O jsdom não tem PointerEvent; o dnd-kit lê clientX/clientY dele.
  if (!("PointerEvent" in window)) {
    class PointerEventFalso extends MouseEvent {}
    Object.defineProperty(window, "PointerEvent", { value: PointerEventFalso });
  }
});

afterEach(() => vi.restoreAllMocks());

function renderizar(habilitado = true) {
  const onReordenar = vi.fn();
  render(
    <ListaReordenavel itens={SALAS} rotulo={(sala) => sala.nome} habilitado={habilitado} onReordenar={onReordenar}>
      {(sala, alca) => (
        <div>
          {alca}
          <span>{sala.nome}</span>
        </div>
      )}
    </ListaReordenavel>,
  );
  return onReordenar;
}

describe("ListaReordenavel", () => {
  it("pelo teclado: as setas na alça movem o item e o leitor de tela ouve a posição nova", async () => {
    const onReordenar = renderizar();
    const user = userEvent.setup();
    // No limite da lista, nada muda.
    screen.getByRole("button", { name: "Mover Recepção, posição 1 de 3" }).focus();
    await user.keyboard("{ArrowUp}");
    expect(onReordenar).not.toHaveBeenCalled();

    screen.getByRole("button", { name: "Mover Copa, posição 2 de 3" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(onReordenar).toHaveBeenLastCalledWith([1, 3, 2]);
    expect(screen.getByText("Copa na posição 3 de 3.")).toHaveAttribute("aria-live", "polite");
    await user.keyboard("{ArrowUp}");
    expect(onReordenar).toHaveBeenLastCalledWith([2, 1, 3]);
  });

  it("arrastando pela alça: solta sobre outro item e a ordem muda", async () => {
    // Cada item ocupa uma faixa de 40 px, na ordem da lista.
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement,
    ) {
      const item = this.closest("li");
      const indice = item ? Array.from(item.parentElement!.children).indexOf(item) : 0;
      const topo = indice * ALTURA;
      return { x: 0, y: topo, top: topo, left: 0, right: 300, bottom: topo + ALTURA, width: 300, height: ALTURA, toJSON: () => ({}) };
    });
    const onReordenar = renderizar();
    const alca = screen.getByRole("button", { name: "Mover Recepção, posição 1 de 3" });

    fireEvent.pointerDown(alca, { isPrimary: true, button: 0, clientX: 10, clientY: 20 });
    // Passa da distância mínima e leva até o meio do terceiro item.
    await act(async () => {
      fireEvent.pointerMove(document, { isPrimary: true, clientX: 10, clientY: 40 });
      fireEvent.pointerMove(document, { isPrimary: true, clientX: 10, clientY: 100 });
    });
    await act(async () => {
      fireEvent.pointerUp(document, { isPrimary: true, clientX: 10, clientY: 100 });
    });

    expect(onReordenar).toHaveBeenCalledWith([2, 3, 1]);
  });

  it("sem permissão, sem alça", () => {
    renderizar(false);
    expect(screen.queryByRole("button", { name: /^Mover/ })).not.toBeInTheDocument();
    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(3);
  });

  it("o aviso ao leitor de tela fica preso à lista e não estica a página", () => {
    renderizar();
    // `sr-only` tem posição absoluta: sem um bloco posicionado em volta, ele
    // ficaria no fim da lista medido pela janela, abaixo da tela numa lista
    // longa (STC-1124).
    const aviso = document.querySelector('p[aria-live="polite"].sr-only');
    expect(aviso?.parentElement).toHaveClass("relative");
    expect(aviso?.parentElement).toContainElement(screen.getByRole("list"));
  });
});
