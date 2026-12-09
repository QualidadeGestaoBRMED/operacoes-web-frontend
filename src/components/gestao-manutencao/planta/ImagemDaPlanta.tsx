"use client";

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ROTULO_SITUACAO_DA_SALA, ROTULO_SITUACAO_SALA } from "@/lib/gestaoManutencao";
import { areaDoPoligono, CANTOS_MINIMOS, pontoDoRotulo, tamanhoQueCabe } from "@/lib/poligono";
import { cn } from "@/lib/utils";
import type {
  PlantaUnidade,
  PontoNaPlanta,
  RotuloNaPlanta,
  Sala,
  SituacaoDaSala,
  SituacaoSalaDaRonda,
} from "@/types/gestaoManutencao";
import { COR_DA_SITUACAO, MarcaAtencao } from "./SeloSituacaoDaSala";

// Distância, em px na tela, que separa um clique de um arraste.
const ARRASTE_MINIMO_PX = 6;
// Passo das setas na mira do teclado: 1% da imagem; com Shift, 5%.
const PASSO_DA_MIRA = 0.01;
const PASSO_LARGO_DA_MIRA = 0.05;

/** Se o foco veio do teclado (Tab), e não de um clique. */
function focoDoTeclado(elemento: HTMLElement): boolean {
  try {
    return elemento.matches(":focus-visible");
  } catch {
    // Navegador sem `:focus-visible`: vale como teclado.
    return true;
  }
}

/** O ponto dentro da planta (0 a 1): o toque na borda arredondada, ou o
 * arredondamento do zoom, podem dar um pouco fora. */
function dentroDaPlanta(ponto: PontoNaPlanta): PontoNaPlanta {
  const limitar = (valor: number) => Math.round(Math.min(Math.max(valor, 0), 1) * 10000) / 10000;
  return { x: limitar(ponto.x), y: limitar(ponto.y) };
}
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

/** Os cantos em coordenadas do SVG (o tamanho da imagem em pixels). */
function emCoordenadas(pontos: PontoNaPlanta[], planta: PlantaUnidade): string {
  return pontos.map((p) => `${p.x * planta.largura},${p.y * planta.altura}`).join(" ");
}

/** Onde a sala está na planta: o centro do nome marcado (STC-1140) ou o
 * ponto do rótulo da área desenhada. Nula na sala sem marcação. */
function centroDaSala(sala: Sala): PontoNaPlanta | null {
  if (sala.rotulo) return { x: sala.rotulo.x, y: sala.rotulo.y };
  const pontos = sala.area?.pontos ?? [];
  return pontos.length >= CANTOS_MINIMOS ? pontoDoRotulo(pontos) : null;
}

/**
 * A área de toque invisível da sala marcada pelo nome, centrada no nome: no
 * mínimo 24 px com o mouse e 40 px no toque, para o nome pequeno (banheiro,
 * DML) ser fácil de acertar. Fica numa camada abaixo de todos os destaques:
 * tocar num destaque acerta sempre a sala dele, e a folga em volta fica com
 * a sala mais perto.
 */
function AreaDeToqueDaSala({
  sala,
  rotulo,
  onToque,
}: {
  sala: Sala;
  rotulo: RotuloNaPlanta;
  /** Recebe o ponto tocado: nas fileiras densas, as áreas se sobrepõem. */
  onToque: (sala: Sala, evento: React.MouseEvent) => void;
}) {
  return (
    <span
      aria-hidden
      data-testid={`toque-${sala.id}`}
      style={{
        left: `${rotulo.x * 100}%`,
        top: `${rotulo.y * 100}%`,
        width: `${rotulo.largura * 100}%`,
        height: `${rotulo.altura * 100}%`,
      }}
      className="absolute min-h-6 min-w-6 -translate-1/2 cursor-pointer pointer-coarse:min-h-10 pointer-coarse:min-w-10"
      onClick={(evento) => onToque(sala, evento)}
    />
  );
}

/**
 * Cobre o rótulo escrito no PDF embaixo da pílula da sala marcada pelo nome,
 * na cor do fundo da planta: o nome, o número no círculo e a linha da área
 * (`rotulo_inteiro`, STC-1257), ou só o nome quando a sala não tem ele.
 * Sem a máscara, o texto da planta aparece por baixo e em volta da pílula,
 * e o nome do cadastro fica duplicado com o da planta. Fica em % da planta,
 * então acompanha o zoom. Só existe quando a pílula mostra o nome; no ponto
 * colorido, o nome impresso é o que identifica a sala.
 */
