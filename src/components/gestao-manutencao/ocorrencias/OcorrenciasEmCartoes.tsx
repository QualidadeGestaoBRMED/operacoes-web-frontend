"use client";

import { ClipboardCheck } from "lucide-react";
import type { OrdemNoCelular } from "@/components/OrdenarNoCelular";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ROTULO_CLASSIFICACAO_OCORRENCIA,
  type CampoOrdenavelOcorrencias,
} from "@/lib/ocorrenciasManutencao";
import { cn } from "@/lib/utils";
import type { Ocorrencia } from "@/types/gestaoManutencao";
import { dataNoCartao, diaDaDataHora } from "./datasNoCartao";
import { SeloStatusOcorrencia } from "./SeloStatusOcorrencia";

/** As colunas da tabela do computador, como opções do seletor de ordem. */
export const ORDENS_DAS_OCORRENCIAS_NO_CELULAR: OrdemNoCelular<CampoOrdenavelOcorrencias>[] = [
  { valor: "recentes", rotulo: "Mais recentes", ordenacao: null },
  { valor: "antigas", rotulo: "Mais antigas", ordenacao: { campo: "aberta_em", direcao: "asc" } },
  { valor: "status", rotulo: "Status", ordenacao: { campo: "status", direcao: "asc" } },
  {
    valor: "classificacao",
    rotulo: "Classificação",
    ordenacao: { campo: "classificacao", direcao: "asc" },
  },
  { valor: "unidade", rotulo: "Unidade (A a Z)", ordenacao: { campo: "unidade", direcao: "asc" } },
  { valor: "local", rotulo: "Sala e equipamento (A a Z)", ordenacao: { campo: "local", direcao: "asc" } },
  {
    valor: "responsavel",
    rotulo: "Responsável (A a Z)",
    ordenacao: { campo: "responsavel", direcao: "asc" },
  },
];

/** O equipamento; sem ele, a sala; sem sala, o item. */
function tituloDaOcorrencia(ocorrencia: Ocorrencia): string {
  if (ocorrencia.equipamento) {
    const { nome, identificacao } = ocorrencia.equipamento;
    return identificacao ? `${nome} (${identificacao})` : nome;
  }
  return ocorrencia.sala?.nome ?? ocorrencia.item_verificacao?.descricao ?? "Sem sala";
}

/** Onde: a sala (se não está no título) e a unidade. */
function ondeDaOcorrencia(ocorrencia: Ocorrencia): string {
  const sala = ocorrencia.equipamento ? ocorrencia.sala?.nome : null;
  return [sala, ocorrencia.unidade.nome].filter(Boolean).join(" · ");
}

/**
 * A visão "Por ocorrência" no celular (STC-1215): um cartão por ocorrência,
 * com as mesmas informações das colunas da tabela do computador. Tocar abre
 * o detalhe.
 */
export function OcorrenciasEmCartoes({
  ocorrencias,
  carregandoPrimeiraVez,
  atualizando,
  onAbrir,
  vazio,
}: {
  /** Já filtradas e ordenadas. */
  ocorrencias: Ocorrencia[];
  carregandoPrimeiraVez: boolean;
  atualizando: boolean;
  onAbrir: (ocorrencia: Ocorrencia) => void;
  vazio: { titulo: string; detalhe: string };
}) {
  return (
    <div
      aria-busy={atualizando || undefined}
      className={cn("flex flex-col gap-3 px-4 pb-6 transition-opacity", atualizando && "opacity-60")}
    >
      {carregandoPrimeiraVez ? (
        Array.from({ length: 3 }, (_, indice) => (
          <Skeleton key={indice} className="h-28 w-full rounded-lg" />
        ))
      ) : ocorrencias.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-border bg-card px-4 py-12 text-center text-muted-foreground">
          <ClipboardCheck aria-hidden className="size-8" />
          <span className="text-sm font-medium">{vazio.titulo}</span>
          <span className="text-[12.5px]">{vazio.detalhe}</span>
        </div>
      ) : (
        ocorrencias.map((ocorrencia) => (
          <article key={ocorrencia.id} className="rounded-lg border border-border bg-card">
            <button
              type="button"
              onClick={() => onAbrir(ocorrencia)}
              className="flex w-full flex-col gap-1 rounded-lg p-3 text-left focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
            >
              <span className="flex items-start justify-between gap-2">
                <span className="min-w-0 text-[15px] font-semibold break-words">
                  {tituloDaOcorrencia(ocorrencia)}
                </span>
                <span className="shrink-0">
                  <SeloStatusOcorrencia status={ocorrencia.status} />
                </span>
              </span>
              <span className="text-[12.5px] break-words text-muted-foreground">
                {ondeDaOcorrencia(ocorrencia)}
                {ocorrencia.origem === "avulsa" && " · fora de rota"}
              </span>
              <span className="line-clamp-2 text-[13px] break-words">{ocorrencia.descricao}</span>
              <span className="text-[12px] text-muted-foreground">
                {ROTULO_CLASSIFICACAO_OCORRENCIA[ocorrencia.classificacao_tratativa]} ·{" "}
                {dataNoCartao(diaDaDataHora(ocorrencia.aberta_em))} ·{" "}
                {ocorrencia.responsavel?.nome ?? "sem responsável"}
              </span>
            </button>
          </article>
        ))
      )}
      {!carregandoPrimeiraVez && (
        <p className="text-[12px] text-muted-foreground">
          {ocorrencias.length} {ocorrencias.length === 1 ? "ocorrência" : "ocorrências"}
        </p>
      )}
    </div>
  );
}
