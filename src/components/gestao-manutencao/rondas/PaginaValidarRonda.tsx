"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAcoesDaRonda, useInspecao, useRonda } from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import { ROTULO_RESULTADO, rotaDaRonda, rotuloCurtoDaData, textoDasDivergencias } from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";
import type {
  DivergenciaDaValidacao,
  EquipamentoDaInspecao,
  ItemDaInspecao,
  SalaDaRonda,
} from "@/types/gestaoManutencao";
import { COR_DO_RESULTADO, FotoEObservacao, OrientacaoDaFoto } from "../inspecao/RespostaDoItem";

/** O limite do motivo no servidor. */
export const MOTIVO_MAXIMO = 1000;

type Divergencias = Record<string, DivergenciaDaValidacao>;

function chaveDoItem(inspecao: number, equipamento: number, item: number): string {
  return `${inspecao}-${equipamento}-${item}`;
}

function ItemParaValidar({
  item,
  divergencia,
  onDiscordar,
  onDesfazer,
  onMotivo,
}: {
  item: ItemDaInspecao;
  divergencia: DivergenciaDaValidacao | undefined;
  onDiscordar: () => void;
  onDesfazer: () => void;
  onMotivo: (motivo: string) => void;
}) {
  const conforme = item.resultado === "conforme";
  return (
    <li className="flex flex-col gap-2 py-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[13.5px] break-words">{item.descricao}</span>
          {/* O que o técnico viu ao fotografar (STC-1229): o coordenador
              confere se a foto seguiu o critério e a orientação. */}
          {conforme && item.criterio_conformidade && (
            <span className="text-[12.5px] break-words text-muted-foreground">
              {item.criterio_conformidade}
            </span>
          )}
          {conforme && <OrientacaoDaFoto orientacao={item.orientacao_foto} />}
          {item.resultado ? (
            <span
              className={cn(
                "w-fit rounded-full px-2 py-0.5 text-[11.5px] font-semibold",
                COR_DO_RESULTADO[item.resultado],
              )}
            >
              {ROTULO_RESULTADO[item.resultado]}
            </span>
          ) : (
            <span className="text-[12.5px] text-muted-foreground">Sem resposta</span>
          )}
        </div>
        {conforme &&
          (divergencia ? (
            <Button type="button" variant="ghost" size="sm" className="h-9 shrink-0" onClick={onDesfazer}>
              Desfazer
            </Button>
          ) : (
            <Button type="button" variant="outline" size="sm" className="h-9 shrink-0" onClick={onDiscordar}>
              Discordo
            </Button>
          ))}
      </div>
      {conforme && <FotoEObservacao item={item} />}
      {divergencia && (
        <label className="flex flex-col gap-1 text-[12.5px] font-medium">
          Motivo da divergência
          <Textarea
            value={divergencia.motivo}
            maxLength={MOTIVO_MAXIMO}
            onChange={(evento) => onMotivo(evento.target.value)}
            placeholder="O que está diferente do registrado"
            aria-invalid={!divergencia.motivo.trim()}
            className="font-normal"
            autoFocus
          />
        </label>
      )}
    </li>
  );
}

function SalaParaValidar({
  sala,
  divergencias,
  onAlterar,
}: {
  sala: SalaDaRonda & { inspecao: number };
  divergencias: Divergencias;
  onAlterar: (chave: string, valor: DivergenciaDaValidacao | null) => void;
}) {
  const [aberta, setAberta] = useState(false);
  // A inspeção só carrega quando a sala abre: a ronda pode ter dezenas.
  const { inspecao, isLoading, mensagemErro, recarregar } = useInspecao(aberta ? sala.inspecao : null);
  const naSala = Object.values(divergencias).filter((d) => d.inspecao_sala === sala.inspecao).length;

  function itensDo(equipamento: EquipamentoDaInspecao) {
    return equipamento.itens.map((item) => {
      const chave = chaveDoItem(sala.inspecao, equipamento.id, item.id);
      return (
        <ItemParaValidar
          key={item.id}
          item={item}
          divergencia={divergencias[chave]}
          onDiscordar={() =>
            onAlterar(chave, {
              inspecao_sala: sala.inspecao,
              equipamento: equipamento.id,
              item_verificacao: item.id,
              motivo: "",
            })
          }
          onDesfazer={() => onAlterar(chave, null)}
          onMotivo={(motivo) => onAlterar(chave, { ...divergencias[chave], motivo })}
        />
      );
    });
  }

  return (
    <li className="rounded-lg border border-border">
      <button
        type="button"
        aria-expanded={aberta}
        onClick={() => setAberta((valor) => !valor)}
        className="flex w-full items-center gap-2 px-3 py-3 text-left focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
      >
        <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{sala.nome}</span>
        {naSala > 0 && (
          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11.5px] font-semibold text-amber-900">
            {textoDasDivergencias(naSala)}
          </span>
        )}
        <ChevronDown
          aria-hidden
          className={cn("size-4 shrink-0 text-muted-foreground transition-transform", aberta && "rotate-180")}
        />
      </button>
      {aberta && (
        <div className="border-t border-border px-3 pb-2">
          {mensagemErro && !inspecao ? (
            <p className="flex flex-wrap items-center gap-2 py-3 text-[13px] text-destructive">
              Não foi possível carregar a sala: {mensagemErro}
              <button type="button" onClick={recarregar} className="font-medium underline underline-offset-2">
                Tentar de novo
              </button>
            </p>
          ) : isLoading || !inspecao ? (
            <Skeleton className="my-3 h-20 w-full" />
          ) : inspecao.equipamentos.length === 0 ? (
            <p className="py-3 text-[13px] text-muted-foreground">A sala não tem item de verificação.</p>
          ) : (
            inspecao.equipamentos.map((equipamento) => (
              <section key={equipamento.id} className="pt-2">
                <h3 className="text-[11.5px] font-bold tracking-wide text-muted-foreground uppercase">
                  {equipamento.tipo_equipamento_nome}
                  {equipamento.identificacao && ` · ${equipamento.identificacao}`}
                </h3>
                <ul className="divide-y divide-border">{itensDo(equipamento)}</ul>
              </section>
            ))
          )}
        </div>
      )}
    </li>
  );
}

