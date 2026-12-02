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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAcoesDaRonda, useRondasDoDia } from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import { hojeDasRondas, ROTULO_SITUACAO_RONDA } from "@/lib/gestaoManutencao";
import { formatarDataISO } from "@/lib/gestaoRH";
import type { Ronda, UnidadeManutencao } from "@/types/gestaoManutencao";
import {
  CampoResponsavel,
  payloadDoResponsavel,
  valorDoResponsavel,
  type ValorResponsavel,
} from "./CampoResponsavel";
import { useAvisoDeEnvio } from "@/hooks/useAvisoDeEnvio";

function responsavelDoPerfil(unidade: UnidadeManutencao | undefined): ValorResponsavel {
  const perfil = unidade?.perfil;
  if (perfil?.responsavel_usuario) return valorDoResponsavel("usuario", perfil.responsavel_usuario);
  if (perfil?.responsavel_prestador) {
    return valorDoResponsavel("prestador", perfil.responsavel_prestador);
  }
  return "";
}

/**
 * Aviso de que a unidade já tem ronda no dia: a nova é permitida (decisão
 * de quem gere), mas uma a mais por engano fica clara antes de criar.
 */
function AvisoRondaNoDia({ rondas, nomeUnidade }: { rondas: Ronda[]; nomeUnidade: string }) {
  if (rondas.length === 0) return null;
  const detalhe =
    rondas.length === 1
      ? `já tem ronda neste dia (${ROTULO_SITUACAO_RONDA[rondas[0].situacao]}, ${rondas[0].responsavel.nome})`
      : `já tem ${rondas.length} rondas neste dia`;
  return (
    <p className="rounded-md border border-amber-600/25 bg-amber-600/5 px-3 py-2 text-[12px] text-foreground">
      {nomeUnidade} {detalhe}. Esta será uma ronda a mais.
    </p>
  );
}

/**
 * Ronda fora da programação, por quem gere a unidade: unidade, data (de hoje
 * em diante) e responsável, que já vem o do perfil da unidade. Com uma
 * unidade só, ela já vem escolhida.
 */
