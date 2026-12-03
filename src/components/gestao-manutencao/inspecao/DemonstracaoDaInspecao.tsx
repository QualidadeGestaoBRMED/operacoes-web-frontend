"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Guardado no aparelho: quem já viu a demonstração não a vê de novo sozinho. */
export const CHAVE_DEMONSTRACAO_VISTA = "atlas:manutencao:demonstracao-da-inspecao";

function jaViu() {
  try {
    return window.localStorage.getItem(CHAVE_DEMONSTRACAO_VISTA) === "1";
  } catch {
    return true;
  }
}

function marcarComoVista() {
  try {
    window.localStorage.setItem(CHAVE_DEMONSTRACAO_VISTA, "1");
  } catch {
    // Sem armazenamento (aba anônima restrita): aparece de novo, sem erro.
  }
}

/** Cada passo aponta um elemento de verdade da tela. */
/**
 * `clique`: onde o dedo toca, um elemento e o ponto dentro dele (fração da
 * largura e da altura). No canto de baixo, para não cobrir o ícone do botão.
 */
const PASSOS: {
  alvo: string;
  clique: { em: string; x: number; y: number };
  rolar: boolean;
  texto: string;
}[] = [
  {
    alvo: "[data-respostas-do-item]",
    clique: { em: '[data-respostas-do-item] [data-resultado="conforme"]', x: 0.8, y: 0.82 },
    rolar: true,
    texto: "Toque numa resposta em cada item. Verde: está certo. Vermelho: tem problema. Cinza: não se aplica.",
  },
  {
    alvo: '[data-respostas-do-item] [data-resultado="nao_conforme"]',
    clique: { em: '[data-respostas-do-item] [data-resultado="nao_conforme"]', x: 0.8, y: 0.82 },
    rolar: true,
    texto: "O vermelho abre o registro do problema: o que está errado e, se quiser, uma foto.",
  },
  {
    alvo: "[data-barra-dos-itens]",
    clique: { em: "[data-barra-dos-itens]", x: 0.97, y: 0.75 },
    rolar: false,
    texto: "Esta barra mostra o que falta. Toque nela para ir ao próximo item.",
  },
];

/** Folga do recorte em volta do elemento. */
const FOLGA = 6;
const LARGURA_DO_BALAO = 320;

type Caixa = { top: number; left: number; width: number; height: number };
type Ponto = { x: number; y: number };

function caixaDo(elemento: Element): Caixa {
  const r = elemento.getBoundingClientRect();
  return { top: r.top - FOLGA, left: r.left - FOLGA, width: r.width + FOLGA * 2, height: r.height + FOLGA * 2 };
}

/**
 * Tira do alcance o resto da página (toque, Tab e leitor de tela) enquanto a
 * demonstração está aberta, como os modais fazem. Devolve como desfazer.
 */
function isolar(manter: Element) {
  const outros = [...document.body.children].filter(
    (elemento) => elemento !== manter && !elemento.hasAttribute("inert"),
  );
  outros.forEach((elemento) => {
    elemento.setAttribute("inert", "");
    elemento.setAttribute("aria-hidden", "true");
  });
  return () =>
    outros.forEach((elemento) => {
      elemento.removeAttribute("inert");
      elemento.removeAttribute("aria-hidden");
    });
}

/** O próximo passo, a partir de `inicio`, cujo elemento está na tela. */
function proximoComAlvo(inicio: number) {
  for (let passo = inicio; passo < PASSOS.length; passo++) {
    if (document.querySelector(PASSOS[passo].alvo)) return passo;
  }
  return -1;
}

/**
 * A demonstração da primeira inspeção do aparelho: a tela escurece e um
 * recorte ilumina o elemento de verdade de cada passo (as respostas do
 * primeiro item, o botão vermelho, a barra do rodapé), com a mão tocando e um
 * balão curto. Enquanto aberta, a tela escurecida não deixa responder por
 * engano. Passo sem elemento na tela é pulado.
 */
