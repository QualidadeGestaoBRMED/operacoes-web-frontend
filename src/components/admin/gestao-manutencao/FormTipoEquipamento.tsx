"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { extrairMensagemErro } from "@/lib/erros";
import { ORDEM_CATEGORIA, ROTULO_CATEGORIA, rotuloDaVersao } from "@/lib/gestaoManutencao";
import type {
  CategoriaEquipamento,
  TipoEquipamento,
  TipoEquipamentoPayload,
} from "@/types/gestaoManutencao";

interface LinhaItem {
  chave: number;
  /** Sem id: item novo. */
  id?: number;
  descricao: string;
  criterio: string;
  /** Campo do critério aberto: já tinha critério ou a pessoa pediu para incluir. */
  comCriterio: boolean;
  orientacao: string;
  /** Campo da orientação da foto aberto, como o do critério. */
  comOrientacao: boolean;
}

let proximaChave = 0;

function linhasDe(tipo: TipoEquipamento | null): LinhaItem[] {
  return (tipo?.itens ?? []).map((item) => ({
    chave: proximaChave++,
    id: item.id,
    descricao: item.descricao,
    criterio: item.criterio_conformidade,
    comCriterio: Boolean(item.criterio_conformidade),
    orientacao: item.orientacao_foto,
    comOrientacao: Boolean(item.orientacao_foto),
  }));
}

function itensDoPayload(linhas: LinhaItem[]): NonNullable<TipoEquipamentoPayload["itens"]> {
  return linhas.map((linha) => ({
    ...(linha.id !== undefined ? { id: linha.id } : {}),
    descricao: linha.descricao.trim(),
    criterio_conformidade: linha.criterio.trim(),
    orientacao_foto: linha.orientacao.trim(),
  }));
}

function mesmosItens(tipo: TipoEquipamento, linhas: LinhaItem[]): boolean {
  const atuais = itensDoPayload(linhasDe(tipo));
  const novos = itensDoPayload(linhas);
  return JSON.stringify(atuais) === JSON.stringify(novos);
}

