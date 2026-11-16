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
import { extrairMensagemErro } from "@/lib/erros";
import {
  andarRepetido,
  nomeSugeridoDoAndar,
  problemaNoArquivoDaPlanta,
} from "@/lib/gestaoManutencao";
import type { PlantaUnidade } from "@/types/gestaoManutencao";

const ACEITOS = ".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg";

/**
 * Envio da planta de um andar: o nome do andar (sugerido) e o arquivo.
 * O PDF vira imagem no backend; DWG é recusado lá, com a orientação de
 * gerar o PDF pelo AutoCAD.
 */
export function ModalEnviarPlanta({
  aberto,
  plantas,
  onFechar,
  onEnviar,
}: {
  aberto: boolean;
  plantas: PlantaUnidade[];
  onFechar: () => void;
  onEnviar: (
    andar: { nome: string; ordem: number },
    arquivo: File,
    aoProgredir: (fracao: number) => void,
  ) => Promise<PlantaUnidade>;
}) {
  // Fechar no meio do envio deixaria a planta subindo sem retorno na tela.
  const [enviando, setEnviando] = useState(false);
  return (
    <Dialog open={aberto} onOpenChange={(valor) => !valor && !enviando && onFechar()}>
      <DialogContent className="sm:max-w-md">
        {aberto && (
          <FormEnviarPlanta
            plantas={plantas}
            onFechar={onFechar}
            onEnviar={onEnviar}
            onEnviando={setEnviando}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FormEnviarPlanta({
  plantas,
  onFechar,
  onEnviar,
  onEnviando,
}: {
  plantas: PlantaUnidade[];
  onFechar: () => void;
  onEnviar: Parameters<typeof ModalEnviarPlanta>[0]["onEnviar"];
  onEnviando: (enviando: boolean) => void;
}) {
  const [nome, setNome] = useState(() => nomeSugeridoDoAndar(plantas));
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [progresso, setProgresso] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const enviando = progresso !== null;
  // Conferidos na hora, antes de subir o arquivo: o backend recusaria depois
  // do envio inteiro.
  const problemaNoArquivo = arquivo ? problemaNoArquivoDaPlanta(arquivo) : null;
  const repetido = andarRepetido(nome, plantas);
  const pronto =
    nome.trim() !== "" && arquivo !== null && !problemaNoArquivo && !repetido && !enviando;

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!pronto || !arquivo) return;
    setErro(null);
    setProgresso(0);
    onEnviando(true);
    try {
      const ordem = plantas.reduce((maior, planta) => Math.max(maior, planta.ordem + 1), 0);
      await onEnviar({ nome: nome.trim(), ordem }, arquivo, setProgresso);
      toast.success(`Planta "${nome.trim()}" enviada.`);
      onEnviando(false);
      onFechar();
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
      setProgresso(null);
      onEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Enviar planta</DialogTitle>
        <DialogDescription>Uma planta por andar.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="planta-andar">Andar</Label>
        <Input
          id="planta-andar"
          value={nome}
          maxLength={60}
          onChange={(evento) => setNome(evento.target.value)}
          placeholder="Ex.: Térreo"
          aria-invalid={repetido}
          aria-describedby={repetido ? "planta-andar-erro" : undefined}
        />
        {repetido && (
          <p id="planta-andar-erro" role="alert" className="text-xs text-destructive">
            Esta unidade já tem a planta {nome.trim()}.
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="planta-arquivo">Arquivo</Label>
        <Input
          id="planta-arquivo"
          type="file"
          accept={ACEITOS}
          onChange={(evento) => setArquivo(evento.target.files?.[0] ?? null)}
          aria-invalid={Boolean(problemaNoArquivo)}
          aria-describedby="planta-arquivo-dica"
        />
        {problemaNoArquivo ? (
          <p id="planta-arquivo-dica" role="alert" className="text-xs text-destructive">
            {problemaNoArquivo}
          </p>
        ) : (
          <p id="planta-arquivo-dica" className="text-xs text-muted-foreground">
            PDF, PNG ou JPG, até 35 MB. Planta do AutoCAD: gere o PDF (Plotar para PDF).
          </p>
        )}
      </div>
      {enviando && (
        <p className="text-[12.5px] text-muted-foreground" aria-live="polite">
          {progresso < 1
            ? `Enviando… ${Math.round(progresso * 100)}%`
            : "Preparando a planta…"}
        </p>
      )}
      {erro && (
        <p role="alert" className="text-[12.5px] text-destructive">
          {erro}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onFechar} disabled={enviando}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!pronto}>
          Enviar
        </Button>
      </DialogFooter>
    </form>
  );
}
