"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarCheck, CheckCircle2, ChevronRight, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { QUERY_MOBILE, useMediaQuery } from "@/hooks/useMediaQuery";
import { useHojeDasRondas, useRondas, useUnidadesManutencao } from "@/hooks/useGestaoManutencao";
import {
  horarioDaRonda,
  podeEncerrar,
  rotaDaRonda,
  ROTULO_ORIGEM_RONDA,
  rotuloCurtoDaData,
  somarDias,
} from "@/lib/gestaoManutencao";
import type { Ronda } from "@/types/gestaoManutencao";
import { BarraEmTrechos, TRECHO_VAZIO } from "../BarraEmTrechos";
import { LerQrCode } from "../LerQrCode";
import { ModalNovaOcorrencia } from "../ocorrencias/ModalNovaOcorrencia";
import { ModalEncerrarRonda } from "./ModalEncerrarRonda";
import { SeloSituacaoRonda } from "./SeloSituacaoRonda";
import { textoDoProgresso } from "./RoteiroDaRonda";

// Hoje e os próximos seis dias: a semana do profissional.
const DIAS_DA_SEMANA = 6;
// Rondas realizadas: as dos últimos 30 dias, com as pendências delas.
const DIAS_DAS_REALIZADAS = 30;
// Em andamento de um dia que já passou: feita, à espera do fechamento do dia.
const SITUACOES_REALIZADAS = new Set(["realizada", "realizada_parcialmente", "em_andamento"]);

/**
 * Ronda que o técnico já fez (STC-1155): a data e, em vermelho, quantas não
 * conformidades ainda estão com ele. Abre a ronda, onde ele as conclui.
 */
function CartaoRealizada({ ronda }: { ronda: Ronda }) {
  const aguardando = ronda.ocorrencias_aguardando_validacao;
  const pendentes = Math.max(ronda.ocorrencias_abertas - aguardando, 0);
  return (
    <li className="relative flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:bg-secondary/5">
      <div className="min-w-0">
        <Link
          href={rotaDaRonda(ronda.id)}
          title={ronda.unidade_nome}
          className="block truncate rounded text-[15px] font-semibold text-foreground after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-secondary"
        >
          {ronda.unidade_nome}
        </Link>
        <p className="text-[12.5px] text-muted-foreground">
          {rotuloCurtoDaData(ronda.data_prevista)}
          {ronda.origem !== "programada" && ` · ${ROTULO_ORIGEM_RONDA[ronda.origem]}`}
        </p>
        {pendentes > 0 ? (
          <>
            <p className="mt-1 text-[13px] font-medium text-red-700">
              {pendentes === 1
                ? "1 não conformidade para resolver"
                : `${pendentes} não conformidades para resolver`}
            </p>
            <p className="text-[12px] text-muted-foreground">Toque para abrir e resolver.</p>
          </>
        ) : aguardando > 0 ? (
          <p className="mt-1 text-[13px] text-muted-foreground">
            {aguardando === 1
              ? "1 esperando a validação"
              : `${aguardando} esperando a validação`}
          </p>
        ) : (
          <p className="mt-1 inline-flex items-center gap-1 text-[13px] text-emerald-800">
            <CheckCircle2 aria-hidden className="size-3.5" />
            Nada pendente
          </p>
        )}
      </div>
      {pendentes > 0 && (
        <span
          aria-hidden
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-red-600 text-[15px] font-bold text-white"
        >
          {pendentes}
        </span>
      )}
    </li>
  );
}