/** Cadastro ou edição de um tipo de equipamento e do checklist dele. */
export function FormTipoEquipamento({
  aberto,
  tipo,
  onFechar,
  onGravar,
  onAlternarAtivo,
}: {
  aberto: boolean;
  /** null: tipo novo. */
  tipo: TipoEquipamento | null;
  onFechar: () => void;
  onGravar: (id: number | null, payload: TipoEquipamentoPayload) => Promise<unknown>;
  /** No celular (STC-1275), onde a lista não tem o botão: ativa ou desativa
   * o tipo, no rodapé. No computador fica na tabela. */
  onAlternarAtivo?: () => void;
}) {
  return (
    <Dialog open={aberto} onOpenChange={(open) => !open && onFechar()}>
      <DialogContent className="flex max-h-[85vh] max-w-[min(38rem,calc(100%-2rem))] flex-col gap-0 overflow-hidden p-0">
        {/* key: cada abertura começa do tipo como está agora. */}
        {aberto && (
          <Conteudo
            key={tipo?.id ?? "novo"}
            tipo={tipo}
            onFechar={onFechar}
            onGravar={onGravar}
            onAlternarAtivo={onAlternarAtivo}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Conteudo({
  onAlternarAtivo,
  tipo,
  onFechar,
  onGravar,
}: {
  tipo: TipoEquipamento | null;
  onFechar: () => void;
  onGravar: (id: number | null, payload: TipoEquipamentoPayload) => Promise<unknown>;
  onAlternarAtivo?: () => void;
}) {
  const [nome, setNome] = useState(tipo?.nome ?? "");
  const [categoria, setCategoria] = useState<CategoriaEquipamento | "">(tipo?.categoria ?? "");
  const [linhas, setLinhas] = useState<LinhaItem[]>(() => linhasDe(tipo));
  const [tentouSalvar, setTentouSalvar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  // O campo que acabou de aparecer recebe o foco: item novo ou critério aberto.
  const [focarChave, setFocarChave] = useState<number | null>(null);
  const [focarCriterio, setFocarCriterio] = useState<number | null>(null);
  const [focarOrientacao, setFocarOrientacao] = useState<number | null>(null);

  const versao = rotuloDaVersao(tipo?.itens_alterados_em ?? null);
  const itemSemDescricao = linhas.some((linha) => !linha.descricao.trim());
  const nomeMudou = tipo === null || nome.trim() !== tipo.nome;
  const categoriaMudou = tipo === null || categoria !== tipo.categoria;
  const itensMudaram = tipo === null ? linhas.length > 0 : !mesmosItens(tipo, linhas);
  const mudouAlgo = tipo === null || nomeMudou || categoriaMudou || itensMudaram;

  function atualizarLinha(
    chave: number,
    campo: "descricao" | "criterio" | "orientacao",
    valor: string,
  ) {
    setLinhas((atuais) =>
      atuais.map((linha) => (linha.chave === chave ? { ...linha, [campo]: valor } : linha)),
    );
  }

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    setTentouSalvar(true);
    if (!nome.trim() || !categoria || itemSemDescricao) return;
    const payload: TipoEquipamentoPayload = {
      ...(nomeMudou ? { nome: nome.trim() } : {}),
      ...(categoriaMudou ? { categoria } : {}),
      ...(itensMudaram ? { itens: itensDoPayload(linhas) } : {}),
    };
    setSalvando(true);
    try {
      await onGravar(tipo?.id ?? null, payload);
      toast.success(tipo ? "Tipo atualizado." : "Tipo cadastrado.");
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
        <DialogTitle>{tipo ? `Editar ${tipo.nome}` : "Novo equipamento ou estrutura"}</DialogTitle>
        {/* Sem versão (tipo novo ou sem itens), a descrição fica só para o
            leitor de tela: a dica dos itens, logo abaixo, já explica. */}
        <DialogDescription className={versao ? undefined : "sr-only"}>
          {versao
            ? `Versão dos itens de ${versao}.`
            : "Nome, categoria e o que o técnico confere na ronda."}
        </DialogDescription>
      </DialogHeader>

      <fieldset
        disabled={salvando}
        className="scrollbar-discreta min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5"
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
          <div className="space-y-1.5">
            <Label htmlFor="te-nome">
              Nome <span className="text-destructive">*</span>
            </Label>
            <Input
              id="te-nome"
              value={nome}
              maxLength={120}
              onChange={(evento) => setNome(evento.target.value)}
              placeholder="Ex.: Ar-condicionado"
              aria-invalid={tentouSalvar && !nome.trim()}
            />
            {tentouSalvar && !nome.trim() && (
              <p className="text-xs text-destructive">Informe o nome.</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="te-categoria">
              Categoria <span className="text-destructive">*</span>
            </Label>
            <Select
              value={categoria}
              onValueChange={(valor) => setCategoria(valor as CategoriaEquipamento)}
            >
              <SelectTrigger
                id="te-categoria"
                className="w-full"
                aria-invalid={tentouSalvar && !categoria}
              >
                <SelectValue placeholder="Escolha" />
              </SelectTrigger>
              <SelectContent position="popper">
                {ORDEM_CATEGORIA.map((valor) => (
                  <SelectItem key={valor} value={valor}>
                    {ROTULO_CATEGORIA[valor]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {tentouSalvar && !categoria && (
              <p className="text-xs text-destructive">Escolha a categoria.</p>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <span className="text-sm font-medium">Itens de verificação</span>
            <p className="text-xs text-muted-foreground">
              O que o técnico confere na ronda. O critério, opcional, diz o que conta como
              conforme. Ex.: Filtro limpo · critério: sem poeira visível ao tirar a tampa. A
              orientação da foto, opcional, diz como fotografar o item.
            </p>
            {/* Só na edição: num tipo novo nenhum item foi respondido. */}
            {tipo && tipo.itens.length > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                Alterar o texto ou o critério de um item que já foi respondido cria um item
                novo; as inspeções antigas guardam o texto avaliado. A orientação da foto muda
                no mesmo item.
              </p>
            )}
          </div>

          {linhas.length === 0 ? (
            <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-[13px] text-muted-foreground">
              Nenhum item ainda. Inclua o que o técnico confere na ronda.
            </p>
          ) : (
            <ol className="space-y-3">
              {linhas.map((linha, indice) => {
                const semDescricao = tentouSalvar && !linha.descricao.trim();
                return (
                  <li key={linha.chave} className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden
                        className="w-5 shrink-0 text-right text-xs font-semibold text-muted-foreground tabular-nums"
                      >
                        {indice + 1}.
                      </span>
                      <Input
                        aria-label={`O que verificar no item ${indice + 1}`}
                        value={linha.descricao}
                        maxLength={300}
                        placeholder="O que verificar"
                        autoFocus={linha.chave === focarChave}
                        onChange={(evento) =>
                          atualizarLinha(linha.chave, "descricao", evento.target.value)
                        }
                        aria-invalid={semDescricao}
                        className="min-w-0 flex-1"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Tirar o item ${indice + 1}`}
                        onClick={() =>
                          setLinhas((atuais) => atuais.filter((item) => item.chave !== linha.chave))
                        }
                        className="size-8 shrink-0"
                      >
                        <X aria-hidden className="size-4" />
                      </Button>
                    </div>
                    {semDescricao && (
                      <p className="pl-7 text-xs text-destructive">Informe o que verificar.</p>
                    )}
                    <div className="pr-10 pl-7">
                      {linha.comCriterio ? (
                        <>
                          <span
                            aria-hidden
                            className="mb-0.5 block text-[11.5px] font-medium text-muted-foreground"
                          >
                            Critério de conformidade
                          </span>
                          <Textarea
                            aria-label={`Critério do item ${indice + 1}`}
                            value={linha.criterio}
                            rows={2}
                            placeholder="Critério de conformidade. Ex.: sem poeira visível ao tirar a tampa"
                            autoFocus={linha.chave === focarCriterio}
                            onChange={(evento) =>
                              atualizarLinha(linha.chave, "criterio", evento.target.value)
                            }
                            className="min-h-0 resize-none text-[13px]"
                          />
                        </>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Incluir critério de conformidade no item ${indice + 1}`}
                          onClick={() => {
                            setFocarCriterio(linha.chave);
                            setLinhas((atuais) =>
                              atuais.map((item) =>
                                item.chave === linha.chave ? { ...item, comCriterio: true } : item,
                              ),
                            );
                          }}
                          className="flex items-center gap-1 rounded text-xs text-muted-foreground hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                        >
                          <Plus aria-hidden className="size-3" />
                          Critério de conformidade
                        </button>
                      )}
                    </div>
                    {/* Como fotografar o item (STC-1223): ajustável a qualquer
                        momento, sem criar item novo. */}
                    <div className="pr-10 pl-7">
                      {linha.comOrientacao ? (
                        <>
                          <span
                            aria-hidden
                            className="mb-0.5 block text-[11.5px] font-medium text-muted-foreground"
                          >
                            Orientação da foto
                          </span>
                          <Textarea
                            aria-label={`Orientação da foto do item ${indice + 1}`}
                            value={linha.orientacao}
                            rows={2}
                            placeholder="Orientação da foto. Ex.: de frente, com a tampa aberta e o filtro inteiro aparecendo"
                            autoFocus={linha.chave === focarOrientacao}
                            onChange={(evento) =>
                              atualizarLinha(linha.chave, "orientacao", evento.target.value)
                            }
                            className="min-h-0 resize-none text-[13px]"
                          />
                        </>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Incluir orientação da foto no item ${indice + 1}`}
                          onClick={() => {
                            setFocarOrientacao(linha.chave);
                            setLinhas((atuais) =>
                              atuais.map((item) =>
                                item.chave === linha.chave ? { ...item, comOrientacao: true } : item,
                              ),
                            );
                          }}
                          className="flex items-center gap-1 rounded text-xs text-muted-foreground hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                        >
                          <Plus aria-hidden className="size-3" />
                          Orientação da foto
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const chave = proximaChave++;
              setFocarChave(chave);
              setLinhas((atuais) => [
                ...atuais,
                {
                  chave,
                  descricao: "",
                  criterio: "",
                  comCriterio: false,
                  orientacao: "",
                  comOrientacao: false,
                },
              ]);
            }}
          >
            <Plus aria-hidden className="size-3.5" />
            Adicionar item
          </Button>
        </div>
      </fieldset>

      <DialogFooter className="border-t border-border px-6 py-4">
        {tipo && onAlternarAtivo && (
          <Button
            type="button"
            variant="ghost"
            className="sm:mr-auto"
            disabled={salvando}
            onClick={onAlternarAtivo}
          >
            {tipo.ativo ? "Desativar" : "Ativar"}
          </Button>
        )}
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
