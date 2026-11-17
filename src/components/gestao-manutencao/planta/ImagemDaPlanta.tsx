"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ROTULO_SITUACAO_DA_SALA } from "@/lib/gestaoManutencao";
import {
  CANTOS_MAXIMOS,
  CANTOS_MINIMOS,
  moverCanto,
  moverPoligono,
  pontoDoRotulo,
  pontoNaImagem,
  problemaNoContorno,
  retanguloEntrePontos,
} from "@/lib/poligono";
import { cn } from "@/lib/utils";
import type { PlantaUnidade, PontoNaPlanta, Sala } from "@/types/gestaoManutencao";
import { COR_DA_SITUACAO } from "./SeloSituacaoDaSala";

// Distância, em px na tela, que separa um clique de um arraste e que conta
// como "no primeiro canto" para fechar o contorno.
const ARRASTE_MINIMO_PX = 6;
const PERTO_DO_PRIMEIRO_PX = 14;
// Passo das setas: 1% da imagem; com Shift, 5%.
const PASSO_DO_TECLADO = 0.01;
const PASSO_LARGO_DO_TECLADO = 0.05;
// Ajuste pelo teclado: salva depois de uma pausa nas setas, não a cada tecla.
const PAUSA_PARA_SALVAR_MS = 600;

function emPorcento(ponto: PontoNaPlanta): React.CSSProperties {
  return { left: `${ponto.x * 100}%`, top: `${ponto.y * 100}%` };
}

function passoDaSeta(evento: React.KeyboardEvent): PontoNaPlanta | null {
  const passo = evento.shiftKey ? PASSO_LARGO_DO_TECLADO : PASSO_DO_TECLADO;
  switch (evento.key) {
    case "ArrowLeft":
      return { x: -passo, y: 0 };
    case "ArrowRight":
      return { x: passo, y: 0 };
    case "ArrowUp":
      return { x: 0, y: -passo };
    case "ArrowDown":
      return { x: 0, y: passo };
    default:
      return null;
  }
}

/** Os cantos em coordenadas do SVG (o tamanho da imagem em pixels). */
function emCoordenadas(pontos: PontoNaPlanta[], planta: PlantaUnidade): string {
  return pontos.map((p) => `${p.x * planta.largura},${p.y * planta.altura}`).join(" ");
}

type Arrasto = {
  salaId: number;
  /** Índice do canto arrastado; nulo arrasta a área inteira. */
  canto: number | null;
  inicio: PontoNaPlanta;
  pontosIniciais: PontoNaPlanta[];
  /** Os cantos depois do último movimento; nulo se ainda não moveu. */
  pontos: PontoNaPlanta[] | null;
};

/**
 * Marcação de uma sala: clicar em cada canto e fechar no primeiro (ou com
 * Enter); arrastar marca um retângulo de 4 cantos. Pelo teclado, as setas
 * levam o cursor, Enter marca o canto e, de novo sem mover, fecha o
 * contorno; Backspace desfaz o último canto. Esc cancela (na tela).
 */
