import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reduzirFoto } from "./reduzirFoto";

// O jsdom não desenha imagens: o canvas é simulado. O tamanho do JPEG
// "gerado" depende da área do canvas e da qualidade, como num navegador.
let desenhos: { largura: number; altura: number }[];
let bytesPorPixel: number;

function foto(nome = "IMG_0001.HEIC", tamanho = 5_000_000) {
  return new File([new Uint8Array(tamanho)], nome, { type: "image/heic", lastModified: 123 });
}

beforeEach(() => {
  desenhos = [];
  bytesPorPixel = 0.2;
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => ({ width: 4032, height: 3024, close: vi.fn() })),
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    return {
      fillRect: vi.fn(),
      drawImage: () => desenhos.push({ largura: this.width, altura: this.height }),
      set fillStyle(_cor: string) {},
    } as unknown as CanvasRenderingContext2D;
  } as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (
    this: HTMLCanvasElement,
    pronto: BlobCallback,
    _tipo?: string,
    qualidade = 1,
  ) {
    const tamanho = Math.round(this.width * this.height * bytesPorPixel * qualidade);
    pronto(new Blob([new Uint8Array(tamanho)], { type: "image/jpeg" }));
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("reduzirFoto", () => {
  it("foto de câmera: no máximo 1600 px no lado maior, até 1 MB, em JPEG", async () => {
    const reduzida = await reduzirFoto(foto());
    expect(desenhos[0]).toEqual({ largura: 1600, altura: 1200 });
    expect(reduzida.size).toBeLessThanOrEqual(1_000_000);
    expect(reduzida.type).toBe("image/jpeg");
    expect(reduzida.name).toBe("IMG_0001.jpg");
    // Abre a imagem já na orientação certa (a rotação que o celular anota).
    expect(createImageBitmap).toHaveBeenCalledWith(expect.any(File), { imageOrientation: "from-image" });
  });

  it("se a qualidade mínima não basta, a imagem diminui até caber", async () => {
    bytesPorPixel = 2;
    const reduzida = await reduzirFoto(foto());
    expect(desenhos.length).toBeGreaterThan(1);
    expect(desenhos.at(-1)!.largura).toBeLessThan(1600);
    expect(reduzida.size).toBeLessThanOrEqual(1_000_000);
  });

  it("imagem pequena não aumenta", async () => {
    vi.mocked(createImageBitmap).mockResolvedValueOnce({ width: 800, height: 600, close: vi.fn() } as never);
    await reduzirFoto(foto("pequena.png", 200_000));
    expect(desenhos[0]).toEqual({ largura: 800, altura: 600 });
  });

  it("navegador que não abre a imagem fica com o arquivo original", async () => {
    vi.mocked(createImageBitmap).mockRejectedValueOnce(new Error("formato não suportado"));
    const original = foto();
    expect(await reduzirFoto(original)).toBe(original);
  });

  it("celular sem memória para redesenhar ou salvar: fica com o arquivo original", async () => {
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementationOnce(() => {
      throw new Error("sem memória");
    });
    const original = foto();
    expect(await reduzirFoto(original)).toBe(original);
  });
});
