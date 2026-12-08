import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, CalendarX, EllipsisVertical, Square } from "lucide-react";
import { CabecalhoOrdenavel } from "@/components/CabecalhoOrdenavel";
import {
  CLASSE_CABECALHO,
  CLASSE_CABECALHO_FIXO,
  CLASSE_CELULA_FIXA,
  CLASSE_ROLAGEM_SEM_FADE_INICIAL,
} from "@/components/gestao-rh/colunaFixa";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { formatarDataISO } from "@/lib/gestaoRH";
import {
  diaDaSemanaCurto,
  horarioDaRonda,
  podeEncerrar,
  podeRemarcar,
  ROTULO_ORIGEM_RONDA,
  type CampoOrdenavelRondas,
  rotaDaRonda,
} from "@/lib/gestaoManutencao";
import { rotaDasOcorrenciasDaRonda } from "@/lib/ocorrenciasManutencao";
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
  { rotulo: "Data", largura: "w-[14%]", campo: "data" },
  { rotulo: "Unidade", largura: "w-[20%]", campo: "unidade" },
  { rotulo: "Responsável", largura: "w-[19%]", campo: "responsavel" },
  { rotulo: "Situação", largura: "w-[16%]", campo: "situacao" },
  { rotulo: "Salas", largura: "w-[13%]", campo: "salas" },
  { rotulo: "Ocorrências", largura: "w-[12%]", campo: "ocorrencias" },
  { rotulo: "", largura: "w-[6%]", campo: null },
];

const SEM_VALOR = <span className="text-muted-foreground/70">—</span>;

// Linha de hoje: fundo leve, já misturado na célula congelada, que precisa
// de fundo opaco ao rolar para o lado.
const CLASSE_LINHA_DE_HOJE =
  "[&>td]:bg-[color-mix(in_oklab,var(--secondary)_6%,var(--card))]";

const CLASSE_TH =
  "sticky top-0 border-b border-border bg-muted px-3 py-2.5 text-left text-[13px] font-bold tracking-wide text-muted-foreground uppercase";

