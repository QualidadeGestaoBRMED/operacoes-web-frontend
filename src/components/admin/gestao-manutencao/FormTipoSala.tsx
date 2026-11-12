"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { MenuIncluirEquipamento } from "@/components/gestao-manutencao/unidades/MenuIncluirEquipamento";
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
import { Skeleton } from "@/components/ui/skeleton";
import { extrairMensagemErro } from "@/lib/erros";
import type { TipoEquipamento, TipoSala, TipoSalaPayload } from "@/types/gestaoManutencao";

const QUANTIDADE_MAXIMA = 50;

interface LinhaPadrao {
  tipoEquipamento: number;
  nome: string;
  /** Texto do campo; validado ao salvar. */
  quantidade: string;
}

function quantidadeValida(texto: string) {
  const numero = Number(texto);
  return Number.isInteger(numero) && numero >= 1 && numero <= QUANTIDADE_MAXIMA;
}

/**
 * Cadastro ou edição de um tipo de sala e dos equipamentos padrão. Um tipo
 * de equipamento desativado no catálogo sai da lista ao salvar: a API não
 * aceita tipo desativado como padrão.
 */
export function FormTipoSala({
  aberto,
  tipo,
  tiposEquipamento,
  erroTiposEquipamento,
  onFechar,
  onGravar,
}: {
  aberto: boolean;
  /** null: tipo novo. */
  tipo: TipoSala | null;
  tiposEquipamento: TipoEquipamento[] | undefined;
  /** Falha ao carregar os tipos de equipamento: sem eles não dá para editar a lista. */
  erroTiposEquipamento?: string | null;
  onFechar: () => void;
  onGravar: (id: number | null, payload: TipoSalaPayload) => Promise<unknown>;
}) {
  return (
    <Dialog open={aberto} onOpenChange={(open) => !open && onFechar()}>
      <DialogContent className="flex max-h-[85vh] max-w-[min(34rem,calc(100%-2rem))] flex-col gap-0 overflow-hidden p-0">
        {aberto && tiposEquipamento ? (
          <Conteudo
            key={tipo?.id ?? "novo"}
            tipo={tipo}
            tiposEquipamento={tiposEquipamento}
            onFechar={onFechar}
            onGravar={onGravar}
          />
        ) : (
          <div className="space-y-3 p-6">
            <DialogTitle>{tipo ? `Editar ${tipo.nome}` : "Novo tipo de sala"}</DialogTitle>
            {erroTiposEquipamento ? (
              <p className="text-sm text-destructive">
                Não foi possível carregar os tipos de equipamento: {erroTiposEquipamento}
              </p>
            ) : (
              <>
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-24 w-full" />
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Conteudo({
  tipo,
  tiposEquipamento,
  onFechar,
  onGravar,
}: {
  tipo: TipoSala | null;
  tiposEquipamento: TipoEquipamento[];
  onFechar: () => void;
  onGravar: (id: number | null, payload: TipoSalaPayload) => Promise<unknown>;
}) {
  const ativos = new Set(tiposEquipamento.filter((item) => item.ativo).map((item) => item.id));
  const padroes = tipo?.equipamentos_padrao ?? [];
  // Os desativados no catálogo ficam fora da lista editável, com aviso.
  const deFora = padroes.filter((padrao) => !ativos.has(padrao.tipo_equipamento));
  const [nome, setNome] = useState(tipo?.nome ?? "");
  const [linhas, setLinhas] = useState<LinhaPadrao[]>(() =>
    padroes
      .filter((padrao) => ativos.has(padrao.tipo_equipamento))
      .map((padrao) => ({
        tipoEquipamento: padrao.tipo_equipamento,
        nome: padrao.tipo_equipamento_nome,
        quantidade: String(padrao.quantidade_padrao),
      })),
  );
  const [tentouSalvar, setTentouSalvar] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const jaNaLista = new Set(linhas.map((linha) => linha.tipoEquipamento));
  const disponiveis = tiposEquipamento.filter((item) => !jaNaLista.has(item.id));
  const quantidadeInvalida = linhas.some((linha) => !quantidadeValida(linha.quantidade));
  const listaDoPayload = linhas.map((linha) => ({
    tipo_equipamento: linha.tipoEquipamento,
    quantidade_padrao: Number(linha.quantidade),
  }));
  const nomeMudou = tipo === null || nome.trim() !== tipo.nome;
  const listaMudou =
    tipo === null
      ? linhas.length > 0
      : deFora.length > 0 ||
        JSON.stringify(listaDoPayload) !==
          JSON.stringify(
            tipo.equipamentos_padrao.map((padrao) => ({
              tipo_equipamento: padrao.tipo_equipamento,
              quantidade_padrao: padrao.quantidade_padrao,
            })),
          );
  const mudouAlgo = tipo === null || nomeMudou || listaMudou;

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    setTentouSalvar(true);
    if (!nome.trim() || quantidadeInvalida) return;
    const payload: TipoSalaPayload = {
      ...(nomeMudou ? { nome: nome.trim() } : {}),
      ...(listaMudou ? { equipamentos_padrao: listaDoPayload } : {}),
    };
    setSalvando(true);
    try {
      await onGravar(tipo?.id ?? null, payload);
      toast.success(tipo ? "Tipo de sala atualizado." : "Tipo de sala cadastrado.");
      onFechar();
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogHeader className="border-b border-border px-6 py-4">
        <DialogTitle>{tipo ? `Editar ${tipo.nome}` : "Novo tipo de sala"}</DialogTitle>
        <DialogDescription>
          Os equipamentos e a estrutura padrão são sugeridos ao cadastrar uma sala nova deste tipo.
        </DialogDescription>
      </DialogHeader>

      <fieldset
        disabled={salvando}
        className="scrollbar-discreta min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5"
      >
        <div className="space-y-1.5">
          <Label htmlFor="ts-nome">
            Nome <span className="text-destructive">*</span>
          </Label>
          <Input
            id="ts-nome"
            value={nome}
            maxLength={120}
            onChange={(evento) => setNome(evento.target.value)}
            placeholder="Ex.: Consultório"
            aria-invalid={tentouSalvar && !nome.trim()}
          />
          {tentouSalvar && !nome.trim() && (
            <p className="text-xs text-destructive">Informe o nome.</p>
          )}
        </div>

        <div className="space-y-2.5">
          <div>
            <span className="text-sm font-medium">Equipamentos e estrutura padrão</span>
            <p className="text-xs text-muted-foreground">
              Com a quantidade de cada um numa sala deste tipo. Mudar a lista não altera as salas
              que já existem.
            </p>
          </div>

          {deFora.length > 0 && (
            <p className="rounded-md border border-amber-600/25 bg-amber-600/5 px-3 py-2 text-[12px] text-foreground">
              {deFora.length === 1
                ? `${deFora[0].tipo_equipamento_nome} está desativado no catálogo e sai da lista ao salvar.`
                : `${deFora.map((padrao) => padrao.tipo_equipamento_nome).join(", ")} estão desativados no catálogo e saem da lista ao salvar.`}
            </p>
          )}

          {linhas.length === 0 ? (
            <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-[13px] text-muted-foreground">
              Nada padrão: a sala nova começa vazia.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {linhas.map((linha) => {
                const invalida = tentouSalvar && !quantidadeValida(linha.quantidade);
                return (
                  <li key={linha.tipoEquipamento} className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[13px]" title={linha.nome}>
                        {linha.nome}
                      </span>
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={QUANTIDADE_MAXIMA}
                        aria-label={`Quantidade de ${linha.nome}`}
                        value={linha.quantidade}
                        onChange={(evento) =>
                          setLinhas((atuais) =>
                            atuais.map((item) =>
                              item.tipoEquipamento === linha.tipoEquipamento
                                ? { ...item, quantidade: evento.target.value }
                                : item,
                            ),
                          )
                        }
                        aria-invalid={invalida}
                        className="h-8 w-20 tabular-nums"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Tirar ${linha.nome}`}
                        onClick={() =>
                          setLinhas((atuais) =>
                            atuais.filter((item) => item.tipoEquipamento !== linha.tipoEquipamento),
                          )
                        }
                        className="size-8 shrink-0"
                      >
                        <X aria-hidden className="size-4" />
                      </Button>
                    </div>
                    {invalida && (
                      <p className="text-xs text-destructive">
                        Use um número inteiro de 1 a {QUANTIDADE_MAXIMA}.
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <MenuIncluirEquipamento
            tipos={disponiveis}
            onEscolher={(escolhido) =>
              setLinhas((atuais) => [
                ...atuais,
                { tipoEquipamento: escolhido.id, nome: escolhido.nome, quantidade: "1" },
              ])
            }
          />
        </div>
      </fieldset>

      <DialogFooter className="border-t border-border px-6 py-4">
        <Button type="button" variant="outline" disabled={salvando} onClick={onFechar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={salvando || !mudouAlgo}>
          {salvando ? "Salvando..." : tipo ? "Salvar alterações" : "Cadastrar tipo"}
        </Button>
      </DialogFooter>
    </form>
  );
}
