import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAcoesDaOcorrencia } from "@/hooks/useOcorrenciasManutencao";
import { responderItem } from "@/lib/gestaoManutencao";
import { ModoPrestador } from "../inspecao/ModoPrestador";
import { ModalNovaOcorrencia, type OrigemDaNovaOcorrencia } from "./ModalNovaOcorrencia";

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
// O campo tem teste próprio: aqui, um botão que anexa uma foto.
vi.mock("@/components/gestao-manutencao/CampoFotografia", () => ({
  CampoFotografia: ({
    fotos,
    onChange,
    rotulo,
    soCamera,
  }: {
    fotos: File[];
    onChange: (fotos: File[]) => void;
    rotulo: string;
    soCamera?: boolean;
  }) => (
    <button
      type="button"
      data-so-camera={soCamera ? "sim" : "nao"}
      onClick={() => onChange([...fotos, new File(["x"], "foto.jpg", { type: "image/jpeg" })])}
    >
      Anexar: {rotulo}
    </button>
  ),
}));
const salasDaUnidade = vi.hoisted(() => ({ atual: [] as unknown[] | undefined }));
const parametros = vi.hoisted(() => ({
  fotoDoServicoObrigatoria: false,
  fotosSoCamera: false,
  carregando: false,
  buscados: [] as boolean[],
}));
vi.mock("@/hooks/useGestaoManutencao", () => ({
  useSalasManutencao: () => ({ salas: salasDaUnidade.atual }),
  useEquipamentosDaSala: () => ({ equipamentos: [] }),
  useParametrosManutencao: (ativo = true) => ({
    _: parametros.buscados.push(ativo),
    parametros: parametros.carregando
      ? undefined
      : {
          foto_conclusao_obrigatoria: parametros.fotoDoServicoObrigatoria,
          fotos_so_camera: parametros.fotosSoCamera,
        },
    isLoading: parametros.carregando,
  }),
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
  parametros.fotoDoServicoObrigatoria = false;
  parametros.fotosSoCamera = false;
  parametros.carregando = false;
  parametros.buscados = [];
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
    // Na ronda, sem a foto do problema não registra (STC-1226).
    expect(screen.getByRole("group", { name: "Foto" })).toBeInTheDocument();
    expect(screen.getByText("Tire a foto do problema para registrar.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Registrar" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Anexar: Foto do problema" }));
    await user.click(screen.getByRole("button", { name: "Registrar" }));

    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        inspecao_sala: 7,
        equipamento: 20,
        item_verificacao: 101,
        descricao: "Pingando na maca",
        classificacao_tratativa: "depende_material",
        fotos: [expect.any(File)],
      }),
    );
  });

  it("com Fotos só pela câmera, a foto do problema não oferece a galeria", () => {
    const { unmount } = render(<ModalNovaOcorrencia origem={daRonda} onFechar={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Anexar: Foto do problema" })).toHaveAttribute(
      "data-so-camera",
      "nao",
    );
    unmount();

    render(<ModalNovaOcorrencia origem={daRonda} onFechar={vi.fn()} soCamera />);
    expect(screen.getByRole("button", { name: "Anexar: Foto do problema" })).toHaveAttribute(
      "data-so-camera",
      "sim",
    );
  });

  it("da ronda vale o controle do início da sala, não o valor atual dos Parâmetros", () => {
    parametros.fotosSoCamera = true;
    render(<ModalNovaOcorrencia origem={daRonda} onFechar={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Anexar: Foto do problema" })).toHaveAttribute(
      "data-so-camera",
      "nao",
    );
  });

  it("avulsa esconde a galeria enquanto os Parâmetros carregam", () => {
    parametros.carregando = true;
    render(
      <ModalNovaOcorrencia
        origem={{ tipo: "avulsa", unidades: [{ id: 1, nome: "Niterói" }] }}
        onFechar={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Anexar: Foto do problema" })).toHaveAttribute(
      "data-so-camera",
      "sim",
    );
  });

  it("avulsa segue o Fotos só pela câmera dos Parâmetros", () => {
    parametros.fotosSoCamera = true;
    render(
      <ModalNovaOcorrencia
        origem={{ tipo: "avulsa", unidades: [{ id: 1, nome: "Niterói" }] }}
        onFechar={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Anexar: Foto do problema" })).toHaveAttribute(
      "data-so-camera",
      "sim",
    );
  });

  it("durante o envio o modal não fecha; se falhar, o erro aparece com o formulário preenchido (STC-1180)", async () => {
    const user = userEvent.setup();
    let falhar: (erro: Error) => void = () => {};
    registrar.mockReturnValue(new Promise((_, rejeitar) => (falhar = rejeitar)));
    const onFechar = vi.fn();
    render(<ModalNovaOcorrencia origem={daRonda} onFechar={onFechar} />);
    await user.type(screen.getByLabelText("O que está errado?"), "Pingando na maca");
    await user.click(screen.getByRole("combobox", { name: "Como resolver?" }));
    await user.click(await screen.findByRole("option", { name: "Depende de material" }));
    await user.click(screen.getByRole("button", { name: "Anexar: Foto do problema" }));
    await user.click(screen.getByRole("button", { name: "Registrar" }));

    // Esc e o X durante o envio: nada fecha.
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onFechar).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Voltar" })).toBeDisabled();

    await act(async () => falhar(Object.assign(new Error("Sem conexão."), { name: "ErroEnvioArquivo" })));
    expect(await screen.findByText(/Sem conexão/)).toBeInTheDocument();
    expect(screen.getByLabelText("O que está errado?")).toHaveValue("Pingando na maca");
    // Terminado o envio, o modal volta a fechar.
    await user.keyboard("{Escape}");
    expect(onFechar).toHaveBeenCalled();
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

  describe("foto do serviço no Já corrigi (STC-1147)", () => {
    async function jaCorrigi(user: ReturnType<typeof userEvent.setup>) {
      render(<ModalNovaOcorrencia origem={daRonda} onFechar={vi.fn()} />);
      await user.type(screen.getByLabelText("O que está errado?"), "Tomada solta");
      await user.click(screen.getByRole("combobox", { name: "Como resolver?" }));
      await user.click(await screen.findByRole("option", { name: "Correção imediata" }));
      await user.click(screen.getByLabelText("Já corrigi"));
      await user.type(screen.getByLabelText("O que foi feito?"), "Apertei a tomada");
      await user.click(screen.getByRole("button", { name: "Anexar: Foto do problema" }));
    }

    it("com a foto obrigatória, avisa antes de enviar e espera a foto", async () => {
      const user = userEvent.setup();
      parametros.fotoDoServicoObrigatoria = true;
      await jaCorrigi(user);

      expect(screen.getByText("Foto do serviço feito (obrigatória)")).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent(
        "Tire a foto do serviço feito para registrar a correção.",
      );
      expect(screen.getByRole("button", { name: "Registrar" })).toBeDisabled();
    });

    it("enquanto os parâmetros carregam, o Já corrigi espera (code review)", async () => {
      const user = userEvent.setup();
      parametros.carregando = true;
      await jaCorrigi(user);

      expect(screen.getByRole("button", { name: "Registrar" })).toBeDisabled();
      expect(screen.getByRole("status")).toHaveTextContent("Carregando as regras da foto…");
    });

    it("o prestador terceirizado não busca os parâmetros, que o servidor recusa a ele (STC-1045)", () => {
      render(
        <ModoPrestador>
          <ModalNovaOcorrencia origem={daRonda} onFechar={vi.fn()} />
        </ModoPrestador>,
      );
      expect(parametros.buscados).not.toContain(true);
      expect(parametros.buscados).toContain(false);
    });

    it("sem a foto obrigatória, registra sem ela", async () => {
      const user = userEvent.setup();
      await jaCorrigi(user);

      expect(screen.getByText("Foto do serviço feito")).toBeInTheDocument();
      expect(
        screen.queryByText("Tire a foto do serviço feito para registrar a correção."),
      ).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Registrar" })).toBeEnabled();
    });
  });
});

