"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ClipboardCheck } from "lucide-react";
import { CabecalhoOrdenavel } from "@/components/CabecalhoOrdenavel";
import type { OrdemNoCelular } from "@/components/OrdenarNoCelular";
import { Skeleton } from "@/components/ui/skeleton";
import { formatarDataISO } from "@/lib/gestaoRH";
import { hojeDasRondas } from "@/lib/gestaoManutencao";
import {
  agruparPorRonda,
  dataDoGrupo,
  emAbertoNoGrupo,
  localDaOcorrencia,
  ordenarGrupos,
  pendenciasDaRonda,
  type CampoOrdenavelGrupos,
  type GrupoDeOcorrencias,
} from "@/lib/ocorrenciasManutencao";
import { proximaOrdenacao, type Ordenacao } from "@/lib/ordenacao";
import { cn } from "@/lib/utils";
import type { Ocorrencia, RondaDaOcorrencia } from "@/types/gestaoManutencao";
import { dataNoCartao, prazoEmPalavras } from "./datasNoCartao";
import { SeloStatusOcorrencia } from "./SeloStatusOcorrencia";

const COLUNAS: { rotulo: string; largura: string; campo: CampoOrdenavelGrupos | null }[] = [
  { rotulo: "Data", largura: "w-[14%]", campo: "data" },
  { rotulo: "Unidade", largura: "w-[18%]", campo: "unidade" },
  { rotulo: "Ronda ou ocorrência", largura: "w-[28%]", campo: null },
  { rotulo: "Situação", largura: "w-[20%]", campo: "situacao" },
  { rotulo: "Prazo do card", largura: "w-[16%]", campo: "prazo" },
  { rotulo: "", largura: "w-[4%]", campo: null },
];

const CLASSE_TH =
  "sticky top-0 z-10 border-b border-border bg-muted px-3 py-2.5 text-left text-[13px] font-bold tracking-wide text-muted-foreground uppercase";

// No celular, sem cabeçalho de coluna: a ordenação vai num seletor.
export const ORDENS_DAS_RONDAS_NO_CELULAR: OrdemNoCelular<CampoOrdenavelGrupos>[] = [
  { valor: "recentes", rotulo: "Mais recentes", ordenacao: null },
  { valor: "antigas", rotulo: "Mais antigas", ordenacao: { campo: "data", direcao: "asc" } },
  { valor: "em-aberto", rotulo: "Mais em aberto", ordenacao: { campo: "situacao", direcao: "desc" } },
  { valor: "prazo", rotulo: "Prazo mais próximo", ordenacao: { campo: "prazo", direcao: "asc" } },
  { valor: "unidade", rotulo: "Unidade (A a Z)", ordenacao: { campo: "unidade", direcao: "asc" } },
];

function plural(quantidade: number, singular: string, varios: string) {
  return `${quantidade} ${quantidade === 1 ? singular : varios}`;
}

/** "1 em aberto" em vermelho, "1 falta validar" em violeta; sem pendência, "Tudo resolvido". */
function SituacaoDaRonda({ ronda }: { ronda: RondaDaOcorrencia }) {
  const { emAberto, faltaValidar } = pendenciasDaRonda(ronda);
  if (emAberto === 0 && faltaValidar === 0) {
    return (
      <span className="inline-flex w-fit items-center rounded-full bg-emerald-600/12 px-2 py-0.5 text-[12px] font-semibold text-emerald-800">
        Tudo resolvido
      </span>
    );
  }
  return (
    <span className="flex flex-wrap gap-1.5">
      {emAberto > 0 && (
        <span className="inline-flex items-center rounded-full bg-red-600/10 px-2 py-0.5 text-[12px] font-semibold text-red-700">
          {emAberto} em aberto
        </span>
      )}
      {faltaValidar > 0 && (
        <span className="inline-flex items-center rounded-full bg-violet-600/12 px-2 py-0.5 text-[12px] font-semibold text-violet-800">
          {faltaValidar} falta validar
        </span>
      )}
    </span>
  );
}

/** Vencido e com algo em aberto: em vermelho, para o card atrasado saltar aos olhos. */
function Prazo({ grupo }: { grupo: GrupoDeOcorrencias }) {
  if (!grupo.prazo) return <span>—</span>;
  const vencido = grupo.prazo < hojeDasRondas() && emAbertoNoGrupo(grupo) > 0;
  return (
    <span className={cn("tabular-nums", vencido && "font-semibold text-red-700")}>
      {formatarDataISO(grupo.prazo)}
      {vencido && <span className="sr-only"> (vencido)</span>}
    </span>
  );
}

