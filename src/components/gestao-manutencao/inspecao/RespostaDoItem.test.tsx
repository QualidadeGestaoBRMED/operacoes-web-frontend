import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ItemDaInspecao } from "@/types/gestaoManutencao";
import { RespostaDoItem } from "./RespostaDoItem";

function item(dados: Partial<ItemDaInspecao> = {}): ItemDaInspecao {
  return {
    id: 1,
    descricao: "Filtro limpo",
    criterio_conformidade: "",
    orientacao_foto: "",
    resultado: null,
    observacao: "",
    fotos: [],
    ...dados,
  };
}

function renderizar(dados: Partial<ItemDaInspecao>, local?: "conforme" | "nao_conforme") {
  return render(
    <ul>
      <RespostaDoItem
        item={item(dados)}
        local={local ? { equipamento: 1, item_verificacao: 1, resultado: local, estado: "salvando" } : undefined}
        editavel
        onResponder={vi.fn()}
      />
    </ul>,
  );
}

describe("RespostaDoItem na ronda surpresa (STC-1228)", () => {
  const conformeAntes = { data: "2026-11-27", resultado: "conforme" as const, divergente: false };

  it("mostra o resultado da última ronda validada", () => {
    renderizar({ ultima_validada: conformeAntes });
    expect(screen.getByText(/Última ronda validada \(27\/11\/2026\)/)).toHaveTextContent("Conforme");
    expect(screen.queryByText("Não apontado antes")).not.toBeInTheDocument();
  });

  it("Não conforme agora que estava Conforme: destaca já no toque", () => {
    renderizar({ ultima_validada: conformeAntes }, "nao_conforme");
    expect(screen.getByText("Não apontado antes")).toBeInTheDocument();
  });

  it("já estava Não conforme (ou divergente na validação): sem destaque", () => {
    renderizar(
      { ultima_validada: { data: "2026-11-27", resultado: "nao_conforme", divergente: true } },
      "nao_conforme",
    );
    expect(screen.getByText(/por divergência na validação/)).toBeInTheDocument();
    expect(screen.queryByText("Não apontado antes")).not.toBeInTheDocument();
  });

  it("fora da surpresa, nada de comparação", () => {
    renderizar({}, "nao_conforme");
    expect(screen.queryByText(/Última ronda validada/)).not.toBeInTheDocument();
  });
});

describe("RespostaDoItem: orientação da foto (STC-1229)", () => {
  it("aparece junto do item, depois do critério", () => {
    renderizar({ criterio_conformidade: "Sem poeira", orientacao_foto: "De frente, tampa aberta" });
    const orientacao = screen.getByText("De frente, tampa aberta");
    expect(orientacao.closest("p")).toHaveTextContent("Orientação da foto: De frente, tampa aberta");
    expect(
      screen.getByText("Sem poeira").compareDocumentPosition(orientacao) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("sem orientação, nada a mais no item", () => {
    renderizar({});
    expect(screen.queryByText(/Orientação da foto/)).not.toBeInTheDocument();
  });
});
