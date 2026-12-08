"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
import { useAvisoDeEnvio } from "@/hooks/useAvisoDeEnvio";
import { useAcoesDaRonda } from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import {
  DIAS_ATE_O_LIMITE_DA_SURPRESA,
  hojeDasRondas,
  rotaDaRonda,
  somarDias,
} from "@/lib/gestaoManutencao";
import { formatarDataISO } from "@/lib/gestaoRH";
import type { UnidadeManutencao } from "@/types/gestaoManutencao";

/**
 * Ronda surpresa da gestão (STC-1222, STC-1228): quem gere a unidade marca a
 * própria ronda, para hoje ou um dia até o limite, sem aviso a ninguém. A de
 * hoje abre direto na página da ronda; a de outro dia entra na lista como
 * Prevista. Com uma unidade só, ela já vem escolhida.
 */
export function ModalRondaSurpresa({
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
  /** Se a surpresa criada aparece na lista com o período e os filtros atuais. */
  estaNaVista?: (data: string, unidade: number) => boolean;
}) {
  // Sem fechar durante o envio (STC-1180).
  const [enviandoNoModal, setEnviandoNoModal] = useState(false);
  return (
    <Dialog open={aberto} onOpenChange={(proximo) => !proximo && !enviandoNoModal && onFechar()}>
      <DialogContent className="sm:max-w-md">
        {/* Montado a cada abertura: o formulário recomeça vazio. */}
        {aberto && (
          <FormRondaSurpresa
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

function FormRondaSurpresa({
  unidades,
  unidadeInicial,
  estaNaVista,
  onFechar,
  onEnviando,
}: {
  unidades: UnidadeManutencao[];
  unidadeInicial: number | null;
  estaNaVista?: (data: string, unidade: number) => boolean;
  onFechar: () => void;
  onEnviando?: (enviando: boolean) => void;
}) {
  const router = useRouter();
  const { criarSurpresa } = useAcoesDaRonda();
  const hoje = hojeDasRondas();
  const limite = somarDias(hoje, DIAS_ATE_O_LIMITE_DA_SURPRESA);
  const inicial =
    unidades.find((unidade) => unidade.id === unidadeInicial) ??
    (unidades.length === 1 ? unidades[0] : undefined);
  const [unidadeId, setUnidadeId] = useState<number | null>(inicial?.id ?? null);
  const [data, setData] = useState(hoje);
  const [salvando, setSalvando] = useState(false);
  useAvisoDeEnvio(salvando, onEnviando);
  const [erro, setErro] = useState<string | null>(null);

  const dataNoPassado = Boolean(data) && data < hoje;
  const dataDepoisDoLimite = Boolean(data) && data > limite;
  const unidadeEscolhida = unidades.find((unidade) => unidade.id === unidadeId);
  const pronto = unidadeId !== null && Boolean(data) && !dataNoPassado && !dataDepoisDoLimite;

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!pronto || unidadeId === null) return;
    setSalvando(true);
    setErro(null);
    try {
      const ronda = await criarSurpresa(unidadeId, data);
      if (data === hoje) {
        // Para hoje: a pessoa vai fazer a ronda agora.
        router.push(rotaDaRonda(ronda.id));
      } else {
        // Fora do período ou do filtro, a surpresa não aparece na lista: o
        // aviso diz isso, para não parecer que ela não foi criada.
        const naVista = estaNaVista ? estaNaVista(data, unidadeId) : true;
        toast.success(
          naVista
            ? `Ronda surpresa marcada para ${formatarDataISO(data)}.`
            : `Ronda surpresa marcada para ${formatarDataISO(data)}, fora do período ou do filtro exibido.`,
        );
      }
      onFechar();
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Ronda surpresa</DialogTitle>
        <DialogDescription>
          A ronda é sua e não avisa ninguém. Cada item mostra o resultado da última ronda
          validada, para comparar com o que foi registrado.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ronda-surpresa-unidade">Unidade</Label>
        {unidades.length === 0 ? (
          <p className="text-[12.5px] text-muted-foreground">
            Nenhuma unidade ativa em que você gere a manutenção.
          </p>
        ) : (
          <Select
            value={unidadeId === null ? "" : String(unidadeId)}
            onValueChange={(valor) => {
              setUnidadeId(Number(valor));
              setErro(null);
            }}
          >
            <SelectTrigger id="ronda-surpresa-unidade" className="w-full">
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
            {unidadeEscolhida.nome} não tem sala ativa: a ronda não teria sala para inspecionar.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ronda-surpresa-data">Data</Label>
        <Input
          id="ronda-surpresa-data"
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
            Escolha hoje ou um dia depois.
          </p>
        ) : dataDepoisDoLimite ? (
          <p role="alert" className="text-xs text-destructive">
            Escolha um dia até {formatarDataISO(limite)}.
          </p>
        ) : (
          <p className="text-[12px] text-muted-foreground">
            {data === hoje
              ? "Para hoje, a ronda abre em seguida."
              : "Fica Prevista na lista até o dia, e o técnico não a vê."}
          </p>
        )}
      </div>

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
          {salvando ? "Criando..." : "Criar ronda surpresa"}
        </Button>
      </DialogFooter>
    </form>
  );
}
