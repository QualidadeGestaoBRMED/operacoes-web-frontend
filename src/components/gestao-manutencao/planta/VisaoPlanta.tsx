"use client";

import { useEffect, useRef, useState } from "react";
import {
  MapPinned,
  Maximize2,
  Minimize2,
  Minus,
  Pencil,
  PencilRuler,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  useHojeDasRondas,
  usePlantas,
  useRonda,
  useRondasDoDia,
  useSalasManutencao,
} from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import {
  horarioDaRonda,
  ORDEM_SITUACAO_DA_SALA,
  ROTULO_SITUACAO_DA_SALA,
} from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";
import type {
  PlantaUnidade,
  PontoNaPlanta,
  Ronda,
  Sala,
  SituacaoDaSala,
  SituacaoSalaDaRonda,
  UnidadeManutencaoDetalhe,
} from "@/types/gestaoManutencao";
import { ImagemDaPlanta, ZOOM_MAXIMO, ZOOM_MINIMO } from "./ImagemDaPlanta";
import { ModalEnviarPlanta } from "./ModalEnviarPlanta";
import { PainelDeEdicao } from "./PainelDeEdicao";
import { PainelDaSala } from "./PainelDaSala";
import { COR_DA_SITUACAO, IconeAtencao } from "./SeloSituacaoDaSala";

// O que recebe foco pelo Tab dentro da planta expandida.
const FOCAVEIS =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Ronda em andamento na planta: busca de novo a cada 20 s com a aba visível.
const ATUALIZAR_RONDA_MS = 20_000;
// Sem ronda em andamento hoje, a lista do dia é buscada bem mais devagar
// (STC-1180): só para perceber a ronda que comece ou seja criada no dia. O
// coordenador costuma deixar a planta aberta o dia todo.
const ATUALIZAR_SEM_RONDA_MS = 120_000;

/** O intervalo da lista de rondas do dia: depressa só com ronda em andamento. */
export function intervaloDasRondasDoDia(rondas: Ronda[] | undefined): number {
  return rondas?.some((ronda) => ronda.situacao === "em_andamento")
    ? ATUALIZAR_RONDA_MS
    : ATUALIZAR_SEM_RONDA_MS;
}

// Passo dos botões de zoom: 10%. A pinça passa por qualquer valor; o botão
// leva ao próximo múltiplo de 10% (de 137%, para 140% ou 130%).
const PASSO_DO_ZOOM = 0.1;

function proximoZoom(zoom: number, sentido: 1 | -1): number {
  const passos = zoom / PASSO_DO_ZOOM;
  const alvo = sentido === 1 ? Math.floor(passos + 1e-6) + 1 : Math.ceil(passos - 1e-6) - 1;
  return Math.min(ZOOM_MAXIMO, Math.max(ZOOM_MINIMO, Math.round(alvo) / 10));
}

// Rótulos curtos da legenda; o painel da sala e o leitor de tela usam os
// completos (`ROTULO_SITUACAO_DA_SALA`).
const LEGENDA_DA_SITUACAO: Record<SituacaoDaSala, string> = {
  ocorrencia_aberta: "Ocorrência aberta",
  nao_conforme: "Não conforme",
  conforme: "Conforme",
  sem_inspecao: "Sem inspeção há 30 dias",
};

