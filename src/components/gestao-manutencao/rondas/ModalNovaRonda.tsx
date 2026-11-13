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
import { useAcoesDaRonda } from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import { hojeDasRondas } from "@/lib/gestaoManutencao";
import { formatarDataISO } from "@/lib/gestaoRH";
import type { UnidadeManutencao } from "@/types/gestaoManutencao";
import {
  CampoResponsavel,
  payloadDoResponsavel,
  valorDoResponsavel,
  type ValorResponsavel,
} from "./CampoResponsavel";

function responsavelDoPerfil(unidade: UnidadeManutencao | undefined): ValorResponsavel {
  const perfil = unidade?.perfil;
  if (perfil?.responsavel_usuario) return valorDoResponsavel("usuario", perfil.responsavel_usuario);
  if (perfil?.responsavel_prestador) {
    return valorDoResponsavel("prestador", perfil.responsavel_prestador);
  }
  return "";
}

/**
 * Ronda fora da programação, por quem gere a unidade: unidade, data (de hoje
 * em diante) e responsável, que já vem o do perfil da unidade.
 */
export function ModalNovaRonda({
  aberto,
  onFechar,
  unidades,
  unidadeInicial,
}: {
  aberto: boolean;
  onFechar: () => void;
  /** Só as unidades ativas que a pessoa gere. */
  unidades: UnidadeManutencao[];
  unidadeInicial: number | null;
}) {
  return (
    <Dialog open={aberto} onOpenChange={(proximo) => !proximo && onFechar()}>
      <DialogContent className="sm:max-w-md">
        {/* Montado a cada abertura: o formulário recomeça vazio. */}
        {aberto && (
          <FormNovaRonda unidades={unidades} unidadeInicial={unidadeInicial} onFechar={onFechar} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FormNovaRonda({
  unidades,
  unidadeInicial,
  onFechar,
}: {
  unidades: UnidadeManutencao[];
  unidadeInicial: number | null;
  onFechar: () => void;
}) {
  const { criar } = useAcoesDaRonda();
  const hoje = hojeDasRondas();
  const inicial = unidades.find((unidade) => unidade.id === unidadeInicial);
  const [unidadeId, setUnidadeId] = useState<number | null>(inicial?.id ?? null);
  const [data, setData] = useState(hoje);
  const [responsavel, setResponsavel] = useState<ValorResponsavel>(responsavelDoPerfil(inicial));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function escolherUnidade(valor: string) {
    const unidade = unidades.find((item) => item.id === Number(valor));
    setUnidadeId(unidade?.id ?? null);
    setResponsavel(responsavelDoPerfil(unidade));
    setErro(null);
  }

  const dataNoPassado = Boolean(data) && data < hoje;
  const pronto = unidadeId !== null && Boolean(data) && !dataNoPassado && Boolean(responsavel);

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!pronto || unidadeId === null) return;
    setSalvando(true);
    setErro(null);
    try {
      await criar({ unidade: unidadeId, data_prevista: data, ...payloadDoResponsavel(responsavel) });
      toast.success(`Ronda criada para ${formatarDataISO(data)}.`);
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
        {dataNoPassado && (
          <p role="alert" className="text-xs text-destructive">
            Escolha hoje ou uma data futura.
          </p>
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
