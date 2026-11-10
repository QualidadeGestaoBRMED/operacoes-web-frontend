"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useTiposEquipamentoManutencao,
  useTiposSalaManutencao,
} from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import { ROTULO_CATEGORIA } from "@/lib/gestaoManutencao";
import type { NovaSalaPayload, Sala, TipoEquipamento, TipoSala } from "@/types/gestaoManutencao";

interface LinhaEquipamento {
  chave: number;
  tipo_equipamento: number;
  nome: string;
  identificacao: string;
}

let proximaChave = 0;

/**
 * Os equipamentos padrão do tipo de sala, um por unidade da quantidade. O
 * tipo de sala continua listando um tipo de equipamento desativado no
 * catálogo, que a API recusa numa sala nova: ele fica de fora, com o nome
 * em `deFora` para a tela avisar.
 */
function sugeridos(
  tipo: TipoSala | undefined,
  tiposEquipamento: TipoEquipamento[],
): { linhas: LinhaEquipamento[]; deFora: string[] } {
  const ativos = new Set(tiposEquipamento.filter((item) => item.ativo).map((item) => item.id));
  const padroes = tipo?.equipamentos_padrao ?? [];
  return {
    linhas: padroes
      .filter((padrao) => ativos.has(padrao.tipo_equipamento))
      .flatMap((padrao) =>
        Array.from({ length: padrao.quantidade_padrao }, () => ({
          chave: proximaChave++,
          tipo_equipamento: padrao.tipo_equipamento,
          nome: padrao.tipo_equipamento_nome,
          identificacao: "",
        })),
      ),
    deFora: padroes
      .filter((padrao) => !ativos.has(padrao.tipo_equipamento))
      .map((padrao) => padrao.tipo_equipamento_nome),
  };
}

/**
 * Sala nova (com os equipamentos padrão do tipo sugeridos, que a pessoa
 * tira, identifica ou completa) ou edição do nome e do tipo de uma sala.
 * Os equipamentos de uma sala existente são editados na própria sala.
 */
