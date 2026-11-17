"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight, Ellipsis, KeyRound, Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useHojeDasRondas, useRonda } from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import {
  horaCurta,
  horarioDaRonda,
  iniciarInspecao,
  podeEncerrar,
  ROTA_RONDAS,
  rotaDaInspecao,
  ROTULO_ORIGEM_RONDA,
  rotuloCurtoDaData,
} from "@/lib/gestaoManutencao";
import type { RondaDetalhe, SalaDaRonda } from "@/types/gestaoManutencao";
import { SeloSituacaoSalaDaRonda } from "../inspecao/SeloSituacaoSalaDaRonda";
import { ModalEncerrarRonda } from "./ModalEncerrarRonda";
import { ModalLiberarSemQr } from "./ModalLiberarSemQr";
import { SeloSituacaoRonda } from "./SeloSituacaoRonda";

// A ronda em curso muda enquanto a tela está aberta (outra pessoa inicia ou
// finaliza salas): busca de novo a cada 20 s com a aba visível.
const ATUALIZAR_RONDA_MS = 20_000;

const RONDA_EM_CURSO = new Set(["prevista", "em_andamento"]);

function horarioDaSala(sala: SalaDaRonda): string | null {
  if (!sala.inicio) return null;
  return sala.fim ? `${horaCurta(sala.inicio)} às ${horaCurta(sala.fim)}` : `desde ${horaCurta(sala.inicio)}`;
}

function LinhaDaSala({
  sala,
  posicao,
  podeIniciarLiberada,
  podeLiberar,
  iniciando,
  onIniciar,
  onLiberar,
}: {
  sala: SalaDaRonda;
  posicao: number;
  podeIniciarLiberada: boolean;
  podeLiberar: boolean;
  iniciando: boolean;
  onIniciar: () => void;
  onLiberar: () => void;
}) {
  const liberada = sala.origem === "liberada_sem_qr";
  const conteudo = (
    <>
      <span className="w-6 shrink-0 text-center text-[12px] font-semibold text-muted-foreground tabular-nums">
        {posicao}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[14px] font-medium text-foreground">{sala.nome}</span>
        <span className="flex flex-wrap items-center gap-x-1.5 text-[12px] text-muted-foreground">
          {horarioDaSala(sala)}
          {liberada && <span className="font-medium text-foreground">Liberada sem QR Code</span>}
          {sala.duracao_suspeita && (
            <span className="font-medium text-amber-800">Duração suspeita</span>
          )}
        </span>
      </span>
      <SeloSituacaoSalaDaRonda situacao={sala.situacao} />
    </>
  );

  return (
    <li className="flex flex-col gap-2 py-2.5">
      <div className="flex items-center gap-1">
        {sala.inspecao !== null && sala.situacao !== "pendente" ? (
          <Link
            href={rotaDaInspecao(sala.inspecao)}
            className="-mx-2 flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-2 py-1 hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
          >
            {conteudo}
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2.5 py-1">{conteudo}</div>
        )}
        {/* Liberar sem QR Code é exceção: no menu da sala, e não um botão em
            cada linha (com muitas salas, a lista virava uma fila de botões). */}
        {podeLiberar && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-9 shrink-0"
                aria-label={`Ações de ${sala.nome}`}
              >
                <Ellipsis aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onLiberar}>
                <KeyRound aria-hidden className="size-3.5" />
                Liberar sem QR Code
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {podeIniciarLiberada && (
        <div className="pl-8.5">
          <Button type="button" size="sm" className="h-9" disabled={iniciando} onClick={onIniciar}>
            <Play aria-hidden />
            Iniciar inspeção
          </Button>
        </div>
      )}
    </li>
  );
}

/**
 * Tela Ronda (STC-1038): as salas da ronda na ordem do roteiro, com a
 * situação de cada uma; abre a inspeção da sala já iniciada. A sala
 * liberada sem QR Code (por quem gere a unidade, na ronda de hoje) é
 * iniciada por aqui e finalizada na própria inspeção.
 */