export function ModalNovaRonda({
  aberto,
  onFechar,
  unidades,
  unidadeInicial,
  estaNaVista,
}: {
  aberto: boolean;
  onFechar: () => void;
  /** Só as unidades ativas que a pessoa gere. */
  unidades: UnidadeManutencao[];
  unidadeInicial: number | null;
  /** Se a ronda criada aparece na lista com o período e os filtros atuais. */
  estaNaVista?: (data: string, unidade: number, responsavel: ValorResponsavel) => boolean;
}) {
  // Sem fechar durante o envio (STC-1180).
  const [enviandoNoModal, setEnviandoNoModal] = useState(false);
  return (
    <Dialog open={aberto} onOpenChange={(proximo) => !proximo && !enviandoNoModal && onFechar()}>
      <DialogContent className="sm:max-w-md">
        {/* Montado a cada abertura: o formulário recomeça vazio. */}
        {aberto && (
          <FormNovaRonda
            unidades={unidades}
            unidadeInicial={unidadeInicial}
            estaNaVista={estaNaVista}
            onFechar={onFechar}
            onEnviando={setEnviandoNoModal}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FormNovaRonda({
  unidades,
  unidadeInicial,
  estaNaVista,
  onFechar,
  onEnviando,
}: {
  unidades: UnidadeManutencao[];
  unidadeInicial: number | null;
  estaNaVista?: (data: string, unidade: number, responsavel: ValorResponsavel) => boolean;
  onFechar: () => void;
  onEnviando?: (enviando: boolean) => void;
}) {
  const { criar } = useAcoesDaRonda();
  const hoje = hojeDasRondas();
  const inicial =
    unidades.find((unidade) => unidade.id === unidadeInicial) ??
    (unidades.length === 1 ? unidades[0] : undefined);
  const [unidadeId, setUnidadeId] = useState<number | null>(inicial?.id ?? null);
  const [data, setData] = useState(hoje);
  const [responsavel, setResponsavel] = useState<ValorResponsavel>(responsavelDoPerfil(inicial));
  const [salvando, setSalvando] = useState(false);
  useAvisoDeEnvio(salvando, onEnviando);
  const [erro, setErro] = useState<string | null>(null);

  function escolherUnidade(valor: string) {
    const unidade = unidades.find((item) => item.id === Number(valor));
    setUnidadeId(unidade?.id ?? null);
    setResponsavel(responsavelDoPerfil(unidade));
    setErro(null);
  }

  const dataNoPassado = Boolean(data) && data < hoje;
  const { rondas: rondasNoDia, falhou: falhouRondasNoDia } = useRondasDoDia(
    unidadeId,
    data && !dataNoPassado ? data : null,
  );
  const unidadeEscolhida = unidades.find((unidade) => unidade.id === unidadeId);
  const nomeDaUnidade = unidadeEscolhida?.nome ?? "";
  const pronto = unidadeId !== null && Boolean(data) && !dataNoPassado && Boolean(responsavel);

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!pronto || unidadeId === null) return;
    setSalvando(true);
    setErro(null);
    try {
      await criar({ unidade: unidadeId, data_prevista: data, ...payloadDoResponsavel(responsavel) });
      // Fora do período ou do filtro, a ronda não aparece na lista: o aviso
      // diz isso, para não parecer que ela não foi criada.
      const naVista = estaNaVista ? estaNaVista(data, unidadeId, responsavel) : true;
      toast.success(
        naVista
          ? `Ronda criada para ${formatarDataISO(data)}.`
          : `Ronda criada para ${formatarDataISO(data)}, fora do período ou do filtro exibido.`,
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
        <DialogTitle>Nova ronda</DialogTitle>
        <DialogDescription>
          Ronda fora da programação da unidade. As rondas programadas seguem como estão.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="nova-ronda-unidade">Unidade</Label>
        {unidades.length === 0 ? (
          <p className="text-[12.5px] text-muted-foreground">
            Nenhuma unidade ativa em que você gere a manutenção.
          </p>
        ) : (
          <Select value={unidadeId === null ? "" : String(unidadeId)} onValueChange={escolherUnidade}>
            <SelectTrigger id="nova-ronda-unidade" className="w-full">
              <SelectValue placeholder="Escolha a unidade" />
            </SelectTrigger>
            <SelectContent position="popper" className="max-h-72">
              {unidades.map((unidade) => (
                <SelectItem key={unidade.id} value={String(unidade.id)}>
                  {unidade.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {unidadeEscolhida && !unidadeEscolhida.tem_sala_ativa && (
          <p className="rounded-md border border-amber-600/25 bg-amber-600/5 px-3 py-2 text-[12px] text-foreground">
            {unidadeEscolhida.nome} não tem sala ativa: a ronda não teria sala para inspecionar e
            ficaria Não realizada no fim do dia.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="nova-ronda-data">Data</Label>
        <Input
          id="nova-ronda-data"
          type="date"
          min={hoje}
          value={data}
          onChange={(evento) => {
            setData(evento.target.value);
            setErro(null);
          }}
          aria-invalid={dataNoPassado || undefined}
          className="w-full sm:w-48"
        />
        {dataNoPassado ? (
          <p role="alert" className="text-xs text-destructive">
            Escolha hoje ou uma data futura.
          </p>
        ) : falhouRondasNoDia ? (
          <p className="text-[12px] text-muted-foreground">
            Não foi possível conferir se a unidade já tem ronda neste dia.
          </p>
        ) : (
          <AvisoRondaNoDia rondas={rondasNoDia ?? []} nomeUnidade={nomeDaUnidade} />
        )}
      </div>

      <CampoResponsavel
        id="nova-ronda-responsavel"
        unidadeId={unidadeId}
        valor={responsavel}
        onChange={(valor) => {
          setResponsavel(valor);
          setErro(null);
        }}
      />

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
          {salvando ? "Criando..." : "Criar ronda"}
        </Button>
      </DialogFooter>
    </form>
  );
}
