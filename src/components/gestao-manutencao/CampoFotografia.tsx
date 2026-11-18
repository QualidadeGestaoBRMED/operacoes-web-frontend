"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, ImageIcon, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BYTES_MAXIMOS, foiReduzida, reduzirFoto, TIPOS_ACEITOS } from "@/lib/reduzirFoto";
import { cn } from "@/lib/utils";

/** Até quantas fotos um registro aceita (SRS §3.1: não conformidade e conclusão). */
export const MAXIMO_DE_FOTOS = 5;

/**
 * Campo de fotografia da Gestão de Manutenção (STC-1039), o mesmo no início
 * da sala, na não conformidade e na conclusão. Abre a câmera do celular e
 * aceita a galeria, salvo com "Fotos só pela câmera" ligado. Cada foto é
 * reduzida no próprio aparelho antes de chegar a `onChange` (no máximo 1600
 * px e 1 MB, `reduzirFoto`). Quem usa decide quando enviar: a foto de início
 * envia na hora; a ocorrência, ao salvar.
 *
 * Só câmera: o navegador abre a câmera direto (`capture`) e o botão da
 * galeria some. É o que a web permite; o celular não deixa um site impedir
 * por completo a escolha de outro arquivo.
 */
export function CampoFotografia({
  fotos,
  onChange,
  maximo = MAXIMO_DE_FOTOS,
  soCamera = false,
  desabilitado = false,
  rotulo = "Foto",
}: {
  fotos: File[];
  onChange: (fotos: File[]) => void;
  maximo?: number;
  soCamera?: boolean;
  desabilitado?: boolean;
  /** Nome do campo para leitores de tela (ex.: "Foto de início da sala"). */
  rotulo?: string;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const [preparando, setPreparando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const idDoAviso = useId();
  const cabe = maximo - fotos.length;
  const bloqueado = desabilitado || preparando || cabe <= 0;

  // Miniaturas: um endereço por foto, criado e liberado no mesmo efeito.
  // Assim o campo aguenta montar duas vezes (StrictMode) ou reabrir já com
  // fotos sem perder as prévias.
  const [miniaturas, setMiniaturas] = useState<string[]>([]);
  useEffect(() => {
    const enderecos = fotos.map((foto) => URL.createObjectURL(foto));
    setMiniaturas(enderecos);
    return () => enderecos.forEach((url) => URL.revokeObjectURL(url));
  }, [fotos]);

  async function escolher(lista: FileList | null, campo: HTMLInputElement | null) {
    const escolhidas = Array.from(lista ?? []);
    // O mesmo arquivo escolhido de novo dispara outra mudança.
    if (campo) campo.value = "";
    if (escolhidas.length === 0) return;
    setAviso(null);
    const imagens = escolhidas.filter((arquivo) => arquivo.type.startsWith("image/"));
    const avisos: string[] = [];
    if (imagens.length < escolhidas.length) avisos.push("Só imagens: o que não era foto ficou de fora.");
    const entram = imagens.slice(0, Math.max(0, cabe));
    if (imagens.length > entram.length) {
      avisos.push(`Até ${maximo} ${maximo === 1 ? "foto" : "fotos"}: ${imagens.length - entram.length} ficou de fora.`);
    }
    if (avisos.length > 0) setAviso(avisos.join(" "));
    if (entram.length === 0) return;
    setPreparando(true);
    try {
      const preparadas = await Promise.all(
        entram.map(async (arquivo) => ({ arquivo, foto: await reduzirFoto(arquivo) })),
      );
      // Não reduzida (o celular não abriu o formato ou ficou sem memória):
      // fora de JPG e PNG o servidor recusaria, então fica de fora já aqui;
      // em JPG ou PNG grande segue, mas o envio pode demorar.
      const prontas: File[] = [];
      let recusadas = 0;
      let grandes = 0;
      for (const { arquivo, foto } of preparadas) {
        if (foiReduzida(arquivo, foto)) prontas.push(foto);
        else if (!TIPOS_ACEITOS.includes(arquivo.type)) recusadas += 1;
        else {
          prontas.push(foto);
          if (foto.size > BYTES_MAXIMOS) grandes += 1;
        }
      }
      if (recusadas > 0) {
        avisos.push(
          recusadas === 1
            ? "Não foi possível preparar a foto neste celular. Tire de novo ou escolha outra (JPG ou PNG)."
            : `Não foi possível preparar ${recusadas} fotos neste celular. Tire de novo ou escolha outras (JPG ou PNG).`,
        );
      }
      if (grandes > 0) avisos.push("A foto ficou grande e o envio pode demorar um pouco.");
      if (avisos.length > 0) setAviso(avisos.join(" "));
      if (prontas.length > 0) onChange([...fotos, ...prontas]);
    } catch {
      setAviso("Não foi possível preparar a foto. Tente de novo.");
    } finally {
      setPreparando(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-label={`${rotulo}: tirar foto`}
        onChange={(evento) => void escolher(evento.target.files, evento.target)}
      />
      {!soCamera && (
        <input
          ref={galeria}
          type="file"
          accept="image/*"
          multiple={cabe > 1}
          className="sr-only"
          tabIndex={-1}
          aria-label={`${rotulo}: escolher da galeria`}
          onChange={(evento) => void escolher(evento.target.files, evento.target)}
        />
      )}

      {fotos.length > 0 && (
        <ul aria-label={rotulo} className="flex flex-wrap gap-2">
          {fotos.map((foto, indice) => (
            <li key={`${indice}-${foto.name}-${foto.lastModified}`} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:), sem otimização */}
              <img
                src={miniaturas[indice] || undefined}
                alt={`Foto ${indice + 1}`}
                className="size-20 rounded-md border border-border object-cover"
              />
              <button
                type="button"
                aria-label={`Tirar a foto ${indice + 1}`}
                disabled={desabilitado}
                onClick={() => onChange(fotos.filter((_, posicao) => posicao !== indice))}
                className="absolute -top-1.5 -right-1.5 flex size-6 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none disabled:opacity-50"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          className="h-11"
          disabled={bloqueado}
          aria-describedby={aviso ? idDoAviso : undefined}
          onClick={() => camera.current?.click()}
        >
          {preparando ? <Loader2 aria-hidden className="animate-spin" /> : <Camera aria-hidden />}
          {preparando ? "Preparando a foto..." : fotos.length > 0 ? "Tirar outra" : "Tirar foto"}
        </Button>
        {!soCamera && (
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={bloqueado}
            onClick={() => galeria.current?.click()}
          >
            <ImageIcon aria-hidden />
            Escolher da galeria
          </Button>
        )}
        {maximo > 1 && (
          <span className={cn("text-[12.5px] text-muted-foreground", cabe <= 0 && "font-medium text-foreground")}>
            {fotos.length} de {maximo}
          </span>
        )}
      </div>

      {aviso && (
        <p id={idDoAviso} role="alert" className="text-[12.5px] text-amber-800">
          {aviso}
        </p>
      )}
    </div>
  );
}
