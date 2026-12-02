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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAcoesDaOcorrencia } from "@/hooks/useOcorrenciasManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import { localDaOcorrencia } from "@/lib/ocorrenciasManutencao";
import type { Ocorrencia } from "@/types/gestaoManutencao";
import { useAvisoDeEnvio } from "@/hooks/useAvisoDeEnvio";

/** Cancelar a ocorrência, com justificativa: só quem gere a manutenção da unidade. */
export function ModalCancelarOcorrencia({
  ocorrencia,
  onFechar,
}: {
  ocorrencia: Ocorrencia | null;
  onFechar: () => void;
}) {
  // Sem fechar durante o envio (STC-1180).
  const [enviandoNoModal, setEnviandoNoModal] = useState(false);
  return (
    <Dialog
      open={ocorrencia !== null}
      onOpenChange={(proximo) => !proximo && !enviandoNoModal && onFechar()}
    >
      <DialogContent className="sm:max-w-md">
        {ocorrencia && (
          <ConfirmarCancelamento
            key={ocorrencia.id}
            ocorrencia={ocorrencia}
            onFechar={onFechar}
            onEnviando={setEnviandoNoModal}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ConfirmarCancelamento({
  ocorrencia,
  onFechar,
  onEnviando,
}: {
  ocorrencia: Ocorrencia;
  onFechar: () => void;
  onEnviando?: (enviando: boolean) => void;
}) {
  const { cancelar } = useAcoesDaOcorrencia();
  const [justificativa, setJustificativa] = useState("");
  const [enviando, setEnviando] = useState(false);
  useAvisoDeEnvio(enviando, onEnviando);
  const [erro, setErro] = useState<string | null>(null);

  async function confirmar() {
    setEnviando(true);
    setErro(null);
    try {
      await cancelar(ocorrencia.id, justificativa.trim());
      toast.success("Ocorrência cancelada.");
      onFechar();
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
      setEnviando(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Cancelar ocorrência</DialogTitle>
        <DialogDescription>
          <strong className="text-foreground">{ocorrencia.unidade.nome}</strong>,{" "}
          {localDaOcorrencia(ocorrencia)}. A ocorrência cancelada não volta a ser acompanhada.
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cancelar-justificativa">Justificativa</Label>
        <Textarea
          id="cancelar-justificativa"
          value={justificativa}
          onChange={(evento) => setJustificativa(evento.target.value)}
          placeholder="Por que esta ocorrência não será tratada?"
          rows={3}
        />
      </div>
      {erro && (
        <p role="alert" className="text-[12.5px] text-destructive">
          {erro}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onFechar} disabled={enviando}>
          Voltar
        </Button>
        <Button
          type="button"
          variant="destructive"
          onClick={confirmar}
          disabled={enviando || !justificativa.trim()}
        >
          {enviando ? "Cancelando..." : "Cancelar ocorrência"}
        </Button>
      </DialogFooter>
    </>
  );
}
