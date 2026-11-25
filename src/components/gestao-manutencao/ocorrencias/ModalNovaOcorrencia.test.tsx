import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAcoesDaOcorrencia } from "@/hooks/useOcorrenciasManutencao";
import { responderItem } from "@/lib/gestaoManutencao";
import { ModalNovaOcorrencia, type OrigemDaNovaOcorrencia } from "./ModalNovaOcorrencia";

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("@/components/gestao-manutencao/CampoFotografia", () => ({ CampoFotografia: () => null }));
const salasDaUnidade = vi.hoisted(() => ({ atual: [] as unknown[] | undefined }));
vi.mock("@/hooks/useGestaoManutencao", () => ({
  useSalasManutencao: () => ({ salas: salasDaUnidade.atual }),
  useEquipamentosDaSala: () => ({ equipamentos: [] }),
}));
vi.mock("@/hooks/useOcorrenciasManutencao", () => ({ useAcoesDaOcorrencia: vi.fn() }));
vi.mock("@/lib/gestaoManutencao", () => ({ responderItem: vi.fn() }));

const registrar = vi.fn();

const daRonda: OrigemDaNovaOcorrencia = {
  tipo: "ronda",
  inspecaoSala: 7,
  equipamento: { id: 20, nome: "Ar-condicionado" },
  item: { id: 101, nome: "Sem ruído" },
  abertas: [],
};

beforeEach(() => {
  vi.resetAllMocks();
  salasDaUnidade.atual = [];
  registrar.mockResolvedValue({});
  vi.mocked(useAcoesDaOcorrencia).mockReturnValue({
    registrar,
    atualizar: vi.fn(),
    concluir: vi.fn(),
    validar: vi.fn(),
    cancelar: vi.fn(),
  });
});

describe("ModalNovaOcorrencia (STC-1043)", () => {
  it("da ronda: registra com o item, a descrição e a classificação", async () => {
    const user = userEvent.setup();
    render(<ModalNovaOcorrencia origem={daRonda} onFechar={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Registrar" })).toBeDisabled();
    await user.type(screen.getByLabelText("O que está errado?"), "Pingando na maca");
    await user.click(screen.getByRole("combobox", { name: "Como resolver?" }));
    await user.click(await screen.findByRole("option", { name: "Depende de material" }));
    await user.click(screen.getByRole("button", { name: "Registrar" }));

    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        inspecao_sala: 7,
        equipamento: 20,
        item_verificacao: 101,
        descricao: "Pingando na maca",
        classificacao_tratativa: "depende_material",
      }),
    );
  });

  it("equipamento com problema aberto: vincula a constatação em vez de abrir outra", async () => {
    const user = userEvent.setup();
    vi.mocked(responderItem).mockResolvedValue({} as Awaited<ReturnType<typeof responderItem>>);
    render(
      <ModalNovaOcorrencia
        origem={{
          ...daRonda,
          abertas: [
            {
              id: 55,
              descricao: "Barulho forte",
              status: "aberta",
              equipamento: 20,
              item_verificacao: 100,
              aberta_em: "2026-11-10T10:00:00-03:00",
            },
          ],
        }}
        onFechar={vi.fn()}
      />,
    );

    // Começa sem resposta: não vincula por engano.
    expect(screen.getByRole("button", { name: "Registrar" })).toBeDisabled();
    expect(screen.queryByLabelText("O que está errado?")).not.toBeInTheDocument();
    await user.click(screen.getByRole("combobox", { name: "Este equipamento já tem problema aberto. É o mesmo?" }));
    await user.click(await screen.findByRole("option", { name: "Sim, é o mesmo: Barulho forte" }));
    await user.click(screen.getByRole("button", { name: "Vincular" }));

    expect(responderItem).toHaveBeenCalledWith(7, {
      equipamento: 20,
      item_verificacao: 101,
      resultado: "nao_conforme",
      ocorrencia: 55,
    });
    expect(registrar).not.toHaveBeenCalled();
  });

  it("a sala escolhida aparece pelo nome enquanto a lista de salas carrega (STC-1152)", () => {
    salasDaUnidade.atual = undefined;
    render(
      <ModalNovaOcorrencia
        origem={{
          tipo: "avulsa",
          unidades: [{ id: 1, nome: "Niterói" }],
          sala: 10,
          salaNome: "Consultório 1",
        }}
        onFechar={vi.fn()}
      />,
    );

    expect(screen.getByRole("combobox", { name: "Sala" })).toHaveTextContent("Consultório 1");
  });

  it("cada lista e cada foto têm o nome do rótulo que aparece na tela", () => {
    render(<ModalNovaOcorrencia origem={{ tipo: "avulsa", unidades: [{ id: 1, nome: "Niterói" }] }} onFechar={vi.fn()} />);

    expect(screen.getByRole("combobox", { name: "Unidade" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Sala" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Equipamento" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Como resolver?" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Foto (opcional)" })).toBeInTheDocument();
  });

  it("da Inspeção da Sala em consulta: abre com a unidade e a sala já escolhidas", async () => {
    const user = userEvent.setup();
    render(
      <ModalNovaOcorrencia
        origem={{ tipo: "avulsa", unidades: [{ id: 1, nome: "Niterói" }], sala: 10 }}
        onFechar={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText("O que está errado?"), "Infiltração no teto");
    await user.click(screen.getByRole("combobox", { name: "Como resolver?" }));
    await user.click(await screen.findByRole("option", { name: "Depende de terceiro" }));
    await user.click(screen.getByRole("button", { name: "Registrar" }));

    expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ unidade: 1, sala: 10 }));
  });
});
