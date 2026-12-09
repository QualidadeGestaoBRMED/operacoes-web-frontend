"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Play, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRonda } from "@/hooks/useGestaoManutencao";
import { QUERY_MOBILE, useMediaQuery } from "@/hooks/useMediaQuery";
import { extrairMensagemErro } from "@/lib/erros";
import { duracaoLegivel, horaCurta, iniciarInspecao, rotaDaRonda } from "@/lib/gestaoManutencao";
import type { SalaDaRonda } from "@/types/gestaoManutencao";
import {
  CaixaDoRoteiro,
  CLASSE_DA_PROXIMA,
  ProgressoDaRonda,
  SalaDoRoteiro,
} from "../rondas/RoteiroDaRonda";
import { cn } from "@/lib/utils";
import { useModoPrestador, useRotaDaInspecao } from "./ModoPrestador";

/**
 * A sala acabou de ser finalizada (STC-1155): quantas e quais salas da ronda
 * faltam, com a próxima do roteiro em destaque. A sala liberada sem QR Code
 * começa por aqui; as demais, pela leitura do QR Code da porta.
 */
export function SalaFinalizada({
  rondaId,
  salaId,
  finalizacao,
}: {
  rondaId: number;
  salaId: number;
  /** Fim e duração da inspeção que acabou de fechar: a ronda em cache ainda não os tem. */
  finalizacao?: { fim: string | null; duracao_segundos: number | null };
}) {
  const router = useRouter();
  const prestador = useModoPrestador();
  const rotaDaInspecao = useRotaDaInspecao();
  const { ronda, isLoading, mensagemErro } = useRonda(rondaId);
  const [iniciando, setIniciando] = useState(false);
  const ehMobile = useMediaQuery(QUERY_MOBILE);

  // A sala que acabou de fechar sai da conta mesmo que a ronda em cache
  // ainda a mostre em inspeção.
  const faltam = (ronda?.salas ?? []).filter(
    (sala) =>
      sala.sala !== salaId && (sala.situacao === "pendente" || sala.situacao === "em_inspecao"),
  );
  const proxima = faltam.find((sala) => sala.situacao === "pendente") ?? null;

  async function iniciarProxima() {
    if (!proxima) return;
    setIniciando(true);
    try {
      const inspecao = await iniciarInspecao({ ronda: rondaId, sala: proxima.sala });
      router.push(rotaDaInspecao(inspecao.id));
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
      setIniciando(false);
    }
  }

  const botaoIniciar = proxima?.origem === "liberada_sem_qr" && (
    <Button
      type="button"
      className="h-12 w-full text-[15px]"
      disabled={iniciando}
      onClick={() => void iniciarProxima()}
    >
      <Play aria-hidden />
      Iniciar {proxima.nome}
    </Button>
  );

  if (ehMobile && ronda && faltam.length > 0) {
    return (
      <NoCelular
        salas={ronda.salas}
        salaId={salaId}
        finalizacao={finalizacao}
        proxima={proxima}
        botaoIniciar={botaoIniciar}
        verARonda={!prestador && (
          <Button asChild variant="outline" className="h-11 w-full">
            <Link href={rotaDaRonda(rondaId)}>Ver a ronda</Link>
          </Button>
        )}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-2 rounded-lg border border-emerald-600/30 bg-emerald-600/5 px-6 py-6 text-center">
        <CheckCircle2 aria-hidden className="size-8 text-emerald-700" />
        <p className="text-[15px] font-semibold">Sala finalizada.</p>
      </div>

      {isLoading && !ronda ? (
        <Skeleton aria-label="Carregando as salas que faltam" className="h-24 w-full rounded-lg" />
      ) : !ronda ? (
        // Sem a ronda (falha de conexão), o caminho de sempre.
        <p className="text-center text-[13px] text-muted-foreground" title={mensagemErro ?? undefined}>
          Leia o QR Code da próxima sala para continuar a ronda.
        </p>
      ) : faltam.length === 0 ? (
        // A última sala fecha a ronda (STC-1258): não há o que encerrar.
        <p className="rounded-lg border border-emerald-600/30 bg-emerald-600/5 px-4 py-3 text-center text-[14px] font-semibold">
          Ronda concluída.
          <span className="mt-1 block text-[13px] font-normal text-muted-foreground">
            Todas as salas foram feitas.
          </span>
        </p>
      ) : (
        <section
          aria-label="Salas que faltam"
          className="flex flex-col gap-3 rounded-lg border border-red-600/25 bg-red-600/5 p-4"
        >
          <p className="text-[15px] font-semibold text-red-800">
            {faltam.length === 1 ? "Falta 1 sala" : `Faltam ${faltam.length} salas`} nesta ronda
          </p>
          <ul className="flex flex-col gap-1.5 text-[14px]">
            {faltam.map((sala) => (
              <li key={sala.sala} className="flex items-center gap-2">
                <span aria-hidden className="size-2 shrink-0 rounded-full bg-red-600" />
                <span className={sala.sala === proxima?.sala ? "font-semibold" : undefined}>
                  {sala.nome}
                </span>
                {sala.sala === proxima?.sala && (
                  <span className="rounded-full bg-red-600/10 px-2 py-0.5 text-[11.5px] font-semibold text-red-800">
                    Próxima
                  </span>
                )}
                {sala.situacao === "em_inspecao" && (
                  <span className="text-[12.5px] text-muted-foreground">em inspeção</span>
                )}
              </li>
            ))}
          </ul>
          {proxima &&
            (botaoIniciar || (
              <p className="inline-flex items-start gap-2 text-[13px]">
                <QrCode aria-hidden className="mt-px size-4 shrink-0 text-secondary" />
                Vá até {proxima.nome} e leia o QR Code da porta para começar.
              </p>
            ))}
        </section>
      )}

      {!prestador && (
        <Button
          asChild
          variant={ronda && faltam.length === 0 ? "default" : "outline"}
          className="h-11 w-full"
        >
          <Link href={rotaDaRonda(rondaId)}>Ver a ronda</Link>
        </Button>
      )}
    </div>
  );
}

/**
 * A sala finalizada no celular (STC-1216), com sala faltando: a confirmação
 * compacta, a próxima sala e o mesmo progresso e roteiro da página da ronda,
 * aberto na próxima. O roteiro fica também para o prestador, que não acessa
 * a página da ronda.
 */
function NoCelular({
  salas,
  salaId,
  finalizacao,
  proxima,
  botaoIniciar,
  verARonda,
}: {
  salas: SalaDaRonda[];
  salaId: number;
  finalizacao?: { fim: string | null; duracao_segundos: number | null };
  proxima: SalaDaRonda | null;
  botaoIniciar: React.ReactNode;
  verARonda: React.ReactNode;
}) {
  // A sala que acabou de fechar conta como feita mesmo que a ronda em cache
  // ainda a mostre em inspeção.
  const situacao = (sala: SalaDaRonda) => (sala.sala === salaId ? "finalizada" : sala.situacao);
  const feitas = salas.filter((sala) => situacao(sala) === "finalizada").length;
  const acabou = salas.find((sala) => sala.sala === salaId);
  // Da inspeção que acabou de fechar; sem ela (sala aberta pelo QR Code
  // depois de finalizada), da ronda.
  const fim = finalizacao?.fim ?? acabou?.fim ?? null;
  const segundos =
    finalizacao?.duracao_segundos ??
    (acabou?.inicio && acabou.fim
      ? (new Date(acabou.fim).getTime() - new Date(acabou.inicio).getTime()) / 1000
      : null);
  const quando = [segundos !== null ? duracaoLegivel(segundos) : null, fim ? horaCurta(fim) : null]
    .filter(Boolean)
    .map((parte) => ` · ${parte}`)
    .join("");

  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-2 rounded-lg border border-emerald-600/30 bg-emerald-600/5 px-3 py-2.5 text-[14px]">
        <CheckCircle2 aria-hidden className="size-5 shrink-0 text-emerald-700" />
        <span className="min-w-0">
          <span className="font-semibold">{acabou ? `${acabou.nome} finalizada` : "Sala finalizada"}</span>
          <span className="text-muted-foreground">{quando}</span>
        </span>
      </p>

      {proxima && (
        <section aria-label="Próxima sala" className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
          <span className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">Próxima sala</span>
          <span className="text-[16px] font-semibold">
            {salas.indexOf(proxima) + 1}. {proxima.nome}
          </span>
          {botaoIniciar ? (
            <>
              <span className="text-[13px] text-muted-foreground">Liberada sem QR Code</span>
              {botaoIniciar}
            </>
          ) : (
            <span className="inline-flex items-start gap-2 text-[13px]">
              <QrCode aria-hidden className="mt-px size-4 shrink-0 text-secondary" />
              Vá até a sala e leia o QR Code da porta para começar.
            </span>
          )}
        </section>
      )}

      <ProgressoDaRonda feitas={feitas} total={salas.length} />
      <CaixaDoRoteiro total={salas.length}>
        {salas.map((sala, indice) => (
          <li
            key={sala.sala}
            data-alvo={sala.sala === proxima?.sala || undefined}
            className={cn("flex px-3 py-2", sala.sala === proxima?.sala && CLASSE_DA_PROXIMA)}
          >
            <SalaDoRoteiro
              posicao={indice + 1}
              nome={sala.nome}
              situacao={situacao(sala)}
              proxima={sala.sala === proxima?.sala}
            />
          </li>
        ))}
      </CaixaDoRoteiro>
      {verARonda}
    </div>
  );
}