/**
 * No celular, o prazo dito em palavras (STC-1215), com a data ao lado,
 * menor. Em vermelho só quando venceu e ainda há algo em aberto.
 */
function PrazoNoCartao({ grupo, prazo }: { grupo: GrupoDeOcorrencias; prazo: string }) {
  const vencido = prazo < hojeDasRondas() && emAbertoNoGrupo(grupo) > 0;
  return (
    <span className="flex flex-wrap items-baseline gap-x-1.5 text-[12.5px]">
      <span className={cn("font-medium text-muted-foreground", vencido && "font-semibold text-red-700")}>
        {prazoEmPalavras(prazo)}
      </span>
      <span className="text-[11.5px] text-muted-foreground tabular-nums">
        prazo {formatarDataISO(prazo)}
      </span>
    </span>
  );
}

/** A linha embaixo da unidade: de quando e de quem é, e quantas. */
function LinhaDoGrupo({ grupo }: { grupo: GrupoDeOcorrencias }) {
  if (grupo.tipo === "avulsa") {
    return (
      <>
        Fora da ronda · {dataNoCartao(dataDoGrupo(grupo))} · {localDaOcorrencia(grupo.ocorrencia)}
      </>
    );
  }
  const quantasCanceladas = canceladas(grupo.ocorrencias);
  return (
    <>
      Ronda de {dataNoCartao(dataDoGrupo(grupo), true)} · {grupo.ronda.responsavel} ·{" "}
      {plural(pendenciasDaRonda(grupo.ronda).total, "não conformidade", "não conformidades")}
      {/* As canceladas não entram no total; com o filtro que as mostra, ficam à parte. */}
      {quantasCanceladas > 0 && ` · ${plural(quantasCanceladas, "cancelada", "canceladas")}`}
    </>
  );
}

function canceladas(ocorrencias: Ocorrencia[]): number {
  return ocorrencias.filter((ocorrencia) => ocorrencia.status === "cancelada").length;
}