export function FormSala({
  unidade,
  sala,
  onCriar,
  onAtualizar,
  onVoltar,
}: {
  unidade: number;
  /** Sem ela, sala nova. */
  sala?: Sala;
  onCriar: (payload: NovaSalaPayload) => Promise<unknown>;
  onAtualizar: (id: number, payload: { nome: string; tipo_sala: number }) => Promise<unknown>;
  onVoltar: () => void;
}) {
  const { tiposSala, mensagemErro: erroTiposSala } = useTiposSalaManutencao(true);
  const { tiposEquipamento, mensagemErro: erroTiposEquipamento } = useTiposEquipamentoManutencao(!sala);
  const [nome, setNome] = useState(sala?.nome ?? "");
  const [tipoSala, setTipoSala] = useState(sala ? String(sala.tipo_sala) : "");
  const [equipamentos, setEquipamentos] = useState<LinhaEquipamento[]>([]);
  const [deFora, setDeFora] = useState<string[]>([]);
  const [tipoParaIncluir, setTipoParaIncluir] = useState("");
  const [salvando, setSalvando] = useState(false);

  // Na edição, o tipo atual continua na lista mesmo desativado.
  const opcoesTipoSala = (tiposSala ?? []).filter(
    (tipo) => tipo.ativo || tipo.id === sala?.tipo_sala,
  );
  const tiposAtivosEquipamento = (tiposEquipamento ?? []).filter((tipo) => tipo.ativo);

  function escolherTipoSala(valor: string) {
    setTipoSala(valor);
    if (sala) return;
    const sugestao = sugeridos(
      tiposSala?.find((tipo) => String(tipo.id) === valor),
      tiposEquipamento ?? [],
    );
    setEquipamentos(sugestao.linhas);
    setDeFora(sugestao.deFora);
  }

  function incluirEquipamento() {
    const tipo = tiposAtivosEquipamento.find((item) => String(item.id) === tipoParaIncluir);
    if (!tipo) return;
    setEquipamentos((atuais) => [
      ...atuais,
      { chave: proximaChave++, tipo_equipamento: tipo.id, nome: tipo.nome, identificacao: "" },
    ]);
    setTipoParaIncluir("");
  }

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!nome.trim() || !tipoSala) return;
    setSalvando(true);
    try {
      if (sala) {
        await onAtualizar(sala.id, { nome: nome.trim(), tipo_sala: Number(tipoSala) });
        toast.success("Sala atualizada.");
      } else {
        await onCriar({
          unidade,
          nome: nome.trim(),
          tipo_sala: Number(tipoSala),
          equipamentos: equipamentos.map((linha) => ({
            tipo_equipamento: linha.tipo_equipamento,
            identificacao: linha.identificacao.trim(),
          })),
        });
        toast.success("Sala cadastrada.");
      }
      onVoltar();
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} className="flex max-w-xl flex-col gap-5">
      <h3 className="text-[15px] font-semibold">{sala ? `Editar ${sala.nome}` : "Nova sala"}</h3>

      <fieldset disabled={salvando} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="sala-nome">Nome da sala</Label>
          <Input
            id="sala-nome"
            value={nome}
            maxLength={120}
            onChange={(evento) => setNome(evento.target.value)}
            placeholder="Ex.: Consultório 2"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="sala-tipo">Tipo de sala</Label>
          {erroTiposSala || (!sala && erroTiposEquipamento) ? (
            <p className="text-[12.5px] text-destructive">{erroTiposSala ?? erroTiposEquipamento}</p>
          ) : !tiposSala || (!sala && !tiposEquipamento) ? (
            <Skeleton className="h-9 w-full sm:w-72" />
          ) : opcoesTipoSala.length === 0 ? (
            <p className="text-[12.5px] text-muted-foreground">
              Nenhum tipo de sala no catálogo. O Admin cadastra os tipos em Parâmetros de Manutenção.
            </p>
          ) : (
            <Select value={tipoSala} onValueChange={escolherTipoSala}>
              <SelectTrigger id="sala-tipo" className="w-full sm:w-72">
                <SelectValue placeholder="Escolha o tipo" />
              </SelectTrigger>
              <SelectContent position="popper">
                {opcoesTipoSala.map((tipo) => (
                  <SelectItem key={tipo.id} value={String(tipo.id)}>
                    {tipo.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {sala && (
            <p className="text-[12px] text-muted-foreground">
              Trocar o tipo não muda os equipamentos já cadastrados na sala.
            </p>
          )}
        </div>

        {!sala && tipoSala && (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Equipamentos</span>
            <p className="text-[12px] text-muted-foreground">
              Sugeridos pelo tipo de sala. Tire o que a sala não tem, identifique cada um (ex.:
              número de patrimônio) e inclua o que faltar.
            </p>
            {deFora.length > 0 && (
              <p className="rounded-md border border-amber-600/25 bg-amber-600/5 px-3 py-2 text-[12px] text-foreground">
                {deFora.length === 1
                  ? `${deFora[0]} está desativado no catálogo e ficou de fora.`
                  : `${deFora.join(", ")} estão desativados no catálogo e ficaram de fora.`}
              </p>
            )}
            {equipamentos.length === 0 ? (
              <p className="text-[12.5px] text-muted-foreground">Nenhum equipamento na lista.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {equipamentos.map((linha) => (
                  <li key={linha.chave} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-[13px]" title={linha.nome}>
                      {linha.nome}
                    </span>
                    <Input
                      aria-label={`Identificação de ${linha.nome}`}
                      value={linha.identificacao}
                      maxLength={120}
                      placeholder="Identificação (opcional)"
                      onChange={(evento) =>
                        setEquipamentos((atuais) =>
                          atuais.map((item) =>
                            item.chave === linha.chave
                              ? { ...item, identificacao: evento.target.value }
                              : item,
                          ),
                        )
                      }
                      className="h-8 w-40 sm:w-52"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Tirar ${linha.nome}`}
                      onClick={() =>
                        setEquipamentos((atuais) => atuais.filter((item) => item.chave !== linha.chave))
                      }
                      className="size-8 shrink-0"
                    >
                      <X aria-hidden className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Select value={tipoParaIncluir} onValueChange={setTipoParaIncluir}>
                <SelectTrigger aria-label="Equipamento para incluir" size="sm" className="h-8 w-full sm:w-64">
                  <SelectValue placeholder="Incluir equipamento" />
                </SelectTrigger>
                <SelectContent position="popper">
                  {tiposAtivosEquipamento.map((tipo) => (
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
                disabled={!tipoParaIncluir}
                onClick={incluirEquipamento}
              >
                <Plus aria-hidden className="size-3.5" />
                Incluir
              </Button>
            </div>
          </div>
        )}
      </fieldset>

      <div className="flex gap-2">
        <Button type="submit" disabled={salvando || !nome.trim() || !tipoSala}>
          {salvando ? "Salvando..." : sala ? "Salvar sala" : "Cadastrar sala"}
        </Button>
        <Button type="button" variant="outline" disabled={salvando} onClick={onVoltar}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
