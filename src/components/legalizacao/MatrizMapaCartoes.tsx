"use client";

import Link from "next/link";
import { Building2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { LABEL_CATEGORIA, ORDEM_CATEGORIA } from "@/lib/legalizacaoMatriz";
import {
  COR_BUCKET_CELULA,
  LABEL_BUCKET_CELULA,
  celulaDaGrade,
  hrefDaCelula,
  type BucketCelula,
  type GradeMapa,
} from "@/lib/legalizacaoMapa";
import { cn } from "@/lib/utils";
import type { CategoriaDocumento } from "@/types/legalizacao";
import { LegendaMapa } from "./MatrizMapaGrid";

/** Nome curto da categoria, embaixo do quadrado, na ordem das colunas da grade. */
const CATEGORIA_CURTA: Record<CategoriaDocumento, string> = {
  regularizacao: "Regul.",
  registros_tecnicos: "Reg. téc.",
  capacitacao: "Capac.",
  infraestrutura: "Infra.",
  equipamentos: "Equip.",
  programas: "Progr.",
  residuos: "Resíd.",
};

/** "2 vencidos", "1 atenção", "4 em andamento". */
function contagemDaSituacao(contagem: number, bucket: BucketCelula): string {
  const rotulo = LABEL_BUCKET_CELULA[bucket];
  if (contagem <= 1) return contagem === 1 ? `1 ${rotulo}` : rotulo;
  const plural = bucket === "vencido" ? "vencidos" : bucket === "nao_iniciado" ? "não iniciados" : rotulo;
  return `${contagem} ${plural}`;
}

/** Situações que pedem ação: entram na lista de pontos do cartão. */
const PEDEM_ACAO: BucketCelula[] = ["vencido", "atencao", "nao_iniciado", "andamento", "encerramento"];

/**
 * Mapa de Conformidade no celular: um cartão por unidade, com as 7
 * categorias numa faixa de quadrados (a cor da legenda da grade) e, abaixo,
 * as categorias que pedem ação, por extenso. A grade não cabe numa tela
 * estreita; aqui a rolagem é só para baixo. Cada quadrado leva à Lista
 * filtrada, como a célula da grade.
 */
export function MatrizMapaCartoes({
  grade,
  carregando,
}: {
  grade: GradeMapa | undefined;
  carregando: boolean;
}) {
  return (
    <div className="flex shrink-0 flex-col gap-3 px-4 pt-3 pb-6">
      <LegendaMapa />
      {carregando || !grade ? (
        Array.from({ length: 3 }, (_, indice) => (
          <Skeleton key={indice} className="h-28 w-full rounded-lg" />
        ))
      ) : grade.unidades.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-16 text-center text-muted-foreground">
          <Building2 className="size-8" />
          <span className="text-sm font-medium">Nenhuma unidade encontrada</span>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {grade.unidades.map((unidade) => {
            const celulas = ORDEM_CATEGORIA.map((categoria) => ({
              categoria,
              ...celulaDaGrade(grade, unidade.id, categoria),
            }));
            const pontos = celulas.filter((celula) => PEDEM_ACAO.includes(celula.bucket));
            const semDocumento = celulas.every((celula) => celula.bucket === "pendente");
            return (
              <li
                key={unidade.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3.5"
              >
                {/* O nome quebra em duas linhas em vez de cortar: unidades como
                    "Rio de Janeiro (Barra)" e "(Centro)" só se distinguem no fim. */}
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 text-[15px] leading-snug font-semibold break-words text-foreground">
                    {unidade.nome}
                  </h3>
                  <span
                    className={cn(
                      "shrink-0 pt-0.5 text-right text-[12px] font-medium",
                      pontos.length === 0 && !semDocumento ? "text-green-700" : "text-muted-foreground",
                    )}
                  >
                    {semDocumento
                      ? "Sem documento cadastrado"
                      : pontos.length === 0
                      ? "Tudo em dia"
                      : pontos.length === 1
                        ? "1 categoria pede ação"
                        : `${pontos.length} categorias pedem ação`}
                  </span>
                </div>

                {!semDocumento && (
                  <div className="grid grid-cols-7 gap-1.5">
                    {celulas.map((celula) => (
                      <div key={celula.categoria} className="flex min-w-0 flex-col items-center gap-1">
                        <Quadrado
                          unidade={unidade}
                          categoria={celula.categoria}
                          bucket={celula.bucket}
                          contagem={celula.contagem}
                        />
                        <span aria-hidden className="max-w-full truncate text-[9.5px] leading-tight text-muted-foreground">
                          {CATEGORIA_CURTA[celula.categoria]}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {pontos.length > 0 && (
                  <ul className="flex flex-col divide-y divide-border border-t border-border">
                    {pontos.map((celula) => (
                      <li key={celula.categoria}>
                        <Link
                          href={hrefDaCelula(unidade.id, celula.categoria, celula.bucket)}
                          className="flex min-h-10 items-center gap-2.5 py-2 text-[13px] text-foreground"
                        >
                          <span
                            aria-hidden
                            className={cn("size-2.5 shrink-0 rounded-sm", COR_BUCKET_CELULA[celula.bucket])}
                          />
                          <span className="min-w-0 flex-1 truncate">
                            {LABEL_CATEGORIA[celula.categoria]}
                          </span>
                          <span className="shrink-0 text-[12px] font-semibold text-muted-foreground">
                            {contagemDaSituacao(celula.contagem, celula.bucket)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Quadrado({
  unidade,
  categoria,
  bucket,
  contagem,
}: {
  unidade: { id: number; nome: string };
  categoria: CategoriaDocumento;
  bucket: BucketCelula;
  contagem: number;
}) {
  const rotulo = `${unidade.nome}, ${LABEL_CATEGORIA[categoria]}: ${LABEL_BUCKET_CELULA[bucket]}${contagem > 0 ? `, ${contagem}` : ""}`;
  const texto = bucket === "pendente" ? "" : bucket === "regular" ? "✓" : contagem;
  if (bucket === "pendente") {
    // Sem documento aplicável na categoria: nada para abrir.
    return (
      <div
        role="img"
        aria-label={rotulo}
        className="h-10 w-full rounded-md border border-border bg-[repeating-linear-gradient(45deg,var(--muted),var(--muted)_5px,var(--card)_5px,var(--card)_10px)]"
      />
    );
  }
  return (
    <Link
      href={hrefDaCelula(unidade.id, categoria, bucket)}
      aria-label={rotulo}
      className={cn(
        "flex h-10 w-full items-center justify-center rounded-md text-[13px] font-extrabold text-white outline-none",
        "focus-visible:ring-ring/50 focus-visible:ring-offset-card focus-visible:ring-[3px] focus-visible:ring-offset-2",
        COR_BUCKET_CELULA[bucket],
      )}
    >
      {texto}
    </Link>
  );
}
