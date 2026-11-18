/**
 * Redução da fotografia no próprio celular, antes do envio (SRS
 * BRH-OP-SRS-011 §6.1, STC-1039): no máximo 1600 px no lado maior e até
 * 1 MB, em JPEG. Uma foto de câmera (4032 × 3024, 3 a 8 MB) vira algo entre
 * 300 e 600 KB e sobe em menos de 1 segundo no 4G.
 *
 * Tudo no navegador: a imagem é aberta já na orientação certa (o celular
 * grava a foto "deitada" e anota a rotação à parte), redesenhada menor num
 * canvas e salva de novo em JPEG, baixando a qualidade aos poucos até caber.
 * Se qualquer passo falhar (navegador que não abre o formato, celular sem
 * memória para uma foto grande), fica o arquivo original: quem chama confere
 * com `foiReduzida` e decide (o servidor só aceita JPG e PNG).
 */

export const LADO_MAXIMO = 1600;
export const BYTES_MAXIMOS = 1_000_000;

const QUALIDADES = [0.85, 0.75, 0.65, 0.55, 0.45];
// Abaixo disto, em vez de piorar mais a qualidade, a imagem diminui.
const REDUCAO_POR_RODADA = 0.8;

function salvarJpeg(canvas: HTMLCanvasElement, qualidade: number): Promise<Blob | null> {
  return new Promise((resolver) => canvas.toBlob(resolver, "image/jpeg", qualidade));
}

function nomeJpeg(nome: string): string {
  const base = nome.replace(/\.[^.]+$/, "") || "foto";
  return `${base}.jpg`;
}

/** Tipos que o servidor aceita como foto (`EXTENSOES_FOTO` no backend). */
export const TIPOS_ACEITOS = ["image/jpeg", "image/png"];

/** A redução deu certo: o arquivo devolvido não é o original. */
export function foiReduzida(original: File, resultado: File): boolean {
  return resultado !== original;
}

export async function reduzirFoto(
  arquivo: File,
  { ladoMaximo = LADO_MAXIMO, bytesMaximos = BYTES_MAXIMOS } = {},
): Promise<File> {
  let imagem: ImageBitmap;
  try {
    imagem = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  } catch {
    return arquivo;
  }
  try {
    return await redesenhar(arquivo, imagem, ladoMaximo, bytesMaximos);
  } catch {
    // drawImage ou toBlob sem memória (foto grande em celular simples).
    return arquivo;
  } finally {
    imagem.close();
  }
}

async function redesenhar(
  arquivo: File,
  imagem: ImageBitmap,
  ladoMaximo: number,
  bytesMaximos: number,
): Promise<File> {
  let escala = Math.min(1, ladoMaximo / Math.max(imagem.width, imagem.height));
  // Poucas rodadas bastam: cada uma diminui a imagem em 20%.
  for (let rodada = 0; rodada < 6; rodada++) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(imagem.width * escala));
    canvas.height = Math.max(1, Math.round(imagem.height * escala));
    const contexto = canvas.getContext("2d");
    if (!contexto) return arquivo;
    // PNG transparente vira fundo branco, como no JPEG que o celular faria.
    contexto.fillStyle = "#fff";
    contexto.fillRect(0, 0, canvas.width, canvas.height);
    contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
    for (const qualidade of QUALIDADES) {
      const blob = await salvarJpeg(canvas, qualidade);
      if (!blob) return arquivo;
      if (blob.size <= bytesMaximos) {
        return new File([blob], nomeJpeg(arquivo.name), {
          type: "image/jpeg",
          lastModified: arquivo.lastModified,
        });
      }
    }
    escala *= REDUCAO_POR_RODADA;
  }
  return arquivo;
}
