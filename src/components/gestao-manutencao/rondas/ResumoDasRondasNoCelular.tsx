"use client";

import type { ReactNode } from "react";
import { percentualLegivel } from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";

/** As situações de uma ronda encerrada, que somam o total do cumprimento. */
export type SituacaoEncerrada = "realizada" | "realizada_parcialmente" | "nao_realizada";

/** Os filtros rápidos do celular: um ligado por vez. */
export type FiltroRapido = SituacaoEncerrada | "hoje" | "duracao_suspeita" | "validacao";

export type ContagemDasEncerradas = Record<SituacaoEncerrada, number> & {
  /** Salas que ficaram sem inspeção nas parciais; nula para quem não gere. */
  salasNaoInspecionadas: number | null;
};

export type BotaoRapido = {
  valor: Exclude<FiltroRapido, SituacaoEncerrada>;
  numero: number;
  rotulo: string;
  legenda: string;
  cor: "azul" | "laranja" | "verde-agua";
};

const QUADROS: {
  valor: SituacaoEncerrada;
  singular: string;
  plural: string;
  barra: string;
  /** A barra com o quadro ligado: o cinza claro sumiria entre as apagadas. */
  barraLigada?: string;
  numero: string;
  frase: string;
}[] = [
  {
    valor: "realizada",
    singular: "realizada",
    plural: "realizadas",
    barra: "bg-secondary",
    numero: "text-foreground",
    frase: "Todas as salas inspecionadas",
  },
  {
    valor: "realizada_parcialmente",
    singular: "parcial",
    plural: "parciais",
    barra: "bg-secondary/40",
    numero: "text-foreground",
    frase: "Com sala que ficou para trás",
  },
  {
    valor: "nao_realizada",
    singular: "não realizada",
    plural: "não realizadas",
    barra: "bg-muted-foreground/20",
    barraLigada: "bg-muted-foreground/70",
    numero: "text-red-600",
    frase: "Só voltam a valer se remarcadas",
  },
];

const COR_DO_BOTAO: Record<BotaoRapido["cor"], string> = {
  azul: "text-cyan-700",
  laranja: "text-amber-700",
  "verde-agua": "text-secondary",
};

function Botao({
  ativo,
  onClick,
  descricao,
  children,
  className,
}: {
  ativo: boolean;
  onClick: () => void;
  descricao: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      aria-label={descricao}
      onClick={onClick}
      className={cn(
        "flex min-w-0 flex-col items-start rounded-lg border border-input bg-card px-3 py-2 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
        ativo && "border-primary bg-primary text-primary-foreground",
        className,
      )}
    >
      {children}
    </button>
  );
}

/**
 * O topo das Rondas no celular (STC-1214). O painel "Rondas encerradas" mostra
 * o cumprimento e de onde ele vem: realizadas, parciais e não realizadas são
 * partes do mesmo total, numa barra dividida. Sem cara de semáforo: a barra
 * fica no azul-petróleo do Atlas e em cinza, e o vermelho fica só no número
 * de não realizadas, que é o que pede ação. Os três quadros e os botões
 * embaixo (hoje, duração suspeita, validação) filtram a lista, um por vez;
 * tocar de novo volta para todas.
 *
 * Quem não gere a unidade escolhida não vê o cumprimento (como no
 * computador): o painel fica só com os quadros.
 */
