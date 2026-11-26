"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, EllipsisVertical, Pencil, Power, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useEquipamentosDaSala,
  useTiposEquipamentoManutencao,
} from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import { ROTA_OCORRENCIAS } from "@/lib/ocorrenciasManutencao";
import {
  iguaisSemIdentificacao,
  mensagemDaOrdem,
  nomesDosEquipamentos,
  naOrdemDoRoteiro,
  ORDEM_CATEGORIA,
  ROTULO_SITUACAO_NA_ULTIMA,
  situacaoNaInspecao,
  type SituacaoNaUltimaInspecao,
} from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";
import type {
  Equipamento,
  InspecaoSala,
  ItemVerificacao,
  Sala,
  TipoEquipamento,
} from "@/types/gestaoManutencao";
import { ItensDeVerificacao } from "../ItensDeVerificacao";
import { ListaReordenavel } from "../ListaReordenavel";
import { TituloDaCategoria } from "../TituloDaCategoria";
import { MenuIncluirEquipamento } from "./MenuIncluirEquipamento";

// O fundo no hover liga o nome às ações, que ficam na outra ponta da linha.
const CLASSE_LINHA_DO_EQUIPAMENTO =
  "group/equipamento -mx-2 flex min-h-9 items-center gap-2 rounded-md bg-card px-2 py-0.5 transition-colors hover:bg-muted/70";

const COR_NA_ULTIMA: Record<SituacaoNaUltimaInspecao, string> = {
  conforme: "bg-emerald-600/12 text-emerald-800",
  nao_conforme: "bg-red-600/10 text-red-700",
  nao_inspecionado: "bg-slate-500/12 text-slate-700",
};

