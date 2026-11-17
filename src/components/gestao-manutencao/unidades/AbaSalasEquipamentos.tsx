"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, DoorOpen, EllipsisVertical, Pencil, Plus, Power, Printer, QrCode } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useInspecao, usePlantas, useSalasManutencao } from "@/hooks/useGestaoManutencao";
import { baixarArquivo } from "@/lib/download";
import { extrairMensagemErro } from "@/lib/erros";
import {
  buscarEtiquetas,
  dataCurta,
  duracaoLegivel,
  horaCurta,
  rotaDaInspecao,
} from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";
import type { Sala, UnidadeManutencaoDetalhe } from "@/types/gestaoManutencao";
import { SeloSituacaoDaSala } from "../planta/SeloSituacaoDaSala";
import { EquipamentosDaSala } from "./EquipamentosDaSala";
import { FormSala } from "./FormSala";

type Tela = { modo: "lista" } | { modo: "nova" } | { modo: "editar"; sala: Sala };

const FORA_DA_PLANTA = "Fora da planta";

function useEtiquetas() {
  const [gerando, setGerando] = useState<string | null>(null);
  async function gerar(chave: string, filtro: { unidade: number } | { sala: number }) {
    setGerando(chave);
    try {
      baixarArquivo(await buscarEtiquetas(filtro));
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
    } finally {
      setGerando(null);
    }
  }
  return { gerando, gerar };
}

/**
 * O que a sala aberta mostra (STC-1038): o resumo da última inspeção
 * finalizada (data, duração e não conformidades) e, em cada equipamento, o
 * resultado nela. Só busca a inspeção com a sala aberta.
 */
function ConteudoDaSala({ sala, podeGerir }: { sala: Sala; podeGerir: boolean }) {
  const { inspecao, mensagemErro } = useInspecao(sala.ultima_inspecao?.id ?? null);
  const naoConformidades =
    inspecao?.equipamentos
      .flatMap((equipamento) => equipamento.itens)
      .filter((item) => item.resultado === "nao_conforme").length ?? 0;

  return (
    <div className="flex max-w-3xl flex-col gap-3">
      {sala.ultima_inspecao ? (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted-foreground">
          <span>
            Última inspeção: {dataCurta(sala.ultima_inspecao.fim)} às {horaCurta(sala.ultima_inspecao.fim)}
            {inspecao?.duracao_segundos != null && ` · ${duracaoLegivel(inspecao.duracao_segundos)}`}
            {inspecao &&
              ` · ${naoConformidades === 0 ? "sem não conformidade" : naoConformidades === 1 ? "1 não conformidade" : `${naoConformidades} não conformidades`}`}
          </span>
          {mensagemErro && <span className="text-destructive">(o resultado não carregou)</span>}
          <Link
            href={rotaDaInspecao(sala.ultima_inspecao.id)}
            className="font-medium text-secondary hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
          >
            Ver a inspeção
          </Link>
        </p>
      ) : (
        sala.ativa && (
          <p className="text-[12.5px] text-muted-foreground">Ainda sem inspeção finalizada.</p>
        )
      )}
      <EquipamentosDaSala sala={sala} podeGerir={podeGerir} ultimaInspecao={inspecao ?? null} />
    </div>
  );
}