function MascaraDoNomeNaPlanta({ sala, rotulo }: { sala: Sala; rotulo: RotuloNaPlanta }) {
  return (
    <span
      aria-hidden
      data-testid={`mascara-${sala.id}`}
      style={{
        left: `${rotulo.x * 100}%`,
        top: `${rotulo.y * 100}%`,
        width: `${rotulo.largura * 100}%`,
        height: `${rotulo.altura * 100}%`,
      }}
      className="pointer-events-none absolute -translate-1/2 bg-white"
    />
  );
}

// A pílula da sala marcada pelo nome, translúcida para não tapar a planta
// (paredes e portas aparecem através dela): a sala com problema continua
// saltando aos olhos pela cor; a sem inspeção, que é a maioria, fica quase
// só o texto. Apontada (mouse, toque ou foco) ou em destaque, fica sólida
// (PILULA_SOLIDA). O texto fica sempre com a cor cheia, para ler.
// O ponto da sala sem espaço para o nome: a mesma cor, com borda forte, para
// não se confundir com os símbolos da própria planta.
const PONTO_DA_SITUACAO: Record<SituacaoDaSala, string> = {
  ocorrencia_aberta: "border-red-700 bg-red-400",
  nao_conforme: "border-amber-700 bg-amber-400",
  conforme: "border-emerald-700 bg-emerald-400",
  sem_inspecao: "border-slate-600 bg-slate-300",
};

const PILULA_DA_SITUACAO: Record<SituacaoDaSala, string> = {
  ocorrencia_aberta: "border-red-600/70 bg-red-300/60",
  nao_conforme: "border-amber-600/70 bg-amber-300/60",
  conforme: "border-emerald-600/60 bg-emerald-200/50",
  sem_inspecao: "border-slate-400/40 bg-white/45",
};

const PILULA_SOLIDA: Record<SituacaoDaSala, string> = {
  ocorrencia_aberta: "border-red-600 bg-red-300",
  nao_conforme: "border-amber-600 bg-amber-300",
  conforme: "border-emerald-600 bg-emerald-200",
  sem_inspecao: "border-slate-400 bg-white",
};

// A sala apontada cresce um pouco e ganha um halo translúcido na cor da situação:
// destaca sem trazer outra cor (o azul é da sala em destaque e do foco).
const ANEL_DA_SITUACAO: Record<SituacaoDaSala, string> = {
  ocorrencia_aberta: "ring-red-700/40",
  nao_conforme: "ring-amber-700/40",
  conforme: "ring-emerald-700/40",
  sem_inspecao: "ring-slate-600/40",
};

const SEM_POSICOES: Record<number, number> = {};

type Apontada = { salaId: number; ponto: PontoNaPlanta | null };

type InteracaoDaSala = Pick<
  React.ComponentProps<"button">,
  | "onClick"
  | "onPointerDown"
  | "onPointerCancel"
  | "onPointerMove"
  | "onPointerLeave"
  | "onFocus"
  | "onBlur"
>;

// Medidas da pílula, estimadas sem medir o texto: a letra de 11 px ocupa
// cerca de 6,4 px; mais a folga dos lados e o número no roteiro.
const LARGURA_DA_LETRA_PX = 6.4;
const FOLGA_DA_PILULA_PX = 16;
const LARGURA_DO_NUMERO_PX = 20;
const ALTURA_DA_LINHA_PX = 13;
const FOLGA_VERTICAL_PX = 10;
const LINHAS_MAXIMAS = 3;
// Espaço entre duas pílulas vizinhas.
const ENTRE_PILULAS_PX = 4;
// Largura máxima de uma pílula: a vizinha mais longe que isso não limita.
const LARGURA_MAXIMA_DA_PILULA_PX = 200;

function larguraDoTexto(texto: string): number {
  return texto.length * LARGURA_DA_LETRA_PX;
}

/** O nome quebrado nas palavras para caber em `largura` px de texto; a
 * palavra que não cabe sozinha é abreviada com ponto ("COMPLEM."). Nulo se
 * passar de `LINHAS_MAXIMAS` ou se a abreviação ficar curta demais. */