/**
 * Validação da ronda pelo coordenador (STC-1227): confere os registros sala a
 * sala e concorda com tudo ou marca os itens Conforme de que discorda, com
 * motivo. Cada divergência vira ocorrência de origem Validação.
 */
export function PaginaValidarRonda({ id }: { id: number }) {
  const router = useRouter();
  const { ronda, isLoading, mensagemErro, recarregar } = useRonda(id);
  const { validar } = useAcoesDaRonda();
  const [divergencias, setDivergencias] = useState<Divergencias>({});
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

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
      <div className="flex w-full flex-col gap-4 px-4 py-5 sm:px-7">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }

  const voltar = (
    <Link
      href={rotaDaRonda(ronda.id)}
      className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
    >
      <ArrowLeft aria-hidden className="size-3.5" />
      Ronda
    </Link>
  );

  // Com o envio em curso ou concluído, a ronda no cache já vem validada:
  // o formulário fica até a navegação, sem piscar "já foi validada".
  if (!ronda.pode_validar && !enviando) {
    return (
      <div className="flex w-full flex-col gap-3 px-4 py-5 sm:px-7">
        {voltar}
        <p className="text-[13.5px] text-muted-foreground">
          {ronda.validada_por
            ? "Esta ronda já foi validada."
            : "Esta ronda não está aguardando validação."}
        </p>
      </div>
    );
  }

  const salas = ronda.salas.filter(
    (sala): sala is SalaDaRonda & { inspecao: number } =>
      sala.situacao === "finalizada" && sala.inspecao !== null,
  );
  const lista = Object.values(divergencias);
  const semMotivo = lista.some((divergencia) => !divergencia.motivo.trim());

  function alterar(chave: string, valor: DivergenciaDaValidacao | null) {
    setDivergencias((atuais) => {
      const novas = { ...atuais };
      if (valor) novas[chave] = valor;
      else delete novas[chave];
      return novas;
    });
  }

  async function enviar() {
    setEnviando(true);
    setErro(null);
    try {
      await validar(
        ronda!.id,
        lista.map((divergencia) => ({ ...divergencia, motivo: divergencia.motivo.trim() })),
      );
      toast.success(
        lista.length === 0
          ? "Ronda validada."
          : `Ronda validada com ${textoDasDivergencias(lista.length)}. Cada uma virou ocorrência.`,
      );
      router.push(rotaDaRonda(ronda!.id));
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
      setEnviando(false);
      // Outra pessoa pode ter validado antes: com a ronda de novo, a tela
      // mostra "já foi validada" em vez de manter o formulário.
      recarregar();
    }
  }

  return (
    <div className="scrollbar-discreta flex h-full min-h-0 flex-col overflow-y-auto">
      <div className="flex w-full flex-1 flex-col gap-5 px-4 py-5 sm:px-7">
        <header className="flex flex-col gap-3">
          {voltar}
          <div>
            <h1 className="text-xl font-semibold break-words">Validar ronda · {ronda.unidade_nome}</h1>
            <p className="text-[13px] text-muted-foreground">
              {rotuloCurtoDaData(ronda.data_prevista)} · {ronda.responsavel.nome}
            </p>
          </div>
          <p className="text-[13px]">
            Confira os registros de cada sala. Se algum item Conforme não confere, toque em Discordo e
            diga o motivo: ele vira ocorrência para a próxima ronda.
          </p>
        </header>

        {salas.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-muted-foreground">Nenhuma sala finalizada.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {salas.map((sala) => (
              <SalaParaValidar key={sala.sala} sala={sala} divergencias={divergencias} onAlterar={alterar} />
            ))}
          </ul>
        )}
      </div>

      <footer className="sticky bottom-0 flex flex-col gap-1.5 border-t border-border bg-background px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-7">
        {semMotivo && (
          <p className="text-[12.5px] text-amber-800 sm:mr-auto">Escreva o motivo de cada divergência.</p>
        )}
        <Button
          type="button"
          className="h-10 w-full sm:w-fit"
          disabled={semMotivo}
          onClick={() => {
            setErro(null);
            setConfirmando(true);
          }}
        >
          {lista.length === 0
            ? "Concordar com tudo"
            : `Enviar validação · ${textoDasDivergencias(lista.length)}`}
        </Button>
      </footer>

      <Dialog open={confirmando} onOpenChange={(aberto) => !enviando && setConfirmando(aberto)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{lista.length === 0 ? "Concordar com tudo?" : "Enviar a validação?"}</DialogTitle>
            <DialogDescription>
              {lista.length === 0
                ? "A ronda fica validada por você, sem divergência."
                : `A ronda fica validada por você, com ${textoDasDivergencias(lista.length)}. Cada uma abre uma ocorrência para o técnico ver na próxima ronda.`}
            </DialogDescription>
          </DialogHeader>
          {erro && (
            <p role="alert" className="text-[13px] text-destructive">
              {erro}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={enviando} onClick={() => setConfirmando(false)}>
              Voltar
            </Button>
            <Button type="button" disabled={enviando} onClick={() => void enviar()}>
              {enviando ? "Enviando" : "Validar ronda"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
