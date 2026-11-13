import { CalendarX } from "lucide-react";
import { CabecalhoOrdenavel } from "@/components/CabecalhoOrdenavel";
import {
  CLASSE_CABECALHO,
  CLASSE_CABECALHO_FIXO,
  CLASSE_CELULA_FIXA,
  CLASSE_ROLAGEM_SEM_FADE_INICIAL,
} from "@/components/gestao-rh/colunaFixa";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatarDataISO } from "@/lib/gestaoRH";
import {
  diaDaSemanaCurto,
  podeEncerrar,
  podeRemarcar,
  ROTULO_ORIGEM_RONDA,
  type CampoOrdenavelRondas,
} from "@/lib/gestaoManutencao";
import type { Ordenacao } from "@/lib/ordenacao";
import { cn } from "@/lib/utils";
import type { Ronda } from "@/types/gestaoManutencao";
import { SeloSituacaoRonda } from "./SeloSituacaoRonda";

interface Coluna {
  rotulo: string;
  largura: string;
  campo: CampoOrdenavelRondas | null;
}

const COLUNAS: Coluna[] = [
  { rotulo: "Data", largura: "w-[16%]", campo: "data" },
  { rotulo: "Unidade", largura: "w-[24%]", campo: "unidade" },
  { rotulo: "Responsável", largura: "w-[20%]", campo: "responsavel" },
  { rotulo: "Situação", largura: "w-[17%]", campo: "situacao" },
  { rotulo: "Salas", largura: "w-[10%]", campo: "salas" },
  { rotulo: "", largura: "w-[13%]", campo: null },
];

const SEM_VALOR = <span className="text-muted-foreground/70">—</span>;

const CLASSE_TH =
  "sticky top-0 border-b border-border bg-muted px-3 py-2.5 text-left text-[13px] font-bold tracking-wide text-muted-foreground uppercase";

/** Embaixo da data: o dia da semana e o que foge da programação. */
function DetalheDaData({ ronda, hoje }: { ronda: Ronda; hoje: string }) {
  const partes: React.ReactNode[] = [
    ronda.data_prevista === hoje ? "hoje" : diaDaSemanaCurto(ronda.data_prevista),
  ];
  if (ronda.origem !== "programada") partes.push(ROTULO_ORIGEM_RONDA[ronda.origem]);
  if (ronda.remarcada && ronda.data_prevista_original) {
    partes.push(
      <span
        key="remarcada"
        title={`Data original: ${formatarDataISO(ronda.data_prevista_original)}`}
        className="underline decoration-dotted underline-offset-2"
      >
        Remarcada
      </span>,
    );
  }
  return (
    <span className="block truncate text-[11.5px] text-muted-foreground">
      {partes.map((parte, indice) => (
        <span key={indice}>
          {indice > 0 && " · "}
          {parte}
        </span>
      ))}
    </span>
  );
}

interface TabelaRondasProps {
  rondas: Ronda[];
  hoje: string;
  usuarioId: number | undefined;
  carregandoPrimeiraVez: boolean;
  atualizando: boolean;
  ordenacao: Ordenacao<CampoOrdenavelRondas> | null;
  onOrdenar: (campo: CampoOrdenavelRondas) => void;
  rolagemNaPagina: boolean;
  onRemarcar: (ronda: Ronda) => void;
  onEncerrar: (ronda: Ronda) => void;
  refTabela: React.RefObject<HTMLDivElement | null>;
  maxHeight: number | undefined;
}

