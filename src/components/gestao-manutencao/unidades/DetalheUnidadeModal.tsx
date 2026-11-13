"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarCheck, DoorOpen, Settings2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUnidadeManutencao } from "@/hooks/useGestaoManutencao";
import { formatarDataISO } from "@/lib/gestaoRH";
import {
  motivosSemRondas,
  rotaDasRondasDaUnidade,
  ROTULO_MODELO,
  textoDaFrequencia,
} from "@/lib/gestaoManutencao";
import type { UnidadeManutencaoDetalhe } from "@/types/gestaoManutencao";
import { AbaPerfilManutencao } from "./AbaPerfilManutencao";
import { AbaSalasEquipamentos } from "./AbaSalasEquipamentos";

type Aba = "salas" | "perfil";

const CLASSE_ABA = "flex-none gap-1.5 rounded-none px-1 text-[13px] data-[state=active]:shadow-none";
const CLASSE_CONTEUDO = "scrollbar-discreta flex-1 overflow-y-auto p-5";

function CampoMeta({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">
        {rotulo}
      </span>
      <div className="text-sm font-medium text-foreground">{children}</div>
    </div>
  );
}

function ResumoDaUnidade({ unidade }: { unidade: UnidadeManutencaoDetalhe }) {
  const perfil = unidade.perfil;
  return (
    <>
      <CampoMeta rotulo="Modelo">
        {perfil ? ROTULO_MODELO[perfil.modelo_atendimento] : "Não cadastrado"}
        {perfil && !perfil.ativo && (
          <span className="block text-[12px] font-normal text-muted-foreground">Perfil desativado</span>
        )}
      </CampoMeta>
      <CampoMeta rotulo="Responsável">{unidade.responsavel?.nome ?? "—"}</CampoMeta>
      <CampoMeta rotulo="Frequência">{perfil ? textoDaFrequencia(perfil) : "—"}</CampoMeta>
      <CampoMeta rotulo="Última ronda">
        {unidade.ultima_ronda ? formatarDataISO(unidade.ultima_ronda) : "—"}
      </CampoMeta>
      <CampoMeta rotulo="Próxima ronda">
        {unidade.proxima_ronda ? formatarDataISO(unidade.proxima_ronda) : "—"}
      </CampoMeta>
      <Link
        href={rotaDasRondasDaUnidade(unidade.id)}
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-secondary hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
      >
        <CalendarCheck aria-hidden className="size-3.5" />
        Ver as rondas
      </Link>
      <CampoMeta rotulo="Ocorrências abertas">{unidade.ocorrencias_abertas}</CampoMeta>
      {unidade.salas_duracao_suspeita !== null && (
        <CampoMeta rotulo="Duração suspeita (30 dias)">
          {unidade.salas_duracao_suspeita}{" "}
          {unidade.salas_duracao_suspeita === 1 ? "sala" : "salas"}
        </CampoMeta>
      )}
    </>
  );
}

/**
 * Cada aba só carrega quando é aberta pela primeira vez e, depois, fica
 * montada (escondida quando inativa): trocar de aba não descarta o perfil
 * em edição nem a sala aberta. Mesmo padrão do modal do colaborador.
 */
function AbasDaUnidade({ unidade }: { unidade: UnidadeManutencaoDetalhe }) {
  // Sem perfil, ou com o responsável que não vale mais, quem gere começa
  // pelo perfil: é lá que se resolve, e sem isso não há ronda.
  const abaInicial: Aba =
    unidade.pode_gerir && (!unidade.perfil || motivosSemRondas(unidade).semResponsavel)
      ? "perfil"
      : "salas";
  const [abaAtiva, setAba] = useState<Aba>(abaInicial);
  const [visitadas, setVisitadas] = useState<Set<Aba>>(() => new Set([abaInicial]));

  function trocar(aba: Aba) {
    setAba(aba);
    setVisitadas((atuais) => (atuais.has(aba) ? atuais : new Set([...atuais, aba])));
  }

  return (
    <Tabs value={abaAtiva} onValueChange={(valor) => trocar(valor as Aba)} className="min-h-0 min-w-0 flex-1 gap-0">
      <TabsList
        variant="line"
        className="h-11 w-full justify-start gap-4 rounded-none border-b border-border bg-transparent px-5"
      >
        <TabsTrigger value="salas" className={CLASSE_ABA}>
          <DoorOpen aria-hidden className="size-3.5" />
          Salas e equipamentos
        </TabsTrigger>
        <TabsTrigger value="perfil" className={CLASSE_ABA}>
          <Settings2 aria-hidden className="size-3.5" />
          Perfil de manutenção
        </TabsTrigger>
      </TabsList>
      <TabsContent value="salas" forceMount hidden={abaAtiva !== "salas"} className={CLASSE_CONTEUDO}>
        {visitadas.has("salas") && (
          <AbaSalasEquipamentos unidade={unidade} onIrParaPerfil={() => trocar("perfil")} />
        )}
      </TabsContent>
      <TabsContent value="perfil" forceMount hidden={abaAtiva !== "perfil"} className={CLASSE_CONTEUDO}>
        {visitadas.has("perfil") && <AbaPerfilManutencaoDaUnidade unidade={unidade} />}
      </TabsContent>
    </Tabs>
  );
}

