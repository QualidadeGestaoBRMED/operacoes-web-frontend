"use client";

import { useState } from "react";
import { isAxiosError } from "axios";
import { CampoFotografia } from "@/components/gestao-manutencao/CampoFotografia";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAvisoDeEnvio } from "@/hooks/useAvisoDeEnvio";
import { extrairMensagemErro } from "@/lib/erros";
import { responderConforme } from "@/lib/gestaoManutencao";
import type { ReferenciaManutencao, RespostaGravada } from "@/types/gestaoManutencao";

/** O item que está sendo marcado Conforme. */
export interface AlvoDoConforme {
  inspecaoSala: number;
  equipamento: ReferenciaManutencao;
  item: ReferenciaManutencao;
  /** O item já está Conforme: as fotos e a observação gravadas. */
  fotosAtuais: string[];
  observacaoAtual: string;
}

const MAXIMO_OBSERVACAO = 1000;

export const MENSAGEM_SEM_CONEXAO =
  "Sem conexão: a foto não foi enviada e o item continua sem resposta. Tente de novo quando o sinal voltar.";

/** A falha de rede vem do navegador ("Network Error"): o técnico lê o que fazer. */
function mensagemDaFalha(falha: unknown): string {
  if (isAxiosError(falha) && !falha.response) return MENSAGEM_SEM_CONEXAO;
  return extrairMensagemErro(falha);
}

/**
 * Conforme da inspeção (STC-1226): a foto da condição encontrada é
 * obrigatória e a observação, opcional (equipamento fora da sala, item que
 * não vale para o aparelho). O item só fica Conforme quando o servidor
 * recebe a foto: sem conexão, nada é gravado e o aviso fica no modal.
 * Reabrindo um Conforme com foto, dá para só trocar a observação.
 */
export function ModalConforme({
  alvo,
  soCamera,
  onFechar,
  onGravada,
}: {
  alvo: AlvoDoConforme | null;
  soCamera: boolean;
  onFechar: () => void;
  onGravada: (gravada: RespostaGravada) => void;
}) {
  const [enviando, setEnviando] = useState(false);
  return (
    <Dialog open={alvo !== null} onOpenChange={(aberto) => !aberto && !enviando && onFechar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {alvo && (
          <Formulario
            alvo={alvo}
            soCamera={soCamera}
            onFechar={onFechar}
            onGravada={onGravada}
            onEnviando={setEnviando}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Formulario({
  alvo,
  soCamera,
  onFechar,
  onGravada,
  onEnviando,
}: {
  alvo: AlvoDoConforme;
  soCamera: boolean;
  onFechar: () => void;
  onGravada: (gravada: RespostaGravada) => void;
  onEnviando: (enviando: boolean) => void;
}) {
  const [fotos, setFotos] = useState<File[]>([]);
  const [observacao, setObservacao] = useState(alvo.observacaoAtual);
  const [enviando, setEnviando] = useState(false);
  useAvisoDeEnvio(enviando, onEnviando);
  const [erro, setErro] = useState<string | null>(null);
  const temFotoGravada = alvo.fotosAtuais.length > 0;
  const faltaFoto = fotos.length === 0 && !temFotoGravada;

  async function salvar() {
    setEnviando(true);
    setErro(null);
    try {
      const gravada = await responderConforme(alvo.inspecaoSala, {
        equipamento: alvo.equipamento.id,
        item_verificacao: alvo.item.id,
        fotos,
        observacao: observacao.trim(),
      });
      onGravada(gravada);
      onFechar();
    } catch (falha) {
      setErro(mensagemDaFalha(falha));
      setEnviando(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Conforme</DialogTitle>
        <DialogDescription>
          {alvo.equipamento.nome} · {alvo.item.nome}
        </DialogDescription>
      </DialogHeader>

      <div className="flex min-w-0 flex-col gap-4">
        <div role="group" aria-labelledby="conforme-foto" className="flex flex-col gap-1.5">
          <span id="conforme-foto" className="text-sm leading-none font-medium">
            Foto
          </span>
          {temFotoGravada && (
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap gap-2">
                {alvo.fotosAtuais.map((endereco, indice) => (
                  // eslint-disable-next-line @next/next/no-img-element -- foto no R2, endereço temporário
                  <img
                    key={endereco}
                    src={endereco}
                    alt={
                      alvo.fotosAtuais.length === 1
                        ? "Foto já enviada"
                        : `Foto já enviada ${indice + 1} de ${alvo.fotosAtuais.length}`
                    }
                    className="size-16 rounded-md border border-border object-cover"
                  />
                ))}
              </div>
              <p className="text-[12px] text-muted-foreground">
                {alvo.fotosAtuais.length === 1
                  ? "Já enviada. Uma foto nova substitui esta."
                  : "Já enviadas. Uma foto nova substitui estas."}
              </p>
            </div>
          )}
          <CampoFotografia
            fotos={fotos}
            onChange={setFotos}
            soCamera={soCamera}
            rotulo="Foto do item Conforme"
          />
          <p className="text-[12px] text-muted-foreground">
            Mostre como o item está. O Conforme só vale com a foto.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="conforme-observacao">Observação (opcional)</Label>
          <Textarea
            id="conforme-observacao"
            value={observacao}
            maxLength={MAXIMO_OBSERVACAO}
            onChange={(evento) => setObservacao(evento.target.value)}
            placeholder="Ex.: maca levada para conserto"
            rows={2}
          />
        </div>

        {erro && (
          <p role="alert" className="text-[12.5px] text-destructive">
            {erro}
          </p>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onFechar} disabled={enviando}>
          Voltar
        </Button>
        <Button type="button" onClick={() => void salvar()} disabled={enviando || faltaFoto}>
          {enviando ? "Salvando..." : "Salvar"}
        </Button>
      </DialogFooter>
    </>
  );
}