export function TabelaRondas({
  rondas,
  hoje,
  usuarioId,
  carregandoPrimeiraVez,
  atualizando,
  ordenacao,
  onOrdenar,
  rolagemNaPagina,
  onRemarcar,
  onEncerrar,
  refTabela,
  maxHeight,
}: TabelaRondasProps) {
  return (
    <div
      className={cn(
        "flex flex-col px-4 pb-6 sm:px-7 sm:pb-7",
        rolagemNaPagina ? "shrink-0" : "min-h-0 flex-1",
      )}
    >
      {/* Mesmo padrão da tela Unidades: moldura em linhas inteiras, rolagem
          por dentro, cabeçalho fixo e a primeira coluna congelada. */}
      <div
        style={{ maxHeight: rolagemNaPagina ? undefined : maxHeight }}
        aria-busy={atualizando || undefined}
        className={cn(
          "flex flex-col overflow-hidden rounded-lg border border-border bg-card transition-opacity",
          !rolagemNaPagina && "min-h-0 flex-1",
          atualizando && "opacity-60",
        )}
      >
        <div
          ref={refTabela}
          className={cn(
            "scrollbar-discreta scroll-fade-x min-h-0 min-w-0 overflow-auto",
            CLASSE_ROLAGEM_SEM_FADE_INICIAL,
          )}
        >
          <table className="w-full min-w-[820px] table-fixed border-separate border-spacing-0">
            <thead>
              <tr>
                {COLUNAS.map((coluna, indice) => {
                  const classe = cn(
                    CLASSE_TH,
                    indice === 0 ? CLASSE_CABECALHO_FIXO : CLASSE_CABECALHO,
                    coluna.largura,
                  );
                  return coluna.campo ? (
                    <CabecalhoOrdenavel
                      key={coluna.campo}
                      campo={coluna.campo}
                      rotulo={coluna.rotulo}
                      ordenacao={ordenacao}
                      onOrdenar={onOrdenar}
                      className={classe}
                    />
                  ) : (
                    <th key="acao" className={classe}>
                      <span className="sr-only">Ação</span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {carregandoPrimeiraVez ? (
                Array.from({ length: 6 }, (_, indice) => (
                  <tr key={indice}>
                    {COLUNAS.map((coluna, posicao) => (
                      <td key={posicao} className="border-b border-border p-3">
                        <Skeleton className="h-4 w-20" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : rondas.length === 0 ? (
                <tr>
                  <td colSpan={COLUNAS.length} className="px-4 py-12">
                    <div className="flex flex-col items-center gap-2 text-center text-muted-foreground">
                      <CalendarX aria-hidden className="size-8" />
                      <span className="text-sm font-medium">Nenhuma ronda encontrada</span>
                      <span className="text-[12.5px]">Mude o período ou os filtros.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                rondas.map((ronda) => (
                  <tr
                    key={ronda.id}
                    className="h-[58px] [&>td]:border-b [&>td]:border-border last:[&>td]:border-b-0"
                  >
                    <td className={cn("px-3 py-2.5", CLASSE_CELULA_FIXA)}>
                      <span className="block text-sm font-semibold tabular-nums">
                        {formatarDataISO(ronda.data_prevista)}
                      </span>
                      <DetalheDaData ronda={ronda} hoje={hoje} />
                    </td>
                    <td className="px-3 py-2.5 text-[13px]" title={ronda.unidade_nome}>
                      <span className="line-clamp-2 leading-tight break-words">
                        {ronda.unidade_nome}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[13px]" title={ronda.responsavel.nome}>
                      <span className="line-clamp-2 leading-tight break-words">
                        {ronda.responsavel.nome}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <SeloSituacaoRonda situacao={ronda.situacao} />
                    </td>
                    <td
                      className="px-3 py-2.5 text-[13px] tabular-nums"
                      title={
                        ronda.salas_total
                          ? "Salas finalizadas de todas as salas da ronda"
                          : "As salas entram na ronda quando ela começa"
                      }
                    >
                      {ronda.salas_total ? `${ronda.salas_finalizadas ?? 0}/${ronda.salas_total}` : SEM_VALOR}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {podeRemarcar(ronda) ? (
                        <Button type="button" variant="outline" size="sm" onClick={() => onRemarcar(ronda)}>
                          Remarcar
                        </Button>
                      ) : podeEncerrar(ronda, usuarioId) ? (
                        <Button type="button" variant="outline" size="sm" onClick={() => onEncerrar(ronda)}>
                          Encerrar
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {!carregandoPrimeiraVez && (
        <p className="shrink-0 pt-3 text-[12px] text-muted-foreground">
          {rondas.length} {rondas.length === 1 ? "ronda" : "rondas"}
        </p>
      )}
    </div>
  );
}
