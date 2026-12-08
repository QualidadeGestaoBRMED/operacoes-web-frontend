"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAtualizarDemanda } from "@/hooks/useDemandaMutations";
import { extrairMensagemErro } from "@/lib/erros";
import { formatarDataISO } from "@/lib/gestaoRH";

/**
 * Prazo de um card travado por outro módulo que aceita a mudança do prazo
 * (`origem_aceita_prazo`, ex.: card da Gestão de Manutenção). Envia só a
 * `data_prevista`: o resto do card segue controlado pelo módulo de origem.
 * Usado no detalhe do card e na tela de origem (STC-1159), que passa
 * `onAlterado` para atualizar o prazo que ela mostra. Com `flutuante`, a
 * edição abre num popover preso ao link, sem empurrar a linha em que ele está
 * (a barra de filtros das Ocorrências).
 */
export function AlterarPrazoSection({
  demandaId,
  prazo,
  onAlterado,
  flutuante = false,
}: {
  demandaId: number;
  prazo: string;
  onAlterado?: () => void;
  flutuante?: boolean;
}) {
  const { atualizar, isLoading } = useAtualizarDemanda(demandaId);
  const [aberto, setAberto] = useState(false);
  const [data, setData] = useState(prazo);

  async function salvar() {
    try {
      await atualizar({ data_prevista: data });
      toast.success("Prazo alterado.");
      setAberto(false);
      onAlterado?.();
    } catch (erro) {
      toast.error(extrairMensagemErro(erro));
    }
  }

  const edicao = (
    <div className="flex flex-col gap-2">
      <Input
        type="date"
        aria-label="Novo prazo"
        className="h-8 text-[13px]"
        value={data}
        onChange={(evento) => setData(evento.target.value)}
      />
      <div className="flex gap-2">
        <Button size="sm" disabled={!data || data === prazo || isLoading} onClick={salvar}>
          Salvar
        </Button>
        <Button size="sm" variant="ghost" disabled={isLoading} onClick={() => setAberto(false)}>
          Cancelar
        </Button>
      </div>
    </div>
  );

  if (flutuante) {
    return (
      <Popover
        open={aberto}
        onOpenChange={(abrir) => {
          if (isLoading) return;
          if (abrir) setData(prazo);
          setAberto(abrir);
        }}
      >
        <PopoverTrigger asChild>
          <button type="button" className="text-[12px] font-semibold text-primary hover:underline">
            Alterar prazo
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 p-0">
          <div className="border-b px-3.5 py-2.5">
            <p className="text-[13px] font-semibold">Prazo do card</p>
            <p className="text-[12px] text-muted-foreground">Atual: {formatarDataISO(prazo)}</p>
          </div>
          <div className="flex flex-col gap-1.5 px-3.5 py-3">
            <Label htmlFor={`novo-prazo-${demandaId}`} className="text-[12px]">
              Novo prazo
            </Label>
            <Input
              id={`novo-prazo-${demandaId}`}
              type="date"
              className="h-8 text-[13px]"
              value={data}
              onChange={(evento) => setData(evento.target.value)}
            />
            <p className="text-[11.5px] text-muted-foreground">
              Muda também no card da Gestão de Demandas.
            </p>
          </div>
          <div className="flex justify-end gap-2 border-t px-3.5 py-2.5">
            <Button size="sm" variant="ghost" disabled={isLoading} onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button size="sm" disabled={!data || data === prazo || isLoading} onClick={salvar}>
              {isLoading ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    );
  }

  if (!aberto) {
    return (
      <button
        type="button"
        className="self-start text-[12px] font-semibold text-primary hover:underline"
        onClick={() => {
          setData(prazo);
          setAberto(true);
        }}
      >
        Alterar prazo
      </button>
    );
  }

  return edicao;
}
