"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { percentualLegivel } from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";

export type VisaoDaConcordancia = "responsavel" | "unidade";

export type ItemDaConcordancia = {
  chave: string;
  nome: string;
  /** "Prestador", para não confundir com o técnico. */
  detalhe?: string;
  rondas: number;
  itens: number;
  divergencias: number;
  percentual: number | null;
  rota: string;
};

const VISOES: { valor: VisaoDaConcordancia; rotulo: string; singular: string; plural: string }[] = [
  { valor: "responsavel", rotulo: "Por técnico", singular: "técnico", plural: "técnicos" },
  { valor: "unidade", rotulo: "Por unidade", singular: "unidade", plural: "unidades" },
];

function plural(quantidade: number, singular: string, plural: string) {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`;
}

function Cartao({ item, maior }: { item: ItemDaConcordancia; maior: number }) {
  const resumo = [
    item.percentual === null ? null : percentualLegivel(item.percentual),
    item.detalhe,
    plural(item.rondas, "ronda", "rondas"),
    plural(item.itens, "item", "itens"),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <li>
      <Link
        href={item.rota}
        className="flex items-center gap-3 rounded-lg border border-border bg-card px-3.5 py-3 outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-secondary/5"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-[14px] font-semibold text-foreground">{item.nome}</span>
          {/* A barra compara com o primeiro da lista, o que mais divergiu. */}
          <span aria-hidden className="h-1 w-full overflow-hidden rounded-full bg-muted">
            <span
              className="block h-full rounded-full bg-amber-600/70"
              style={{ width: `${(item.divergencias / maior) * 100}%` }}
            />
          </span>
          <span className="truncate text-[12.5px] text-muted-foreground">{resumo}</span>
        </div>
        <span className="flex shrink-0 flex-col items-end">
          <span
            className={cn(
              "text-[17px] font-bold tabular-nums",
              item.divergencias > 0 ? "text-amber-700" : "text-foreground",
            )}
          >
            {item.divergencias}
          </span>
          <span className="text-[11.5px] text-muted-foreground">
            {item.divergencias === 1 ? "divergência" : "divergências"}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

/**
 * Lista da Concordância no celular (STC-1272): uma visão por vez, com quem
 * teve divergência primeiro, pelo número de divergências. Quem não teve fica
 * recolhido no fim. Tocar abre as rondas validadas com divergência.
 */
export function ConcordanciaNoCelular({
  itens,
  carregando,
  atualizando,
}: {
  itens: Record<VisaoDaConcordancia, ItemDaConcordancia[]> | null;
  carregando: boolean;
  /** Buscando de novo, ou com um período inválido: a lista fica apagada. */
  atualizando: boolean;
}) {
  const [visao, setVisao] = useState<VisaoDaConcordancia>("responsavel");
  const [verSemDivergencia, setVerSemDivergencia] = useState(false);

  if (carregando || !itens) {
    return (
      <div className="flex flex-col gap-2" aria-busy>
        <Skeleton className="h-9 w-full rounded-full" />
        {Array.from({ length: 3 }, (_, indice) => (
          <Skeleton key={indice} className="h-[72px] w-full rounded-lg" />
        ))}
      </div>
    );
  }

  const nomes = VISOES.find((opcao) => opcao.valor === visao)!;
  const lista = itens[visao];
  const comDivergencia = lista
    .filter((item) => item.divergencias > 0)
    .toSorted((a, b) => b.divergencias - a.divergencias || a.nome.localeCompare(b.nome));
  const semDivergencia = lista.filter((item) => item.divergencias === 0);
  const maior = Math.max(1, ...comDivergencia.map((item) => item.divergencias));

  return (
    <div
      aria-busy={atualizando || undefined}
      className={cn("flex flex-col gap-3 transition-opacity", atualizando && "opacity-60")}
    >
      <div role="group" aria-label="Ver a concordância" className="grid grid-cols-2 gap-1.5">
        {VISOES.map((opcao) => (
          <button
            key={opcao.valor}
            type="button"
            aria-pressed={visao === opcao.valor}
            onClick={() => {
              setVisao(opcao.valor);
              setVerSemDivergencia(false);
            }}
            className={cn(
              "h-9 rounded-full border border-input bg-card px-2 text-[13px] outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
              visao === opcao.valor && "border-primary bg-primary text-primary-foreground",
            )}
          >
            {opcao.rotulo}
          </button>
        ))}
      </div>

      {lista.length > 0 && (
        <p aria-live="polite" className="text-[12.5px] text-muted-foreground">
          {comDivergencia.length === 0 ? (
            `Nenhum dos ${plural(lista.length, nomes.singular, nomes.plural)} teve divergência`
          ) : (
            <>
              <strong className="font-semibold text-foreground">
                {comDivergencia.length} de {plural(lista.length, nomes.singular, nomes.plural)}
              </strong>{" "}
              {comDivergencia.length === 1 ? "teve" : "tiveram"} divergência
            </>
          )}
        </p>
      )}

      {comDivergencia.length > 0 && (
        <ul aria-label={`${nomes.plural} com divergência`} className="flex flex-col gap-2">
          {comDivergencia.map((item) => (
            <Cartao key={item.chave} item={item} maior={maior} />
          ))}
        </ul>
      )}
      {semDivergencia.length > 0 && (
        <>
          <button
            type="button"
            aria-expanded={verSemDivergencia}
            onClick={() => setVerSemDivergencia((atual) => !atual)}
            className="flex items-center gap-1.5 rounded-lg px-1 py-1.5 text-left text-[13px] text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span>
              Sem divergência: {plural(semDivergencia.length, nomes.singular, nomes.plural)}
            </span>
            <span className="ml-auto flex items-center gap-0.5 font-semibold text-secondary">
              {verSemDivergencia ? "Ocultar" : "Ver"}
              <ChevronDown
                aria-hidden
                className={cn("size-4 transition-transform", verSemDivergencia && "rotate-180")}
              />
            </span>
          </button>
          {verSemDivergencia && (
            <ul aria-label={`${nomes.plural} sem divergência`} className="flex flex-col gap-2">
              {semDivergencia.map((item) => (
                <Cartao key={item.chave} item={item} maior={maior} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
