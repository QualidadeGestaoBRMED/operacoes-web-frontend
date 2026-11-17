"use client";

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { extrairMensagemErro } from "@/lib/erros";
import { enviarFotoInicio } from "@/lib/gestaoManutencao";
import type { InspecaoSala } from "@/types/gestaoManutencao";

/**
 * Foto de início da sala, quando o controle está ligado: sem ela, o
 * servidor não aceita as respostas. Uma foto pela câmera; o componente de
 * fotografia completo (redução no celular, até 5 fotos, só câmera) é da
 * STC-1039.
 */
export function FotoDeInicio({
  inspecao,
  onEnviada,
}: {
  inspecao: InspecaoSala;
  onEnviada: (inspecao: InspecaoSala) => void;
}) {
  const refArquivo = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(arquivo: File) {
    setEnviando(true);
    setErro(null);
    try {
      onEnviada(await enviarFotoInicio(inspecao.id, arquivo));
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
    } finally {
      setEnviando(false);
      if (refArquivo.current) refArquivo.current.value = "";
    }
  }

  return (
    <section className="flex flex-col gap-2.5 rounded-lg border border-amber-600/30 bg-amber-600/5 p-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-[14px] font-semibold">Foto de início</h2>
        <p className="text-[13px] text-muted-foreground">
          Antes de responder, tire uma foto da sala como ela está agora.
        </p>
      </div>
      <input
        ref={refArquivo}
        type="file"
        accept="image/jpeg,image/png"
        capture="environment"
        className="sr-only"
        aria-label="Foto de início da sala"
        onChange={(evento) => {
          const arquivo = evento.target.files?.[0];
          if (arquivo) void enviar(arquivo);
        }}
      />
      <Button
        type="button"
        className="h-11 w-full sm:w-fit"
        disabled={enviando}
        onClick={() => refArquivo.current?.click()}
      >
        {enviando ? <Loader2 aria-hidden className="animate-spin" /> : <Camera aria-hidden />}
        {enviando ? "Enviando a foto" : "Tirar foto de início"}
      </Button>
      {erro && (
        <p role="alert" className="text-[12.5px] text-destructive">
          {erro}
        </p>
      )}
    </section>
  );
}
