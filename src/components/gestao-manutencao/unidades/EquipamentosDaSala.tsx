"use client";

import { useState } from "react";
import { Check, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useEquipamentosDaSala,
  useTiposEquipamentoManutencao,
} from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import { ORDEM_CATEGORIA, ROTULO_CATEGORIA } from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";
import type { Equipamento, Sala } from "@/types/gestaoManutencao";

function LinhaEquipamento({
  equipamento,
  podeGerir,
  onAtualizar,
}: {
  equipamento: Equipamento;
  podeGerir: boolean;
  onAtualizar: (id: number, payload: Partial<Pick<Equipamento, "identificacao" | "ativo">>) => Promise<unknown>;
}) {
  const [editando, setEditando] = useState(false);
  const [identificacao, setIdentificacao] = useState(equipamento.identificacao);
  const [salvando, setSalvando] = useState(false);

  async function enviar(
    payload: Partial<Pick<Equipamento, "identificacao" | "ativo">>,
    sucesso: string,
    desfazer?: Partial<Pick<Equipamento, "ativo">>,
  ) {
    setSalvando(true);
    try {
      await onAtualizar(equipamento.id, payload);
      toast.success(
        sucesso,
        // Desativar é um clique, sem confirmação: o aviso permite voltar atrás.
        desfazer
          ? {
              action: {
                label: "Desfazer",
                onClick: () =>
                  void onAtualizar(equipamento.id, desfazer).catch((falha) =>
                    toast.error(extrairMensagemErro(falha)),
                  ),
              },
            }
          : undefined,
      );
      setEditando(false);
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <li className="flex min-h-9 items-center gap-2 py-1">
      <div className={cn("min-w-0 flex-1", !equipamento.ativo && "text-muted-foreground")}>
        <span className="text-[13px]">{equipamento.tipo_equipamento_nome}</span>
        {editando ? null : equipamento.identificacao ? (
          <span className="text-[12.5px] text-muted-foreground"> · {equipamento.identificacao}</span>
        ) : null}
        {!equipamento.ativo && (
          <span className="ml-2 rounded-full bg-muted px-2 py-px text-[10.5px] font-bold uppercase">
            Desativado
          </span>
        )}
      </div>
      {podeGerir &&
        (editando ? (
          <form
            className="flex items-center gap-1"
            onSubmit={(evento) => {
              evento.preventDefault();
              void enviar({ identificacao: identificacao.trim() }, "Equipamento atualizado.");
            }}
          >
            <Input
              aria-label={`Identificação de ${equipamento.tipo_equipamento_nome}`}
              value={identificacao}
              maxLength={120}
              autoFocus
              disabled={salvando}
              onChange={(evento) => setIdentificacao(evento.target.value)}
              className="h-8 w-36 sm:w-48"
            />
            <Button type="submit" variant="ghost" size="icon" aria-label="Salvar identificação" disabled={salvando} className="size-8">
              <Check aria-hidden className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Cancelar"
              disabled={salvando}
              onClick={() => {
                setIdentificacao(equipamento.identificacao);
                setEditando(false);
              }}
              className="size-8"
            >
              <X aria-hidden className="size-4" />
            </Button>
          </form>
        ) : (
          <div className="flex shrink-0 items-center gap-1">
            {equipamento.ativo && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Editar identificação de ${equipamento.tipo_equipamento_nome}`}
                onClick={() => setEditando(true)}
                className="size-8"
              >
                <Pencil aria-hidden className="size-3.5" />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={salvando}
              onClick={() =>
                void enviar(
                  { ativo: !equipamento.ativo },
                  equipamento.ativo
                    ? `${equipamento.tipo_equipamento_nome} desativado.`
                    : `${equipamento.tipo_equipamento_nome} reativado.`,
                  equipamento.ativo ? { ativo: true } : undefined,
                )
              }
              className="h-8 text-[12.5px]"
            >
              {equipamento.ativo ? "Desativar" : "Reativar"}
            </Button>
          </div>
        ))}
    </li>
  );
}

/**
 * Equipamentos da sala, por categoria. Quem gere inclui, identifica,
 * desativa e reativa; o tipo do equipamento não muda (desativa e cadastra
 * outro, para não mudar o checklist de um equipamento já inspecionado).
 */
export function EquipamentosDaSala({ sala, podeGerir }: { sala: Sala; podeGerir: boolean }) {
  const { equipamentos, mensagemErro, recarregar, criar, atualizar } = useEquipamentosDaSala(sala.id);
  const podeIncluir = podeGerir && sala.ativa;
  const { tiposEquipamento } = useTiposEquipamentoManutencao(podeIncluir);
  const [tipoParaIncluir, setTipoParaIncluir] = useState("");
  const [incluindo, setIncluindo] = useState(false);

  async function incluir() {
    if (!tipoParaIncluir) return;
    setIncluindo(true);
    try {
      await criar({ tipo_equipamento: Number(tipoParaIncluir) });
      toast.success("Equipamento incluído.");
      setTipoParaIncluir("");
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
    } finally {
      setIncluindo(false);
    }
  }

  if (mensagemErro && !equipamentos) {
    return (
      <div className="flex items-center gap-2 text-[12.5px] text-destructive">
        Não foi possível carregar os equipamentos: {mensagemErro}
        <Button type="button" variant="outline" size="sm" onClick={recarregar}>
          Tentar novamente
        </Button>
      </div>
    );
  }
  if (!equipamentos) {
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-5 w-1/2" />
      </div>
    );
  }

  const porCategoria = ORDEM_CATEGORIA.map((categoria) => ({
    categoria,
    itens: equipamentos
      .filter((equipamento) => equipamento.categoria === categoria)
      .toSorted(
        (a, b) =>
          Number(b.ativo) - Number(a.ativo) ||
          a.tipo_equipamento_nome.localeCompare(b.tipo_equipamento_nome) ||
          a.identificacao.localeCompare(b.identificacao),
      ),
  })).filter((grupo) => grupo.itens.length > 0);

  return (
    <div className="flex flex-col gap-3">
      {porCategoria.length === 0 ? (
        <p className="text-[12.5px] text-muted-foreground">Nenhum equipamento cadastrado nesta sala.</p>
      ) : (
        porCategoria.map((grupo) => (
          <div key={grupo.categoria}>
            <h4 className="text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">
              {ROTULO_CATEGORIA[grupo.categoria]}
            </h4>
            <ul>
              {grupo.itens.map((equipamento) => (
                <LinhaEquipamento
                  key={equipamento.id}
                  equipamento={equipamento}
                  podeGerir={podeGerir}
                  onAtualizar={atualizar}
                />
              ))}
            </ul>
          </div>
        ))
      )}

      {podeIncluir && (
        <div className="flex flex-wrap items-center gap-2">
          <Select value={tipoParaIncluir} onValueChange={setTipoParaIncluir}>
            <SelectTrigger aria-label="Equipamento para incluir" size="sm" className="h-8 w-full sm:w-64">
              <SelectValue placeholder="Incluir equipamento" />
            </SelectTrigger>
            <SelectContent position="popper">
              {(tiposEquipamento ?? [])
                .filter((tipo) => tipo.ativo)
                .map((tipo) => (
                  <SelectItem key={tipo.id} value={String(tipo.id)}>
                    {tipo.nome} · {ROTULO_CATEGORIA[tipo.categoria]}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!tipoParaIncluir || incluindo}
            onClick={() => void incluir()}
          >
            <Plus aria-hidden className="size-3.5" />
            {incluindo ? "Incluindo..." : "Incluir"}
          </Button>
        </div>
      )}
    </div>
  );
}
