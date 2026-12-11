"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, CalendarX } from "lucide-react";
import type { OrdemNoCelular } from "@/components/OrdenarNoCelular";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { dataDaRondaNoCartao } from "@/components/gestao-manutencao/ocorrencias/datasNoCartao";
import { formatarDataISO } from "@/lib/gestaoRH";
import {
  podeRemarcar,
  ROTULO_ORIGEM_RONDA,
  rotaDaRonda,
  type CampoOrdenavelRondas,
} from "@/lib/gestaoManutencao";
import { rotaDasOcorrenciasDaRonda } from "@/lib/ocorrenciasManutencao";
import { cn } from "@/lib/utils";
import type { Ronda } from "@/types/gestaoManutencao";
import { SeloSituacaoRonda } from "./SeloSituacaoRonda";
import { AcoesDaRonda } from "./TabelaRondas";

/**
 * O "Ordenar" das Rondas no celular: os campos da tabela do computador. A
 * padrão põe as de hoje primeiro (ver `hojePrimeiro`).
 */
export const ORDENS_DA_LISTA_DE_RONDAS_NO_CELULAR: OrdemNoCelular<CampoOrdenavelRondas>[] = [
  { valor: "hoje", rotulo: "Hoje primeiro", ordenacao: null },
  { valor: "recentes", rotulo: "Mais recentes", ordenacao: { campo: "data", direcao: "desc" } },
  { valor: "antigas", rotulo: "Mais antigas", ordenacao: { campo: "data", direcao: "asc" } },
  { valor: "unidade", rotulo: "Unidade (A a Z)", ordenacao: { campo: "unidade", direcao: "asc" } },
  {
    valor: "responsavel",
    rotulo: "Responsável (A a Z)",
    ordenacao: { campo: "responsavel", direcao: "asc" },
  },
  { valor: "situacao", rotulo: "Situação", ordenacao: { campo: "situacao", direcao: "asc" } },
  { valor: "salas", rotulo: "Menos salas feitas", ordenacao: { campo: "salas", direcao: "asc" } },
  {
    valor: "ocorrencias",
    rotulo: "Mais ocorrências abertas",
    ordenacao: { campo: "ocorrencias", direcao: "desc" },
  },
];

/**
 * Ordem padrão no celular: as de hoje, depois as que passaram (da mais
 * recente para trás) e por último as que vêm. No computador, a tabela rola
 * até hoje; no celular a página rola inteira, e hoje ficaria no meio.
 */
export function hojePrimeiro(rondas: Ronda[], hoje: string): Ronda[] {
  const grupo = (ronda: Ronda) =>
    ronda.data_prevista === hoje ? 0 : ronda.data_prevista < hoje ? 1 : 2;
  return rondas.toSorted((a, b) => {
    const porGrupo = grupo(a) - grupo(b);
    if (porGrupo !== 0) return porGrupo;
    // As que passaram, da mais recente para trás; as que vêm, da mais próxima.
    return grupo(a) === 1
      ? b.data_prevista.localeCompare(a.data_prevista)
      : a.data_prevista.localeCompare(b.data_prevista);
  });
}

