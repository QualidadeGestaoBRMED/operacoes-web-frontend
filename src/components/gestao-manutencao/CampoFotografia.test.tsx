import { StrictMode, useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { CampoFotografia } from "./CampoFotografia";

vi.mock("@/lib/reduzirFoto", async (original) => ({
  ...(await original<typeof import("@/lib/reduzirFoto")>()),
  // A redução tem teste próprio; aqui, a foto "reduzida" leva um sufixo.
  reduzirFoto: vi.fn(async (arquivo: File) => new File(["r"], `${arquivo.name}.reduzida.jpg`, { type: "image/jpeg" })),
}));
import { reduzirFoto } from "@/lib/reduzirFoto";

beforeAll(() => {
  // jsdom não cria endereços de prévia.
  URL.createObjectURL = vi.fn((arquivo: Blob) => `blob:${(arquivo as File).name}`);
  URL.revokeObjectURL = vi.fn();
});

function Campo(props: { maximo?: number; soCamera?: boolean; aoMudar?: (fotos: File[]) => void }) {
  const [fotos, setFotos] = useState<File[]>([]);
  return (
    <CampoFotografia
      fotos={fotos}
      onChange={(novas) => {
        setFotos(novas);
        props.aoMudar?.(novas);
      }}
      maximo={props.maximo}
      soCamera={props.soCamera}
      rotulo="Fotos da ocorrência"
    />
  );
}

const foto = (nome: string) => new File(["x"], nome, { type: "image/jpeg" });

describe("CampoFotografia", () => {
  it("até 5 fotos, reduzidas; a que passa do limite fica de fora com aviso", async () => {
    const aoMudar = vi.fn();
    render(<Campo aoMudar={aoMudar} />);
    const user = userEvent.setup();
    const galeria = screen.getByLabelText("Fotos da ocorrência: escolher da galeria");

    await user.upload(galeria, [foto("a.jpg"), foto("b.jpg"), foto("c.jpg")]);
    expect(aoMudar).toHaveBeenLastCalledWith([
      expect.objectContaining({ name: "a.jpg.reduzida.jpg" }),
      expect.objectContaining({ name: "b.jpg.reduzida.jpg" }),
      expect.objectContaining({ name: "c.jpg.reduzida.jpg" }),
    ]);
    expect(screen.getByText("3 de 5")).toBeInTheDocument();

    await user.upload(galeria, [foto("d.jpg"), foto("e.jpg"), foto("f.jpg")]);
    expect(within(screen.getByRole("list", { name: "Fotos da ocorrência" })).getAllByRole("img")).toHaveLength(5);
    expect(screen.getByRole("alert")).toHaveTextContent("Até 5 fotos: 1 ficou de fora.");
    // Cheio: não dá para tirar nem escolher mais.
    expect(screen.getByRole("button", { name: "Tirar outra" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Escolher da galeria" })).toBeDisabled();
  });

  it("tirar uma foto da lista libera o lugar", async () => {
    render(<Campo maximo={2} />);
    const user = userEvent.setup();
    await user.upload(screen.getByLabelText("Fotos da ocorrência: escolher da galeria"), [foto("a.jpg"), foto("b.jpg")]);
    expect(screen.getByRole("button", { name: "Tirar outra" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Tirar a foto 1" }));
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByRole("img", { name: "Foto 1" })).toHaveAttribute("src", "blob:b.jpg.reduzida.jpg");
    expect(screen.getByRole("button", { name: "Tirar outra" })).toBeEnabled();
  });

  it("o que não é imagem fica de fora", async () => {
    render(<Campo />);
    const user = userEvent.setup({ applyAccept: false });
    await user.upload(screen.getByLabelText("Fotos da ocorrência: escolher da galeria"), [
      new File(["%PDF"], "laudo.pdf", { type: "application/pdf" }),
      foto("a.jpg"),
    ]);
    expect(screen.getByRole("alert")).toHaveTextContent("Só imagens");
    expect(screen.getAllByRole("img")).toHaveLength(1);
  });

  it("Fotos só pela câmera: a câmera abre direto e a galeria some", () => {
    render(<Campo soCamera />);
    expect(screen.getByLabelText("Fotos da ocorrência: tirar foto")).toHaveAttribute("capture", "environment");
    expect(screen.queryByLabelText("Fotos da ocorrência: escolher da galeria")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Escolher da galeria" })).not.toBeInTheDocument();
  });

  it("aberto já com fotos (e montado duas vezes, como no StrictMode), a prévia continua válida", async () => {
    const vivos = new Set<string>();
    let contador = 0;
    vi.mocked(URL.createObjectURL).mockImplementation(() => {
      const endereco = `blob:prévia-${contador++}`;
      vivos.add(endereco);
      return endereco;
    });
    vi.mocked(URL.revokeObjectURL).mockImplementation((endereco: string) => void vivos.delete(endereco));
    render(
      <StrictMode>
        <CampoFotografia fotos={[foto("a.jpg")]} onChange={() => {}} rotulo="Fotos da ocorrência" />
      </StrictMode>,
    );
    const prevista = await screen.findByRole("img", { name: "Foto 1" });
    await vi.waitFor(() => expect(vivos.has(prevista.getAttribute("src") ?? "")).toBe(true));
  });

  it("foto que o celular não consegue preparar: fora de JPG e PNG fica de fora, com o motivo", async () => {
    // Sem redução, volta o próprio arquivo (HEIC num Android, por exemplo).
    vi.mocked(reduzirFoto).mockImplementationOnce(async (arquivo: File) => arquivo);
    const aoMudar = vi.fn();
    render(<Campo aoMudar={aoMudar} />);
    await userEvent.setup().upload(
      screen.getByLabelText("Fotos da ocorrência: escolher da galeria"),
      new File(["x"], "IMG_1.HEIC", { type: "image/heic" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível preparar a foto neste celular. Tire de novo ou escolha outra (JPG ou PNG).",
    );
    expect(aoMudar).not.toHaveBeenCalled();
  });

  it("JPG grande que não pôde ser reduzido segue, avisando que o envio pode demorar", async () => {
    const grande = new File([new Uint8Array(3_000_000)], "grande.jpg", { type: "image/jpeg" });
    vi.mocked(reduzirFoto).mockImplementationOnce(async (arquivo: File) => arquivo);
    const aoMudar = vi.fn();
    render(<Campo aoMudar={aoMudar} />);
    await userEvent.setup().upload(screen.getByLabelText("Fotos da ocorrência: escolher da galeria"), grande);
    expect(await screen.findByRole("alert")).toHaveTextContent("A foto ficou grande e o envio pode demorar um pouco.");
    expect(aoMudar).toHaveBeenCalledWith([grande]);
  });

  it("falha inesperada ao preparar: avisa e o campo volta a funcionar", async () => {
    vi.mocked(reduzirFoto).mockRejectedValueOnce(new Error("sem memória"));
    render(<Campo />);
    const user = userEvent.setup();
    await user.upload(screen.getByLabelText("Fotos da ocorrência: escolher da galeria"), foto("a.jpg"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível preparar a foto. Tente de novo.");
    expect(screen.getByRole("button", { name: "Tirar foto" })).toBeEnabled();
  });
});