export function DemonstracaoDaInspecao({ onFechar }: { onFechar: () => void }) {
  const [passo, setPasso] = useState(() => proximoComAlvo(0));
  const [caixa, setCaixa] = useState<Caixa | null>(null);
  const [ponto, setPonto] = useState<Ponto | null>(null);
  const raiz = useRef<HTMLDivElement>(null);

  // Isola a página e leva o foco para o balão; ao fechar, o foco volta a
  // quem estava com ele (o "Como responder", quando aberta por ele).
  useEffect(() => {
    if (!raiz.current) return;
    const anterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const desfazer = isolar(raiz.current);
    raiz.current.querySelector<HTMLElement>("[data-avancar]")?.focus();
    return () => {
      desfazer();
      if (anterior?.isConnected) anterior.focus();
    };
  }, []);

  const fechar = useCallback(() => {
    marcarComoVista();
    onFechar();
  }, [onFechar]);

  const avancar = () => {
    const seguinte = proximoComAlvo(passo + 1);
    if (seguinte === -1) fechar();
    else setPasso(seguinte);
  };

  // Leva o elemento para o meio da tela e mede; mede de novo se a tela rolar
  // ou mudar de tamanho (o celular girou).
  useLayoutEffect(() => {
    if (passo === -1) return;
    const elemento = document.querySelector(PASSOS[passo].alvo);
    if (!elemento) return;
    if (PASSOS[passo].rolar) elemento.scrollIntoView?.({ block: "center" });
    const { clique } = PASSOS[passo];
    const medir = () => {
      setCaixa(caixaDo(elemento));
      const r = document.querySelector(clique.em)?.getBoundingClientRect();
      setPonto(r ? { x: r.left + r.width * clique.x, y: r.top + r.height * clique.y } : null);
    };
    medir();
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    return () => {
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
    };
  }, [passo]);

  useEffect(() => {
    if (passo === -1) fechar();
  }, [passo, fechar]);

  useEffect(() => {
    const tecla = (evento: KeyboardEvent) => evento.key === "Escape" && fechar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [fechar]);

  if (passo === -1) return null;
  const ultimo = proximoComAlvo(passo + 1) === -1;

  // O balão vai embaixo do elemento quando cabe; senão, em cima.
  const alturaDaTela = typeof window === "undefined" ? 800 : window.innerHeight;
  const larguraDaTela = typeof window === "undefined" ? 400 : window.innerWidth;
  const embaixo = !caixa || caixa.top + caixa.height + 190 < alturaDaTela;
  const largura = Math.min(LARGURA_DO_BALAO, larguraDaTela - 24);
  const esquerda = caixa
    ? Math.min(Math.max(12, caixa.left + caixa.width / 2 - largura / 2), larguraDaTela - largura - 12)
    : 12;

  return createPortal(
    <div ref={raiz} role="dialog" aria-modal="true" aria-label="Como responder" className="fixed inset-0 z-50">
      {/* Bloqueia os toques na tela por trás enquanto a demonstração está aberta. */}
      <div className="absolute inset-0" aria-hidden />
      {caixa ? (
        <div
          aria-hidden
          data-testid="recorte-da-demonstracao"
          className="pointer-events-none absolute rounded-xl ring-2 ring-white transition-all duration-300"
          style={{ ...caixa, boxShadow: "0 0 0 9999px rgba(8, 20, 30, 0.62)" }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-[rgba(8,20,30,0.62)]" />
      )}
      {ponto && (
        // O toque do dedo, como nos tutoriais de app no celular: um círculo
        // na cor da plataforma, com borda branca, e a onda saindo dele.
        <div
          aria-hidden
          data-testid="toque-da-demonstracao"
          className="pointer-events-none absolute transition-all duration-300"
          style={{ left: ponto.x, top: ponto.y }}
        >
          <span className="absolute -top-4 -left-4 size-8 animate-ping rounded-full border-2 border-secondary [animation-duration:1.4s]" />
          <span className="absolute -top-4 -left-4 size-8 rounded-full border-[3px] border-white bg-secondary/40 shadow-lg" />
        </div>
      )}
      <div
        className="absolute flex flex-col gap-3 rounded-xl bg-card p-4 shadow-xl transition-all duration-300"
        style={{
          width: largura,
          left: esquerda,
          ...(caixa
            ? embaixo
              ? { top: caixa.top + caixa.height + 14 }
              : { bottom: alturaDaTela - caixa.top + 14 }
            : { top: "40%" }),
        }}
      >
        <button
          type="button"
          aria-label="Pular a demonstração"
          onClick={fechar}
          className="absolute top-2 right-2 rounded-md p-1 text-muted-foreground hover:bg-muted"
        >
          <X className="size-4" />
        </button>
        <p className="pr-6 text-[14px] leading-snug text-foreground">{PASSOS[passo].texto}</p>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" aria-hidden>
            {PASSOS.map((_, indice) => (
              <span
                key={indice}
                className={cn("size-2 rounded-full", indice === passo ? "bg-primary" : "bg-muted-foreground/25")}
              />
            ))}
          </div>
          <Button type="button" size="sm" data-avancar="" onClick={avancar}>
            {ultimo ? "Entendi" : "Próximo"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Aberta sozinha só na primeira vez neste aparelho. */
export function useDemonstracaoDaInspecao(ativa: boolean) {
  const [aberta, setAberta] = useState(false);
  useEffect(() => {
    if (ativa && !jaViu()) setAberta(true);
  }, [ativa]);
  return { aberta, abrir: () => setAberta(true), fechar: () => setAberta(false) };
}