function linhasDoNome(nome: string, largura: number): string[] | null {
  const letras = Math.floor(largura / LARGURA_DA_LETRA_PX);
  const linhas: string[] = [];
  for (const inteira of nome.split(/\s+/).filter(Boolean)) {
    let palavra = inteira;
    if (palavra.length > letras) {
      // Pelo menos 4 letras antes do ponto ("CLÍN.", não "CLÍ."): menos que
      // isso, adivinha-se mais do que se lê, e fica o ponto colorido.
      if (letras < 5) return null;
      palavra = `${palavra.slice(0, letras - 1)}.`;
    }
    const ultima = linhas[linhas.length - 1];
    if (ultima !== undefined && (ultima + " " + palavra).length <= letras) {
      linhas[linhas.length - 1] = `${ultima} ${palavra}`;
    } else {
      linhas.push(palavra);
    }
  }
  return linhas.length > 0 && linhas.length <= LINHAS_MAXIMAS ? linhas : null;
}

type CaixaDaPilula = { id: number; x: number; y: number; largura: number; altura: number };

function seTocam(a: CaixaDaPilula, b: CaixaDaPilula): boolean {
  return (
    Math.abs(a.x - b.x) < (a.largura + b.largura) / 2 + ENTRE_PILULAS_PX &&
    Math.abs(a.y - b.y) < (a.altura + b.altura) / 2 + ENTRE_PILULAS_PX
  );
}

/**
 * O nome de cada sala marcada pelo nome na pílula, em linhas, com a planta
 * no tamanho da tela: numa linha quando há espaço; quebrado nas palavras
 * (até 3 linhas) na largura que sobra até as vizinhas, nas salas estreitas
 * das fileiras; sem espaço nenhum, a sala fica fora do mapa (ponto
 * colorido). Nenhuma pílula toca outra. Sem a medida da tela, todas numa
 * linha.
 */
export function rotulosDasSalas(
  salas: Sala[],
  posicoes: Record<number, number>,
  tela: { largura: number; altura: number } | null,
): Map<number, string[]> {
  const marcadas = salas.filter((sala) => sala.rotulo);
  if (!tela) return new Map(marcadas.map((sala) => [sala.id, [sala.nome]]));
  const pontos = marcadas.map((sala) => ({
    sala,
    x: (sala.rotulo as RotuloNaPlanta).x * tela.largura,
    y: (sala.rotulo as RotuloNaPlanta).y * tela.altura,
    numero: posicoes[sala.id] !== undefined ? LARGURA_DO_NUMERO_PX : 0,
  }));
  const linhasPorSala = new Map<number, string[]>();
  const caixas: CaixaDaPilula[] = [];
  for (const ponto of pontos) {
    // Para 1, 2 e 3 linhas: as vizinhas na mesma faixa de altura dividem o
    // espaço ao meio com esta (cada uma fica com a sua metade).
    for (let quantas = 1; quantas <= LINHAS_MAXIMAS; quantas++) {
      const altura = quantas * ALTURA_DA_LINHA_PX + FOLGA_VERTICAL_PX;
      const largura = Math.min(
        LARGURA_MAXIMA_DA_PILULA_PX,
        ...pontos
          .filter((outro) => outro !== ponto && Math.abs(outro.y - ponto.y) < altura + ENTRE_PILULAS_PX)
          .map((outro) => Math.abs(outro.x - ponto.x) - ENTRE_PILULAS_PX),
      );
      const texto = largura - FOLGA_DA_PILULA_PX - ponto.numero;
      const linhas =
        quantas === 1
          ? larguraDoTexto(ponto.sala.nome) <= texto
            ? [ponto.sala.nome]
            : null
          : linhasDoNome(ponto.sala.nome, texto);
      if (!linhas || linhas.length > quantas) continue;
      linhasPorSala.set(ponto.sala.id, linhas);
      caixas.push({
        id: ponto.sala.id,
        x: ponto.x,
        y: ponto.y,
        largura: Math.max(...linhas.map(larguraDoTexto)) + FOLGA_DA_PILULA_PX + ponto.numero,
        altura: linhas.length * ALTURA_DA_LINHA_PX + FOLGA_VERTICAL_PX,
      });
      break;
    }
  }
  // Garantia: duas pílulas que ainda se tocam (vizinhas na diagonal), a de
  // nome maior vira ponto.
  for (const caixa of caixas.toSorted((a, b) => b.largura * b.altura - a.largura * a.altura)) {
    if (!linhasPorSala.has(caixa.id)) continue;
    if (caixas.some((outra) => outra !== caixa && linhasPorSala.has(outra.id) && seTocam(caixa, outra))) {
      linhasPorSala.delete(caixa.id);
    }
  }
  return linhasPorSala;
}

