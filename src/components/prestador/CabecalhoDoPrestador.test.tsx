import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
  it("nas telas do prestador, mostra o módulo e quem entrou, com o Sair no menu", async () => {
    const user = userEvent.setup();
    vi.mocked(usePathname).mockReturnValue("/prestador/sala/ABC");
    render(<CabecalhoDoPrestador />);

    expect(screen.getByText("Gestão de Manutenção")).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Olá, Refrigeração Sul" }));
    expect(screen.getByText("RS")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Sair" })).toBeInTheDocument();
  });

  it("nas telas de entrada, não aparece", () => {
    vi.mocked(usePathname).mockReturnValue("/prestador/entrar");
    const { container } = render(<CabecalhoDoPrestador />);

    expect(container).toBeEmptyDOMElement();
  });
});
