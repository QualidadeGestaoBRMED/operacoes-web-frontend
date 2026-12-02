import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import type { PlantaUnidade } from "@/types/gestaoManutencao";
import { ImagemDaPlanta } from "./ImagemDaPlanta";

const PLANTA = {
  id: 10,
  unidade: 1,
  nome: "Térreo",
  ordem: 0,
  imagem: "/media/planta-10.png",
  largura: 1000,
  altura: 500,
  created_at: "2026-11-16T10:00:00Z",
} as PlantaUnidade;

describe("ImagemDaPlanta: renovação da URL (STC-1177)", () => {
  it("busca de URLs que rejeita não vira erro solto, e a falha seguida mostra o aviso", async () => {
    // Quem chama pode devolver uma promessa que rejeita (sem rede): a
    // renovação automática não pode deixar a rejeição sem tratamento.
    const onRecarregar = vi.fn(() => Promise.reject(new Error("sem rede")));
    // Só o que importa aqui; o resto das propriedades sem efeito no teste
    // (algumas mudam entre as versões da planta).
    const props = {
      planta: PLANTA,
      salas: [],
      zoom: 1,
      onZoom: vi.fn(),
      desenhando: null,
      editando: false,
      onAbrir: vi.fn(),
      onMarcar: vi.fn(),
      onAjustar: vi.fn(),
      onRecarregar,
    } as unknown as ComponentProps<typeof ImagemDaPlanta>;
    render(<ImagemDaPlanta {...props} />);
    fireEvent.error(screen.getByAltText("Planta: Térreo"));
    expect(onRecarregar).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => {
      fireEvent.error(screen.getByAltText("Planta: Térreo"));
      expect(screen.getByText(/Não foi possível mostrar a imagem/)).toBeInTheDocument();
    });
  });
});