/**
 * A sala marcada pelo nome (STC-1140): uma pílula sobre o nome escrito na
 * planta, na cor da situação, com o nome da sala em texto legível (tamanho
 * fixo na tela, como o rótulo da área), numa linha ou quebrado nas
 * palavras. O número no roteiro só com a ronda em andamento. Sem espaço
 * para o nome, fica o ponto colorido; o nome aparece no balão e com o zoom. A área de toque mínima fica em
 * `AreaDeToqueDaSala`, numa camada abaixo. Clicar abre o painel da sala.
 */
const AreaDeToqueDaSalaMemorizada = memo(AreaDeToqueDaSala);

/** A fração da imagem da planta sob o ponteiro. */
function pontoNaImagem(
  imagem: HTMLElement | null,
  evento: { clientX: number; clientY: number },
): PontoNaPlanta {
  const caixa = imagem?.getBoundingClientRect();
  if (!caixa || caixa.width === 0 || caixa.height === 0) return { x: 0, y: 0 };
  return {
    x: (evento.clientX - caixa.left) / caixa.width,
    y: (evento.clientY - caixa.top) / caixa.height,
  };
}

/** O que os eventos das salas leem e mudam: só refs e o setState, estáveis. */
type ControleDoApontar = {
  imagem: React.RefObject<HTMLDivElement | null>;
  apontada: React.RefObject<Apontada | null>;
  moverBalao: React.RefObject<((ponto: PontoNaPlanta) => void) | null>;
  ponteiroNaSala: React.RefObject<string | null>;
  abrir: React.RefObject<(sala: Sala) => void>;
  setApontada: React.Dispatch<React.SetStateAction<Apontada | null>>;
};

function apontarSalaComMouse(controle: ControleDoApontar, sala: Sala, evento: React.PointerEvent) {
  if (evento.pointerType !== "mouse") return;
  const ponto = pontoNaImagem(controle.imagem.current, evento);
  const atual = controle.apontada.current;
  const mover = controle.moverBalao.current;
  if (atual?.salaId === sala.id && atual.ponto && mover) mover(ponto);
  else controle.setApontada({ salaId: sala.id, ponto });
}

/**
 * Clique, teclado e balão da sala marcada pelo nome: os mesmos da área. Os
 * mesmos objetos a cada renderização, para a pílula memorizada não
 * re-renderizar com o mouse andando.
 */
function interacaoDaSala(controle: ControleDoApontar, sala: Sala): InteracaoDaSala {
  const { ponteiroNaSala, setApontada } = controle;
  return {
    onClick: () => {
      ponteiroNaSala.current = null;
      controle.abrir.current(sala);
    },
    onPointerDown: (evento) => {
      ponteiroNaSala.current = evento.pointerType;
    },
    onPointerCancel: () => {
      ponteiroNaSala.current = null;
    },
    onPointerMove: (evento) => apontarSalaComMouse(controle, sala, evento),
    onPointerLeave: () => setApontada((atual) => (atual?.salaId === sala.id ? null : atual)),
    onFocus: () => {
      const ponteiro = ponteiroNaSala.current;
      if (ponteiro !== null && ponteiro !== "mouse") return;
      setApontada((atual) =>
        atual?.salaId === sala.id && atual.ponto ? atual : { salaId: sala.id, ponto: null },
      );
    },
    onBlur: () => setApontada((atual) => (atual?.salaId === sala.id ? null : atual)),
  };
}

