"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAtualizarDemanda } from "@/hooks/useDemandaMutations";
import { extrairMensagemErro } from "@/lib/erros";
import type { Demanda } from "@/types";

/**
 * Prazo de um card travado por outro módulo que aceita a mudança do prazo
 * (`origem_aceita_prazo`, ex.: card da Gestão de Manutenção). Envia só a
 * `data_prevista`: o resto do card segue controlado pelo módulo de origem.
 */
export function AlterarPrazoSection({ demanda }: { demanda: Demanda }) {
  const { atualizar, isLoading } = useAtualizarDemanda(demanda.id);
  const [aberto, setAberto] = useState(false);
  const [data, setData] = useState(demanda.data_prevista);

  if (!aberto) {
    return (
      <button
        type="button"
        className="self-start text-[12px] font-semibold text-primary hover:underline"
        onClick={() => {
          setData(demanda.data_prevista);
          setAberto(true);
        }}
      >
        Alterar prazo
      </button>
    );
  }

  async function salvar() {
    try {
      await atualizar({ data_prevista: data });
      toast.success("Prazo alterado.");
      setAberto(false);
    } catch (erro) {
      toast.error(extrairMensagemErro(erro));
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Input
        type="date"
        aria-label="Novo prazo"
        className="h-8 text-[13px]"
        value={data}
        onChange={(evento) => setData(evento.target.value)}
      />
      <div className="flex gap-2">
        <Button size="sm" disabled={!data || data === demanda.data_prevista || isLoading} onClick={salvar}>
          Salvar
        </Button>
        <Button size="sm" variant="ghost" disabled={isLoading} onClick={() => setAberto(false)}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