function ItemSala({
  sala,
  podeGerir,
  aberta,
  onAlternar,
  onEditar,
  onAtualizar,
  onReemitir,
  etiquetas,
  naPlanta,
}: {
  sala: Sala;
  /**
   * Onde a sala está na planta: o nome do andar, "Fora da planta" ou nulo
   * (a unidade ainda não tem planta, ou as plantas não carregaram).
   */
  naPlanta: string | null;
  podeGerir: boolean;
  aberta: boolean;
  onAlternar: () => void;
  onEditar: () => void;
  onAtualizar: (payload: { ativa: boolean }) => Promise<unknown>;
  onReemitir: () => Promise<unknown>;
  etiquetas: ReturnType<typeof useEtiquetas>;
}) {
  const [confirmarReemissao, setConfirmarReemissao] = useState(false);
  const [ocupada, setOcupada] = useState(false);
  const chaveEtiqueta = `sala-${sala.id}`;

  async function definirAtiva(ativa: boolean, comDesfazer = true) {
    setOcupada(true);
    try {
      await onAtualizar({ ativa });
      toast.success(
        ativa ? `${sala.nome} reativada.` : `${sala.nome} desativada.`,
        // Desativar é um clique, sem confirmação: o aviso permite voltar atrás.
        comDesfazer
          ? { action: { label: "Desfazer", onClick: () => void definirAtiva(!ativa, false) } }
          : undefined,
      );
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
    } finally {
      setOcupada(false);
    }
  }

  async function reemitir() {
    setOcupada(true);
    try {
      await onReemitir();
      setConfirmarReemissao(false);
      toast.success("QR Code reemitido. Imprima a etiqueta nova e troque a da sala.");
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
    } finally {
      setOcupada(false);
    }
  }

  const idConteudo = `sala-${sala.id}-equipamentos`;

  return (
    <li className="rounded-lg border border-border bg-card">
      {/* Sala aberta: o cabeçalho fica preso no topo da área de rolagem
          enquanto os equipamentos dela passam por baixo, e sai junto com o
          fim da sala. Fundo opaco para a lista não aparecer por trás.
          -top-5 compensa o p-5 da área da aba: o navegador prende o
          elemento no limite do espaçamento interno, não na borda. */}
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-2 gap-y-1 bg-card px-3 py-2",
          // Fechada, o cabeçalho é a sala inteira: os quatro cantos seguem a
          // borda do cartão (o cartão não pode cortar o excesso com
          // overflow-hidden, que quebraria o sticky).
          aberta ? "sticky -top-5 z-10 rounded-t-lg border-b border-border" : "rounded-lg",
        )}
      >
        <button
          type="button"
          aria-expanded={aberta}
          aria-controls={idConteudo}
          onClick={onAlternar}
          className="flex min-w-0 flex-1 items-center gap-2 rounded py-1 text-left focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
        >
          <ChevronDown
            aria-hidden
            className={cn("size-4 shrink-0 text-muted-foreground transition-transform", !aberta && "-rotate-90")}
          />
          <span className="min-w-0">
            <span className={cn("block truncate text-sm font-semibold", !sala.ativa && "text-muted-foreground")}>
              {sala.nome}
            </span>
            <span className="block truncate text-[12px] text-muted-foreground">
              {sala.tipo_sala_nome}
              {sala.ativa && naPlanta && (
                <>
                  {" · "}
                  <span className={cn(naPlanta === FORA_DA_PLANTA && "font-medium text-amber-700")}>
                    {naPlanta}
                  </span>
                </>
              )}
            </span>
          </span>
          {/* A mesma situação que pinta a sala na planta. */}
          {sala.ativa && sala.situacao && (
            <SeloSituacaoDaSala situacao={sala.situacao} className="shrink-0 text-[11px]" />
          )}
          {!sala.ativa && (
            <span className="shrink-0 rounded-full bg-muted px-2 py-px text-[10.5px] font-bold text-muted-foreground uppercase">
              Desativada
            </span>
          )}
        </button>
        {podeGerir && (
          <div className="flex shrink-0 items-center gap-1">
            {sala.ativa ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={etiquetas.gerando !== null}
                  onClick={() => void etiquetas.gerar(chaveEtiqueta, { sala: sala.id })}
                  className="h-8 text-[12.5px]"
                >
                  <Printer aria-hidden className="size-3.5" />
                  {etiquetas.gerando === chaveEtiqueta ? "Gerando..." : "Etiqueta"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Editar ${sala.nome}`}
                  onClick={onEditar}
                  className="size-8"
                >
                  <Pencil aria-hidden className="size-3.5" />
                </Button>
                {/* As ações que invalidam a etiqueta ou tiram a sala das
                    rondas ficam no menu, longe de um clique por engano. */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Mais ações de ${sala.nome}`}
                      disabled={ocupada}
                      className="size-8"
                    >
                      <EllipsisVertical aria-hidden className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setConfirmarReemissao(true)}>
                      <QrCode aria-hidden className="size-3.5" />
                      Reemitir QR Code
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => void definirAtiva(false)}>
                      <Power aria-hidden className="size-3.5" />
                      Desativar sala
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={ocupada}
                onClick={() => void definirAtiva(true)}
                className="h-8 text-[12.5px]"
              >
                Reativar
              </Button>
            )}
          </div>
        )}
      </div>
      {aberta && (
        // Recuo até o nome da sala (depois da seta): a lista fica "dentro" dela.
        // Largura limitada: o nome do equipamento e os itens de verificação
        // ficam perto um do outro mesmo em tela larga.
        <div id={idConteudo} className="py-3 pr-4 pl-9">
          <ConteudoDaSala sala={sala} podeGerir={podeGerir} />
        </div>
      )}

      <ConfirmDialog
        open={confirmarReemissao}
        onOpenChange={setConfirmarReemissao}
        titulo="Reemitir o QR Code da sala?"
        descricao={
          <>
            A etiqueta colada em <strong>{sala.nome}</strong> deixa de levar à sala. Use quando a
            etiqueta foi perdida, danificada ou copiada, e imprima a nova em seguida.
          </>
        }
        textoConfirmar="Reemitir"
        destrutivo
        isLoading={ocupada}
        onConfirmar={() => void reemitir()}
      />
    </li>
  );
}

/**
 * Salas da unidade e os equipamentos de cada uma. Quem gere a unidade
 * inclui, edita, desativa, reemite o QR Code e gera as etiquetas; quem só
 * vê a unidade consulta.
 */
