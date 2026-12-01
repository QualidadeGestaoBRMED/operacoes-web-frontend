import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { PlantaUnidade, SalasLidas } from "@/types/gestaoManutencao";
import { ConferenciaDasSalas } from "./ConferenciaDasSalas";

const PLANTA: PlantaUnidade = {
  id: 7,
  unidade: 1,
  nome: "Térreo",
  ordem: 0,
  imagem: "/media/planta.png",
  svg: "/media/planta.svg",
  le_salas: true,
  largura: 4000,
  altura: 2570,
  created_at: "2026-12-01T10:00:00Z",
};

const rotulo = (x: number, y: number) => ({ x, y, largura: 0.02, altura: 0.006 });

const COM_SALAS: SalasLidas = {
  le_salas: true,
  ligadas: [
    {
      linhas: [3],
      texto: "COPA",
      rotulo: rotulo(0.3, 0.4),
      sala: { id: 11, nome: "Copa", marcada: false },
    },
    {
      linhas: [5, 6],
      texto: "EXAMES COMPLEMENTARES 01",
      rotulo: rotulo(0.6, 0.2),
      sala: { id: 12, nome: "Exames Complementares 1", marcada: false },
    },
  ],
  novas: [
    { linhas: [9], texto: "DML", rotulo: rotulo(0.1, 0.1), mesmo_nome_de: null },
    {
      linhas: [10],
      texto: "COPA",
      rotulo: rotulo(0.8, 0.8),
      mesmo_nome_de: { id: 11, nome: "Copa", marcada: false },
    },
  ],
  sem_nome: [
    { id: 13, nome: "Raio X", marcada: false },
    { id: 14, nome: "Depósito", marcada: true },
  ],
};

const SEM_SALAS: SalasLidas = {
  le_salas: true,
  ligadas: [],
  novas: [
    { linhas: [0], texto: "RECEPÇÃO", rotulo: rotulo(0.2, 0.2), mesmo_nome_de: null },
    { linhas: [1], texto: "COPA", rotulo: rotulo(0.5, 0.5), mesmo_nome_de: null },
  ],
  sem_nome: [],
};

const SALAS = [
  { id: 11, nome: "Copa" },
  { id: 12, nome: "Exames Complementares 1" },
  { id: 13, nome: "Raio X" },
  { id: 14, nome: "Depósito" },
];
const TIPOS = [
  { id: 1, nome: "Consultório" },
  { id: 2, nome: "Copa" },
];

const TIPOS_CARREGADOS = { carregando: false, erro: null, recarregar: vi.fn() };

function renderizar(
  lidas: SalasLidas,
  salas = SALAS,
  tipos: { carregando: boolean; erro: string | null; recarregar: () => void } = TIPOS_CARREGADOS,
) {
  const onSalvar = vi.fn();
  const onCancelar = vi.fn();
  render(
    <Dialog open>
      {/* No envio, a conferência entra com o modal já aberto: o foco não cai
          no primeiro nome da lista. */}
      <DialogContent onOpenAutoFocus={(evento) => evento.preventDefault()}>
        <ConferenciaDasSalas
          planta={PLANTA}
          lidas={lidas}
          salas={salas}
          tiposSala={TIPOS}
          tipos={tipos}
          salvando={false}
          erro={null}
          onSalvar={onSalvar}
          onCancelar={onCancelar}
        />
      </DialogContent>
    </Dialog>,
  );
  return { onSalvar, onCancelar, user: userEvent.setup() };
}

