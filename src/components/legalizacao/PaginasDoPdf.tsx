"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { Button } from "@/components/ui/button";
import type { FontePdf } from "@/lib/leitorDePdf";

// Teto da densidade de pixels: numa tela 3x, cada página custaria 9 vezes a
// memória da 1x, e 2x já deixa o texto nítido no celular.
const DENSIDADE_MAXIMA = 2;

let pdfjs: Promise<typeof import("pdfjs-dist/legacy/build/pdf.mjs")> | null = null;

/** pdf.js e o worker dele, carregados uma vez e só quando um PDF é aberto
 * no celular: no computador, o leitor do navegador desenha o PDF. Versão
 * legacy: a principal usa `URL.parse` e `Promise.withResolvers` sem
 * polyfill e não abre em iPhone abaixo do iOS 18 nem em Chrome anterior ao
 * 126. */
function carregarPdfjs() {
  pdfjs ??= import("pdfjs-dist/legacy/build/pdf.mjs").then((modulo) => {
    // Endereço do arquivo do worker, e o pdf.js abre o worker por ele.
    // `new Worker(new URL(...))` aqui faria o bundler embrulhar o worker numa
    // URL blob:, que a CSP (script-src) não libera.
    modulo.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
    return modulo;
  });
  return pdfjs;
}

async function bytesDaFonte(fonte: FontePdf, sinal: AbortSignal): Promise<ArrayBuffer> {
  if ("blob" in fonte) return fonte.blob.arrayBuffer();
  const resposta = await fetch(fonte.url, { signal: sinal });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  return resposta.arrayBuffer();
}

/**
 * As páginas do PDF desenhadas pela própria página (pdf.js), para o celular,
 * onde o <iframe> não mostra o PDF (src/lib/leitorDePdf.ts). Cada página só
 * é desenhada perto da área visível e é apagada ao se afastar: um PDF longo
 * não acumula as páginas na memória do celular.
 */
export default function PaginasDoPdf({ fonte, titulo }: { fonte: FontePdf; titulo: string }) {
  const [documento, setDocumento] = useState<PDFDocumentProxy | null>(null);
  const [proporcoes, setProporcoes] = useState<number[]>([]);
  const [falhou, setFalhou] = useState(false);
  // A área que rola é o próprio painel: as páginas olham a distância até ela.
  const [rolagem, setRolagem] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    let ativo = true;
    // Trocar de documento antes de o anterior abrir: cancela o download e
    // fecha a tarefa (com o worker dela), mesmo que ela termine depois.
    const cancelar = new AbortController();
    let tarefa: PDFDocumentLoadingTask | null = null;
    setDocumento(null);
    setProporcoes([]);
    setFalhou(false);
    (async () => {
      const [modulo, dados] = await Promise.all([
        carregarPdfjs(),
        bytesDaFonte(fonte, cancelar.signal),
      ]);
      if (!ativo) return;
      // isEvalSupported false: a CSP não libera eval. useWasm false: nem
      // WebAssembly (os decodificadores em JavaScript cobrem os PDFs comuns).
      tarefa = modulo.getDocument({ data: dados, isEvalSupported: false, useWasm: false });
      const aberto = await tarefa.promise;
      const alturas: number[] = [];
      for (let numero = 1; numero <= aberto.numPages; numero++) {
        const pagina = await aberto.getPage(numero);
        const { width, height } = pagina.getViewport({ scale: 1 });
        alturas.push(height / width);
      }
      if (!ativo) return;
      setProporcoes(alturas);
      setDocumento(aberto);
    })().catch(() => {
      if (ativo) setFalhou(true);
    });
    return () => {
      ativo = false;
      cancelar.abort();
      void tarefa?.destroy();
    };
  }, [fonte]);

  if (falhou) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 px-5 text-center">
        <p className="text-sm text-muted-foreground">
          Não foi possível mostrar o documento aqui.
        </p>
        {"url" in fonte && (
          <Button asChild variant="outline" size="sm">
            <a href={fonte.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden />
              Abrir documento
            </a>
          </Button>
        )}
      </div>
    );
  }

  if (!documento) {
    return <p className="text-sm text-muted-foreground">Carregando...</p>;
  }

  return (
    <div
      ref={setRolagem}
      role="document"
      aria-label={titulo}
      className="flex size-full flex-col items-stretch gap-3 self-stretch overflow-y-auto p-3"
    >
      {proporcoes.map((proporcao, indice) => (
        <Pagina
          key={indice}
          documento={documento}
          numero={indice + 1}
          total={proporcoes.length}
          proporcao={proporcao}
          rolagem={rolagem}
        />
      ))}
    </div>
  );
}

function Pagina({
  documento,
  numero,
  total,
  proporcao,
  rolagem,
}: {
  documento: PDFDocumentProxy;
  numero: number;
  total: number;
  proporcao: number;
  rolagem: HTMLDivElement | null;
}) {
  const refQuadro = useRef<HTMLDivElement>(null);
  const refCanvas = useRef<HTMLCanvasElement>(null);
  const [perto, setPerto] = useState(false);
  const [largura, setLargura] = useState(0);

  useEffect(() => {
    const quadro = refQuadro.current;
    if (!quadro || !rolagem) return;
    // Uma altura do painel acima e abaixo: a página fica pronta antes de
    // aparecer ao rolar.
    const observador = new IntersectionObserver(
      ([entrada]) => setPerto(entrada.isIntersecting),
      { root: rolagem, rootMargin: "100% 0px" },
    );
    observador.observe(quadro);
    const medidor = new ResizeObserver(([entrada]) =>
      setLargura(Math.round(entrada.contentRect.width)),
    );
    medidor.observe(quadro);
    return () => {
      observador.disconnect();
      medidor.disconnect();
    };
  }, [rolagem]);

  useEffect(() => {
    const canvas = refCanvas.current;
    if (!canvas || !perto || largura === 0) return;
    let tarefa: RenderTask | null = null;
    let ativo = true;
    documento.getPage(numero).then((pagina) => {
      if (!ativo) return;
      const densidade = Math.min(window.devicePixelRatio || 1, DENSIDADE_MAXIMA);
      const escala = (largura * densidade) / pagina.getViewport({ scale: 1 }).width;
      const viewport = pagina.getViewport({ scale: escala });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      tarefa = pagina.render({ canvas, viewport });
      tarefa.promise.catch(() => {
        // Cancelada ao rolar para longe ou ao trocar de documento.
      });
    }).catch(() => {
      // Documento já fechado (painel fechado ou outro documento aberto).
    });
    return () => {
      ativo = false;
      tarefa?.cancel();
      // Libera a memória da página longe da área visível.
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [documento, numero, perto, largura]);

  return (
    <div
      ref={refQuadro}
      className="w-full shrink-0 overflow-hidden rounded-sm bg-white shadow-sm"
      style={{ aspectRatio: `1 / ${proporcao}` }}
    >
      <canvas
        ref={refCanvas}
        role="img"
        aria-label={`Página ${numero} de ${total}`}
        className="size-full"
      />
    </div>
  );
}
