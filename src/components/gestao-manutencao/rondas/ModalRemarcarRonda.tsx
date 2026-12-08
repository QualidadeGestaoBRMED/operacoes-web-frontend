"use client";

import { useState } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAcoesDaRonda } from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import { DIAS_ATE_O_LIMITE_DA_SURPRESA, hojeDasRondas, somarDias } from "@/lib/gestaoManutencao";
import { formatarDataISO } from "@/lib/gestaoRH";
import type { RemarcarRondaPayload, Ronda } from "@/types/gestaoManutencao";
import {
  CampoResponsavel,
  payloadDoResponsavel,
  valorDoResponsavel,
  type ValorResponsavel,
} from "./CampoResponsavel";
import { useAvisoDeEnvio } from "@/hooks/useAvisoDeEnvio";

/**
 * Data e/ou responsável de uma ronda Prevista ou Não realizada, por quem
 * gere a unidade. A Não realizada e a ronda de dia que já passou precisam de
 * uma data nova; a remarcada volta a ser Prevista. A surpresa muda só o dia,
 * até o mesmo limite da criação (STC-1247).
 */
export function ModalRemarcarRonda({
  ronda,
  onFechar,
}: {
  ronda: Ronda | null;
  onFechar: () => void;
}) {
  // Sem fechar durante o envio (STC-1180).
  const [enviandoNoModal, setEnviandoNoModal] = useState(false);
  return (
    <Dialog
      open={ronda !== null}
      onOpenChange={(proximo) => !proximo && !enviandoNoModal && onFechar()}
    >
      <DialogContent className="sm:max-w-md">
        {ronda && (
          <FormRemarcar
            key={ronda.id}
            ronda={ronda}
            onFechar={onFechar}
            onEnviando={setEnviandoNoModal}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FormRemarcar({
  ronda,
  onFechar,
  onEnviando,
}: {
  ronda: Ronda;
  onFechar: () => void;
  onEnviando?: (enviando: boolean) => void;
}) {
  const { remarcar } = useAcoesDaRonda();
  const hoje = hojeDasRondas();
  const responsavelAtual = valorDoResponsavel(ronda.responsavel.tipo, ronda.responsavel.id);
  // Ronda de dia que já passou (ou Não realizada) não guarda a data: a nova
  // é obrigatória e o campo começa vazio.
  const precisaDeData = ronda.situacao === "nao_realizada" || ronda.data_prevista < hoje;
  const [data, setData] = useState(precisaDeData ? "" : ronda.data_prevista);
  const [responsavel, setResponsavel] = useState<ValorResponsavel>(responsavelAtual);
  const [salvando, setSalvando] = useState(false);
  useAvisoDeEnvio(salvando, onEnviando);
  const [erro, setErro] = useState<string | null>(null);

  const surpresa = ronda.origem === "surpresa";
  const limite = surpresa ? somarDias(hoje, DIAS_ATE_O_LIMITE_DA_SURPRESA) : undefined;
  const dataNoPassado = Boolean(data) && data < hoje;
  const dataDepoisDoLimite = Boolean(data) && limite !== undefined && data > limite;
  const mudouData = Boolean(data) && data !== ronda.data_prevista;
  const mudouResponsavel = responsavel !== responsavelAtual;
  const pronto =
    !dataNoPassado &&
    !dataDepoisDoLimite &&
    (precisaDeData ? mudouData : mudouData || mudouResponsavel);

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!pronto) return;
    // Só o que mudou: mandar o responsável igual gravaria um histórico à toa.
    const payload: RemarcarRondaPayload = {
      ...(mudouData ? { data_prevista: data } : {}),
      ...(mudouResponsavel ? payloadDoResponsavel(responsavel) : {}),
    };
    setSalvando(true);
    setErro(null);
    try {
      const remarcada = await remarcar(ronda.id, payload);
      toast.success(
        mudouData
          ? `Ronda remarcada para ${formatarDataISO(remarcada.data_prevista)}.`
          : "Responsável da ronda alterado.",
      );
      onFechar();
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Remarcar ronda</DialogTitle>
        <DialogDescription>
          <strong className="text-foreground">{ronda.unidade_nome}</strong>, prevista para{" "}
          {formatarDataISO(ronda.data_prevista)}
          {ronda.data_prevista_original &&
            ronda.data_prevista_original !== ronda.data_prevista &&
            ` (data original ${formatarDataISO(ronda.data_prevista_original)})`}
          .
          {ronda.situacao === "nao_realizada" &&
            " Ela não foi feita no dia e volta a ser Prevista na nova data."}
          {surpresa && " Na ronda surpresa, só o dia muda."}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="remarcar-ronda-data">{precisaDeData ? "Nova data" : "Data"}</Label>
        <Input
          id="remarcar-ronda-data"
          type="date"
          min={hoje}
          max={limite}
          value={data}
          onChange={(evento) => {
            setData(evento.target.value);
            setErro(null);
          }}
          aria-invalid={dataNoPassado || dataDepoisDoLimite || undefined}
          className="w-full sm:w-48"
        />
        {dataNoPassado ? (
          <p role="alert" className="text-xs text-destructive">
            Escolha hoje ou uma data futura.
          </p>
        ) : dataDepoisDoLimite && limite ? (
          <p role="alert" className="text-xs text-destructive">
            Escolha um dia até {formatarDataISO(limite)}.
          </p>
        ) : precisaDeData && data === ronda.data_prevista ? (
          <p role="alert" className="text-xs text-destructive">
            Escolha uma data diferente da atual.
          </p>
        ) : (
          precisaDeData && (
            <p className="text-[12px] text-muted-foreground">
              A data desta ronda já passou: escolha a nova data.
            </p>
          )
        )}
      </div>

      {/* A surpresa é de quem a criou: o responsável não muda. */}
      {!surpresa && (
        <CampoResponsavel
          id="remarcar-ronda-responsavel"
          unidadeId={ronda.unidade}
          valor={responsavel}
          onChange={(valor) => {
            setResponsavel(valor);
            setErro(null);
          }}
          atual={{ valor: responsavelAtual, nome: ronda.responsavel.nome }}
        />
      )}

      {erro && (
        <p role="alert" className="text-[12.5px] text-destructive">
          {erro}
        </p>
      )}

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onFechar} disabled={salvando}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!pronto || salvando}>
          {salvando ? "Salvando..." : "Remarcar"}
        </Button>
      </DialogFooter>
    </form>
  );
}
