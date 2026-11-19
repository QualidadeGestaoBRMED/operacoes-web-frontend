import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { GradeMapa } from "@/lib/legalizacaoMapa";
import type { Unidade } from "@/types";
import { MatrizMapaCartoes } from "./MatrizMapaCartoes";

vi.mock("./MatrizMapaGrid", () => ({ LegendaMapa: () => null }));

const CABO_FRIO = { id: 7, nome: "Cabo Frio" } as Unidade;
const NITEROI = { id: 1, nome: "Niterói" } as Unidade;
const CAMPANHA = { id: 9, nome: "Campanha" } as Unidade;

const grade: GradeMapa = {
  unidades: [CABO_FRIO, NITEROI, CAMPANHA],
  celulas: new Map([
    ["7:infraestrutura", { bucket: "vencido", contagem: 2 }],
    ["7:regularizacao", { bucket: "regular", contagem: 3 }],
    ["1:regularizacao", { bucket: "regular", contagem: 1 }],
  ]),
};

describe("MatrizMapaCartoes (STC-1144)", () => {
  it("um cartão por unidade, com as 7 categorias e as que pedem ação por extenso", () => {
    render(<MatrizMapaCartoes grade={grade} carregando={false} />);

    const cartao = screen.getByRole("heading", { name: "Cabo Frio" }).closest("li")!;
    expect(within(cartao).getByText("1 categoria pede ação")).toBeInTheDocument();
    expect(
      within(cartao).getByRole("link", { name: "Cabo Frio, Infraestrutura e sanitário: vencido, 2" }),
    ).toHaveAttribute(
      "href",
      "/modulos/legalizacao?unidade=7&categoria=infraestrutura&situacao=vencido",
    );
    expect(within(cartao).getByText("Infraestrutura e sanitário")).toBeInTheDocument();
    // As 7 categorias: com documento viram link; sem documento, só a cor.
    expect(within(cartao).getAllByLabelText(/^Cabo Frio, /)).toHaveLength(7);
  });

  it("unidade sem pendência diz que está tudo em dia", () => {
    render(<MatrizMapaCartoes grade={grade} carregando={false} />);

    const cartao = screen.getByRole("heading", { name: "Niterói" }).closest("li")!;
    expect(within(cartao).getByText("Tudo em dia")).toBeInTheDocument();
  });

  it("conta no plural e mostra o nome curto da categoria embaixo de cada quadrado", () => {
    render(<MatrizMapaCartoes grade={grade} carregando={false} />);

    const cartao = screen.getByRole("heading", { name: "Cabo Frio" }).closest("li")!;
    expect(within(cartao).getByText("2 vencidos")).toBeInTheDocument();
    expect(within(cartao).getByText("Regul.")).toBeInTheDocument();
    expect(within(cartao).getByText("Resíd.")).toBeInTheDocument();
  });

  it("unidade sem nenhum documento não aparece como em dia", () => {
    render(<MatrizMapaCartoes grade={grade} carregando={false} />);

    const cartao = screen.getByRole("heading", { name: "Campanha" }).closest("li")!;
    expect(within(cartao).getByText("Sem documento cadastrado")).toBeInTheDocument();
    expect(within(cartao).queryByText("Tudo em dia")).not.toBeInTheDocument();
    expect(within(cartao).queryAllByLabelText(/^Campanha, /)).toHaveLength(0);
  });
});