export function ResumoDasRondasNoCelular({
  periodo,
  contagem,
  mostraCumprimento,
  botoes,
  ativo,
  onFiltrar,
}: {
  /** "27/11 a 11/12". */
  periodo: string;
  contagem: ContagemDasEncerradas;
  mostraCumprimento: boolean;
  /** Só os que têm o que mostrar: um botão vazio some. */
  botoes: BotaoRapido[];
  ativo: FiltroRapido | null;
  onFiltrar: (filtro: FiltroRapido) => void;
}) {
  const total = contagem.realizada + contagem.realizada_parcialmente + contagem.nao_realizada;
  const quadroAtivo = QUADROS.find((quadro) => quadro.valor === ativo) ?? null;
  const frase = quadroAtivo
    ? quadroAtivo.frase
    : mostraCumprimento && (contagem.salasNaoInspecionadas ?? 0) > 0
      ? (
          <>
            <strong className="font-semibold text-foreground">
              {contagem.salasNaoInspecionadas}{" "}
              {contagem.salasNaoInspecionadas === 1 ? "sala" : "salas"}
            </strong>{" "}
            {contagem.salasNaoInspecionadas === 1 ? "ficou" : "ficaram"} sem inspeção nas parciais
          </>
        )
      : null;

  return (
    <div className="flex flex-col gap-2">
      <section
        aria-label="Rondas encerradas"
        className="flex flex-col gap-2.5 rounded-lg border border-border bg-card p-3.5"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[13px] font-semibold text-foreground">Rondas encerradas</h2>
          <span className="text-[12px] text-muted-foreground tabular-nums">{periodo}</span>
        </div>

        {mostraCumprimento &&
          (total === 0 ? (
            <p className="text-[13px] text-muted-foreground">Nenhuma ronda encerrada no período.</p>
          ) : (
            <>
              <p className="flex flex-wrap items-baseline gap-x-1.5 text-[13px] text-muted-foreground">
                <span className="text-[26px] leading-none font-bold text-foreground tabular-nums">
                  {percentualLegivel(Math.round((contagem.realizada / total) * 1000) / 10)}
                </span>
                cumpridas · {contagem.realizada} de {total}{" "}
                {contagem.realizada === 1 ? "realizada" : "realizadas"} por completo
              </p>
              {/* A barra repete os quadros em proporção: o leitor de tela já
                  tem os números neles. */}
              <div aria-hidden className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
                {QUADROS.map((quadro) =>
                  contagem[quadro.valor] > 0 ? (
                    <span
                      key={quadro.valor}
                      className={cn(
                        "h-full transition-opacity",
                        quadroAtivo?.valor === quadro.valor
                          ? (quadro.barraLigada ?? quadro.barra)
                          : quadro.barra,
                        quadroAtivo && quadroAtivo.valor !== quadro.valor && "opacity-25",
                      )}
                      style={{ width: `${(contagem[quadro.valor] / total) * 100}%` }}
                    />
                  ) : null,
                )}
              </div>
            </>
          ))}

        <div role="group" aria-label="Filtrar pela situação" className="grid grid-cols-3 gap-1.5">
          {QUADROS.map((quadro) => {
            const numero = contagem[quadro.valor];
            const rotulo = numero === 1 ? quadro.singular : quadro.plural;
            const ligado = ativo === quadro.valor;
            return (
              <Botao
                key={quadro.valor}
                ativo={ligado}
                onClick={() => onFiltrar(quadro.valor)}
                descricao={`${numero} ${rotulo}`}
                className="items-center px-1.5 text-center"
              >
                <span
                  className={cn(
                    "text-[17px] leading-tight font-bold tabular-nums",
                    !ligado && (numero > 0 ? quadro.numero : "text-muted-foreground"),
                  )}
                >
                  {numero}
                </span>
                {/* Em tela estreita, "não realizada" quebra em vez de cortar. */}
                <span className="w-full text-[12px] leading-tight break-words">{rotulo}</span>
              </Botao>
            );
          })}
        </div>

        {frase && (
          <p aria-live="polite" className="text-[12.5px] text-muted-foreground">
            {frase}
          </p>
        )}
      </section>

      {/* Atalhos de filtro, não indicadores: pílulas, como as caixas
          "Só aguardando validação (N)" do computador. */}
      {botoes.length > 0 && (
        <div role="group" aria-label="Filtros rápidos" className="flex flex-wrap gap-2">
          {botoes.map((botao) => {
            const ligado = ativo === botao.valor;
            return (
              <button
                key={botao.valor}
                type="button"
                aria-pressed={ligado}
                aria-label={`${botao.rotulo}: ${botao.numero}, ${botao.legenda}`}
                onClick={() => onFiltrar(botao.valor)}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-full border border-input bg-card px-3 text-[13px] outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  ligado && "border-primary bg-primary text-primary-foreground",
                )}
              >
                {botao.rotulo}
                <span
                  className={cn(
                    "font-bold tabular-nums",
                    !ligado && COR_DO_BOTAO[botao.cor],
                  )}
                >
                  {botao.numero}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
