"use client";

import { useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { extrairMensagemErro } from "@/lib/erros";
import { enviarFotoInicio } from "@/lib/gestaoManutencao";
import type { InspecaoSala } from "@/types/gestaoManutencao";
import { CampoFotografia } from "../CampoFotografia";

// A foto vai na hora: o campo nunca guarda uma foto escolhida. Uma lista só,
// para o campo não refazer as prévias a cada atualização da tela.
const SEM_FOTOS: File[] = [];

/**
 * Foto de início da sala, quando o controle está ligado: sem ela, o
 * servidor não aceita as respostas. Uma foto (SRS §3.1: "uma fotografia da
 * sala"), pelo campo de fotografia do módulo: reduzida no celular e enviada
 * assim que escolhida. "Fotos só pela câmera" vale como estava no início da
 * inspeção (`controles`), como o servidor confere.
 */
export function FotoDeInicio({
  inspecao,
  onEnviada,
}: {
  inspecao: InspecaoSala;
  onEnviada: (inspecao: InspecaoSala) => void;
}) {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(fotos: File[]) {
    const [foto] = fotos;
    if (!foto) return;
    setEnviando(true);
    setErro(null);
    try {
      onEnviada(await enviarFotoInicio(inspecao.id, foto));
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="flex flex-col gap-2.5 rounded-lg border border-amber-600/30 bg-amber-600/5 p-4">
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-600/15 text-amber-800"
        >
          <Camera className="size-5" />
        </span>
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[14px] font-semibold">Foto de início</h2>
          <p className="text-[13px] text-muted-foreground">
            Antes de responder, tire uma foto da sala como ela está agora.
          </p>
          <p className="text-[12px] text-muted-foreground">
            Tire de um ponto que mostre a sala inteira, como ela estava ao chegar.
          </p>
        </div>
      </div>
      {enviando ? (
        <p className="inline-flex h-11 items-center gap-2 text-[13px] font-medium" aria-live="polite">
          <Loader2 aria-hidden className="size-4 animate-spin" />
          Enviando a foto...
        </p>
      ) : (
        <CampoFotografia
          fotos={SEM_FOTOS}
          onChange={(fotos) => void enviar(fotos)}
          maximo={1}
          soCamera={Boolean(inspecao.controles.fotos_so_camera)}
          rotulo="Foto de início da sala"
        />
      )}
      {erro && (
        <p role="alert" className="text-[12.5px] text-destructive">
          A foto não foi enviada: {erro} Tire de novo para tentar outra vez.
        </p>
      )}
    </section>
  );
}
