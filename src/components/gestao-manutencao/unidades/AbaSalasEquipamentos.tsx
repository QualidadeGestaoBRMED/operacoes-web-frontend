"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, DoorOpen, EllipsisVertical, Pencil, Plus, Power, Printer, QrCode, Search } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  mensagemDaOrdem,
  naOrdemDoRoteiro,
  normalizarBusca,
  rotaDaInspecao,
} from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";
import type { Sala, UnidadeManutencaoDetalhe } from "@/types/gestaoManutencao";
import { ListaReordenavel } from "../ListaReordenavel";
import { SeloSituacaoDaSala } from "../planta/SeloSituacaoDaSala";
import { EquipamentosDaSala } from "./EquipamentosDaSala";
import { ModalSala } from "./FormSala";

// A janela da sala (STC-1113): a lista continua atrás. Fechada, guarda a
// última sala, para o título não trocar durante a animação de saída.
type JanelaDaSala = { modo: "nova" } | { modo: "editar"; sala: Sala };

const FORA_DA_PLANTA = "Fora da planta";

const CLASSE_CARTAO_DA_SALA = "rounded-lg border border-border bg-card";

// A partir de quantas salas a aba mostra a busca.
const SALAS_PARA_BUSCA = 8;

function plural(quantidade: number, singular: string, varias: string) {
  return `${quantidade} ${quantidade === 1 ? singular : varias}`;
}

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
export function ConteudoDaSala({ sala, podeGerir }: { sala: Sala; podeGerir: boolean }) {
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
  podeCuidar,
  aberta,
  onAlternar,
  onEditar,
  onAtualizar,
  onReemitir,
  etiquetas,
  naPlanta,
  posicao,
  alca,
}: {
  sala: Sala;
  /** Posição no roteiro da ronda (só as ativas): o mesmo número da planta. */
  posicao: number | null;
  /** Alça de arrastar, para quem gere a unidade. */
  alca?: ReactNode;
  /**
   * Onde a sala está na planta: o nome do andar, "Fora da planta" ou nulo
   * (a unidade ainda não tem planta, ou as plantas não carregaram).
   */
  naPlanta: string | null;
  /** Etiqueta, QR Code e equipamentos: quem gere a unidade. */
  podeGerir: boolean;
  /** Editar, desativar e reativar a sala: quem cuida da planta (quem gere e a Arquitetura). */
  podeCuidar: boolean;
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
    <>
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
        {/* No celular, a sala ocupa a linha toda e as ações descem para a
            de baixo: o nome não some espremido entre a alça e os botões. */}
        <div className="flex min-w-0 basis-full items-center gap-1 sm:basis-0 sm:flex-1">
          {alca}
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
            {/* A posição no roteiro da ronda: o mesmo número sobre a sala na planta. */}
            {posicao !== null && (
              <span
                aria-hidden
                className="flex size-5 shrink-0 items-center justify-center rounded-full bg-secondary/12 text-[11px] font-bold text-secondary tabular-nums"
              >
                {posicao}
              </span>
            )}
            <span className="min-w-0">
              <span className={cn("block truncate text-sm font-semibold", !sala.ativa && "text-muted-foreground")}>
                {sala.nome}
              </span>
              <span className="block text-[12px] text-muted-foreground sm:truncate">
                {sala.tipo_sala_nome}
                {sala.ativa && naPlanta && (
                  <>
                    {" · "}
                    <span className={cn(naPlanta === FORA_DA_PLANTA && "font-medium text-amber-700")}>
                      {naPlanta}
                    </span>
                  </>
                )}
                {sala.ativa &&
                  ` · ${plural(sala.equipamentos_ativos, "equipamento", "equipamentos")} · ${plural(sala.itens_verificacao, "item", "itens")}`}
              </span>
              {posicao !== null && <span className="sr-only">, {posicao}ª no roteiro da ronda</span>}
              {/* No celular, a situação vai para baixo do nome. */}
              {sala.ativa && sala.situacao && (
                <SeloSituacaoDaSala situacao={sala.situacao} className="mt-1 w-fit text-[11px] sm:hidden" />
              )}
            </span>
            {/* A mesma situação que pinta a sala na planta. */}
            {sala.ativa && sala.situacao && (
              <SeloSituacaoDaSala situacao={sala.situacao} className="hidden shrink-0 text-[11px] sm:inline-flex" />
            )}
            {!sala.ativa && (
              <span className="shrink-0 rounded-full bg-muted px-2 py-px text-[10.5px] font-bold text-muted-foreground uppercase">
                Desativada
              </span>
            )}
          </button>
        </div>
        {podeCuidar && (
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {sala.ativa ? (
              <>
                {podeGerir && (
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
                )}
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
                    {podeGerir && (
                      <DropdownMenuItem onSelect={() => setConfirmarReemissao(true)}>
                        <QrCode aria-hidden className="size-3.5" />
                        Reemitir QR Code
                      </DropdownMenuItem>
                    )}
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
    </>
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
  onMarcarNaPlanta,
}: {
  unidade: UnidadeManutencaoDetalhe;
  /** Leva à aba Perfil de manutenção, quando a unidade ainda não tem perfil. */
  onIrParaPerfil?: () => void;
  /** Leva ao Editar planta já marcando a sala (o atalho do aviso de sala cadastrada). */
  onMarcarNaPlanta?: (sala: Sala) => void;
}) {
  const { salas, mensagemErro, recarregar, criar, atualizar, reemitir, reordenar } =
    useSalasManutencao(unidade.id);
  const { plantas } = usePlantas(unidade.id);
  // Com planta, cada sala diz em que andar está (ou que falta marcar).
  const naPlanta = (sala: Sala): string | null => {
    if (!plantas || plantas.length === 0) return null;
    if (sala.planta === null) return FORA_DA_PLANTA;
    return plantas.find((planta) => planta.id === sala.planta)?.nome ?? null;
  };
  const [janela, setJanela] = useState<JanelaDaSala>({ modo: "nova" });
  const [janelaAberta, setJanelaAberta] = useState(false);
  function abrirJanela(proxima: JanelaDaSala) {
    setJanela(proxima);
    setJanelaAberta(true);
  }
  const [abertas, setAbertas] = useState<Set<number>>(() => new Set());
  const [busca, setBusca] = useState("");
  const etiquetas = useEtiquetas();
  const podeGerir = unidade.pode_gerir && unidade.ativa;
  // Salas (nova, editar, ordenar, desativar): quem gere e a Arquitetura.
  const podeCuidar = unidade.pode_cuidar_da_planta && unidade.ativa;
  const ativas = salas?.filter((sala) => sala.ativa).length ?? 0;
  const termo = normalizarBusca(busca.trim());
  const naOrdem = naOrdemDoRoteiro(salas ?? [], (sala) => sala.ativa);
  const posicaoNoRoteiro = new Map(
    naOrdem.filter((sala) => sala.ativa).map((sala, indice) => [sala.id, indice + 1]),
  );
  const visiveis = termo ? naOrdem.filter((sala) => normalizarBusca(sala.nome).includes(termo)) : naOrdem;
  // A ordem só muda com a lista inteira na tela: filtrada, arrastar uma sala
  // para "logo abaixo" de outra não diria onde ela fica entre as escondidas.
  const podeOrdenar = podeCuidar && !termo && ativas > 1;

  async function salvarOrdem(ids: number[]) {
    try {
      await reordenar(ids);
    } catch (falha) {
      toast.error(mensagemDaOrdem(falha, "salas"));
    }
  }

  function cartaoDaSala(sala: Sala, alca: ReactNode) {
    return (
      <ItemSala
        sala={sala}
        podeGerir={podeGerir}
        podeCuidar={podeCuidar}
        aberta={abertas.has(sala.id)}
        onAlternar={() => alternar(sala.id)}
        onEditar={() => abrirJanela({ modo: "editar", sala })}
        onAtualizar={(payload) => atualizar(sala.id, payload)}
        onReemitir={() => reemitir(sala.id)}
        etiquetas={etiquetas}
        naPlanta={naPlanta(sala)}
        posicao={posicaoNoRoteiro.get(sala.id) ?? null}
        alca={alca}
      />
    );
  }

  // Com planta, o aviso da sala nova oferece marcá-la na planta.
  const acaoDaSalaCriada =
    onMarcarNaPlanta && plantas && plantas.length > 0
      ? (sala: Sala) => ({ label: "Marcar na planta", onClick: () => onMarcarNaPlanta(sala) })
      : undefined;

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
          {podeCuidar && " Reative uma sala ou cadastre uma nova."}
        </p>
      )}
      {podeCuidar && (salas?.length ?? 0) > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" onClick={() => abrirJanela({ modo: "nova" })}>
            <Plus aria-hidden className="size-3.5" />
            Nova sala
          </Button>
          {podeGerir && (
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
          )}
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
          {podeCuidar && (
            <>
              <span className="max-w-sm text-[12.5px]">
                Cada sala ganha um QR Code para a ronda. Os equipamentos padrão do tipo de sala já
                vêm sugeridos.
              </span>
              <Button type="button" size="sm" className="mt-1" onClick={() => abrirJanela({ modo: "nova" })}>
                <Plus aria-hidden className="size-3.5" />
                Cadastrar a primeira sala
              </Button>
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12.5px] text-muted-foreground">
              {plural(salas.length, "sala", "salas")}
              {salas.length > ativas && ` · ${plural(salas.length - ativas, "desativada", "desativadas")}`}
              {podeOrdenar && " · arraste pela alça para definir a ordem da ronda"}
            </p>
            {salas.length >= SALAS_PARA_BUSCA && (
              <div className="relative w-full sm:w-64">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  value={busca}
                  onChange={(evento) => setBusca(evento.target.value)}
                  placeholder="Buscar sala"
                  aria-label="Buscar sala pelo nome"
                  className="h-8 pl-8 text-[13px]"
                />
              </div>
            )}
          </div>
          {termo && podeCuidar && ativas > 1 && (
            <p className="text-[12px] text-muted-foreground">Limpe a busca para mudar a ordem das salas.</p>
          )}
          {visiveis.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-muted-foreground">
              Nenhuma sala com &quot;{busca.trim()}&quot;.
            </p>
          ) : (
            <>
              {/* Só as ativas entram no roteiro e se movem; as desativadas
                  ficam embaixo, numa lista fixa, sem contar nas posições. */}
              <ListaReordenavel
                itens={visiveis.filter((sala) => sala.ativa)}
                rotulo={(sala) => sala.nome}
                habilitado={podeOrdenar}
                onReordenar={(ids) => void salvarOrdem(ids)}
                className="flex flex-col gap-2"
                classNameDoItem={CLASSE_CARTAO_DA_SALA}
              >
                {(sala, alca) => cartaoDaSala(sala, alca)}
              </ListaReordenavel>
              {visiveis.some((sala) => !sala.ativa) && (
                <ul className="flex flex-col gap-2">
                  {visiveis
                    .filter((sala) => !sala.ativa)
                    .map((sala) => (
                      <li key={sala.id} className={CLASSE_CARTAO_DA_SALA}>
                        {cartaoDaSala(
                          sala,
                          // O lugar da alça, para o nome alinhar com as ativas.
                          podeOrdenar ? <span aria-hidden className="size-7 shrink-0" /> : null,
                        )}
                      </li>
                    ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}
      <ModalSala
        aberto={janelaAberta}
        unidade={unidade.id}
        sala={janela.modo === "editar" ? janela.sala : undefined}
        onCriar={criar}
        onAtualizar={atualizar}
        onFechar={() => setJanelaAberta(false)}
        acaoDaSalaCriada={acaoDaSalaCriada}
      />
    </div>
  );
}