function SalaPeloNome({
  sala,
  rotulo,
  linhas,
  editando,
  marcando,
  destacada,
  apontada,
  naRonda,
  posicao,
  interacao,
}: {
  sala: Sala;
  rotulo: RotuloNaPlanta;
  /** O nome em linhas (`rotulosDasSalas`); nulo, o ponto colorido. */
  linhas: string[] | null;
  editando: boolean;
  /** A sala que está sendo marcada de novo: some, para não tapar o toque. */
  marcando: boolean;
  destacada: boolean;
  apontada: boolean;
  naRonda: SituacaoSalaDaRonda | undefined;
  posicao: number | undefined;
  interacao: InteracaoDaSala | undefined;
}) {
  const situacao = sala.situacao ?? "sem_inspecao";
  const legenda = [
    `${sala.nome}: ${ROTULO_SITUACAO_DA_SALA[situacao]}`,
    naRonda && `ronda de hoje: ${ROTULO_SITUACAO_SALA[naRonda]}`,
  ]
    .filter(Boolean)
    .join("; ");
  return (
    <>
      <button
        type="button"
        data-testid={`sala-pelo-nome-${sala.id}`}
        data-com-nome={linhas ? true : undefined}
        aria-label={editando ? undefined : legenda}
        // Em edição, sem foco e fora do Tab da planta expandida.
        disabled={editando}
        style={{ left: `${rotulo.x * 100}%`, top: `${rotulo.y * 100}%` }}
        className={cn(
          "absolute flex -translate-1/2 items-center gap-1 rounded-full border-2 text-slate-900 outline-none",
          linhas
            ? cn(
                "gap-1 px-1.5 py-[3px] text-[11px] font-semibold whitespace-nowrap",
                linhas.length > 1 ? "rounded-lg leading-[13px]" : "leading-none",
              )
            : "size-3",
          linhas
            ? (apontada || destacada ? PILULA_SOLIDA : PILULA_DA_SITUACAO)[situacao]
            : cn("shadow-sm", PONTO_DA_SITUACAO[situacao]),
          editando
            ? "pointer-events-none border-dashed"
            : "cursor-pointer motion-safe:transition-[scale,box-shadow,background-color,border-color] motion-safe:duration-[120ms] motion-safe:ease-out focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-1",
          apontada &&
            cn("z-10 shadow-md ring-3", linhas ? "scale-105" : "scale-115", ANEL_DA_SITUACAO[situacao]),
          destacada && "border-secondary ring-2 ring-secondary",
          marcando && "opacity-20",
        )}
        {...interacao}
      >
        {posicao !== undefined && (
          <span
            aria-hidden
            data-testid={`posicao-${sala.id}`}
            className={cn(
              "flex shrink-0 items-center justify-center rounded-full font-bold tabular-nums",
              linhas
                ? "size-4 bg-slate-800 text-[10px] text-white"
                : "hidden",
            )}
          >
            {posicao}
          </span>
        )}
        {linhas && (
          <span aria-hidden className="flex flex-col items-center text-center">
            {linhas.map((linha, indice) => (
              <span key={indice}>{linha}</span>
            ))}
          </span>
        )}
      </button>
      {(naRonda || sala.situacao === "nao_conforme") && (
        // O "!" e o selo da ronda, logo acima da pílula.
        <span
          aria-hidden
          style={{ left: `${rotulo.x * 100}%`, top: `${rotulo.y * 100}%` }}
          className={cn(
            "pointer-events-none absolute flex -translate-x-1/2 -translate-y-[calc(100%+14px)] items-center gap-0.5",
            marcando && "opacity-20",
          )}
        >
          {sala.situacao === "nao_conforme" && <MarcaAtencao />}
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
        </span>
      )}
    </>
  );
}