/** Embaixo da data: o dia da semana e o que foge da programação. */
function DetalheDaData({ ronda, hoje }: { ronda: Ronda; hoje: string }) {
  const partes: React.ReactNode[] = [
    ronda.data_prevista === hoje ? (
      <strong key="hoje" className="font-semibold text-foreground">
        hoje
      </strong>
    ) : (
      diaDaSemanaCurto(ronda.data_prevista)
    ),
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

/**
 * As ocorrências abertas pela ronda, levando a Ocorrências filtradas por ela
 * (o mesmo link do card no Gestor de Demandas). As que esperam validação
 * aparecem à parte: para quem gere, ainda pedem ação.
 */
function OcorrenciasDaRonda({ ronda }: { ronda: Ronda }) {
  if (ronda.ocorrencias_abertas === 0) return SEM_VALOR;
  const aValidar = ronda.ocorrencias_aguardando_validacao;
  return (
    <Link
      href={rotaDasOcorrenciasDaRonda(ronda.id)}
      onClick={(evento) => evento.stopPropagation()}
      aria-label={`Ver ${
        ronda.ocorrencias_abertas === 1
          ? "a ocorrência aberta"
          : `as ${ronda.ocorrencias_abertas} ocorrências abertas`
      } da ronda de ${formatarDataISO(ronda.data_prevista)} em ${ronda.unidade_nome}`}
      className="block rounded font-semibold text-destructive hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
    >
      {ronda.ocorrencias_abertas} {ronda.ocorrencias_abertas === 1 ? "aberta" : "abertas"}
      {aValidar > 0 && (
        <span className="mt-0.5 block text-[11.5px] font-medium text-muted-foreground">
          {aValidar} a validar
        </span>
      )}
    </Link>
  );
}

/**
 * Ações da linha num menu "⋯": a lista fica limpa, e Encerrar, que quem
 * gere usa só por exceção (no dia a dia quem encerra é o responsável), não
 * fica a um clique por engano.
 */
function AcoesDaRonda({
  ronda,
  usuarioId,
  onRemarcar,
  onEncerrar,
}: {
  ronda: Ronda;
  usuarioId: number | undefined;
  onRemarcar: (ronda: Ronda) => void;
  onEncerrar: (ronda: Ronda) => void;
}) {
  const remarcar = podeRemarcar(ronda);
  const encerrar = podeEncerrar(ronda, usuarioId);
  if (!remarcar && !encerrar) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Ações da ronda de ${ronda.unidade_nome} em ${formatarDataISO(ronda.data_prevista)}`}
          className="size-8"
        >
          <EllipsisVertical aria-hidden className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {remarcar && (
          <DropdownMenuItem onSelect={() => onRemarcar(ronda)}>
            <CalendarClock aria-hidden className="size-3.5" />
            Remarcar
          </DropdownMenuItem>
        )}
        {encerrar && (
          <DropdownMenuItem variant="destructive" onSelect={() => onEncerrar(ronda)}>
            <Square aria-hidden className="size-3.5" />
            Encerrar ronda
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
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
  const router = useRouter();
  // Ao abrir, a tabela rola até a primeira ronda de hoje, o que quem gere
  // mais olha: com a semana anterior antes dela, hoje ficaria no meio da
  // lista. Só uma vez, e só na ordem padrão (por data) e com a rolagem por
  // dentro (no celular a página rola inteira).
  const jaRolouParaHoje = useRef(false);
  useEffect(() => {
    if (jaRolouParaHoje.current || carregandoPrimeiraVez) return;
    jaRolouParaHoje.current = true;
    const moldura = refTabela.current;
    if (!moldura || ordenacao || rolagemNaPagina) return;
    const linha = moldura.querySelector<HTMLElement>("tr[data-hoje]");
    if (!linha) return;
    const cabecalho = moldura.querySelector("thead")?.getBoundingClientRect().height ?? 0;
    moldura.scrollTop = Math.max(0, linha.offsetTop - cabecalho);
  }, [carregandoPrimeiraVez, ordenacao, rolagemNaPagina, refTabela]);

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
          <table className="w-full min-w-[900px] table-fixed border-separate border-spacing-0">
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
                    data-hoje={ronda.data_prevista === hoje || undefined}
                    // A linha abre a tela Ronda (STC-1038); o teclado chega
                    // pelo link da data.
                    onClick={() => router.push(rotaDaRonda(ronda.id))}
                    className={cn(
                      "h-[58px] cursor-pointer transition-colors hover:bg-secondary/5 [&>td]:border-b [&>td]:border-border last:[&>td]:border-b-0",
                      ronda.data_prevista === hoje && CLASSE_LINHA_DE_HOJE,
                    )}
                  >
                    <td className={cn("px-3 py-2.5", CLASSE_CELULA_FIXA)}>
                      <Link
                        href={rotaDaRonda(ronda.id)}
                        onClick={(evento) => evento.stopPropagation()}
                        aria-label={`Abrir a ronda de ${formatarDataISO(ronda.data_prevista)} em ${ronda.unidade_nome}`}
                        className="block rounded text-sm font-semibold tabular-nums focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                      >
                        {formatarDataISO(ronda.data_prevista)}
                      </Link>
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
                      {horarioDaRonda(ronda) && (
                        <span className="mt-0.5 block text-[11.5px] text-muted-foreground tabular-nums">
                          {horarioDaRonda(ronda)}
                        </span>
                      )}
                      {ronda.pode_validar && (
                        <span className="mt-0.5 block text-[11.5px] font-semibold text-amber-800">
                          Aguardando validação
                        </span>
                      )}
                    </td>
                    <td
                      className="px-3 py-2.5 text-[13px] tabular-nums"
                      title={
                        ronda.salas_total
                          ? "Salas finalizadas de todas as salas da ronda"
                          : "As salas entram na ronda quando ela começa"
                      }
                    >
                      {ronda.salas_total
                        ? `${ronda.salas_finalizadas ?? 0} de ${ronda.salas_total}`
                        : SEM_VALOR}
                      {/* Só quem gere a unidade recebe a contagem (nula para os demais). */}
                      {(ronda.salas_duracao_suspeita ?? 0) > 0 && (
                        <span
                          className="mt-0.5 block text-[11.5px] font-medium text-amber-800"
                          title="Salas finalizadas em menos tempo que o mínimo dos Parâmetros de Manutenção"
                        >
                          {ronda.salas_duracao_suspeita} com duração suspeita
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-[13px] tabular-nums">
                      <OcorrenciasDaRonda ronda={ronda} />
                    </td>
                    {/* As ações abrem modais: não abrem a ronda junto. */}
                    <td className="px-2 py-2.5 text-right" onClick={(evento) => evento.stopPropagation()}>
                      <AcoesDaRonda
                        ronda={ronda}
                        usuarioId={usuarioId}
                        onRemarcar={onRemarcar}
                        onEncerrar={onEncerrar}
                      />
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
