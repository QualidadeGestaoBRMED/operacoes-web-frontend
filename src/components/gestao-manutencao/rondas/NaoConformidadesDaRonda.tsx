"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useOcorrencia, useOcorrencias } from "@/hooks/useOcorrenciasManutencao";
import {
  localDaOcorrencia,
  rotaDasOcorrenciasDaRonda,
  STATUS_FINAIS_OCORRENCIA,
} from "@/lib/ocorrenciasManutencao";
import { cn } from "@/lib/utils";
import type { Ocorrencia } from "@/types/gestaoManutencao";
import { FormConclusao } from "../ocorrencias/FormulariosDaOcorrencia";
import { SeloStatusOcorrencia } from "../ocorrencias/SeloStatusOcorrencia";

/** Ainda com o técnico: nem encerrada, nem esperando a validação. */
export function pendenteDoTecnico(ocorrencia: Pick<Ocorrencia, "status">): boolean {
  return (
    !STATUS_FINAIS_OCORRENCIA.includes(ocorrencia.status) &&
    ocorrencia.status !== "aguardando_validacao"
  );
}

function ordem(ocorrencia: Ocorrencia): number {
  if (pendenteDoTecnico(ocorrencia)) return 0;
  return ocorrencia.status === "aguardando_validacao" ? 1 : 2;
}

/** O serviço feito e a foto; com a validação ligada, vai para quem gere validar. */
function ModalConcluir({ ocorrenciaId, onFechar }: { ocorrenciaId: number | null; onFechar: () => void }) {
  const { ocorrencia, carregando, mensagemErro } = useOcorrencia(ocorrenciaId);
  return (
    <Dialog open={ocorrenciaId !== null} onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="scrollbar-discreta max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Concluir</DialogTitle>
          <DialogDescription>
            {ocorrencia ? `${localDaOcorrencia(ocorrencia)} · ${ocorrencia.descricao}` : " "}
          </DialogDescription>
        </DialogHeader>
        {carregando || (!ocorrencia && !mensagemErro) ? (
          <Skeleton className="h-40 w-full" />
        ) : !ocorrencia ? (
          <p role="alert" className="text-[13px] text-destructive">
            Não foi possível carregar a não conformidade: {mensagemErro}
          </p>
        ) : !ocorrencia.pode_concluir ? (
          <p className="text-[13px] text-muted-foreground">
            Esta não conformidade não pode ser concluída agora. Fale com quem gere a manutenção da
            unidade.
          </p>
        ) : (
          <FormConclusao ocorrencia={ocorrencia} onVoltar={onFechar} />
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * As não conformidades da ronda (STC-1155), cada uma com Concluir enquanto
 * está com o técnico. O pendente fica em vermelho, primeiro; a concluída
 * atualiza o card da ronda no Gestor de Demandas pelo backend.
 */
export function NaoConformidadesDaRonda({
  rondaId,
  podeGerir,
}: {
  rondaId: number;
  podeGerir: boolean;
}) {
  const { ocorrencias, carregandoPrimeiraVez, mensagemErro, recarregar } = useOcorrencias({
    ronda: rondaId,
  });
  const [concluindo, setConcluindo] = useState<number | null>(null);
  const lista = (ocorrencias ?? []).toSorted((a, b) => ordem(a) - ordem(b));
  const pendentes = lista.filter(pendenteDoTecnico).length;

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 text-[12px] font-bold tracking-wide text-muted-foreground uppercase">
          Não conformidades
          {pendentes > 0 && (
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-red-600 text-[11px] font-bold text-white normal-case">
              <span aria-hidden>{pendentes}</span>
              <span className="sr-only">{pendentes} em aberto</span>
            </span>
          )}
        </h2>
        {podeGerir && lista.length > 0 && (
          <Link
            href={rotaDasOcorrenciasDaRonda(rondaId)}
            className="text-[12.5px] font-medium text-secondary underline-offset-2 hover:underline"
          >
            Abrir em Ocorrências
          </Link>
        )}
      </div>

      {mensagemErro && !ocorrencias ? (
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-destructive">
          Não foi possível carregar as não conformidades.
          <Button type="button" variant="outline" size="sm" onClick={recarregar}>
            Tentar novamente
          </Button>
        </div>
      ) : carregandoPrimeiraVez ? (
        <Skeleton className="h-20 w-full rounded-lg" />
      ) : lista.length === 0 ? (
        <p className="inline-flex items-center gap-2 text-[13px] text-muted-foreground">
          <CheckCircle2 aria-hidden className="size-4 text-emerald-700" />
          Nenhuma não conformidade nesta ronda.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {lista.map((ocorrencia) => {
            const pendente = pendenteDoTecnico(ocorrencia);
            return (
              <li
                key={ocorrencia.id}
                className={cn(
                  "flex flex-col gap-2 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between",
                  // No celular o pendente é dito em texto; a barra lateral
                  // fica só no computador.
                  pendente && "sm:border-red-600/30 sm:border-l-4 sm:border-l-red-600",
                )}
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="text-[13px] font-semibold break-words">
                    {localDaOcorrencia(ocorrencia)}
                  </p>
                  <p className="text-[13px] break-words text-foreground">{ocorrencia.descricao}</p>
                  <SeloStatusOcorrencia status={ocorrencia.status} />
                  {pendente && (
                    <p className="text-[12.5px] font-medium text-foreground sm:hidden">
                      Pendente com o técnico
                    </p>
                  )}
                  {ocorrencia.status === "aguardando_validacao" && (
                    <p className="text-[12.5px] text-muted-foreground">
                      Concluída. Esperando a validação de quem gere a unidade.
                    </p>
                  )}
                </div>
                {pendente && (
                  <Button
                    type="button"
                    className="h-11 w-full shrink-0 sm:w-fit"
                    onClick={() => setConcluindo(ocorrencia.id)}
                  >
                    <CheckCircle2 aria-hidden />
                    Concluir
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <ModalConcluir ocorrenciaId={concluindo} onFechar={() => setConcluindo(null)} />
    </section>
  );
}