/** Como a legenda do Mapa de Conformidade da Legalização. */
function Legenda() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-muted-foreground">
      <strong className="font-semibold text-foreground">Legenda:</strong>
      <ul className="contents">
        {ORDEM_SITUACAO_DA_SALA.map((situacao) => (
          <li key={situacao} className="flex items-center gap-1.5 whitespace-nowrap">
            {/* Preenchimento e borda como a sala na planta; a âmbar leva o
                "!" que aparece no nome dela. */}
            <span
              aria-hidden
              className={cn(
                "inline-flex size-4 shrink-0 items-center justify-center rounded-[3px] border-[1.5px] text-amber-800",
                COR_DA_SITUACAO[situacao].area,
              )}
            >
              {situacao === "nao_conforme" && <IconeAtencao />}
            </span>
            <span title={ROTULO_SITUACAO_DA_SALA[situacao]}>{LEGENDA_DA_SITUACAO[situacao]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ModalRenomearAndar({
  planta,
  onFechar,
  onSalvar,
}: {
  planta: PlantaUnidade | null;
  onFechar: () => void;
  onSalvar: (nome: string) => Promise<unknown>;
}) {
  const [nome, setNome] = useState(planta?.nome ?? "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      await onSalvar(nome.trim());
      onFechar();
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
    } finally {
      setSalvando(false);
    }
  }

  // Sem fechar durante o envio (STC-1180).
  return (
    <Dialog open={planta !== null} onOpenChange={(aberto) => !aberto && !salvando && onFechar()}>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={salvar} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Renomear andar</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="planta-novo-nome">Andar</Label>
            <Input
              id="planta-novo-nome"
              value={nome}
              maxLength={60}
              onChange={(evento) => setNome(evento.target.value)}
            />
          </div>
          {erro && (
            <p role="alert" className="text-[12.5px] text-destructive">
              {erro}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar} disabled={salvando}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando || nome.trim() === ""}>
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Visão Planta da página da unidade (STC-1098): um andar por vez, com as
 * salas pintadas pela situação; clicar abre o painel da sala. Quem gere a
 * unidade edita: envia a planta de cada andar e marca cada sala pelo nome
 * dela na planta (STC-1140).
 */
export function VisaoPlanta({
  unidade,
  onVerNaLista,
  salaParaMarcar = null,
}: {
  unidade: UnidadeManutencaoDetalhe;
  onVerNaLista: () => void;
  /** Sala recém-cadastrada a marcar (STC-1113): abre o Editar planta já marcando ela. */
  salaParaMarcar?: Sala | null;
}) {
  // Planta e marcação das salas: quem gere a unidade e a Arquitetura.
  const podeGerir = unidade.pode_cuidar_da_planta;
  const {
    plantas,
    isLoading,
    mensagemErro,
    recarregar,
    enviar,
    renomear,
    remover,
    confirmarSalas,
  } = usePlantas(unidade.id);
  const {
    salas,
    desenhar,
    marcarNaPlanta,
    mensagemErro: erroDasSalas,
    recarregar: recarregarSalas,
  } = useSalasManutencao(unidade.id);
  const [andarId, setAndarId] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [salaAberta, setSalaAberta] = useState<number | null>(null);
  const [editando, setEditando] = useState(false);
  const editandoAgora = useRef(editando);
  useEffect(() => {
    editandoAgora.current = editando;
  });
  const [desenhando, setDesenhando] = useState<Sala | null>(null);
  const [enviarAberto, setEnviarAberto] = useState(false);
  const [renomeando, setRenomeando] = useState<PlantaUnidade | null>(null);
  const [removendo, setRemovendo] = useState<PlantaUnidade | null>(null);
  // Sala marcada em destaque na planta (mouse ou foco na lista).
  const [destacada, setDestacada] = useState<number | null>(null);
  // A lista do Editar planta termina junto com a planta na tela.
  const [alturaDaPlanta, setAlturaDaPlanta] = useState<number | null>(null);
  // A planta em tela cheia: a mesma tela, por cima da página.
  const [expandida, setExpandida] = useState(false);
  // Um pedido novo de "Marcar na planta" entra em edição já marcando a sala.
  const [pedidoDeMarcar, setPedidoDeMarcar] = useState<Sala | null>(null);
  if (salaParaMarcar && salaParaMarcar !== pedidoDeMarcar && podeGerir) {
    setPedidoDeMarcar(salaParaMarcar);
    setEditando(true);
    setDesenhando(salaParaMarcar);
  }

  // A ronda de hoje em andamento na unidade: a faixa e o selo de cada sala.
  const hoje = useHojeDasRondas();
  const { rondas } = useRondasDoDia(unidade.id, hoje, { atualizarACada: intervaloDasRondasDoDia });
  const emAndamento = rondas?.find((item) => item.situacao === "em_andamento") ?? null;
  const { ronda } = useRonda(emAndamento?.id ?? null, { atualizarACada: ATUALIZAR_RONDA_MS });
  const rondaAoVivo = emAndamento && ronda?.id === emAndamento.id ? ronda : emAndamento;
  const salasDaRonda: Record<number, SituacaoSalaDaRonda> = Object.fromEntries(
    (ronda && ronda.id === emAndamento?.id ? ronda.salas : []).map((item) => [
      item.sala,
      item.situacao,
    ]),
  );

  const planta = plantas?.find((item) => item.id === andarId) ?? plantas?.[0] ?? null;
  const ativas = (salas ?? []).filter((sala) => sala.ativa);
  // O número de cada sala no roteiro da ronda (STC-1111), o mesmo da aba Salas.
  const posicoes: Record<number, number> = Object.fromEntries(
    ativas.toSorted((a, b) => a.ordem - b.ordem || a.id - b.id).map((sala, indice) => [sala.id, indice + 1]),
  );
  const nestaPlanta = planta ? ativas.filter((sala) => sala.planta === planta.id) : [];
  const semArea = ativas.filter((sala) => sala.planta === null);
  const aberta = ativas.find((sala) => sala.id === salaAberta) ?? null;

  // Esc recolhe a planta expandida, se não for de outra coisa aberta por
  // cima (o painel da sala, um modal, a marcação em curso).
  const escDeOutraCoisa =
    desenhando !== null ||
    salaAberta !== null ||
    enviarAberto ||
    renomeando !== null ||
    removendo !== null;
  useEffect(() => {
    if (!expandida || escDeOutraCoisa) return;
    function recolher(evento: KeyboardEvent) {
      if (evento.key === "Escape") setExpandida(false);
    }
    window.addEventListener("keydown", recolher);
    return () => window.removeEventListener("keydown", recolher);
  }, [expandida, escDeOutraCoisa]);

  // Expandida, o Tab circula dentro da planta: o que fica atrás dela não
  // recebe o foco. Com o painel da sala ou um modal por cima, o foco é dele
  // (o evento chega aqui pela árvore do React, mesmo vindo do portal).
  function prenderOTab(evento: React.KeyboardEvent<HTMLDivElement>) {
    if (!expandida || escDeOutraCoisa || evento.key !== "Tab") return;
    const focaveis = Array.from(
      evento.currentTarget.querySelectorAll<HTMLElement | SVGElement>(FOCAVEIS),
    ).filter((elemento) => !elemento.closest("[hidden], [inert]"));
    if (focaveis.length === 0) return;
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    const atual = document.activeElement;
    if (evento.shiftKey && (atual === primeiro || !evento.currentTarget.contains(atual))) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && atual === ultimo) {
      evento.preventDefault();
      primeiro.focus();
    }
  }

  // Esc cancela a marcação em curso.
  useEffect(() => {
    if (!desenhando) return;
    function cancelar(evento: KeyboardEvent) {
      if (evento.key === "Escape") setDesenhando(null);
    }
    window.addEventListener("keydown", cancelar);
    return () => window.removeEventListener("keydown", cancelar);
  }, [desenhando]);

  async function marcar(sala: Sala, ponto: PontoNaPlanta) {
    if (!planta) return;
    setDesenhando(null);
    try {
      await marcarNaPlanta(sala.id, planta.id, ponto);
      toast.success(`${sala.nome} marcada na planta.`);
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
      // Continua marcando a mesma sala, é só tocar de novo; se a edição
      // foi concluída ou outra sala escolhida enquanto isso, fica como está.
      if (editandoAgora.current) setDesenhando((atual) => atual ?? sala);
    }
  }

  async function tirar(sala: Sala) {
    try {
      await desenhar(sala.id, null, null);
      toast.success(`${sala.nome} saiu da planta.`);
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
    }
  }

  async function confirmarRemocao() {
    if (!removendo) return;
    const alvo = removendo;
    setRemovendo(null);
    try {
      await remover(alvo.id);
      setAndarId(null);
      // Sem planta não há o que expandir: a próxima não abre expandida.
      if (plantas?.length === 1) setExpandida(false);
      toast.success(`Planta "${alvo.nome}" removida.`);
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
    }
  }

  if (mensagemErro && !plantas) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-sm text-destructive">
        Não foi possível carregar a planta: {mensagemErro}
        <Button type="button" variant="outline" size="sm" onClick={recarregar}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (isLoading || !plantas) {
    return <Skeleton className="h-80 w-full rounded-lg" />;
  }

  const modalEnviar = (
    <ModalEnviarPlanta
      aberto={enviarAberto}
      plantas={plantas}
      salas={salas ?? []}
      onFechar={() => setEnviarAberto(false)}
      onEnviar={async (andar, arquivo, aoProgredir) => {
        const nova = await enviar(andar, arquivo, aoProgredir);
        setAndarId(nova.id);
        // Planta pequena: vai ficar borrada no zoom (STC-1123).
        if (nova.aviso) toast.warning(nova.aviso, { duration: 10_000 });
        return nova;
      }}
      onConfirmarSalas={confirmarSalas}
      onCancelarEnvio={async (id) => {
        await remover(id);
        setAndarId(null);
      }}
      onConcluir={(nova, marcarAMao) => {
        setAndarId(nova.id);
        if (marcarAMao) setEditando(true);
      }}
    />
  );

  // O modal de envio fica sempre na mesma posição da árvore (segundo filho
  // do fragmento), com ou sem planta: enviar a primeira planta troca o
  // conteúdo sem desmontar o modal no meio do fechamento.
  if (!planta) {
    return (
      <>
        {/* Ocupa a altura que sobra na tela, com o convite no meio (sem um vão
            vazio embaixo). */}
        <div className="flex min-h-[320px] flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border px-6 py-12 text-center">
          <MapPinned aria-hidden className="size-8 text-muted-foreground" />
          <p className="text-sm font-medium">A unidade ainda não tem planta.</p>
          <p className="max-w-md text-[13px] text-muted-foreground">
            {podeGerir
              ? "Envie a planta baixa de cada andar e marque as salas sobre ela."
              : "Quando a coordenação ou a Arquitetura enviar a planta, as salas aparecem nela pintadas pela situação."}
          </p>
          {podeGerir && (
            <Button type="button" size="sm" onClick={() => setEnviarAberto(true)}>
              <Upload aria-hidden />
              Enviar planta
            </Button>
          )}
        </div>
        {modalEnviar}
      </>
    );
  }

  const zoomMenor = proximoZoom(zoom, -1);
  const zoomMaior = proximoZoom(zoom, 1);

  return (
    <>
      {/* Ocupa a altura que sobra na página: a planta cabe nela em 100%.
          Expandida, a mesma tela cobre a janela inteira (com o mesmo zoom,
          andar e edição); a planta mede o espaço novo e se ajusta. */}
      <div
        role={expandida ? "dialog" : undefined}
        aria-modal={expandida ? true : undefined}
        aria-label={expandida ? `Planta expandida: ${planta.nome}` : undefined}
        onKeyDown={prenderOTab}
        className={cn(
          "flex flex-1 flex-col gap-3",
          expandida && "fixed inset-0 z-40 overflow-y-auto bg-background p-3 sm:p-5",
        )}
      >
        <div className="flex flex-wrap items-center gap-3">
          {plantas.length > 1 && (
            <div role="group" aria-label="Andar" className="flex flex-wrap gap-1.5">
              {plantas.map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  size="sm"
                  variant={item.id === planta.id ? "default" : "outline"}
                  aria-pressed={item.id === planta.id}
                  onClick={() => {
                    setAndarId(item.id);
                    setDesenhando(null);
                  }}
                  className="h-8 rounded-full"
                >
                  {item.nome}
                </Button>
              ))}
            </div>
          )}
          <Legenda />
          {!editando && nestaPlanta.length > 0 && (
            <span className="text-[12px] text-muted-foreground sm:border-l sm:border-border sm:pl-3">
              Clique numa sala para ver os detalhes.
            </span>
          )}
          <div className="ml-auto flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mr-1.5 h-8"
              aria-pressed={expandida}
              // O menu lateral também tem "Expandir": o nome diz o que expande.
              aria-label={expandida ? "Recolher a planta" : "Expandir a planta"}
              title={expandida ? "Voltar ao tamanho da página (Esc)" : "Ver a planta em tela cheia"}
              onClick={() => setExpandida((atual) => !atual)}
            >
              {expandida ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
              {expandida ? "Recolher" : "Expandir"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              aria-label="Diminuir o zoom"
              disabled={zoom <= ZOOM_MINIMO}
              onClick={() => setZoom(zoomMenor)}
            >
              <Minus aria-hidden />
            </Button>
            <span className="w-12 text-center text-[13px] text-muted-foreground tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              aria-label="Aumentar o zoom"
              disabled={zoom >= ZOOM_MAXIMO}
              onClick={() => setZoom(zoomMaior)}
            >
              <Plus aria-hidden />
            </Button>
            {podeGerir && (
              <Button
                type="button"
                size="sm"
                variant={editando ? "default" : "outline"}
                className="ml-1.5 h-8"
                onClick={() => {
                  setEditando((atual) => !atual);
                  setDesenhando(null);
                }}
              >
                <PencilRuler aria-hidden />
                {editando ? "Concluir edição" : "Editar planta"}
              </Button>
            )}
          </div>
        </div>

        {editando && (
          // O andar aberto, com renomear e remover; enviar outro andar é da
          // unidade e fica à parte. A lista das salas fica ao lado da planta.
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2">
            {/* O andar e as ações dele num bloco só (nome, renomear,
                remover), da altura do botão ao lado; remover pede confirmação. */}
            <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
              <span className="text-muted-foreground">Andar:</span>
              <div className="inline-flex h-8 min-w-0 items-center rounded-md border border-border bg-background shadow-xs">
                <span className="max-w-56 truncate px-2.5 font-semibold">{planta.nome}</span>
                <span aria-hidden className="h-4 w-px shrink-0 bg-border" />
                <TooltipProvider delayDuration={300}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex size-8 shrink-0 items-center justify-center text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-inset"
                        aria-label={`Renomear o andar ${planta.nome}`}
                        onClick={() => setRenomeando(planta)}
                      >
                        <Pencil aria-hidden className="size-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>Renomear andar</TooltipContent>
                  </Tooltip>
                  <span aria-hidden className="h-4 w-px shrink-0 bg-border" />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-r-md text-muted-foreground transition-colors outline-none hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-inset"
                        aria-label={`Remover a planta do ${planta.nome}`}
                        onClick={() => setRemovendo(planta)}
                      >
                        <Trash2 aria-hidden className="size-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>Remover planta</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={() => setEnviarAberto(true)}>
              <Upload aria-hidden />
              Enviar planta de outro andar
            </Button>
          </div>
        )}

        {erroDasSalas && !salas && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[12.5px] text-destructive"
          >
            Não foi possível carregar as salas; a planta aparece sem elas: {erroDasSalas}
            <Button type="button" variant="outline" size="sm" onClick={recarregarSalas}>
              Tentar novamente
            </Button>
          </div>
        )}

        {rondaAoVivo && (
          <p
            role="status"
            className="flex flex-wrap items-center gap-x-1.5 rounded-md border border-secondary/30 bg-secondary/5 px-3 py-2 text-[12.5px]"
          >
            <span className="inline-flex items-center gap-1.5 font-semibold text-secondary">
              <span aria-hidden className="size-2 animate-pulse rounded-full bg-secondary" />
              Ronda em andamento
            </span>
            {rondaAoVivo.salas_total !== null && rondaAoVivo.salas_finalizadas !== null && (
              <span>
                · {rondaAoVivo.salas_finalizadas} de {rondaAoVivo.salas_total} salas
              </span>
            )}
            {horarioDaRonda(rondaAoVivo) && <span>· {horarioDaRonda(rondaAoVivo)}</span>}
          </p>
        )}

        {/* Editando, a lista das salas fica ao lado da planta (embaixo no
            celular), com rolagem própria: a planta continua inteira. */}
        <div className="flex flex-1 flex-col gap-3 lg:flex-row">
          <div className="flex min-w-0 flex-1 flex-col">
            <ImagemDaPlanta
              planta={planta}
              salas={nestaPlanta}
              zoom={zoom}
              desenhando={desenhando}
              editando={editando}
              // Só editando: a lista que destaca some ao concluir a edição, sem
              // avisar que o foco saiu dela.
              destacada={editando ? destacada : null}
              onAlturaNaTela={setAlturaDaPlanta}
              centralizada={expandida}
              onAbrir={(sala) => setSalaAberta(sala.id)}
              onMarcar={(ponto) => desenhando && void marcar(desenhando, ponto)}
              onZoom={setZoom}
              salasDaRonda={salasDaRonda}
              posicoes={posicoes}
              onRecarregar={recarregar}
            />
          </div>
          {editando && (
            // A coluna da lista estica com a linha; o cartão dentro dela é
            // absoluto (no computador), da altura da planta na tela: não muda
            // o tamanho da linha, então a planta não cresce por causa dele.
            <div className="relative shrink-0 lg:w-72">
              <aside
                aria-label="Salas da planta"
                style={
                  alturaDaPlanta === null
                    ? undefined
                    : ({ "--altura-da-planta": `${alturaDaPlanta}px` } as React.CSSProperties)
                }
                className={cn(
                  // A rolagem é da lista, dentro do painel: o topo (título e
                  // busca) fica fixo.
                  "flex max-h-80 flex-col overflow-hidden rounded-lg bg-white ring-1 ring-border lg:absolute lg:inset-x-0 lg:top-2 lg:max-h-none",
                  alturaDaPlanta === null ? "lg:bottom-px" : "lg:h-(--altura-da-planta)",
                )}
              >
                <PainelDeEdicao
                  salas={salas ? ativas : null}
                  erroDasSalas={erroDasSalas}
                  semArea={semArea}
                  nestaPlanta={nestaPlanta}
                  desenhando={desenhando}
                  // Marcar e tirar da planta removem a linha da lista sem
                  // avisar que o foco saiu: o destaque não fica guardado.
                  onMarcar={(sala) => {
                    setDestacada(null);
                    setDesenhando(sala);
                  }}
                  onCancelar={() => setDesenhando(null)}
                  onTirar={(sala) => {
                    setDestacada(null);
                    void tirar(sala);
                  }}
                  onDestacar={setDestacada}
                />
              </aside>
            </div>
          )}
        </div>

        {!editando && semArea.length > 0 && (
          <p className="text-[12.5px] text-muted-foreground">
            {semArea.length === 1 ? "1 sala ainda não está" : `${semArea.length} salas ainda não estão`} na
            planta{podeGerir ? ": marque em Editar planta" : ""}.
          </p>
        )}

        <PainelDaSala
          sala={aberta}
          unidadeNome={unidade.nome}
          onFechar={() => setSalaAberta(null)}
          onVerNaLista={() => {
            setSalaAberta(null);
            onVerNaLista();
          }}
        />
        <ModalRenomearAndar
          key={renomeando?.id ?? "fechado"}
          planta={renomeando}
          onFechar={() => setRenomeando(null)}
          onSalvar={(nome) => renomear(renomeando!.id, nome)}
        />
        <AlertDialog open={removendo !== null} onOpenChange={(aberto) => !aberto && setRemovendo(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remover a planta {removendo?.nome}?</AlertDialogTitle>
              <AlertDialogDescription>
                As salas marcadas nela saem da planta e continuam cadastradas na unidade. A área de
                cada uma fica registrada no histórico de cadastro.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => void confirmarRemocao()}
                className="bg-destructive text-white hover:bg-destructive/90"
              >
                Remover
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      {modalEnviar}
    </>
  );
}
