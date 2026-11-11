"use client";

import { useState } from "react";
import {
  Armchair,
  Check,
  ClipboardCheck,
  EllipsisVertical,
  Package,
  Pencil,
  Power,
  Stethoscope,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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
import { ORDEM_CATEGORIA, ROTULO_CATEGORIA } from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";
import type {
  CategoriaEquipamento,
  Equipamento,
  ItemVerificacao,
  Sala,
  TipoEquipamento,
} from "@/types/gestaoManutencao";
import { MenuIncluirEquipamento } from "./MenuIncluirEquipamento";

const ICONE_CATEGORIA: Record<CategoriaEquipamento, LucideIcon> = {
  infraestrutura: Wrench,
  equipamento_clinico: Stethoscope,
  mobiliario: Armchair,
  outros: Package,
};

function TituloDaCategoria({
  categoria,
  quantidade,
}: {
  categoria: CategoriaEquipamento;
  quantidade: number;
}) {
  const Icone = ICONE_CATEGORIA[categoria];
  return (
    <h4 className="flex items-center gap-1.5 text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">
      <Icone aria-hidden className="size-3.5" />
      {ROTULO_CATEGORIA[categoria]}
      <span className="font-semibold text-muted-foreground/70">· {quantidade}</span>
    </h4>
  );
}

/**
 * O que a ronda vai verificar no equipamento: os itens ativos do tipo, no
 * catálogo. Liga o cadastro da sala ao checklist sem sair da tela.
 */
function ItensDeVerificacao({ nome, itens }: { nome: string; itens: ItemVerificacao[] }) {
  if (itens.length === 0) {
    return <span className="text-[12px] text-muted-foreground/80">Sem itens de verificação</span>;
  }
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`O que é verificado em ${nome}`}
          className="flex items-center gap-1 rounded px-1 text-[12px] text-muted-foreground hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
        >
          <ClipboardCheck aria-hidden className="size-3.5" />
          {itens.length} {itens.length === 1 ? "item de verificação" : "itens de verificação"}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-3">
        <p className="text-[12px] font-semibold">Verificado na ronda · {nome}</p>
        <ul className="mt-2 flex flex-col gap-1.5">
          {itens.map((item) => (
            <li key={item.id} className="text-[12.5px] leading-snug">
              {item.descricao}
              {item.criterio_conformidade && (
                <span className="block text-[11.5px] text-muted-foreground">
                  {item.criterio_conformidade}
                </span>
              )}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function LinhaEquipamento({
  equipamento,
  itens,
  podeGerir,
  onAtualizar,
}: {
  equipamento: Equipamento;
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
    // O fundo no hover liga o nome às ações, que ficam na outra ponta da linha.
    <li className="group/equipamento -mx-2 flex min-h-9 items-center gap-2 rounded-md px-2 py-0.5 transition-colors hover:bg-muted/70">
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5",
          !equipamento.ativo && "text-muted-foreground",
        )}
      >
        <span className="text-[13px]">{equipamento.tipo_equipamento_nome}</span>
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
      </div>
      {!editando && equipamento.ativo && itens && (
        <ItensDeVerificacao nome={equipamento.tipo_equipamento_nome} itens={itens} />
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
                    aria-label={`Ações de ${equipamento.tipo_equipamento_nome}`}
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
                        `${equipamento.tipo_equipamento_nome} desativado.`,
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
                  void enviar({ ativo: true }, `${equipamento.tipo_equipamento_nome} reativado.`)
                }
                className="h-8 text-[12.5px]"
              >
                Reativar
              </Button>
            )}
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
  // O catálogo serve ao "Incluir" e aos itens de verificação de cada linha.
  const { tiposEquipamento } = useTiposEquipamentoManutencao(true);
  const itensPorTipo = new Map(tiposEquipamento?.map((tipo) => [tipo.id, tipo.itens]));
  const [incluindo, setIncluindo] = useState(false);

  async function incluir(tipo: TipoEquipamento) {
    setIncluindo(true);
    try {
      await criar({ tipo_equipamento: tipo.id });
      toast.success(`${tipo.nome} incluído.`);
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
            <TituloDaCategoria categoria={grupo.categoria} quantidade={grupo.itens.length} />
            <ul>
              {grupo.itens.map((equipamento) => (
                <LinhaEquipamento
                  key={equipamento.id}
                  equipamento={equipamento}
                  itens={tiposEquipamento ? (itensPorTipo.get(equipamento.tipo_equipamento) ?? []) : undefined}
                  podeGerir={podeGerir}
                  onAtualizar={atualizar}
                />
              ))}
            </ul>
          </div>
        ))
      )}

      {podeIncluir && (
        <MenuIncluirEquipamento
          tipos={tiposEquipamento}
          incluindo={incluindo}
          onEscolher={(tipo) => void incluir(tipo)}
        />
      )}
    </div>
  );
}