function AbaPerfilManutencaoDaUnidade({ unidade }: { unidade: UnidadeManutencaoDetalhe }) {
  const { salvarPerfil } = useUnidadeManutencao(unidade.id);
  return <AbaPerfilManutencao unidade={unidade} onSalvar={salvarPerfil} />;
}

/**
 * Detalhe da Unidade (Gestão de Manutenção), aberto pela URL. O resumo fica
 * na coluna da esquerda (no celular, some para as abas ganharem a altura);
 * as abas são Salas e equipamentos e Perfil de manutenção.
 */
export function DetalheUnidadeModal({
  unidadeId,
  onFechar,
}: {
  unidadeId: number | null;
  onFechar: () => void;
}) {
  // O diálogo anima a saída depois de fechar: até ela terminar, o modal
  // segue com a unidade que estava aberta (mesmo cuidado do colaborador).
  const [idExibido, setIdExibido] = useState(unidadeId);
  if (unidadeId !== null && unidadeId !== idExibido) {
    setIdExibido(unidadeId);
  }
  const { unidade, isLoading, mensagemErro, recarregar } = useUnidadeManutencao(idExibido);

  return (
    <Dialog open={unidadeId !== null} onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent
        onCloseAutoFocus={() => setIdExibido(null)}
        showCloseButton
        className="flex max-h-[88vh] w-full max-w-4xl flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl"
      >
        {isLoading || (!unidade && !mensagemErro) ? (
          <div className="flex flex-1 flex-col gap-4 p-6">
            <DialogTitle className="sr-only">Carregando unidade</DialogTitle>
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="mt-4 h-64 w-full" />
          </div>
        ) : !unidade ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-sm text-destructive">
            <DialogTitle className="sr-only">Unidade</DialogTitle>
            Não foi possível carregar a unidade: {mensagemErro}
            <Button type="button" variant="outline" size="sm" onClick={recarregar}>
              Tentar novamente
            </Button>
          </div>
        ) : (
          <>
            <DialogHeader className="gap-1.5 border-b border-border px-6 py-4">
              <DialogTitle className="text-[17px] leading-snug font-semibold text-foreground">
                {unidade.nome}
              </DialogTitle>
              <DialogDescription className="text-[12.5px] text-muted-foreground">
                {unidade.perfil
                  ? [
                      ROTULO_MODELO[unidade.perfil.modelo_atendimento],
                      unidade.responsavel?.nome,
                      textoDaFrequencia(unidade.perfil),
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : "Perfil de manutenção não cadastrado"}
              </DialogDescription>
              {!unidade.ativa && (
                <span className="w-fit rounded-full bg-slate-500 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase">
                  Unidade desativada
                </span>
              )}
              {unidade.ativa && unidade.perfil && !unidade.perfil.ativo && (
                <span className="w-fit rounded-full bg-slate-500 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase">
                  Perfil desativado
                </span>
              )}
            </DialogHeader>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden sm:grid sm:grid-cols-[210px_1fr]">
              <div className="scrollbar-discreta hidden flex-col gap-4 overflow-y-auto border-r border-border p-4.5 sm:flex">
                <ResumoDaUnidade unidade={unidade} />
              </div>
              <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                {/* key: trocar de unidade com o modal aberto recomeça as abas. */}
                <AbasDaUnidade key={unidade.id} unidade={unidade} />
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
