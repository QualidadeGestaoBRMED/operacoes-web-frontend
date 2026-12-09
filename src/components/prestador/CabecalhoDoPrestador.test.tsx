import { render, screen } from "@testing-library/react";
import { usePathname } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CabecalhoDoPrestador } from "./CabecalhoDoPrestador";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));

beforeEach(() => {
  document.cookie = `atlas_prestador_nome=${encodeURIComponent(encodeURIComponent("Refrigeração Sul"))}; path=/`;
});

afterEach(() => {
  document.cookie = "atlas_prestador_nome=; max-age=0; path=/";
});

describe("CabecalhoDoPrestador (STC-1231)", () => {
  it("nas telas do prestador, mostra o módulo, o nome de quem entrou e o Sair", async () => {
    vi.mocked(usePathname).mockReturnValue("/prestador/sala/ABC");
    render(<CabecalhoDoPrestador />);

    expect(screen.getByText("Manutenção")).toBeInTheDocument();
    expect(await screen.findByText("Refrigeração Sul")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument();
  });

  it("nas telas de entrada, não aparece", () => {
    vi.mocked(usePathname).mockReturnValue("/prestador/entrar");
    const { container } = render(<CabecalhoDoPrestador />);

    expect(container).toBeEmptyDOMElement();
  });
});
