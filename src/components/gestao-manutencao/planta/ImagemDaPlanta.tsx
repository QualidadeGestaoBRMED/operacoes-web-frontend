"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ROTULO_SITUACAO_DA_SALA, ROTULO_SITUACAO_SALA } from "@/lib/gestaoManutencao";
import {
  CANTOS_MAXIMOS,
  areaDoPoligono,
  CANTOS_MINIMOS,
  moverCanto,
  moverPoligono,
  pontoDoRotulo,
  pontoNaImagem,
  problemaNoContorno,
  retanguloEntrePontos,
  tamanhoQueCabe,
} from "@/lib/poligono";
import { cn } from "@/lib/utils";
import type {
  PlantaUnidade,
  PontoNaPlanta,
  Sala,
  SituacaoSalaDaRonda,
} from "@/types/gestaoManutencao";
import { COR_DA_SITUACAO, MarcaAtencao } from "./SeloSituacaoDaSala";

// Distância, em px na tela, que separa um clique de um arraste e que conta
// como "no primeiro canto" para fechar o contorno.
const ARRASTE_MINIMO_PX = 6;
const PERTO_DO_PRIMEIRO_PX = 14;
// No toque o dedo cobre mais que o ponteiro do mouse.
const PERTO_DO_PRIMEIRO_NO_TOQUE_PX = 24;
// Passo das setas: 1% da imagem; com Shift, 5%.
const PASSO_DO_TECLADO = 0.01;
const PASSO_LARGO_DO_TECLADO = 0.05;
// Ajuste pelo teclado: salva depois de uma pausa nas setas, não a cada tecla.
const PAUSA_PARA_SALVAR_MS = 600;
export const ZOOM_MINIMO = 1;
/** Folga em volta da planta na moldura, em px (`m-2`); a lista ao lado acompanha. */
export const FOLGA_DA_PLANTA = 8;
export const ZOOM_MAXIMO = 3;

/**
 * O ponto da planta que fica parado na tela quando o zoom muda: a fração
 * da imagem (`fx`, `fy`) sob a posição (`mx`, `my`) na moldura.
 */
type Ancora = { fx: number; fy: number; mx: number; my: number };

