import { QrCode } from "lucide-react";

/** Sem sala no endereço: o caminho é sempre o QR Code da etiqueta. */
export default function InicioDoPrestador() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-16 text-center">
      <QrCode aria-hidden className="size-10 text-muted-foreground" />
      <h1 className="text-lg font-semibold">Leia o QR Code da sala</h1>
      <p className="text-[13px] text-muted-foreground">
        Aponte a câmera do celular para a etiqueta na porta da sala para começar a inspeção.
      </p>
    </div>
  );
}
