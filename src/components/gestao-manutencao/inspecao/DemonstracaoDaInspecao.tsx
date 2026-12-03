"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Camera, Check, Hand, Minus, X } from "lucide-react";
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

function MiniBotao({ cor, children }: { cor: string; children: ReactNode }) {
  return (
    <span className={cn("flex size-11 items-center justify-center rounded-md text-white", cor)}>
      {children}
    </span>
  );
}

/** A mão que toca, por cima do alvo. */
function Mao() {
  return (
    <Hand
      aria-hidden
      className="absolute -right-3 -bottom-4 size-7 animate-bounce fill-amber-100 text-amber-800"
    />
  );
}

const PASSOS: { figura: ReactNode; texto: string }[] = [
  {
    figura: (
      <div className="flex items-center gap-2">
        <span className="relative">
          <MiniBotao cor="bg-emerald-600">
            <Check className="size-6" strokeWidth={2.5} />
          </MiniBotao>
          <Mao />
        </span>
        <MiniBotao cor="bg-red-600">
          <X className="size-6" strokeWidth={2.5} />
        </MiniBotao>
        <MiniBotao cor="bg-slate-500">
          <Minus className="size-6" strokeWidth={2.5} />
        </MiniBotao>
      </div>
    ),
    texto:
      "Toque numa resposta em cada item. Verde: está certo. Vermelho: tem problema. Cinza: não se aplica.",
  },
  {
    figura: (
      <div className="flex items-center gap-2">
        <span className="relative">
          <MiniBotao cor="bg-red-600">
            <X className="size-6" strokeWidth={2.5} />
          </MiniBotao>
          <Mao />
        </span>
        <ArrowRight className="size-5 text-muted-foreground" />
        <span className="flex size-11 items-center justify-center rounded-md border-2 border-red-600/40 bg-red-600/8 text-red-700">
          <Camera className="size-6" />
        </span>
      </div>
    ),
    texto: "O vermelho abre o registro do problema: o que está errado e a foto.",
  },
  {
    figura: (
      <span className="relative flex w-40 flex-col gap-1.5">
        <span className="flex h-3 w-full gap-px overflow-hidden rounded-full bg-muted">
          <span className="h-full flex-1 bg-emerald-600" />
          <span className="h-full flex-1 bg-emerald-600" />
          <span className="h-full flex-1 bg-red-600" />
          <span className="h-full flex-1 bg-muted-foreground/15" />
          <span className="h-full flex-1 bg-muted-foreground/15" />
        </span>
        <Mao />
      </span>
    ),
    texto: "Embaixo, a barra mostra o que falta. Toque nela para ir ao próximo item.",
  },
];

/**
 * Três passos curtos, com figura e uma mão animada, na primeira inspeção do
 * aparelho: responder pela cor, o vermelho abre o problema, a barra leva ao
 * que falta. Não bloqueia a tela (dá para responder com ela aberta); "Como
 * responder" a abre de novo.
 */
export function DemonstracaoDaInspecao({
  aberta,
  onFechar,
}: {
  aberta: boolean;
  onFechar: () => void;
}) {
  const [passo, setPasso] = useState(0);
  useEffect(() => {
    if (aberta) setPasso(0);
  }, [aberta]);

  if (!aberta) return null;
  const atual = PASSOS[passo];
  const ultimo = passo === PASSOS.length - 1;

  function fechar() {
    marcarComoVista();
    onFechar();
  }

  return (
    <section
      role="dialog"
      aria-label="Como responder"
      className="fixed inset-x-3 bottom-24 z-30 mx-auto flex max-w-sm flex-col items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-lg"
    >
      <div className="flex h-16 items-center justify-center">{atual.figura}</div>
      <p className="text-center text-[14px] leading-snug text-foreground">{atual.texto}</p>
      <div className="flex items-center gap-1.5" aria-hidden>
        {PASSOS.map((_, indice) => (
          <span
            key={indice}
            className={cn("size-2 rounded-full", indice === passo ? "bg-primary" : "bg-muted-foreground/25")}
          />
        ))}
      </div>
      <div className="flex w-full items-center justify-between gap-2">
        <Button type="button" variant="ghost" onClick={fechar}>
          Pular
        </Button>
        <Button type="button" onClick={() => (ultimo ? fechar() : setPasso(passo + 1))}>
          {ultimo ? "Entendi" : "Próximo"}
        </Button>
      </div>
    </section>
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
