import Link from "next/link";
import { Building2, CalendarCheck } from "lucide-react";
import { CabecalhoOrdenavel } from "@/components/CabecalhoOrdenavel";
import {
  CLASSE_CABECALHO,
  CLASSE_CABECALHO_FIXO,
  CLASSE_CELULA_FIXA,
  CLASSE_ROLAGEM_SEM_FADE_INICIAL,
} from "@/components/gestao-rh/colunaFixa";
import { Skeleton } from "@/components/ui/skeleton";
import { formatarDataISO } from "@/lib/gestaoRH";
import {
  motivosSemRondas,
  rotaDasRondasDaUnidade,
  ROTULO_MODELO,
  textoDaFrequencia,
  type CampoOrdenavelUnidades,
} from "@/lib/gestaoManutencao";
import { ROTA_OCORRENCIAS } from "@/lib/ocorrenciasManutencao";
import type { Ordenacao } from "@/lib/ordenacao";
import { cn } from "@/lib/utils";
import type { UnidadeManutencao } from "@/types/gestaoManutencao";

interface Coluna {
  rotulo: string;
  largura: string;
  campo: CampoOrdenavelUnidades;
}

const SEM_VALOR = <span className="text-muted-foreground/70">—</span>;

/** Mesmo desenho da etiqueta "Sem perfil". */
function Etiqueta({ texto, dica }: { texto: string; dica: string }) {
  return (
    <span
      title={dica}
      className="inline-block w-fit rounded-full bg-muted px-1.5 py-px text-[10px] font-bold whitespace-nowrap text-muted-foreground uppercase"
    >
      {texto}
    </span>
  );
}

/**
 * Contagem da linha: zero fica apagado e o que pede atenção vira etiqueta
 * colorida, para o olho ir direto às unidades com problema.
 */
function Contagem({ valor, cor }: { valor: number | null; cor: "vermelho" | "ambar" }) {
  if (valor === null) return SEM_VALOR;
  if (valor === 0) return <span className="text-muted-foreground/70">0</span>;
  return (
    <span
      className={cn(
        "inline-flex min-w-6 justify-center rounded-full px-2 py-0.5 text-[12px] font-bold",
        cor === "vermelho" ? "bg-red-600/10 text-red-700" : "bg-amber-600/15 text-amber-800",
      )}
    >
      {valor}
    </span>
  );
}

interface TabelaUnidadesProps {
  unidades: UnidadeManutencao[];
  carregandoPrimeiraVez: boolean;
  /** Coluna da duração suspeita: só para quem gere ao menos uma unidade. */
  comDuracaoSuspeita: boolean;
  ordenacao: Ordenacao<CampoOrdenavelUnidades> | null;
  onOrdenar: (campo: CampoOrdenavelUnidades) => void;
  /** Celular: a página rola inteira, sem a moldura de altura travada. */
  rolagemNaPagina?: boolean;
  atualizando?: boolean;
  onAbrir: (unidade: UnidadeManutencao) => void;
  /** De useAlturaSemLinhaCortada no painel: a moldura mostra só linhas inteiras. */
  refTabela: React.RefObject<HTMLDivElement | null>;
  maxHeight: number | undefined;
}