const SalaPeloNomeMemorizada = memo(SalaPeloNome);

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
  tamanho,
  mover,
}: {
  apontada: Apontada | null;
  salas: Sala[];
  /** A planta na tela, em px. */
  tamanho: { largura: number; altura: number } | null;
  /**
   * Preenchido aqui: move o balão com o mouse dentro da mesma sala sem
   * re-renderizar a planta inteira a cada movimento.
   */
  mover: React.RefObject<((ponto: PontoNaPlanta) => void) | null>;
}) {
  // O ponto movido vale só para a sala apontada quando ele foi movido.
  const [movido, setMovido] = useState<{ de: Apontada; ponto: PontoNaPlanta } | null>(null);
  const apontadaAgora = useRef(apontada);
  useLayoutEffect(() => {
    apontadaAgora.current = apontada;
  });
  useEffect(() => {
    mover.current = (ponto) => {
      const de = apontadaAgora.current;
      if (de) setMovido({ de, ponto });
    };
    return () => {
      mover.current = null;
    };
  }, [mover]);
  const sala = apontada ? salas.find((item) => item.id === apontada.salaId) : undefined;
  if (!apontada || !sala) return null;
  const centro = centroDaSala(sala);
  if (!centro) return null;
  const doTeclado = apontada.ponto === null;
  const ponto = (movido?.de === apontada ? movido.ponto : apontada.ponto) ?? centro;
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
 * A imagem da planta com as salas por cima, pintadas pela situação: a
 * sala marcada pelo nome (STC-1140) num destaque sobre o nome escrito, e a
 * marcada antes por área no polígono dela (coordenadas relativas, 0 a 1),
 * até ser marcada de novo. Em 100%, a planta inteira cabe na moldura, que
 * ocupa o espaço livre da página; no zoom (botões ou pinça com dois dedos),
 * a planta é arrastada pela rolagem, pelo mouse ou pelos dedos. Em Editar
 * planta, marcando uma sala, o toque na planta vai para `onMarcar`.
 */
export function ImagemDaPlanta({
  planta,
  salas,
  zoom,
  desenhando,
  editando,
  onAbrir,
  onMarcar,
  onZoom,
  onRecarregar,
  salasDaRonda = {},
  posicoes = SEM_POSICOES,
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
  /** O toque na planta marcando a sala `desenhando` pelo nome (STC-1140). */
  onMarcar: (ponto: PontoNaPlanta) => void;
  /** Busca as plantas de novo: a URL assinada da imagem vem com elas. */
  /** Busca as URLs da planta de novo; resolve quando elas chegam. */
  onRecarregar: () => void | Promise<void>;
}) {
  const refImagem = useRef<HTMLDivElement>(null);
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
  // A mira do teclado na marcação: aparece com o foco do teclado na camada
  // do toque e recomeça a cada sala marcada.
  const [mira, setMira] = useState<PontoNaPlanta | null>(null);
  const [marcandoAntes, setMarcandoAntes] = useState(desenhando);
  if (desenhando !== marcandoAntes) {
    setMarcandoAntes(desenhando);
    setMira(null);
  }
  const [apontada, setApontada] = useState<Apontada | null>(
    null,
  );
  // A apontada da última renderização, para o mouse saber se continua na
  // mesma sala; e o que move o balão (preenchido por NomeDaSalaApontada).
  // Atualizada no commit: um render descartado não vale.
  const apontadaAgora = useRef(apontada);
  useLayoutEffect(() => {
    apontadaAgora.current = apontada;
  });
  const moverBalao = useRef<((ponto: PontoNaPlanta) => void) | null>(null);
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
  // Pelo tamanho da caixa, com as barras de rolagem: medida pelo espaço
  // de dentro (`clientWidth`), a barra que aparece no zoom encolhia o
  // espaço, a planta era recalculada menor, a barra sumia e a medida voltava,
  // sem parar ("Maximum update depth exceeded" na planta expandida a 150%).
  function medirMoldura() {
    if (!moldura || typeof ResizeObserver === "undefined") return;
    const largura = moldura.offsetWidth;
    const altura = moldura.offsetHeight;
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
  // O mesmo objeto enquanto a medida não muda: os rótulos das salas são
  // memorizados por ele.
  const larguraDaImagem = cabe ? Math.floor(cabe.largura * zoom) : null;
  const alturaDaImagem = cabe ? Math.floor(cabe.altura * zoom) : null;
  const tamanho = useMemo(
    () =>
      larguraDaImagem !== null && alturaDaImagem !== null
        ? { largura: larguraDaImagem, altura: alturaDaImagem }
        : null,
    [larguraDaImagem, alturaDaImagem],
  );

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

  // As salas marcadas pelo nome que têm espaço para mostrar o nome.
  // O número no roteiro só com a ronda em andamento: fora dela, ele não diz
  // nada a quem olha a planta e tomava o lugar do nome.
  const rondaAoVivo = Object.keys(salasDaRonda).length > 0;
  const posicoesNaTela = rondaAoVivo ? posicoes : SEM_POSICOES;
  // Memorizado: o mouse sobre a planta re-renderiza a cada movimento.
  const rotulos = useMemo(
    () => rotulosDasSalas(salas, posicoesNaTela, tamanho),
    [salas, posicoesNaTela, tamanho],
  );

  // Os eventos de cada sala, os mesmos enquanto as salas não mudam: com o
  // mouse passando de uma sala a outra, só as duas re-renderizam.
  const onAbrirAgora = useRef(onAbrir);
  useLayoutEffect(() => {
    onAbrirAgora.current = onAbrir;
  });
  const controleDoApontar = useMemo<ControleDoApontar>(
    () => ({
      imagem: refImagem,
      apontada: apontadaAgora,
      moverBalao,
      ponteiroNaSala,
      abrir: onAbrirAgora,
      setApontada,
    }),
    [],
  );
  // Nas fileiras densas (salas de exame lado a lado), as áreas de toque de
  // 40 px se sobrepõem no celular, e o toque ficaria com a sala desenhada por
  // último. A área abre a sala com o nome mais perto do ponto tocado.
  const salasAgora = useRef(salas);
  useLayoutEffect(() => {
    salasAgora.current = salas;
  });
  const tocarArea = useMemo(
    () => (sala: Sala, evento: React.MouseEvent) => {
      const caixa = refImagem.current?.getBoundingClientRect();
      let escolhida = sala;
      if (caixa && caixa.width > 0 && caixa.height > 0) {
        let menor = Number.POSITIVE_INFINITY;
        for (const outra of salasAgora.current) {
          if (!outra.rotulo) continue;
          const dx = caixa.left + outra.rotulo.x * caixa.width - evento.clientX;
          const dy = caixa.top + outra.rotulo.y * caixa.height - evento.clientY;
          const distancia = dx * dx + dy * dy;
          if (distancia < menor) {
            menor = distancia;
            escolhida = outra;
          }
        }
      }
      onAbrirAgora.current(escolhida);
    },
    [],
  );
  const interacoes = useMemo(
    () => new Map(salas.map((sala) => [sala.id, interacaoDaSala(controleDoApontar, sala)])),
    [salas, controleDoApontar],
  );

  // Da maior para a menor: uma sala dentro de outra (o banheiro da suíte)
  // fica por cima, clicável e com a cor e o nome à vista.
  const emOrdemDeDesenho = useMemo(
    () =>
      salas.toSorted(
        (a, b) => areaDoPoligono(b.area?.pontos ?? []) - areaDoPoligono(a.area?.pontos ?? []),
      ),
    [salas],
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
            void buscarUrlsDeNovo();
          }}
        >
          Tentar novamente
        </Button>
      </div>
    );
  }

  function pontoDo(evento: { clientX: number; clientY: number }): PontoNaPlanta {
    return pontoNaImagem(refImagem.current, evento);
  }

  function pontosDa(sala: Sala): PontoNaPlanta[] {
    return sala.area?.pontos ?? [];
  }

  /** O centro da parte da planta à vista na moldura: com zoom, a mira do
   * teclado começa onde a pessoa está olhando. */
  function centroVisivel(): PontoNaPlanta {
    const imagem = refImagem.current?.getBoundingClientRect();
    const vista = moldura?.getBoundingClientRect();
    if (!imagem || !vista || imagem.width === 0 || imagem.height === 0) return { x: 0.5, y: 0.5 };
    const x = (Math.max(imagem.left, vista.left) + Math.min(imagem.right, vista.right)) / 2;
    const y = (Math.max(imagem.top, vista.top) + Math.min(imagem.bottom, vista.bottom)) / 2;
    return dentroDaPlanta(pontoDo({ clientX: x, clientY: y }));
  }

  // Mouse andando dentro da sala já apontada: só o balão se move; trocar
  // de sala re-renderiza o destaque (só as duas salas, memorizadas).
  function apontarComMouse(sala: Sala, evento: React.PointerEvent) {
    apontarSalaComMouse(controleDoApontar, sala, evento);
  }

  // Com zoom, arrastar com o mouse leva às partes da planta. O ponteiro só é
  // capturado depois que anda: um clique simples continua abrindo a sala.
  function aoPressionarNaMoldura(evento: React.PointerEvent<HTMLDivElement>) {
    // Arraste anterior que não gerou clique (soltou fora da janela): o
    // próximo clique vale.
    engolirClique.current = false;
    if (zoom <= ZOOM_MINIMO || evento.pointerType !== "mouse" || evento.button !== 0) return;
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
    if (!atual) return;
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
          zoom > ZOOM_MINIMO && "cursor-grab active:cursor-grabbing",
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
          {/* Logo acima da imagem e abaixo de tudo o que a tela desenha: a
              máscara cobre só o texto da planta, nunca a área ou o nome de
              outra sala. */}
          {salas.map((sala) =>
            sala.rotulo && rotulos.has(sala.id) && desenhando?.id !== sala.id ? (
              <MascaraDoNomeNaPlanta
                key={sala.id}
                sala={sala}
                rotulo={sala.rotulo_inteiro ?? sala.rotulo}
              />
            ) : null,
          )}
          <svg
            className="absolute inset-0 size-full overflow-visible"
            viewBox={`0 0 ${planta.largura} ${planta.altura}`}
            preserveAspectRatio="none"
          >
            {emOrdemDeDesenho.map((sala) => {
              const pontos = pontosDa(sala);
              // Marcada pelo nome, a sala é só a pílula, mesmo com área antiga.
              if (sala.rotulo || pontos.length < CANTOS_MINIMOS) return null;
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
                  onPointerMove={editando ? undefined : (evento) => apontarComMouse(sala, evento)}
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
                    editando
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
                    desenhando?.id === sala.id && "opacity-30",
                    destacada === sala.id && "stroke-secondary [stroke-dasharray:none] [stroke-width:4]",
                  )}
                />
              );
            })}
          </svg>
          {emOrdemDeDesenho.map((sala) => {
            const pontos = pontosDa(sala);
            if (sala.rotulo || pontos.length < CANTOS_MINIMOS) return null;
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
                  {posicoesNaTela[sala.id] !== undefined && (
                    <span
                      data-testid={`posicao-${sala.id}`}
                      className="mr-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold text-white tabular-nums"
                    >
                      {posicoesNaTela[sala.id]}
                    </span>
                  )}
                  <span className="truncate">{sala.nome}</span>
                </span>
              </span>
            );
          })}
          {!editando &&
            salas.map((sala) =>
              sala.rotulo ? (
                <AreaDeToqueDaSalaMemorizada
                  key={sala.id}
                  sala={sala}
                  rotulo={sala.rotulo}
                  onToque={tocarArea}
                />
              ) : null,
            )}
          {salas.map((sala) =>
            sala.rotulo ? (
              <SalaPeloNomeMemorizada
                key={sala.id}
                sala={sala}
                rotulo={sala.rotulo}
                linhas={rotulos.get(sala.id) ?? null}
                editando={editando}
                marcando={desenhando?.id === sala.id}
                destacada={destacada === sala.id}
                apontada={!editando && apontada?.salaId === sala.id}
                naRonda={editando ? undefined : salasDaRonda[sala.id]}
                posicao={posicoesNaTela[sala.id]}
                interacao={editando ? undefined : interacoes.get(sala.id)}
              />
            ) : null,
          )}
          {!editando && (
            <NomeDaSalaApontada apontada={apontada} salas={salas} tamanho={tamanho} mover={moverBalao} />
          )}
          {/* Em Editar planta, marcando uma sala: o toque no nome dela. */}
          {desenhando && (
            <button
              type="button"
              data-testid="camada-do-toque"
              aria-label={`Toque no nome de ${desenhando.nome} na planta. Pelo teclado, Enter mostra a mira, as setas a movem e Enter marca.`}
              className="absolute inset-0 z-20 cursor-crosshair rounded-lg bg-secondary/5 outline-none focus-visible:ring-2 focus-visible:ring-secondary"
              onClick={(evento) => {
                // O fim de uma pinça não marca a sala.
                if (emPinca.current) return;
                // Acionado sem posição (leitor de tela, ou foco que não
                // mostrou a mira): o primeiro aciona a mira no meio da parte
                // à vista, o seguinte marca nela.
                if (evento.detail === 0) {
                  if (mira) onMarcar(mira);
                  else setMira(centroVisivel());
                  return;
                }
                onMarcar(dentroDaPlanta(pontoDo(evento)));
              }}
              onFocus={(evento) => {
                // Só pelo teclado: o clique do mouse também dá foco à
                // camada, e a mira apareceria solta no meio da planta.
                if (!focoDoTeclado(evento.currentTarget)) return;
                setMira((atual) => atual ?? centroVisivel());
              }}
              onBlur={() => setMira(null)}
              onKeyDown={(evento) => {
                if (!mira) return;
                if (evento.key === "Enter" || evento.key === " ") {
                  evento.preventDefault();
                  onMarcar(mira);
                  return;
                }
                const passo = evento.shiftKey ? PASSO_LARGO_DA_MIRA : PASSO_DA_MIRA;
                const delta = {
                  ArrowLeft: { x: -passo, y: 0 },
                  ArrowRight: { x: passo, y: 0 },
                  ArrowUp: { x: 0, y: -passo },
                  ArrowDown: { x: 0, y: passo },
                }[evento.key];
                if (!delta) return;
                evento.preventDefault();
                setMira(dentroDaPlanta({ x: mira.x + delta.x, y: mira.y + delta.y }));
              }}
            />
          )}
          {desenhando && (
            <span role="status" className="sr-only" data-testid="posicao-da-mira">
              {mira
                ? `Mira a ${Math.round(mira.x * 100)}% da largura e ${Math.round(mira.y * 100)}% da altura da planta. Enter marca ${desenhando.nome} aí.`
                : ""}
            </span>
          )}
          {desenhando && mira && (
            // A mira do teclado: onde o Enter marca a sala.
            <span
              aria-hidden
              data-testid="mira-do-teclado"
              style={emPorcento(mira)}
              className="pointer-events-none absolute z-30 size-5 -translate-1/2 rounded-full border-2 border-secondary bg-secondary/20 shadow"
            />
          )}
        </div>
      </div>
    </div>
  );
}
