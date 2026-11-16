"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  MapPinned,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { usePlantas, useSalasManutencao } from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import {
  areaEntrePontos,
  ORDEM_SITUACAO_DA_SALA,
  ROTULO_SITUACAO_DA_SALA,
} from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";
import type {
  AreaNaPlanta,
  PlantaUnidade,
  Sala,
  UnidadeManutencaoDetalhe,
} from "@/types/gestaoManutencao";
import { ModalEnviarPlanta } from "./ModalEnviarPlanta";
import { PainelDaSala } from "./PainelDaSala";
import { COR_DA_SITUACAO } from "./SeloSituacaoDaSala";

const ZOOMS = [1, 1.5, 2, 3];

type Ponto = { x: number; y: number };

function emPorcento(area: AreaNaPlanta): React.CSSProperties {
  return {
    left: `${area.x * 100}%`,
    top: `${area.y * 100}%`,
    width: `${area.largura * 100}%`,
    height: `${area.altura * 100}%`,
  };
}

function Legenda() {
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-muted-foreground">
      {ORDEM_SITUACAO_DA_SALA.map((situacao) => (
        <li key={situacao} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className={cn("inline-block size-3 rounded-sm border", COR_DA_SITUACAO[situacao].area)}
          />
          {ROTULO_SITUACAO_DA_SALA[situacao]}
        </li>
      ))}
    </ul>
  );
}

/**
 * A imagem da planta com as salas por cima, em coordenadas relativas (0 a
 * 1). No zoom, a imagem cresce dentro da moldura e a rolagem leva às
 * partes dela (o toque arrasta no celular). Desenhando, arrastar sobre a
 * planta marca o retângulo da sala.
 */
