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
import { extrairMensagemErro } from "@/lib/erros";
import { liberarSalaSemQr } from "@/lib/gestaoManutencao";
import type { RondaDetalhe, SalaDaRonda } from "@/types/gestaoManutencao";
import { useAvisoDeEnvio } from "@/hooks/useAvisoDeEnvio";

function Formulario({
  ronda,
  sala,
  onFechar,
  onLiberada,
  onEnviando,
}: {
  ronda: RondaDetalhe;
  sala: SalaDaRonda;
  onFechar: () => void;
  onLiberada: (ronda: RondaDetalhe) => void;
  onEnviando?: (enviando: boolean) => void;
}) {
  const [justificativa, setJustificativa] = useState("");
  const [enviando, setEnviando] = useState(false);
  useAvisoDeEnvio(enviando, onEnviando);
  const [erro, setErro] = useState<string | null>(null);

  async function liberar(evento: React.FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      onLiberada(await liberarSalaSemQr(ronda.id, { sala: sala.sala, justificativa: justificativa.trim() }));
      toast.success(`${sala.nome} liberada sem QR Code.`);
      onFechar();
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={liberar} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Liberar {sala.nome} sem QR Code</DialogTitle>
        <DialogDescription>
          A sala passa a ser iniciada e finalizada pela tela da ronda, sem a leitura da etiqueta.
          Fica registrado quem liberou e por quê.
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="liberar-justificativa">Justificativa</Label>
        <Textarea
          id="liberar-justificativa"
          value={justificativa}
          maxLength={1000}
          rows={3}
          placeholder="Ex.: etiqueta danificada, aguardando reimpressão"
          onChange={(evento) => setJustificativa(evento.target.value)}
        />
      </div>
      {erro && (
        <p role="alert" className="text-[12.5px] text-destructive">
          {erro}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={enviando} onClick={onFechar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={enviando || justificativa.trim() === ""}>
          Liberar sala
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * Liberar sala sem QR Code (STC-1038): quem gere a manutenção da unidade,
 * com justificativa obrigatória, na ronda de hoje.
 */
export function ModalLiberarSemQr({
  ronda,
  sala,
  onFechar,
  onLiberada,
}: {
  ronda: RondaDetalhe;
  sala: SalaDaRonda | null;
  onFechar: () => void;
  onLiberada: (ronda: RondaDetalhe) => void;
}) {
  // Sem fechar durante o envio (STC-1180).
  const [enviandoNoModal, setEnviandoNoModal] = useState(false);
  return (
    <Dialog open={sala !== null} onOpenChange={(aberto) => !aberto && !enviandoNoModal && onFechar()}>
      <DialogContent className="sm:max-w-md">
        {sala && (
          <Formulario
            key={sala.sala}
            ronda={ronda}
            sala={sala}
            onFechar={onFechar}
            onLiberada={onLiberada}
            onEnviando={setEnviandoNoModal}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