function CartaoRonda({
  ronda,
  hoje,
  onEncerrar,
}: {
  ronda: Ronda;
  hoje: string;
  onEncerrar: (ronda: Ronda) => void;
}) {
  const ehMobile = useMediaQuery(QUERY_MOBILE);
  const todasFeitas = Boolean(ronda.salas_total) && ronda.salas_finalizadas === ronda.salas_total;
  // No celular, com salas faltando, o passo é continuar: o Encerrar fica na
  // página da ronda e volta ao cartão com todas as salas feitas (STC-1216).
  const continuar = ehMobile && ronda.situacao === "em_andamento" && !todasFeitas;
  return (
    // O cartão inteiro abre a tela Ronda (STC-1038): o link do nome cobre o
    // cartão, e o Encerrar fica por cima dele.
    <li className="relative flex flex-col gap-2.5 rounded-lg border border-border bg-card p-4 transition-colors hover:bg-secondary/5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={rotaDaRonda(ronda.id)}
            title={ronda.unidade_nome}
            className="block truncate rounded text-[15px] font-semibold text-foreground after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-secondary"
          >
            {ronda.unidade_nome}
          </Link>
          <p className="text-[12.5px] text-muted-foreground">
            {ronda.data_prevista === hoje ? "Hoje" : rotuloCurtoDaData(ronda.data_prevista)}
            {ronda.origem !== "programada" && ` · ${ROTULO_ORIGEM_RONDA[ronda.origem]}`}
            {horarioDaRonda(ronda) && ` · ${horarioDaRonda(ronda)}`}
          </p>
        </div>
        <SeloSituacaoRonda situacao={ronda.situacao} />
      </div>
      {ronda.salas_total ? (
        <div className="flex flex-col gap-1.5">
          <BarraEmTrechos
            cores={Array.from({ length: ronda.salas_total }, (_, indice) =>
              indice < (ronda.salas_finalizadas ?? 0) ? "bg-emerald-600" : TRECHO_VAZIO,
            )}
          />
          <p className="text-[13px] text-foreground">
            {ehMobile
              ? textoDoProgresso(ronda.salas_finalizadas ?? 0, ronda.salas_total)
              : `${ronda.salas_finalizadas ?? 0} de ${ronda.salas_total} ${
                  ronda.salas_total === 1 ? "sala finalizada" : "salas finalizadas"
                }`}
          </p>
        </div>
      ) : (
        ronda.situacao === "prevista" &&
        ronda.data_prevista === hoje && (
          // A ronda começa na primeira sala lida (STC-1217): o botão fica por
          // cima do link que cobre o cartão.
          <div className="relative z-10 flex flex-col gap-2">
            <p className="text-[13px] text-muted-foreground">
              Para começar, leia o QR Code de qualquer sala.
            </p>
            {ehMobile && <LerQrCode />}
          </div>
        )
      )}
      {continuar ? (
        <Button asChild className="relative z-10 h-10 w-full">
          <Link href={rotaDaRonda(ronda.id)}>
            Continuar ronda
            <ChevronRight aria-hidden />
          </Link>
        </Button>
      ) : podeEncerrar(ronda) && (
        // Só para quem gere a unidade (a ronda surpresa da gestão, por
        // exemplo): quem executa fecha a ronda na última sala.
        <Button
          type="button"
          variant="outline"
          className="relative z-10 h-10 w-full sm:w-fit"
          onClick={() => onEncerrar(ronda)}
        >
          Encerrar ronda
        </Button>
      )}
    </li>
  );
}

function Secao({
  titulo,
  rondas,
  hoje,
  onEncerrar,
}: {
  titulo: string;
  rondas: Ronda[];
  hoje: string;
  onEncerrar: (ronda: Ronda) => void;
}) {
  if (rondas.length === 0) return null;
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-[12px] font-bold tracking-wide text-muted-foreground uppercase">
        {titulo}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {rondas.map((ronda) => (
          <CartaoRonda
            key={ronda.id}
            ronda={ronda}
            hoje={hoje}
            onEncerrar={onEncerrar}
          />
        ))}
      </ul>
    </section>
  );
}

/**
 * Rondas do profissional: as dele, de hoje e dos próximos dias, em cartões
 * pensados para o celular. A API já devolve só as atribuídas a ele. Em cima,
 * "Registrar um problema" (STC-1152): a corretiva do que não tem QR Code
 * (corredor, área externa), nas unidades dele, com a sala opcional.
 */
