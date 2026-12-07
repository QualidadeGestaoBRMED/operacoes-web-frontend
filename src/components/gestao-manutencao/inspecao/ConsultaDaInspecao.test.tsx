import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { EquipamentoDaInspecao } from "@/types/gestaoManutencao";
import { ConsultaDaInspecao } from "./ConsultaDaInspecao";

const ar: EquipamentoDaInspecao = {
  id: 20,
  tipo_equipamento_nome: "Ar-condicionado",
  categoria: "infraestrutura",
  identificacao: "PAT-1",
  itens: [
    { id: 100, descricao: "Liga e resfria", criterio_conformidade: "", resultado: "nao_conforme", observacao: "", fotos: [] },
    { id: 101, descricao: "Filtro limpo", criterio_conformidade: "", resultado: "conforme", observacao: "", fotos: [] },
    { id: 102, descricao: "Dreno livre", criterio_conformidade: "", resultado: null, observacao: "", fotos: [] },
  ],
};
const luz: EquipamentoDaInspecao = {
  id: 21,
  tipo_equipamento_nome: "Iluminação",
  categoria: "infraestrutura",
  identificacao: "",
  itens: [{ id: 110, descricao: "Lâmpadas acesas", criterio_conformidade: "", resultado: "nao_se_aplica", observacao: "", fotos: [] }],
};
const grupos = [{ categoria: "infraestrutura" as const, equipamentos: [ar, luz] }];
const nomes = new Map([
  [20, "Ar-condicionado"],
  [21, "Iluminação"],
]);
const aberta = {
  id: 55,
  descricao: "Não gela",
  status: "aberta",
  equipamento: 20,
  item_verificacao: 100,
  aberta_em: "2026-11-19T10:00:00Z",
};

describe("ConsultaDaInspecao (STC-1119)", () => {
  it("resumo da inspeção encerrada, com o não conforme levando ao item e à ocorrência", () => {
    render(<ConsultaDaInspecao grupos={grupos} nomes={nomes} abertas={[aberta]} finalizada />);

    const resumo = screen.getByRole("region", { name: "Resumo da inspeção" });
    expect(resumo).toHaveTextContent(
      "4 itens · 1 conforme · 1 não conforme · 1 não se aplica · 1 sem resposta",
    );
    expect(within(resumo).getByRole("link", { name: "Ar-condicionado · Liga e resfria" })).toHaveAttribute(
      "href",
      "#item-20-100",
    );
    expect(within(resumo).getByRole("link", { name: "Ver ocorrência" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/ocorrencias?ocorrencia=55",
    );
  });

  it("uma linha por item com o resultado; sem resposta vira um traço", () => {
    render(<ConsultaDaInspecao grupos={grupos} nomes={nomes} abertas={[aberta]} finalizada={false} />);

    expect(screen.queryByRole("region", { name: "Resumo da inspeção" })).not.toBeInTheDocument();
    const item = document.getElementById("item-20-101")!;
    expect(item).toHaveTextContent("Filtro limpo");
    expect(item).toHaveTextContent("Conforme");
    expect(within(document.getElementById("item-20-102")!).getByRole("img", { name: "Sem resposta" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ocorrência aberta: Não gela" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/ocorrencias?ocorrencia=55",
    );
  });
});
