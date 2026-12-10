"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { QrCode, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isolarDaPagina } from "@/lib/isolarDaPagina";
import { cn } from "@/lib/utils";

/** O mesmo caminho gravado nas etiquetas (backend, `etiquetas.CAMINHO_DA_SALA`). */
const CAMINHO_DA_SALA = /^\/modulos\/gestao-manutencao\/sala\/([A-Za-z0-9_-]{1,40})\/?$/;

/**
 * O caminho da sala, se o texto lido for o link de uma etiqueta do Atlas; se
 * não, nulo. Vale só o caminho: a tela navega dentro do Atlas aberto, nunca
 * para o endereço lido. Por isso o domínio do link não importa (a etiqueta
 * impressa com o endereço de produção abre também numa prévia), e um QR Code
 * de fora não leva a lugar nenhum.
 */
export function caminhoDaSalaLida(texto: string): string | null {
  let url: URL;
  try {
    url = new URL(texto.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const achado = CAMINHO_DA_SALA.exec(url.pathname);
  return achado ? `/modulos/gestao-manutencao/sala/${achado[1]}` : null;
}

type Situacao = "abrindo" | "lendo" | "bloqueada" | "sem_camera" | "falhou";

/** Se o navegador diz que a câmera foi negada para o Atlas. */
async function cameraNegada(): Promise<boolean> {
  try {
    const permissao = await navigator.permissions.query({ name: "camera" as PermissionName });
    return permissao.state === "denied";
  } catch {
    return false;
  }
}

/**
 * Por que a câmera não abriu, pelo erro do navegador ou da biblioteca. A
 * biblioteca troca a permissão negada por "Camera not found.": nesse caso,
 * a permissão diz se é bloqueio.
 */
async function situacaoDoErro(erro: unknown): Promise<Situacao> {
  const nome = erro instanceof DOMException || erro instanceof Error ? erro.name : "";
  if (nome === "NotAllowedError" || nome === "SecurityError") return "bloqueada";
  if (
    nome === "NotFoundError" ||
    nome === "OverconstrainedError" ||
    String(erro).includes("Camera not found")
  ) {
    return (await cameraNegada()) ? "bloqueada" : "sem_camera";
  }
  return "falhou";
}

const TEMPO_DO_AVISO_MS = 3000;

/** A câmera em tela cheia, com a mira. Para as trilhas da câmera ao fechar. */
function Camera({ onFechar }: { onFechar: () => void }) {
  const router = useRouter();
  const raiz = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const fechar = useRef<HTMLButtonElement>(null);
  const [situacao, setSituacao] = useState<Situacao>("abrindo");
  const [recusado, setRecusado] = useState(false);

  // Isola a página e leva o foco para "Fechar"; ao fechar, o foco volta a
  // quem estava com ele (o botão "Ler QR Code").
  useEffect(() => {
    if (!raiz.current) return;
    const anterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const desfazer = isolarDaPagina(raiz.current);
    fechar.current?.focus();
    return () => {
      desfazer();
      if (anterior?.isConnected) anterior.focus();
    };
  }, []);

  useEffect(() => {
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === "Escape") onFechar();
    }
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [onFechar]);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      // Sem câmera no navegador, ou fora do endereço seguro (https).
      setSituacao("sem_camera");
      return;
    }
    let cancelado = false;
    let navegou = false;
    let aviso: number | undefined;
    let leitor: { stop: () => void; destroy: () => void } | null = null;
    void (async () => {
      try {
        // A biblioteca só desce quando a pessoa abre a câmera.
        const { default: QrScanner } = await import("qr-scanner");
        if (cancelado || !video.current) return;
        const novo = new QrScanner(
          video.current,
          (resultado) => {
            if (navegou) return;
            const caminho = caminhoDaSalaLida(resultado.data);
            if (caminho) {
              navegou = true;
              novo.stop();
              router.push(caminho);
              onFechar();
              return;
            }
            // Outro QR Code: avisa e continua lendo.
            setRecusado(true);
            window.clearTimeout(aviso);
            aviso = window.setTimeout(() => setRecusado(false), TEMPO_DO_AVISO_MS);
          },
          { preferredCamera: "environment", maxScansPerSecond: 8, returnDetailedScanResult: true },
        );
        leitor = novo;
        await novo.start();
        if (!cancelado) setSituacao("lendo");
      } catch (erro) {
        const motivo = await situacaoDoErro(erro);
        if (!cancelado) setSituacao(motivo);
      }
    })();
    return () => {
      cancelado = true;
      window.clearTimeout(aviso);
      leitor?.stop();
      leitor?.destroy();
    };
  }, [router, onFechar]);

  const semCamera = situacao === "bloqueada" || situacao === "sem_camera" || situacao === "falhou";

  return (
    <div
      ref={raiz}
      role="dialog"
      aria-modal="true"
      aria-label="Ler QR Code"
      className="fixed inset-0 z-[100] bg-black text-white"
    >
      {/* No iPhone, sem playsInline o vídeo abre no player em tela cheia. */}
      <video ref={video} playsInline muted className="absolute inset-0 size-full object-cover" />

      {!semCamera && (
        <>
          {/* A mira: o resto da imagem fica escurecido. */}
          <div
            aria-hidden
            className="absolute top-[44%] left-1/2 size-60 -translate-x-1/2 -translate-y-1/2 rounded-[18px] shadow-[0_0_0_2000px_rgb(0_0_0/0.55)]"
          >
            {[
              "top-0 left-0 border-t-4 border-l-4 rounded-tl-[18px]",
              "top-0 right-0 border-t-4 border-r-4 rounded-tr-[18px]",
              "bottom-0 left-0 border-b-4 border-l-4 rounded-bl-[18px]",
              "bottom-0 right-0 border-b-4 border-r-4 rounded-br-[18px]",
            ].map((canto) => (
              <span key={canto} className={cn("absolute size-11 border-white", canto)} />
            ))}
          </div>
          <p className="absolute inset-x-0 top-[calc(44%+140px)] px-8 text-center text-[15px]">
            {situacao === "abrindo" ? "Abrindo a câmera..." : "Aponte para o QR Code da sala"}
          </p>
        </>
      )}

      <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-4">
        <span className="text-[17px] font-semibold">Ler QR Code</span>
        <button
          ref={fechar}
          type="button"
          aria-label="Fechar"
          onClick={onFechar}
          className="flex size-10 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-white/60"
        >
          <X aria-hidden className="size-6" />
        </button>
      </div>

      {recusado && (
        <div
          role="alert"
          className="absolute inset-x-4 bottom-[max(env(safe-area-inset-bottom),2.5rem)] rounded-xl bg-white px-4 py-3.5 text-[14px] text-neutral-700 shadow-lg"
        >
          <strong className="mb-1 block text-[15px] text-red-800">
            Este QR Code não é de uma sala do Atlas
          </strong>
          Nada foi aberto. Aponte para o QR Code da sala.
        </div>
      )}

      {semCamera && (
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 rounded-t-2xl bg-background px-5 pt-5 pb-[max(env(safe-area-inset-bottom),1.75rem)] text-foreground">
          <strong role="alert" className="text-[17px]">
            {situacao === "bloqueada"
              ? "A câmera está bloqueada para o Atlas"
              : situacao === "sem_camera"
                ? "Não foi possível usar a câmera por aqui"
                : "A câmera não abriu"}
          </strong>
          {situacao === "bloqueada" ? (
            <>
              <span className="text-[14px] text-muted-foreground">
                Para ler o QR Code por aqui, libere a câmera:
              </span>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[14px]">
                <li>
                  <b>iPhone:</b> Ajustes › Safari › Câmera › Permitir
                </li>
                <li>
                  <b>Android:</b> no Chrome, ⋮ › Configurações › Configurações do site › Câmera (vale também para o Atlas instalado)
                </li>
              </ul>
            </>
          ) : (
            <span className="text-[14px] text-muted-foreground">
              {situacao === "sem_camera"
                ? "Este aparelho ou navegador não deixou o Atlas usar a câmera."
                : "Feche e tente de novo."}
            </span>
          )}
          <span className="rounded-lg bg-secondary/8 px-3 py-2.5 text-[14px]">
            Você também pode ler o QR Code com a câmera do próprio celular.
          </span>
          <Button type="button" className="h-11 text-[15px]" onClick={onFechar}>
            Entendi
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * "Ler QR Code" dentro do Atlas (STC-1217): abre a câmera traseira e, ao ler
 * a etiqueta de uma sala, vai direto para ela, sem sair do app instalado. É
 * uma adição: a câmera do próprio celular continua abrindo o mesmo link.
 */
export function LerQrCode({
  variante = "principal",
  className,
}: {
  /** Secundário: ao lado de outra ação principal, como no cartão "Agora". */
  variante?: "principal" | "secundario";
  className?: string;
}) {
  const [aberta, setAberta] = useState(false);
  // Estável: a câmera reinicia se a função de fechar mudar.
  const fecharCamera = useCallback(() => setAberta(false), []);
  return (
    <>
      <Button
        type="button"
        variant={variante === "principal" ? "default" : "outline"}
        className={cn("h-11 w-full gap-2 text-[15px] font-semibold", className)}
        onClick={() => setAberta(true)}
      >
        <QrCode aria-hidden className="size-5" />
        Ler QR Code
      </Button>
      {aberta && createPortal(<Camera onFechar={fecharCamera} />, document.body)}
    </>
  );
}