describe("ConferenciaDasSalas (STC-1138)", () => {
  it("os nomes ligados vêm com a sala sugerida; o novo repetido e o novo comum ficam de fora", async () => {
    const { onSalvar, user } = renderizar(COM_SALAS);

    expect(screen.getByRole("combobox", { name: "Sala do nome COPA" })).toHaveTextContent("Copa");
    expect(
      screen.getByRole("combobox", { name: "Sala do nome EXAMES COMPLEMENTARES 01" }),
    ).toHaveTextContent("Exames Complementares 1");
    expect(screen.getByRole("checkbox", { name: "Criar a sala DML" })).not.toBeChecked();
    expect(screen.getByText(/Mesmo nome da sala Copa, já ligada a outro ponto/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Salvar 2 salas" }));
    expect(onSalvar).toHaveBeenCalledWith([
      { linhas: [3], acao: "ligar", sala: 11 },
      { linhas: [5, 6], acao: "ligar", sala: 12 },
    ]);
  });

  it("salas sem nome na planta: para marcar à mão, com a já marcada indicada", () => {
    renderizar(COM_SALAS);
    const secao = screen.getByRole("region", { name: "Salas sem nome na planta (2)" });
    expect(within(secao).getByText("Raio X")).toBeInTheDocument();
    expect(within(secao).getByText("Já marcada nesta planta")).toBeInTheDocument();
  });

  it("ignorar um nome ligado tira ele do que é salvo", async () => {
    const { onSalvar, user } = renderizar(COM_SALAS);
    await user.click(screen.getByRole("combobox", { name: "Sala do nome COPA" }));
    await user.click(await screen.findByRole("option", { name: "Ignorar este nome" }));
    await user.click(screen.getByRole("button", { name: "Salvar 1 sala" }));
    expect(onSalvar).toHaveBeenCalledWith([{ linhas: [5, 6], acao: "ligar", sala: 12 }]);
  });

  it("a mesma sala em dois nomes não salva", async () => {
    const { user } = renderizar(COM_SALAS);
    await user.click(screen.getByRole("combobox", { name: "Sala do nome EXAMES COMPLEMENTARES 01" }));
    await user.click(await screen.findByRole("option", { name: "Copa" }));
    expect(screen.getByRole("alert")).toHaveTextContent("A sala Copa está ligada a 2 nomes");
    expect(screen.getByRole("button", { name: "Salvar 2 salas" })).toBeDisabled();
  });

  it("unidade sem salas: os nomes novos já vêm para criar e pedem o tipo, que vale para todos", async () => {
    const { onSalvar, user } = renderizar(SEM_SALAS, []);

    expect(screen.getByRole("checkbox", { name: "Criar a sala RECEPÇÃO" })).toBeChecked();
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha o tipo das 2 salas novas.");
    expect(screen.getByRole("button", { name: "Salvar 2 salas" })).toBeDisabled();

    await user.click(screen.getByRole("combobox", { name: "Tipo para todas as salas novas" }));
    await user.click(await screen.findByRole("option", { name: "Consultório" }));
    const nome = screen.getByRole("textbox", { name: "Nome da sala nova RECEPÇÃO" });
    await user.clear(nome);
    await user.type(nome, "Recepção");
    await user.click(screen.getByRole("button", { name: "Salvar 2 salas" }));

    expect(onSalvar).toHaveBeenCalledWith([
      { linhas: [0], acao: "criar", tipo_sala: 1, nome: "Recepção" },
      { linhas: [1], acao: "criar", tipo_sala: 1, nome: "COPA" },
    ]);
  });

  it("sala nova sem nome não salva", async () => {
    const { user } = renderizar(SEM_SALAS, []);
    await user.click(screen.getByRole("combobox", { name: "Tipo para todas as salas novas" }));
    await user.click(await screen.findByRole("option", { name: "Copa" }));
    await user.clear(screen.getByRole("textbox", { name: "Nome da sala nova COPA" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Toda sala nova precisa de um nome.");
  });

  it("passar pelo nome na lista põe ele em destaque na prévia, com zoom nele", async () => {
    const { user } = renderizar(COM_SALAS);
    const previa = screen.getByTestId("previa-da-planta");
    expect(previa.style.transform).toBe("");

    await user.hover(screen.getByText("EXAMES COMPLEMENTARES 01"));
    // O destaque espera o mouse parar na linha.
    expect(screen.getByTestId("nome-na-previa-5-6")).not.toHaveAttribute("data-destaque");
    await vi.waitFor(() =>
      expect(screen.getByTestId("nome-na-previa-5-6")).toHaveAttribute("data-destaque", "true"),
    );
    expect(previa.style.transformOrigin).toBe("60% 20%");
    expect(previa.style.transform).toContain("scale(4)");

    fireEvent.mouseLeave(screen.getByText("EXAMES COMPLEMENTARES 01").closest("li") as Element);
    await vi.waitFor(() =>
      expect(screen.getByTestId("nome-na-previa-5-6")).not.toHaveAttribute("data-destaque"),
    );
  });

  it("rolando a lista com o mouse parado: a prévia volta à planta e, parada a rolagem, mostra a linha sob o mouse", async () => {
    const { user } = renderizar(COM_SALAS);
    const primeira = screen.getByText("EXAMES COMPLEMENTARES 01").closest("li") as HTMLElement;
    const outra = screen.getByText("DML").closest("li") as HTMLElement;
    await user.hover(primeira);
    await vi.waitFor(() =>
      expect(screen.getByTestId("nome-na-previa-5-6")).toHaveAttribute("data-destaque", "true"),
    );
    const lista = primeira.closest(".overflow-y-auto") as HTMLElement;
    fireEvent.mouseMove(lista, { clientX: 700, clientY: 300 });
    // Depois da rolagem, a linha "DML" é a que fica sob o mouse.
    const elementFromPoint = vi.fn(() => outra);
    Object.defineProperty(document, "elementFromPoint", {
      value: elementFromPoint,
      configurable: true,
    });
    try {
      fireEvent.scroll(lista);
      // Rolando: a prévia volta à planta inteira, e a linha que passa não conta.
      expect(screen.getByTestId("previa-da-planta").style.transform).toBe("");
      fireEvent.mouseEnter(primeira);
      await vi.waitFor(() =>
        expect(screen.getByTestId("nome-na-previa-9")).toHaveAttribute("data-destaque", "true"),
      );
      expect(elementFromPoint).toHaveBeenCalledWith(700, 300);
      expect(screen.getByTestId("nome-na-previa-5-6")).not.toHaveAttribute("data-destaque");
    } finally {
      Reflect.deleteProperty(document, "elementFromPoint");
    }
  });

  it("a sala sugerida aparece no seletor mesmo antes da lista de salas chegar", () => {
    renderizar(COM_SALAS, []);
    expect(screen.getByRole("combobox", { name: "Sala do nome COPA" })).toHaveTextContent("Copa");
  });

  it("o foco saindo da lista tira o zoom da prévia", async () => {
    const { user } = renderizar(COM_SALAS);
    await user.click(screen.getByRole("checkbox", { name: "Criar a sala DML" }));
    expect(screen.getByTestId("nome-na-previa-9")).toHaveAttribute("data-destaque", "true");
    await user.click(screen.getByRole("button", { name: "Cancelar envio" }));
    expect(screen.getByTestId("previa-da-planta").style.transform).toBe("");
  });

  it("a prévia usa a imagem da planta, mais leve que o vetor", () => {
    renderizar(COM_SALAS);
    expect(screen.getByTestId("previa-da-planta").querySelector("img")).toHaveAttribute(
      "src",
      "/media/planta.png",
    );
  });

  it("tipos de sala chegando: avisa enquanto carrega", () => {
    renderizar(SEM_SALAS, [], { carregando: true, erro: null, recarregar: vi.fn() });
    expect(screen.getByText("Carregando os tipos de sala…")).toBeInTheDocument();
  });

  it("tipos de sala com falha: avisa e deixa tentar de novo", async () => {
    const recarregar = vi.fn();
    const { user } = renderizar(SEM_SALAS, [], { carregando: false, erro: "sem rede", recarregar });
    const alerta = screen.getAllByRole("alert")[0];
    expect(alerta).toHaveTextContent("Não foi possível carregar os tipos de sala: sem rede");
    await user.click(within(alerta).getByRole("button", { name: "Tentar de novo" }));
    expect(recarregar).toHaveBeenCalled();
  });

  it("com menos movimento no sistema, o zoom e a piscada não animam", async () => {
    const { user } = renderizar(COM_SALAS);
    await user.hover(screen.getByText("EXAMES COMPLEMENTARES 01"));
    expect(screen.getByTestId("previa-da-planta")).toHaveClass("motion-safe:transition-transform");
    await vi.waitFor(() =>
      expect(screen.getByTestId("nome-na-previa-5-6")).toHaveClass("motion-safe:animate-pulse"),
    );
    expect(screen.getByTestId("nome-na-previa-5-6")).not.toHaveClass("animate-pulse");
  });

  it("cancelar o envio avisa quem chamou", async () => {
    const { onCancelar, user } = renderizar(COM_SALAS);
    await user.click(screen.getByRole("button", { name: "Cancelar envio" }));
    expect(onCancelar).toHaveBeenCalled();
  });
});
