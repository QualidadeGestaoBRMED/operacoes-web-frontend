import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname, useRouter } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AbasInspecoes } from "./AbasInspecoes";

vi.mock("next/navigation", () => ({ usePathname: vi.fn(), useRouter: vi.fn() }));
const alcance = vi.hoisted(() => ({ atual: "completo" }));
vi.mock("@/hooks/useModulosNavegacao", () => ({
  useAlcanceNoModulo: () => alcance.atual,
  veSoOsProprios: (valor: string) => valor !== "completo",
}));

const push = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  alcance.atual = "completo";
  vi.mocked(useRouter).mockReturnValue({ push } as unknown as ReturnType<typeof useRouter>);
  vi.mocked(usePathname).mockReturnValue("/modulos/gestao-manutencao");
});

describe("AbasInspecoes", () => {
  it("em Rondas, a aba Rondas marcada; Ocorrências leva à rota dela", async () => {
    render(<AbasInspecoes />);

    expect(screen.getByRole("tab", { name: "Rondas" })).toHaveAttribute("aria-selected", "true");
    await userEvent.setup().click(screen.getByRole("tab", { name: "Ocorrências" }));

    expect(push).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias");
  });

  it("em Ocorrências, a aba Ocorrências marcada", () => {
    vi.mocked(usePathname).mockReturnValue("/modulos/gestao-manutencao/ocorrencias");
    render(<AbasInspecoes />);

    expect(screen.getByRole("tab", { name: "Ocorrências" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("na Recorrência, só a aba Recorrência marcada, embora a rota fique dentro de Ocorrências (STC-1048)", async () => {
    vi.mocked(usePathname).mockReturnValue("/modulos/gestao-manutencao/ocorrencias/recorrencia");
    render(<AbasInspecoes />);

    expect(screen.getByRole("tab", { name: "Recorrência" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Ocorrências" })).toHaveAttribute("aria-selected", "false");
    await userEvent.setup().click(screen.getByRole("tab", { name: "Ocorrências" }));
    expect(push).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias");
  });

  it("na Concordância, a aba Concordância marcada e o clique leva à rota dela (STC-1230)", async () => {
    vi.mocked(usePathname).mockReturnValue("/modulos/gestao-manutencao/concordancia");
    render(<AbasInspecoes />);

    expect(screen.getByRole("tab", { name: "Concordância" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Rondas" })).toHaveAttribute("aria-selected", "false");
    await userEvent.setup().click(screen.getByRole("tab", { name: "Recorrência" }));
    expect(push).toHaveBeenCalledWith("/modulos/gestao-manutencao/ocorrencias/recorrencia");
  });

  it("o profissional, que não gere nenhuma unidade, fica sem abas", () => {
    alcance.atual = "proprios";
    render(<AbasInspecoes />);

    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });
});