function ImagemDaPlanta({
  planta,
  salas,
  zoom,
  desenhando,
  editando,
  onAbrir,
  onDesenhar,
  onRecarregar,
}: {
  planta: PlantaUnidade;
  salas: Sala[];
  zoom: number;
  desenhando: Sala | null;
  editando: boolean;
  onAbrir: (sala: Sala) => void;
  onDesenhar: (area: AreaNaPlanta) => void;
  /** Busca as plantas de novo: a URL assinada da imagem vem com elas. */
  onRecarregar: () => void;
}) {
  const refImagem = useRef<HTMLDivElement>(null);
  const [arraste, setArraste] = useState<{ inicio: Ponto; atual: Ponto } | null>(null);
  // A URL que não carregou (assinatura vencida, bucket fora da CSP, rede).
  // Tentar de novo limpa a falha e monta a imagem outra vez (`tentativa`):
  // sem R2 a URL nunca muda, e numa falha passageira a assinatura ainda vale.
  const [urlComFalha, setUrlComFalha] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  if (urlComFalha === planta.imagem) {
    return (
      <div
        role="alert"
        className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-6 py-10 text-center text-sm text-destructive"
      >
        Não foi possível mostrar a imagem da planta {planta.nome}.
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setUrlComFalha(null);
            setTentativa((atual) => atual + 1);
            onRecarregar();
          }}
        >
          Tentar novamente
        </Button>
      </div>
    );
  }

  function pontoDo(evento: React.PointerEvent): Ponto {
    const caixa = refImagem.current?.getBoundingClientRect();
    if (!caixa) return { x: 0, y: 0 };
    return {
      x: (evento.clientX - caixa.left) / caixa.width,
      y: (evento.clientY - caixa.top) / caixa.height,
    };
  }

  const emDesenho = arraste ? areaEntrePontos(arraste.inicio, arraste.atual, 0) : null;

  return (
    <div className="scrollbar-discreta max-h-[70vh] overflow-auto rounded-lg border border-border bg-white">
      <div ref={refImagem} className="relative" style={{ width: `${zoom * 100}%` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- URL assinada do R2, fora do otimizador do Next */}
        <img
          key={tentativa}
          src={planta.imagem}
          alt={`Planta: ${planta.nome}`}
          draggable={false}
          className="block w-full select-none"
          onError={() => setUrlComFalha(planta.imagem)}
        />
        {salas.map((sala) =>
          sala.area ? (
            <button
              key={sala.id}
              type="button"
              disabled={editando}
              onClick={() => onAbrir(sala)}
              aria-label={`${sala.nome}: ${ROTULO_SITUACAO_DA_SALA[sala.situacao ?? "sem_inspecao"]}`}
              style={emPorcento(sala.area)}
              className={cn(
                "absolute flex items-center justify-center rounded-sm border-2 p-0.5 transition-[filter] focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none",
                COR_DA_SITUACAO[sala.situacao ?? "sem_inspecao"].area,
                editando ? "border-dashed" : "cursor-pointer hover:brightness-95",
                desenhando?.id === sala.id && "opacity-30",
              )}
            >
              <span className="max-w-full truncate rounded bg-white/85 px-1 text-[11px] leading-tight font-semibold text-slate-800">
                {sala.nome}
              </span>
            </button>
          ) : null,
        )}
        {desenhando && (
          <div
            data-testid="camada-de-desenho"
            className="absolute inset-0 cursor-crosshair touch-none"
            onPointerDown={(evento) => {
              evento.currentTarget.setPointerCapture?.(evento.pointerId);
              const ponto = pontoDo(evento);
              setArraste({ inicio: ponto, atual: ponto });
            }}
            onPointerMove={(evento) => {
              if (arraste) setArraste({ ...arraste, atual: pontoDo(evento) });
            }}
            onPointerUp={(evento) => {
              if (!arraste) return;
              const area = areaEntrePontos(arraste.inicio, pontoDo(evento));
              setArraste(null);
              if (area) onDesenhar(area);
            }}
            // Toque interrompido pelo sistema (rolagem, outro gesto): o
            // arraste não fica preso esperando um soltar que não vem.
            onPointerCancel={() => setArraste(null)}
          >
            {emDesenho && (
              <div
                style={emPorcento(emDesenho)}
                className="absolute rounded-sm border-2 border-dashed border-secondary bg-secondary/15"
              />
            )}
          </div>
        )}
      </div>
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

  return (
    <Dialog open={planta !== null} onOpenChange={(aberto) => !aberto && onFechar()}>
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
            <Button type="button" variant="outline" onClick={onFechar}>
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
 * unidade edita: envia a planta de cada andar e desenha a área das salas.
 */
export function VisaoPlanta({
  unidade,
  onVerNaLista,
}: {
  unidade: UnidadeManutencaoDetalhe;
  onVerNaLista: () => void;
}) {
  const podeGerir = unidade.pode_gerir;
  const { plantas, isLoading, mensagemErro, recarregar, enviar, renomear, remover } = usePlantas(
    unidade.id,
  );
  const {
    salas,
    desenhar,
    mensagemErro: erroDasSalas,
    recarregar: recarregarSalas,
  } = useSalasManutencao(unidade.id);
  const [andarId, setAndarId] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [salaAberta, setSalaAberta] = useState<number | null>(null);
  const [editando, setEditando] = useState(false);
  const [desenhando, setDesenhando] = useState<Sala | null>(null);
  const [enviarAberto, setEnviarAberto] = useState(false);
  const [renomeando, setRenomeando] = useState<PlantaUnidade | null>(null);
  const [removendo, setRemovendo] = useState<PlantaUnidade | null>(null);

  const planta = plantas?.find((item) => item.id === andarId) ?? plantas?.[0] ?? null;
  const ativas = (salas ?? []).filter((sala) => sala.ativa);
  const nestaPlanta = planta ? ativas.filter((sala) => sala.planta === planta.id) : [];
  const semArea = ativas.filter((sala) => sala.planta === null);
  const aberta = ativas.find((sala) => sala.id === salaAberta) ?? null;

  // Esc cancela o desenho em curso.
  useEffect(() => {
    if (!desenhando) return;
    function cancelar(evento: KeyboardEvent) {
      if (evento.key === "Escape") setDesenhando(null);
    }
    window.addEventListener("keydown", cancelar);
    return () => window.removeEventListener("keydown", cancelar);
  }, [desenhando]);

  async function marcar(sala: Sala, area: AreaNaPlanta) {
    if (!planta) return;
    setDesenhando(null);
    try {
      await desenhar(sala.id, planta.id, area);
      toast.success(`${sala.nome} marcada na planta.`);
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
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
      onFechar={() => setEnviarAberto(false)}
      onEnviar={async (andar, arquivo, aoProgredir) => {
        const nova = await enviar(andar, arquivo, aoProgredir);
        setAndarId(nova.id);
        setEditando(true);
        return nova;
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
              : "Quando a coordenação enviar a planta, as salas aparecem nela pintadas pela situação."}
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

  const indiceZoom = ZOOMS.indexOf(zoom);

  return (
    <>
      <div className="flex flex-col gap-3">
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
          <div className="ml-auto flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              aria-label="Diminuir o zoom"
              disabled={indiceZoom <= 0}
              onClick={() => setZoom(ZOOMS[indiceZoom - 1])}
            >
              <Minus aria-hidden />
            </Button>
            <span className="w-11 text-center text-[12px] text-muted-foreground tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              aria-label="Aumentar o zoom"
              disabled={indiceZoom >= ZOOMS.length - 1}
              onClick={() => setZoom(ZOOMS[indiceZoom + 1])}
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
          <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-3">
            {/* O andar aberto, com renomear e remover no menu (ação destrutiva
                fora da fileira, como "Desativar sala"); enviar outro andar é da
                unidade e fica à parte. */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
                <span className="text-muted-foreground">Andar:</span>
                {/* O próprio nome abre o menu do andar: fica claro que é ali que
                    se renomeia ou remove. */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 max-w-56 gap-1.5 font-semibold"
                      aria-label={`Andar ${planta.nome}: renomear ou remover`}
                    >
                      <span className="truncate">{planta.nome}</span>
                      <ChevronDown aria-hidden className="size-3.5 opacity-60" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuItem onSelect={() => setRenomeando(planta)}>
                      <Pencil aria-hidden className="size-3.5" />
                      Renomear andar
                    </DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onSelect={() => setRemovendo(planta)}>
                      <Trash2 aria-hidden className="size-3.5" />
                      Remover planta
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={() => setEnviarAberto(true)}>
                <Upload aria-hidden />
                Enviar planta de outro andar
              </Button>
            </div>
            {desenhando ? (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-secondary/40 bg-secondary/5 px-3 py-2 text-[13px]">
                Arraste sobre a planta para marcar <strong>{desenhando.nome}</strong>.
                <Button type="button" size="sm" variant="ghost" onClick={() => setDesenhando(null)}>
                  Cancelar
                </Button>
              </div>
            ) : !salas ? (
              // Com erro, o aviso acima da planta já oferece tentar de novo:
              // aqui não fica um carregando que nunca acaba.
              erroDasSalas ? (
                <p className="text-[12.5px] text-destructive">
                  As salas não carregaram: tente de novo no aviso abaixo.
                </p>
              ) : (
                <Skeleton className="h-16 w-full rounded-md" />
              )
            ) : ativas.length === 0 ? (
              <p className="text-[12.5px] text-muted-foreground">
                Nenhuma sala cadastrada na unidade: cadastre as salas para marcá-las na planta.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="text-[12.5px] text-muted-foreground">
                  Escolha uma sala e arraste sobre a planta para marcar onde ela fica.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <h3 className="text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">
                      Fora da planta ({semArea.length})
                    </h3>
                    {semArea.length === 0 ? (
                      <p className="text-[12.5px] text-muted-foreground">Todas as salas estão marcadas.</p>
                    ) : (
                      <ul className="flex flex-wrap gap-1.5">
                        {semArea.map((sala) => (
                          <li key={sala.id}>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 text-[12.5px]"
                              onClick={() => setDesenhando(sala)}
                            >
                              Marcar {sala.nome}
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <h3 className="text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">
                      Nesta planta ({nestaPlanta.length})
                    </h3>
                    {nestaPlanta.length === 0 && (
                      <p className="text-[12.5px] text-muted-foreground">Nenhuma sala marcada ainda.</p>
                    )}
                    <ul className="flex flex-col gap-1">
                      {nestaPlanta.map((sala) => (
                        <li key={sala.id} className="flex flex-wrap items-center gap-1.5 text-[13px]">
                          <span className="min-w-0 flex-1 truncate">{sala.nome}</span>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 text-[12.5px]"
                            onClick={() => setDesenhando(sala)}
                          >
                            Redesenhar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 text-[12.5px]"
                            onClick={() => void tirar(sala)}
                          >
                            Tirar da planta
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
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

        <ImagemDaPlanta
          planta={planta}
          salas={nestaPlanta}
          zoom={zoom}
          desenhando={desenhando}
          editando={editando}
          onAbrir={(sala) => setSalaAberta(sala.id)}
          onDesenhar={(area) => desenhando && void marcar(desenhando, area)}
          onRecarregar={recarregar}
        />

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