function OcorrenciasDaRonda({
  grupo,
  onAbrir,
}: {
  grupo: Extract<GrupoDeOcorrencias, { tipo: "ronda" }>;
  onAbrir: (ocorrencia: Ocorrencia) => void;
}) {
  const { total } = pendenciasDaRonda(grupo.ronda);
  // O total da ronda não conta as canceladas: a comparação também não.
  const visiveis = grupo.ocorrencias.length - canceladas(grupo.ocorrencias);
  return (
    <div className="flex flex-col gap-1.5">
      {visiveis < total && (
        <p className="text-[12px] text-muted-foreground">
          Mostrando {visiveis} de {total} pelos filtros.
        </p>
      )}
      <ul className="flex flex-col gap-1.5">
        {grupo.ocorrencias.map((ocorrencia) => (
          <li key={ocorrencia.id}>
            <button
              type="button"
              onClick={() => onAbrir(ocorrencia)}
              className="flex w-full flex-col gap-1 rounded-md border border-border bg-background px-3 py-2 text-left transition-colors hover:bg-secondary/5 focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold break-words">
                  {localDaOcorrencia(ocorrencia)}
                </span>
                <span className="line-clamp-2 text-[12.5px] break-words text-muted-foreground">
                  {ocorrencia.descricao}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {ocorrencia.responsavel && (
                  <span className="text-[12px] text-muted-foreground">
                    {ocorrencia.responsavel.nome}
                  </span>
                )}
                <SeloStatusOcorrencia status={ocorrencia.status} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ResumoDoGrupo({ grupo }: { grupo: GrupoDeOcorrencias }) {
  if (grupo.tipo === "avulsa") {
    return (
      <>
        <span className="block text-[13px] font-semibold break-words">
          {localDaOcorrencia(grupo.ocorrencia)}
        </span>
        <span className="line-clamp-1 text-[12.5px] break-words text-muted-foreground">
          Fora da ronda · {grupo.ocorrencia.descricao}
        </span>
      </>
    );
  }
  return (
    <>
      <span className="block text-[13px] font-semibold break-words">
        Ronda de {grupo.ronda.responsavel}
      </span>
      <span className="text-[12.5px] text-muted-foreground">
        {plural(pendenciasDaRonda(grupo.ronda).total, "não conformidade", "não conformidades")}
        {/* As canceladas não entram no total; com o filtro que as mostra, ficam à parte. */}
        {canceladas(grupo.ocorrencias) > 0 &&
          ` · ${plural(canceladas(grupo.ocorrencias), "cancelada", "canceladas")}`}
      </span>
    </>
  );
}

/**
 * Ocorrências por ronda (STC-1161, pedido da semanal de 25/11): uma linha
 * por ronda, que abre as ocorrências dela, e uma por ocorrência fora da
 * ronda, que tem card próprio. As contagens são da ronda inteira; dentro,
 * só as que passaram nos filtros. No celular, em cartões.
 */
export function VisaoPorRonda({
  ocorrencias,
  carregandoPrimeiraVez,
  atualizando,
  onAbrir,
  abertaDeInicio,
  ehMobile,
  vazio,
  ordenacao,
  onOrdenacao,
}: {
  /** Já filtradas. */
  ocorrencias: Ocorrencia[];
  carregandoPrimeiraVez: boolean;
  atualizando: boolean;
  onAbrir: (ocorrencia: Ocorrencia) => void;
  /** A ronda vinda do card do Gestor de Demandas (`?ronda=`), já aberta. */
  abertaDeInicio: string | null;
  ehMobile: boolean;
  vazio: { titulo: string; detalhe: string };
  /** No painel: no celular, o seletor de ordem fica ao lado do botão "Filtros". */
  ordenacao: Ordenacao<CampoOrdenavelGrupos> | null;
  onOrdenacao: (ordenacao: Ordenacao<CampoOrdenavelGrupos> | null) => void;
}) {
  const [abertas, setAbertas] = useState<Set<string>>(
    () => new Set(abertaDeInicio ? [abertaDeInicio] : []),
  );
  const grupos = ordenarGrupos(agruparPorRonda(ocorrencias), ordenacao);

  function alternar(chave: string) {
    setAbertas((atuais) => {
      const novas = new Set(atuais);
      if (novas.has(chave)) novas.delete(chave);
      else novas.add(chave);
      return novas;
    });
  }

  function ordenar(campo: CampoOrdenavelGrupos) {
    onOrdenacao(proximaOrdenacao(ordenacao, campo));
  }

  const aviso = (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center text-muted-foreground">
      <ClipboardCheck aria-hidden className="size-8" />
      <span className="text-sm font-medium">{vazio.titulo}</span>
      <span className="text-[12.5px]">{vazio.detalhe}</span>
    </div>
  );

  if (ehMobile) {
    return (
      // relative: o " (vencido)" do prazo (sr-only, absolute) fica preso na
      // lista, sem esticar a página além da tela (STC-1210).
      <div
        aria-busy={atualizando || undefined}
        className={cn("relative flex flex-col gap-3 px-4 pb-6 transition-opacity", atualizando && "opacity-60")}
      >
        {carregandoPrimeiraVez ? (
          Array.from({ length: 3 }, (_, indice) => (
            <Skeleton key={indice} className="h-24 w-full rounded-lg" />
          ))
        ) : grupos.length === 0 ? (
          <div className="rounded-lg border border-border bg-card">{aviso}</div>
        ) : (
          grupos.map((grupo) => {
            const aberta = abertas.has(grupo.chave);
            const unidade = grupo.tipo === "ronda" ? grupo.unidade : grupo.ocorrencia.unidade;
            return (
              <article
                key={grupo.chave}
                className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3"
              >
                {/* Mesmo molde do cartão das Rondas (STC-1215): a unidade no
                    título, a situação ao lado, de quando e de quem embaixo. */}
                <button
                  type="button"
                  aria-expanded={grupo.tipo === "ronda" ? aberta : undefined}
                  onClick={() =>
                    grupo.tipo === "ronda" ? alternar(grupo.chave) : onAbrir(grupo.ocorrencia)
                  }
                  className="flex flex-col gap-1 rounded text-left focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0 text-[15px] font-semibold break-words">
                      {unidade.nome}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {grupo.tipo === "ronda" ? (
                        <SituacaoDaRonda ronda={grupo.ronda} />
                      ) : (
                        <SeloStatusOcorrencia status={grupo.ocorrencia.status} />
                      )}
                      {grupo.tipo === "ronda" && (
                        <ChevronDown
                          aria-hidden
                          className={cn("size-4 shrink-0 transition-transform", aberta && "rotate-180")}
                        />
                      )}
                    </span>
                  </span>
                  <span className="text-[12.5px] break-words text-muted-foreground">
                    <LinhaDoGrupo grupo={grupo} />
                  </span>
                  {grupo.tipo === "avulsa" && (
                    <span className="line-clamp-2 text-[13px] break-words">
                      {grupo.ocorrencia.descricao}
                    </span>
                  )}
                  {grupo.prazo && <PrazoNoCartao grupo={grupo} prazo={grupo.prazo} />}
                </button>
                {grupo.tipo === "ronda" && aberta && (
                  <OcorrenciasDaRonda grupo={grupo} onAbrir={onAbrir} />
                )}
              </article>
            );
          })
        )}
        {!carregandoPrimeiraVez && <Contagem grupos={grupos} />}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col px-4 pb-6 sm:px-7 sm:pb-7">
      <div
        aria-busy={atualizando || undefined}
        className={cn(
          "scrollbar-discreta min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-card transition-opacity",
          atualizando && "opacity-60",
        )}
      >
        <table className="w-full min-w-[860px] table-fixed border-separate border-spacing-0">
          <thead>
            <tr>
              {COLUNAS.map((coluna, indice) =>
                coluna.campo ? (
                  <CabecalhoOrdenavel
                    key={coluna.campo}
                    campo={coluna.campo}
                    rotulo={coluna.rotulo}
                    ordenacao={ordenacao}
                    onOrdenar={ordenar}
                    className={cn(CLASSE_TH, coluna.largura)}
                  />
                ) : (
                  <th key={indice} className={cn(CLASSE_TH, coluna.largura)}>
                    {coluna.rotulo}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {carregandoPrimeiraVez ? (
              Array.from({ length: 6 }, (_, indice) => (
                <tr key={indice}>
                  {COLUNAS.map((_, posicao) => (
                    <td key={posicao} className="border-b border-border p-3">
                      <Skeleton className="h-4 w-20" />
                    </td>
                  ))}
                </tr>
              ))
            ) : grupos.length === 0 ? (
              <tr>
                <td colSpan={COLUNAS.length}>{aviso}</td>
              </tr>
            ) : (
              grupos.map((grupo) => {
                const aberta = grupo.tipo === "ronda" && abertas.has(grupo.chave);
                const abrir = () =>
                  grupo.tipo === "ronda" ? alternar(grupo.chave) : onAbrir(grupo.ocorrencia);
                const unidade = grupo.tipo === "ronda" ? grupo.unidade : grupo.ocorrencia.unidade;
                return (
                  <Fragment key={grupo.chave}>
                    <tr
                      onClick={abrir}
                      className={cn(
                        "cursor-pointer transition-colors hover:bg-secondary/5 [&>td]:border-b [&>td]:border-border",
                        aberta && "bg-secondary/5",
                      )}
                    >
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          aria-expanded={grupo.tipo === "ronda" ? aberta : undefined}
                          onClick={(evento) => {
                            evento.stopPropagation();
                            abrir();
                          }}
                          className="rounded text-left text-sm font-semibold tabular-nums focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                        >
                          {formatarDataISO(dataDoGrupo(grupo))}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-[13px]">
                        <span className="line-clamp-2 break-words">{unidade.nome}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <ResumoDoGrupo grupo={grupo} />
                      </td>
                      <td className="px-3 py-2.5">
                        {grupo.tipo === "ronda" ? (
                          <SituacaoDaRonda ronda={grupo.ronda} />
                        ) : (
                          <SeloStatusOcorrencia status={grupo.ocorrencia.status} />
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-[13px]">
                        <Prazo grupo={grupo} />
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {grupo.tipo === "ronda" && (
                          <ChevronDown
                            aria-hidden
                            className={cn("size-4 transition-transform", aberta && "rotate-180")}
                          />
                        )}
                      </td>
                    </tr>
                    {aberta && grupo.tipo === "ronda" && (
                      <tr className="bg-secondary/5 [&>td]:border-b [&>td]:border-border">
                        <td colSpan={COLUNAS.length} className="px-3 pt-1 pb-3">
                          <OcorrenciasDaRonda grupo={grupo} onAbrir={onAbrir} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {!carregandoPrimeiraVez && <Contagem grupos={grupos} />}
    </div>
  );
}

function Contagem({ grupos }: { grupos: GrupoDeOcorrencias[] }) {
  const rondas = grupos.filter((grupo) => grupo.tipo === "ronda").length;
  const fora = grupos.length - rondas;
  return (
    <p className="shrink-0 pt-3 text-[12px] text-muted-foreground">
      {plural(rondas, "ronda", "rondas")} · {plural(fora, "fora da ronda", "fora da ronda")}
    </p>
  );
}