export function TabelaUnidades({
  unidades,
  carregandoPrimeiraVez,
  comDuracaoSuspeita,
  ordenacao,
  onOrdenar,
  rolagemNaPagina = false,
  atualizando = false,
  onAbrir,
  refTabela,
  maxHeight,
}: TabelaUnidadesProps) {
  const colunas: Coluna[] = [
    { rotulo: "Unidade", largura: "w-[16%]", campo: "unidade" },
    { rotulo: "Modelo", largura: "w-[10%]", campo: "modelo" },
    { rotulo: "Responsável", largura: "w-[14%]", campo: "responsavel" },
    { rotulo: "Frequência", largura: "w-[12%]", campo: "frequencia" },
    { rotulo: "Última ronda", largura: "w-[10%]", campo: "ultima_ronda" },
    { rotulo: "Próxima ronda", largura: "w-[10%]", campo: "proxima_ronda" },
    // "Ocorrências" é a palavra mais longa dos cabeçalhos: a coluna precisa
    // dela inteira numa linha.
    { rotulo: "Ocorrências abertas", largura: "w-[12%]", campo: "ocorrencias" },
    ...(comDuracaoSuspeita
      ? [{ rotulo: "Duração suspeita", largura: "w-[12%]", campo: "duracao_suspeita" as const }]
      : []),
  ];

  return (
    // No celular a tabela cresce inteira e a página rola; no computador ela
    // ocupa o espaço que sobra e rola por dentro.
    <div
      className={cn(
        "flex flex-col px-4 pb-6 sm:px-7 sm:pb-7",
        rolagemNaPagina ? "shrink-0" : "min-h-0 flex-1",
      )}
    >
      {/* Mesmo padrão das tabelas do Gestão RH e da Matriz: moldura travada
          em linhas inteiras, rolagem por dentro e cabeçalho fixo. */}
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
          <table className="w-full min-w-[980px] table-fixed border-separate border-spacing-0">
            <thead>
              <tr>
                {colunas.map((coluna, indice) => (
                  <CabecalhoOrdenavel
                    key={coluna.campo}
                    campo={coluna.campo}
                    rotulo={coluna.rotulo}
                    ordenacao={ordenacao}
                    onOrdenar={onOrdenar}
                    className={cn(
                      "sticky top-0 border-b border-border bg-muted px-3 py-2.5 text-left text-[13px] font-bold tracking-wide text-muted-foreground uppercase",
                      indice === 0 ? CLASSE_CABECALHO_FIXO : CLASSE_CABECALHO,
                      coluna.largura,
                    )}
                  />
                ))}
                <th
                  className={cn(
                    "sticky top-0 w-[8%] border-b border-border bg-muted px-3 py-2.5",
                    CLASSE_CABECALHO,
                  )}
                >
                  <span className="sr-only">Atalhos</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {carregandoPrimeiraVez ? (
                Array.from({ length: 6 }, (_, indice) => (
                  <tr key={indice}>
                    {colunas.map((coluna) => (
                      <td key={coluna.campo} className="border-b border-border p-3">
                        <Skeleton className="h-4 w-20" />
                      </td>
                    ))}
                    <td className="border-b border-border p-3" />
                  </tr>
                ))
              ) : unidades.length === 0 ? (
                <tr>
                  <td colSpan={colunas.length + 1} className="px-4 py-12">
                    <div className="flex flex-col items-center gap-2 text-center text-muted-foreground">
                      <Building2 aria-hidden className="size-8" />
                      <span className="text-sm font-medium">Nenhuma unidade encontrada</span>
                    </div>
                  </td>
                </tr>
              ) : (
                unidades.map((unidade) => {
                  const { semResponsavel, semSalaAtiva } = motivosSemRondas(unidade);
                  return (
                  <tr
                    key={unidade.id}
                    onClick={() => onAbrir(unidade)}
                    className={cn(
                      "group h-[58px] cursor-pointer transition-colors hover:bg-secondary/5 [&>td]:border-b [&>td]:border-border last:[&>td]:border-b-0",
                      // Desativada: esmaecida (só consulta), sem opacidade na
                      // célula fixa, que precisa de fundo opaco ao rolar.
                      !unidade.ativa && "[&>td]:text-muted-foreground",
                    )}
                  >
                    {/* A <tr> segue como linha de tabela para o leitor de
                        tela; o teclado chega pelo botão com o nome. */}
                    <td className={cn("px-3 py-2.5", CLASSE_CELULA_FIXA)}>
                      <button
                        type="button"
                        onClick={(evento) => {
                          evento.stopPropagation();
                          onAbrir(unidade);
                        }}
                        title={unidade.nome}
                        className="block w-full truncate rounded text-left text-sm font-semibold focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                      >
                        {unidade.nome}
                      </button>
                      {!unidade.ativa && (
                        <span className="text-[11.5px] text-muted-foreground">Unidade desativada</span>
                      )}
                      {semSalaAtiva && (
                        <Etiqueta
                          texto="Sem sala ativa"
                          dica="A unidade não recebe rondas até ter uma sala ativa"
                        />
                      )}
                    </td>
                    {unidade.perfil ? (
                      <>
                        <td className="px-3 py-2.5 text-[13px]">
                          {ROTULO_MODELO[unidade.perfil.modelo_atendimento]}
                          {!unidade.perfil.ativo && (
                            <span className="block text-[11.5px] text-muted-foreground">Perfil desativado</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-[13px]" title={unidade.responsavel?.nome}>
                          {semResponsavel ? (
                            // O nome numa linha só, para a etiqueta caber nos
                            // 58 px da linha.
                            <>
                              <span className="block truncate leading-tight">
                                {unidade.responsavel?.nome ?? SEM_VALOR}
                              </span>
                              <Etiqueta
                                texto="Sem responsável"
                                dica="O responsável saiu da unidade ou foi desligado. A unidade não recebe rondas até ele ser trocado no perfil de manutenção."
                              />
                            </>
                          ) : (
                            // leading-tight: duas linhas cabem nos 58 px da linha,
                            // que o cálculo da moldura supõe iguais.
                            <span className="line-clamp-2 leading-tight break-words">
                              {unidade.responsavel?.nome ?? SEM_VALOR}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-[13px]">{textoDaFrequencia(unidade.perfil)}</td>
                      </>
                    ) : (
                      <>
                        <td className="px-3 py-2.5" title="Perfil de manutenção não cadastrado">
                          <span className="rounded-full bg-muted px-1.5 py-px text-[10px] font-bold whitespace-nowrap text-muted-foreground uppercase">
                            Sem perfil
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-[13px]">{SEM_VALOR}</td>
                        <td className="px-3 py-2.5 text-[13px]">{SEM_VALOR}</td>
                      </>
                    )}
                    <td className="px-3 py-2.5 text-[13px] tabular-nums">
                      {unidade.ultima_ronda ? formatarDataISO(unidade.ultima_ronda) : SEM_VALOR}
                    </td>
                    <td className="px-3 py-2.5 text-[13px] tabular-nums">
                      {unidade.proxima_ronda ? formatarDataISO(unidade.proxima_ronda) : SEM_VALOR}
                    </td>
                    <td className="px-3 py-2.5 text-[13px] tabular-nums">
                      {unidade.ocorrencias_abertas > 0 ? (
                        // Atalho para Ocorrências, filtrada pela unidade e só as em aberto.
                        <Link
                          href={`${ROTA_OCORRENCIAS}?unidade=${unidade.id}&status=abertas`}
                          onClick={(evento) => evento.stopPropagation()}
                          aria-label={`Ver as ${unidade.ocorrencias_abertas} ocorrências abertas de ${unidade.nome}`}
                          className="rounded-full hover:opacity-80 focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                        >
                          <Contagem valor={unidade.ocorrencias_abertas} cor="vermelho" />
                        </Link>
                      ) : (
                        <Contagem valor={unidade.ocorrencias_abertas} cor="vermelho" />
                      )}
                    </td>
                    {comDuracaoSuspeita && (
                      <td
                        className="px-3 py-2.5 text-[13px] tabular-nums"
                        title="Salas com inspeção de duração suspeita nos últimos 30 dias"
                      >
                        <Contagem valor={unidade.salas_duracao_suspeita} cor="ambar" />
                      </td>
                    )}
                    <td className="px-3 py-2.5 text-right">
                      <Link
                        href={rotaDasRondasDaUnidade(unidade.id)}
                        onClick={(evento) => evento.stopPropagation()}
                        title={`Rondas de ${unidade.nome}`}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[12.5px] font-medium text-secondary hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                      >
                        <CalendarCheck aria-hidden className="size-3.5" />
                        Rondas
                      </Link>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      {!carregandoPrimeiraVez && (
        <p className="shrink-0 pt-3 text-[12px] text-muted-foreground">
          {unidades.length} {unidades.length === 1 ? "unidade" : "unidades"}
        </p>
      )}
    </div>
  );
}
