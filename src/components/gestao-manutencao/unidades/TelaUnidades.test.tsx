import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TelaUnidades } from "./TelaUnidades";

vi.mock("./PainelUnidades", () => ({ PainelUnidades: () => <p>lista</p> }));
vi.mock("../planta/PainelPlantaDasUnidades", () => ({
  PainelPlantaDasUnidades: () => <p>planta</p>,
}));

function tela(celular: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: celular, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("TelaUnidades (STC-1274)", () => {
  it("no celular, Unidades é a lista", () => {
    tela(true);
    render(<TelaUnidades />);
    expect(screen.getByText("lista")).toBeInTheDocument();
    expect(screen.queryByText("planta")).not.toBeInTheDocument();
  });

  it("no computador, a Planta", () => {
    tela(false);
    render(<TelaUnidades />);
    expect(screen.getByText("planta")).toBeInTheDocument();
  });
});