export function AbaSalasEquipamentos({
  unidade,
  onIrParaPerfil,
}: {
  unidade: UnidadeManutencaoDetalhe;
  /** Leva à aba Perfil de manutenção, quando a unidade ainda não tem perfil. */
  onIrParaPerfil?: () => void;
}) {
  const { salas, mensagemErro, recarregar, criar, atualizar, reemitir } = useSalasManutencao(
    unidade.id,
  );
  const { plantas } = usePlantas(unidade.id);
  // Com planta, cada sala diz em que andar está (ou que falta marcar).
  const naPlanta = (sala: Sala): string | null => {
    if (!plantas || plantas.length === 0) return null;
    if (sala.planta === null) return FORA_DA_PLANTA;
    return plantas.find((planta) => planta.id === sala.planta)?.nome ?? null;
  };
  const [tela, setTela] = useState<Tela>({ modo: "lista" });
  const [abertas, setAbertas] = useState<Set<number>>(() => new Set());
  const etiquetas = useEtiquetas();
  const podeGerir = unidade.pode_gerir && unidade.ativa;
  const ativas = salas?.filter((sala) => sala.ativa).length ?? 0;

  if (tela.modo !== "lista") {
    return (
      <FormSala
        unidade={unidade.id}
        sala={tela.modo === "editar" ? tela.sala : undefined}
        onCriar={criar}
        onAtualizar={atualizar}
        onVoltar={() => setTela({ modo: "lista" })}
      />
    );
  }

  function alternar(id: number) {
    setAbertas((atuais) => {
      const novas = new Set(atuais);
      if (novas.has(id)) novas.delete(id);
      else novas.add(id);
      return novas;
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {unidade.pode_gerir && !unidade.ativa && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-[12.5px] text-muted-foreground">
          Unidade desativada: as salas ficam só para consulta.
        </p>
      )}
      {podeGerir && !unidade.perfil && onIrParaPerfil && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-600/25 bg-amber-600/5 px-3 py-2 text-[12.5px] text-foreground">
          <span>Esta unidade ainda não tem perfil de manutenção: sem ele, não há rondas.</span>
          <Button type="button" variant="outline" size="sm" onClick={onIrParaPerfil}>
            Cadastrar perfil
          </Button>
        </div>
      )}
      {/* Com salas cadastradas e nenhuma ativa, a unidade parou de receber
          rondas (STC-1089). Sem sala nenhuma, o convite para cadastrar a
          primeira já diz o que fazer. Conta pela lista desta aba, que muda na
          hora ao reativar uma sala. */}
      {unidade.ativa && unidade.perfil?.ativo && (salas?.length ?? 0) > 0 && ativas === 0 && (
        <p className="rounded-md border border-amber-600/25 bg-amber-600/5 px-3 py-2 text-[12.5px] text-foreground">
          Nenhuma sala ativa: a unidade não recebe rondas até ter uma.
          {podeGerir && " Reative uma sala ou cadastre uma nova."}
        </p>
      )}
      {podeGerir && (salas?.length ?? 0) > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" onClick={() => setTela({ modo: "nova" })}>
            <Plus aria-hidden className="size-3.5" />
            Nova sala
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={ativas === 0 || etiquetas.gerando !== null}
            title={ativas === 0 ? "Nenhuma sala ativa" : undefined}
            onClick={() => void etiquetas.gerar("unidade", { unidade: unidade.id })}
          >
            <Printer aria-hidden className="size-3.5" />
            {etiquetas.gerando === "unidade" ? "Gerando..." : "Etiquetas da unidade"}
          </Button>
        </div>
      )}

      {mensagemErro && !salas ? (
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-destructive">
          Não foi possível carregar as salas: {mensagemErro}
          <Button type="button" variant="outline" size="sm" onClick={recarregar}>
            Tentar novamente
          </Button>
        </div>
      ) : !salas ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 3 }, (_, indice) => (
            <Skeleton key={indice} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      ) : salas.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
          <DoorOpen aria-hidden className="size-8" />
          <span className="text-sm font-medium">Nenhuma sala cadastrada</span>
          {podeGerir && (
            <>
              <span className="max-w-sm text-[12.5px]">
                Cada sala ganha um QR Code para a ronda. Os equipamentos padrão do tipo de sala já
                vêm sugeridos.
              </span>
              <Button type="button" size="sm" className="mt-1" onClick={() => setTela({ modo: "nova" })}>
                <Plus aria-hidden className="size-3.5" />
                Cadastrar a primeira sala
              </Button>
            </>
          )}
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {salas.map((sala) => (
            <ItemSala
              key={sala.id}
              sala={sala}
              podeGerir={podeGerir}
              aberta={abertas.has(sala.id)}
              onAlternar={() => alternar(sala.id)}
              onEditar={() => setTela({ modo: "editar", sala })}
              onAtualizar={(payload) => atualizar(sala.id, payload)}
              onReemitir={() => reemitir(sala.id)}
              etiquetas={etiquetas}
              naPlanta={naPlanta(sala)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
