import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { EquipamentoDaInspecao } from "@/types/gestaoManutencao";
import { ConsultaDaInspecao } from "./ConsultaDaInspecao";
import { ModoPrestador } from "./ModoPrestador";

const ar: EquipamentoDaInspecao = {
  id: 20,
  tipo_equipamento_nome: "Ar-condicionado",
  categoria: "infraestrutura",
  identificacao: "PAT-1",
  itens: [
    { id: 100, descricao: "Liga e resfria", criterio_conformidade: "", orientacao_foto: "", resultado: "nao_conforme", observacao: "", fotos: [] },
    { id: 101, descricao: "Filtro limpo", criterio_conformidade: "", orientacao_foto: "", resultado: "conforme", observacao: "", fotos: [] },
    { id: 102, descricao: "Dreno livre", criterio_conformidade: "", orientacao_foto: "", resultado: null, observacao: "", fotos: [] },
  ],
};
const luz: EquipamentoDaInspecao = {
  id: 21,
  tipo_equipamento_nome: "Iluminação",
  categoria: "infraestrutura",
  identificacao: "",
  itens: [{ id: 110, descricao: "Lâmpadas acesas", criterio_conformidade: "", orientacao_foto: "", resultado: "nao_se_aplica", observacao: "", fotos: [] }],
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

  it("Conforme com foto e observação; item vindo sem os campos abre sem eles (STC-1226)", () => {
    const comFoto: EquipamentoDaInspecao = {
      ...ar,
      itens: [
        {
          id: 100,
          descricao: "Liga e resfria",
          criterio_conformidade: "",
          orientacao_foto: "",
          resultado: "conforme",
          observacao: "Maca levada para conserto",
          fotos: ["https://r2/a.jpg", "https://r2/b.jpg"],
        },
        // Servidor anterior à STC-1219: sem `fotos` nem `observacao`.
        { id: 101, descricao: "Filtro limpo", criterio_conformidade: "", orientacao_foto: "", resultado: "conforme" } as never,
      ],
    };
    render(
      <ConsultaDaInspecao
        grupos={[{ categoria: "infraestrutura", equipamentos: [comFoto] }]}
        nomes={nomes}
        abertas={[]}
        finalizada
      />,
    );

    const item = document.getElementById("item-20-100")!;
    expect(within(item).getByRole("img", { name: "Foto do item Conforme: Liga e resfria" })).toHaveAttribute(
      "src",
      "https://r2/a.jpg",
    );
    expect(item).toHaveTextContent("+1");
    expect(item).toHaveTextContent("Maca levada para conserto");
    expect(document.getElementById("item-20-101")).toHaveTextContent("Conforme");
    expect(within(document.getElementById("item-20-101")!).queryByRole("img")).not.toBeInTheDocument();
  });

  it("foto que foi para o Drive vira o link, sem imagem; com foto ainda no Atlas, os dois (STC-1238)", () => {
    const arquivadas: EquipamentoDaInspecao = {
      ...ar,
      itens: [
        {
          id: 100,
          descricao: "Liga e resfria",
          criterio_conformidade: "",
          orientacao_foto: "",
          resultado: "conforme",
          observacao: "Sem ruído",
          fotos: [],
          fotos_no_drive: ["https://drive.google.com/file/d/d1/view"],
        },
        {
          id: 101,
          descricao: "Filtro limpo",
          criterio_conformidade: "",
          orientacao_foto: "",
          resultado: "conforme",
          observacao: "",
          fotos: ["https://r2/a.jpg"],
          fotos_no_drive: [
            "https://drive.google.com/file/d/d2/view",
            "https://drive.google.com/file/d/d3/view",
          ],
        },
      ],
    };
    render(
      <ConsultaDaInspecao
        grupos={[{ categoria: "infraestrutura", equipamentos: [arquivadas] }]}
        nomes={nomes}
        abertas={[]}
        finalizada
      />,
    );

    const soNoDrive = document.getElementById("item-20-100")!;
    expect(within(soNoDrive).queryByRole("img")).not.toBeInTheDocument();
    const link = within(soNoDrive).getByRole("link", { name: "Foto arquivada no Drive" });
    expect(link).toHaveAttribute("href", "https://drive.google.com/file/d/d1/view");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(soNoDrive).toHaveTextContent("Sem ruído");

    const misto = document.getElementById("item-20-101")!;
    expect(within(misto).getByRole("img", { name: "Foto do item Conforme: Filtro limpo" })).toBeInTheDocument();
    expect(within(misto).getByRole("link", { name: "Foto 1 arquivada no Drive" })).toHaveAttribute(
      "href",
      "https://drive.google.com/file/d/d2/view",
    );
    expect(within(misto).getByRole("link", { name: "Foto 2 arquivada no Drive" })).toBeInTheDocument();
  });

  it("o prestador não vê o link do Drive, que ele não acessa (STC-1238)", () => {
    const arquivada: EquipamentoDaInspecao = {
      ...ar,
      itens: [
        {
          id: 100,
          descricao: "Liga e resfria",
          criterio_conformidade: "",
          orientacao_foto: "",
          resultado: "conforme",
          observacao: "Sem ruído",
          fotos: [],
          fotos_no_drive: ["https://drive.google.com/file/d/d1/view"],
        },
      ],
    };
    render(
      <ModoPrestador>
        <ConsultaDaInspecao
          grupos={[{ categoria: "infraestrutura", equipamentos: [arquivada] }]}
          nomes={nomes}
          abertas={[]}
          finalizada
        />
      </ModoPrestador>,
    );
    const item = document.getElementById("item-20-100")!;
    expect(within(item).queryByRole("link", { name: /arquivada no Drive/ })).not.toBeInTheDocument();
    expect(item).toHaveTextContent("Sem ruído");
  });
});
