"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Play, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRonda } from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import { iniciarInspecao, rotaDaRonda } from "@/lib/gestaoManutencao";
import { useModoPrestador, useRotaDaInspecao } from "./ModoPrestador";

/**
 * A sala acabou de ser finalizada (STC-1155): quantas e quais salas da ronda
 * faltam, com a próxima do roteiro em destaque. A sala liberada sem QR Code
 * começa por aqui; as demais, pela leitura do QR Code da porta.
 */
export function SalaFinalizada({ rondaId, salaId }: { rondaId: number; salaId: number }) {
  const router = useRouter();
  const prestador = useModoPrestador();
  const rotaDaInspecao = useRotaDaInspecao();
  const { ronda, isLoading, mensagemErro } = useRonda(rondaId);
  const [iniciando, setIniciando] = useState(false);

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
        <p className="rounded-lg border border-border bg-card px-4 py-3 text-center text-[14px] font-medium">
          Todas as salas da ronda foram feitas.
          {!prestador && (
            <span className="mt-1 block text-[13px] font-normal text-muted-foreground">
              Encerre a ronda na tela da ronda.
            </span>
          )}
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
            (proxima.origem === "liberada_sem_qr" ? (
              <Button
                type="button"
                className="h-12 w-full text-[15px]"
                disabled={iniciando}
                onClick={() => void iniciarProxima()}
              >
                <Play aria-hidden />
                Iniciar {proxima.nome}
              </Button>
            ) : (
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