function CamadaDeMarcacao({
  sala,
  planta,
  pontoDo,
  tamanhoNaTela,
  onMarcar,
}: {
  sala: Sala;
  planta: PlantaUnidade;
  pontoDo: (evento: { clientX: number; clientY: number }) => PontoNaPlanta;
  tamanhoNaTela: () => { largura: number; altura: number };
  onMarcar: (pontos: PontoNaPlanta[]) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [cantos, setCantos] = useState<PontoNaPlanta[]>([]);
  // Onde o próximo canto cai: o mouse sobre a planta ou o cursor das setas.
  const [cursor, setCursor] = useState<PontoNaPlanta | null>(null);
  const [cursorDoTeclado, setCursorDoTeclado] = useState(false);
  const [retangulo, setRetangulo] = useState<PontoNaPlanta[] | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [anuncio, setAnuncio] = useState("");
  const pressionado = useRef<{ ponto: PontoNaPlanta; x: number; y: number } | null>(null);

  // A camada recebe o foco: Enter, setas e Backspace valem de imediato.
  useEffect(() => {
    ref.current?.focus();
  }, []);

  function distanciaPx(a: PontoNaPlanta, b: PontoNaPlanta): number {
    const { largura, altura } = tamanhoNaTela();
    return Math.hypot((a.x - b.x) * largura, (a.y - b.y) * altura);
  }

  function fechar(pontos: PontoNaPlanta[]) {
    const problema = problemaNoContorno(pontos);
    if (problema) {
      setAviso(problema);
      return;
    }
    onMarcar(pontos);
  }

  function acrescentar(ponto: PontoNaPlanta) {
    const novo = pontoNaImagem(ponto);
    const ultimo = cantos.at(-1);
    if (ultimo && ultimo.x === novo.x && ultimo.y === novo.y) return;
    const proximos = [...cantos, novo];
    setAviso(null);
    if (proximos.length >= CANTOS_MAXIMOS) {
      fechar(proximos);
      return;
    }
    setCantos(proximos);
    setAnuncio(`Canto ${proximos.length} marcado.`);
  }

  function aoSoltar(evento: React.PointerEvent) {
    const inicio = pressionado.current;
    pressionado.current = null;
    if (!inicio) return;
    if (retangulo) {
      setRetangulo(null);
      fechar(retangulo);
      return;
    }
    const ponto = pontoDo(evento);
    const primeiro = cantos[0];
    if (
      primeiro &&
      cantos.length >= CANTOS_MINIMOS &&
      distanciaPx(ponto, primeiro) <= PERTO_DO_PRIMEIRO_PX
    ) {
      fechar(cantos);
      return;
    }
    acrescentar(ponto);
  }

  function aoTeclar(evento: React.KeyboardEvent) {
    const passo = passoDaSeta(evento);
    if (passo) {
      evento.preventDefault();
      const de = cursor ?? cantos.at(-1) ?? { x: 0.5, y: 0.5 };
      setCursor(pontoNaImagem({ x: de.x + passo.x, y: de.y + passo.y }));
      setCursorDoTeclado(true);
      return;
    }
    if (evento.key === "Enter") {
      evento.preventDefault();
      // Enter sem mover o cursor desde o último canto fecha o contorno.
      if (!cursorDoTeclado && cantos.length >= CANTOS_MINIMOS) {
        fechar(cantos);
        return;
      }
      acrescentar(cursor ?? { x: 0.5, y: 0.5 });
      setCursorDoTeclado(false);
      return;
    }
    if (evento.key === "Backspace" && cantos.length > 0) {
      evento.preventDefault();
      setCantos(cantos.slice(0, -1));
      setAviso(null);
      setAnuncio(`Canto ${cantos.length} desfeito.`);
    }
  }

  const fechavel = cantos.length >= CANTOS_MINIMOS;
  const desenho = retangulo ?? cantos;

  return (
    <div
      ref={ref}
      data-testid="camada-de-desenho"
      role="application"
      tabIndex={0}
      aria-label={`Marcar ${sala.nome}: clique em cada canto da sala, ou leve o cursor com as setas e tecle Enter em cada canto. Enter de novo, sem mover, fecha o contorno; Backspace desfaz o último canto; Esc cancela.`}
      className="absolute inset-0 cursor-crosshair touch-none outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-inset"
      onKeyDown={aoTeclar}
      onPointerDown={(evento) => {
        evento.currentTarget.setPointerCapture?.(evento.pointerId);
        pressionado.current = {
          ponto: pontoDo(evento),
          x: evento.clientX,
          y: evento.clientY,
        };
      }}
      onPointerMove={(evento) => {
        const ponto = pontoDo(evento);
        if (evento.pointerType === "mouse") {
          setCursor(ponto);
          setCursorDoTeclado(false);
        }
        const inicio = pressionado.current;
        // O arraste só marca retângulo antes do primeiro canto.
        if (
          inicio &&
          cantos.length === 0 &&
          Math.hypot(evento.clientX - inicio.x, evento.clientY - inicio.y) > ARRASTE_MINIMO_PX
        ) {
          setRetangulo(retanguloEntrePontos(inicio.ponto, ponto, 0));
        }
      }}
      onPointerUp={aoSoltar}
      onPointerLeave={(evento) => {
        if (evento.pointerType === "mouse" && !cursorDoTeclado) setCursor(null);
      }}
      // Toque interrompido pelo sistema: nada fica preso esperando um soltar.
      onPointerCancel={() => {
        pressionado.current = null;
        setRetangulo(null);
      }}
    >
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
        viewBox={`0 0 ${planta.largura} ${planta.altura}`}
        preserveAspectRatio="none"
      >
        {desenho.length > 0 && (
          <polyline
            points={emCoordenadas(
              retangulo ? [...retangulo, retangulo[0]] : cursor ? [...cantos, cursor] : cantos,
              planta,
            )}
            vectorEffect="non-scaling-stroke"
            className="fill-secondary/15 stroke-secondary [stroke-dasharray:6_4] [stroke-width:2]"
          />
        )}
      </svg>
      {!retangulo &&
        cantos.map((canto, indice) => (
          <span
            key={indice}
            aria-hidden
            style={emPorcento(canto)}
            className={cn(
              "pointer-events-none absolute size-2.5 -translate-1/2 rounded-full border-2 border-white bg-secondary shadow",
              indice === 0 && fechavel && "size-4 ring-2 ring-secondary/50",
            )}
          />
        ))}
      {cursorDoTeclado && cursor && (
        <span
          aria-hidden
          style={emPorcento(cursor)}
          className="pointer-events-none absolute size-5 -translate-1/2 rounded-full border-2 border-secondary bg-white/40"
        />
      )}
      {aviso && (
        <p
          role="alert"
          className="absolute top-2 left-1/2 -translate-x-1/2 rounded-md bg-destructive px-2.5 py-1 text-[12px] font-medium whitespace-nowrap text-white shadow"
        >
          {aviso}
        </p>
      )}
      <span aria-live="polite" className="sr-only">
        {anuncio}
      </span>
    </div>
  );
}

/**
 * A imagem da planta com as salas por cima, cada uma no polígono dela
 * (coordenadas relativas, 0 a 1), pintada pela situação; o clique vale só
 * dentro da área. No zoom, a imagem cresce dentro da moldura e a rolagem
 * leva às partes dela. Em Editar planta, arrastar um canto move só ele e
 * arrastar o meio move a área inteira, salvando ao soltar; pelo teclado,
 * Tab passa pelos cantos e as setas os movem.
 */
export function ImagemDaPlanta({
  planta,
  salas,
  zoom,
  desenhando,
  editando,
  onAbrir,
  onMarcar,
  onAjustar,
  onRecarregar,
}: {
  planta: PlantaUnidade;
  salas: Sala[];
  zoom: number;
  desenhando: Sala | null;
  editando: boolean;
  onAbrir: (sala: Sala) => void;
  onMarcar: (pontos: PontoNaPlanta[]) => void;
  /** Salva a área ajustada; rejeita se o backend recusar. */
  onAjustar: (sala: Sala, pontos: PontoNaPlanta[]) => Promise<unknown>;
  /** Busca as plantas de novo: a URL assinada da imagem vem com elas. */
  onRecarregar: () => void;
}) {
  const refImagem = useRef<HTMLDivElement>(null);
  const arrasto = useRef<Arrasto | null>(null);
  const temporizador = useRef<number | null>(null);
  // A área em ajuste, mostrada no lugar da salva até o backend responder.
  const [ajuste, setAjuste] = useState<{ salaId: number; pontos: PontoNaPlanta[] } | null>(null);
  // A URL que não carregou (assinatura vencida, bucket fora da CSP, rede).
  // Tentar de novo limpa a falha e monta a imagem outra vez (`tentativa`):
  // sem R2 a URL nunca muda, e numa falha passageira a assinatura ainda vale.
  const [urlComFalha, setUrlComFalha] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(
    () => () => {
      if (temporizador.current !== null) window.clearTimeout(temporizador.current);
    },
    [],
  );

  if (urlComFalha === planta.imagem) {
    return (
      <div
        role="alert"
        className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-6 py-10 text-center text-sm text-destructive"
      >
        Não foi possível mostrar a imagem da planta {planta.nome}.
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setUrlComFalha(null);
            setTentativa((atual) => atual + 1);
            onRecarregar();
          }}
        >
          Tentar novamente
        </Button>
      </div>
    );
  }

  function pontoDo(evento: { clientX: number; clientY: number }): PontoNaPlanta {
    const caixa = refImagem.current?.getBoundingClientRect();
    if (!caixa || caixa.width === 0 || caixa.height === 0) return { x: 0, y: 0 };
    return {
      x: (evento.clientX - caixa.left) / caixa.width,
      y: (evento.clientY - caixa.top) / caixa.height,
    };
  }

  function tamanhoNaTela() {
    const caixa = refImagem.current?.getBoundingClientRect();
    return { largura: caixa?.width ?? 0, altura: caixa?.height ?? 0 };
  }

  function pontosDa(sala: Sala): PontoNaPlanta[] {
    if (ajuste?.salaId === sala.id) return ajuste.pontos;
    return sala.area?.pontos ?? [];
  }

  async function salvar(sala: Sala, pontos: PontoNaPlanta[]) {
    const problema = problemaNoContorno(pontos);
    if (problema) {
      toast.error(problema);
      setAjuste(null);
      return;
    }
    try {
      await onAjustar(sala, pontos);
    } finally {
      // Outro ajuste pode ter começado enquanto este salvava.
      setAjuste((atual) => (atual?.salaId === sala.id && atual.pontos === pontos ? null : atual));
    }
  }

  function comecarArrasto(evento: React.PointerEvent, sala: Sala, canto: number | null) {
    if (evento.button !== 0) return;
    evento.stopPropagation();
    evento.currentTarget.setPointerCapture?.(evento.pointerId);
    arrasto.current = {
      salaId: sala.id,
      canto,
      inicio: pontoDo(evento),
      pontosIniciais: pontosDa(sala),
      pontos: null,
    };
  }

  function aoMoverArrasto(evento: React.PointerEvent) {
    const atual = arrasto.current;
    if (!atual) return;
    const ponto = pontoDo(evento);
    const pontos =
      atual.canto === null
        ? moverPoligono(atual.pontosIniciais, ponto.x - atual.inicio.x, ponto.y - atual.inicio.y)
        : moverCanto(atual.pontosIniciais, atual.canto, ponto);
    atual.pontos = pontos;
    setAjuste({ salaId: atual.salaId, pontos });
  }

  function aoSoltarArrasto() {
    const atual = arrasto.current;
    arrasto.current = null;
    if (!atual) return;
    const sala = salas.find((item) => item.id === atual.salaId);
    if (!atual.pontos || !sala) {
      setAjuste(null);
      return;
    }
    void salvar(sala, atual.pontos);
  }

  function aoTeclarNoCanto(evento: React.KeyboardEvent, sala: Sala, indice: number) {
    const passo = passoDaSeta(evento);
    if (!passo) return;
    evento.preventDefault();
    const pontos = pontosDa(sala);
    const novos = moverCanto(pontos, indice, {
      x: pontos[indice].x + passo.x,
      y: pontos[indice].y + passo.y,
    });
    setAjuste({ salaId: sala.id, pontos: novos });
    if (temporizador.current !== null) window.clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(() => {
      temporizador.current = null;
      void salvar(sala, novos);
    }, PAUSA_PARA_SALVAR_MS);
  }

  const ajustando = editando && !desenhando;

  return (
    <div className="scrollbar-discreta max-h-[70vh] overflow-auto rounded-lg border border-border bg-white">
      <div
        ref={refImagem}
        className="relative"
        style={{ width: `${zoom * 100}%` }}
        onPointerMove={aoMoverArrasto}
        onPointerUp={aoSoltarArrasto}
        onPointerCancel={() => {
          arrasto.current = null;
          setAjuste(null);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- URL assinada do R2, fora do otimizador do Next */}
        <img
          key={tentativa}
          src={planta.imagem}
          alt={`Planta: ${planta.nome}`}
          draggable={false}
          className="block w-full select-none"
          onError={() => setUrlComFalha(planta.imagem)}
        />
        <svg
          className="absolute inset-0 size-full overflow-visible"
          viewBox={`0 0 ${planta.largura} ${planta.altura}`}
          preserveAspectRatio="none"
        >
          {salas.map((sala) => {
            const pontos = pontosDa(sala);
            if (pontos.length < CANTOS_MINIMOS) return null;
            const situacao = sala.situacao ?? "sem_inspecao";
            return (
              <polygon
                key={sala.id}
                points={emCoordenadas(pontos, planta)}
                vectorEffect="non-scaling-stroke"
                role={editando ? undefined : "button"}
                tabIndex={editando ? undefined : 0}
                aria-label={
                  editando ? undefined : `${sala.nome}: ${ROTULO_SITUACAO_DA_SALA[situacao]}`
                }
                onClick={editando ? undefined : () => onAbrir(sala)}
                onKeyDown={
                  editando
                    ? undefined
                    : (evento) => {
                        if (evento.key === "Enter" || evento.key === " ") {
                          evento.preventDefault();
                          onAbrir(sala);
                        }
                      }
                }
                onPointerDown={ajustando ? (evento) => comecarArrasto(evento, sala, null) : undefined}
                className={cn(
                  "[stroke-width:2] outline-none transition-[stroke-width]",
                  COR_DA_SITUACAO[situacao].poligono,
                  editando
                    ? "[stroke-dasharray:6_4]"
                    : "cursor-pointer hover:[stroke-width:3] focus-visible:stroke-secondary focus-visible:[stroke-width:4]",
                  ajustando && "cursor-move touch-none",
                  desenhando?.id === sala.id && "opacity-30",
                )}
              />
            );
          })}
        </svg>
        {salas.map((sala) => {
          const pontos = pontosDa(sala);
          if (pontos.length < CANTOS_MINIMOS) return null;
          return (
            <span
              key={sala.id}
              aria-hidden
              style={emPorcento(pontoDoRotulo(pontos))}
              className={cn(
                "pointer-events-none absolute max-w-32 -translate-1/2 truncate rounded bg-white/85 px-1 text-[11px] leading-tight font-semibold text-slate-800",
                desenhando?.id === sala.id && "opacity-30",
              )}
            >
              {sala.nome}
            </span>
          );
        })}
        {ajustando &&
          salas.map((sala) =>
            pontosDa(sala).map((canto, indice) => (
              <button
                key={`${sala.id}-${indice}`}
                type="button"
                aria-label={`Canto ${indice + 1} de ${sala.nome}: mova com as setas`}
                style={emPorcento(canto)}
                onPointerDown={(evento) => comecarArrasto(evento, sala, indice)}
                onKeyDown={(evento) => aoTeclarNoCanto(evento, sala, indice)}
                className="absolute size-3.5 -translate-1/2 cursor-grab touch-none rounded-full border-2 border-white bg-secondary shadow outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-1 active:cursor-grabbing pointer-coarse:size-6"
              />
            )),
          )}
        {desenhando && (
          <CamadaDeMarcacao
            key={desenhando.id}
            sala={desenhando}
            planta={planta}
            pontoDo={pontoDo}
            tamanhoNaTela={tamanhoNaTela}
            onMarcar={onMarcar}
          />
        )}
      </div>
    </div>
  );
}