function LinhaEquipamento({
  equipamento,
  itens,
  podeGerir,
  onAtualizar,
  naUltima,
  alca,
  nome,
}: {
  equipamento: Equipamento;
  /** O nome na tela: o do tipo, numerado quando há outros iguais sem identificação. */
  nome: string;
  /** Alça de arrastar, para quem gere a unidade. */
  alca?: ReactNode;
  /** Como ficou na última inspeção finalizada da sala; nulo sem ela. */
  naUltima: SituacaoNaUltimaInspecao | null;
  /** Itens de verificação do tipo; sem o catálogo carregado, nada aparece. */
  itens: ItemVerificacao[] | undefined;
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
    <>
      {alca}
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5",
          !equipamento.ativo && "text-muted-foreground",
        )}
      >
        <span className="text-[13px]">{nome}</span>
        {/* Patrimônio ou número de série: um código, não texto corrido. */}
        {!editando && equipamento.identificacao && (
          <span className="rounded border border-border bg-background px-1.5 py-px font-mono text-[11px] text-muted-foreground">
            {equipamento.identificacao}
          </span>
        )}
        {!equipamento.ativo && (
          <span className="rounded-full bg-muted px-2 py-px text-[10.5px] font-bold uppercase">
            Desativado
          </span>
        )}
        {/* Leva a Ocorrências filtrada pelo equipamento, como o atalho da
            Recorrência. */}
        {equipamento.ocorrencias_abertas > 0 && (
          <Link
            href={`${ROTA_OCORRENCIAS}?equipamento=${equipamento.id}`}
            aria-label={`Ver ${
              equipamento.ocorrencias_abertas === 1
                ? "a ocorrência aberta"
                : `as ${equipamento.ocorrencias_abertas} ocorrências abertas`
            } de ${nome}`}
            className="rounded-full bg-destructive/10 px-2 py-px text-[11px] font-semibold text-destructive hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
          >
            {equipamento.ocorrencias_abertas}{" "}
            {equipamento.ocorrencias_abertas === 1 ? "ocorrência aberta" : "ocorrências abertas"}
          </Link>
        )}
        {equipamento.ativo && naUltima && (
          <span
            className={cn("rounded-full px-2 py-px text-[11px] font-semibold", COR_NA_ULTIMA[naUltima])}
            title="Na última inspeção finalizada da sala"
          >
            {ROTULO_SITUACAO_NA_ULTIMA[naUltima]}
          </span>
        )}
      </div>
      {!editando && equipamento.ativo && itens && (
        <ItensDeVerificacao nome={nome} itens={itens} />
      )}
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
              aria-label={`Identificação de ${nome}`}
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
          // No computador, a ação aparece no hover e no foco (e fica com o
          // menu aberto); no celular, sem hover, sempre. Mesmo padrão do
          // filtro da linha nas Horas Extras.
          <div className="flex shrink-0 items-center gap-1 transition-opacity sm:opacity-0 sm:group-hover/equipamento:opacity-100 sm:focus-within:opacity-100 sm:has-[[data-state=open]]:opacity-100">
            {equipamento.ativo ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Ações de ${nome}`}
                    disabled={salvando}
                    className="size-8"
                  >
                    <EllipsisVertical aria-hidden className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                {/* Sem devolver o foco ao botão: ao editar, ele sai da tela
                    e o foco vai para o campo da identificação. */}
                <DropdownMenuContent align="end" onCloseAutoFocus={(evento) => evento.preventDefault()}>
                  <DropdownMenuItem onSelect={() => setEditando(true)}>
                    <Pencil aria-hidden className="size-3.5" />
                    Editar identificação
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() =>
                      void enviar(
                        { ativo: false },
                        `${nome} desativado.`,
                        { ativo: true },
                      )
                    }
                  >
                    <Power aria-hidden className="size-3.5" />
                    Desativar equipamento
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={salvando}
                onClick={() =>
                  void enviar({ ativo: true }, `${nome} reativado.`)
                }
                className="h-8 text-[12.5px]"
              >
                Reativar
              </Button>
            )}
          </div>
        ))}
    </>
  );
}

/**
 * Equipamentos da sala, por categoria. Quem gere inclui, identifica,
 * desativa e reativa; o tipo do equipamento não muda (desativa e cadastra
 * outro, para não mudar o checklist de um equipamento já inspecionado).
 */
export function EquipamentosDaSala({
  sala,
  podeGerir,
  ultimaInspecao = null,
}: {
  sala: Sala;
  podeGerir: boolean;
  /** A última inspeção finalizada da sala, para o resultado de cada equipamento. */
  ultimaInspecao?: Pick<InspecaoSala, "equipamentos"> | null;
}) {
  const { equipamentos, mensagemErro, recarregar, criar, criarVarios, atualizar, reordenar } =
    useEquipamentosDaSala(sala.id);
  const podeIncluir = podeGerir && sala.ativa;
  // O catálogo serve ao "Incluir" e aos itens de verificação de cada linha.
  const { tiposEquipamento } = useTiposEquipamentoManutencao(true);
  const itensPorTipo = new Map(tiposEquipamento?.map((tipo) => [tipo.id, tipo.itens]));
  const [incluindo, setIncluindo] = useState(false);
  // Desativados ficam escondidos: aparecem só a pedido, para reativar.
  const [mostrarDesativados, setMostrarDesativados] = useState(false);

  /** `false` se não incluiu: o "Quantos?" fica aberto para tentar de novo. */
  async function incluir(tipo: TipoEquipamento, quantidade: number): Promise<boolean> {
    setIncluindo(true);
    try {
      if (quantidade === 1) {
        await criar({ tipo_equipamento: tipo.id });
        toast.success(`${tipo.nome} incluído.`);
      } else {
        await criarVarios(tipo.id, quantidade);
        toast.success(`${quantidade} ${tipo.nome} incluídos.`);
      }
      return true;
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
      return false;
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

  // Na ordem da inspeção (STC-1110), por categoria: os ativos primeiro e os
  // desativados no fim, como a Inspeção da Sala mostra.
  const naOrdem = naOrdemDoRoteiro(equipamentos, (equipamento) => equipamento.ativo);
  const ativos = naOrdem.filter((equipamento) => equipamento.ativo);
  const desativados = naOrdem.length - ativos.length;
  // Numerados pela ordem dos ativos, a mesma da Inspeção da Sala.
  const nomes = nomesDosEquipamentos(ativos);
  const semIdentificacao = iguaisSemIdentificacao(ativos);
  const visiveis = mostrarDesativados ? naOrdem : ativos;
  const porCategoria = ORDEM_CATEGORIA.map((categoria) => ({
    categoria,
    itens: visiveis.filter((equipamento) => equipamento.categoria === categoria),
  })).filter((grupo) => grupo.itens.length > 0);
  const podeOrdenar = podeGerir && sala.ativa;

  // A ordem muda dentro da categoria; o servidor recebe todos os ativos da
  // sala, na sequência das categorias da inspeção.
  async function salvarOrdem(categoria: string, idsDaCategoria: number[]) {
    const ativosDaCategoria = new Set(
      naOrdem.filter((item) => item.ativo && item.categoria === categoria).map((item) => item.id),
    );
    const ids = porCategoria.flatMap((grupo) =>
      grupo.categoria === categoria
        ? idsDaCategoria.filter((id) => ativosDaCategoria.has(id))
        : grupo.itens.filter((item) => item.ativo).map((item) => item.id),
    );
    try {
      await reordenar(ids);
    } catch (falha) {
      toast.error(mensagemDaOrdem(falha, "equipamentos"));
    }
  }

  function linhaDoEquipamento(equipamento: Equipamento, alca: ReactNode) {
    return (
      <LinhaEquipamento
        equipamento={equipamento}
        itens={tiposEquipamento ? (itensPorTipo.get(equipamento.tipo_equipamento) ?? []) : undefined}
        podeGerir={podeGerir}
        onAtualizar={atualizar}
        naUltima={ultimaInspecao ? situacaoNaInspecao(ultimaInspecao, equipamento.id) : null}
        alca={alca}
        nome={nomes.get(equipamento.id) ?? equipamento.tipo_equipamento_nome}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {podeGerir && sala.ativa && semIdentificacao.length > 0 && (
        <p className="rounded-md border border-amber-600/25 bg-amber-600/5 px-3 py-2 text-[12.5px] text-foreground">
          {semIdentificacao.map((grupo) => `${grupo.quantidade} ${grupo.nome}`).join(", ")} sem
          identificação: preencha o patrimônio em Editar identificação (menu ⋯ de cada um), para o
          técnico saber qual é qual na ronda.
        </p>
      )}
      {porCategoria.length === 0 ? (
        <p className="text-[12.5px] text-muted-foreground">
          {desativados > 0 ? "Nenhum equipamento ativo nesta sala." : "Nenhum equipamento cadastrado nesta sala."}
        </p>
      ) : (
        porCategoria.map((grupo) => (
          <div key={grupo.categoria}>
            <TituloDaCategoria
              categoria={grupo.categoria}
              quantidade={grupo.itens.filter((item) => item.ativo).length}
            />
            {/* Só os ativos se movem; os desativados ficam embaixo, fixos,
                sem contar nas posições. */}
            <ListaReordenavel
              itens={grupo.itens.filter((item) => item.ativo)}
              rotulo={(equipamento) =>
                [nomes.get(equipamento.id) ?? equipamento.tipo_equipamento_nome, equipamento.identificacao]
                  .filter(Boolean)
                  .join(" ")
              }
              habilitado={podeOrdenar && grupo.itens.filter((item) => item.ativo).length > 1}
              onReordenar={(ids) => void salvarOrdem(grupo.categoria, ids)}
              classNameDoItem={CLASSE_LINHA_DO_EQUIPAMENTO}
            >
              {(equipamento, alca) => linhaDoEquipamento(equipamento, alca)}
            </ListaReordenavel>
            {grupo.itens.some((item) => !item.ativo) && (
              <ul>
                {grupo.itens
                  .filter((item) => !item.ativo)
                  .map((equipamento) => (
                    <li key={equipamento.id} className={CLASSE_LINHA_DO_EQUIPAMENTO}>
                      {linhaDoEquipamento(
                        equipamento,
                        // O lugar da alça, para o nome alinhar com os ativos.
                        podeOrdenar && grupo.itens.filter((item) => item.ativo).length > 1 ? (
                          <span aria-hidden className="size-7 shrink-0" />
                        ) : null,
                      )}
                    </li>
                  ))}
              </ul>
            )}
          </div>
        ))
      )}

      {desativados > 0 && (
        <button
          type="button"
          aria-expanded={mostrarDesativados}
          onClick={() => setMostrarDesativados((atual) => !atual)}
          className="w-fit rounded text-[12.5px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
        >
          {mostrarDesativados
            ? "Ocultar os desativados"
            : `${desativados === 1 ? "1 desativado" : `${desativados} desativados`} · mostrar`}
        </button>
      )}

      {podeIncluir && (
        <MenuIncluirEquipamento
          tipos={tiposEquipamento}
          incluindo={incluindo}
          onEscolher={incluir}
          comQuantidade
        />
      )}
    </div>
  );
}
