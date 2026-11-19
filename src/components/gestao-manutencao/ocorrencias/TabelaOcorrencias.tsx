import { ClipboardCheck } from "lucide-react";
import { CabecalhoOrdenavel } from "@/components/CabecalhoOrdenavel";
import {
  CLASSE_CABECALHO,
  CLASSE_CABECALHO_FIXO,
  CLASSE_CELULA_FIXA,
  CLASSE_ROLAGEM_SEM_FADE_INICIAL,
} from "@/components/gestao-rh/colunaFixa";
import { Skeleton } from "@/components/ui/skeleton";
import {
  localDaOcorrencia,
  ROTULO_CLASSIFICACAO_OCORRENCIA,
  ROTULO_ORIGEM_OCORRENCIA,
  type CampoOrdenavelOcorrencias,
} from "@/lib/ocorrenciasManutencao";
import type { Ordenacao } from "@/lib/ordenacao";
import { cn, formatarDataHora } from "@/lib/utils";
import type { Ocorrencia } from "@/types/gestaoManutencao";
import { SeloStatusOcorrencia } from "./SeloStatusOcorrencia";

const COLUNAS: { rotulo: string; largura: string; campo: CampoOrdenavelOcorrencias }[] = [
  { rotulo: "Aberta em", largura: "w-[15%]", campo: "aberta_em" },
  { rotulo: "Unidade", largura: "w-[17%]", campo: "unidade" },
  { rotulo: "O quê e onde", largura: "w-[30%]", campo: "local" },
  { rotulo: "Classificação", largura: "w-[14%]", campo: "classificacao" },
  { rotulo: "Status", largura: "w-[12%]", campo: "status" },
  { rotulo: "Responsável", largura: "w-[12%]", campo: "responsavel" },
];

const CLASSE_TH =
  "sticky top-0 border-b border-border bg-muted px-3 py-2.5 text-left text-[13px] font-bold tracking-wide text-muted-foreground uppercase";

export function TabelaOcorrencias({
  ocorrencias,
  carregandoPrimeiraVez,
  atualizando,
  ordenacao,
  onOrdenar,
  onAbrir,
  rolagemNaPagina,
  refTabela,
  maxHeight,
  vazio,
}: {
  ocorrencias: Ocorrencia[];
  carregandoPrimeiraVez: boolean;
  atualizando: boolean;
  ordenacao: Ordenacao<CampoOrdenavelOcorrencias> | null;
  onOrdenar: (campo: CampoOrdenavelOcorrencias) => void;
  onAbrir: (ocorrencia: Ocorrencia) => void;
  rolagemNaPagina: boolean;
  refTabela: React.RefObject<HTMLDivElement | null>;
  maxHeight: number | undefined;
  /** O aviso da lista vazia: com filtro ou sem nada registrado. */
  vazio: { titulo: string; detalhe: string };
}) {
  return (
    <div
      className={cn(
        "flex flex-col px-4 pb-6 sm:px-7 sm:pb-7",
        rolagemNaPagina ? "shrink-0" : "min-h-0 flex-1",
      )}
    >
      <div
        // Lista vazia: o aviso ocupa a área toda, sem travar em linhas inteiras
        // (a "linha" do aviso é alta e sobraria um vão embaixo).
        style={{
          maxHeight: rolagemNaPagina || ocorrencias.length === 0 ? undefined : maxHeight,
        }}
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
          <table className="w-full min-w-[920px] table-fixed border-separate border-spacing-0">
            <thead>
              <tr>
                {COLUNAS.map((coluna, indice) => (
                  <CabecalhoOrdenavel
                    key={coluna.campo}
                    campo={coluna.campo}
                    rotulo={coluna.rotulo}
                    ordenacao={ordenacao}
                    onOrdenar={onOrdenar}
                    className={cn(
                      CLASSE_TH,
                      indice === 0 ? CLASSE_CABECALHO_FIXO : CLASSE_CABECALHO,
                      coluna.largura,
                    )}
                  />
                ))}
              </tr>
            </thead>
            <tbody>
              {carregandoPrimeiraVez ? (
                Array.from({ length: 6 }, (_, indice) => (
                  <tr key={indice}>
                    {COLUNAS.map((coluna) => (
                      <td key={coluna.campo} className="border-b border-border p-3">
                        <Skeleton className="h-4 w-20" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : ocorrencias.length === 0 ? (
                <tr>
                  <td colSpan={COLUNAS.length} className="px-4 py-12">
                    <div className="flex flex-col items-center gap-2 text-center text-muted-foreground">
                      <ClipboardCheck aria-hidden className="size-8" />
                      <span className="text-sm font-medium">{vazio.titulo}</span>
                      <span className="text-[12.5px]">{vazio.detalhe}</span>
                    </div>
                  </td>
                </tr>
              ) : (
                ocorrencias.map((ocorrencia) => (
                  <tr
                    key={ocorrencia.id}
                    onClick={() => onAbrir(ocorrencia)}
                    className="h-[58px] cursor-pointer transition-colors hover:bg-secondary/5 [&>td]:border-b [&>td]:border-border last:[&>td]:border-b-0"
                  >
                    <td className={cn("px-3 py-2.5", CLASSE_CELULA_FIXA)}>
                      <button
                        type="button"
                        onClick={(evento) => {
                          evento.stopPropagation();
                          onAbrir(ocorrencia);
                        }}
                        className="block rounded text-left text-sm font-semibold tabular-nums focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                      >
                        {formatarDataHora(ocorrencia.aberta_em)}
                      </button>
                      <span className="block truncate text-[11.5px] text-muted-foreground">
                        {ROTULO_ORIGEM_OCORRENCIA[ocorrencia.origem]}
                      </span>
                    </td>
                    <td className="truncate px-3 py-2.5 text-sm" title={ocorrencia.unidade.nome}>
                      {ocorrencia.unidade.nome}
                    </td>
                    {/* O problema em destaque: é o que distingue uma linha da
                        outra quando o mesmo equipamento tem várias. */}
                    <td className="px-3 py-2.5">
                      <span className="block truncate text-sm font-medium" title={ocorrencia.descricao}>
                        {ocorrencia.descricao}
                      </span>
                      <span className="block truncate text-[12px] text-muted-foreground" title={localDaOcorrencia(ocorrencia)}>
                        {localDaOcorrencia(ocorrencia)}
                      </span>
                    </td>
                    <td className="truncate px-3 py-2.5 text-[13px]">
                      {ROTULO_CLASSIFICACAO_OCORRENCIA[ocorrencia.classificacao_tratativa]}
                    </td>
                    <td className="px-3 py-2.5">
                      <SeloStatusOcorrencia status={ocorrencia.status} />
                    </td>
                    <td className="truncate px-3 py-2.5 text-[13px]" title={ocorrencia.responsavel?.nome}>
                      {ocorrencia.responsavel?.nome ?? (
                        <span className="text-muted-foreground/70">Sem responsável</span>
                      )}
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
          {ocorrencias.length} {ocorrencias.length === 1 ? "ocorrência" : "ocorrências"}
        </p>
      )}
    </div>
  );
}