function CartaoDaRonda({
  ronda,
  hoje,
  onRemarcar,
  onEncerrar,
}: {
  ronda: Ronda;
  hoje: string;
  onRemarcar: (ronda: Ronda) => void;
  onEncerrar: (ronda: Ronda) => void;
}) {
  const router = useRouter();
  const ehDeHoje = ronda.data_prevista === hoje;
  const suspeitas = ronda.salas_duracao_suspeita ?? 0;
  // Sem horário: o selo e as salas dizem o andamento, a duração suspeita já é
  // marcada, e início e fim ficam na tela da ronda.
  const detalhes = [
    dataDaRondaNoCartao(ronda.data_prevista, hoje),
    ronda.responsavel.nome,
    ronda.origem !== "programada" ? ROTULO_ORIGEM_RONDA[ronda.origem] : null,
    ronda.remarcada ? "Remarcada" : null,
  ].filter(Boolean);
  const remarcarNoCartao = ronda.situacao === "nao_realizada" && podeRemarcar(ronda);

  return (
    <li
      // O cartão abre a ronda, como a linha da tabela; o teclado chega pelo
      // link do título.
      onClick={() => router.push(rotaDaRonda(ronda.id))}
      // A de hoje se distingue pelo "hoje" em negrito, não pela borda.
      className="flex cursor-pointer flex-col gap-1.5 rounded-lg border border-border bg-card px-3.5 py-3 transition-colors active:bg-secondary/5"
    >
      <div className="flex items-start gap-2">
        <Link
          href={rotaDaRonda(ronda.id)}
          onClick={(evento) => evento.stopPropagation()}
          aria-label={`Abrir a ronda de ${formatarDataISO(ronda.data_prevista)} em ${ronda.unidade_nome}`}
          className="min-w-0 flex-1 rounded text-[15px] leading-snug font-semibold text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {ronda.unidade_nome}
        </Link>
        <SeloSituacaoRonda situacao={ronda.situacao} className="mt-0.5 shrink-0" />
        {/* As ações abrem modais: não abrem a ronda junto. */}
        <div className="-mt-1 -mr-2 shrink-0" onClick={(evento) => evento.stopPropagation()}>
          <AcoesDaRonda ronda={ronda} onRemarcar={onRemarcar} onEncerrar={onEncerrar} />
        </div>
      </div>
      <p className="text-[13px] leading-snug text-muted-foreground">
        {detalhes.map((parte, indice) => (
          <span key={indice}>
            {indice > 0 && " · "}
            {indice === 0 && ehDeHoje ? (
              <strong className="font-semibold text-foreground">{parte}</strong>
            ) : (
              parte
            )}
          </span>
        ))}
      </p>

      {ronda.situacao === "em_andamento" && ronda.salas_total ? (
        <div
          role="progressbar"
          aria-label="Salas finalizadas"
          aria-valuemin={0}
          aria-valuemax={ronda.salas_total}
          aria-valuenow={ronda.salas_finalizadas ?? 0}
          className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-cyan-700"
            style={{ width: `${((ronda.salas_finalizadas ?? 0) / ronda.salas_total) * 100}%` }}
          />
        </div>
      ) : null}

      {(ronda.salas_total || ronda.ocorrencias_abertas > 0 || ronda.pode_validar) && (
        <p className="flex flex-wrap items-center gap-x-1.5 text-[13px]">
          {ronda.salas_total ? (
            <span className="tabular-nums">
              {ronda.salas_finalizadas ?? 0} de {ronda.salas_total} salas
            </span>
          ) : null}
          {/* Só quem gere a unidade recebe a contagem (nula para os demais). */}
          {suspeitas > 0 && (
            <span className="font-medium text-amber-800">
              · {suspeitas} com duração suspeita
            </span>
          )}
          {ronda.ocorrencias_abertas > 0 && (
            <>
              {ronda.salas_total ? <span aria-hidden>·</span> : null}
              <Link
                href={rotaDasOcorrenciasDaRonda(ronda.id)}
                onClick={(evento) => evento.stopPropagation()}
                className="rounded font-semibold text-destructive outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {ronda.ocorrencias_abertas}{" "}
                {ronda.ocorrencias_abertas === 1 ? "ocorrência aberta" : "ocorrências abertas"}
                {ronda.ocorrencias_aguardando_validacao > 0 &&
                  ` (${ronda.ocorrencias_aguardando_validacao} a validar)`}
              </Link>
            </>
          )}
          {ronda.pode_validar && (
            <span className="w-full font-semibold text-amber-800">Aguardando validação</span>
          )}
        </p>
      )}

      {remarcarNoCartao && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-0.5 h-10 w-fit gap-1.5 px-4 text-[13px]"
          onClick={(evento) => {
            evento.stopPropagation();
            onRemarcar(ronda);
          }}
        >
          <CalendarClock aria-hidden className="size-3.5" />
          Remarcar
        </Button>
      )}
    </li>
  );
}

/**
 * A lista de Rondas no celular (STC-1214): um cartão por ronda, no lugar da
 * tabela de 900 px. Mesmas informações e ações da linha da tabela.
 */
export function RondasEmCartoes({
  rondas,
  hoje,
  carregandoPrimeiraVez,
  atualizando,
  onRemarcar,
  onEncerrar,
}: {
  rondas: Ronda[];
  hoje: string;
  carregandoPrimeiraVez: boolean;
  atualizando: boolean;
  onRemarcar: (ronda: Ronda) => void;
  onEncerrar: (ronda: Ronda) => void;
}) {
  if (carregandoPrimeiraVez) {
    return (
      <div className="flex flex-col gap-2 px-4 pb-6" aria-busy>
        {Array.from({ length: 4 }, (_, indice) => (
          <Skeleton key={indice} className="h-[92px] w-full rounded-lg" />
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-col px-4 pb-6">
      {rondas.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-border bg-card px-4 py-10 text-center text-muted-foreground">
          <CalendarX aria-hidden className="size-8" />
          <span className="text-sm font-medium">Nenhuma ronda encontrada</span>
          <span className="text-[12.5px]">Mude o período ou os filtros.</span>
        </div>
      ) : (
        <ul
          aria-label="Rondas"
          aria-busy={atualizando || undefined}
          className={cn("flex flex-col gap-2 transition-opacity", atualizando && "opacity-60")}
        >
          {rondas.map((ronda) => (
            <CartaoDaRonda
              key={ronda.id}
              ronda={ronda}
              hoje={hoje}
              onRemarcar={onRemarcar}
              onEncerrar={onEncerrar}
            />
          ))}
        </ul>
      )}
      <p className="pt-3 text-[12px] text-muted-foreground">
        {rondas.length} {rondas.length === 1 ? "ronda" : "rondas"}
      </p>
    </div>
  );
}