// Selo da ronda em andamento, por cima da cor da situação geral.
const SELO_DA_RONDA: Partial<Record<SituacaoSalaDaRonda, string>> = {
  em_inspecao: "bg-secondary text-white",
  finalizada: "bg-emerald-700 text-white",
};
const SELO_DA_RONDA_PADRAO = "bg-white text-slate-700 ring-1 ring-slate-300";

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
  emPinca,
  onMarcar,
}: {
  sala: Sala;
  planta: PlantaUnidade;
  pontoDo: (evento: { clientX: number; clientY: number }) => PontoNaPlanta;
  tamanhoNaTela: () => { largura: number; altura: number };
  /** Dois dedos na tela: o toque é zoom, não canto. */
  emPinca: () => boolean;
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
  const pressionado = useRef<{
    ponto: PontoNaPlanta;
    x: number;
    y: number;
    pelo: string;
  } | null>(null);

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
    if (emPinca()) {
      setRetangulo(null);
      return;
    }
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
      distanciaPx(ponto, primeiro) <=
        (inicio.pelo === "mouse" ? PERTO_DO_PRIMEIRO_PX : PERTO_DO_PRIMEIRO_NO_TOQUE_PX)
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
        // Botão direito (menu do navegador) não marca canto.
        if (evento.button !== 0) return;
        evento.currentTarget.setPointerCapture?.(evento.pointerId);
        pressionado.current = {
          ponto: pontoDo(evento),
          x: evento.clientX,
          y: evento.clientY,
          pelo: evento.pointerType,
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
          !emPinca() &&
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

// Tamanho máximo do balão com o nome (`max-w-56` mais o afastamento do
// ponteiro) e a altura dele, em px: abaixo disso até a borda, abre para o
// outro lado.
const LARGURA_DO_BALAO_PX = 236;
const ALTURA_DO_BALAO_PX = 80;

/**
 * Para que lado o balão abre a partir do ponto: para a esquerda ou para
 * cima quando não cabe até a borda da planta. Sem o tamanho na tela (antes
 * da primeira medida), pela posição relativa.
 */
export function ladoDoBalao(
  ponto: PontoNaPlanta,
  tamanho: { largura: number; altura: number } | null,
): { esquerda: boolean; acima: boolean } {
  if (!tamanho) return { esquerda: ponto.x > 0.7, acima: ponto.y > 0.8 };
  return {
    esquerda: (1 - ponto.x) * tamanho.largura < LARGURA_DO_BALAO_PX,
    acima: (1 - ponto.y) * tamanho.altura < ALTURA_DO_BALAO_PX,
  };
}

/**
 * Nome e situação da sala apontada, junto do ponteiro (ou sob o rótulo dela,
 * no foco do teclado): mostra que a área é clicável. Perto da borda direita
 * ou de baixo, abre para o outro lado, para não ser cortado. Só visual: o
 * polígono já diz o mesmo ao leitor de tela.
 */
function NomeDaSalaApontada({
  apontada,
  salas,
  pontosDa,
  tamanho,
}: {
  apontada: { salaId: number; ponto: PontoNaPlanta | null } | null;
  salas: Sala[];
  pontosDa: (sala: Sala) => PontoNaPlanta[];
  /** A planta na tela, em px. */
  tamanho: { largura: number; altura: number } | null;
}) {
  const sala = apontada ? salas.find((item) => item.id === apontada.salaId) : undefined;
  if (!apontada || !sala) return null;
  const pontos = pontosDa(sala);
  if (pontos.length < CANTOS_MINIMOS) return null;
  const doTeclado = apontada.ponto === null;
  const ponto = apontada.ponto ?? pontoDoRotulo(pontos);
  const situacao = sala.situacao ?? "sem_inspecao";
  const lado = ladoDoBalao(ponto, tamanho);
  return (
    <span
      aria-hidden
      data-testid="nome-da-sala-apontada"
      style={emPorcento(ponto)}
      className={cn(
        "pointer-events-none absolute z-10 flex w-max max-w-56 flex-col gap-0.5 rounded-md bg-slate-900/95 px-2.5 py-1.5 text-[12px] leading-tight text-white shadow-lg",
        lado.esquerda ? "-translate-x-[calc(100%+12px)]" : "translate-x-3",
        doTeclado
          ? "-translate-x-1/2 translate-y-4"
          : lado.acima
            ? "-translate-y-[calc(100%+12px)]"
            : "translate-y-3",
      )}
    >
      <span className="truncate text-[13px] font-semibold">{sala.nome}</span>
      <span className="text-white/80">{ROTULO_SITUACAO_DA_SALA[situacao]}</span>
      <span className="text-white/60">{doTeclado ? "Enter para ver os detalhes" : "Clique para ver os detalhes"}</span>
    </span>
  );
}

/**
 * A imagem da planta com as salas por cima, cada uma no polígono dela
 * (coordenadas relativas, 0 a 1), pintada pela situação; o clique vale só
 * dentro da área. Em 100%, a planta inteira cabe na moldura, que ocupa o
 * espaço livre da página; no zoom (botões ou pinça com dois dedos), a
 * planta é arrastada pela rolagem, pelo mouse ou pelos dedos. Em Editar
 * planta, arrastar um canto move só ele e arrastar o meio move a área
 * inteira, salvando ao soltar; pelo teclado, Tab passa pelos cantos e as
 * setas os movem. No celular, editando, um dedo ajusta e dois dedos dão
 * zoom e arrastam a planta.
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
  onZoom,
  onRecarregar,
  salasDaRonda = {},
  posicoes = {},
  destacada = null,
  onAlturaNaTela,
  centralizada = false,
}: {
  planta: PlantaUnidade;
  salas: Sala[];
  /** Número de cada sala no roteiro da ronda (STC-1111), pelo id da sala. */
  posicoes?: Record<number, number>;
  /** Situação de cada sala na ronda em andamento, pelo id da sala. */
  salasDaRonda?: Record<number, SituacaoSalaDaRonda>;
  /** Sala em destaque (a apontada na lista do Editar planta). */
  destacada?: number | null;
  /** Altura que a planta ocupa na tela (a lista ao lado acompanha). */
  onAlturaNaTela?: (altura: number | null) => void;
  /**
   * No meio da moldura também na altura (planta expandida: a planta deitada
   * no celular não fica colada no topo). As margens automáticas viram zero
   * quando a planta passa da moldura: com zoom, nada fica fora do alcance.
   */
  centralizada?: boolean;
  zoom: number;
  /** Zoom pela pinça, entre `ZOOM_MINIMO` e `ZOOM_MAXIMO`. */
  onZoom: (zoom: number) => void;
  desenhando: Sala | null;
  editando: boolean;
  onAbrir: (sala: Sala) => void;
  onMarcar: (pontos: PontoNaPlanta[]) => void;
  /** Salva a área ajustada; rejeita se o backend recusar. */
  onAjustar: (sala: Sala, pontos: PontoNaPlanta[]) => Promise<unknown>;
  /** Busca as plantas de novo: a URL assinada da imagem vem com elas. */
  /** Busca as URLs da planta de novo; resolve quando elas chegam. */
  onRecarregar: () => void | Promise<void>;
}) {
  const refImagem = useRef<HTMLDivElement>(null);
  const arrasto = useRef<Arrasto | null>(null);
  const temporizador = useRef<number | null>(null);
  // Ajuste pelo teclado esperando a pausa para salvar.
  const pendente = useRef<{ sala: Sala; pontos: PontoNaPlanta[] } | null>(null);
  const salvarAgora = useRef<(sala: Sala, pontos: PontoNaPlanta[]) => void>(() => {});
  // A área em ajuste, mostrada no lugar da salva até o backend responder.
  const [ajuste, setAjuste] = useState<{ salaId: number; pontos: PontoNaPlanta[] } | null>(null);
  // A URL que não carregou (assinatura vencida, bucket fora da CSP, rede).
  // Tentar de novo limpa a falha e monta a imagem outra vez (`tentativa`):
  // sem R2 a URL nunca muda, e numa falha passageira a assinatura ainda vale.
  const [urlComFalha, setUrlComFalha] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);
  // A primeira falha de cada planta busca as URLs de novo sozinha, sem aviso:
  // a assinatura vence em 1 hora e a lista não é buscada na volta à aba
  // (STC-1177), então trocar de andar depois de muito tempo cairia na URL
  // vencida. Só a segunda falha seguida mostra o erro; a imagem que carrega
  // libera a próxima renovação.
  const renovouSozinha = useRef<number | null>(null);
  // O mesmo para o SVG, que vem do mesmo R2 com o mesmo prazo: a primeira
  // falha busca as URLs de novo (se a imagem já não buscou), e a falha
  // seguida deixa a planta só com a imagem.
  const svgRenovouSozinho = useRef<number | null>(null);
  // Cada vez que o andar muda, a planta ganha de novo a renovação: a marca
  // de uma falha antiga não pode levar direto ao aviso na volta a ela.
  useEffect(() => {
    renovouSozinha.current = null;
    svgRenovouSozinho.current = null;
  }, [planta.id]);
  // Busca as URLs da planta de novo; uma falha dessa busca (sem rede) não
  // vira erro solto: a imagem falha de novo e mostra o aviso.
  function buscarUrlsDeNovo() {
    return Promise.resolve(onRecarregar()).catch(() => {});
  }
  // O SVG que não carregou: a planta fica só com a imagem, sem aviso.
  const [svgComFalha, setSvgComFalha] = useState<string | null>(null);
  // O SVG já carregado: até lá ele fica invisível e a imagem aparece.
  const [svgCarregado, setSvgCarregado] = useState<string | null>(null);
  // Sala sob o mouse (com o ponto do ponteiro) ou com foco do teclado (sem
  // ponto: o nome aparece sob o rótulo dela). Só fora da edição.
  const [apontada, setApontada] = useState<{ salaId: number; ponto: PontoNaPlanta | null } | null>(
    null,
  );
  // Ponteiro que acabou de pressionar uma sala: o toque também dá foco (o
  // `mousedown` de compatibilidade vem depois do `pointerup`), e esse foco
  // não liga o balão. Limpo no clique, que vem depois do foco.
  const ponteiroNaSala = useRef<string | null>(null);
  // A moldura com rolagem e o espaço livre dela; sem medida (antes da
  // primeira medição ou sem ResizeObserver), a planta ocupa a largura.
  const [moldura, setMoldura] = useState<HTMLDivElement | null>(null);
  const [espaco, setEspaco] = useState<{ largura: number; altura: number } | null>(null);
  const ancora = useRef<Ancora | null>(null);
  const pinca = useRef<{ distancia: number; zoom: number; fx: number; fy: number } | null>(null);
  const emPinca = useRef(false);
  const arrastePelaTela = useRef<{
    x: number;
    y: number;
    rolagemX: number;
    rolagemY: number;
    pointerId: number;
    moveu: boolean;
  } | null>(null);
  const engolirClique = useRef(false);
  const zoomAtual = useRef(zoom);
  zoomAtual.current = zoom;

  // Saindo da tela com um ajuste pelo teclado na espera: salva já.
  useEffect(
    () => () => {
      if (temporizador.current !== null) window.clearTimeout(temporizador.current);
      if (pendente.current) salvarAgora.current(pendente.current.sala, pendente.current.pontos);
    },
    [],
  );

  useEffect(() => {
    if (!moldura || typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(() => medirMoldura());
    observador.observe(moldura);
    return () => observador.disconnect();
    // medirMoldura lê a moldura na hora.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moldura]);

  // O espaço livre muda junto com a tela (a lista do Editar planta abrindo
  // ao lado, por exemplo): medido antes da pintura, para a planta e a lista
  // não aparecerem um frame no tamanho antigo. O ResizeObserver cobre o que
  // muda sem renderizar (a janela).
  function medirMoldura() {
    if (!moldura || typeof ResizeObserver === "undefined") return;
    const largura = moldura.clientWidth;
    const altura = moldura.clientHeight;
    // Aba escondida (as abas ficam montadas): sem medida, fica a anterior.
    if (largura === 0 || altura === 0) return;
    setEspaco((atual) =>
      atual?.largura === largura && atual.altura === altura ? atual : { largura, altura },
    );
  }
  useLayoutEffect(medirMoldura);

  // A fração da planta sob o ponto (mx, my) da moldura, com a imagem no
  // tamanho `medida` (o da última renderização, por padrão o atual).
  function ancoraEm(mx: number, my: number, medida = medidaDaImagem()): Ancora | null {
    if (!moldura || !medida || medida.largura === 0 || medida.altura === 0) return null;
    return {
      fx: (moldura.scrollLeft + mx - medida.esquerda) / medida.largura,
      fy: (moldura.scrollTop + my - medida.topo) / medida.altura,
      mx,
      my,
    };
  }

  function medidaDaImagem() {
    const conteudo = refImagem.current;
    if (!conteudo) return null;
    return {
      largura: conteudo.offsetWidth,
      altura: conteudo.offsetHeight,
      esquerda: conteudo.offsetLeft,
      topo: conteudo.offsetTop,
    };
  }

  function rolarPara(alvo: Ancora) {
    const medida = medidaDaImagem();
    if (!moldura || !medida) return;
    moldura.scrollLeft = alvo.fx * medida.largura + medida.esquerda - alvo.mx;
    moldura.scrollTop = alvo.fy * medida.altura + medida.topo - alvo.my;
  }

  // Depois de o zoom mudar, o ponto da âncora volta para o mesmo lugar da
  // tela: entre os dedos na pinça, o meio da moldura nos botões.
  const medidaAnterior = useRef<ReturnType<typeof medidaDaImagem>>(null);
  const zoomAnterior = useRef(zoom);
  useLayoutEffect(() => {
    if (zoomAnterior.current !== zoom && moldura) {
      const alvo =
        ancora.current ??
        ancoraEm(moldura.clientWidth / 2, moldura.clientHeight / 2, medidaAnterior.current);
      if (alvo) rolarPara(alvo);
    }
    zoomAnterior.current = zoom;
    ancora.current = null;
    medidaAnterior.current = medidaDaImagem();
  });

  // Pinça com dois dedos: zoom contínuo, preso ao ponto entre os dedos (que
  // também arrasta a planta). Escuta de toque não passiva, para o navegador
  // não dar zoom na página inteira.
  useEffect(() => {
    if (!moldura) return;
    function distanciaEMeio(evento: TouchEvent) {
      const [a, b] = [evento.touches[0], evento.touches[1]];
      const caixa = moldura!.getBoundingClientRect();
      return {
        distancia: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        mx: (a.clientX + b.clientX) / 2 - caixa.left,
        my: (a.clientY + b.clientY) / 2 - caixa.top,
      };
    }
    function aoTocar(evento: TouchEvent) {
      if (evento.touches.length !== 2) return;
      evento.preventDefault();
      emPinca.current = true;
      arrasto.current = null;
      setAjuste(null);
      const { distancia, mx, my } = distanciaEMeio(evento);
      const fixo = ancoraEm(mx, my);
      pinca.current = fixo ? { distancia, zoom: zoomAtual.current, fx: fixo.fx, fy: fixo.fy } : null;
    }
    function aoMover(evento: TouchEvent) {
      if (evento.touches.length !== 2 || !pinca.current) return;
      evento.preventDefault();
      const { distancia, mx, my } = distanciaEMeio(evento);
      // O ponto da planta que estava entre os dedos segue entre eles.
      const alvo = { fx: pinca.current.fx, fy: pinca.current.fy, mx, my };
      const proximo =
        Math.round(
          Math.min(
            ZOOM_MAXIMO,
            Math.max(ZOOM_MINIMO, (pinca.current.zoom * distancia) / pinca.current.distancia),
          ) * 100,
        ) / 100;
      if (proximo !== zoomAtual.current) {
        ancora.current = alvo;
        onZoom(proximo);
      } else {
        rolarPara(alvo);
      }
    }
    function aoSoltar(evento: TouchEvent) {
      if (evento.touches.length < 2) pinca.current = null;
      // O último dedo a sair ainda dispara o soltar do ponteiro: a camada de
      // marcação o ignora até a tela ficar sem dedos.
      if (evento.touches.length === 0) window.setTimeout(() => (emPinca.current = false), 0);
    }
    moldura.addEventListener("touchstart", aoTocar, { passive: false });
    moldura.addEventListener("touchmove", aoMover, { passive: false });
    moldura.addEventListener("touchend", aoSoltar);
    moldura.addEventListener("touchcancel", aoSoltar);
    return () => {
      moldura.removeEventListener("touchstart", aoTocar);
      moldura.removeEventListener("touchmove", aoMover);
      moldura.removeEventListener("touchend", aoSoltar);
      moldura.removeEventListener("touchcancel", aoSoltar);
    };
    // ancoraEm e rolarPara leem a moldura e a imagem na hora.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moldura, onZoom]);

  // Folga em volta da planta para as bolinhas dos cantos (metade delas
  // fica fora da imagem) caberem inteiras, e em pixels inteiros: uma fração
  // a mais faria a barra de rolagem aparecer em 100% e mudar o espaço medido.
  const cabe = espaco
    ? tamanhoQueCabe(
        { largura: espaco.largura - 2 * FOLGA_DA_PLANTA, altura: espaco.altura - 2 * FOLGA_DA_PLANTA },
        planta,
      )
    : null;
  const tamanho = cabe
    ? { largura: Math.floor(cabe.largura * zoom), altura: Math.floor(cabe.altura * zoom) }
    : null;

  // A caixa da planta na tela (sem o contorno de 1 px em volta): inteira
  // em 100%, a moldura toda quando o zoom passa dela.
  const alturaNaTela =
    tamanho && espaco && urlComFalha !== planta.imagem
      ? Math.min(tamanho.altura, espaco.altura - 2 * FOLGA_DA_PLANTA)
      : null;
  // Antes da pintura, como a medida: a lista ao lado acompanha no mesmo frame.
  useLayoutEffect(() => {
    onAlturaNaTela?.(alturaNaTela);
  }, [alturaNaTela, onAlturaNaTela]);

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
            void buscarUrlsDeNovo();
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

  salvarAgora.current = (sala, pontos) => void salvar(sala, pontos);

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
    if (temporizador.current !== null) window.clearTimeout(temporizador.current);
    // Passou para o canto de outra sala: a anterior salva já, sem se perder.
    if (pendente.current && pendente.current.sala.id !== sala.id) {
      void salvar(pendente.current.sala, pendente.current.pontos);
    }
    setAjuste({ salaId: sala.id, pontos: novos });
    pendente.current = { sala, pontos: novos };
    temporizador.current = window.setTimeout(() => {
      temporizador.current = null;
      pendente.current = null;
      void salvar(sala, novos);
    }, PAUSA_PARA_SALVAR_MS);
  }

  const ajustando = editando && !desenhando;
  // Da maior para a menor: uma sala dentro de outra (o banheiro da suíte)
  // fica por cima, clicável e com a cor e o nome à vista.
  const emOrdemDeDesenho = salas.toSorted(
    (a, b) => areaDoPoligono(pontosDa(b)) - areaDoPoligono(pontosDa(a)),
  );
  // Com zoom, arrastar com o mouse leva às partes da planta. O ponteiro só é
  // capturado depois que anda: um clique simples continua abrindo a sala.
  function aoPressionarNaMoldura(evento: React.PointerEvent<HTMLDivElement>) {
    // Arraste anterior que não gerou clique (soltou fora da janela): o
    // próximo clique vale.
    engolirClique.current = false;
    if (zoom <= ZOOM_MINIMO || desenhando || evento.pointerType !== "mouse" || evento.button !== 0)
      return;
    arrastePelaTela.current = {
      x: evento.clientX,
      y: evento.clientY,
      rolagemX: evento.currentTarget.scrollLeft,
      rolagemY: evento.currentTarget.scrollTop,
      pointerId: evento.pointerId,
      moveu: false,
    };
  }

  function aoMoverNaMoldura(evento: React.PointerEvent<HTMLDivElement>) {
    const atual = arrastePelaTela.current;
    if (!atual || arrasto.current) return;
    const dx = evento.clientX - atual.x;
    const dy = evento.clientY - atual.y;
    if (!atual.moveu && Math.hypot(dx, dy) <= ARRASTE_MINIMO_PX) return;
    if (!atual.moveu) {
      atual.moveu = true;
      evento.currentTarget.setPointerCapture?.(atual.pointerId);
    }
    evento.currentTarget.scrollLeft = atual.rolagemX - dx;
    evento.currentTarget.scrollTop = atual.rolagemY - dy;
  }

  function aoSoltarNaMoldura() {
    if (arrastePelaTela.current?.moveu) engolirClique.current = true;
    arrastePelaTela.current = null;
  }

  return (
    // A moldura ocupa a altura que sobra na tela; a rolagem fica num filho
    // absoluto, que não estica a página com a planta em zoom. A borda e o
    // fundo são da própria planta, no topo: sem faixa vazia em volta dela.
    <div className="relative min-h-[280px] flex-1 overflow-hidden">
      <div
        ref={setMoldura}
        data-testid="moldura-da-planta"
        className={cn(
          // Sem seleção de texto: arrastando a planta, a seleção rolava a
          // moldura para o lado do mouse e brigava com o arraste.
          "scrollbar-discreta absolute inset-0 flex overflow-auto select-none",
          zoom > ZOOM_MINIMO && !desenhando && "cursor-grab active:cursor-grabbing",
        )}
        onPointerDown={aoPressionarNaMoldura}
        onPointerMove={aoMoverNaMoldura}
        onPointerUp={aoSoltarNaMoldura}
        onPointerCancel={aoSoltarNaMoldura}
        onClickCapture={(evento) => {
          // O soltar de um arraste não abre a sala onde o mouse parou.
          if (engolirClique.current) {
            engolirClique.current = false;
            evento.stopPropagation();
            evento.preventDefault();
          }
        }}
      >
        <div
          ref={refImagem}
          // Contorno por `ring` (fora da caixa): borda mudaria o tamanho e
          // tiraria os cantos do lugar.
          // O que passar da folga (o nome de uma sala na borda) é cortado:
          // nada dela gera rolagem na moldura.
          className={cn(
            "relative m-2 mx-auto shrink-0 overflow-clip rounded-lg bg-white ring-1 ring-border [overflow-clip-margin:8px]",
            centralizada ? "my-auto" : "mb-auto",
          )}
          style={
            tamanho
              ? { width: tamanho.largura, height: tamanho.altura }
              : { width: `${zoom * 100}%` }
          }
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
            className="block size-full rounded-lg select-none"
            onLoad={() => {
              renovouSozinha.current = null;
            }}
            onError={() => {
              if (renovouSozinha.current === planta.id) {
                setUrlComFalha(planta.imagem);
                return;
              }
              renovouSozinha.current = planta.id;
              // Monta a imagem de novo só com as URLs novas: sem R2 a URL
              // não muda, e a nova tentativa é a mesma.
              void buscarUrlsDeNovo().then(() => setTentativa((atual) => atual + 1));
            }}
          />
          {/* A planta em vetor (do PDF), por cima da imagem e no mesmo tamanho:
              nítida em qualquer zoom. A imagem continua embaixo enquanto o
              SVG carrega, e fica sozinha se ele falhar. Como imagem, o SVG
              não executa nada. */}
          {planta.svg && svgComFalha !== planta.svg && (
            // eslint-disable-next-line @next/next/no-img-element -- URL assinada do R2, fora do otimizador do Next
            <img
              src={planta.svg}
              alt=""
              aria-hidden
              draggable={false}
              data-testid="planta-em-vetor"
              className={cn(
                "pointer-events-none absolute inset-0 block size-full rounded-lg bg-white select-none",
                svgCarregado !== planta.svg && "opacity-0",
              )}
              onLoad={() => {
                svgRenovouSozinho.current = null;
                setSvgCarregado(planta.svg ?? null);
              }}
              onError={() => {
                setSvgComFalha(planta.svg ?? null);
                if (svgRenovouSozinho.current === planta.id) return;
                svgRenovouSozinho.current = planta.id;
                // A imagem que também falhou já está buscando as URLs novas.
                if (renovouSozinha.current !== planta.id) void buscarUrlsDeNovo();
              }}
            />
          )}
          {/* Editando, o toque de um dedo é do ajuste: o celular não aplica
              `touch-action` num polígono, só no SVG inteiro. */}
          <svg
            className={cn("absolute inset-0 size-full overflow-visible", ajustando && "touch-none")}
            viewBox={`0 0 ${planta.largura} ${planta.altura}`}
            preserveAspectRatio="none"
          >
            {emOrdemDeDesenho.map((sala) => {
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
                    editando
                      ? undefined
                      : [
                          `${sala.nome}: ${ROTULO_SITUACAO_DA_SALA[situacao]}`,
                          salasDaRonda[sala.id] &&
                            `ronda de hoje: ${ROTULO_SITUACAO_SALA[salasDaRonda[sala.id]]}`,
                        ]
                          .filter(Boolean)
                          .join("; ")
                  }
                  onClick={
                    editando
                      ? undefined
                      : () => {
                          ponteiroNaSala.current = null;
                          onAbrir(sala);
                        }
                  }
                  onPointerMove={
                    editando
                      ? undefined
                      : (evento) => {
                          if (evento.pointerType !== "mouse") return;
                          setApontada({ salaId: sala.id, ponto: pontoDo(evento) });
                        }
                  }
                  onPointerLeave={
                    editando
                      ? undefined
                      : () => setApontada((atual) => (atual?.salaId === sala.id ? null : atual))
                  }
                  onFocus={
                    editando
                      ? undefined
                      : // O clique também dá foco: com o mouse já sobre a sala,
                        // o balão continua junto do ponteiro; no toque ou na
                        // caneta, não aparece (o toque abre a sala direto).
                        () => {
                          const ponteiro = ponteiroNaSala.current;
                          if (ponteiro !== null && ponteiro !== "mouse") return;
                          setApontada((atual) =>
                            atual?.salaId === sala.id && atual.ponto ? atual : { salaId: sala.id, ponto: null },
                          );
                        }
                  }
                  onBlur={
                    editando
                      ? undefined
                      : () => setApontada((atual) => (atual?.salaId === sala.id ? null : atual))
                  }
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
                  onPointerDown={
                    ajustando
                      ? (evento) => comecarArrasto(evento, sala, null)
                      : editando
                        ? undefined
                        : (evento) => {
                            ponteiroNaSala.current = evento.pointerType;
                          }
                  }
                  onPointerCancel={
                    editando
                      ? undefined
                      : () => {
                          ponteiroNaSala.current = null;
                        }
                  }
                  className={cn(
                    "[stroke-width:2] outline-none transition-[stroke-width]",
                    COR_DA_SITUACAO[situacao].poligono,
                    editando
                      ? "[stroke-dasharray:6_4]"
                      : "cursor-pointer focus-visible:stroke-secondary focus-visible:[stroke-width:4]",
                    !editando &&
                      apontada?.salaId === sala.id &&
                      cn(COR_DA_SITUACAO[situacao].destaque, "[stroke-width:3]"),
                    ajustando && "cursor-move touch-none",
                    desenhando?.id === sala.id && "opacity-30",
                    destacada === sala.id && "stroke-secondary [stroke-dasharray:none] [stroke-width:4]",
                  )}
                />
              );
            })}
          </svg>
          {emOrdemDeDesenho.map((sala) => {
            const pontos = pontosDa(sala);
            if (pontos.length < CANTOS_MINIMOS) return null;
            const naRonda = editando ? undefined : salasDaRonda[sala.id];
            return (
              <span
                key={sala.id}
                aria-hidden
                data-testid={`rotulo-${sala.id}`}
                style={emPorcento(pontoDoRotulo(pontos))}
                className={cn(
                  "pointer-events-none absolute flex max-w-44 -translate-1/2 flex-col items-center gap-0.5",
                  desenhando?.id === sala.id && "opacity-30",
                )}
              >
                {naRonda && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-[11px] leading-4 font-semibold whitespace-nowrap shadow-sm",
                      SELO_DA_RONDA[naRonda] ?? SELO_DA_RONDA_PADRAO,
                    )}
                  >
                    {ROTULO_SITUACAO_SALA[naRonda]}
                  </span>
                )}
                <span
                  className={cn(
                    "flex max-w-full items-center gap-0.5 rounded bg-white/85 px-1.5 py-px text-[13px] leading-tight font-semibold text-slate-800",
                    !editando && apontada?.salaId === sala.id && "bg-white shadow-sm ring-1 ring-slate-300",
                  )}
                >
                  {/* Não conforme tratado na hora, sem ocorrência aberta:
                      atenção. */}
                  {sala.situacao === "nao_conforme" && <MarcaAtencao />}
                  {posicoes[sala.id] !== undefined && (
                    <span
                      data-testid={`posicao-${sala.id}`}
                      className="mr-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold text-white tabular-nums"
                    >
                      {posicoes[sala.id]}
                    </span>
                  )}
                  <span className="truncate">{sala.nome}</span>
                </span>
              </span>
            );
          })}
          {!editando && (
            <NomeDaSalaApontada apontada={apontada} salas={salas} pontosDa={pontosDa} tamanho={tamanho} />
          )}
          {/* Os cantos numa lista só, na ordem das salas e não na do desenho:
              a ordem do desenho muda enquanto um canto é ajustado, e o botão
              com foco seria remontado (o foco cairia para o início). */}
          {ajustando &&
            salas.flatMap((sala) =>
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
              emPinca={() => emPinca.current}
              onMarcar={onMarcar}
            />
          )}
        </div>
      </div>
    </div>
  );
}