export function PaginaRonda({ id }: { id: number }) {
  const router = useRouter();
  const { user } = useAuth();
  const hoje = useHojeDasRondas();
  const { ronda, isLoading, mensagemErro, recarregar } = useRonda(id, {
    atualizarACada: ATUALIZAR_RONDA_MS,
  });
  const [encerrando, setEncerrando] = useState(false);
  const [liberando, setLiberando] = useState<SalaDaRonda | null>(null);
  const [iniciando, setIniciando] = useState<number | null>(null);

  if (mensagemErro && !ronda) {
    return (
      <div className="flex flex-col items-center gap-3 p-10 text-center text-sm text-destructive">
        Não foi possível carregar a ronda: {mensagemErro}
        <Button type="button" variant="outline" size="sm" onClick={recarregar}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (isLoading || !ronda) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-5">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }

  const ehResponsavel = ronda.responsavel.tipo === "usuario" && ronda.responsavel.id === user?.usuarioId;
  const deHojeEmCurso = ronda.data_prevista === hoje && RONDA_EM_CURSO.has(ronda.situacao);
  const finalizadas = ronda.salas.filter((sala) => sala.situacao === "finalizada").length;

  async function iniciarLiberada(sala: SalaDaRonda) {
    setIniciando(sala.sala);
    try {
      const inspecao = await iniciarInspecao({ ronda: ronda!.id, sala: sala.sala });
      router.push(rotaDaInspecao(inspecao.id));
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
      recarregar();
    } finally {
      setIniciando(null);
    }
  }

  return (
    <div className="scrollbar-discreta flex h-full min-h-0 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5">
        <header className="flex flex-col gap-3">
          <Link
            href={ROTA_RONDAS}
            className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
          >
            <ArrowLeft aria-hidden className="size-3.5" />
            Rondas
          </Link>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl font-semibold break-words">{ronda.unidade_nome}</h1>
              <p className="text-[13px] text-muted-foreground">
                {ronda.data_prevista === hoje ? "Hoje" : rotuloCurtoDaData(ronda.data_prevista)}
                {ronda.origem !== "programada" && ` · ${ROTULO_ORIGEM_RONDA[ronda.origem]}`}
                {` · ${ronda.responsavel.nome}`}
                {horarioDaRonda(ronda) && ` · ${horarioDaRonda(ronda)}`}
              </p>
            </div>
            <SeloSituacaoRonda situacao={ronda.situacao} />
          </div>
          {ronda.salas_total !== null && (
            <p className="text-[13px] text-foreground">
              {finalizadas} de {ronda.salas.length}{" "}
              {ronda.salas.length === 1 ? "sala finalizada" : "salas finalizadas"}
            </p>
          )}
          {ronda.situacao === "prevista" && ehResponsavel && ronda.data_prevista === hoje && (
            <p className="rounded-md border border-secondary/30 bg-secondary/5 px-3 py-2 text-[13px]">
              Para começar, leia o QR Code de qualquer sala. A ordem abaixo é o roteiro sugerido.
            </p>
          )}
          {podeEncerrar(ronda, user?.usuarioId) && (
            <Button
              type="button"
              // Com todas as salas feitas, encerrar é o próximo passo.
              variant={
                ronda.salas.length > 0 && finalizadas === ronda.salas.length ? "default" : "outline"
              }
              className="h-10 w-full sm:w-fit"
              onClick={() => setEncerrando(true)}
            >
              Encerrar ronda
            </Button>
          )}
        </header>

        <section className="flex flex-col">
          <h2 className="text-[12px] font-bold tracking-wide text-muted-foreground uppercase">
            Salas ({ronda.salas.length})
          </h2>
          {ronda.salas.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-muted-foreground">
              A unidade não tem sala ativa.
            </p>
          ) : (
            <ol className="divide-y divide-border">
              {ronda.salas.map((sala, indice) => (
                <LinhaDaSala
                  key={sala.sala}
                  sala={sala}
                  posicao={indice + 1}
                  podeIniciarLiberada={
                    ehResponsavel &&
                    deHojeEmCurso &&
                    sala.origem === "liberada_sem_qr" &&
                    sala.situacao === "pendente"
                  }
                  podeLiberar={
                    ronda.pode_gerir &&
                    deHojeEmCurso &&
                    sala.situacao === "pendente" &&
                    sala.origem !== "liberada_sem_qr"
                  }
                  iniciando={iniciando === sala.sala}
                  onIniciar={() => void iniciarLiberada(sala)}
                  onLiberar={() => setLiberando(sala)}
                />
              ))}
            </ol>
          )}
        </section>
      </div>

      <ModalEncerrarRonda
        ronda={encerrando ? ronda : null}
        onFechar={() => {
          setEncerrando(false);
          recarregar();
        }}
      />
      <ModalLiberarSemQr
        ronda={ronda as RondaDetalhe}
        sala={liberando}
        onFechar={() => setLiberando(null)}
        onLiberada={() => recarregar()}
      />
    </div>
  );
}