export function CartoesRondasProfissional() {
  const hoje = useHojeDasRondas();
  const periodo = { data_de: hoje, data_ate: somarDias(hoje, DIAS_DA_SEMANA) };
  const { rondas, carregandoPrimeiraVez, mensagemErro, recarregar } = useRondas(periodo);
  const {
    rondas: anteriores,
    carregandoPrimeiraVez: carregandoRealizadas,
    mensagemErro: erroDasRealizadas,
    recarregar: recarregarRealizadas,
  } = useRondas({
    data_de: somarDias(hoje, -DIAS_DAS_REALIZADAS),
    data_ate: somarDias(hoje, -1),
  });
  const realizadas = (anteriores ?? [])
    .filter((ronda) => ronda.data_prevista < hoje && SITUACOES_REALIZADAS.has(ronda.situacao))
    .toSorted((a, b) => b.data_prevista.localeCompare(a.data_prevista) || b.id - a.id);
  const [encerrando, setEncerrando] = useState<Ronda | null>(null);
  const [registrando, setRegistrando] = useState(false);
  const {
    unidades,
    carregandoPrimeiraVez: carregandoUnidades,
    mensagemErro: erroUnidades,
    recarregar: recarregarUnidades,
  } = useUnidadesManutencao();
  const unidadesDoTecnico = useMemo(
    () =>
      (unidades ?? [])
        .filter((unidade) => unidade.ativa)
        .map((unidade) => ({ id: unidade.id, nome: unidade.nome }))
        .toSorted((a, b) => a.nome.localeCompare(b.nome)),
    [unidades],
  );

  const deHoje = (rondas ?? []).filter((ronda) => ronda.data_prevista === hoje);
  const proximas = (rondas ?? []).filter((ronda) => ronda.data_prevista > hoje);

  return (
    <div className="scrollbar-discreta h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-5 sm:px-7">
        {/* Sem a lista de unidades, o botão não tem onde registrar: enquanto
            ela carrega, o espaço dele; se falhar, o motivo e Tentar novamente. */}
        {carregandoUnidades ? (
          <Skeleton aria-label="Carregando as suas unidades" className="h-12 w-full sm:w-56" />
        ) : erroUnidades && !unidades ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[12.5px] text-destructive"
          >
            Não foi possível carregar as suas unidades para registrar um problema.
            <Button type="button" variant="outline" size="sm" onClick={recarregarUnidades}>
              Tentar novamente
            </Button>
          </div>
        ) : unidadesDoTecnico.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <Button
              type="button"
              variant="outline"
              className="h-12 w-full text-[15px] sm:w-fit"
              onClick={() => setRegistrando(true)}
            >
              <TriangleAlert aria-hidden />
              Registrar um problema
            </Button>
            <p className="text-[12.5px] text-muted-foreground">
              Na sala, leia o QR Code da porta. Para corredor, área externa ou outro lugar sem QR
              Code, registre por aqui.
            </p>
          </div>
        )}
        {mensagemErro && rondas && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[12.5px] text-destructive"
          >
            Não foi possível atualizar as suas rondas; as abaixo podem estar desatualizadas.
            <Button type="button" variant="outline" size="sm" onClick={recarregar}>
              Tentar novamente
            </Button>
          </div>
        )}
        {mensagemErro && !rondas ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center text-sm text-destructive">
            Não foi possível carregar as suas rondas: {mensagemErro}
            <Button type="button" variant="outline" size="sm" onClick={recarregar}>
              Tentar novamente
            </Button>
          </div>
        ) : carregandoPrimeiraVez ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : deHoje.length === 0 && proximas.length === 0 && realizadas.length > 0 ? (
          // Com pendência de ronda passada, o aviso fica discreto: o que pede
          // atenção é a seção de baixo.
          <p className="rounded-lg border border-dashed border-border px-4 py-3 text-[13px] text-muted-foreground">
            Nenhuma ronda para você nos próximos 7 dias.
          </p>
        ) : deHoje.length === 0 && proximas.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
            <CalendarCheck aria-hidden className="size-8" />
            <span className="text-sm font-medium">Nenhuma ronda para você nos próximos 7 dias</span>
          </div>
        ) : (
          <>
            {deHoje.length === 0 && (
              <p className="rounded-lg border border-dashed border-border px-4 py-3 text-[13px] text-muted-foreground">
                Nenhuma ronda para você hoje.
              </p>
            )}
            <Secao titulo="Hoje" rondas={deHoje} hoje={hoje} onEncerrar={setEncerrando} />
            <Secao
              titulo="Próximos dias"
              rondas={proximas}
              hoje={hoje}
              onEncerrar={setEncerrando}
            />
          </>
        )}
        {/* Sem a lista, o técnico acharia que não tem nada pendente: o
            espaço dela enquanto carrega, e o aviso se falhar. */}
        {carregandoRealizadas && (
          <Skeleton aria-label="Carregando as rondas realizadas" className="h-24 w-full" />
        )}
        {erroDasRealizadas && !anteriores && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[12.5px] text-destructive"
          >
            Não foi possível carregar as rondas realizadas.
            <Button type="button" variant="outline" size="sm" onClick={recarregarRealizadas}>
              Tentar novamente
            </Button>
          </div>
        )}
        {realizadas.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <h2 className="text-[12px] font-bold tracking-wide text-muted-foreground uppercase">
              Rondas realizadas
              <span className="ml-1.5 font-normal normal-case">(últimos {DIAS_DAS_REALIZADAS} dias)</span>
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {realizadas.map((ronda) => (
                <CartaoRealizada key={ronda.id} ronda={ronda} />
              ))}
            </ul>
          </section>
        )}
      </div>
      <ModalEncerrarRonda ronda={encerrando} onFechar={() => setEncerrando(null)} />
      <ModalNovaOcorrencia
        origem={registrando ? { tipo: "avulsa", unidades: unidadesDoTecnico } : null}
        onFechar={() => setRegistrando(false)}
      />
    </div>
  );
}
